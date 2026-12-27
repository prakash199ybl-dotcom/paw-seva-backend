// CHANGE: nayi file — website settings (ek hi document)
const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  key:          { type: String, default: 'site', unique: true },
  orgName:      { type: String, default: 'Paw Seva' },
  email:        { type: String, default: 'pawseva01@gmail.com' },
  phone:        { type: String, default: '+91 7049070277' },
  city:         { type: String, default: 'Indore (MP), India' },
  primaryColor: { type: String, default: '#1e4d3f' },
  accentColor:  { type: String, default: '#f4a24d' },
  bannerText:   { type: String, default: 'Share your animal feeding or rescue story with the community!' },
  announcement: { type: String, default: '' },
  instagramUrl: { type: String, default: '' },
  adminTheme:   { type: String, default: 'dark' },
  perPage:      { type: Number, default: 25 },
  google:       { type: Boolean, default: true },
  whatsappOtp:  { type: Boolean, default: true },
  instagram:    { type: Boolean, default: true },
  otpProvider:  { type: String, default: 'msg91' },
  // CHANGE: bahar ki services (abhi judi nahi, sirf choice save hoti hai)
  channels: {
    email:    { type: Boolean, default: false },
    sms:      { type: Boolean, default: false },
    whatsapp: { type: Boolean, default: false },
  },
  notify: {
    rescue:   { type: Boolean, default: true },
    post:     { type: Boolean, default: true },
    donation: { type: Boolean, default: true },
    signup:   { type: Boolean, default: true },
    weekly:   { type: Boolean, default: true },
  },
});
const Setting = mongoose.model('Setting', schema);
Setting.current = async () => (await Setting.findOne({ key: 'site' })) || new Setting();
module.exports = Setting;
