// CHANGE: nayi file — phone par push notification (VAPID keys Render par)
const webpush = require('web-push');
const PushSub = require('../models/PushSub');

const publicKey = () => process.env.VAPID_PUBLIC_KEY || '';
let ready = false;
function setup() {
  if (ready) return true;
  if (!publicKey() || !process.env.VAPID_PRIVATE_KEY) return false;
  try {
    webpush.setVapidDetails('mailto:' + (process.env.ADMIN_EMAIL || 'pawseva01@gmail.com'), publicKey(), process.env.VAPID_PRIVATE_KEY);
    ready = true;
  } catch (err) { console.error('VAPID keys galat hain:', err.message); }
  return ready;
}

async function push(userIds, title, body, url = '/HTML/community.html') {
  try {
    if (!userIds.length || !setup()) return;
    const subs = await PushSub.find({ user: { $in: userIds } }).lean();
    await Promise.all(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ title, body, url }))
      .catch(err => (err.statusCode === 404 || err.statusCode === 410) && PushSub.deleteOne({ _id: s._id }))));
  } catch (err) { console.error('Push error:', err.message); }
}
module.exports = { push, publicKey };
