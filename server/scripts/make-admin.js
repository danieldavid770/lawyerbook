require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const { User } = require('../src/models');

(async () => {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw new Error('Usage: npm run make-admin -- you@example.com');
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate({ email }, { role: 'admin' });
  console.log(user ? `${email} is now an admin` : `No user with email ${email} (register first)`);
  await mongoose.disconnect();
})().catch((err) => { console.error(err.message); process.exit(1); });
