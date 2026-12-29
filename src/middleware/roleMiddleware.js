const AppError = require('../utils/AppError');

/**
 * Role-based authorization middleware factory.
 * Must run AFTER authMiddleware so `req.user` is populated.
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Role '${req.user.role}' is not permitted for this action.`,
          403
        )
      );
    }

    return next();
  };
};

module.exports = authorizeRoles;
