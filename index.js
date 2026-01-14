const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const session = require("express-session");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const db = new sqlite3.Database("./database.db");

// Middleware
app.use(express.json());

app.use(
  session({
    secret: "rahasia-daudstore",
    resave: false,
    saveUninitialized: true,
  })
);

// --- 1. KEAMANAN ADMIN ---
app.get("/admin.html", (req, res, next) => {
  if (req.session.userId && req.session.username === "admin") {
    next();
  } else {
    res.redirect("/login.html");
  }
});

app.use(express.static("public"));

// Konfigurasi Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "./public/uploads/";
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage });

// Inisialisasi Database
db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, password TEXT, security_question TEXT, security_answer TEXT)`
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, category TEXT, description TEXT, price REAL, image TEXT, status TEXT DEFAULT 'tersedia')`
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, product_id INTEGER, status TEXT, date TEXT)`
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS testimonials (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, product_name TEXT, rating INTEGER, comment TEXT, date TEXT)`
  );
});

// --- API ROUTES ---

// Register & Login
app.post("/api/register", async (req, res) => {
  const { username, password, security_question, security_answer } = req.body;
  const hash = await bcrypt.hash(password, 10);
  db.run(
    `INSERT INTO users (username, password, security_question, security_answer) VALUES (?, ?, ?, ?)`,
    [username, hash, security_question, security_answer],
    (err) => {
      if (err) return res.status(400).json({ error: "Username sudah ada" });
      res.json({ message: "Berhasil daftar" });
    }
  );
});

app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  db.get(
    `SELECT * FROM users WHERE username = ?`,
    [username],
    async (err, user) => {
      if (user && (await bcrypt.compare(password, user.password))) {
        req.session.userId = user.id;
        req.session.username = user.username;
        res.json({ success: true, username: user.username });
      } else res.status(401).json({ error: "Login gagal" });
    }
  );
});

// Products Admin (Add, Sold, Delete)
app.get("/api/products", (req, res) => {
  const cat = req.query.category;
  let sql = `SELECT * FROM products`;
  if (cat && cat !== "Semua Item") {
    return db.all(sql + ` WHERE category = ?`, [cat], (err, rows) =>
      res.json(rows)
    );
  }
  db.all(sql, [], (err, rows) => res.json(rows));
});

app.post("/api/admin/products", upload.single("image"), (req, res) => {
  const { name, category, description, price } = req.body;
  const img = req.file
    ? `/uploads/${req.file.filename}`
    : "/uploads/default.jpg";
  db.run(
    `INSERT INTO products (name, category, description, price, image, status) VALUES (?,?,?,?,?,?)`,
    [name, category, description, price, img, "tersedia"],
    (err) => {
      if (err) return res.status(500).json({ error: "Gagal menambah produk" });
      res.json({ message: "Produk berhasil ditambah" });
    }
  );
});

app.post("/api/admin/products/sold/:id", (req, res) => {
  if (req.session.username !== "admin")
    return res.status(403).send("Forbidden");
  db.run(
    `UPDATE products SET status = 'sold' WHERE id = ?`,
    [req.params.id],
    () => {
      res.json({ message: "Produk ditandai Sold Out" });
    }
  );
});

app.delete("/api/admin/products/:id", (req, res) => {
  if (req.session.username !== "admin")
    return res.status(403).send("Forbidden");
  db.run(`DELETE FROM products WHERE id = ?`, [req.params.id], () => {
    res.json({ message: "Produk berhasil dihapus" });
  });
});

// --- API ORDER (USER) ---
app.post("/api/order", (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: "Login dulu" });
  db.run(
    `INSERT INTO orders (user_id, product_id, status, date) VALUES (?, ?, 'done', datetime('now'))`,
    [req.session.userId, req.body.product_id],
    () => {
      res.json({ message: "Berhasil pesan" });
    }
  );
});

app.get("/api/my-orders", (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: "Login dulu" });
  const sql = `SELECT o.id, o.date, o.status, p.name as product_name, p.price FROM orders o JOIN products p ON o.product_id = p.id WHERE o.user_id = ? ORDER BY o.id DESC`;
  db.all(sql, [req.session.userId], (err, rows) => res.json(rows));
});

// API BARU: UNTUK MENGHAPUS PESANAN DI KERANJANG
app.delete("/api/my-orders/:id", (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: "Login dulu" });
  db.run(
    `DELETE FROM orders WHERE id = ? AND user_id = ?`,
    [req.params.id, req.session.userId],
    (err) => {
      if (err)
        return res.status(500).json({ error: "Gagal membatalkan pesanan" });
      res.json({ message: "Pesanan berhasil dibatalkan" });
    }
  );
});

// Testimonials
app.get("/api/testimonials", (req, res) => {
  db.all(
    `SELECT t.*, u.username FROM testimonials t JOIN users u ON t.user_id = u.id ORDER BY t.id DESC`,
    [],
    (err, rows) => res.json(rows)
  );
});

app.post("/api/testimonials", (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: "Login dulu" });
  const { product_name, rating, comment } = req.body;
  db.run(
    `INSERT INTO testimonials (user_id, product_name, rating, comment, date) VALUES (?, ?, ?, ?, datetime('now'))`,
    [req.session.userId, product_name, rating, comment],
    () => {
      res.json({ message: "Berhasil simpan testimoni" });
    }
  );
});

// Session & Admin Orders
app.get("/api/check-session", (req, res) =>
  res.json({ loggedIn: !!req.session.userId, username: req.session.username })
);
app.get("/api/logout", (req, res) =>
  req.session.destroy(() => res.json({ message: "Logout" }))
);
app.get("/api/admin/orders", (req, res) => {
  if (req.session.username !== "admin")
    return res.status(403).send("Forbidden");
  const sql = `SELECT o.*, u.username, p.name as product_name FROM orders o JOIN users u ON o.user_id = u.id JOIN products p ON o.product_id = p.id ORDER BY o.id DESC`;
  db.all(sql, [], (err, rows) => res.json(rows || []));
});

app.listen(3000, () => console.log("Server Ready: http://localhost:3000"));
