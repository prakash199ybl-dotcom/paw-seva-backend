// CHANGE: nayi file — admin ke campaigns
const mongoose = require('mongoose');
module.exports = mongoose.model('Campaign', new mongoose.Schema({
  name:   { type: String, required: true, trim: true, maxlength: 100, unique: true },
  goal:   { type: Number, required: true, min: 1 },
  endsAt: { type: Date, default: null },
  status: { type: String, enum: ['active', 'completed'], default: 'active' },
}, { timestamps: true }));
