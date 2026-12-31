// CHANGE: nayi file — animal profiles aur adoption
const express  = require('express');
const mongoose = require('mongoose');
const router   = express.Router();
const Animal = require('../models/Animal'), Log = require('../models/Log');
const { protect }   = require('../middleware/auth');
const { adminOnly } = require('../middleware/adminOnly');
const activeUser    = require('../middleware/activeUser');
const { CITIES } = require('../utils/cities');
const media = require('../utils/media');

const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (err) { res.status(err.name === 'CastError' || err.name === 'ValidationError' ? 400 : 500).json({ success: false, message: err.message }); }
};
const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });
const member = (req, res, next) => (req.dbUser.role === 'admin' || req.dbUser.verifyStatus === 'approved') ? next() : bad(res, 'Only for verified members.', 403);
const view = (a) => ({ _id: a._id, name: a.name, species: a.species, city: a.city, area: a.area, description: a.description,
  photo: a.photo, vaccinated: a.vaccinated, adoption: a.adoption, lastFed: a.lastFed, approved: a.approved });

router.get('/', wrap(async (req, res) => {
  const q = { approved: true };
  if (req.query.adoption === '1') q.adoption = true;
  if (CITIES.includes(req.query.city)) q.city = req.query.city;
  res.json({ success: true, animals: (await Animal.find(q).sort({ createdAt: -1 }).limit(100).lean()).map(view) });
}));

router.get('/admin', protect, adminOnly, wrap(async (req, res) => {
  const list = await Animal.find().populate('interested', 'name phone email').sort({ approved: 1, createdAt: -1 }).lean();
  res.json({ success: true, animals: list.map(a => ({ ...view(a), interested: a.interested.map(u => ({ name: u.name, phone: u.phone, email: u.email })) })) });
}));

router.use(protect, activeUser);

router.post('/', member, wrap(async (req, res) => {
  const { name, species, city, area, description, vaccinated, adoption } = req.body;
  if (!CITIES.includes(city)) return bad(res, 'Choose a city from the list.');
  const isAdmin = req.dbUser.role === 'admin';
  const animal = await Animal.create({ name, species, city, area, description, photo: media(req.body.photo),
    vaccinated: !!vaccinated, adoption: !!adoption, approved: isAdmin, createdBy: req.dbUser._id });
  if (!isAdmin) await Log.create({ action: 'Animal profile', actor: req.dbUser.name, admin: true });
  res.status(201).json({ success: true, animal: view(animal) });
}));

router.post('/:id/fed', member, wrap(async (req, res) => {
  const a = await Animal.findOneAndUpdate({ _id: req.params.id, approved: true }, { lastFed: new Date() }, { new: true });
  return a ? res.json({ success: true, animal: view(a) }) : bad(res, 'Not found.', 404);
}));

router.post('/:id/interested', wrap(async (req, res) => {
  const a = mongoose.isValidObjectId(req.params.id) && await Animal.findOneAndUpdate({ _id: req.params.id, approved: true, adoption: true },
    { $addToSet: { interested: req.dbUser._id } });
  if (!a) return bad(res, 'Not found.', 404);
  await Log.create({ action: `Adoption interest (${a.name})`, actor: req.dbUser.name, admin: true });
  res.json({ success: true });
}));

router.patch('/:id', adminOnly, wrap(async (req, res) => {
  const change = {};
  for (const k of ['approved', 'vaccinated', 'adoption']) if (typeof req.body[k] === 'boolean') change[k] = req.body[k];
  const a = await Animal.findByIdAndUpdate(req.params.id, change, { new: true });
  return a ? res.json({ success: true }) : bad(res, 'Not found.', 404);
}));
router.delete('/:id', adminOnly, wrap(async (req, res) => { await Animal.findByIdAndDelete(req.params.id); res.json({ success: true }); }));

module.exports = router;
