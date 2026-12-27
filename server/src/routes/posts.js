const express = require('express');
const { Post, Notification } = require('../models');
const { HttpError, auth, validId, clean, image, limiter, perUser } = require('../middleware');
const { uploadImage, moderate } = require('../services');
const { notify } = require('../socket');

const PAGE = 5;
const populate = (query) => query.populate('author', 'name avatar').populate('comments.author', 'name avatar');

const view = (post, me) => {
  const { likes, ...rest } = post.toObject();
  return { ...rest, likeCount: likes.length, liked: likes.some((id) => String(id) === String(me._id)) };
};

async function findPost(req) {
  const post = await Post.findById(req.params.id);
  if (!post) throw new HttpError(404, 'הפוסט לא נמצא');
  return post;
}

// Ownership check: the only way to edit or delete
async function findOwnPost(req) {
  const post = await findPost(req);
  if (String(post.author) !== String(req.user._id)) throw new HttpError(403, 'זה לא הפוסט שלך');
  return post;
}

module.exports = () => {
  const router = express.Router();
  const postLimit = limiter(5, 60 * 1000, 'עד 5 פוסטים בדקה', perUser);
  const commentLimit = limiter(20, 60 * 1000, 'יותר מדי תגובות, חכו רגע', perUser);

  router.use(auth);
  router.param('id', validId);
  router.param('commentId', validId);

  router.get('/feed', async (req, res) => {
    const filter = { author: { $in: req.user.following } };
    if (req.query.before) {
      const before = new Date(String(req.query.before));
      if (Number.isNaN(+before)) throw new HttpError(400, 'תאריך לא תקין');
      filter.createdAt = { $lt: before };
    }
    const posts = await populate(Post.find(filter).sort({ createdAt: -1 }).limit(PAGE));
    res.json({ posts: posts.map((p) => view(p, req.user)), hasMore: posts.length === PAGE });
  });

  router.post('/', postLimit, image('image'), async (req, res) => {
    const text = clean(req.body?.text, 'טקסט', { max: 2000 });
    if (!req.file) throw new HttpError(400, 'תמונה: שדה חובה');
    await moderate(req.user, 'post', text, req.file);
    const post = await Post.create({ author: req.user._id, text, image: await uploadImage(req.file) });
    res.status(201).json(view(post, req.user));
  });

  router.get('/:id', async (req, res) => {
    const post = await populate(Post.findById(req.params.id));
    if (!post) throw new HttpError(404, 'הפוסט לא נמצא');
    res.json(view(post, req.user));
  });

  router.patch('/:id', image('image'), async (req, res) => {
    const post = await findOwnPost(req);
    post.text = clean(req.body?.text, 'טקסט', { max: 2000 });
    await moderate(req.user, 'post', post.text, req.file);
    if (req.file) post.image = await uploadImage(req.file);
    await post.save();
    res.json(view(post, req.user));
  });

  router.delete('/:id', async (req, res) => {
    const post = await findOwnPost(req);
    await post.deleteOne();
    await Notification.deleteMany({ post: post._id });
    res.status(204).end();
  });

  router.post('/:id/like', async (req, res) => {
    const post = await findPost(req);
    const result = await Post.updateOne({ _id: post._id }, { $addToSet: { likes: req.user._id } }, { timestamps: false });
    if (result.modifiedCount) await notify(req.user, post.author, 'like', post._id);
    res.status(204).end();
  });

  router.delete('/:id/like', async (req, res) => {
    await Post.updateOne({ _id: req.params.id }, { $pull: { likes: req.user._id } }, { timestamps: false });
    res.status(204).end();
  });

  router.post('/:id/comments', commentLimit, async (req, res) => {
    const post = await findPost(req);
    const text = clean(req.body?.text, 'תגובה', { max: 500 });
    await moderate(req.user, 'comment', text);
    post.comments.push({ author: req.user._id, text });
    await post.save();
    await notify(req.user, post.author, 'comment', post._id);
    const { _id, createdAt } = post.comments.at(-1);
    res.status(201).json({ _id, text, createdAt, author: { _id: req.user._id, name: req.user.name, avatar: req.user.avatar } });
  });

  router.delete('/:id/comments/:commentId', async (req, res) => {
    const post = await findPost(req);
    const comment = post.comments.id(req.params.commentId);
    if (!comment) throw new HttpError(404, 'התגובה לא נמצאה');
    if (String(comment.author) !== String(req.user._id)) throw new HttpError(403, 'זו לא התגובה שלך');
    comment.deleteOne();
    await post.save();
    res.status(204).end();
  });

  return router;
};
