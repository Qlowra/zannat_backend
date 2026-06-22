const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const { createOrderSummary } = require('./messageController');

exports.createOrder = async (req, res) => {
  try {
    const { address_id, items, payment_method, coupon_code, notes } = req.body;
    if (!items || items.length === 0) return res.status(400).json({ success: false, message: 'No items' });
    if (!address_id) return res.status(400).json({ success: false, message: 'Address required' });

    const orderId = 'ZN-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 5).toUpperCase();
    let subtotal = 0, discount = 0;

    for (const item of items) {
      const [product] = await pool.query('SELECT * FROM products WHERE id = ?', [item.product_id]);
      if (product.length === 0) continue;
      const p = product[0];
      subtotal += (p.sale_price && p.sale_price > 0 ? p.sale_price : p.price) * item.quantity;
    }

    if (coupon_code) {
      const [coupon] = await pool.query("SELECT * FROM offers WHERE coupon_code = ? AND type = 'coupon' AND is_active = 1 AND start_date <= NOW() AND end_date >= NOW()", [coupon_code]);
      if (coupon.length > 0) {
        const c = coupon[0];
        if (subtotal >= c.min_purchase) {
          discount = c.discount_percent > 0 ? (subtotal * c.discount_percent / 100) : c.discount_amount;
          if (c.max_discount && discount > c.max_discount) discount = c.max_discount;
          await pool.query('UPDATE offers SET used_count = used_count + 1 WHERE id = ?', [c.id]);
        }
      }
    }

    const shipping = subtotal > 5000 ? 0 : 100;
    const total = subtotal - discount + shipping;

    const [orderResult] = await pool.query(
      'INSERT INTO orders (order_id, user_id, address_id, subtotal, discount, shipping, total, payment_method, coupon_code, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [orderId, req.user.id, address_id, subtotal, discount, shipping, total, payment_method || 'cod', coupon_code, notes]
    );

    for (const item of items) {
      const [product] = await pool.query('SELECT * FROM products WHERE id = ?', [item.product_id]);
      if (product.length === 0) continue;
      const p = product[0];
      const itemPrice = p.sale_price && p.sale_price > 0 ? p.sale_price : p.price;
      const [img] = await pool.query('SELECT image_url FROM product_images WHERE product_id = ? AND is_primary = 1 LIMIT 1', [p.id]);
      await pool.query(
        'INSERT INTO order_items (order_id, product_id, product_name, product_image, size, quantity, price, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [orderResult.insertId, p.id, p.name, img.length > 0 ? img[0].image_url : null, item.size, item.quantity, itemPrice, itemPrice * item.quantity]
      );
      await pool.query('UPDATE products SET stock = stock - ?, sold_count = sold_count + ? WHERE id = ?', [item.quantity, item.quantity, p.id]);
    }

    const [orderItems] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orderResult.insertId]);
    const [address] = await pool.query('SELECT * FROM addresses WHERE id = ?', [address_id]);
    const [customer] = await pool.query('SELECT name, email, phone FROM users WHERE id = ?', [req.user.id]);

    // Auto-create order summary message for the in-app chat system
    const orderSummaryData = { order_id: orderId, subtotal, discount, shipping, total, payment_method: payment_method || 'cod' };
    await createOrderSummary(orderResult.insertId, req.user.id, orderSummaryData, orderItems, address[0], customer[0]);

    res.status(201).json({ success: true, message: 'Order placed', order: { id: orderResult.insertId, order_id: orderId, total } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    for (let o of orders) { const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [o.id]); o.items = items; }
    res.json({ success: true, orders });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

exports.getOrder = async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT * FROM orders WHERE order_id = ? AND user_id = ?', [req.params.orderId, req.user.id]);
    if (orders.length === 0) return res.status(404).json({ success: false, message: 'Not found' });
    const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [orders[0].id]);
    const [addr] = await pool.query('SELECT * FROM addresses WHERE id = ?', [orders[0].address_id]);
    orders[0].items = items;
    orders[0].address = addr[0] || null;
    res.json({ success: true, order: orders[0] });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

exports.adminGetOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const offset = (page - 1) * limit;
    let q = 'SELECT o.*, u.name as customer_name, u.email as customer_email FROM orders o JOIN users u ON o.user_id = u.id WHERE 1=1';
    const params = [];
    if (status) { q += ' AND o.order_status = ?'; params.push(status); }
    if (search) { q += ' AND (o.order_id LIKE ? OR u.name LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    const cq = q.replace(/SELECT o\.\*.*FROM/, 'SELECT COUNT(*) as total FROM');
    const [cr] = await pool.query(cq, params);
    q += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);
    const [orders] = await pool.query(q, params);
    for (let o of orders) { const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [o.id]); o.items = items; }
    res.json({ success: true, orders, total: cr[0].total, page: parseInt(page), totalPages: Math.ceil(cr[0].total / limit) });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { status, payment_status } = req.body;
    const updates = []; const params = [];
    if (status) { updates.push('order_status = ?'); params.push(status); }
    if (payment_status) { updates.push('payment_status = ?'); params.push(payment_status); }
    params.push(req.params.id);
    await pool.query(`UPDATE orders SET ${updates.join(',')} WHERE id = ?`, params);
    res.json({ success: true, message: 'Order updated' });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

exports.getDashboardStats = async (req, res) => {
  try {
    const [to] = await pool.query('SELECT COUNT(*) as c FROM orders');
    const [tr] = await pool.query("SELECT COALESCE(SUM(total),0) as r FROM orders WHERE order_status!='cancelled'");
    const [tp] = await pool.query('SELECT COUNT(*) as c FROM products');
    const [tc] = await pool.query("SELECT COUNT(*) as c FROM users WHERE role='customer'");
    const [po] = await pool.query("SELECT COUNT(*) as c FROM orders WHERE order_status='pending'");
    const [tdo] = await pool.query("SELECT COUNT(*) as c FROM orders WHERE DATE(created_at)=CURDATE()");
    const [tdr] = await pool.query("SELECT COALESCE(SUM(total),0) as r FROM orders WHERE DATE(created_at)=CURDATE() AND order_status!='cancelled'");
    const [mr] = await pool.query("SELECT DATE_FORMAT(created_at,'%Y-%m') as month, COALESCE(SUM(total),0) as revenue, COUNT(*) as orders FROM orders WHERE created_at>=DATE_SUB(NOW(),INTERVAL 12 MONTH) AND order_status!='cancelled' GROUP BY month ORDER BY month");
    const [ro] = await pool.query('SELECT o.*, u.name as customer_name FROM orders o JOIN users u ON o.user_id=u.id ORDER BY o.created_at DESC LIMIT 10');
    const [tps] = await pool.query("SELECT p.name, p.sold_count, p.price, (SELECT image_url FROM product_images WHERE product_id=p.id AND is_primary=1 LIMIT 1) as image FROM products p ORDER BY p.sold_count DESC LIMIT 5");
    res.json({ success: true, stats: { totalOrders: to[0].c, totalRevenue: tr[0].r, totalProducts: tp[0].c, totalCustomers: tc[0].c, pendingOrders: po[0].c, todayOrders: tdo[0].c, todayRevenue: tdr[0].r, monthlyRevenue: mr, recentOrders: ro, topProducts: tps } });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};
