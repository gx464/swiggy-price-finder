import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

declare module 'express-session' {
  interface SessionData {
    oauth?: {
      state: string;
      verifier: string;
      redirectUri: string;
    };
    tokens?: {
      access_token: string;
      refresh_token?: string;
      expires_at: number;
    };
    addressId?: string;
    addresses?: any[];
    toolsLogged?: boolean;
  }
}

const PORT = Number(process.env.PORT ?? 4000);
const BASE_URL = 'https://mcp.swiggy.com';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_MENU_PAGES = 5; // Reduced from 10 to avoid rate limits
const TOKEN_REFRESH_BUFFER_MS = 60_000; // refresh 1 min before expiry
const DEFAULT_PAGE_SIZE = 10; // Reduced from 20 to avoid rate limits
const REQUEST_DELAY_MS = 500; // Wait 500ms between MCP requests

// Helper to delay between requests
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const app = express();

// Trust Railway's proxy (fixes rate limiting and X-Forwarded-For header)
// IMPORTANT: Must be set before rate limiter middleware
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || (process.env.NODE_ENV === 'production' ? true : 'http://localhost:5173'),
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

app.use(
  session({
    name: 'spf.sid',
    secret: process.env.SESSION_SECRET || 'development-only-change-this-secret-please',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_MAX_AGE_MS,
    },
  })
);

app.use(
  '/api',
  rateLimit({
    windowMs: 60_000,
    limit: 90,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

const b64 = (v: Buffer) => v.toString('base64url');
const random = (n = 32) => b64(crypto.randomBytes(n));

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!req.session.tokens?.access_token) {
    return res.status(401).json({ error: 'Connect your Swiggy account first.' });
  }
  next();
}

async function postJson(path: string, body: any) {
  const r = await fetch(BASE_URL + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(data.error_description || data.error || `Swiggy OAuth returned ${r.status}`);
  }
  return data;
}

async function refresh(req: express.Request) {
  const t = req.session.tokens;
  if (!t?.refresh_token) {
    throw new Error('Swiggy session expired. Please sign in again.');
  }
  const next = await postJson('/auth/token', {
    grant_type: 'refresh_token',
    refresh_token: t.refresh_token,
  });
  req.session.tokens = {
    access_token: next.access_token,
    refresh_token: next.refresh_token || t.refresh_token,
    expires_at: Date.now() + Number(next.expires_in || 432000) * 1000,
  };
}

/**
 * Call a Swiggy MCP tool with automatic token refresh if needed.
 */
async function mcp(req: express.Request, tool: string, args: any) {
  if (!req.session.tokens) {
    throw new Error('Not authenticated');
  }

  if (req.session.tokens.expires_at - Date.now() < TOKEN_REFRESH_BUFFER_MS) {
    await refresh(req);
  }

  // Create a fresh MCP client per request; the token is request-scoped
  const transport = new StreamableHTTPClientTransport(new URL(BASE_URL + '/food'), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${req.session.tokens.access_token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'swiggy-price-finder/1.0.0',
      },
    },
  });

  const client = new Client({
    name: 'swiggy-price-finder',
    version: '1.0.0',
  });

  try {
    await client.connect(transport);

    const listed = await client.listTools();
    
    // Log available tools once per session (only on first call)
    if (!req.session.toolsLogged) {
      console.info('[MCP] Available Swiggy tools:', listed.tools.map(t => t.name).join(', '));
      req.session.toolsLogged = true;
    }
    
    const found = listed.tools.find(x => x.name === tool);
    if (!found) {
      throw new Error(`Your Swiggy account does not currently expose ${tool}.`);
    }

    const result: any = await client.callTool({ name: tool, arguments: args });

    if (result.isError) {
      throw new Error(
        result.content?.map((x: any) => x.text || '').join('\n') || 'Swiggy tool failed'
      );
    }

    let payload = result.structuredContent;
    if (!payload && result.content?.[0]?.text) {
      try {
        payload = JSON.parse(result.content[0].text);
      } catch {}
    }

    if (payload?.success === false) {
      throw new Error(payload.error?.message || 'Swiggy returned an error');
    }

    return payload?.data ?? payload;
  } catch (error: unknown) {
    console.error('[MCP] Error:', error);
    
    // Provide more specific error messages
    if (error instanceof Error) {
      if (error.message.includes('fetch')) {
        throw new Error('Unable to connect to Swiggy MCP server. Check your internet connection.');
      }
      if (error.message.includes('401') || error.message.includes('unauthorized')) {
        throw new Error('Swiggy session expired. Please sign in again.');
      }
      if (error.message.includes('429') || error.message.includes('Too Many Requests')) {
        throw new Error('Rate limit exceeded. Please wait a few seconds and try again.');
      }
    }
    
    throw error;
  } finally {
    await client.close().catch(() => {});
  }
}

/**
 * Recursively flatten nested category structures into a flat list of items.
 * Each item gets a `category` field from its parent category's title.
 */
function flattenCategories(categories: any[], out: any[] = []): any[] {
  for (const cat of categories || []) {
    if (Array.isArray(cat.items)) {
      for (const item of cat.items) {
        out.push({ ...item, category: cat.title });
      }
    }
    if (Array.isArray(cat.subcategories)) {
      flattenCategories(cat.subcategories, out);
    }
  }
  return out;
}

/**
 * GET /api/auth/status
 * Check if the user is authenticated.
 */
app.get('/api/auth/status', (req, res) =>
  res.json({ authenticated: !!req.session.tokens })
);

/**
 * GET /api/auth/login
 * Start OAuth 2.1 authorization-code + PKCE flow with Swiggy.
 * Performs RFC 7591 Dynamic Client Registration and redirects to Swiggy authorization.
 */
app.get('/api/auth/login', async (req, res) => {
  try {
    // Use the actual host from the request (works for Codespaces, Railway, localhost)
    const host = req.get('host') || `localhost:${PORT}`;
    const protocol = req.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
    const redirectUri = `${protocol}://${host}/api/auth/callback`;
    
    console.info(`[server] OAuth redirect URI: ${redirectUri}`);
    
    const verifier = random(48);
    const challenge = b64(crypto.createHash('sha256').update(verifier).digest());
    const state = random(24);

    // RFC 7591 Dynamic Client Registration; redirect URI must be allowlisted by Swiggy.
    const metadata = await postJson('/auth/register', {
      client_name: 'Swiggy Price Finder',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });

    const clientId = metadata.client_id;
    if (!clientId) {
      throw new Error('Swiggy DCR did not return client_id.');
    }

    req.session.oauth = { state, verifier, redirectUri };
    await new Promise<void>((ok, no) => req.session.save(e => (e ? no(e) : ok())));

    const u = new URL(BASE_URL + '/auth/authorize');
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('client_id', clientId);
    u.searchParams.set('redirect_uri', redirectUri);
    u.searchParams.set('code_challenge', challenge);
    u.searchParams.set('code_challenge_method', 'S256');
    u.searchParams.set('state', state);
    u.searchParams.set('scope', 'mcp:tools');

    res.redirect(u.toString());
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    res
      .status(502)
      .send(
        `Unable to start Swiggy sign-in: ${message}. Confirm your redirect URI is allowlisted with Swiggy Builders Club.`
      );
  }
});

/**
 * GET /api/auth/callback
 * OAuth callback handler. Validates state and exchanges code for tokens.
 */
app.get('/api/auth/callback', async (req, res) => {
  try {
    const saved = req.session.oauth;
    const { code, state, error } = req.query;

    if (error) {
      throw new Error(String(error));
    }

    if (!saved || !code || state !== saved.state) {
      throw new Error('Invalid or expired OAuth state. Start sign-in again.');
    }

    const token = await postJson('/auth/token', {
      grant_type: 'authorization_code',
      code,
      code_verifier: saved.verifier,
      redirect_uri: saved.redirectUri,
    });

    req.session.tokens = {
      access_token: token.access_token,
      refresh_token: token.refresh_token,
      expires_at: Date.now() + Number(token.expires_in || 432000) * 1000,
    };

    delete req.session.oauth;
    await new Promise<void>((ok, no) => req.session.save(e => (e ? no(e) : ok())));

    console.info('[server] ✓ Login successful, redirecting to homepage');
    
    // Send HTML with meta redirect as fallback
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta http-equiv="refresh" content="0;url=/" />
          <title>Redirecting...</title>
        </head>
        <body>
          <p>Login successful! Redirecting...</p>
          <script>window.location.href = '/';</script>
        </body>
      </html>
    `);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[server] Login failed:', message);
    res.status(400).send(`Swiggy sign-in failed: ${message}`);
  }
});

/**
 * POST /api/auth/logout
 * Sign out and destroy session.
 */
app.post('/api/auth/logout', async (req, res) => {
  try {
    if (req.session.tokens) {
      await fetch(BASE_URL + '/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${req.session.tokens.access_token}`,
        },
      });
    }
  } catch {}
  req.session.destroy(() => res.json({ ok: true }));
});

/**
 * GET /api/addresses
 * Fetch saved delivery addresses from Swiggy.
 */
app.get('/api/addresses', requireAuth, async (req, res) => {
  try {
    const data = await mcp(req, 'get_addresses', { page: 1, pageSize: 10 });
    req.session.addresses = data.addresses || [];
    res.json({
      addresses: data.addresses || [],
      resolution: data.resolution,
      pagination: data.pagination,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    res.status(502).json({ error: message });
  }
});

/**
 * POST /api/address
 * Set the active delivery address. Only server-side address list is trusted.
 */
app.post('/api/address', requireAuth, (req, res) => {
  const id = String(req.body.addressId || '');
  if (!req.session.addresses?.some(a => a.id === id)) {
    return res.status(400).json({ error: 'Choose an address returned by Swiggy.' });
  }
  req.session.addressId = id;
  res.json({ ok: true });
});

/**
 * GET /api/restaurants?q=<query>
 * Search restaurants near the selected address.
 */
app.get('/api/restaurants', requireAuth, async (req, res) => {
  try {
    if (!req.session.addressId) {
      return res.status(400).json({ error: 'Select a delivery address first.' });
    }

    const query = String(req.query.q || 'restaurants').slice(0, 100);
    const data = await mcp(req, 'search_restaurants', {
      query,
      addressId: req.session.addressId,
      offset: 0,
    });

    res.json(data);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    res.status(502).json({ error: message });
  }
});

/**
 * GET /api/restaurants/:id/coupons
 * Fetch available coupons and offers for a restaurant.
 */
app.get('/api/restaurants/:id/coupons', requireAuth, async (req, res) => {
  try {
    if (!req.session.addressId) {
      return res.status(400).json({ error: 'Select a delivery address first.' });
    }

    const coupons = await mcp(req, 'fetch_food_coupons', {
      restaurantId: req.params.id,
      addressId: req.session.addressId,
    });

    console.log('\n=== Swiggy Coupons API Response ===');
    console.log(JSON.stringify(coupons, null, 2));
    console.log('=====================================\n');

    res.json(coupons);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    res.status(502).json({ error: message });
  }
});

/**
 * GET /api/restaurants/:id/menu
 * Fetch paginated menu categories and flatten into a single item list.
 * Also fetches coupons to enrich items with offer pricing.
 */
app.get('/api/restaurants/:id/menu', requireAuth, async (req, res) => {
  try {
    if (!req.session.addressId) {
      return res.status(400).json({ error: 'Select a delivery address first.' });
    }

    // Fetch first page and coupons in parallel for speed
    const [firstPageData, coupons] = await Promise.all([
      mcp(req, 'get_restaurant_menu', {
        restaurantId: req.params.id,
        addressId: req.session.addressId,
        page: 1,
        pageSize: DEFAULT_PAGE_SIZE,
      }),
      mcp(req, 'fetch_food_coupons', {
        restaurantId: req.params.id,
        addressId: req.session.addressId,
      }).catch((e) => {
        console.warn('Could not fetch coupons:', e);
        return null;
      }),
    ]);

    // Add delay to avoid rate limiting
    await delay(REQUEST_DELAY_MS);

    console.log('\n=== Swiggy Coupons API Response ===');
    console.log(JSON.stringify(coupons, null, 2));
    console.log('=====================================\n');

    // Debug logging for first menu item
    if (firstPageData.categories?.[0]?.items?.[0]) {
      console.log('\n=== Swiggy Menu API Response (First Item) ===');
      console.log('Sample menu item (first category, first item):');
      console.log(JSON.stringify(firstPageData.categories[0].items[0], null, 2));
      console.log('==========================================\n');
    }

    let restaurant = firstPageData.restaurant;
    let categories: any[] = [...(firstPageData.categories || [])];
    let hasMore = !!firstPageData.hasMore;
    let page = 2;

    // Fetch remaining pages (if any) - but stop at MAX_MENU_PAGES
    // Add delay between each page to avoid rate limiting
    while (hasMore && page <= MAX_MENU_PAGES) {
      await delay(REQUEST_DELAY_MS); // Wait before each request
      
      const data = await mcp(req, 'get_restaurant_menu', {
        restaurantId: req.params.id,
        addressId: req.session.addressId,
        page,
        pageSize: DEFAULT_PAGE_SIZE,
      });

      restaurant = data.restaurant || restaurant;
      categories.push(...(data.categories || []));
      hasMore = !!data.hasMore;
      page++;
    }

    const items = flattenCategories(categories);

    res.json({
      restaurant,
      categories,
      items,
      coupons,
      categoryPagesLoaded: page - 1,
      hasMoreCategories: hasMore,
      notice:
        'Menu now includes available coupons. Check console logs to see coupon structure and pricing details.',
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    res.status(502).json({ error: message });
  }
});

app.use(
  (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) =>
    res.status(500).json({ error: err.message || 'Unexpected server error' })
);

// Serve static files from client/dist
const clientPath = path.join(__dirname, '../../client/dist');

// Check if client build exists
import { existsSync } from 'node:fs';
if (!existsSync(clientPath)) {
  console.error(`[server] ERROR: Client build not found at ${clientPath}`);
  console.error(`[server] Current directory: ${__dirname}`);
  console.error(`[server] Make sure "npm run build" built the client!`);
} else {
  console.info(`[server] ✓ Client build found at ${clientPath}`);
}

// Enable aggressive caching for static assets
app.use(express.static(clientPath, {
  maxAge: '1y', // Cache for 1 year
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    // Don't cache HTML files (they change)
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    } else {
      // Cache CSS, JS, images aggressively
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  }
}));

// Serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(clientPath, 'index.html'));
  }
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.info(`[server] API listening on http://0.0.0.0:${PORT}`);
  console.info(`[server] Serving static files from: ${clientPath}`);
});
