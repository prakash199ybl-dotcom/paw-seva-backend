// CHANGE: nayi file — My Seva profile aur city leaderboard
const express = require('express');
const router  = express.Router();
const User = require('../models/User'), Point = require('../models/Point'), Activity = require('../models/Activity');
const FeedingLog = require('../models/FeedingLog'), Rescue = require('../models/Rescue'), Message = require('../models/Message');
const { protect } = require('../middleware/auth');
const activeUser  = require('../middleware/activeUser');
const { CITIES } = require('../utils/cities');
const media = require('../utils/media');

router.use(protect, activeUser);

router.get('/', async (req, res) => {
  try {
    const u = req.dbUser, id = u._id;
    const [sum, posts, feeds, animals, rescues, helps] = await Promise.all([
      Point.aggregate([{ $match: { user: id } }, { $group: { _id: null, total: { $sum: '$points' } } }]),
      Activity.find({ userId: String(id) }).sort({ createdAt: -1 }).limit(12).lean(),
      FeedingLog.countDocuments({ feeder: id }),
      FeedingLog.aggregate([{ $match: { feeder: id } }, { $group: { _id: null, total: { $sum: '$animalCount' } } }]),
      Rescue.countDocuments({ reportedBy: id }),
      Message.countDocuments({ helper: id, status: 'solved' }),
    ]);
    const approved = await Activity.countDocuments({ userId: String(id), isApproved: true });
    const badges = [[approved >= 1, 'First Post'], [rescues >= 1, 'First Rescue'], [feeds >= 7, '7 Feedings'],
      [feeds >= 30, '30 Feedings'], [helps >= 1, 'First Help'], [helps >= 10, 'City Hero']].filter(b => b[0]).map(b => b[1]);
    res.json({ success: true, profile: { name: u.name, role: u.role, city: u.city || '', photo: u.photo || '', pwsId: u.pwsId || '',
      points: sum[0]?.total || 0, feedings: feeds, animalsFed: animals[0]?.total || 0, rescues, helps, badges,
      posts: posts.map(p => ({ caption: p.caption, image: p.image, mediaType: p.mediaType, approved: p.isApproved, createdAt: p.createdAt })) } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/photo', async (req, res) => {
  try {
    const photo = media(req.body.photo);
    if (!photo) return res.status(400).json({ success: false, message: 'The photo link is not valid.' });
    await User.updateOne({ _id: req.dbUser._id }, { photo });
    res.json({ success: true, photo });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Top helpers this month (naam ka pehla hissa hi)
router.get('/leaderboard', async (req, res) => {
  try {
    const city = CITIES.includes(req.query.city) ? req.query.city : '';
    const now = new Date(Date.now() + 330 * 60000);
    const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 330 * 60000);
    const rows = await Point.aggregate([{ $match: { createdAt: { $gte: since } } },
      { $group: { _id: '$user', points: { $sum: '$points' } } }, { $sort: { points: -1 } }, { $limit: 500 }]);
    const users = await User.find({ _id: { $in: rows.map(r => r._id) }, isActive: true, role: { $ne: 'admin' } }).select('name city cityRoom role').lean();
    const byId = new Map(users.map(x => [String(x._id), x]));
    const top = rows.map(r => ({ u: byId.get(String(r._id)), points: r.points }))
      .filter(r => r.u && (!city || r.u.cityRoom === city || String(r.u.city).split(',')[0].trim().toLowerCase() === city.toLowerCase()))
      .slice(0, 20).map(r => ({ name: String(r.u.name).split(' ')[0], role: r.u.role, points: r.points }));
    res.json({ success: true, top, cities: CITIES });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});
module.exports = router;
