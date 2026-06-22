const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../config/multer');
const auth = require('../controllers/authController');

router.post('/register', auth.register);
router.post('/login', auth.login);
router.get('/me', protect, auth.getMe);
router.put('/profile', protect, upload.single('avatar'), auth.updateProfile);
router.put('/change-password', protect, auth.changePassword);
router.post('/forgot-password', auth.forgotPassword);
router.post('/verify-otp', auth.verifyOTP);

// Admin customer routes
router.get('/customers', protect, adminOnly, auth.getAllCustomers);
router.put('/customers/:id/toggle-block', protect, adminOnly, auth.toggleBlockCustomer);
router.delete('/customers/:id', protect, adminOnly, auth.deleteCustomer);
router.get('/customers/:id/history', protect, adminOnly, auth.getCustomerHistory);

module.exports = router;
