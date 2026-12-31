// CHANGE: nayi file — campaigns (list sabke liye, badlav sirf admin)
const express  = require('express');
const router   = express.Router();
const Campaign = require('../models/Campaign');
const Donation = require('../models/Donation');
const { protect }   = require('../middleware/auth');
const { adminOnly } = require('../middleware/adminOnly');

const fail = (res, err) => res.status(err.code === 11000 || err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500)
  .json({ success: false, message: err.code === 11000 ? 'A campaign with this name already exists.' : err.message });

router.get('/', async (req, res) => {
  try {
    const [list, sums] = await Promise.all([
      Campaign.find().sort({ createdAt: -1 }).lean(),
      Donation.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: '$campaign', total: { $sum: '$amount' } } }]),
    ]);
    const raised = Object.fromEntries(sums.map(s => [s._id, s.total]));
    res.json({ success: true, campaigns: list.map(c => ({ ...c, raised: raised[c.name] || 0 })) });
  } catch (err) { fail(res, err); }
});

router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const { name, goal, endsAt } = req.body;
    res.status(201).json({ success: true, campaign: await Campaign.create({ name, goal, endsAt: endsAt || null }) });
  } catch (err) { fail(res, err); }
});

router.patch('/:id', protect, adminOnly, async (req, res) => {
  try {
    const status = req.body.status === 'completed' ? 'completed' : 'active';
    const campaign = await Campaign.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found.' });
    res.json({ success: true, campaign });
  } catch (err) { fail(res, err); }
});

router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    await Campaign.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { fail(res, err); }
});

module.exports = router;
