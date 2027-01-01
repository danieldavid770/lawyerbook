process.env.JWT_SECRET = 'test-secret-not-for-production';
process.env.CLIENT_URL = 'http://localhost:5173';
delete process.env.GEMINI_API_KEY;

const http = require('http');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { User, Post } = require('../src/models');
const { attachSocket } = require('../src/socket');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let db, app;

beforeAll(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
}, 120000);
afterAll(async () => { await mongoose.disconnect(); await db.stop(); });
beforeEach(async () => { await mongoose.connection.dropDatabase(); app = createApp(); });

async function register(name = 'דנה') {
  const email = `u${new mongoose.Types.ObjectId()}@test.local`;
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'Password123' }).expect(201);
  return { ...res.body.user, email, auth: `Bearer ${res.body.token}`, token: res.body.token };
}
const makePost = (user, text = 'פוסט ראשון') =>
  Post.create({ author: user._id, text, image: 'https://example.com/a.png' });

// Socket.IO over a plain WebSocket: "40" asks to connect, the answer is "40" (accepted) or "44" (refused)
const socketReply = (port, token) => new Promise((resolve, reject) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`);
  ws.onerror = reject;
  ws.onmessage = ({ data }) => {
    if (data.startsWith('0')) return ws.send(`40${JSON.stringify({ token })}`);
    ws.close();
    resolve(data.slice(0, 2));
  };
});

describe('users', () => {
  test('register stores a bcrypt hash and never returns it', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'דנה', email: 'dana@test.local', password: 'Password123' }).expect(201);
    expect(JSON.stringify(res.body)).not.toMatch(/password|\$2b\$/);
    const saved = await User.findOne({ email: 'dana@test.local' }).select('+password');
    expect(saved.password).toMatch(/^\$2b\$/);
  });

  test('register validates input', async () => {
    await request(app).post('/api/auth/register').send({ name: 'x', email: 'bad', password: '1' }).expect(400);
    await request(app).post('/api/auth/register').send({ name: { $gt: '' }, email: 'a@b.co', password: 'Password123' }).expect(400);
  });

  test('token has an expiry date', async () => {
    const user = await register();
    const { exp, iat } = jwt.decode(user.token);
    expect(exp).toBeGreaterThan(iat);
  });

  test('feed shows only followed users, newest first', async () => {
    const me = await register('אני');
    const followed = await register('נעקב');
    const stranger = await register('זר');
    await makePost(followed, 'ישן');
    await makePost(followed, 'חדש');
    await makePost(stranger, 'לא אמור להופיע');
    await request(app).post(`/api/users/${followed._id}/follow`).set('Authorization', me.auth).expect(200);
    const res = await request(app).get('/api/posts/feed').set('Authorization', me.auth).expect(200);
    expect(res.body.posts.map((p) => p.text)).toEqual(['חדש', 'ישן']);
  });
});

describe('security', () => {
  test('private routes reject a missing, forged or expired token', async () => {
    const user = await register();
    await request(app).get('/api/posts/feed').expect(401);
    const forged = jwt.sign({ id: user._id }, 'wrong-secret');
    await request(app).get('/api/posts/feed').set('Authorization', `Bearer ${forged}`).expect(401);
    const expired = jwt.sign({ id: user._id, exp: 1 }, process.env.JWT_SECRET);
    await request(app).get('/api/posts/feed').set('Authorization', `Bearer ${expired}`).expect(401);
  });

  test('a user cannot delete or edit another user\'s post', async () => {
    const owner = await register('בעלים');
    const other = await register('אחר');
    const post = await makePost(owner);
    await request(app).delete(`/api/posts/${post._id}`).set('Authorization', other.auth).expect(403);
    await request(app).patch(`/api/posts/${post._id}`).set('Authorization', other.auth).field('text', 'נפרץ').expect(403);
    expect((await Post.findById(post._id)).text).toBe('פוסט ראשון');
  });

  test('a regular user cannot reach admin routes', async () => {
    const user = await register();
    await request(app).get('/api/admin/users').set('Authorization', user.auth).expect(403);
  });

  test('a blocked user loses access immediately', async () => {
    const user = await register();
    await User.updateOne({ _id: user._id }, { blocked: true });
    await request(app).get('/api/posts/feed').set('Authorization', user.auth).expect(403);
  });

  test('a socket connection needs a valid token', async () => {
    const user = await register();
    const server = http.createServer(app);
    const io = attachSocket(server);
    await new Promise((done) => server.listen(0, done));
    const connect = (token) => socketReply(server.address().port, token);
    try {
      expect(await connect()).toBe('44');
      expect(await connect(jwt.sign({ id: user._id }, 'wrong-secret'))).toBe('44');
      expect(await connect(user.token)).toBe('40');
      await User.updateOne({ _id: user._id }, { blocked: true });
      expect(await connect(user.token)).toBe('44');
    } finally {
      await io.close();
    }
  });

  test('script tags are stripped from comments', async () => {
    const user = await register();
    const post = await makePost(user);
    const res = await request(app).post(`/api/posts/${post._id}/comments`).set('Authorization', user.auth)
      .send({ text: '<script>alert(1)</script><img src=x onerror=alert(1)>שלום' }).expect(201);
    expect(res.body.text).not.toMatch(/<|onerror/);
  });

  test('login attempts are limited', async () => {
    const user = await register();
    const attempt = () => request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-pass' });
    for (let i = 0; i < 5; i++) await attempt().expect(401);
    await attempt().expect(429);
  });

  test('posting is limited to 5 per minute', async () => {
    const user = await register();
    const send = () => request(app).post('/api/posts').set('Authorization', user.auth).field('text', '');
    for (let i = 0; i < 5; i++) await send().expect(400);
    await send().expect(429);
  });

  test('a non-image file is rejected even when named .png', async () => {
    const user = await register();
    const res = await request(app).post('/api/posts').set('Authorization', user.auth)
      .field('text', 'שלום').attach('image', Buffer.from('<?php echo 1; ?>'), { filename: 'x.png', contentType: 'image/png' }).expect(400);
    expect(res.body.message).toMatch('תמונה');
  });

  test('an oversized image is rejected', async () => {
    const user = await register();
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    await request(app).post('/api/posts').set('Authorization', user.auth).field('text', 'שלום').attach('image', big, 'big.png').expect(400);
  });

  test('CORS allows only the site address', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).not.toBe('https://evil.example');
    expect(res.headers['x-content-type-options']).toBe('nosniff'); // helmet
  });
});

describe('moderation', () => {
  afterEach(() => { delete process.env.GEMINI_API_KEY; jest.restoreAllMocks(); });

  test('offensive content is blocked before publishing', async () => {
    const user = await register();
    const post = await makePost(user);
    process.env.GEMINI_API_KEY = 'fake';
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"offensive":true,"reason":"קללה"}' }] } }] }),
    });
    await request(app).post(`/api/posts/${post._id}/comments`).set('Authorization', user.auth).send({ text: 'משהו' }).expect(422);
    expect((await Post.findById(post._id)).comments).toHaveLength(0);
  });
});
