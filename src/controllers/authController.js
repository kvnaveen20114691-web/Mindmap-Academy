const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const { generateToken } = require('../utils/generateToken');
const { sendSuccess, sendCreated } = require('../utils/apiResponse');

const SALT_ROUNDS = 12;

/**
 * Helper to record authentication activity without breaking the main flow.
 */
const logAuthActivity = async (userId, action, details) => {
  try {
    await ActivityLog.create({
      userId,
      action,
      resourceType: 'User',
      resourceId: userId,
      details,
    });
  } catch (err) {
    console.warn('ActivityLog write skipped:', err.message);
  }
};

/**
 * POST /api/auth/register
 * Registers a new student or teacher account with a bcrypt-hashed password.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role, profile } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return next(new AppError('An account with this email already exists', 409));
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: role || 'student',
      profile: profile || {},
    });

    const token = generateToken(user);
    await logAuthActivity(user._id, 'REGISTER', `User registered as ${user.role}`);

    return sendCreated(res, {
      message: 'User registered successfully',
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticates user credentials and issues a signed JWT.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    // Explicitly select passwordHash because schema sets select: false
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      return next(new AppError('Invalid email or password', 401));
    }

    if (user.accountStatus === 'suspended') {
      return next(new AppError('Your account is suspended. Contact an administrator.', 403));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Invalid email or password', 401));
    }

    const token = generateToken(user);
    await logAuthActivity(user._id, 'LOGIN', 'User logged in');

    return sendSuccess(res, {
      message: 'Login successful',
      data: {
        user: user.toJSON(),
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
const getMe = async (req, res) => {
  return sendSuccess(res, {
    message: 'Authenticated user retrieved',
    data: {
      user: req.user,
    },
  });
};

/**
 * PATCH /api/auth/change-password
 * Verifies current password and replaces passwordHash with a new bcrypt hash.
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Current password is incorrect', 401));
    }

    user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return sendSuccess(res, {
      message: 'Password updated successfully',
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
  changePassword,
};
