const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { HttpError, signToken, auth, clean, limiter } = require('../middleware');

const publicMe = (u) => ({ _id: u._id, name: u.name, email: u.email, role: u.role, avatar: u.avatar, bio: u.bio });
const session = (user) => ({ token: signToken(user), user: publicMe(user) });

const FIFTEEN_MIN = 15 * 60 * 1000;

module.exports = () => {
  const router = express.Router();
  const loginLimit = limiter(5, FIFTEEN_MIN, 'יותר מדי ניסיונות התחברות, נסו שוב בעוד רבע שעה', { skipSuccessfulRequests: true });
  const registerLimit = limiter(10, FIFTEEN_MIN, 'יותר מדי הרשמות, נסו שוב מאוחר יותר');

  router.post('/register', registerLimit, async (req, res) => {
    const name = clean(req.body?.name, 'שם', { min: 2, max: 40 });
    const email = clean(req.body?.email, 'אימייל', { max: 120 }).toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'אימייל לא תקין');
    const { password } = req.body;
    // bcrypt reads only the first 72 bytes
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      throw new HttpError(400, 'סיסמה: בין 8 ל־72 תווים');
    }
    if (await User.exists({ email })) throw new HttpError(409, 'האימייל כבר רשום');
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
    res.status(201).json(session(user));
  });

  router.post('/login', loginLimit, async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') throw new HttpError(400, 'חסרים אימייל או סיסמה');
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user?.password || !(await bcrypt.compare(password, user.password))) throw new HttpError(401, 'אימייל או סיסמה שגויים');
    if (user.blocked) throw new HttpError(403, 'החשבון נחסם על ידי מנהל');
    res.json(session(user));
  });

  // Bonus: Google sign-in. Firebase ID tokens are verified against Google's public certificates.
  router.post('/google', loginLimit, async (req, res) => {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId) throw new HttpError(503, 'התחברות עם גוגל לא מוגדרת');
    const idToken = String(req.body?.idToken || '');
    const certs = await (await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com')).json();
    let claims;
    try {
      const { header } = jwt.decode(idToken, { complete: true });
      claims = jwt.verify(idToken, certs[header.kid], {
        algorithms: ['RS256'], audience: projectId, issuer: `https://securetoken.google.com/${projectId}`,
      });
    } catch { throw new HttpError(401, 'ההתחברות עם גוגל נכשלה'); }
    if (!claims.email || !claims.email_verified) throw new HttpError(401, 'חשבון הגוגל לא מאומת');
    const email = claims.email.toLowerCase();
    let user = await User.findOne({ email }).select('+password');
    // Registration does not verify e-mail, so a password set by someone else on this address must not survive.
    if (user?.password) { user.password = undefined; await user.save(); }
    user ||= await User.create({ email, name: String(claims.name || email.split('@')[0]).slice(0, 40), avatar: claims.picture || '' });
    if (user.blocked) throw new HttpError(403, 'החשבון נחסם על ידי מנהל');
    res.json(session(user));
  });

  router.get('/me', auth, (req, res) => res.json(publicMe(req.user)));
  return router;
};
module.exports.publicMe = publicMe;
