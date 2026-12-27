const express = require('express');
const { User, Notification, Message } = require('../models');
const { HttpError, auth, validId, clean, limiter, perUser } = require('../middleware');
const { emit, isOnline } = require('../socket');

module.exports = () => {
  const router = express.Router();
  const messageLimit = limiter(40, 60 * 1000, 'יותר מדי הודעות, חכו רגע', perUser);
  router.use(auth);
  router.param('userId', validId);

  router.get('/notifications', async (req, res) => {
    res.json(await Notification.find({ to: req.user._id }).sort({ createdAt: -1 }).limit(50).populate('from', 'name avatar'));
  });

  router.post('/notifications/read', async (req, res) => {
    await Notification.updateMany({ to: req.user._id, read: false }, { read: true });
    res.status(204).end();
  });

  // Conversation list: the latest message with each partner
  router.get('/chat', async (req, res) => {
    const me = req.user._id;
    const rows = await Message.aggregate([
      { $match: { $or: [{ from: me }, { to: me }] } },
      { $sort: { createdAt: -1 } },
      { $group: {
        _id: { $cond: [{ $eq: ['$from', me] }, '$to', '$from'] },
        last: { $first: '$text' },
        at: { $first: '$createdAt' },
        unread: { $sum: { $cond: [{ $and: [{ $eq: ['$to', me] }, { $eq: ['$read', false] }] }, 1, 0] } },
      } },
      { $sort: { at: -1 } },
    ]);
    const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select('name avatar');
    const byId = new Map(users.map((u) => [String(u._id), u]));
    res.json(rows.filter((r) => byId.has(String(r._id)))
      .map(({ _id, ...r }) => ({ ...r, user: byId.get(String(_id)), online: isOnline(_id) })));
  });

  // Only messages where the requester is one of the two sides are ever returned
  router.get('/chat/:userId', async (req, res) => {
    const me = req.user._id;
    const other = await User.findById(req.params.userId).select('name avatar');
    if (!other) throw new HttpError(404, 'המשתמש לא נמצא');
    await Message.updateMany({ from: other._id, to: me, read: false }, { read: true });
    const messages = await Message.find({ $or: [{ from: me, to: other._id }, { from: other._id, to: me }] })
      .sort({ createdAt: -1 }).limit(100);
    res.json({ user: other, online: isOnline(other._id), messages: messages.reverse() });
  });

  router.post('/chat/:userId', messageLimit, async (req, res) => {
    const to = req.params.userId;
    if (to === String(req.user._id)) throw new HttpError(400, 'אי אפשר לשלוח הודעה לעצמך');
    if (!(await User.exists({ _id: to, blocked: false }))) throw new HttpError(404, 'המשתמש לא נמצא');
    const text = clean(req.body?.text, 'הודעה', { max: 1000 });
    const message = (await Message.create({ from: req.user._id, to, text })).toObject();
    const payload = { ...message, sender: { _id: req.user._id, name: req.user.name, avatar: req.user.avatar } };
    emit(to, 'message', payload);
    emit(req.user._id, 'message', payload); // the sender's other tabs
    res.status(201).json(message);
  });

  return router;
};
