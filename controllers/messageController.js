const pool = require('../config/database');

// Get messages for an order
exports.getMessages = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Verify the user has access to this order
    const [order] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (order.length === 0) return res.status(404).json({ success: false, message: 'Order not found' });

    // Customers can only see their own orders, admins can see all
    if (req.user.role !== 'admin' && order[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const [messages] = await pool.query(
      `SELECT m.*, u.name as sender_name 
       FROM messages m 
       JOIN users u ON m.sender_id = u.id 
       WHERE m.order_id = ? 
       ORDER BY m.created_at ASC`,
      [orderId]
    );

    // Mark messages as read for the current user's role
    const otherRole = req.user.role === 'admin' ? 'customer' : 'admin';
    await pool.query(
      'UPDATE messages SET is_read = 1 WHERE order_id = ? AND sender_role = ? AND is_read = 0',
      [orderId, otherRole]
    );

    res.json({ success: true, messages, order: order[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Send a text message
exports.sendMessage = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Message cannot be empty' });
    }

    // Verify access
    const [order] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (order.length === 0) return res.status(404).json({ success: false, message: 'Order not found' });
    if (req.user.role !== 'admin' && order[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const [result] = await pool.query(
      'INSERT INTO messages (order_id, sender_id, sender_role, message_type, content) VALUES (?, ?, ?, ?, ?)',
      [orderId, req.user.id, req.user.role, 'text', content.trim()]
    );

    const [msg] = await pool.query(
      'SELECT m.*, u.name as sender_name FROM messages m JOIN users u ON m.sender_id = u.id WHERE m.id = ?',
      [result.insertId]
    );

    res.status(201).json({ success: true, message: msg[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Send an image message (QR code, payment screenshot, etc.)
exports.sendImageMessage = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image uploaded' });
    }

    // Verify access
    const [order] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (order.length === 0) return res.status(404).json({ success: false, message: 'Order not found' });
    if (req.user.role !== 'admin' && order[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const imagePath = `/uploads/${req.file.filename}`;
    const caption = req.body.caption || '';
    const content = JSON.stringify({ image: imagePath, caption });

    const [result] = await pool.query(
      'INSERT INTO messages (order_id, sender_id, sender_role, message_type, content) VALUES (?, ?, ?, ?, ?)',
      [orderId, req.user.id, req.user.role, 'image', content]
    );

    const [msg] = await pool.query(
      'SELECT m.*, u.name as sender_name FROM messages m JOIN users u ON m.sender_id = u.id WHERE m.id = ?',
      [result.insertId]
    );

    res.status(201).json({ success: true, message: msg[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all conversations (admin only) — list of orders with latest message
exports.getConversations = async (req, res) => {
  try {
    const { search } = req.query;

    let query = `
      SELECT o.id, o.order_id, o.total, o.order_status, o.payment_status, o.created_at as order_date,
             u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
             (SELECT COUNT(*) FROM messages WHERE order_id = o.id AND sender_role = 'customer' AND is_read = 0) as unread_count,
             (SELECT content FROM messages WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as last_message,
             (SELECT message_type FROM messages WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as last_message_type,
             (SELECT created_at FROM messages WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as last_message_at,
             (SELECT COUNT(*) FROM messages WHERE order_id = o.id) as message_count
      FROM orders o
      JOIN users u ON o.user_id = u.id
      HAVING message_count > 0
    `;
    const params = [];

    if (search) {
      query = `
        SELECT o.id, o.order_id, o.total, o.order_status, o.payment_status, o.created_at as order_date,
               u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
               (SELECT COUNT(*) FROM messages WHERE order_id = o.id AND sender_role = 'customer' AND is_read = 0) as unread_count,
               (SELECT content FROM messages WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as last_message,
               (SELECT message_type FROM messages WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as last_message_type,
               (SELECT created_at FROM messages WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as last_message_at,
               (SELECT COUNT(*) FROM messages WHERE order_id = o.id) as message_count
        FROM orders o
        JOIN users u ON o.user_id = u.id
        WHERE (o.order_id LIKE ? OR u.name LIKE ?)
        HAVING message_count > 0
      `;
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY last_message_at DESC';

    const [conversations] = await pool.query(query, params);

    res.json({ success: true, conversations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Mark messages as read
exports.markRead = async (req, res) => {
  try {
    const { orderId } = req.params;
    const otherRole = req.user.role === 'admin' ? 'customer' : 'admin';
    await pool.query(
      'UPDATE messages SET is_read = 1 WHERE order_id = ? AND sender_role = ? AND is_read = 0',
      [orderId, otherRole]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get unread count
exports.getUnreadCount = async (req, res) => {
  try {
    let query, params;
    if (req.user.role === 'admin') {
      // Admin: count unread messages from all customers
      [query] = await pool.query(
        "SELECT COUNT(*) as count FROM messages WHERE sender_role = 'customer' AND is_read = 0"
      );
    } else {
      // Customer: count unread messages from admin on their orders
      [query] = await pool.query(
        `SELECT COUNT(*) as count FROM messages m 
         JOIN orders o ON m.order_id = o.id 
         WHERE o.user_id = ? AND m.sender_role = 'admin' AND m.is_read = 0`,
        [req.user.id]
      );
    }
    res.json({ success: true, unreadCount: query[0].count });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create auto order summary message (called internally when order is placed)
exports.createOrderSummary = async (orderId, userId, orderData, orderItems, address, customer) => {
  try {
    const itemLines = orderItems.map(item => 
      `• ${item.product_name} (Size: ${item.size || 'Free'}) × ${item.quantity} — NU ${Number(item.total).toLocaleString('en-IN')}`
    ).join('\n');

    const summary = `🛒 NEW ORDER PLACED\n━━━━━━━━━━━━━━━━━━━━\n\n📋 Order ID: ${orderData.order_id}\n📅 Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}\n\n👤 Customer: ${customer.name}\n📞 Phone: ${customer.phone || 'N/A'}\n📧 Email: ${customer.email}\n\n📍 Delivery Address:\n${address.name}, ${address.phone}\n${address.address_line1}${address.address_line2 ? ', ' + address.address_line2 : ''}\n${address.city}, ${address.country} ${address.pincode || ''}\n\n📦 Items:\n${itemLines}\n\n━━━━━━━━━━━━━━━━━━━━\n💰 Subtotal: NU ${Number(orderData.subtotal).toLocaleString('en-IN')}\n${orderData.discount > 0 ? '🏷️ Discount: -NU ' + Number(orderData.discount).toLocaleString('en-IN') + '\n' : ''}🚚 Shipping: ${orderData.shipping == 0 ? 'Free' : 'NU ' + Number(orderData.shipping).toLocaleString('en-IN')}\n✅ Total: NU ${Number(orderData.total).toLocaleString('en-IN')}\n\n💳 Payment: ${orderData.payment_method === 'cod' ? 'Cash On Delivery' : orderData.payment_method === 'bank_transfer' ? 'Bank Transfer' : 'Online Payment'}`;

    // Store product images as JSON for the summary
    const images = orderItems.filter(i => i.product_image).map(i => i.product_image);
    const content = JSON.stringify({ summary, images });

    await pool.query(
      'INSERT INTO messages (order_id, sender_id, sender_role, message_type, content) VALUES (?, ?, ?, ?, ?)',
      [orderId, userId, 'customer', 'order_summary', content]
    );
  } catch (error) {
    console.error('Failed to create order summary message:', error.message);
  }
};
