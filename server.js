require("dotenv").config?.();
const express = require("express");
const path = require("path");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const config = require("./config");
const db = require("./database");

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(session({
  name: "cafe_noir_session",
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const frontend = path.join(__dirname, "..", "frontend");
app.use(express.static(frontend));

function currentUser(req) {
  return req.session.user || null;
}
function requireAuth(req, res, next) {
  if (!currentUser(req)) return res.status(401).json({ error: "Please log in first." });
  next();
}
function requireAdmin(req, res, next) {
  if (!currentUser(req) || currentUser(req).role !== "admin") return res.status(403).json({ error: "Admin access required." });
  next();
}
function safeUser(u) {
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role };
}
function loyaltyBalance(userId) {
  return db.one("SELECT COALESCE(SUM(points),0) AS points FROM loyalty_transactions WHERE user_id=?", [userId]).points;
}

app.get("/api/health", (req,res) => res.json({ ok:true, app:"Cafe Noir" }));
app.post("/api/auth/register", authLimiter, async (req,res) => {
  try {
    const { name, email, phone="", password } = req.body || {};
    if (!name || !email || !password || String(password).length < 8) return res.status(400).json({error:"Name, email and password (minimum 8 characters) are required."});
    if (db.one("SELECT id FROM users WHERE email=?", [String(email).toLowerCase().trim()])) return res.status(409).json({error:"An account with this email already exists."});
    const hash = await bcrypt.hash(password, 12);
    db.run("INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)", [name.trim(),String(email).toLowerCase().trim(),phone,hash]);
    db.save();
    const user = db.one("SELECT * FROM users WHERE email=?", [String(email).toLowerCase().trim()]);
    req.session.user = safeUser(user);
    res.status(201).json({user:req.session.user});
  } catch(e) { res.status(500).json({error:"Could not create account."}); }
});
app.post("/api/auth/login", authLimiter, async (req,res) => {
  const { email, password } = req.body || {};
  const user = db.one("SELECT * FROM users WHERE email=?", [String(email||"").toLowerCase().trim()]);
  if (!user || !(await bcrypt.compare(password||"", user.password_hash))) return res.status(401).json({error:"Email or password is incorrect."});
  req.session.user = safeUser(user);
  res.json({user:req.session.user});
});
app.post("/api/auth/logout", (req,res) => req.session.destroy(() => res.json({ok:true})));
app.get("/api/auth/me", (req,res) => res.json({user:currentUser(req)}));

app.get("/api/menu/categories", (req,res) => res.json(db.rows("SELECT * FROM categories ORDER BY name")));
app.get("/api/menu", (req,res) => {
  const { category, q } = req.query;
  let sql = "SELECT p.*, c.name AS category FROM products p JOIN categories c ON c.id=p.category_id WHERE p.available=1";
  const params = [];
  if (category && category !== "All") { sql += " AND c.name=?"; params.push(category); }
  if (q) { sql += " AND (p.name LIKE ? OR p.description LIKE ?)"; params.push("%"+q+"%","%"+q+"%"); }
  sql += " ORDER BY p.featured DESC, p.name";
  res.json(db.rows(sql,params));
});
app.get("/api/menu/:id", (req,res) => {
  const item = db.one("SELECT p.*,c.name AS category FROM products p JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.available=1",[req.params.id]);
  item ? res.json(item) : res.status(404).json({error:"Product not found."});
});

app.post("/api/orders", requireAuth, (req,res) => {
  try {
    const { items, orderType="pickup", paymentMethod="pay_at_cafe", address="", instructions="" } = req.body || {};
    if (!Array.isArray(items) || !items.length) return res.status(400).json({error:"Your cart is empty."});
    if (!["pickup","delivery"].includes(orderType)) return res.status(400).json({error:"Invalid order type."});
    if (!["pay_at_cafe","cash_on_delivery"].includes(paymentMethod)) return res.status(400).json({error:"Invalid payment method."});
    if (orderType==="delivery" && !address.trim()) return res.status(400).json({error:"Delivery address is required."});
    let subtotal=0, normalized=[];
    for (const item of items) {
      const product=db.one("SELECT id,name,price FROM products WHERE id=? AND available=1",[Number(item.productId)]);
      const qty=Math.max(0,Math.min(20,Number(item.quantity)||0));
      if (!product || !qty) return res.status(400).json({error:"One or more cart items are unavailable."});
      subtotal += product.price*qty;
      normalized.push({product,qty});
    }
    const fee=orderType==="delivery"?config.deliveryFee:0;
    const tax=Math.round(subtotal*config.taxRate);
    const total=subtotal+fee+tax;
    const orderNo="CN"+Date.now().toString().slice(-9);
    db.run("INSERT INTO orders(user_id,order_number,subtotal,delivery_fee,tax,total,order_type,payment_method,address,instructions) VALUES(?,?,?,?,?,?,?,?,?,?)",
      [currentUser(req).id,orderNo,subtotal,fee,tax,total,orderType,paymentMethod,address,instructions]);
    const order=db.one("SELECT * FROM orders WHERE order_number=?",[orderNo]);
    normalized.forEach(x=>db.run("INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_price,total_price) VALUES(?,?,?,?,?,?)",
      [order.id,x.product.id,x.product.name,x.qty,x.product.price,x.product.price*x.qty]));
    const points=Math.floor(total/100);
    if (points>0) db.run("INSERT INTO loyalty_transactions(user_id,order_id,points,type,description) VALUES(?,?,?,?,?)",
      [currentUser(req).id,order.id,points,"earn","Points earned from order "+orderNo]);
    db.save();
    res.status(201).json({order:{...order,items:normalized.map(x=>({name:x.product.name,quantity:x.qty,price:x.product.price}))},pointsEarned:points});
  } catch(e) { res.status(500).json({error:"Could not place order."}); }
});
app.get("/api/orders/my", requireAuth, (req,res) => {
  const orders=db.rows("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC",[currentUser(req).id]);
  res.json(orders.map(o=>({...o,items:db.rows("SELECT product_name,quantity,unit_price,total_price FROM order_items WHERE order_id=?",[o.id])})));
});
app.get("/api/orders/:id", requireAuth, (req,res) => {
  const o=db.one("SELECT * FROM orders WHERE id=? AND user_id=?",[req.params.id,currentUser(req).id]);
  if(!o) return res.status(404).json({error:"Order not found."});
  res.json({...o,items:db.rows("SELECT * FROM order_items WHERE order_id=?",[o.id])});
});

app.get("/api/loyalty", requireAuth, (req,res) => {
  const id=currentUser(req).id;
  res.json({points:loyaltyBalance(id),history:db.rows("SELECT * FROM loyalty_transactions WHERE user_id=? ORDER BY id DESC LIMIT 20",[id]),redemptions:db.rows("SELECT * FROM redemptions WHERE user_id=? ORDER BY id DESC",[id])});
});
app.get("/api/loyalty/rewards", requireAuth, (req,res) => res.json([{name:"Free Regular Coffee",points:100},{name:"₹50 Café Voucher",points:250},{name:"Free Dessert",points:300}]));
app.post("/api/loyalty/redeem", requireAuth, (req,res) => {
  const rewards={"Free Regular Coffee":100,"₹50 Café Voucher":250,"Free Dessert":300};
  const name=req.body?.rewardName, cost=rewards[name];
  if(!cost) return res.status(400).json({error:"Reward not found."});
  const balance=loyaltyBalance(currentUser(req).id);
  if(balance<cost) return res.status(400).json({error:"Not enough points."});
  db.run("INSERT INTO loyalty_transactions(user_id,points,type,description) VALUES(?,?,?,?)",[currentUser(req).id,-cost,"redeem","Redeemed "+name]);
  db.run("INSERT INTO redemptions(user_id,reward_name,points_used) VALUES(?,?,?)",[currentUser(req).id,name,cost]);
  db.save();
  res.json({ok:true,points:loyaltyBalance(currentUser(req).id)});
});
app.get("/api/dashboard/overview", requireAuth, (req,res) => {
  const id=currentUser(req).id;
  const stats=db.one("SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS spent FROM orders WHERE user_id=? AND status!='cancelled'",[id]);
  res.json({user:currentUser(req),totalOrders:stats.orders,totalSpent:stats.spent,points:loyaltyBalance(id),recentOrders:db.rows("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 5",[id])});
});
app.put("/api/dashboard/profile", requireAuth, (req,res) => {
  const {name,phone}=req.body||{};
  if(!name?.trim()) return res.status(400).json({error:"Name is required."});
  db.run("UPDATE users SET name=?,phone=? WHERE id=?",[name.trim(),phone||"",currentUser(req).id]);
  db.save();
  const u=db.one("SELECT * FROM users WHERE id=?",[currentUser(req).id]);
  req.session.user=safeUser(u);
  res.json({user:req.session.user});
});

app.get("/api/admin/orders", requireAuth, requireAdmin, (req,res) => res.json(db.rows("SELECT o.*,u.name AS customer_name FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC")));
app.put("/api/admin/orders/:id/status", requireAuth, requireAdmin, (req,res) => {
  const allowed=["received","preparing","ready","completed","cancelled"];
  if(!allowed.includes(req.body?.status)) return res.status(400).json({error:"Invalid status."});
  db.run("UPDATE orders SET status=? WHERE id=?",[req.body.status,req.params.id]); db.save(); res.json({ok:true});
});
app.post("/api/admin/products", requireAuth, requireAdmin, (req,res) => {
  const {categoryId,name,description="",price,image=""}=req.body||{};
  if(!categoryId||!name||!Number.isInteger(Number(price))||Number(price)<1) return res.status(400).json({error:"Valid category, name and price required."});
  db.run("INSERT INTO products(category_id,name,description,price,image) VALUES(?,?,?,?,?)",[categoryId,name,description,price,image]); db.save(); res.status(201).json({ok:true});
});
app.put("/api/admin/products/:id", requireAuth, requireAdmin, (req,res) => {
  const {name,description,price,image,available}=req.body||{};
  db.run("UPDATE products SET name=?,description=?,price=?,image=?,available=? WHERE id=?",[name,description,price,image,available?1:0,req.params.id]); db.save(); res.json({ok:true});
});
app.delete("/api/admin/products/:id", requireAuth, requireAdmin, (req,res) => { db.run("UPDATE products SET available=0 WHERE id=?",[req.params.id]); db.save(); res.json({ok:true}); });
app.get("/api/admin/statistics", requireAuth, requireAdmin, (req,res) => res.json(db.one("SELECT COUNT(*) AS orders,COALESCE(SUM(total),0) AS revenue FROM orders WHERE status!='cancelled'")));

app.use("/api", (req,res)=>res.status(404).json({error:"API route not found."}));
app.get("*", (req,res)=>res.sendFile(path.join(frontend,"index.html")));
(async()=>{ await db.init(); app.listen(config.port,"0.0.0.0",()=>console.log(`Café Noir running at http://localhost:${config.port}`)); })().catch(e=>{console.error(e);process.exit(1);});
