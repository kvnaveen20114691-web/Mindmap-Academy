const express = require('express');
const { rateLimit } = require('express-rate-limit');

const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const {
  validateRegister,
  validateLogin,
  validateChangePassword,
} = require('../middleware/validationMiddleware');

const router = express.Router();

// Protect login endpoint against brute-force password guessing
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts from this IP. Please try again after 15 minutes.',
  },
});

router.post('/register', validateRegister, authController.register);
router.post('/login', loginLimiter, validateLogin, authController.login);
router.get('/me', authMiddleware, authController.getMe);
router.patch('/change-password', authMiddleware, validateChangePassword, authController.changePassword);

module.exports = router;
