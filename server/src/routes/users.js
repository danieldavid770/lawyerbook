const router = require('express').Router();
const { User, Post } = require('../models');
const { HttpError, auth, validId, clean, image } = require('../middleware');
const { uploadImage, moderate } = require('../services');
const { notify } = require('../socket');
const { publicMe } = require('./auth');

const CARD = 'name avatar bio';
const follows = (me, id) => me.following.some((f) => String(f) === String(id));
const cards = (me, users) => users.map((u) => ({ ...u.toObject(), isFollowing: follows(me, u._id) }));

router.use(auth);
router.param('id', validId);

router.get('/', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 40) : '';
  if (!q) return res.json([]);
  const name = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const users = await User.find({ name, blocked: false, _id: { $ne: req.user._id } }).select(CARD).limit(20);
  res.json(cards(req.user, users));
});

router.get('/suggestions', async (req, res) => {
  const users = await User.find({ _id: { $nin: [...req.user.following, req.user._id] }, blocked: false })
    .select(CARD).sort({ createdAt: -1 }).limit(4);
  res.json(cards(req.user, users));
});

router.patch('/me', image('avatar'), async (req, res) => {
  if (req.body?.name !== undefined) req.user.name = clean(req.body.name, 'שם', { min: 2, max: 40 });
  if (req.body?.bio !== undefined) req.user.bio = clean(req.body.bio, 'תיאור', { min: 0, max: 200 });
  await moderate(req.user, 'profile', `${req.user.name}\n${req.user.bio}`, req.file);
  if (req.file) req.user.avatar = await uploadImage(req.file);
  await req.user.save();
  res.json(publicMe(req.user));
});

router.get('/:id', async (req, res) => {
  const user = await User.findById(req.params.id).select(`${CARD} following blocked`);
  if (!user || user.blocked) throw new HttpError(404, 'המשתמש לא נמצא');
  const [posts, followers] = await Promise.all([
    Post.find({ author: user._id }).select('image text').sort({ createdAt: -1 }),
    User.countDocuments({ following: user._id }),
  ]);
  res.json({
    _id: user._id, name: user.name, avatar: user.avatar, bio: user.bio,
    followers, followingCount: user.following.length, isFollowing: follows(req.user, user._id), posts,
  });
});

router.post('/:id/follow', async (req, res) => {
  const { id } = req.params;
  if (id === String(req.user._id)) throw new HttpError(400, 'אי אפשר לעקוב אחרי עצמך');
  if (!(await User.exists({ _id: id, blocked: false }))) throw new HttpError(404, 'המשתמש לא נמצא');
  const result = await User.updateOne({ _id: req.user._id }, { $addToSet: { following: id } });
  if (result.modifiedCount) await notify(req.user, id, 'follow');
  res.json({ isFollowing: true });
});

router.delete('/:id/follow', async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { following: req.params.id } });
  res.json({ isFollowing: false });
});

module.exports = router;
