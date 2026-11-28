const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  itemName: { type: String, required: true, trim: true, maxlength: 100 },
  category: { type: String, required: true, enum: ['Electronics', 'ID Cards', 'Books & Notes', 'Clothing', 'Bags', 'Accessories', 'Keys', 'Other'] },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  location: { type: String, required: true, trim: true, maxlength: 120 },
  itemDate: { type: Date, required: true },
  type: { type: String, required: true, enum: ['lost', 'found'] },
  imageUrl: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['open', 'claimed', 'recovered'], default: 'open' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

itemSchema.index({ itemName: 'text', description: 'text', location: 'text' });
module.exports = mongoose.model('Item', itemSchema);
