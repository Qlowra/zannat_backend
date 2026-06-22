const pool = require('../config/database');

// Get all products (public, with filters)
exports.getProducts = async (req, res) => {
  try {
    const { page = 1, limit = 12, category, minPrice, maxPrice, size, sort, search, featured, new_arrival, best_seller, trending, sale } = req.query;
    const offset = (page - 1) * limit;
    let query = 'SELECT p.*, c.name as category_name, (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.is_active = 1';
    const params = [];

    if (category) {
      // Find the category
      const [catMatch] = await pool.query('SELECT id, parent_id FROM categories WHERE slug = ? OR id = ?', [category, category]);
      if (catMatch.length > 0) {
        // Recursively get all descendant IDs
        const getAllDescendantIds = async (parentId) => {
          const [children] = await pool.query('SELECT id FROM categories WHERE parent_id = ?', [parentId]);
          let ids = children.map(c => c.id);
          for (const child of children) {
            const grandchildren = await getAllDescendantIds(child.id);
            ids = [...ids, ...grandchildren];
          }
          return ids;
        };
        const descendantIds = await getAllDescendantIds(catMatch[0].id);
        const allIds = [catMatch[0].id, ...descendantIds];
        query += ` AND p.category_id IN (${allIds.map(() => '?').join(',')})`;
        params.push(...allIds);
      }
    }
    if (minPrice) { query += ' AND p.price >= ?'; params.push(parseFloat(minPrice)); }
    if (maxPrice) { query += ' AND p.price <= ?'; params.push(parseFloat(maxPrice)); }
    if (featured === 'true') { query += ' AND p.is_featured = 1'; }
    if (new_arrival === 'true') { query += ' AND p.is_new_arrival = 1'; }
    if (best_seller === 'true') { query += ' AND p.is_best_seller = 1'; }
    if (trending === 'true') { query += ' AND p.is_trending = 1'; }
    if (sale === 'true') { query += ' AND p.sale_price IS NOT NULL AND p.sale_price > 0'; }
    if (search) { query += ' AND (p.name LIKE ? OR p.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (size) {
      query += ' AND JSON_CONTAINS(p.sizes, ?)';
      params.push(JSON.stringify(size));
    }

    // Count total
    const countQuery = query.replace(/SELECT p\.\*.*FROM/, 'SELECT COUNT(*) as total FROM');
    const [countResult] = await pool.query(countQuery, params);
    const total = countResult[0].total;

    // Sort
    switch (sort) {
      case 'price_asc': query += ' ORDER BY p.price ASC'; break;
      case 'price_desc': query += ' ORDER BY p.price DESC'; break;
      case 'popular': query += ' ORDER BY p.sold_count DESC'; break;
      case 'newest':
      default: query += ' ORDER BY p.created_at DESC';
    }

    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [products] = await pool.query(query, params);

    // Get images for each product
    for (let product of products) {
      const [images] = await pool.query(
        'SELECT * FROM product_images WHERE product_id = ? ORDER BY display_order',
        [product.id]
      );
      product.images = images;
    }

    res.json({
      success: true,
      products,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get single product
exports.getProduct = async (req, res) => {
  try {
    const { slug } = req.params;
    const [rows] = await pool.query(
      'SELECT p.*, c.name as category_name, c.slug as category_slug FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.slug = ? OR p.id = ?',
      [slug, slug]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    const product = rows[0];

    // Increment views
    await pool.query('UPDATE products SET views = views + 1 WHERE id = ?', [product.id]);

    // Get images
    const [images] = await pool.query(
      'SELECT * FROM product_images WHERE product_id = ? ORDER BY display_order',
      [product.id]
    );
    product.images = images;

    // Get reviews
    const [reviews] = await pool.query(
      "SELECT r.*, u.name as user_name FROM reviews r JOIN users u ON r.user_id = u.id WHERE r.product_id = ? AND r.status = 'approved' ORDER BY r.created_at DESC",
      [product.id]
    );
    product.reviews = reviews;

    // Get related products
    const [related] = await pool.query(
      'SELECT p.*, (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image FROM products p WHERE p.category_id = ? AND p.id != ? AND p.is_active = 1 LIMIT 8',
      [product.category_id, product.id]
    );
    product.related = related;

    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Create product
exports.createProduct = async (req, res) => {
  try {
    const { name, description, short_description, price, sale_price, discount_percent, category_id, stock, sizes, sku, is_featured, is_new_arrival, is_best_seller, is_trending, video_url, meta_title, meta_description } = req.body;

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now();

    const [result] = await pool.query(
      `INSERT INTO products (name, slug, description, short_description, price, sale_price, discount_percent, category_id, stock, sizes, sku, is_featured, is_new_arrival, is_best_seller, is_trending, video_url, meta_title, meta_description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, slug, description, short_description, price, sale_price || null, discount_percent || 0, category_id || null, stock || 0, sizes ? JSON.stringify(sizes) : '[]', sku, is_featured ? 1 : 0, is_new_arrival ? 1 : 0, is_best_seller ? 1 : 0, is_trending ? 1 : 0, video_url, meta_title || name, meta_description || short_description]
    );

    // Handle uploaded images
    if (req.files && req.files.length > 0) {
      for (let i = 0; i < req.files.length; i++) {
        await pool.query(
          'INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES (?, ?, ?, ?)',
          [result.insertId, `/uploads/${req.files[i].filename}`, i === 0 ? 1 : 0, i]
        );
      }
    }

    res.status(201).json({ success: true, message: 'Product created', id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Update product
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, short_description, price, sale_price, discount_percent, category_id, stock, sizes, sku, is_featured, is_new_arrival, is_best_seller, is_trending, is_active, video_url, meta_title, meta_description } = req.body;

    await pool.query(
      `UPDATE products SET name=?, description=?, short_description=?, price=?, sale_price=?, discount_percent=?, category_id=?, stock=?, sizes=?, sku=?, is_featured=?, is_new_arrival=?, is_best_seller=?, is_trending=?, is_active=?, video_url=?, meta_title=?, meta_description=? WHERE id=?`,
      [name, description, short_description, price, sale_price || null, discount_percent || 0, category_id || null, stock || 0, sizes ? JSON.stringify(sizes) : '[]', sku, is_featured ? 1 : 0, is_new_arrival ? 1 : 0, is_best_seller ? 1 : 0, is_trending ? 1 : 0, is_active !== undefined ? (is_active ? 1 : 0) : 1, video_url, meta_title, meta_description, id]
    );

    // Handle new uploaded images
    if (req.files && req.files.length > 0) {
      const [existingImages] = await pool.query('SELECT COUNT(*) as count FROM product_images WHERE product_id = ?', [id]);
      const startOrder = existingImages[0].count;
      for (let i = 0; i < req.files.length; i++) {
        await pool.query(
          'INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES (?, ?, ?, ?)',
          [id, `/uploads/${req.files[i].filename}`, startOrder === 0 && i === 0 ? 1 : 0, startOrder + i]
        );
      }
    }

    res.json({ success: true, message: 'Product updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Delete product
exports.deleteProduct = async (req, res) => {
  try {
    await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Delete product image
exports.deleteProductImage = async (req, res) => {
  try {
    await pool.query('DELETE FROM product_images WHERE id = ?', [req.params.imageId]);
    res.json({ success: true, message: 'Image deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Set primary image
exports.setPrimaryImage = async (req, res) => {
  try {
    const { productId, imageId } = req.params;
    await pool.query('UPDATE product_images SET is_primary = 0 WHERE product_id = ?', [productId]);
    await pool.query('UPDATE product_images SET is_primary = 1 WHERE id = ? AND product_id = ?', [imageId, productId]);
    res.json({ success: true, message: 'Primary image set' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Get all products (including inactive)
exports.adminGetProducts = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, category } = req.query;
    const offset = (page - 1) * limit;
    let query = 'SELECT p.*, c.name as category_name, (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE 1=1';
    const params = [];
    if (search) { query += ' AND (p.name LIKE ? OR p.sku LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (category) { query += ' AND p.category_id = ?'; params.push(category); }
    query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);
    const [products] = await pool.query(query, params);
    
    // Get images for each product
    for (let product of products) {
      const [images] = await pool.query(
        'SELECT * FROM product_images WHERE product_id = ? ORDER BY display_order',
        [product.id]
      );
      product.images = images || [];
    }

    const [countResult] = await pool.query('SELECT COUNT(*) as total FROM products');
    res.json({ success: true, products, total: countResult[0].total, page: parseInt(page), totalPages: Math.ceil(countResult[0].total / limit) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
