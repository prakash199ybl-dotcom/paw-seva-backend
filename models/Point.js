// CHANGE: nayi file — seva points (key unique: ek kaam ke points ek hi baar)
const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  user:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  key:    { type: String, required: true, unique: true },
  type:   { type: String, enum: ['post', 'feed', 'help'], required: true },
  points: { type: Number, required: true },
}, { timestamps: true });
module.exports = mongoose.model('Point', schema);
