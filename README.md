# Café Noir

Premium café website with five pages: Home, Menu, Loyalty, Dashboard and Order.

## Requirements
- Android Termux or a computer
- Node.js and npm

## Run in Termux
```bash
pkg update
pkg install nodejs
cd cafe-noir
npm install
cp .env.example .env
nano .env
npm run dev
```
Open `http://localhost:3000`.

If `cp` or `nano` is unavailable, install nano with `pkg install nano`.
Set a long random `SESSION_SECRET` in `.env` before using the app beyond local testing.

## Demo account
Register a new account from the website. The first account is a normal customer.
Admin setup is intentionally not exposed as a public registration option. To create an admin, use the database directly and change a trusted account's role to `admin` after registering.

## Notes
- The app uses `sql.js` (SQLite compiled to WebAssembly), avoiding native SQLite compilation.
- The database is saved to `backend/database/cafe-noir.sqlite` after writes.
- Express serves the frontend and API from the same origin.
- Sessions use Express's in-memory store for local development. For production, configure a persistent session store, HTTPS, secure cookies, backups, and a production host.
- Payment options are Pay at Café and Cash on Delivery. No real online payment is claimed or processed.
- Delivery fee and tax are configurable in `backend/config.js`.
