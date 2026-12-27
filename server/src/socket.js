const { Server } = require('socket.io');
const { userFromToken } = require('./middleware');
const { Notification } = require('./models');

let io;
const online = new Map(); // userId -> number of open tabs

function attachSocket(server) {
  io = new Server(server, { cors: { origin: process.env.CLIENT_URL } });
  io.use(async (socket, next) => {
    try {
      socket.userId = String((await userFromToken(socket.handshake.auth?.token))._id);
      next();
    } catch (err) { next(new Error(err.message)); }
  });
  io.on('connection', (socket) => {
    const id = socket.userId;
    socket.join(id);
    online.set(id, (online.get(id) || 0) + 1);
    if (online.get(id) === 1) io.emit('presence', { userId: id, online: true });
    socket.on('typing', (to) => typeof to === 'string' && socket.to(to).emit('typing', id));
    socket.on('disconnect', () => {
      online.set(id, online.get(id) - 1);
      if (online.get(id) <= 0) { online.delete(id); io.emit('presence', { userId: id, online: false }); }
    });
  });
  return io;
}

const emit = (userId, event, data) => io?.to(String(userId)).emit(event, data);
const kick = (userId) => io?.in(String(userId)).disconnectSockets(true);
const isOnline = (userId) => online.has(String(userId));

async function notify(from, to, type, post) {
  if (String(from._id) === String(to)) return;
  const filter = { from: from._id, to, type, post };
  // like/follow toggled repeatedly should not spam: keep one per pair
  if (type !== 'comment') await Notification.deleteMany(filter);
  const n = await Notification.create(filter);
  emit(to, 'notification', { _id: n._id, type, post, read: false, createdAt: n.createdAt, from: { _id: from._id, name: from.name, avatar: from.avatar } });
}

module.exports = { attachSocket, emit, kick, isOnline, notify };
