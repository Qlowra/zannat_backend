const pool = require('../config/database');

// Banners
exports.getBanners = async (req, res) => {
  try {
    const [banners] = await pool.query("SELECT * FROM banners WHERE is_active = 1 AND (scheduled_start IS NULL OR scheduled_start <= NOW()) AND (scheduled_end IS NULL OR scheduled_end >= NOW()) ORDER BY display_order ASC");
    res.json({ success: true, banners });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};
exports.adminGetBanners = async (req, res) => {
  try { const [b] = await pool.query('SELECT * FROM banners ORDER BY display_order ASC'); res.json({ success: true, banners: b }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.createBanner = async (req, res) => {
  try {
    const { title, description, button_text, button_link, display_order, scheduled_start, scheduled_end } = req.body;
    const image = req.files && req.files.image ? `/uploads/${req.files.image[0].filename}` : '';
    const mobile_image = req.files && req.files.mobile_image ? `/uploads/${req.files.mobile_image[0].filename}` : '';
    const [r] = await pool.query('INSERT INTO banners (title, description, image, mobile_image, button_text, button_link, display_order, scheduled_start, scheduled_end) VALUES (?,?,?,?,?,?,?,?,?)',
      [title, description, image, mobile_image, button_text, button_link, display_order || 0, scheduled_start || null, scheduled_end || null]);
    res.status(201).json({ success: true, id: r.insertId });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.updateBanner = async (req, res) => {
  try {
    const { title, description, button_text, button_link, display_order, is_active, scheduled_start, scheduled_end } = req.body;
    let q = 'UPDATE banners SET title=?, description=?, button_text=?, button_link=?, display_order=?, is_active=?, scheduled_start=?, scheduled_end=?';
    const p = [title, description, button_text, button_link, display_order||0, is_active!==undefined?(is_active?1:0):1, scheduled_start||null, scheduled_end||null];
    
    if (req.files && req.files.image) { q += ', image=?'; p.push(`/uploads/${req.files.image[0].filename}`); }
    if (req.files && req.files.mobile_image) { q += ', mobile_image=?'; p.push(`/uploads/${req.files.mobile_image[0].filename}`); }
    
    q += ' WHERE id=?'; p.push(req.params.id);
    await pool.query(q, p);
    res.json({ success: true, message: 'Banner updated' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.deleteBanner = async (req, res) => {
  try { await pool.query('DELETE FROM banners WHERE id=?', [req.params.id]); res.json({ success: true }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// Reviews
exports.getProductReviews = async (req, res) => {
  try {
    const [r] = await pool.query("SELECT r.*, u.name as user_name FROM reviews r JOIN users u ON r.user_id=u.id WHERE r.product_id=? AND r.status='approved' ORDER BY r.created_at DESC", [req.params.productId]);
    res.json({ success: true, reviews: r });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.createReview = async (req, res) => {
  try {
    const { product_id, rating, title, comment } = req.body;
    await pool.query('INSERT INTO reviews (product_id, user_id, rating, title, comment) VALUES (?,?,?,?,?)', [product_id, req.user.id, rating, title, comment]);
    res.status(201).json({ success: true, message: 'Review submitted for approval' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.adminGetReviews = async (req, res) => {
  try {
    const { status } = req.query;
    let q = 'SELECT r.*, u.name as user_name, p.name as product_name FROM reviews r JOIN users u ON r.user_id=u.id JOIN products p ON r.product_id=p.id';
    const params = [];
    if (status) { q += ' WHERE r.status=?'; params.push(status); }
    q += ' ORDER BY r.created_at DESC';
    const [r] = await pool.query(q, params);
    res.json({ success: true, reviews: r });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.updateReviewStatus = async (req, res) => {
  try {
    await pool.query('UPDATE reviews SET status=? WHERE id=?', [req.body.status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.updateReview = async (req, res) => {
  try {
    const { rating, title, comment } = req.body;
    await pool.query('UPDATE reviews SET rating=?, title=?, comment=? WHERE id=?', [rating, title, comment, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.deleteReview = async (req, res) => {
  try { await pool.query('DELETE FROM reviews WHERE id=?', [req.params.id]); res.json({ success: true }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// Offers
exports.getActiveOffers = async (req, res) => {
  try {
    const [o] = await pool.query("SELECT * FROM offers WHERE is_active=1 AND start_date<=NOW() AND end_date>=NOW() ORDER BY created_at DESC");
    res.json({ success: true, offers: o });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.getFlashSale = async (req, res) => {
  try {
    const [o] = await pool.query("SELECT * FROM offers WHERE type='flash_sale' AND is_active=1 AND start_date<=NOW() AND end_date>=NOW() LIMIT 1");
    if (o.length === 0) return res.json({ success: true, flashSale: null });
    const sale = o[0];
    const [products] = await pool.query("SELECT p.*, (SELECT image_url FROM product_images WHERE product_id=p.id AND is_primary=1 LIMIT 1) as primary_image FROM products p WHERE p.is_active=1 AND (p.category_id=? OR p.id=?) LIMIT 12", [sale.category_id, sale.product_id]);
    res.json({ success: true, flashSale: { ...sale, products } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.validateCoupon = async (req, res) => {
  try {
    const { code, subtotal } = req.body;
    const [c] = await pool.query("SELECT * FROM offers WHERE coupon_code=? AND type='coupon' AND is_active=1 AND start_date<=NOW() AND end_date>=NOW() AND (usage_limit=0 OR used_count<usage_limit)", [code]);
    if (c.length === 0) return res.status(400).json({ success: false, message: 'Invalid coupon' });
    if (subtotal < c[0].min_purchase) return res.status(400).json({ success: false, message: `Min purchase: NU ${c[0].min_purchase}` });
    let discount = c[0].discount_percent > 0 ? (subtotal * c[0].discount_percent / 100) : c[0].discount_amount;
    if (c[0].max_discount && discount > c[0].max_discount) discount = c[0].max_discount;
    res.json({ success: true, discount, offer: c[0] });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.adminGetOffers = async (req, res) => {
  try { const [o] = await pool.query('SELECT * FROM offers ORDER BY created_at DESC'); res.json({ success: true, offers: o }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.createOffer = async (req, res) => {
  try {
    const { title, description, type, coupon_code, discount_percent, discount_amount, min_purchase, max_discount, product_id, category_id, start_date, end_date, usage_limit } = req.body;
    const [r] = await pool.query('INSERT INTO offers (title,description,type,coupon_code,discount_percent,discount_amount,min_purchase,max_discount,product_id,category_id,start_date,end_date,usage_limit) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [title, description, type, coupon_code, discount_percent||0, discount_amount||0, min_purchase||0, max_discount, product_id||null, category_id||null, start_date, end_date, usage_limit||0]);
    res.status(201).json({ success: true, id: r.insertId });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.updateOffer = async (req, res) => {
  try {
    const { title, description, type, coupon_code, discount_percent, discount_amount, min_purchase, max_discount, product_id, category_id, start_date, end_date, is_active, usage_limit } = req.body;
    await pool.query('UPDATE offers SET title=?,description=?,type=?,coupon_code=?,discount_percent=?,discount_amount=?,min_purchase=?,max_discount=?,product_id=?,category_id=?,start_date=?,end_date=?,is_active=?,usage_limit=? WHERE id=?',
      [title, description, type, coupon_code, discount_percent||0, discount_amount||0, min_purchase||0, max_discount, product_id||null, category_id||null, start_date, end_date, is_active?1:0, usage_limit||0, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.deleteOffer = async (req, res) => {
  try { await pool.query('DELETE FROM offers WHERE id=?', [req.params.id]); res.json({ success: true }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// Wishlist
exports.getWishlist = async (req, res) => {
  try {
    const [w] = await pool.query("SELECT w.*, p.name, p.price, p.sale_price, p.slug, (SELECT image_url FROM product_images WHERE product_id=p.id AND is_primary=1 LIMIT 1) as primary_image FROM wishlist w JOIN products p ON w.product_id=p.id WHERE w.user_id=?", [req.user.id]);
    res.json({ success: true, wishlist: w });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.toggleWishlist = async (req, res) => {
  try {
    const { product_id } = req.body;
    const [existing] = await pool.query('SELECT id FROM wishlist WHERE user_id=? AND product_id=?', [req.user.id, product_id]);
    if (existing.length > 0) {
      await pool.query('DELETE FROM wishlist WHERE id=?', [existing[0].id]);
      res.json({ success: true, added: false, message: 'Removed from wishlist' });
    } else {
      await pool.query('INSERT INTO wishlist (user_id, product_id) VALUES (?,?)', [req.user.id, product_id]);
      res.json({ success: true, added: true, message: 'Added to wishlist' });
    }
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// Addresses
exports.getAddresses = async (req, res) => {
  try { const [a] = await pool.query('SELECT * FROM addresses WHERE user_id=? ORDER BY is_default DESC', [req.user.id]); res.json({ success: true, addresses: a }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.createAddress = async (req, res) => {
  try {
    const { name, phone, address_line1, address_line2, city, state, pincode, country, is_default } = req.body;
    if (is_default) await pool.query('UPDATE addresses SET is_default=0 WHERE user_id=?', [req.user.id]);
    const [r] = await pool.query('INSERT INTO addresses (user_id,name,phone,address_line1,address_line2,city,state,pincode,country,is_default) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [req.user.id, name, phone, address_line1, address_line2, city, state, pincode, country||'Bhutan', is_default?1:0]);
    res.status(201).json({ success: true, id: r.insertId });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.updateAddress = async (req, res) => {
  try {
    const { name, phone, address_line1, address_line2, city, state, pincode, country, is_default } = req.body;
    if (is_default) await pool.query('UPDATE addresses SET is_default=0 WHERE user_id=?', [req.user.id]);
    await pool.query('UPDATE addresses SET name=?,phone=?,address_line1=?,address_line2=?,city=?,state=?,pincode=?,country=?,is_default=? WHERE id=? AND user_id=?',
      [name, phone, address_line1, address_line2, city, state, pincode, country||'Bhutan', is_default?1:0, req.params.id, req.user.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.deleteAddress = async (req, res) => {
  try { await pool.query('DELETE FROM addresses WHERE id=? AND user_id=?', [req.params.id, req.user.id]); res.json({ success: true }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// Settings
exports.getSettings = async (req, res) => {
  try {
    const [s] = await pool.query('SELECT * FROM settings');
    const settings = {};
    s.forEach(row => { settings[row.setting_key] = row.setting_value; });
    res.json({ success: true, settings });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.updateSettings = async (req, res) => {
  try {
    const updates = req.body;
    for (const [key, value] of Object.entries(updates)) {
      await pool.query('INSERT INTO settings (setting_key, setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=?', [key, value, value]);
    }
    if (req.files) {
      for (const file of req.files) {
        const key = file.fieldname;
        await pool.query('INSERT INTO settings (setting_key, setting_value, setting_type) VALUES (?,?,?) ON DUPLICATE KEY UPDATE setting_value=?, setting_type=?',
          [key, `/uploads/${file.filename}`, 'image', `/uploads/${file.filename}`, 'image']);
      }
    }
    res.json({ success: true, message: 'Settings updated' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// Newsletter
exports.subscribe = async (req, res) => {
  try {
    const { email } = req.body;
    await pool.query('INSERT IGNORE INTO newsletter (email) VALUES (?)', [email]);
    res.json({ success: true, message: 'Subscribed!' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.getSubscribers = async (req, res) => {
  try { const [s] = await pool.query('SELECT * FROM newsletter ORDER BY created_at DESC'); res.json({ success: true, subscribers: s }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// Gallery
exports.getGallery = async (req, res) => {
  try { const [g] = await pool.query('SELECT * FROM gallery WHERE is_active=1 ORDER BY display_order ASC'); res.json({ success: true, gallery: g }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.createGalleryItem = async (req, res) => {
  try {
    const { caption, link, display_order } = req.body;
    const image = req.file ? `/uploads/${req.file.filename}` : '';
    const [r] = await pool.query('INSERT INTO gallery (image, caption, link, display_order) VALUES (?,?,?,?)', [image, caption, link, display_order||0]);
    res.status(201).json({ success: true, id: r.insertId });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
exports.deleteGalleryItem = async (req, res) => {
  try { await pool.query('DELETE FROM gallery WHERE id=?', [req.params.id]); res.json({ success: true }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
};
