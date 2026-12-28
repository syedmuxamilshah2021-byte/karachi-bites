# 🍢 Karachi Bites

Online food ordering for Karachi's favourite BBQ, karahi and biryani, with live order tracking.

**Live demo:** https://syedmuxamilshah2021-byte.github.io/karachi-bites/

## Tech stack

- **Backend:** Node.js, Express (REST API)
- **Database:** JSON file store (`data/db.json`, created automatically from `data/seed.json`)
- **Frontend:** HTML5, CSS3 (responsive, no framework), vanilla JavaScript (Fetch API)

## Features

- Menu loaded from the API with category filters and live search
- Cart saved in the browser, quantity controls, delivery fee rule
- Checkout form; order total is re-calculated on the server (client prices are never trusted)
- Order tracking by order ID with a status timeline
- Admin panel (key protected) to view all orders and update their status
- Contact form saved to the database
- Fully responsive, floating WhatsApp button on every page

## Pages

- `/` - Home
- `/menu` - Menu
- `/cart` - Cart & Checkout
- `/track` - Track Order
- `/about` - About Us
- `/contact` - Contact
- `/admin` - Admin Panel

## API endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/api/menu?category=&q=` | List menu items |
| GET | `/api/categories` | List categories |
| POST | `/api/orders` | Place an order |
| GET | `/api/orders/:id` | Track an order |
| GET | `/api/admin/orders` | All orders (admin) |
| PATCH | `/api/admin/orders/:id` | Update order status (admin) |
| GET | `/api/admin/stats` | Sales stats (admin) |
| POST | `/api/contact` | Send a message |

## Run locally

```bash
npm install
npm start
```

Then open http://localhost:3000

## Admin panel

Open `/admin` and enter the admin key. Default key: `admin123`. Change it on your host with the `ADMIN_KEY` environment variable.

## GitHub Pages demo

GitHub Pages only serves static files, so `docs/` holds a static build where the same API code runs in the browser and data is saved in `localStorage`. After changing the app, rebuild it with `npm run build:pages` and commit `docs/`.

Pages settings: Deploy from a branch, branch `main`, folder `/docs`.

## Deploy (free) on Render

1. Push this folder to a GitHub repo.
2. On render.com: New > Web Service > pick the repo.
3. Build command: `npm install` | Start command: `npm start`.
4. (Optional) add env var `ADMIN_KEY`.

Note: on free hosts the JSON data resets when the server restarts. That is fine for a portfolio demo.

## Contact

WhatsApp: [0331-0331124](https://wa.me/923310331124)
