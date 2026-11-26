const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const DB = require('./src/db');
const PDFDocument = require('pdfkit');
const bcrypt = require('bcrypt');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(cookieParser());
app.use(session({ secret: 'change-this-secret', resave: false, saveUninitialized: false }));

DB.init();

const RANGES = [
  { min: 1, max: 40000, digits: 2, label: 'Rango 1' },
  { min: 40001, max: 80000, digits: 3, label: 'Rango 2' },
  { min: 80001, max: Infinity, digits: 4, label: 'Rango 3' }
];

function getRangeForAmount(amount) {
  for (const r of RANGES) {
    if (amount >= r.min && amount <= r.max) return r;
    if (r.max === Infinity && amount >= r.min) return r;
  }
  return RANGES[0];
}

function padNumber(num, digits) {
  return String(num).padStart(digits, '0');
}

async function generateUniqueNumber(digits) {
  const max = 10 ** digits - 1;
  const min = 0;
  for (let attempt = 0; attempt < 50; attempt++) {
    const n = Math.floor(Math.random() * (max - min + 1)) + min;
    const candidate = padNumber(n, digits);
    const exists = await DB.findByNumber(candidate);
    if (!exists) return candidate;
  }
  return padNumber(Date.now() % (10 ** digits), digits);
}

app.get('/', (req, res) => {
  res.render('index', { ranges: RANGES });
});

app.get('/participar', (req, res) => {
  res.render('participar', { ranges: RANGES });
});

app.post('/api/participar', async (req, res) => {
  const { nombre, email, contacto, monto } = req.body;
  if (!nombre || !email || !contacto || !monto) {
    return res.status(400).json({ error: 'Todos los campos son requeridos.' });
  }
  const montoNum = Number(String(monto).replace(/[^0-9.-]+/g, '')) || 0;
  if (isNaN(montoNum) || montoNum <= 0) return res.status(400).json({ error: 'Monto inválido' });

  const range = getRangeForAmount(montoNum);
  const digits = range.digits;
  const numero = await generateUniqueNumber(digits);

  try {
    const participant = await DB.insert({ nombre, email, contacto, monto: montoNum, numero, digits });
    res.json({ success: true, participant });
  } catch (err) {
    console.error('DB insert error', err);
    res.status(500).json({ error: 'Error al guardar' });
  }
});

app.get('/confirmacion/:id', async (req, res) => {
  const id = Number(req.params.id);
  const p = await DB.findById(id);
  if (!p) return res.status(404).send('No encontrado');
  res.render('confirmacion', { p });
});

app.get('/ticket/:id/pdf', async (req, res) => {
  const id = Number(req.params.id);
  const p = await DB.findById(id);
  if (!p) return res.status(404).send('No encontrado');

  const doc = new PDFDocument({ size: 'A4' });
  res.setHeader('Content-disposition', `attachment; filename=ticket-${p.id}.pdf`);
  res.setHeader('Content-type', 'application/pdf');
  doc.pipe(res);

  doc.fillColor('#000000').fontSize(20).text('TICKET DE RIFA', { align: 'center' });
  doc.moveDown();
  doc.fontSize(36).fillColor('#FFD700').text(p.numero, { align: 'center' });
  doc.moveDown();
  doc.fontSize(14).fillColor('#000000').text(`Nombre: ${p.nombre}`);
  doc.text(`Email: ${p.email}`);
  doc.text(`Contacto: ${p.contacto}`);
  doc.text(`Monto: ${p.monto}`);
  doc.text(`Fecha: ${new Date(p.created_at).toLocaleString()}`);

  doc.end();
});

app.get('/admin/login', (req, res) => {
  res.render('admin_login');
});

app.post('/admin/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const admin = await DB.getAdmin();
    if (!admin) return res.status(500).send('Admin no configurado');
    const ok = await bcrypt.compare(password, admin.password_hash);
    if (username === admin.username && ok) {
      req.session.admin = { username: admin.username };
      return res.redirect('/admin');
    }
    res.render('admin_login', { error: 'Credenciales inválidas' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error interno');
  }
});

function requireAdmin(req, res, next) {
  if (req.session && req.session.admin) return next();
  res.redirect('/admin/login');
}

app.get('/admin', requireAdmin, async (req, res) => {
  const list = await DB.all();
  res.render('admin_panel', { list });
});

app.post('/admin/sorteo', requireAdmin, async (req, res) => {
  const list = await DB.all();
  if (!list.length) return res.json({ error: 'No hay participantes' });
  const winner = list[Math.floor(Math.random() * list.length)];
  res.json({ winner });
});

app.get('/admin/export/csv', requireAdmin, async (req, res) => {
  const list = await DB.all();
  const lines = ['ID,Nombre,Email,Contacto,Monto,Numero,Fecha'];
  for (const p of list) {
    lines.push(`${p.id},"${p.nombre}",${p.email},${p.contacto},${p.monto},${p.numero},${p.created_at}`);
  }
  res.setHeader('Content-disposition', 'attachment; filename=participantes.csv');
  res.setHeader('Content-type', 'text/csv');
  res.send(lines.join('\n'));
});

app.get('/health', (req, res) => res.json({ ok: true }));

const server = app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Kill the process using the port or change PORT and restart.`);
    process.exit(1);
  } else {
    console.error('Server error', err);
  }
});
