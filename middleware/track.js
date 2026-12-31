// CHANGE: nayi file — har safal kaam ka record + auth toggles
const Log = require('../models/Log');
const Setting = require('../models/Setting');

const ID = '[a-f0-9]{24}';
const idOf = (v) => (v ? String(v._id || v.id || v) : null);
// [method, path, action, extra(body, req, res)]
const RULES = [
  ['POST',   '/auth/signup',              'New signup',           () => ({ category: 'signup', admin: true })],
  ['POST',   '/auth/(login|login-phone|google)', 'Login'],
  ['PUT',    '/auth/update',              'Profile update'],
  ['POST',   '/rescues',                  'Rescue report',         () => ({ category: 'rescue', admin: true })],
  ['PATCH',  `/rescues/${ID}(/accept)?`,  'Rescue update',         (b) => ({ category: 'rescue', to: idOf(b.rescue?.reportedBy), message: `Status of your rescue: ${b.rescue?.status}` })],
  ['DELETE', `/rescues/${ID}`,            'Rescue delete'],
  ['POST',   '/donations',                'Donation pledge',       () => ({ category: 'donation', admin: true })],
  ['POST',   '/feeding',                  'Feeding log'],
  ['DELETE', `/feeding/${ID}`,            'Feeding log delete'],
  ['POST',   '/activities',               'Wall post',             (b) => ({ category: 'post', admin: !b.activity?.isApproved })],
  ['POST',   '/stories',                  'Story upload',          (b) => ({ category: 'post', admin: b.story?.status === 'pending' })],
  ['PATCH',  `/(activities|stories)/${ID}/approve`, 'Post approve', (b) => ({ category: 'post', to: idOf((b.activity || b.story)?.userId), message: 'Your post was approved ✅' })],
  ['PATCH',  `/stories/${ID}/pin`,        'Story pin/unpin'],
  ['DELETE', `/(activities|stories)/${ID}`, 'Post delete',         (b, req, res) => ({ category: 'post', to: res.locals.rejectedUser || null, message: res.locals.rejectedUser ? 'Your post was not approved.' : '' })],
  ['POST',   `/(activities|stories)/${ID}/like`,  'Like/unlike'],
  ['POST',   `/(activities|stories)/${ID}/share`, 'Share'],
  ['PATCH',  `/users/${ID}/toggle`,       'User enable/disable'],
  ['DELETE', `/users/${ID}`,              'User delete'],
  ['POST',   '/campaigns',                'New campaign',         (b) => ({ to: 'all', message: `New campaign: ${b.campaign?.name}` })],
  ['PATCH',  `/campaigns/${ID}`,          'Campaign update'],
  ['DELETE', `/campaigns/${ID}`,          'Campaign delete'],
  ['POST',   '/admin/announce',           'Announcement',          (b) => (b.announcement ? { to: 'all', message: b.announcement } : {})],
  ['PATCH',  `/admin/rescues/${ID}/assign`, 'Team dispatch',       (b) => ({ category: 'rescue', to: idOf(b.rescue?.assignedTo), message: `You have been assigned a rescue: ${b.rescue?.location}` })],
  ['PATCH',  '/admin/ngo',                'NGO partner add'],
  ['PUT',    '/admin/(password|account)', 'Admin account update'],
  ['PUT',    '/settings',                 'Settings update'],
  ['DELETE', '/admin/purge',              'Old records deleted'],
].map(([m, p, action, extra]) => [m, new RegExp(`^/api${p}/?$`), action, extra]);

function track(req, res, next) {
  const path = req.originalUrl.split('?')[0];
  const rule = RULES.find(r => r[0] === req.method && r[1].test(path));
  if (!rule) return next();
  let body = {};
  const json = res.json.bind(res);
  res.json = (data) => { body = data || {}; return json(data); };
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    const extra = rule[3] ? rule[3](body, req, res) : {};
    const who = req.dbUser || req.user || body.user || {};
    Log.create({ action: rule[2], actor: who.name || 'Visitor', ...extra })
      .catch(err => console.error('Log error:', err.message));
  });
  next();
}

// Admin ke Google / WhatsApp OTP / Instagram toggles server par lagu
async function authGate(req, res, next) {
  try {
    const s = await Setting.current();
    const off = (msg) => res.status(403).json({ success: false, message: msg });
    if (req.path === '/google' && !s.google) return off('Google login is turned off.');
    if (req.path === '/send-otp' && req.body?.channel === 'whatsapp' && !s.whatsappOtp) return off('WhatsApp OTP is turned off.');
    if (req.path === '/public-config') {
      const json = res.json.bind(res);
      res.json = (d) => json({ ...d,
        ...(s.google ? {} : { googleClientId: null }),
        ...(s.whatsappOtp ? {} : { whatsappOtp: false }),
        ...(s.instagram ? (s.instagramUrl ? { instagramUrl: s.instagramUrl } : {}) : { instagramUrl: null }) });
    }
    next();
  } catch (err) { next(err); }
}
module.exports = { track, authGate };
