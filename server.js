// ============================================================
//   PAW SEVA — server.js 
//   All routes properly mounted
// ============================================================

const express   = require('express');
const cors      = require('cors');
const dotenv    = require('dotenv');
const connectDB = require('./config/db');

dotenv.config();
connectDB();

const app = express();

// ── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: '*', credentials: false }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Routes ────────────────────────────────────────────────────
const { track, authGate } = require('./middleware/track'); // CHANGE
app.use(track);                  // CHANGE: activity log
// CHANGE: security (Render ek proxy ke peeche hai, isliye trust proxy)
const security = require('./middleware/security');
app.set('trust proxy', 1);
app.use(security.headers);
app.use('/api', security.general);
app.use('/api/auth', security.auth);
app.use('/api/auth', authGate);  // CHANGE: admin ke login toggles

app.use('/api/auth',       require('./routes/auth'));
app.use('/api/users',      require('./routes/users'));
app.use('/api/rescues',    require('./routes/rescues'));
app.use('/api/donations',  require('./routes/donations'));
app.use('/api/feeding',    require('./routes/feeding'));
app.use('/api/activities', require('./routes/activities'));
app.use('/api/stories', require('./routes/stories'));   // v5: stories banner
app.use('/api/campaigns', require('./routes/campaigns')); // CHANGE
app.use('/api/admin',     require('./routes/admin'));     // CHANGE
app.use('/api/settings',      require('./routes/settings'));      // CHANGE
app.use('/api/notifications', require('./routes/notifications')); // CHANGE
app.use('/api/community', require('./routes/community')); // CHANGE
app.use('/api/animals',   require('./routes/animals'));   // CHANGE
app.use('/api/me',        require('./routes/me'));        // CHANGE


// ── Health check ──────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '🐾 Paw Seva API is running! v4.0',
    endpoints: ['/api/auth', '/api/users', '/api/rescues', '/api/donations', '/api/feeding', '/api/activities']
  });
});

// ── 404 ───────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ── Error handler ─────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Server Error:', err.stack);
  res.status(500).json({ success: false, message: err.message || 'Internal server error.' });
});

// ── Start ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, async () => {
  console.log(`\n🚀 Paw Seva backend running on http://localhost:${PORT}`);
  console.log(`📦 Environment: ${process.env.NODE_ENV || 'development'}`);
  // Seed admin
  try {
    const User = require('./models/User');
    const exists = await User.findOne({ email: process.env.ADMIN_EMAIL || 'admin@pawseva.com' });
    if (!exists) {
      await User.create({
        name:     process.env.ADMIN_NAME     || 'Prakash',
        email:    process.env.ADMIN_EMAIL    || 'admin@pawseva.com',
        password: process.env.ADMIN_PASSWORD || require('crypto').randomBytes(24).toString('hex'), // CHANGE: koi default password nahi
        role:     'admin',
      });
      console.log('✅ Default admin created.');
    }
  } catch (err) { console.error('Admin seed error:', err.message); }
});
require('./utils/live').attach(server); // CHANGE: WebSocket


// //   PAW SEVA — Backend Server
// //   Entry point: loads env, connects DB, mounts all routes


// const express  = require('express');
// const cors     = require('cors');
// const dotenv   = require('dotenv');
// const connectDB = require('./config/db');

// // Existing routes:

// // app.use('/api/activities', activityRoutes);

// // Load environment variables from .env file
// dotenv.config();

// // Connect to MongoDB
// connectDB();

// // Seed default admin if not present
// const seedAdmin = async () => {
//   try {
//     const User = require('./models/User');
//     const exists = await User.findOne({ email: process.env.ADMIN_EMAIL });
//     if (!exists) {
//       await User.create({
//         name:     process.env.ADMIN_NAME     || 'Prakash',
//         email:    process.env.ADMIN_EMAIL    || 'admin@pawseva.com',
//         password: process.env.ADMIN_PASSWORD || require('crypto').randomBytes(24).toString('hex'), // CHANGE: koi default password nahi
//         role:     'admin',
//       });
//       console.log('✅ Default admin account created.');
//     }
//   } catch (err) {
//     console.error('Admin seed error:', err.message);
//   }
// };

// const app = express();

// // ── Middleware ────────────────────────────────────────────────────────────────

// // CORS — allow your frontend origin
// app.use(cors({
//   origin: '*',
//   credentials: false,
// }));

// // app.use(cors({
// //   origin: [
// //     process.env.FRONTEND_URL || 'http://127.0.0.1:5500',
// //     'http://localhost:5500',
// //     'http://localhost:3000',
// //   ],
// //   credentials: true,
// // }));

// // Parse incoming JSON bodies
// app.use(express.json());

// // Parse URL-encoded bodies (for form submissions)
// app.use(express.urlencoded({ extended: true }));

// // ── Routes ────────────────────────────────────────────────────────────────────
// app.use('/api/auth',      require('./routes/auth'));
// app.use('/api/users',     require('./routes/users'));
// app.use('/api/rescues',   require('./routes/rescues'));
// app.use('/api/donations', require('./routes/donations'));
// app.use('/api/feeding',   require('./routes/feeding'));
// app.use('/api/activities', require('./routes/activities'));

// // ── Health check ──────────────────────────────────────────────────────────────
// app.get('/', (req, res) => {
//   res.json({
//     success: true,
//     message: '🐾 Paw Seva API is running!',
//     version: '1.0.0',
//     endpoints: {
//       auth:      '/api/auth',
//       users:     '/api/users      (admin only)',
//       rescues:   '/api/rescues',
//       donations: '/api/donations',
//       feeding:   '/api/feeding',
//     },
//   });
// });

// // ── 404 handler ───────────────────────────────────────────────────────────────
// app.use((req, res) => {
//   res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
// });

// // ── Global error handler ──────────────────────────────────────────────────────
// app.use((err, req, res, next) => {
//   console.error('Server Error:', err.stack);
//   res.status(500).json({ success: false, message: err.message || 'Internal server error.' });
// });

// // ── Start server ──────────────────────────────────────────────────────────────
// const PORT = process.env.PORT || 5000;

// app.listen(PORT, async () => {
//   console.log(`\n🚀 Paw Seva backend running on http://localhost:${PORT}`);
//   console.log(`📦 Environment : ${process.env.NODE_ENV || 'development'}`);
//   await seedAdmin();
// });
