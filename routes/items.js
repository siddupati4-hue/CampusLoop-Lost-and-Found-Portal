const express = require('express');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { protect } = require('../middleware/auth');
const router = express.Router();

const allowedCategories = ['Electronics', 'ID Cards', 'Books & Notes', 'Clothing', 'Bags', 'Accessories', 'Keys', 'Other'];

// Public search. The custom feature is sorting listings by the reported date.
router.get('/', async (req, res, next) => {
  try {
    const { q, category, location, type, status, sort } = req.query;
    const filter = {};
    if (category && allowedCategories.includes(category)) filter.category = category;
    if (type && ['lost', 'found'].includes(type)) filter.type = type;
    if (status && ['open', 'claimed', 'recovered'].includes(status)) filter.status = status;
    if (location) filter.location = { $regex: String(location).trim(), $options: 'i' };
    if (q) filter.$or = [
      { itemName: { $regex: String(q).trim(), $options: 'i' } },
      { description: { $regex: String(q).trim(), $options: 'i' } },
      { location: { $regex: String(q).trim(), $options: 'i' } }
    ];
    const sortOrder = sort === 'oldest' ? 1 : -1;
    const items = await Item.find(filter).populate('createdBy', 'name').sort({ itemDate: sortOrder, createdAt: -1 }).limit(100);
    res.json({ success: true, count: items.length, items });
  } catch (error) { next(error); }
});

router.post('/', protect, async (req, res, next) => {
  try {
    const { itemName, category, description, location, itemDate, type, imageUrl } = req.body;
    if (!itemName || !category || !description || !location || !itemDate || !type) return res.status(400).json({ success: false, message: 'Please complete all required item fields.' });
    if (!allowedCategories.includes(category)) return res.status(400).json({ success: false, message: 'Choose a valid category.' });
    if (!['lost', 'found'].includes(type)) return res.status(400).json({ success: false, message: 'Listing type must be lost or found.' });
    if (Number.isNaN(Date.parse(itemDate))) return res.status(400).json({ success: false, message: 'Enter a valid item date.' });
    if (imageUrl && !/^https?:\/\//i.test(imageUrl)) return res.status(400).json({ success: false, message: 'Image URL must start with http:// or https://.' });
    const item = await Item.create({ itemName, category, description, location, itemDate, type, imageUrl: imageUrl || '', createdBy: req.user._id });
    const populated = await item.populate('createdBy', 'name');
    res.status(201).json({ success: true, message: 'Item report created successfully.', item: populated });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate('createdBy', 'name');
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });
    res.json({ success: true, item });
  } catch (error) { next(error); }
});

router.put('/:id', protect, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });
    if (String(item.createdBy) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'You can update only your own listing.' });
    const fields = ['itemName', 'category', 'description', 'location', 'itemDate', 'type', 'imageUrl', 'status'];
    fields.forEach(field => { if (req.body[field] !== undefined) item[field] = req.body[field]; });
    await item.save();
    res.json({ success: true, message: 'Item updated successfully.', item });
  } catch (error) { next(error); }
});

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found.' });
    if (String(item.createdBy) !== String(req.user._id) && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'You can delete only your own listing.' });
    await Claim.deleteMany({ item: item._id });
    await item.deleteOne();
    res.json({ success: true, message: 'Item and its related claims were deleted.' });
  } catch (error) { next(error); }
});

module.exports = router;
