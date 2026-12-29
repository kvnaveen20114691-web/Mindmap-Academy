const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Subject = require('../models/Subject');
const PREDEFINED_SUBJECTS = require('../data/predefinedSubjects');

/**
 * Safely seeds the 27 predefined academic subjects into MongoDB Atlas.
 * Idempotent: uses stable `slug` and `name` checks so it never duplicates
 * predefined subjects or overwrites user-created subjects.
 */
const seedPredefinedSubjects = async () => {
  // Ensure a system/admin creator exists to own predefined catalog entries
  let systemUser = await User.findOne({ role: { $in: ['admin', 'teacher'] } }).select('_id');
  if (!systemUser) {
    const existingSeedAdmin = await User.findOne({ email: 'catalog@mindmap.academy' }).select('_id');
    if (existingSeedAdmin) {
      systemUser = existingSeedAdmin;
    } else {
      const passwordHash = await bcrypt.hash(`CatalogSeed_${Date.now()}_${Math.random()}`, 10);
      systemUser = await User.create({
        name: 'MindMap Academy Catalog',
        email: 'catalog@mindmap.academy',
        passwordHash,
        role: 'admin',
        accountStatus: 'active',
      });
    }
  }

  let insertedCount = 0;

  for (const item of PREDEFINED_SUBJECTS) {
    const existing = await Subject.findOne({
      $or: [{ slug: item.slug }, { name: item.name }],
    }).select('_id isPredefined topics slug icon');

    if (!existing) {
      await Subject.create({
        ...item,
        isPredefined: true,
        creatorId: systemUser._id,
      });
      insertedCount += 1;
    } else if (!existing.slug || !existing.topics || existing.topics.length === 0) {
      // Safely enrich an existing predefined entry if it lacks topics/slug, without touching user-created custom subjects
      if (existing.isPredefined || existing.slug === item.slug) {
        existing.slug = item.slug;
        existing.icon = item.icon;
        existing.topics = item.topics;
        existing.isPredefined = true;
        await existing.save();
      }
    }
  }

  if (insertedCount > 0) {
    console.log(`Seeded ${insertedCount} predefined subjects into MongoDB Atlas`);
  }
};

module.exports = { seedPredefinedSubjects };
