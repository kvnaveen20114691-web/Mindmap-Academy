const AppError = require('../utils/AppError');

/**
 * Handles requests to undefined routes and forwards a 404 AppError
 * to the central error-handling middleware.
 */
const notFoundMiddleware = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

module.exports = notFoundMiddleware;
