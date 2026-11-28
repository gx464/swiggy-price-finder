# Swiggy Price Finder

A React/Vite + TypeScript frontend and Express/TypeScript backend that connects to Swiggy Food MCP over Streamable HTTP. It uses Swiggy OAuth 2.1 authorization-code + PKCE, reads saved addresses, searches restaurants, fetches paginated menu categories, and globally sorts the returned priced dishes.

## Project structure

```
swiggy-price-finder/
├── client/           # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── App.tsx       # Main application component
│   │   ├── main.tsx      # React entry point
│   │   └── style.css     # Global styles (Tailwind + custom)
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── vite.config.ts
├── server/           # Express + TypeScript backend
│   └── src/
│       └── index.ts      # API server, OAuth, MCP proxy
├── .env.example      # Environment variable template
├── .prettierrc       # Prettier formatting config
└── package.json      # Monorepo root (npm workspaces)
```

## Important live-service constraints

1. Swiggy requires OAuth redirect URI allowlisting for external clients. The local callback used here is `http://localhost:4000/api/auth/callback`; request approval/allowlisting from `builders@swiggy.in` before expecting sign-in to work. Production requires an HTTPS callback and exact-match approval.
2. The official `get_restaurant_menu` reference says category pagination is supported, but each category contains at most 10 dishes. It exposes `hasMoreItems` and `totalItems`, but does not document a page/cursor parameter for retrieving the extra dishes in that category. The app loads all category pages, but cannot truthfully claim to retrieve those extra dishes. A warning is shown in the restaurant view.
3. The documented compact menu schema includes item price, veg flag, stock and image, but does not document a universal original-price/discount field. The UI detects discounts only from explicit returned metadata or a lower selling price vs. original price. When the non-discounted toggle is on, unknown discount status is excluded rather than called non-discounted.
4. Restaurant search requires a query. The app starts with `restaurants`; if Swiggy returns no results, search by cuisine or restaurant name.
5. The backend uses in-memory Express sessions for local development. Use a persistent, encrypted session store and HTTPS in production. Set a strong `SESSION_SECRET`.

## Requirements

- Node.js 20+
- npm 10+
- Swiggy Builders Club OAuth client/redirect URI approval

## Setup

```bash
cp .env.example .env
```

Set `SESSION_SECRET` to a random secret (32+ characters). Keep `PUBLIC_BASE_URL=http://localhost:4000` and `CLIENT_ORIGIN=http://localhost:5173` for local development.

Request Swiggy MCP OAuth redirect allowlisting at [Swiggy Builders Club](https://mcp.swiggy.com/builders/) or email `builders@swiggy.in`. Ask them to allow:

```text
http://localhost:4000/api/auth/callback
```

For deployment, use your real HTTPS callback and have that exact URI approved. Do not expose OAuth tokens to the browser.

Install and run from the project root:

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:4000

Production build:

```bash
npm run build
npm run start -w server
```

Configure your production web server to serve the Vite `client/dist` static assets and proxy `/api` to the Express server. Configure the frontend API base/proxy accordingly (or add a reverse proxy so both share one origin).

## How it works

- `GET /api/auth/login`: performs Dynamic Client Registration and redirects to Swiggy authorization with PKCE S256.
- `GET /api/auth/callback`: validates state and exchanges the one-time code for tokens.
- `GET /api/addresses`: calls the live `get_addresses` MCP tool.
- `GET /api/restaurants?q=pizza`: calls `search_restaurants` for the selected saved address.
- `GET /api/restaurants/:id/menu`: calls `get_restaurant_menu` repeatedly for every category page, flattens nested categories, and returns a combined item list.

The backend reads the live MCP tool list for each connection and checks that a requested tool is available before calling it. No tool names or argument schemas are inferred from arbitrary user input.

## Troubleshooting

- **OAuth says client/redirect not supported:** contact Swiggy Builders Club; the redirect URI must be exact-match allowlisted.
- **No saved address:** add an address in the Swiggy app, then refresh this page.
- **No restaurants:** search a cuisine or known restaurant name.
- **Tool not exposed:** `tools/list` is user/session-specific. Check Swiggy account access and Builders Club approval.
- **Session lost after restart:** local Express memory sessions are not persistent. Sign in again.

## Official references

- [Swiggy MCP authentication](https://mcp.swiggy.com/builders/docs/start/authenticate/)
- [Swiggy Food tool reference](https://mcp.swiggy.com/builders/docs/reference/food/)
- [get_addresses](https://mcp.swiggy.com/builders/docs/reference/food/get_addresses/)
- [search_restaurants](https://mcp.swiggy.com/builders/docs/reference/food/search_restaurants/)
- [get_restaurant_menu](https://mcp.swiggy.com/builders/docs/reference/food/get_restaurant_menu/)

## Cart-style price estimator (no ordering)

The restaurant menu includes an estimate-only basket. Use **Add** on a dish, adjust quantities with `+` / `−`, remove individual dishes, or clear the estimate. The subtotal is calculated in Indian rupees (INR) from the displayed dish prices. It does not place orders, initiate checkout, or accept payments. Taxes, packaging, delivery fees, and offer adjustments are not included, so treat the subtotal as a food-cost estimate only. The estimate is scoped to the currently open restaurant; leaving/switching restaurants asks before clearing it.
