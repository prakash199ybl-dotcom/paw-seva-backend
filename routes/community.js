// CHANGE: nayi file — verification, city help room, map
const express  = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const router   = express.Router();
const User = require('../models/User'), Message = require('../models/Message'), Counter = require('../models/Counter');
const FeedingLog = require('../models/FeedingLog'), PushSub = require('../models/PushSub'), Log = require('../models/Log');
const { protect }   = require('../middleware/auth');
const { adminOnly } = require('../middleware/adminOnly');
const activeUser    = require('../middleware/activeUser');
const { CITIES, match } = require('../utils/cities');
const { award } = require('../utils/points');
const { push, publicKey } = require('../utils/push');
const live = require('../utils/live');
const media = require('../utils/media');

const MEMBER_ROLES = ['Volunteer', 'Feeder', 'NGO'];
const HIDE_MS = 24 * 3600 * 1000;
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (err) { res.status(err.name === 'CastError' || err.name === 'ValidationError' ? 400 : 500).json({ success: false, message: err.message }); }
};
const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });
const isAdmin = (req) => req.dbUser.role === 'admin';
const member = (req, res, next) => (isAdmin(req) || req.dbUser.verifyStatus === 'approved') ? next() : bad(res, 'Only for verified members.', 403);

// Chat mein sirf ID aur role: naam, number, email kabhi nahi
function view(m) {
  const hidden = m.status === 'solved' || Date.now() - new Date(m.createdAt) > HIDE_MS;
  return { _id: m._id, room: m.room, pwsId: m.pwsId, role: m.role, kind: m.kind, text: m.text, image: m.image,
    landmark: hidden ? '' : m.landmark, lat: hidden ? null : m.lat, lng: hidden ? null : m.lng,
    status: m.status, helperPws: m.helperPws, createdAt: m.createdAt };
}

async function nextPwsId() {
  const c = await Counter.findOneAndUpdate({ _id: 'pws' }, { $inc: { n: 1 } }, { new: true, upsert: true });
  return 'PWS' + String(c.n).padStart(2, '0');
}

router.use(protect, activeUser);

router.get('/me', wrap(async (req, res) => {
  const u = req.dbUser;
  res.json({ success: true, cities: CITIES, vapid: publicKey(), me: {
    role: u.role, pwsId: u.pwsId || '', status: u.role === 'admin' ? 'approved' : u.verifyStatus || 'none',
    cityRoom: u.cityRoom || match(u.city), blocked: u.blocked || [] } });
}));

// Member request (ya shehar badalna)
router.post('/join', wrap(async (req, res) => {
  const u = req.dbUser, city = String(req.body.city || '');
  if (!MEMBER_ROLES.includes(u.role)) return bad(res, 'The help room is only for volunteers, feeders and NGOs.', 403);
  if (!CITIES.includes(city)) return bad(res, 'Choose a city from the list.');
  const update = { cityRoom: city };
  if (!u.verifyStatus || ['none', 'rejected'].includes(u.verifyStatus)) {
    update.verifyStatus = 'pending';
    await Log.create({ action: 'Help room request', actor: u.name, admin: true });
  }
  if (u.verifyStatus === 'removed') return bad(res, 'The admin has removed you from the help room.', 403);
  await User.updateOne({ _id: u._id }, update);
  live.kick(u._id);
  res.json({ success: true, status: update.verifyStatus || u.verifyStatus, cityRoom: city });
}));

const roomOf = (req) => isAdmin(req) ? String(req.query.room || req.body.room || '') : req.dbUser.cityRoom;

router.get('/messages', member, wrap(async (req, res) => {
  const room = roomOf(req);
  const list = await Message.find({ room, pwsId: { $nin: req.dbUser.blocked || [] } }).sort({ createdAt: -1 }).limit(60).lean();
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, room, messages: list.reverse().map(view) });
}));

const sendLimit = rateLimit({ windowMs: 60000, limit: 15, keyGenerator: (req) => String(req.dbUser._id),
  message: { success: false, message: 'Slow down. Try again in a minute.' } });

router.post('/messages', member, sendLimit, wrap(async (req, res) => {
  const room = roomOf(req);
  if (!CITIES.includes(room)) return bad(res, 'Choose your city first.');
  const b = req.body, kind = b.kind === 'help' ? 'help' : 'chat';
  const text = String(b.text || '').trim(), image = media(b.image);
  if (!text && !image) return bad(res, 'Write a message or add a photo.');
  const num = (v, max) => (v !== '' && v != null && Math.abs(Number(v)) <= max ? Number(v) : null);
  const m = await Message.create({ room, kind, text, image, sender: req.dbUser._id,
    pwsId: isAdmin(req) ? 'ADMIN' : req.dbUser.pwsId, role: req.dbUser.role,
    landmark: kind === 'help' ? String(b.landmark || '').slice(0, 120) : '',
    lat: kind === 'help' ? num(b.lat, 90) : null, lng: kind === 'help' ? num(b.lng, 180) : null });
  live.emit(room, 'message', view(m));
  if (kind === 'help') {
    const others = await User.find({ _id: { $ne: req.dbUser._id }, cityRoom: room, verifyStatus: 'approved', isActive: true,
      notifications: { $ne: false }, blocked: { $ne: m.pwsId } }).select('_id').lean();
    push(others.map(x => x._id), `Help needed: ${room}`, `${m.pwsId}: ${text.slice(0, 100)}`);
  }
  res.status(201).json({ success: true, message: view(m) });
}));

async function own(req, res) {
  const m = mongoose.isValidObjectId(req.params.id) && await Message.findById(req.params.id);
  if (!m || (!isAdmin(req) && m.room !== req.dbUser.cityRoom)) { bad(res, 'Message not found.', 404); return null; }
  return m;
}
const update = (res, m) => { live.emit(m.room, 'update', view(m)); res.json({ success: true, message: view(m) }); };

router.post('/messages/:id/claim', member, wrap(async (req, res) => {
  const m = await own(req, res);
  if (!m) return;
  if (String(m.sender) === String(req.dbUser._id)) return bad(res, 'This is your own help request.');
  const taken = await Message.findOneAndUpdate({ _id: m._id, kind: 'help', status: 'open' },
    { status: 'taken', helper: req.dbUser._id, helperPws: req.dbUser.pwsId || 'ADMIN' }, { new: true });
  if (!taken) return bad(res, 'Someone else is already going.', 409);
  push([m.sender], 'Help is on the way', `${taken.helperPws} is coming`);
  update(res, taken);
}));

router.post('/messages/:id/solve', member, wrap(async (req, res) => {
  const m = await own(req, res);
  if (!m) return;
  const mine = String(m.sender) === String(req.dbUser._id);
  if (m.kind !== 'help' || !(mine || isAdmin(req) || String(m.helper) === String(req.dbUser._id))) return bad(res, 'You cannot mark this as solved.', 403);
  if (m.status !== 'solved') { m.status = 'solved'; m.solvedAt = new Date(); await m.save(); }
  // points tabhi jab madad maangne wala (ya admin) confirm kare
  if ((mine || isAdmin(req)) && m.helper && String(m.helper) !== String(m.sender)) await award(m.helper, 'help', m._id);
  update(res, m);
}));

router.post('/messages/:id/report', member, wrap(async (req, res) => {
  const m = await own(req, res);
  if (!m) return;
  const who = req.dbUser.pwsId || 'ADMIN';
  if (!m.reports.includes(who)) { m.reports.push(who); await m.save(); await Log.create({ action: 'Message report', actor: who, admin: true }); }
  res.json({ success: true });
}));

router.post('/block', member, wrap(async (req, res) => {
  const pwsId = String(req.body.pwsId || '');
  if (!/^PWS\d+$/.test(pwsId) || pwsId === req.dbUser.pwsId) return bad(res, 'You cannot block this member.');
  await User.updateOne({ _id: req.dbUser._id }, req.body.unblock ? { $pull: { blocked: pwsId } } : { $addToSet: { blocked: pwsId } });
  res.json({ success: true });
}));

router.delete('/messages/:id', adminOnly, wrap(async (req, res) => {
  const m = await Message.findByIdAndDelete(req.params.id);
  if (m) live.emit(m.room, 'delete', { _id: m._id });
  res.json({ success: true });
}));

// Map: sirf members. 7 din ki feeding aur khuli help
router.get('/map', member, wrap(async (req, res) => {
  const room = roomOf(req), since = new Date(Date.now() - 7 * 864e5);
  const [feeds, helps] = await Promise.all([
    FeedingLog.find({ lat: { $ne: null }, createdAt: { $gte: since } }).sort({ createdAt: -1 }).limit(200).lean(),
    Message.find({ room, kind: 'help', status: { $ne: 'solved' }, lat: { $ne: null }, createdAt: { $gte: new Date(Date.now() - HIDE_MS) } }).lean(),
  ]);
  res.json({ success: true, points: [
    ...feeds.map(f => ({ type: 'feed', lat: f.lat, lng: f.lng, label: `${f.animalCount} ${f.animalType} fed` })),
    ...helps.map(h => ({ type: 'help', lat: h.lat, lng: h.lng, label: `${h.pwsId}: ${h.text}` })),
  ] });
}));

router.post('/push', wrap(async (req, res) => {
  const { endpoint, keys } = req.body || {};
  if (!/^https:\/\//.test(endpoint || '') || !keys?.p256dh || !keys?.auth) return bad(res, 'The subscription is not valid.');
  await PushSub.findOneAndUpdate({ endpoint }, { user: req.dbUser._id, keys }, { upsert: true });
  res.json({ success: true });
}));

// ── Admin ──
router.get('/admin', adminOnly, wrap(async (req, res) => {
  const [requests, members, messages] = await Promise.all([
    User.find({ verifyStatus: 'pending' }).select('name role phone city cityRoom').lean(),
    User.find({ verifyStatus: 'approved' }).select('name role pwsId cityRoom').lean(),
    Message.find().sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  messages.sort((a, b) => b.reports.length - a.reports.length);
  res.json({ success: true, requests, members, messages: messages.map(m => ({ ...view(m), reports: m.reports.length })) });
}));

router.patch('/admin/members/:id', adminOnly, wrap(async (req, res) => {
  const status = { approve: 'approved', reject: 'rejected', remove: 'removed', restore: 'approved' }[req.body.action];
  const user = await User.findById(req.params.id);
  if (!status || !user) return bad(res, 'Request not found.', 404);
  if (status === 'approved' && !MEMBER_ROLES.includes(user.role)) return bad(res, 'Donors cannot become members.');
  const change = { verifyStatus: status };
  if (status === 'approved' && !user.pwsId) change.pwsId = await nextPwsId();
  await User.updateOne({ _id: user._id }, change);
  if (status !== 'approved') live.kick(user._id);
  if (status === 'approved') await Log.create({ action: 'Help room verify', to: String(user._id), message: 'You are now a verified help room member ✅' });
  res.json({ success: true, pwsId: change.pwsId || user.pwsId });
}));

module.exports = router;
