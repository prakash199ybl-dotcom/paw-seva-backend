// CHANGE: nayi file — animal profiles aur adoption
const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true, maxlength: 40 },
  species:     { type: String, enum: ['Dog', 'Cat', 'Cow', 'Bird', 'Other'], default: 'Dog' },
  city:        { type: String, required: true },
  area:        { type: String, default: '', maxlength: 80 },   // sirf ilaka, exact address nahi
  description: { type: String, default: '', maxlength: 400 },
  photo:       { type: String, default: '' },
  vaccinated:  { type: Boolean, default: false },
  adoption:    { type: Boolean, default: false },
  lastFed:     { type: Date, default: null },
  approved:    { type: Boolean, default: false },
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  interested:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });
module.exports = mongoose.model('Animal', schema);
