// CHANGE: nayi file — city help room ke messages
const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  room:     { type: String, required: true },          // city
  sender:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pwsId:    String,
  role:     String,
  kind:     { type: String, enum: ['chat', 'help'], default: 'chat' },
  text:     { type: String, default: '', maxlength: 500 },
  image:    { type: String, default: '' },
  landmark: { type: String, default: '', maxlength: 120 },
  lat:      { type: Number, default: null },
  lng:      { type: Number, default: null },
  status:   { type: String, enum: ['open', 'taken', 'solved'], default: 'open' },
  helper:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  helperPws:{ type: String, default: '' },
  solvedAt: { type: Date, default: null },
  reports:  [String],                                   // report karne walon ke ID
}, { timestamps: true });
schema.index({ room: 1, createdAt: -1 });
module.exports = mongoose.model('Message', schema);
