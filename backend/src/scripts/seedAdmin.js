// Creates the platform admin from ADMIN_EMAIL / ADMIN_PASSWORD in backend/.env
// Run:  node src/scripts/seedAdmin.js
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { User } = require('../models');

(async () => {
  try {
    const { ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI } = process.env;
    if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error('Set MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first');
    }
    await connectDB(MONGODB_URI);

    const email = ADMIN_EMAIL.trim().toLowerCase();
    if (await User.exists({ email })) {
      console.log(`Admin already exists: ${email}`);
    } else {
      await User.create({
        name: 'Platform Admin',
        email,
        passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10),
        role: 'admin',
      });
      console.log(`Admin created: ${email}`);
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
