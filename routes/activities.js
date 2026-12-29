// ============================================================
//   PAW SEVA — routes/activities.js (v5.0)
//   CHANGES:
//   - POST aur DELETE ab login maangte hain (JWT)
//   - DELETE sirf owner ya admin
//   - likes kabhi negative nahi
//   - video (mediaType) support
// ============================================================
const express  = require('express');
const mongoose = require('mongoose');
const router   = express.Router();
const Activity = require('../models/Activity');
const Story    = require('../models/Story'); // CHANGE
const { adminOnly } = require('../middleware/adminOnly'); // CHANGE
// CHANGE: home page ke asli numbers ke liye
const User       = require('../models/User');
const Rescue     = require('../models/Rescue');
const FeedingLog = require('../models/FeedingLog');
const { protect } = require('../middleware/auth');
const activeUser  = require('../middleware/activeUser');

const TYPES = ['feeding', 'rescue', 'medical', 'adoption', 'shelter'];

// CHANGE: home page stats (public, sirf ginti, koi personal data nahi)
router.get('/stats', async (req, res) => {
  try {
    const active = { isActive: true };
    const [fed, resolved, volunteers, ngos, posts, userCities, postPlaces] = await Promise.all([
      FeedingLog.aggregate([{ $group: { _id: null, total: { $sum: '$animalCount' } } }]),
      Rescue.countDocuments({ status: 'resolved' }),
      User.countDocuments({ ...active, role: 'Volunteer' }),
      User.countDocuments({ ...active, role: 'NGO' }),
      Activity.countDocuments({ isApproved: true }),
      User.distinct('city', active),
      Activity.distinct('location', { isApproved: true }),
    ]);
    // "Indore, MP" aur "Indore, Madhya Pradesh" ek hi city hai
    const cities = new Set([...userCities, ...postPlaces]
      .map(c => String(c || '').split(',')[0].trim().toLowerCase())
      .filter(c => /\p{L}/u.test(c)));
    res.json({ success: true, stats: {
      animals: ((fed[0] && fed[0].total) || 0) + resolved,
      volunteers, ngos, posts, cities: cities.size,
    } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Stats load nahi hue.' });
  }
});

// CHANGE: home ke number par click karne ki detail
router.get('/stats/:key', async (req, res) => {
  try {
    const cityOf = { $trim: { input: { $arrayElemAt: [{ $split: [{ $ifNull: ['$city', ''] }, ','] }, 0] } } };
    const byCity = async (match) => (await User.aggregate([{ $match: match }, { $group: { _id: cityOf, n: { $sum: 1 } } }, { $sort: { n: -1 } }]))
      .map(x => `${x._id || 'City nahi di'}: ${x.n}`);
    let lines;
    if (req.params.key === 'animals') {
      const [logs, resolved] = await Promise.all([FeedingLog.find().sort({ createdAt: -1 }).limit(15).lean(), Rescue.countDocuments({ status: 'resolved' })]);
      lines = [`Rescue se madad: ${resolved}`, ...logs.map(l => `${new Date(l.createdAt).toLocaleDateString('en-IN')}: ${l.animalCount} ${l.animalType} ko khana`)];
    } else if (req.params.key === 'volunteers') lines = await byCity({ isActive: true, role: 'Volunteer' });
    else if (req.params.key === 'ngos') lines = (await User.find({ isActive: true, role: 'NGO' }).select('name city').lean()).map(n => `${n.name}${n.city ? ' · ' + n.city : ''}`);
    else if (req.params.key === 'posts') lines = (await Activity.find({ isApproved: true }).sort({ createdAt: -1 }).limit(10).lean()).map(p => p.caption);
    else if (req.params.key === 'cities') {
      const all = [...await User.distinct('city', { isActive: true }), ...await Activity.distinct('location', { isApproved: true })];
      lines = [...new Map(all.map(c => String(c || '').split(',')[0].trim()).filter(c => /\p{L}/u.test(c)).map(c => [c.toLowerCase(), c])).values()].sort();
    } else return res.status(404).json({ success: false, message: 'Nahi mila.' });
    res.json({ success: true, lines });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── GET: wall ki stories (public) ─────────────────────────────
router.get('/', async (req, res) => {
  try {
    // CHANGE: pagination (?page=1&limit=10)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const total = await Activity.countDocuments({ isApproved: true });
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(totalPages, Math.max(1, parseInt(req.query.page, 10) || 1));
    const activities = await Activity.find({ isApproved: true })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, activities, page, totalPages, total });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// CHANGE: admin list ?status=pending | approved
router.get('/manage', protect, adminOnly, async (req, res) => {
  try {
    const activities = await Activity.find({ isApproved: req.query.status === 'approved' })
      .sort({ createdAt: -1 }).limit(50).lean();
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, activities });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// CHANGE: admin approve (usi photo ki pending story bhi approve)
router.patch('/:id/approve', protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid id.' });
    const activity = await Activity.findByIdAndUpdate(req.params.id, { isApproved: true }, { new: true });
    if (!activity) return res.status(404).json({ success: false, message: 'Post nahi mili.' });
    await require('../utils/points').award(activity.userId, 'post', activity.image || activity._id); // CHANGE
    if (activity.image) await Story.updateMany({ mediaUrl: activity.image, status: 'pending' }, { status: 'approved' });
    res.json({ success: true, activity });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST: nayi wall post (login zaroori) ──────────────────────
router.post('/', protect, activeUser, async (req, res) => {
  try {
    const { name, type, caption, location, image, mediaType } = req.body;
    if (!name || !caption || !location) {
      return res.status(400).json({ success: false, message: 'Name, caption aur location zaroori hain.' });
    }
    // image sirf Cloudinary URL ya (purana) base64 image ho sakti hai
    if (image && !(String(image).startsWith('https://res.cloudinary.com/') || String(image).startsWith('data:image'))) {
      return res.status(400).json({ success: false, message: 'Invalid media.' });
    }
    const activity = await Activity.create({
      name:      String(name).trim().slice(0, 60),
      type:      TYPES.includes(type) ? type : 'feeding',
      caption:   String(caption).slice(0, 500),
      location:  String(location).slice(0, 80),
      image:     image || null,
      mediaType: image && mediaType === 'video' ? 'video' : 'image',
      userId:    String(req.dbUser._id),
      // CHANGE: admin approval ke baad hi wall par dikhegi
      isApproved: req.dbUser.role === 'admin' || process.env.STORY_AUTO_APPROVE === 'true',
    });
    res.status(201).json({ success: true, activity });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// CHANGE: like aur share sirf login ke baad (ek account, ek like)
router.post('/:id/like', protect, activeUser, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid id.' });
    const uid = String(req.dbUser._id), base = { _id: req.params.id, isApproved: true };
    let doc = await Activity.findOneAndUpdate({ ...base, likedBy: { $ne: uid } }, { $push: { likedBy: uid }, $inc: { likes: 1 } }, { new: true });
    const liked = !!doc;
    if (!doc) doc = await Activity.findOneAndUpdate({ ...base, likedBy: uid }, { $pull: { likedBy: uid }, $inc: { likes: -1 } }, { new: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Post nahi mili.' });
    res.json({ success: true, likes: Math.max(0, doc.likes), liked });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/:id/share', protect, activeUser, (req, res) => res.json({ success: true }));

// CHANGE: share link ke liye ek post
router.get('/item/:id', async (req, res) => {
  try {
    const activity = mongoose.isValidObjectId(req.params.id) && await Activity.findOne({ _id: req.params.id, isApproved: true }).lean();
    if (!activity) return res.status(404).json({ success: false, message: 'Post nahi mili.' });
    res.json({ success: true, activity });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── DELETE: CHANGE: sirf admin ───────────────────────────────
router.delete('/:id', protect, activeUser, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid id.' });
    }
    const activity = await Activity.findById(req.params.id);
    if (!activity) return res.status(404).json({ success: false, message: 'Story nahi mili.' });

    const isAdmin = req.dbUser.role === 'admin';
    if (!isAdmin) return res.status(403).json({ success: false, message: 'Sirf admin delete kar sakta hai.' });
    if (activity.isApproved === false) res.locals.rejectedUser = activity.userId;
    await activity.deleteOne();
    // CHANGE: admin reject kare to usi photo ki pending story bhi hatao
    if (isAdmin && activity.isApproved === false && activity.image) {
      await Story.deleteMany({ mediaUrl: activity.image, status: 'pending' });
    }
    res.json({ success: true, message: 'Story deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;