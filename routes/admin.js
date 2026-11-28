const express = require('express');
const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { protect, adminOnly } = require('../middleware/auth');
const router = express.Router();

router.use(protect, adminOnly);

router.get('/stats', async (_req, res, next) => {
  try {
    const [users, items, lost, found, open, claims, pendingClaims, recovered] = await Promise.all([
      User.countDocuments({ role: 'student' }), Item.countDocuments(), Item.countDocuments({ type: 'lost' }),
      Item.countDocuments({ type: 'found' }), Item.countDocuments({ status: 'open' }), Claim.countDocuments(),
      Claim.countDocuments({ status: 'pending' }), Item.countDocuments({ status: 'recovered' })
    ]);
    res.json({ success: true, stats: { users, items, lost, found, open, claims, pendingClaims, recovered } });
  } catch (error) { next(error); }
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, count: users.length, users });
  } catch (error) { next(error); }
});

module.exports = router;
