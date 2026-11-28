const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ success: false, message: 'Please log in to continue.' });
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'development_only_change_me');
    const user = await User.findById(payload.id);
    if (!user) return res.status(401).json({ success: false, message: 'Account not found. Please log in again.' });
    req.user = user;
    next();
  } catch (_error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired login session.' });
  }
}

function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ success: false, message: 'Administrator access is required.' });
  next();
}

module.exports = { protect, adminOnly };
