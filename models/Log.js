// CHANGE: nayi file — activity log, notifications bhi isi se
const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  action:   { type: String, required: true },
  actor:    { type: String, default: 'Visitor' },
  category: { type: String, default: null },   // rescue | post | donation | signup
  to:       { type: String, default: null },   // userId ya 'all' (user notification)
  message:  { type: String, default: '' },     // user ko dikhne wala text
  admin:    { type: Boolean, default: false }, // admin notification
}, { timestamps: true });
schema.index({ createdAt: -1 });
module.exports = mongoose.model('Log', schema);
