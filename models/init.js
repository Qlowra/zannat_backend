const pool = require('../config/database');

const initDatabase = async () => {
  const connection = await pool.getConnection();
  try {
    // Users table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        phone VARCHAR(20),
        password VARCHAR(255) NOT NULL,
        role ENUM('customer', 'admin') DEFAULT 'customer',
        avatar VARCHAR(500),
        is_blocked TINYINT(1) DEFAULT 0,
        otp_code VARCHAR(10),
        otp_expires DATETIME,
        reset_token VARCHAR(255),
        reset_expires DATETIME,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Categories table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        image VARCHAR(500),
        parent_id INT DEFAULT NULL,
        display_order INT DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        meta_title VARCHAR(200),
        meta_description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Products table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        slug VARCHAR(200) UNIQUE NOT NULL,
        description TEXT,
        short_description TEXT,
        price DECIMAL(10,2) NOT NULL,
        sale_price DECIMAL(10,2),
        discount_percent INT DEFAULT 0,
        category_id INT,
        stock INT DEFAULT 0,
        sizes JSON,
        sku VARCHAR(50),
        is_featured TINYINT(1) DEFAULT 0,
        is_new_arrival TINYINT(1) DEFAULT 0,
        is_best_seller TINYINT(1) DEFAULT 0,
        is_trending TINYINT(1) DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        video_url VARCHAR(500),
        views INT DEFAULT 0,
        sold_count INT DEFAULT 0,
        meta_title VARCHAR(200),
        meta_description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Product images table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS product_images (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        image_url VARCHAR(500) NOT NULL,
        is_primary TINYINT(1) DEFAULT 0,
        display_order INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Banners table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS banners (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200),
        description TEXT,
        image VARCHAR(500) NOT NULL,
        mobile_image VARCHAR(255),
        button_text VARCHAR(100),
        button_link VARCHAR(500),
        display_order INT DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        scheduled_start DATETIME,
        scheduled_end DATETIME,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Addresses table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS addresses (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        address_line1 VARCHAR(255) NOT NULL,
        address_line2 VARCHAR(255),
        city VARCHAR(100) NOT NULL,
        state VARCHAR(100),
        pincode VARCHAR(20),
        country VARCHAR(50) DEFAULT 'Bhutan',
        is_default TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Orders table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id VARCHAR(50) UNIQUE NOT NULL,
        user_id INT NOT NULL,
        address_id INT,
        subtotal DECIMAL(10,2) NOT NULL,
        discount DECIMAL(10,2) DEFAULT 0,
        shipping DECIMAL(10,2) DEFAULT 0,
        total DECIMAL(10,2) NOT NULL,
        payment_method ENUM('cod', 'bank_transfer', 'online') DEFAULT 'cod',
        payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
        order_status ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'return_request') DEFAULT 'pending',
        coupon_code VARCHAR(50),
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (address_id) REFERENCES addresses(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Order items table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        product_id INT,
        product_name VARCHAR(200) NOT NULL,
        product_image VARCHAR(500),
        size VARCHAR(20),
        quantity INT NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        total DECIMAL(10,2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Reviews table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        user_id INT NOT NULL,
        rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
        title VARCHAR(200),
        comment TEXT,
        status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Wishlist table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS wishlist (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        product_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_wishlist (user_id, product_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Offers table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS offers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        type ENUM('flash_sale', 'coupon', 'product_discount', 'category_discount') NOT NULL,
        coupon_code VARCHAR(50),
        discount_percent INT DEFAULT 0,
        discount_amount DECIMAL(10,2) DEFAULT 0,
        min_purchase DECIMAL(10,2) DEFAULT 0,
        max_discount DECIMAL(10,2),
        product_id INT,
        category_id INT,
        start_date DATETIME,
        end_date DATETIME,
        is_active TINYINT(1) DEFAULT 1,
        usage_limit INT DEFAULT 0,
        used_count INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Settings table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        setting_key VARCHAR(100) UNIQUE NOT NULL,
        setting_value TEXT,
        setting_type ENUM('text', 'image', 'json', 'html') DEFAULT 'text',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Newsletter table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS newsletter (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(100) UNIQUE NOT NULL,
        is_active TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Gallery table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS gallery (
        id INT AUTO_INCREMENT PRIMARY KEY,
        image VARCHAR(500) NOT NULL,
        caption VARCHAR(200),
        link VARCHAR(500),
        display_order INT DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Messages table (per-order chat between client and admin)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        sender_id INT NOT NULL,
        sender_role ENUM('customer','admin') NOT NULL,
        message_type ENUM('text','image','order_summary') DEFAULT 'text',
        content TEXT,
        is_read TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Insert default settings if empty
    const [settingsRows] = await connection.query('SELECT COUNT(*) as count FROM settings');
    if (settingsRows[0].count === 0) {
      await connection.query(`
        INSERT INTO settings (setting_key, setting_value, setting_type) VALUES
        ('site_name', 'ZANNAT', 'text'),
        ('site_tagline', 'Premium Bhutan Fashion', 'text'),
        ('logo', '', 'image'),
        ('favicon', '', 'image'),
        ('primary_color', '#C9A96E', 'text'),
        ('secondary_color', '#1A1A1A', 'text'),
        ('phone', '+975-XXXXXXXX', 'text'),
        ('email', 'info@zannat.bt', 'text'),
        ('address', 'Thimphu, Bhutan', 'text'),
        ('facebook', '', 'text'),
        ('instagram', '', 'text'),
        ('twitter', '', 'text'),
        ('about_us', 'ZANNAT is a premium Bhutan traditional fashion brand.', 'html'),
        ('terms', '', 'html'),
        ('privacy_policy', '', 'html'),
        ('shipping_policy', '', 'html'),
        ('footer_text', '© 2026 ZANNAT. All Rights Reserved.', 'text'),
        ('whatsapp_number', '', 'text')
      `);
    }

    // Insert default categories if empty
    const [catRows] = await connection.query('SELECT COUNT(*) as count FROM categories');
    if (catRows[0].count === 0) {
      // Level 1: Parent categories
      await connection.query(`
        INSERT INTO categories (name, slug, description, display_order, is_active) VALUES
        ('Men', 'men', 'Traditional Mens Wear', 1, 1),
        ('Women', 'women', 'Traditional Womens Wear', 2, 1)
      `);
      const [menCat] = await connection.query("SELECT id FROM categories WHERE slug = 'men'");
      const [womenCat] = await connection.query("SELECT id FROM categories WHERE slug = 'women'");
      const menId = menCat[0].id;
      const womenId = womenCat[0].id;

      // Level 2: Men subcategories (Gho types)
      await connection.query(`
        INSERT INTO categories (name, slug, description, parent_id, display_order, is_active) VALUES
        ('Matha Gho Piece', 'matha-gho-piece', 'Matha Gho Piece', ?, 1, 1),
        ('Sesu Gho Piece', 'sesu-gho-piece', 'Sesu Gho Piece', ?, 2, 1),
        ('Pandin Gho Piece', 'pandin-gho-piece', 'Pandin Gho Piece', ?, 3, 1),
        ('Setha Gho Piece', 'setha-gho-piece', 'Setha Gho Piece', ?, 4, 1),
        ('B-Sampa Gho Piece', 'b-sampa-gho-piece', 'B-Sampa Gho Piece', ?, 5, 1),
        ('Sirky Matha', 'sirky-matha', 'Sirky Matha', ?, 6, 1),
        ('Double Kip Gho Piece', 'double-kip-gho-piece', 'Double Kip Gho Piece', ?, 7, 1),
        ('Formal Gho Piece', 'formal-gho-piece', 'Formal Gho Piece', ?, 8, 1),
        ('Therma Gho Piece', 'therma-gho-piece', 'Therma Gho Piece', ?, 9, 1)
      `, [menId, menId, menId, menId, menId, menId, menId, menId, menId]);

      // Level 2: Women main subcategories
      await connection.query(`
        INSERT INTO categories (name, slug, description, parent_id, display_order, is_active) VALUES
        ('Half Kira', 'half-kira', 'Half Kira Collection', ?, 1, 1),
        ('Full Kira', 'full-kira', 'Full Kira Collection', ?, 2, 1),
        ('Tegu', 'tegu', 'Tegu Collection', ?, 3, 1),
        ('Unju', 'unju', 'Unju Collection', ?, 4, 1),
        ('Rachu', 'rachu', 'Rachu Collection', ?, 5, 1)
      `, [womenId, womenId, womenId, womenId, womenId]);

      // Level 3: Half Kira sub-types
      const [halfKiraCat] = await connection.query("SELECT id FROM categories WHERE slug = 'half-kira'");
      const halfKiraId = halfKiraCat[0].id;
      await connection.query(`
        INSERT INTO categories (name, slug, description, parent_id, display_order, is_active) VALUES
        ('Kishuthara', 'kishuthara', 'Kishuthara Half Kira', ?, 1, 1),
        ('Buray Half Kira', 'buray-half-kira', 'Buray Half Kira', ?, 2, 1),
        ('Sesu Half Kira', 'sesu-half-kira', 'Sesu Half Kira', ?, 3, 1),
        ('Sesu Mentha', 'sesu-mentha', 'Sesu Mentha', ?, 4, 1),
        ('Meto Half Kira', 'meto-half-kira', 'Meto Half Kira', ?, 5, 1),
        ('Japang Meto Half Kira', 'japang-meto-half-kira', 'Japang Meto Half Kira', ?, 6, 1),
        ('Matha Half Kira', 'matha-half-kira', 'Matha Half Kira', ?, 7, 1)
      `, [halfKiraId, halfKiraId, halfKiraId, halfKiraId, halfKiraId, halfKiraId, halfKiraId]);

      // Level 3: Tegu sub-types
      const [teguCat] = await connection.query("SELECT id FROM categories WHERE slug = 'tegu'");
      const teguId = teguCat[0].id;
      await connection.query(`
        INSERT INTO categories (name, slug, description, parent_id, display_order, is_active) VALUES
        ('Summer Tegu', 'summer-tegu', 'Summer Tegu', ?, 1, 1),
        ('Nepal 1st Copy Gechin', 'nepal-1st-copy-gechin', 'Nepal 1st Copy Gechin', ?, 2, 1),
        ('Indian Gechin', 'indian-gechin', 'Indian Gechin', ?, 3, 1),
        ('Vanaras Tegu', 'vanaras-tegu', 'Vanaras Tegu', ?, 4, 1),
        ('Gechin Printed Tegu', 'gechin-printed-tegu', 'Gechin Printed Tegu', ?, 5, 1)
      `, [teguId, teguId, teguId, teguId, teguId]);

      // Level 3: Unju sub-types
      const [unjuCat] = await connection.query("SELECT id FROM categories WHERE slug = 'unju'");
      const unjuId = unjuCat[0].id;
      await connection.query(`
        INSERT INTO categories (name, slug, description, parent_id, display_order, is_active) VALUES
        ('Dtuse Unju 1st Copy', 'dtuse-unju-1st-copy', 'Dtuse Unju 1st Copy', ?, 1, 1),
        ('Summer Unju', 'summer-unju', 'Summer Unju', ?, 2, 1)
      `, [unjuId, unjuId]);
    }

    // Insert default admin if not exists
    const [adminRows] = await connection.query("SELECT COUNT(*) as count FROM users WHERE role = 'admin'");
    if (adminRows[0].count === 0) {
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 12);
      await connection.query(`
        INSERT INTO users (name, email, phone, password, role)
        VALUES ('Admin', 'admin@zannat.bt', '+975-00000000', ?, 'admin')
      `, [hashedPassword]);
    }

    console.log('✅ All database tables initialized successfully');
  } catch (error) {
    console.error('❌ Database initialization error:', error.message);
    throw error;
  } finally {
    connection.release();
  }
};

module.exports = initDatabase;
