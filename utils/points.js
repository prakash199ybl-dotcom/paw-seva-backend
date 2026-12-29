// CHANGE: nayi file — points dena
const Point = require('../models/Point');
const VALUES = { post: 10, feed: 5, help: 20 };
const dayStart = () => new Date(Math.floor((Date.now() + 330 * 60000) / 864e5) * 864e5 - 330 * 60000); // India ka din

async function award(userId, type, key) {
  try {
    if (!userId) return;
    // feeding: din mein sirf 2 baar
    if (type === 'feed' && await Point.countDocuments({ user: userId, type, createdAt: { $gte: dayStart() } }) >= 2) return;
    await Point.create({ user: userId, type, key: `${type}:${key}`, points: VALUES[type] });
  } catch (err) { if (err.code !== 11000) console.error('Points error:', err.message); }
}
module.exports = { award };
