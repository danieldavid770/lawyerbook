const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const multer = require('multer');
const { UPLOADS } = require('./services');

// Route modules that own rate limiters are factories, so each app (and test file) gets fresh counters
function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Render sits behind one proxy; needed for per-IP rate limiting
  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_URL }));
  app.use(express.json({ limit: '20kb' }));
  if (process.env.NODE_ENV !== 'production') {
    app.use('/uploads', express.static(UPLOADS, { setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin') }));
  }

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', require('./routes/auth')());
  app.use('/api/users', require('./routes/users'));
  app.use('/api/posts', require('./routes/posts')());
  app.use('/api/ai', require('./routes/ai')());
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', require('./routes/social')());
  app.use((req, res) => res.status(404).json({ message: 'לא נמצא' }));

  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'התמונה גדולה מדי (עד 5MB)' : 'העלאה לא תקינה' });
    }
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ message: status === 500 ? 'שגיאה בשרת' : err.message });
  });
  return app;
}

module.exports = createApp;
