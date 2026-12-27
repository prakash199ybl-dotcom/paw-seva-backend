// CHANGE: nayi file — security headers aur rate limit
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const limiter = (limit, message, extra) => rateLimit({
  windowMs: 15 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message }, ...extra,
});
module.exports = {
  headers: helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }),
  // sab requests (website aur admin khud bhi refresh karte hain, isliye limit badi hai)
  general: limiter(2000, 'Bahut zyada requests. Thodi der baad try karein.'),
  // login, signup, OTP: 15 minute mein 30 koshish
  auth: limiter(30, 'Bahut zyada koshish. 15 minute baad try karein.', { skip: (req) => req.method !== 'POST' }),
};
