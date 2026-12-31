// ============================================================
//   PAW SEVA — controllers/socialAuthController.js (v5.2)
//   Google Sign-In (ID token) + frontend ke liye public config.
//   Google client SECRET ki zaroorat nahi, sirf GOOGLE_CLIENT_ID.
// ============================================================
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { checkSignupOTP, clearSignupOTP } = require('./authController'); // CHANGE
const { CITIES, match } = require('../utils/cities');
const { smsConfigured, whatsappConfigured } = require('../utils/otpDelivery');

const ROLES = ['Donor', 'Volunteer', 'Feeder', 'NGO'];
const googleClient = new OAuth2Client();

// ── Frontend ko batao kya-kya login available hai ─────────────
const publicConfig = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    success: true,
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
    instagramUrl:   process.env.INSTAGRAM_URL || null,
    smsOtp:         smsConfigured(),
    whatsappOtp:    whatsappConfigured(),
  });
};

// ── POST /api/auth/google  { credential, role?, city? } ───────
const googleLogin = async (req, res) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return res.status(503).json({ success: false, message: 'Google login is not set up yet.' });

    const credential = String((req.body && req.body.credential) || '');
    if (!credential) return res.status(400).json({ success: false, message: 'Google credential is missing.' });

    // Google ka token verify: signature, audience (hamara client id), expiry, issuer
    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId });
      payload = ticket.getPayload();
    } catch (e) {
      return res.status(401).json({ success: false, message: 'The Google sign-in is invalid or expired. Please try again.' });
    }
    if (!payload || !payload.sub || !payload.email || payload.email_verified !== true) {
      return res.status(401).json({ success: false, message: 'The email of this Google account is not verified.' });
    }
    const email = String(payload.email).toLowerCase();

    // CHANGE: mobile, role aur city ke bina Google account nahi banega
    let user = await User.findOne({ googleId: payload.sub });
    if (!user && await User.findOne({ email })) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists. Please log in with mobile OTP.' });
    }
    if (user && (user.role === 'admin' || user.isActive === false)) {
      return res.status(403).json({ success: false, message: user.role === 'admin' ? 'Admin accounts cannot log in with Google.' : 'Your account is disabled.' });
    }
    const needPhone = !user || !user.phone;
    const needCity  = !user || !user.city;          // city khali = profile kabhi poori nahi hui
    if (needPhone || needCity) {
      const body = req.body || {};
      const askProfile = (message) => res.status(message ? 400 : 200).json({
        success: false, needProfile: true, needPhone, canChooseRole: needCity, cities: CITIES, message: message || 'Please complete your profile.',
        profile: { name: user ? user.name : String(payload.name || email.split('@')[0]).slice(0, 60), phone: (user && user.phone) || '',
          role: user ? user.role : '', city: match(user && user.city) },
      });
      if (!body.complete) return askProfile();

      const name = String(body.name || '').trim().slice(0, 60);
      const role = needCity ? body.role : user.role;
      const city = needCity ? String(body.city || '') : user.city;
      const phone = needPhone ? String(body.phone || '') : user.phone;
      if (!name) return askProfile('Enter your name.');
      if (needCity && !ROLES.includes(role)) return askProfile('Choose your role.');
      if (needCity && !CITIES.includes(city)) return askProfile('Choose your city.');
      if (needPhone) {
        if (!/^\d{10}$/.test(phone)) return askProfile('Enter a valid 10-digit mobile number.');
        if (await User.findOne({ phone })) return askProfile('This mobile number is already registered. Please log in with it.');
        const otpError = await checkSignupOTP(phone, body.otp);
        if (otpError) return askProfile(otpError);
      }
      if (!user) user = new User({ email, googleId: payload.sub, authProvider: 'google' });
      Object.assign(user, { name, role, city, phone });
      await user.save();
      clearSignupOTP(phone);
    }

    if (user.isActive === false) return res.status(403).json({ success: false, message: 'Your account is disabled.' });
    if (user.role === 'admin')   return res.status(403).json({ success: false, message: 'Admin accounts cannot log in with Google.' });

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });
    res.json({
      success: true,
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone, city: user.city || '' },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { googleLogin, publicConfig };