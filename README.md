# Sruthi Collection Saree

## Run locally
1. Install Node.js 18+.
2. `npm install`
3. `cp .env.example .env`, then set a long random `JWT_SECRET`.
4. `npm start`, open http://localhost:3000

Without PhonePe keys the site runs in **demo mode** (orders are marked DEMO-PAID).

## Enable PhonePe
Put your PhonePe Business `PHONEPE_CLIENT_ID` / `PHONEPE_CLIENT_SECRET` in `.env` (server only, never in `public/`). Use `PHONEPE_ENV=sandbox` to test, `production` to go live. Set `BASE_URL` to your public HTTPS domain. The server recalculates prices from the database and verifies payment status with PhonePe before marking an order PAID.

## Deploy
Any Node host (Render, Railway, VPS): set the env vars, run `npm start`, serve over HTTPS. Persist `store.db` on a disk, or move to PostgreSQL for scale.

## Real photos
Set `image` for a product (a URL or `/images/file.jpg` in `public/images`) and it replaces the generated artwork.

## Free hosting (Render)
1. Push this folder to a GitHub repository (`.env` and `store.db` are git-ignored).
2. On render.com: New > Blueprint (uses `render.yaml`) or New > Web Service (build `npm install`, start `npm start`).
3. Set `BASE_URL` to your Render URL (for example https://sruthi-collection-saree.onrender.com). `JWT_SECRET` is generated for you.
4. Leave the PhonePe variables empty to stay in demo mode.
Note: on the free plan the disk is temporary and the site sleeps after idle time, so users and orders reset on restart. Products re-seed automatically. Before taking real orders, use a persistent database or a paid disk.
