/* Karachi Bites - page logic */
(function () {
  const { api, store, toast, esc, money, handleForm, fmtDate, img, icon, stars } = window.App;
  const CART_KEY = 'kb_cart';
  const DELIVERY_FEE = 150;
  const FREE_ABOVE = 2000;

  const cart = {
    get: () => store.get(CART_KEY, []),
    set(items) { store.set(CART_KEY, items); updateCount(); },
    add(id) {
      const items = cart.get();
      const found = items.find((i) => i.id === id);
      if (found) found.qty = Math.min(found.qty + 1, 50); else items.push({ id, qty: 1 });
      cart.set(items);
    },
    change(id, delta) {
      const items = cart.get()
        .map((i) => (i.id === id ? { id, qty: Math.min(i.qty + delta, 50) } : i))
        .filter((i) => i.qty > 0);
      cart.set(items);
    },
    clear() { cart.set([]); },
  };

  function updateCount() {
    const el = document.getElementById('cartCount');
    if (el) el.textContent = cart.get().reduce((s, i) => s + i.qty, 0);
  }

  function dishCard(m) {
    return `
      <article class="card card-hover dish">
        <div class="card-media">
          <img src="${img(m.image, 600)}" alt="${esc(m.name)}" loading="lazy">
          <span class="tag badge badge-dark">${esc(m.category)}</span>
          ${m.spicy ? `<span class="tag-right badge badge-red">${icon('flame')} Spicy</span>` : ''}
        </div>
        <div class="dish-top">${stars(Math.round(m.rating || 5))}<span class="muted">${(m.rating || 5).toFixed(1)}</span></div>
        <h3>${esc(m.name)}</h3>
        <p class="muted dish-desc">${esc(m.desc)}</p>
        <div class="card-row">
          <span class="price">${money(m.price)}</span>
          <button class="btn btn-sm" data-add="${m.id}" aria-label="Add ${esc(m.name)} to cart">${icon('cart')} Add</button>
        </div>
      </article>`;
  }

  function bindAddButtons(root) {
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add]');
      if (!btn) return;
      cart.add(Number(btn.dataset.add));
      toast('Added to cart 🛒');
    });
  }

  async function initHome() {
    const grid = document.getElementById('popularGrid');
    try {
      const items = await api.get('/api/menu?popular=true');
      grid.innerHTML = items.slice(0, 8).map(dishCard).join('');
      bindAddButtons(grid);
    } catch (e) {
      grid.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  async function initMenu() {
    const grid = document.getElementById('menuGrid');
    const chips = document.getElementById('categoryChips');
    const search = document.getElementById('menuSearch');
    const sort = document.getElementById('menuSort');
    let category = 'All';
    let timer;

    async function load() {
      const q = encodeURIComponent(search.value.trim());
      try {
        const items = await api.get(`/api/menu?category=${encodeURIComponent(category)}&q=${q}`);
        if (sort.value === 'price-asc') items.sort((a, b) => a.price - b.price);
        if (sort.value === 'price-desc') items.sort((a, b) => b.price - a.price);
        grid.innerHTML = items.length ? items.map(dishCard).join('') : '<div class="empty">No dishes match your search.</div>';
      } catch (e) {
        grid.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
      }
    }

    try {
      const cats = await api.get('/api/categories');
      chips.innerHTML = ['All', ...cats].map((c) =>
        `<button class="chip${c === 'All' ? ' active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    } catch (e) { chips.innerHTML = ''; }

    chips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cat]');
      if (!chip) return;
      chips.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      category = chip.dataset.cat;
      load();
    });
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
    sort.addEventListener('change', load);
    bindAddButtons(grid);
    load();
  }

  async function initCart() {
    const list = document.getElementById('cartItems');
    let menu = [];
    try { menu = await api.get('/api/menu'); } catch (e) { toast(e.message, 'error'); }

    function render() {
      const items = cart.get()
        .map((i) => ({ ...i, item: menu.find((m) => m.id === i.id) }))
        .filter((i) => i.item);
      if (!items.length) {
        list.innerHTML = '<div class="empty">Your cart is empty. <a href="menu">Browse the menu</a></div>';
      } else {
        list.innerHTML = items.map(({ id, qty, item }) => `
          <div class="summary-line" style="align-items:center">
            <span class="cart-item"><img src="${img(item.image, 160)}" alt="" loading="lazy"><span><strong>${esc(item.name)}</strong><br><span class="muted">${money(item.price)} each</span></span></span>
            <span style="display:flex;gap:8px;align-items:center">
              <button class="btn btn-sm btn-light" data-dec="${id}" aria-label="Decrease">−</button>
              <strong>${qty}</strong>
              <button class="btn btn-sm btn-light" data-inc="${id}" aria-label="Increase">+</button>
              <strong style="min-width:90px;text-align:right">${money(item.price * qty)}</strong>
            </span>
          </div>`).join('');
      }
      const subtotal = items.reduce((s, i) => s + i.item.price * i.qty, 0);
      const delivery = subtotal === 0 || subtotal >= FREE_ABOVE ? 0 : DELIVERY_FEE;
      document.getElementById('sumSubtotal').textContent = money(subtotal);
      document.getElementById('sumDelivery').textContent = delivery ? money(delivery) : 'Free';
      document.getElementById('sumTotal').textContent = money(subtotal + delivery);
    }

    list.addEventListener('click', (e) => {
      const inc = e.target.closest('[data-inc]');
      const dec = e.target.closest('[data-dec]');
      if (inc) cart.change(Number(inc.dataset.inc), 1);
      if (dec) cart.change(Number(dec.dataset.dec), -1);
      if (inc || dec) render();
    });

    handleForm(document.getElementById('checkoutForm'), async (data, form) => {
      const items = cart.get();
      if (!items.length) throw new Error('Your cart is empty');
      const order = await api.post('/api/orders', { ...data, items });
      cart.clear();
      form.reset();
      toast('Order placed! ID: ' + order.id);
      setTimeout(() => { location.href = './track?id=' + encodeURIComponent(order.id); }, 900);
    });

    render();
  }

  const STEPS = ['Received', 'Preparing', 'On the way', 'Delivered'];

  function renderOrder(o) {
    const reached = STEPS.indexOf(o.status);
    const timeline = o.status === 'Cancelled'
      ? '<p><span class="badge badge-red">Cancelled</span> This order was cancelled.</p>'
      : `<div class="timeline">${STEPS.map((s, i) =>
          `<div class="timeline-item${i <= reached ? ' done' : ''}"><span class="dot"></span>${s}</div>`).join('')}</div>`;
    return `
      <div class="card-row" style="margin-top:0"><h3 style="margin:0">Order ${esc(o.id)}</h3><span class="badge">${esc(o.status)}</span></div>
      <p class="muted">Placed on ${fmtDate(o.createdAt)} for ${esc(o.customer.name)}</p>
      ${timeline}
      <h4 style="margin-top:18px">Items</h4>
      ${o.items.map((l) => `<div class="summary-line"><span>${l.qty} × ${esc(l.name)}</span><span>${money(l.total)}</span></div>`).join('')}
      <div class="summary-line"><span>Delivery</span><span>${o.delivery ? money(o.delivery) : 'Free'}</span></div>
      <div class="summary-line total"><span>Total</span><span>${money(o.total)}</span></div>`;
  }

  function initTrack() {
    const form = document.getElementById('trackForm');
    const box = document.getElementById('trackResult');
    async function lookup(orderId) {
      const o = await api.get('/api/orders/' + encodeURIComponent(orderId));
      box.innerHTML = renderOrder(o);
      box.classList.remove('hidden');
    }
    handleForm(form, async (data) => {
      box.classList.add('hidden');
      await lookup(data.orderId);
    });
    const fromUrl = window.App.param('id');
    if (fromUrl) {
      document.getElementById('orderId').value = fromUrl;
      lookup(fromUrl).catch((e) => toast(e.message, 'error'));
    }
  }

  function initAdmin() {
    const login = document.getElementById('adminLogin');
    const area = document.getElementById('adminArea');
    const headers = () => ({ 'x-admin-key': store.get('kb_admin', '') });
    const statuses = ['Received', 'Preparing', 'On the way', 'Delivered', 'Cancelled'];

    async function load() {
      const [stats, orders] = await Promise.all([
        api.get('/api/admin/stats', headers()),
        api.get('/api/admin/orders', headers()),
      ]);
      login.classList.add('hidden');
      area.classList.remove('hidden');
      document.getElementById('statsGrid').innerHTML = [
        ['Total orders', stats.orders], ['Pending', stats.pending],
        ['Delivered', stats.delivered], ['Revenue', money(stats.revenue)],
      ].map(([l, v]) => `<div class="card stat-card"><strong>${v}</strong><span class="muted">${l}</span></div>`).join('');
      document.getElementById('ordersBody').innerHTML = orders.length ? orders.map((o) => `
        <tr>
          <td><strong>${esc(o.id)}</strong><br><span class="muted">${esc(o.payment)}</span></td>
          <td>${esc(o.customer.name)}<br><span class="muted">${esc(o.customer.phone)}<br>${esc(o.customer.address)}</span></td>
          <td>${o.items.map((l) => `${l.qty} × ${esc(l.name)}`).join('<br>')}</td>
          <td>${money(o.total)}</td>
          <td>${fmtDate(o.createdAt)}</td>
          <td><select data-order="${esc(o.id)}">${statuses.map((s) =>
            `<option${s === o.status ? ' selected' : ''}>${s}</option>`).join('')}</select></td>
        </tr>`).join('') : '<tr><td colspan="6" class="empty">No orders yet. Place one from the menu.</td></tr>';
      const catering = await api.get('/api/admin/catering', headers());
      document.getElementById('cateringBody').innerHTML = catering.length ? catering.map((c) => `
        <tr><td><strong>${esc(c.id)}</strong><br><span class="muted">${fmtDate(c.createdAt)}</span></td>
        <td>${esc(c.name)}<br><span class="muted">${esc(c.phone)}</span></td>
        <td>${esc(c.event)}<br><span class="muted">${esc(c.package)}</span></td>
        <td>${fmtDate(c.date)}</td><td>${c.guests}</td><td>${esc(c.notes) || '-'}</td></tr>`).join('')
        : '<tr><td colspan="6" class="empty">No catering requests yet.</td></tr>';
    }

    handleForm(login, async (data) => {
      store.set('kb_admin', data.key);
      try { await load(); } catch (e) { store.remove('kb_admin'); throw e; }
    });
    document.getElementById('ordersBody').addEventListener('change', async (e) => {
      const sel = e.target.closest('[data-order]');
      if (!sel) return;
      try {
        await api.patch('/api/admin/orders/' + encodeURIComponent(sel.dataset.order), { status: sel.value }, headers());
        toast('Status updated');
        load();
      } catch (err) { toast(err.message, 'error'); }
    });
    document.getElementById('refreshBtn').addEventListener('click', () => load().catch((e) => toast(e.message, 'error')));
    document.getElementById('logoutBtn').addEventListener('click', () => {
      store.remove('kb_admin');
      area.classList.add('hidden');
      login.classList.remove('hidden');
    });
    if (store.get('kb_admin', '')) load().catch(() => store.remove('kb_admin'));
  }

  function initCatering() {
    const date = document.getElementById('ctDate');
    date.min = window.App.isoDate(new Date(Date.now() + 86400000));
    handleForm(document.getElementById('cateringForm'), async (data, form) => {
      const r = await api.post('/api/catering', data);
      form.reset();
      toast('Request ' + r.id + ' received. Our events team will call you soon.');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateCount();
    const page = document.body.dataset.page;
    const inits = { index: initHome, menu: initMenu, cart: initCart, track: initTrack, admin: initAdmin, catering: initCatering };
    if (inits[page]) inits[page]();
  });
})();
