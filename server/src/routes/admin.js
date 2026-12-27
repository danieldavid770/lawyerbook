const router = require('express').Router();
const { User, Post, Blocked, Notification } = require('../models');
const { HttpError, auth, adminOnly, validId } = require('../middleware');
const { kick } = require('../socket');

router.use(auth, adminOnly);
router.param('id', validId);

router.get('/users', async (req, res) => res.json(await User.find().select('name email avatar role blocked').sort({ createdAt: -1 })));
router.get('/posts', async (req, res) => res.json(await Post.find().select('text image author createdAt').sort({ createdAt: -1 }).limit(100).populate('author', 'name')));
router.get('/blocked', async (req, res) => res.json(await Blocked.find().sort({ createdAt: -1 }).limit(100).populate('user', 'name')));

router.patch('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'המשתמש לא נמצא');
  if (user.role === 'admin') throw new HttpError(403, 'אי אפשר לחסום מנהל');
  if (typeof req.body?.blocked !== 'boolean') throw new HttpError(400, 'blocked: ערך לא תקין');
  user.blocked = req.body.blocked;
  await user.save();
  if (user.blocked) kick(user._id);
  res.json({ _id: user._id, blocked: user.blocked });
});

router.delete('/posts/:id', async (req, res) => {
  const post = await Post.findByIdAndDelete(req.params.id);
  if (!post) throw new HttpError(404, 'הפוסט לא נמצא');
  await Notification.deleteMany({ post: post._id });
  res.status(204).end();
});

module.exports = router;
