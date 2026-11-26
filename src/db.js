const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3');
const bcrypt = require('bcrypt');

const DB_PATH = path.join(__dirname, '..', 'data', 'rifas.db');

let db;

function init() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  db = new sqlite3.Database(DB_PATH);
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT,
      email TEXT,
      contacto TEXT,
      monto REAL,
      numero TEXT,
      digits INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS admin (id INTEGER PRIMARY KEY, username TEXT, password_hash TEXT)`);

    db.get(`SELECT * FROM admin WHERE id = 1`, async (err, row) => {
      if (!row) {
        const clave = process.env.ADMIN_PASSWORD || 'admin123';
        const hash = await bcrypt.hash(clave, 10);
        db.run(`INSERT INTO admin(id, username, password_hash) VALUES(1, ?, ?)`, ['admin', hash]);
        console.log(process.env.ADMIN_PASSWORD ? 'Admin creado: admin' : 'Admin creado: admin / admin123 (define ADMIN_PASSWORD para cambiarla)');
      }
    });
  });
}

function insert(p) {
  return new Promise((resolve, reject) => {
    db.run(`INSERT INTO participants(nombre,email,contacto,monto,numero,digits) VALUES(?,?,?,?,?,?)`, [p.nombre, p.email, p.contacto, p.monto, p.numero, p.digits], function(err){
      if(err) return reject(err);
      db.get(`SELECT * FROM participants WHERE id = ?`, [this.lastID], (e, r) => {
        if(e) return reject(e);
        resolve(r);
      });
    });
  });
}

function all() {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM participants ORDER BY id DESC`, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function findByNumber(numero) {
  return new Promise((resolve, reject) => {
    db.get(`SELECT * FROM participants WHERE numero = ?`, [numero], (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function findById(id) {
  return new Promise((resolve, reject) => {
    db.get(`SELECT * FROM participants WHERE id = ?`, [id], (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function getAdmin() {
  return new Promise((resolve, reject) => {
    db.get(`SELECT * FROM admin WHERE id = 1`, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

module.exports = {
  init,
  insert: async (p) => await insert(p),
  all: async () => await all(),
  findByNumber: async (n) => await findByNumber(n),
  findById: async (id) => await findById(id),
  getAdmin: async () => await getAdmin()
};
