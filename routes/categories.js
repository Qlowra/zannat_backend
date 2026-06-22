const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../config/multer');
const cc = require('../controllers/categoryController');

router.get('/', cc.getCategories);
router.get('/admin', protect, adminOnly, cc.adminGetCategories);
router.get('/:slug', cc.getCategory);
router.post('/', protect, adminOnly, upload.single('image'), cc.createCategory);
router.put('/:id', protect, adminOnly, upload.single('image'), cc.updateCategory);
router.delete('/:id', protect, adminOnly, cc.deleteCategory);

module.exports = router;
