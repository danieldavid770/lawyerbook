const jwt = require('jsonwebtoken');
const multer = require('multer');
const mongoose = require('mongoose');
const { rateLimit } = require('express-rate-limit');
const { User } = require('./models');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const signToken = (user) =>
  jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });

// Shared by HTTP routes and the socket handshake. The user is re-read so that blocking takes effect immediately.
async function userFromToken(token) {
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }); }
  catch { throw new HttpError(401, 'יש להתחבר מחדש'); }
  const user = await User.findById(payload.id);
  if (!user) throw new HttpError(401, 'יש להתחבר מחדש');
  if (user.blocked) throw new HttpError(403, 'החשבון נחסם על ידי מנהל');
  return user;
}

async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw new HttpError(401, 'נדרשת התחברות');
  req.user = await userFromToken(header.slice(7));
  next();
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'למנהלים בלבד');
  next();
}

function validId(req, res, next, id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'לא נמצא');
  next();
}

// Input validation: must be a string, tags removed, length checked. React also escapes on output.
function clean(value, label, { min = 1, max }) {
  if (value !== undefined && typeof value !== 'string') throw new HttpError(400, `${label}: ערך לא תקין`);
  const text = (value || '').replace(/<\/?[a-z!][^>]*>?/gi, '').trim();
  if (text.length < min) throw new HttpError(400, min === 1 ? `${label}: שדה חובה` : `${label}: לפחות ${min} תווים`);
  if (text.length > max) throw new HttpError(400, `${label}: עד ${max} תווים`);
  return text;
}

// Check the file's real bytes, not the name or the declared type.
function imageType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.toString('ascii', 0, 4) === 'GIF8') return 'image/gif';
  return null;
}

const MAX_IMAGE = 5 * 1024 * 1024;
const parse = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE, files: 1 } });
const image = (field) => [
  parse.single(field),
  (req, res, next) => {
    if (req.file) {
      const type = imageType(req.file.buffer);
      if (!type) throw new HttpError(400, 'אפשר להעלות רק קובצי תמונה (JPG, PNG, WEBP, GIF)');
      req.file.mimetype = type;
    }
    next();
  },
];

const limiter = (max, windowMs, message, extra) =>
  rateLimit({ limit: max, windowMs, standardHeaders: true, legacyHeaders: false, message: { message }, ...extra });
const perUser = { keyGenerator: (req) => String(req.user._id) };

module.exports = { HttpError, signToken, userFromToken, auth, adminOnly, validId, clean, image, imageType, limiter, perUser };
