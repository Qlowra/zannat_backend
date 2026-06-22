const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../config/multer');
const oc = require('../controllers/orderController');
const gc = require('../controllers/generalController');

// Orders
router.post('/orders', protect, oc.createOrder);
router.get('/orders/my', protect, oc.getMyOrders);
router.get('/orders/admin', protect, adminOnly, oc.adminGetOrders);
router.get('/orders/:orderId', protect, oc.getOrder);
router.put('/orders/:id/status', protect, adminOnly, oc.updateOrderStatus);

// Dashboard
router.get('/dashboard', protect, adminOnly, oc.getDashboardStats);

// Banners
router.get('/banners', gc.getBanners);
router.get('/banners/admin', protect, adminOnly, gc.adminGetBanners);
router.post('/banners', protect, adminOnly, upload.fields([{name: 'image', maxCount: 1}, {name: 'mobile_image', maxCount: 1}]), gc.createBanner);
router.put('/banners/:id', protect, adminOnly, upload.fields([{name: 'image', maxCount: 1}, {name: 'mobile_image', maxCount: 1}]), gc.updateBanner);
router.delete('/banners/:id', protect, adminOnly, gc.deleteBanner);

// Reviews
router.get('/reviews/product/:productId', gc.getProductReviews);
router.post('/reviews', protect, gc.createReview);
router.get('/reviews/admin', protect, adminOnly, gc.adminGetReviews);
router.put('/reviews/:id/status', protect, adminOnly, gc.updateReviewStatus);
router.put('/reviews/:id', protect, adminOnly, gc.updateReview);
router.delete('/reviews/:id', protect, adminOnly, gc.deleteReview);

// Offers
router.get('/offers', gc.getActiveOffers);
router.get('/offers/flash-sale', gc.getFlashSale);
router.post('/offers/validate-coupon', protect, gc.validateCoupon);
router.get('/offers/admin', protect, adminOnly, gc.adminGetOffers);
router.post('/offers', protect, adminOnly, gc.createOffer);
router.put('/offers/:id', protect, adminOnly, gc.updateOffer);
router.delete('/offers/:id', protect, adminOnly, gc.deleteOffer);

// Wishlist
router.get('/wishlist', protect, gc.getWishlist);
router.post('/wishlist', protect, gc.toggleWishlist);

// Addresses
router.get('/addresses', protect, gc.getAddresses);
router.post('/addresses', protect, gc.createAddress);
router.put('/addresses/:id', protect, gc.updateAddress);
router.delete('/addresses/:id', protect, gc.deleteAddress);

// Settings
router.get('/settings', gc.getSettings);
router.put('/settings', protect, adminOnly, upload.any(), gc.updateSettings);

// Newsletter
router.post('/newsletter', gc.subscribe);
router.get('/newsletter/admin', protect, adminOnly, gc.getSubscribers);

// Gallery
router.get('/gallery', gc.getGallery);
router.post('/gallery', protect, adminOnly, upload.single('image'), gc.createGalleryItem);
router.delete('/gallery/:id', protect, adminOnly, gc.deleteGalleryItem);

module.exports = router;
