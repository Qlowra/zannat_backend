const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../config/multer');
const mc = require('../controllers/messageController');

// All routes require authentication
router.get('/conversations', protect, adminOnly, mc.getConversations);
router.get('/unread-count', protect, mc.getUnreadCount);
router.get('/:orderId', protect, mc.getMessages);
router.post('/:orderId', protect, mc.sendMessage);
router.post('/:orderId/image', protect, upload.single('image'), mc.sendImageMessage);
router.put('/:orderId/read', protect, mc.markRead);

module.exports = router;
