const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");

const dbPath = path.join(__dirname, "database", "cafe-noir.sqlite");
let db;

function save() {
  const data = db.export();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, Buffer.from(data));
}
function run(sql, params = []) {
  db.run(sql, params);
}
function rows(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const out = [];
  while (stmt.step()) out.push(stmt.getAsObject());
  stmt.free();
  return out;
}
function one(sql, params = []) {
  return rows(sql, params)[0] || null;
}
async function init() {
  const SQL = await initSqlJs();
  if (fs.existsSync(dbPath)) {
    const bytes = new Uint8Array(fs.readFileSync(dbPath));
    db = new SQL.Database(bytes);
  } else db = new SQL.Database();

  run("PRAGMA foreign_keys = ON");
  run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    phone TEXT DEFAULT '', password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE
  )`);
  run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER NOT NULL, name TEXT NOT NULL,
    description TEXT DEFAULT '', price INTEGER NOT NULL, image TEXT DEFAULT '',
    available INTEGER DEFAULT 1, featured INTEGER DEFAULT 0,
    FOREIGN KEY(category_id) REFERENCES categories(id)
  )`);
  run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, order_number TEXT NOT NULL UNIQUE,
    subtotal INTEGER NOT NULL, delivery_fee INTEGER NOT NULL, tax INTEGER NOT NULL, total INTEGER NOT NULL,
    order_type TEXT NOT NULL, payment_method TEXT NOT NULL, payment_status TEXT DEFAULT 'pending',
    status TEXT DEFAULT 'received', address TEXT DEFAULT '', instructions TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  run(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL, quantity INTEGER NOT NULL, unit_price INTEGER NOT NULL,
    total_price INTEGER NOT NULL, FOREIGN KEY(order_id) REFERENCES orders(id)
  )`);
  run(`CREATE TABLE IF NOT EXISTS loyalty_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, order_id INTEGER,
    points INTEGER NOT NULL, type TEXT NOT NULL, description TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  run(`CREATE TABLE IF NOT EXISTS redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, reward_name TEXT NOT NULL,
    points_used INTEGER NOT NULL, status TEXT DEFAULT 'redeemed',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  run("CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)");
  run("CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id)");

  if (!one("SELECT id FROM categories LIMIT 1")) {
    const cats = ["Coffee", "Tea", "Cold Drinks", "Desserts", "Snacks"];
    cats.forEach(n => run("INSERT INTO categories(name) VALUES (?)", [n]));
    const products = [
      ["Coffee","Espresso","Strong and smooth single shot.",99,"https://images.unsplash.com/photo-1510707577719-ae7c14805e3a?w=700",1],
      ["Coffee","Cappuccino","Rich espresso with silky steamed milk.",149,"https://images.unsplash.com/photo-1572443012325-9d4e4b0f4f6f?w=700",1],
      ["Coffee","Latte","Velvety milk and balanced espresso.",159,"https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=700",1],
      ["Coffee","Mocha","Chocolate meets freshly brewed coffee.",179,"https://images.unsplash.com/photo-1578314675249-a6910f80cc4e?w=700",1],
      ["Cold Drinks","Iced Coffee","Chilled coffee served over ice.",149,"https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=700",1],
      ["Coffee","Americano","Espresso softened with hot water.",129,"https://images.unsplash.com/photo-1497515114629-f71d768fd07c?w=700",0],
      ["Tea","Masala Chai","Aromatic Indian tea with spices.",79,"https://images.unsplash.com/photo-1571934811356-5cc061b6821f?w=700",0],
      ["Desserts","Chocolate Brownie","Warm, rich and fudgy.",129,"https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=700",1],
      ["Snacks","Butter Croissant","Flaky, golden and freshly baked.",119,"https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=700",0]
    ];
    for (const p of products) {
      const c = one("SELECT id FROM categories WHERE name=?", [p[0]]);
      run("INSERT INTO products(category_id,name,description,price,image,featured) VALUES (?,?,?,?,?,?)",
        [c.id,p[1],p[2],p[3],p[4],p[5]]);
    }
    save();
  }
  save();
}
module.exports = { init, run, rows, one, save };
