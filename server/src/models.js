const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name });

const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, select: false }, // bcrypt hash; empty for Google accounts
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  avatar: { type: String, default: '' },
  bio: { type: String, default: '' },
  blocked: { type: Boolean, default: false },
  following: [ref('User')],
}, { timestamps: true }));

const Post = model('Post', new Schema({
  author: { ...ref('User'), required: true, index: true },
  text: { type: String, required: true },
  image: { type: String, required: true }, // URL only, the file lives in Cloudinary
  likes: [ref('User')],
  comments: [new Schema({ author: ref('User'), text: String }, { timestamps: true })],
}, { timestamps: true }));

const Notification = model('Notification', new Schema({
  to: { ...ref('User'), index: true },
  from: ref('User'),
  type: { type: String, enum: ['like', 'comment', 'follow'] },
  post: ref('Post'),
  read: { type: Boolean, default: false },
}, { timestamps: true }));

const Message = model('Message', new Schema({
  from: ref('User'),
  to: ref('User'),
  text: String,
  read: { type: Boolean, default: false },
}, { timestamps: true }));

const Blocked = model('Blocked', new Schema({
  user: ref('User'),
  kind: String,
  text: String,
  reason: String,
}, { timestamps: true }));

module.exports = { User, Post, Notification, Message, Blocked };
