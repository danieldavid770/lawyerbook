require('dotenv').config({ quiet: true });
const http = require('http');
const mongoose = require('mongoose');
const createApp = require('./app');
const { attachSocket } = require('./socket');

for (const name of ['MONGO_URI', 'JWT_SECRET', 'CLIENT_URL']) {
  if (!process.env[name]) { console.error(`Missing ${name} in .env`); process.exit(1); }
}

mongoose.connect(process.env.MONGO_URI).then(() => {
  const server = http.createServer(createApp());
  attachSocket(server);
  const port = process.env.PORT || 5050;
  server.listen(port, () => console.log(`Server on ${port}`));
}).catch((err) => { console.error('MongoDB connection failed:', err.message); process.exit(1); });
