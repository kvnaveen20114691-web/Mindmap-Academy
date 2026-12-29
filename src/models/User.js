const mongoose = require('mongoose');

const userProfileSchema = new mongoose.Schema(
  {
    bio: { type: String, trim: true, maxlength: 500, default: '' },
    institution: { type: String, trim: true, maxlength: 150, default: '' },
    avatarUrl: { type: String, trim: true, default: '' },
    interests: [{ type: String, trim: true, maxlength: 50 }],
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Never return password hashes in queries unless explicitly selected
    },
    role: {
      type: String,
      enum: {
        values: ['student', 'teacher', 'admin'],
        message: 'Role must be student, teacher, or admin',
      },
      default: 'student',
    },
    profile: {
      type: userProfileSchema,
      default: () => ({}),
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    favoriteSubjectIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject',
      },
    ],
    favoriteMindMapIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MindMap',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('User', userSchema);
