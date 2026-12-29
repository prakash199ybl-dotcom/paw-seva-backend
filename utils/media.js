// CHANGE: sirf apne Cloudinary account ka link
module.exports = (url) => String(url || '').startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/`) ? String(url) : '';
