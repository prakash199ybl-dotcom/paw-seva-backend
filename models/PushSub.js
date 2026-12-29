// CHANGE: nayi file — push notification ke liye phone/browser
const mongoose = require('mongoose');
module.exports = mongoose.model('PushSub', new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  endpoint: { type: String, required: true, unique: true },
  keys:     { p256dh: String, auth: String },
}, { timestamps: true }));
