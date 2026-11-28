require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Item = require('../models/Item');

const sampleItems = [
  ['Black Wireless Earbuds', 'Electronics', 'A black charging case with wireless earbuds. Small scratch on the lid.', 'Central Library - Reading Hall', '2026-11-25', 'found'],
  ['Blue Student ID Card', 'ID Cards', 'Blue university ID card found near the entrance. The name is partly visible.', 'Main Academic Block', '2026-11-26', 'found'],
  ['Data Structures Textbook', 'Books & Notes', 'A used data structures textbook with handwritten notes inside.', 'Library - Ground Floor', '2026-11-24', 'lost'],
  ['Navy Blue Backpack', 'Bags', 'Navy backpack with a small keychain attached to the front zip.', 'Cafeteria', '2026-11-27', 'found'],
  ['Silver Keychain with 3 Keys', 'Keys', 'Three silver keys attached to a round metal keyring.', 'Parking Area', '2026-11-23', 'found'],
  ['White Water Bottle', 'Accessories', 'White insulated water bottle with a small sticker near the bottom.', 'Sports Complex', '2026-11-26', 'lost'],
  ['Grey Hoodie', 'Clothing', 'Grey hoodie, medium size, possibly left after the evening class.', 'Block B - Room 204', '2026-11-22', 'lost'],
  ['Scientific Calculator', 'Electronics', 'Black scientific calculator found on a classroom desk.', 'Engineering Block - Room 108', '2026-11-27', 'found'],
  ['Set of Chemistry Notes', 'Books & Notes', 'A spiral-bound notebook containing chemistry notes and diagrams.', 'Cafeteria - Outside Seating', '2026-11-21', 'lost'],
  ['Black Wrist Watch', 'Accessories', 'Black digital wrist watch with a rectangular display.', 'Auditorium Lobby', '2026-11-28', 'found']
];

async function seed() {
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in your .env file before running npm run seed.');
  }
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campus_lost_found');
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  const admin = await User.findOneAndUpdate(
    { email },
    { $set: { name: process.env.ADMIN_NAME || 'Campus Administrator', email, passwordHash, role: 'admin' } },
    { new: true, upsert: true, runValidators: true }
  );
  const count = await Item.countDocuments();
  if (count === 0) {
    await Item.insertMany(sampleItems.map(([itemName, category, description, location, itemDate, type]) => ({
      itemName, category, description, location, itemDate, type, status: 'open', createdBy: admin._id
    })));
    console.log('Inserted 10 sample item records.');
  } else {
    console.log(`Skipped sample listings because ${count} item record(s) already exist.`);
  }
  console.log(`Admin account ready: ${email}`);
  await mongoose.disconnect();
}

seed().catch(async error => {
  console.error(error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
