## Insight Manager – Inventory Management System

Insight Manager is a full-stack inventory management dashboard built with **Next.js**, **TailwindCSS**, and a **Hono.js** API layer. Track stock levels, manage suppliers, and record warehouse movements – all from a polished, real-time web experience.

### ✨ Features
- Live dashboard with stock valuation, low-stock watchlist, and recent movement feed.
- CRUD management for inventory items with supplier and category metadata.
- Stock movement logging for inbound/outbound/adjustment transactions.
- Workspace user management: invite teammates, assign roles, track status.
- Hono-powered REST API served through Next.js App Router.
- Persistent JSON datastore (server-side) with validation via `zod`.
- Responsive TailwindCSS UI with dark, data-dense visual design.

### 🛠️ Tech Stack
- **Framework:** Next.js 14 (App Router, React Server Components)
- **API:** Hono.js running inside Next.js route handlers
- **Styles:** TailwindCSS with custom theming
- **State/Data:** SWR for client-side revalidation, filesystem JSON store on the backend
- **Utilities:** Zod, date-fns, lucide-react icons

### 🚀 Getting Started
Install dependencies (after cloning this repository):
```bash
npm install
```

Run the development server:
```bash
npm run dev
```

Navigate to http://localhost:3000 to access the dashboard.

### 🧪 Testing the API
The REST API is mounted under `/api/*`. Example endpoints include:
- `GET /api/summary` – dashboard metrics
- `GET /api/items` – list items (filters: `q`, `categoryId`, `supplierId`, `lowStock`)
- `POST /api/items` – create an item
- `POST /api/movements` – record a stock movement
- `GET /api/users` – list users (filters: `q`, `role`, `status`)
- `POST /api/users` – invite/create a user record

Use any HTTP client (Thunder Client, Postman, curl) to interact with these routes.

### 📁 Data Storage
Inventory data is persisted to `data/inventory.json`. Seed data is included; feel free to edit or replace it to match your environment. The store automatically recreates the file if it’s deleted.

### 📄 License
MIT – feel free to use and adapt the system for your own inventory workflows.
