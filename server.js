const { createApp, start } = require('./lib/server-base');
const { db, save, id } = require('./lib/db');
const { clean, missing, isPhone, adminOnly, mountContact } = require('./lib/util');

const app = createApp();
const DELIVERY_FEE = 150;
const FREE_DELIVERY_ABOVE = 2000;
const STATUSES = ['Received', 'Preparing', 'On the way', 'Delivered', 'Cancelled'];

app.get('/api/categories', (req, res) => {
  res.json([...new Set(db().menu.map((m) => m.category))]);
});

app.get('/api/menu', (req, res) => {
  const { category, q, popular } = req.query;
  let items = db().menu;
  if (category && category !== 'All') items = items.filter((m) => m.category === category);
  if (popular === 'true') items = items.filter((m) => m.popular);
  if (q) {
    const s = String(q).toLowerCase();
    items = items.filter((m) => (m.name + ' ' + m.desc).toLowerCase().includes(s));
  }
  res.json(items);
});

app.post('/api/orders', (req, res) => {
  const b = req.body || {};
  const err = missing(b, ['name', 'phone', 'address']);
  if (err) return res.status(400).json({ error: err });
  if (!isPhone(b.phone)) return res.status(400).json({ error: 'Please enter a valid phone number' });
  if (!Array.isArray(b.items) || b.items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty' });
  }

  const data = db();
  const lines = [];
  for (const it of b.items) {
    const item = data.menu.find((m) => m.id === Number(it.id));
    const qty = Math.floor(Number(it.qty));
    if (!item || !(qty >= 1 && qty <= 50)) {
      return res.status(400).json({ error: 'Cart has an invalid item, please refresh the menu' });
    }
    lines.push({ id: item.id, name: item.name, price: item.price, qty, total: item.price * qty });
  }
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const delivery = subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;

  const order = {
    id: id('KB'),
    customer: { name: clean(b.name, 80), phone: clean(b.phone, 20), address: clean(b.address, 300) },
    note: clean(b.note, 300),
    payment: b.payment === 'card' ? 'Card on delivery' : 'Cash on delivery',
    items: lines,
    subtotal,
    delivery,
    total: subtotal + delivery,
    status: 'Received',
    history: [{ status: 'Received', at: new Date().toISOString() }],
    createdAt: new Date().toISOString(),
  };
  data.orders.unshift(order);
  save();
  res.status(201).json(order);
});

app.get('/api/orders/:id', (req, res) => {
  const order = db().orders.find((o) => o.id === String(req.params.id).trim().toUpperCase());
  if (!order) return res.status(404).json({ error: 'No order found with this ID' });
  res.json(order);
});

app.get('/api/admin/orders', adminOnly, (req, res) => res.json(db().orders));

app.patch('/api/admin/orders/:id', adminOnly, (req, res) => {
  const order = db().orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const status = req.body && req.body.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  order.status = status;
  order.history.push({ status, at: new Date().toISOString() });
  save();
  res.json(order);
});

app.get('/api/admin/stats', adminOnly, (req, res) => {
  const orders = db().orders;
  const valid = orders.filter((o) => o.status !== 'Cancelled');
  res.json({
    orders: orders.length,
    pending: orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status)).length,
    delivered: orders.filter((o) => o.status === 'Delivered').length,
    revenue: valid.reduce((s, o) => s + o.total, 0),
  });
});

app.post('/api/catering', (req, res) => {
  const b = req.body || {};
  const err = missing(b, ['name', 'phone', 'date', 'guests', 'event']);
  if (err) return res.status(400).json({ error: err });
  if (!isPhone(b.phone)) return res.status(400).json({ error: 'Please enter a valid phone number' });
  const guests = Math.floor(Number(b.guests));
  if (!(guests >= 20 && guests <= 1000)) return res.status(400).json({ error: 'Catering is available for 20 to 1,000 guests' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || b.date < new Date().toISOString().slice(0, 10)) {
    return res.status(400).json({ error: 'Please choose an upcoming event date' });
  }
  const data = db();
  data.catering = data.catering || [];
  const reqst = {
    id: id('CT'), name: clean(b.name, 80), phone: clean(b.phone, 20), event: clean(b.event, 40),
    date: b.date, guests, package: clean(b.package, 40), notes: clean(b.notes, 600), createdAt: new Date().toISOString(),
  };
  data.catering.unshift(reqst);
  save();
  res.status(201).json(reqst);
});

app.get('/api/admin/catering', adminOnly, (req, res) => res.json(db().catering || []));

mountContact(app);
start(app, 'Karachi Bites');
