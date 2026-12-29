const User = require('../models/User');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/generateToken');

/**
 * Verifies the Bearer JWT on protected routes, loads the active user from MongoDB,
 * and attaches the sanitized user document to `req.user`.
 */
const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required. Please provide a Bearer token.', 401));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new AppError('Authentication token is missing.', 401));
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return next(new AppError('Session expired. Please log in again.', 401));
      }
      return next(new AppError('Invalid authentication token.', 401));
    }

    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return next(new AppError('User belonging to this token no longer exists.', 401));
    }

    if (user.accountStatus === 'suspended') {
      return next(new AppError('Your account is suspended. Contact an administrator.', 403));
    }

    if (
      decoded.tokenVersion !== undefined &&
      decoded.tokenVersion !== (user.tokenVersion || 0)
    ) {
      return next(new AppError('Session invalidated due to security update. Please log in again.', 401));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = authMiddleware;
