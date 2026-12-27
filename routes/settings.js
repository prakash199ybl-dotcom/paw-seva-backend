// CHANGE: nayi file — website settings (padhna sabko, badalna sirf admin)
const express = require('express');
const router  = express.Router();
const Setting = require('../models/Setting');
const { protect }   = require('../middleware/auth');
const { adminOnly } = require('../middleware/adminOnly');

router.get('/', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, settings: await Setting.current() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/', protect, adminOnly, async (req, res) => {
  try {
    const s = await Setting.current();
    const b = req.body || {};
    for (const k of ['orgName', 'email', 'phone', 'city', 'bannerText']) if (typeof b[k] === 'string') s[k] = b[k].trim().slice(0, 200);
    for (const k of ['primaryColor', 'accentColor']) if (/^#[0-9a-f]{6}$/i.test(b[k])) s[k] = b[k];
    if (typeof b.instagramUrl === 'string') s.instagramUrl = /^https:\/\/(www\.)?instagram\.com\//i.test(b.instagramUrl) ? b.instagramUrl : '';
    if (['dark', 'light'].includes(b.adminTheme)) s.adminTheme = b.adminTheme;
    if ([10, 25, 50].includes(Number(b.perPage))) s.perPage = Number(b.perPage);
    for (const k of ['google', 'whatsappOtp', 'instagram']) if (typeof b[k] === 'boolean') s[k] = b[k];
    for (const k of ['rescue', 'post', 'donation', 'signup', 'weekly']) if (typeof b.notify?.[k] === 'boolean') s.notify[k] = b.notify[k];
    if (['twilio', 'msg91', 'textlocal'].includes(b.otpProvider)) s.otpProvider = b.otpProvider;
    for (const k of ['email', 'sms', 'whatsapp']) if (typeof b.channels?.[k] === 'boolean') s.channels[k] = b.channels[k];
    await s.save();
    res.json({ success: true, settings: s });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});
module.exports = router;
