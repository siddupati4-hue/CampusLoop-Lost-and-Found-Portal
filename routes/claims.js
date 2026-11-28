const express = require('express');
const Claim = require('../models/Claim');
const Item = require('../models/Item');
const { protect } = require('../middleware/auth');
const router = express.Router();

router.post('/', protect, async (req, res, next) => {
  try {
    const { itemId, message, contactInfo } = req.body;
    if (!itemId || !message || !contactInfo) return res.status(400).json({ success: false, message: 'Item, claim explanation and contact information are required.' });
    if (String(message).trim().length < 10) return res.status(400).json({ success: false, message: 'Please provide at least 10 characters explaining why this item is yours.' });
    const item = await Item.findById(itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });
    if (String(item.createdBy) === String(req.user._id)) return res.status(400).json({ success: false, message: 'You cannot claim your own listing.' });
    if (item.status !== 'open') return res.status(409).json({ success: false, message: 'This item is no longer available for claims.' });
    if (await Claim.findOne({ item: itemId, claimant: req.user._id })) return res.status(409).json({ success: false, message: 'You have already submitted a claim for this item.' });
    const claim = await Claim.create({ item: itemId, claimant: req.user._id, message, contactInfo });
    const populated = await claim.populate([{ path: 'item' }, { path: 'claimant', select: 'name email' }]);
    res.status(201).json({ success: true, message: 'Claim submitted. The listing owner can review it.', claim: populated });
  } catch (error) { next(error); }
});

router.get('/mine', protect, async (req, res, next) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id }).populate('item').sort({ createdAt: -1 });
    res.json({ success: true, count: claims.length, claims });
  } catch (error) { next(error); }
});

router.get('/received', protect, async (req, res, next) => {
  try {
    const ownItems = req.user.role === 'admin' ? await Item.find().select('_id') : await Item.find({ createdBy: req.user._id }).select('_id');
    const claims = await Claim.find({ item: { $in: ownItems.map(i => i._id) } })
      .populate('item').populate('claimant', 'name email').sort({ createdAt: -1 });
    res.json({ success: true, count: claims.length, claims });
  } catch (error) { next(error); }
});

router.patch('/:id/review', protect, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Status must be approved or rejected.' });
    const claim = await Claim.findById(req.params.id).populate('item');
    if (!claim) return res.status(404).json({ success: false, message: 'Claim not found.' });
    if (req.user.role !== 'admin' && String(claim.item.createdBy) !== String(req.user._id)) return res.status(403).json({ success: false, message: 'Only the listing owner or an administrator can review this claim.' });
    if (claim.status !== 'pending') return res.status(409).json({ success: false, message: 'This claim has already been reviewed.' });
    claim.status = status;
    await claim.save();
    if (status === 'approved') {
      claim.item.status = 'claimed';
      await claim.item.save();
    }
    res.json({ success: true, message: `Claim ${status}.`, claim });
  } catch (error) { next(error); }
});

module.exports = router;
