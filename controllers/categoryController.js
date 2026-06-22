const pool = require('../config/database');

// Get all categories (public)
exports.getCategories = async (req, res) => {
  try {
    const [categories] = await pool.query(
      'SELECT * FROM categories WHERE is_active = 1 ORDER BY display_order ASC, name ASC'
    );
    // Build tree structure
    const tree = buildCategoryTree(categories);
    res.json({ success: true, categories: tree, flat: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

function buildCategoryTree(categories, parentId = null) {
  return categories
    .filter(cat => cat.parent_id === parentId)
    .map(cat => ({
      ...cat,
      children: buildCategoryTree(categories, cat.id)
    }));
}

// Get single category
exports.getCategory = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM categories WHERE slug = ? OR id = ?',
      [req.params.slug, req.params.slug]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Category not found' });
    res.json({ success: true, category: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Create category
exports.createCategory = async (req, res) => {
  try {
    const { name, description, parent_id, display_order, meta_title, meta_description } = req.body;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    let image = null;
    if (req.file) image = `/uploads/${req.file.filename}`;

    const [result] = await pool.query(
      'INSERT INTO categories (name, slug, description, image, parent_id, display_order, meta_title, meta_description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, slug, description, image, parent_id || null, display_order || 0, meta_title || name, meta_description]
    );
    res.status(201).json({ success: true, message: 'Category created', id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Update category
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, parent_id, display_order, is_active, meta_title, meta_description } = req.body;
    let image = undefined;
    if (req.file) image = `/uploads/${req.file.filename}`;

    let query = 'UPDATE categories SET name=?, description=?, parent_id=?, display_order=?, is_active=?, meta_title=?, meta_description=?';
    const params = [name, description, parent_id || null, display_order || 0, is_active !== undefined ? (is_active ? 1 : 0) : 1, meta_title, meta_description];

    if (image) {
      query += ', image=?';
      params.push(image);
    }
    query += ' WHERE id=?';
    params.push(id);

    await pool.query(query, params);
    res.json({ success: true, message: 'Category updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Delete category
exports.deleteCategory = async (req, res) => {
  try {
    await pool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Get all categories (including hidden)
exports.adminGetCategories = async (req, res) => {
  try {
    const [categories] = await pool.query('SELECT * FROM categories ORDER BY display_order ASC, name ASC');
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
