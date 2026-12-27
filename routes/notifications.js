// CHANGE: nayi file — dashboard aur admin ke in-app notifications
const express = require('express');
const router  = express.Router();
const Log = require('../models/Log'), Setting = require('../models/Setting'), User = require('../models/User');
const Rescue = require('../models/Rescue'), Activity = require('../models/Activity');
const { protect } = require('../middleware/auth');
const activeUser  = require('../middleware/activeUser');

router.use(protect, activeUser);

router.get('/', async (req, res) => {
  try {
    const me = req.dbUser, isAdmin = me.role === 'admin';
    const { notify } = await Setting.current();
    const on = me.notifications !== false;
    let items = [];
    if (on) {
      const off = ['rescue', 'post', 'donation', 'signup'].filter(k => !notify[k]);
      const mine = [{ to: String(me._id) }, { to: 'all' }];
      const logs = await Log.find({ $or: isAdmin ? [...mine, { admin: true }] : mine, category: { $nin: off } })
        .sort({ createdAt: -1 }).limit(20).lean();
      items = logs.map(l => ({ id: l._id, at: l.createdAt, text: isAdmin && l.admin ? `${l.action}: ${l.actor}` : l.message || l.action }));
      if (notify.weekly) {
        const since = { createdAt: { $gte: new Date(Date.now() - 7 * 864e5) } };
        const [r, p] = await Promise.all([Rescue.countDocuments(since), Activity.countDocuments({ ...since, isApproved: true })]);
        items.push({ id: 'weekly', at: null, text: `Pichhle 7 din: ${p} posts, ${r} rescue reports` });
      }
    }
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, on, items });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/toggle', async (req, res) => {
  try {
    await User.updateOne({ _id: req.dbUser._id }, { notifications: req.body.on === true });
    res.json({ success: true, on: req.body.on === true });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});
module.exports = router;
