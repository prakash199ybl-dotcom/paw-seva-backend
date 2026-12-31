// CHANGE: nayi file — admin dashboard summary aur password change
const express = require('express');
const router  = express.Router();
const User = require('../models/User'), Rescue = require('../models/Rescue'), Donation = require('../models/Donation');
const FeedingLog = require('../models/FeedingLog'), Activity = require('../models/Activity'), Story = require('../models/Story');
const { protect }   = require('../middleware/auth');
const { adminOnly } = require('../middleware/adminOnly');
const Log = require('../models/Log'), Setting = require('../models/Setting');

router.use(protect, adminOnly);

router.get('/summary', async (req, res) => {
  try {
    const [users, rescues, openRescues, feed, money, pendingPosts, pendingStories] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      Rescue.countDocuments(),
      Rescue.countDocuments({ status: { $in: ['pending', 'active'] } }),
      FeedingLog.aggregate([{ $group: { _id: null, animals: { $sum: '$animalCount' } } }]),
      Donation.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Activity.countDocuments({ isApproved: false }),
      Story.countDocuments({ status: 'pending' }),
    ]);
    // CHANGE: pichhle 7 din ke rescues (India time)
    const dayKey = (d) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
    const recent = await Rescue.find({ createdAt: { $gte: new Date(Date.now() - 7 * 864e5) } }).select('createdAt').lean();
    const weekly = [6, 5, 4, 3, 2, 1, 0].map(n => {
      const date = dayKey(new Date(Date.now() - n * 864e5));
      return { date, count: recent.filter(r => dayKey(r.createdAt) === date).length };
    });
    const [volunteers, feedings] = await Promise.all([User.countDocuments({ role: 'Volunteer' }), FeedingLog.countDocuments()]);
    res.json({ success: true, weekly, volunteers, feedings,
      summary: { users, rescues, openRescues, animals: feed[0]?.animals || 0, donations: money[0]?.total || 0, pendingPosts, pendingStories },
      system: {
        'Media upload (Cloudinary)': process.env.CLOUDINARY_CLOUD_NAME ? 'Set' : 'Not set',
        'Show posts without approval': process.env.STORY_AUTO_APPROVE === 'true' ? 'ON' : 'OFF',
        'OTP on screen (test mode)': process.env.OTP_SHOW_ON_SCREEN === 'true' ? 'ON - turn off before launch' : 'OFF',
      },
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/password', async (req, res) => {
  try {
    const { current, next } = req.body;
    if (!current || !next || String(next).length < 10) {
      return res.status(400).json({ success: false, message: 'The new password must be at least 10 characters.' });
    }
    const user = await User.findById(req.user._id).select('+password');
    // 400 (401 nahi), taaki galat purana password logout na kare
    if (!(await user.matchPassword(String(current)))) return res.status(400).json({ success: false, message: 'The current password is wrong.' });
    user.password = String(next);
    await user.save();
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// CHANGE: activity log
router.get('/logs', async (req, res) => {
  try {
    res.json({ success: true, logs: await Log.find().sort({ createdAt: -1 }).limit(500).lean() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// CHANGE: website par announcement (khali bhejo to hat jaayega)
router.post('/announce', async (req, res) => {
  try {
    const s = await Setting.current();
    s.announcement = String(req.body.text || '').trim().slice(0, 200);
    await s.save();
    res.json({ success: true, announcement: s.announcement });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// CHANGE: rescue par volunteer bhejna
router.patch('/rescues/:id/assign', async (req, res) => {
  try {
    const helper = await User.findOne({ _id: req.body.userId, isActive: true, role: { $in: ['Volunteer', 'NGO'] } });
    if (!helper) return res.status(400).json({ success: false, message: 'Choose a volunteer or an NGO.' });
    const rescue = await Rescue.findByIdAndUpdate(req.params.id, { assignedTo: helper._id, status: 'active' }, { new: true });
    if (!rescue) return res.status(404).json({ success: false, message: 'Rescue not found.' });
    res.json({ success: true, rescue });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// CHANGE: registered user ko NGO partner banana
router.patch('/ngo', async (req, res) => {
  try {
    const key = String(req.body.contact || '').trim();
    const user = key && await User.findOne({ role: { $ne: 'admin' }, $or: [{ phone: key }, { email: key.toLowerCase() }] });
    if (!user) return res.status(404).json({ success: false, message: 'No user found with this phone or email. They must sign up first.' });
    user.role = 'NGO';
    await user.save();
    res.json({ success: true, user: { name: user.name } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/account', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 60);
    if (!name) return res.status(400).json({ success: false, message: 'Enter a name.' });
    await User.updateOne({ _id: req.user._id }, { name });
    res.json({ success: true, name });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// CHANGE: 1 saal se purane band rescues aur activity logs hatao
router.delete('/purge', async (req, res) => {
  try {
    const old = { createdAt: { $lt: new Date(Date.now() - 365 * 864e5) } };
    const [r, l] = await Promise.all([Rescue.deleteMany({ ...old, status: { $in: ['resolved', 'dismissed'] } }), Log.deleteMany(old)]);
    res.json({ success: true, rescues: r.deletedCount, logs: l.deletedCount });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
