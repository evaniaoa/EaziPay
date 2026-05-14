import sqlite3 from 'sqlite3';
import bcryptjs from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, '../../pos_system.db');

export const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection error:', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

export const runAsync = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function callback(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
};

export const getAsync = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

export const allAsync = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

export const initializeDatabase = async () => {
  try {
    await runAsync('PRAGMA foreign_keys = ON');
    await runAsync('PRAGMA journal_mode = WAL');
    await runAsync('PRAGMA synchronous = NORMAL');

    await runAsync(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        email TEXT UNIQUE,
        role TEXT DEFAULT 'cashier',
        full_name TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_active INTEGER DEFAULT 1
      )
    `);

    await runAsync(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_name TEXT NOT NULL,
        category TEXT,
        price REAL NOT NULL,
        cost_price REAL,
        quantity INTEGER DEFAULT 0,
        barcode TEXT UNIQUE,
        supplier TEXT,
        description TEXT,
        image_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await runAsync(`
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        phone TEXT UNIQUE,
        email TEXT,
        address TEXT,
        loyalty_points INTEGER DEFAULT 0,
        total_spent REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await runAsync(`
      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id TEXT UNIQUE NOT NULL,
        user_id INTEGER,
        customer_id INTEGER,
        total_amount REAL NOT NULL,
        discount_amount REAL DEFAULT 0,
        tax_amount REAL DEFAULT 0,
        payment_method TEXT,
        payment_status TEXT DEFAULT 'completed',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (customer_id) REFERENCES customers(id)
      )
    `);

    await runAsync(`
      CREATE TABLE IF NOT EXISTS sales_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER,
        product_id INTEGER,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        total_price REAL NOT NULL,
        FOREIGN KEY (sale_id) REFERENCES sales(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    await runAsync(`
      CREATE TABLE IF NOT EXISTS inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER UNIQUE,
        quantity_in_stock INTEGER DEFAULT 0,
        low_stock_alert INTEGER DEFAULT 10,
        reorder_quantity INTEGER DEFAULT 50,
        last_restock_date DATETIME,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    await runAsync(`
      CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER,
        payment_method TEXT,
        amount_paid REAL,
        change_amount REAL DEFAULT 0,
        transaction_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sale_id) REFERENCES sales(id)
      )
    `);

    await runAsync(`
      CREATE TABLE IF NOT EXISTS paystack_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference TEXT UNIQUE NOT NULL,
        sale_id INTEGER,
        amount REAL NOT NULL,
        email TEXT,
        status TEXT DEFAULT 'pending',
        authorization_code TEXT,
        last_four_digits TEXT,
        customer_code TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        verified_at DATETIME,
        FOREIGN KEY (sale_id) REFERENCES sales(id)
      )
    `);

    await runAsync('CREATE INDEX IF NOT EXISTS idx_products_name ON products(product_name)');
    await runAsync('CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode)');
    await runAsync('CREATE INDEX IF NOT EXISTS idx_sales_created_at ON sales(created_at)');
    await runAsync('CREATE INDEX IF NOT EXISTS idx_sales_user_id ON sales(user_id)');
    await runAsync('CREATE INDEX IF NOT EXISTS idx_sales_items_sale_id ON sales_items(sale_id)');
    await runAsync('CREATE INDEX IF NOT EXISTS idx_inventory_product_id ON inventory(product_id)');
    await runAsync('CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(customer_name)');

    const adminExists = await getAsync('SELECT * FROM users WHERE username = ?', ['admin']);
    if (!adminExists) {
      const hashedPassword = await bcryptjs.hash('admin123', 10);
      await runAsync(
        `INSERT INTO users (username, password, email, role, full_name) VALUES (?, ?, ?, ?, ?)`,
        ['admin', hashedPassword, 'admin@eazipay.com', 'admin', 'Administrator']
      );
      console.log('Default admin user created (username: admin, password: admin123)');
    }

    const managerExists = await getAsync('SELECT * FROM users WHERE username = ?', ['manager1']);
    if (!managerExists) {
      const hashedPassword = await bcryptjs.hash('manager123', 10);
      await runAsync(
        `INSERT INTO users (username, password, email, role, full_name) VALUES (?, ?, ?, ?, ?)`,
        ['manager1', hashedPassword, 'manager@eazipay.com', 'manager', 'Store Manager']
      );
      console.log('Default manager user created (username: manager1, password: manager123)');
    }

    const seedProducts = [
      { name: 'Mineral Water 500ml', category: 'Beverages', price: 4.5, cost: 2.8, qty: 120, barcode: 'EAZI-10001', supplier: 'Blue Spring Ltd', description: 'Bottled drinking water 500ml' },
      { name: 'Coca-Cola 330ml', category: 'Beverages', price: 8.0, cost: 5.4, qty: 90, barcode: 'EAZI-10002', supplier: 'Accra Drinks Co', description: 'Chilled soft drink can' },
      { name: 'Malt Drink 330ml', category: 'Beverages', price: 10.0, cost: 7.0, qty: 70, barcode: 'EAZI-10003', supplier: 'Accra Drinks Co', description: 'Non-alcoholic malt beverage' },
      { name: 'White Bread Loaf', category: 'Bakery', price: 15.0, cost: 10.5, qty: 45, barcode: 'EAZI-10004', supplier: 'Golden Oven', description: 'Fresh white bread loaf' },
      { name: 'Brown Bread Loaf', category: 'Bakery', price: 16.0, cost: 11.0, qty: 35, barcode: 'EAZI-10005', supplier: 'Golden Oven', description: 'Whole wheat bread loaf' },
      { name: 'Long Grain Rice 5kg', category: 'Groceries', price: 95.0, cost: 82.0, qty: 28, barcode: 'EAZI-10006', supplier: 'Prime Foods', description: 'Premium long grain rice' },
      { name: 'Sugar 1kg', category: 'Groceries', price: 18.0, cost: 14.6, qty: 60, barcode: 'EAZI-10007', supplier: 'Prime Foods', description: 'Refined white sugar' },
      { name: 'Milk Powder 400g', category: 'Dairy', price: 42.0, cost: 33.5, qty: 32, barcode: 'EAZI-10008', supplier: 'Nutri Goods', description: 'Instant full cream milk powder' },
      { name: 'Cooking Oil 1L', category: 'Groceries', price: 28.0, cost: 22.2, qty: 54, barcode: 'EAZI-10009', supplier: 'Nutri Goods', description: 'Refined vegetable oil' },
      { name: 'Tomato Paste 210g', category: 'Groceries', price: 7.5, cost: 5.0, qty: 85, barcode: 'EAZI-10010', supplier: 'Farm Foods', description: 'Concentrated tomato paste' },
      { name: 'Toilet Tissue 4-Pack', category: 'Home Care', price: 24.0, cost: 18.0, qty: 40, barcode: 'EAZI-10011', supplier: 'CleanPro', description: 'Soft tissue roll pack' },
      { name: 'Liquid Soap 500ml', category: 'Home Care', price: 19.0, cost: 13.9, qty: 38, barcode: 'EAZI-10012', supplier: 'CleanPro', description: 'Antibacterial hand soap' },
      { name: 'Notebook A5', category: 'Stationery', price: 12.0, cost: 7.2, qty: 66, barcode: 'EAZI-10013', supplier: 'WriteRight', description: 'A5 ruled notebook' },
      { name: 'Ballpoint Pen (Blue)', category: 'Stationery', price: 3.0, cost: 1.4, qty: 200, barcode: 'EAZI-10014', supplier: 'WriteRight', description: 'Blue medium tip pen' },
      { name: 'AA Batteries (2pcs)', category: 'Electronics', price: 14.0, cost: 9.5, qty: 58, barcode: 'EAZI-10015', supplier: 'Volt Supply', description: 'Alkaline AA batteries' }
    ];

    let insertedProducts = 0;
    for (const p of seedProducts) {
      await runAsync(
        `INSERT OR IGNORE INTO products (product_name, category, price, cost_price, quantity, barcode, supplier, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [p.name, p.category, p.price, p.cost, p.qty, p.barcode, p.supplier, p.description]
      );

      const productRow = await getAsync('SELECT id FROM products WHERE barcode = ?', [p.barcode]);
      if (productRow) {
        await runAsync(
          'INSERT OR IGNORE INTO inventory (product_id, quantity_in_stock, low_stock_alert, reorder_quantity) VALUES (?, ?, ?, ?)',
          [productRow.id, p.qty, 10, 40]
        );
      }
      insertedProducts += 1;
    }
    console.log(`Checked/seeded ${insertedProducts} starter products`);

    const seedCustomers = [
      { name: 'Walk-in Buyer', phone: '0200000000', email: 'walkin@example.com', address: 'Accra Central' },
      { name: 'Ama Mensah', phone: '0241112233', email: 'ama.mensah@example.com', address: 'East Legon, Accra' },
      { name: 'Kwame Boateng', phone: '0553344556', email: 'kwame.boateng@example.com', address: 'Kasoa, Central Region' },
      { name: 'Nana Serwaa', phone: '0267788990', email: 'nana.serwaa@example.com', address: 'Kumasi, Ashanti Region' },
      { name: 'Kofi Addo', phone: '0274411223', email: 'kofi.addo@example.com', address: 'Tema Community 2' },
      { name: 'Abena Ofori', phone: '0540099887', email: 'abena.ofori@example.com', address: 'Takoradi, Western Region' }
    ];

    let insertedCustomers = 0;
    for (const c of seedCustomers) {
      await runAsync(
        'INSERT OR IGNORE INTO customers (customer_name, phone, email, address, loyalty_points, total_spent) VALUES (?, ?, ?, ?, ?, ?)',
        [c.name, c.phone, c.email, c.address, 0, 0]
      );
      insertedCustomers += 1;
    }
    console.log(`Checked/seeded ${insertedCustomers} starter customers`);

    console.log('Database initialized successfully');
  } catch (err) {
    console.error('Database initialization error:', err);
    throw err;
  }
};
