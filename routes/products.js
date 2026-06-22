const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../config/multer');
const pc = require('../controllers/productController');

router.get('/', pc.getProducts);
router.get('/admin', protect, adminOnly, pc.adminGetProducts);
router.get('/:slug', pc.getProduct);
router.post('/', protect, adminOnly, upload.array('images', 10), pc.createProduct);
router.put('/:id', protect, adminOnly, upload.array('images', 10), pc.updateProduct);
router.delete('/:id', protect, adminOnly, pc.deleteProduct);
router.delete('/:productId/images/:imageId', protect, adminOnly, pc.deleteProductImage);
router.put('/:productId/images/:imageId/primary', protect, adminOnly, pc.setPrimaryImage);

module.exports = router;
