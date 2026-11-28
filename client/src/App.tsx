import { useEffect, useMemo, useState } from 'react';

import axios from 'axios';

import {
  ArrowDownUp,
  ArrowLeft,
  ChevronRight,
  LogIn,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

type AnyObj = Record<string, any>;
type CartEntry = { item: AnyObj; quantity: number };

const MAX_MENU_PAGES = 50;

/**
 * Format a numeric amount as Indian Rupees (INR).
 */
const inr = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);

/**
 * Generate a stable key for a menu item. Used for cart operations.
 */
const itemKey = (item: AnyObj) =>
  String(item.id || item.itemId || `${item.name || 'dish'}-${price(item)}`);

/**
 * Extract the first array found in `data` by checking each key in `keys`.
 * Returns an empty array if none found.
 */
function pickArray(data: any, ...keys: string[]): any[] {
  for (const key of keys) {
    if (Array.isArray(data?.[key])) {
      return data[key];
    }
  }
  return [];
}

/**
 * Extract the item's selling price, prioritizing offer/discounted price fields.
 * Checks offer fields first, then falls back to base price fields.
 * Returns null if no valid price is found.
 * Treats 0 as invalid (not applicable) to avoid showing items as free.
 * 
 * Note: As of API testing, Swiggy MCP only returns "price" field (catalog price).
 * Other fields are checked defensively for future API updates.
 */
function price(item: AnyObj) {
  // Check offer/discount fields first (priority order) - defensive checks for future API updates
  const p = Number(
    item.offerPrice ??
    item.effectivePrice ??
    item.userPrice ??
    item.discountedPrice ??
    item.appliedPrice ??
    item.pricing?.offerPrice ??
    item.pricing?.effectivePrice ??
    item.finalPrice ??
    item.sellingPrice ??
    item.price
  );
  return Number.isFinite(p) && p > 0 ? p : null;
}

/**
 * Extract the item's original price (before discounts) from various possible fields.
 * Returns null if no valid original price is found.
 * Treats 0 as invalid (not applicable).
 * 
 * Note: As of API testing, Swiggy MCP doesn't return original/MRP fields.
 * These checks are defensive for future API updates.
 */
function originalPrice(item: AnyObj): number | null {
  const p = Number(
    item.originalPrice ??
    item.mrp ??
    item.listPrice ??
    item.basePrice ??
    item.catalogPrice ??
    item.pricing?.mrp ??
    item.pricing?.originalPrice
  );
  return Number.isFinite(p) && p > 0 ? p : null;
}

/**
 * Determine the discount status of an item:
 * - 'yes': original price > selling price (actual price reduction)
 * - 'no': discount explicitly not applied or original price <= selling price
 * - 'unknown': insufficient metadata to determine discount status
 * Prioritizes price comparison over metadata flags to avoid false positives.
 */
function discountState(item: AnyObj): 'yes' | 'no' | 'unknown' {
  const original = originalPrice(item);
  const selling = price(item);

  // Primary check: compare prices (most reliable indicator)
  if (original !== null && selling !== null) {
    if (original > selling) {
      return 'yes';
    } else if (original <= selling) {
      return 'no';
    }
  }

  // Check explicit discount flags in various metadata fields
  if (
    item.isDiscounted === true ||
    item.discountApplied === true ||
    item.discount?.isApplied === true ||
    item.discountMetadata?.discounted === true
  ) {
    return 'yes';
  }

  if (
    item.isDiscounted === false ||
    item.discountApplied === false ||
    item.discount?.isApplied === false ||
    item.discountMetadata?.discounted === false
  ) {
    return 'no';
  }

  // Check for offers or applied offers arrays only if no price comparison available
  // Don't rely on this alone as offers may exist without actual price reduction
  if (
    (Array.isArray(item.offers) && item.offers.length > 0) ||
    (Array.isArray(item.appliedOffers) && item.appliedOffers.length > 0)
  ) {
    // Only treat as discount if we can't determine from price comparison
    if (original === null || selling === null) {
      return 'yes';
    }
    // If offers exist but prices are equal, offer is available but not applied
    if (original === selling) {
      return 'no';
    }
  }

  return 'unknown';
}

/**
 * Calculate discount information for an item.
 * Returns the discount amount and percentage if a valid discount exists.
 * Returns null if no discount is applicable.
 */
function discountInfo(item: AnyObj): { amount: number; percentage: number } | null {
  const selling = price(item);
  const original = originalPrice(item);

  if (selling !== null && original !== null && original > selling) {
    const amount = original - selling;
    const percentage = Math.round((amount / original) * 100);
    return { amount, percentage };
  }

  return null;
}

/**
 * Main application component for Swiggy Price Finder.
 * Handles authentication, address selection, restaurant search, menu browsing, and price estimation.
 */
export default function App() {
  const [auth, setAuth] = useState(false);
  const [addresses, setAddresses] = useState<AnyObj[]>([]);
  const [addressId, setAddressId] = useState('');
  const [restaurants, setRestaurants] = useState<AnyObj[]>([]);
  const [query, setQuery] = useState('restaurants');
  const [restaurant, setRestaurant] = useState<AnyObj | null>(null);
  const [items, setItems] = useState<AnyObj[]>([]);
  const [notice, setNotice] = useState('');
  const [sort, setSort] = useState('asc');
  const [filterMode, setFilterMode] = useState<'all' | 'discounted' | 'nondiscounted'>('all');
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  async function loadAddresses() {
    const r = await api.get('/addresses');
    const a = r.data.addresses || [];
    setAddresses(a);
    const suggested = r.data.resolution?.defaultAddressId;
    if (a.length === 1) {
      setAddressId(a[0].id);
    } else {
      setAddressId('');
    }
  }

  async function searchRestaurants(q = query) {
    setBusy(true);
    setError('');
    setShowSuggestions(false);
    try {
      const r = await api.get('/restaurants', { params: { q } });
      const results = pickArray(r.data, 'restaurants', 'results', 'cards');
      setRestaurants(results);
      
      // Extract restaurant names for suggestions
      const names = results
        .map((r: AnyObj) => r.name || r.restaurantName)
        .filter((n: string) => n)
        .slice(0, 10);
      setSuggestions(names);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      setError((e as any).response?.data?.error || message);
    } finally {
      setBusy(false);
    }
  }
  
  function handleSearchInput(value: string) {
    setQuery(value);
    if (value.length > 1 && suggestions.length > 0) {
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  }
  
  function selectSuggestion(suggestion: string) {
    setQuery(suggestion);
    setShowSuggestions(false);
    searchRestaurants(suggestion);
  }

  async function openRestaurant(r: AnyObj) {
    if (
      restaurant &&
      Object.keys(cart).length > 0 &&
      !window.confirm('Switching restaurants will clear your current estimate. Continue?')
    ) {
      return;
    }
    setCart({});
    setBusy(true);
    setError('');
    try {
      const data = await api.get(`/restaurants/${encodeURIComponent(r.id || r.restaurantId)}/menu`);
      setRestaurant(data.data.restaurant || r);
      setItems(data.data.items || []);
      setNotice(data.data.notice || '');
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      setError((e as any).response?.data?.error || message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    api
      .get('/auth/status')
      .then(async r => {
        setAuth(r.data.authenticated);
        if (r.data.authenticated) {
          await loadAddresses();
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (auth && addressId) {
      api
        .post('/address', { addressId })
        .then(() => searchRestaurants())
        .catch(e => {
          const message = e instanceof Error ? e.message : String(e);
          setError(e.response?.data?.error || message);
        });
    }
  }, [auth, addressId]);

  const visible = useMemo(
    () =>
      items
        .filter(x => {
          const p = price(x);
          if (p === null) return false;
          if (filterMode === 'discounted') return discountState(x) === 'yes';
          if (filterMode === 'nondiscounted') return discountState(x) === 'no';
          return true; // 'all'
        })
        .sort((a, b) =>
          sort === 'asc' ? price(a)! - price(b)! : price(b)! - price(a)!
        ),
    [items, sort, filterMode]
  );

  const cartEntries = Object.entries(cart);
  const cartCount = cartEntries.reduce((sum, [, entry]) => sum + entry.quantity, 0);
  const cartTotal = cartEntries.reduce(
    (sum, [, entry]) => sum + (price(entry.item) || 0) * entry.quantity,
    0
  );

  function addToCart(item: AnyObj) {
    const key = itemKey(item);
    setCart(current => ({
      ...current,
      [key]: { item, quantity: (current[key]?.quantity || 0) + 1 },
    }));
  }

  function changeQuantity(key: string, delta: number) {
    setCart(current => {
      const entry = current[key];
      if (!entry) return current;

      const quantity = entry.quantity + delta;
      if (quantity <= 0) {
        const next = { ...current };
        delete next[key];
        return next;
      }

      return { ...current, [key]: { ...entry, quantity } };
    });
  }

  function clearCart() {
    setCart({});
  }

  async function login() {
    window.location.href = '/api/auth/login';
  }

  async function logout() {
    await api.post('/auth/logout');
    setAuth(false);
    setAddresses([]);
    setRestaurants([]);
    setItems([]);
    setRestaurant(null);
    setCart({});
    setAddressId('');
  }

  const restaurantName = (r: AnyObj) => r.name || r.restaurantName || 'Restaurant';
  
  // Optimize Swiggy images for mobile - add size parameters
  const image = (x: AnyObj) => {
    const url = x.imageUrl || x.image || '';
    if (!url) return '';
    
    // If it's a Swiggy CDN image, add resize parameters for faster loading
    if (url.includes('swiggy.com') || url.includes('cloudinary.com')) {
      // Add width parameter for mobile optimization (reduces file size)
      const separator = url.includes('?') ? '&' : '?';
      return `${url}${separator}w_300&q_auto&f_auto`;
    }
    return url;
  };

  return (
    <main className="shell">
      <header className="top">
        <div className="brand">
          <div className="brand-icon">
            <Utensils size={21} />
          </div>
          <div>
            <b>Swiggy Price Finder</b>
            <small>Find the best price across a full menu</small>
          </div>
        </div>
        {auth && (
          <button className="ghost" onClick={logout}>
            Sign out
          </button>
        )}
      </header>

      {!auth ? (
        <section className="welcome">
          <div className="hero-icon">
            <ArrowDownUp size={34} />
          </div>
          <p className="eyebrow">A smarter way to browse</p>
          <h1>Every dish. One price-sorted list.</h1>
          <p className="sub">
            Connect your Swiggy account to explore restaurants at your saved delivery address and
            compare menu prices.
          </p>
          <button className="primary" onClick={login}>
            <LogIn size={18} /> Continue with Swiggy
          </button>
          <p className="fine">
            Secure sign-in through Swiggy OAuth. Your password and OTP are entered only on Swiggy.
          </p>
        </section>
      ) : (
        <>
          <div className="location">
            <MapPin size={18} />
            <div className="location-select-wrapper">
              <small>DELIVERING TO</small>
              <select value={addressId} onChange={e => setAddressId(e.target.value)}>
                <option value="">Select saved address</option>
                {addresses.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.addressTag || a.addressCategory || 'Saved'} · {a.addressLine}
                  </option>
                ))}
              </select>
              <ChevronRight size={16} className="dropdown-arrow" />
            </div>
            <button className="iconbtn" onClick={loadAddresses} title="Refresh addresses">
              <RefreshCw size={16} />
            </button>
          </div>

          {restaurant ? (
            <>
              <button
                className="back"
                onClick={() => {
                  if (
                    cartCount > 0 &&
                    !window.confirm('Leave this restaurant and clear your estimate?')
                  ) {
                    return;
                  }
                  setCart({});
                  setRestaurant(null);
                  setItems([]);
                  setNotice('');
                }}
              >
                <ArrowLeft size={17} /> All restaurants
              </button>

              <section className="restaurant-head">
                {image(restaurant) && (
                  <img 
                    src={image(restaurant)} 
                    alt="" 
                    loading="eager"
                    decoding="async"
                  />
                )}
                <div>
                  <h1>{restaurantName(restaurant)}</h1>
                  <p>{restaurant.cuisines?.join(' · ') || restaurant.cuisine || ''}</p>
                  <p className="muted">
                    {restaurant.avgRatingString || restaurant.avgRating || restaurant.rating || '—'}{' '}
                    rating {restaurant.slaString ? `· ${restaurant.slaString}` : ''}
                  </p>
                </div>
              </section>

              <div className="controls">
                <div className="sort-label">
                  <SlidersHorizontal size={17} /> Sort menu
                </div>
                <div className="segmented">
                  <button className={sort === 'asc' ? 'active' : ''} onClick={() => setSort('asc')}>
                    Low to High
                  </button>
                  <button
                    className={sort === 'desc' ? 'active' : ''}
                    onClick={() => setSort('desc')}
                  >
                    High to Low
                  </button>
                </div>
              </div>

              <div className="controls">
                <div className="sort-label">
                  <SlidersHorizontal size={17} /> Filter items
                </div>
                <div className="segmented">
                  <button className={filterMode === 'all' ? 'active' : ''} onClick={() => setFilterMode('all')}>
                    All Items
                  </button>
                  <button
                    className={filterMode === 'discounted' ? 'active' : ''}
                    onClick={() => setFilterMode('discounted')}
                  >
                    With Offers
                  </button>
                  <button
                    className={filterMode === 'nondiscounted' ? 'active' : ''}
                    onClick={() => setFilterMode('nondiscounted')}
                  >
                    Full Price
                  </button>
                </div>
              </div>

              <div className="result-line">
                {visible.length} priced items{filterMode === 'discounted' ? ' with offers' : filterMode === 'nondiscounted' ? ' at full price' : ''}
              </div>

              {notice && <div className="notice">{notice}</div>}

              <section className="estimate-panel">
                <div className="estimate-heading">
                  <div>
                    <span className="estimate-icon">
                      <ShoppingBag size={17} />
                    </span>
                    <div>
                      <b>Price estimate</b>
                      <small>Build a basket to calculate your food total</small>
                    </div>
                  </div>
                  <span className="estimate-count">
                    {cartCount} {cartCount === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {cartEntries.length === 0 ? (
                  <p className="estimate-empty">
                    Tap <b>Add</b> on any dish to include it in your estimate.
                  </p>
                ) : (
                  <>
                    <div className="estimate-items">
                      {cartEntries.map(([key, entry]) => (
                        <div className="estimate-item" key={key}>
                          <div className="estimate-item-name">
                            <b>{entry.item.name || 'Menu item'}</b>
                            <small>{inr(price(entry.item)!)} each</small>
                          </div>
                          <div className="quantity-control compact">
                            <button
                              aria-label="Decrease quantity"
                              onClick={() => changeQuantity(key, -1)}
                            >
                              <Minus size={13} />
                            </button>
                            <b>{entry.quantity}</b>
                            <button
                              aria-label="Increase quantity"
                              onClick={() => changeQuantity(key, 1)}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                          <strong className="line-total">
                            {inr(price(entry.item)! * entry.quantity)}
                          </strong>
                          <button
                            className="remove-item"
                            aria-label="Remove item"
                            onClick={() => changeQuantity(key, -entry.quantity)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="estimate-total">
                      <div>
                        <span>Estimated subtotal</span>
                        <small>Food items only · INR</small>
                      </div>
                      <strong>{inr(cartTotal)}</strong>
                    </div>
                    {(() => {
                      // Calculate total savings if items have discounts
                      const totalSavings = cartEntries.reduce((sum, [, entry]) => {
                        const discount = discountInfo(entry.item);
                        return sum + (discount ? discount.amount * entry.quantity : 0);
                      }, 0);
                      
                      return totalSavings > 0 ? (
                        <div className="cart-savings">
                          You're saving {inr(totalSavings)} with offers in this basket
                        </div>
                      ) : null;
                    })()}
                    <button className="clear-estimate" onClick={clearCart}>
                      Clear estimate
                    </button>
                  </>
                )}
              </section>

              {visible.length === 0 ? (
                <div className="empty">
                  <Utensils size={28} />
                  <b>
                    {filterMode === 'discounted'
                      ? 'No items with detected offers'
                      : filterMode === 'nondiscounted'
                        ? 'No full-price items found'
                        : 'No matching priced items'}
                  </b>
                  <span>
                    Try changing the filter or choose another restaurant.
                  </span>
                </div>
              ) : (
                <div className="menu-grid">
                  {visible.map((item, idx) => (
                    <article className="dish" key={`${item.id || item.name}-${idx}`}>
                      {image(item) ? (
                        <img
                          className="dish-img"
                          src={image(item)}
                          alt={item.name || 'Food item'}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="dish-placeholder">
                          <Utensils size={24} />
                        </div>
                      )}
                      <div className="dish-body">
                        <div className="dish-top">
                          <span
                            className={`food-dot ${
                              item.isVeg === true
                                ? 'veg'
                                : item.isVeg === false
                                  ? 'nonveg'
                                  : 'unknown'
                            }`}
                          />
                          <span className="category">{item.category || 'Menu item'}</span>
                        </div>
                        <b className="dish-name">{item.name}</b>
                        <div className="price-row">
                          {(() => {
                            const selling = price(item);
                            const original = originalPrice(item);
                            const discount = discountInfo(item);
                            const state = discountState(item);
                            
                            return (
                              <>
                                <strong className={discount || state === 'yes' ? 'offer-price' : ''}>{inr(selling!)}</strong>
                                {original && original > selling! && (
                                  <del className='original-price'>{inr(original)}</del>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        {(() => {
                          const discount = discountInfo(item);
                          const state = discountState(item);
                          if (discount) {
                            return (
                              <span className='discount-badge'>{discount.percentage}% OFF · Save {inr(discount.amount)}</span>
                            );
                          } else if (state === 'yes') {
                            // Show generic offer badge when discount detected but no original price available
                            return (
                              <span className='discount-badge generic-offer'>OFFER</span>
                            );
                          }
                          return null;
                        })()}
                        {item.inStock === 0 && <span className="out">Currently unavailable</span>}
                        {discountState(item) === 'unknown' && (
                          <span className="unknown-tag">Discount status unknown</span>
                        )}
                        <div className="dish-actions">
                          {cart[itemKey(item)] ? (
                            <div className="quantity-control">
                              <button
                                aria-label="Decrease quantity"
                                onClick={() => changeQuantity(itemKey(item), -1)}
                              >
                                <Minus size={14} />
                              </button>
                              <b>{cart[itemKey(item)].quantity}</b>
                              <button
                                aria-label="Increase quantity"
                                onClick={() => changeQuantity(itemKey(item), 1)}
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          ) : (
                            <button
                              className="add-button"
                              onClick={() => addToCart(item)}
                              disabled={item.inStock === 0}
                            >
                              <Plus size={14} /> Add
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <section className="searchbar">
                <Search size={19} />
                <div className="search-input-wrapper">
                  <input
                    value={query}
                    onChange={e => handleSearchInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && searchRestaurants()}
                    onFocus={() => query.length > 1 && suggestions.length > 0 && setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    placeholder="Search restaurants or cuisine"
                  />
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="suggestions">
                      {suggestions
                        .filter(s => s.toLowerCase().includes(query.toLowerCase()))
                        .slice(0, 5)
                        .map((suggestion, idx) => (
                          <button
                            key={idx}
                            className="suggestion-item"
                            onClick={() => selectSuggestion(suggestion)}
                          >
                            <Utensils size={14} />
                            {suggestion}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
                <button onClick={() => searchRestaurants()} disabled={busy}>
                  Search
                </button>
              </section>

              <div className="section-title">
                <h2>Restaurants near your delivery address</h2>
                <span>{restaurants.length} results</span>
              </div>

              {busy ? (
                <div className="loading">
                  <div className="spinner"></div>
                  Loading menu...
                </div>
              ) : restaurants.length === 0 ? (
                <div className="empty">
                  <Utensils size={28} />
                  <b>No restaurants to show</b>
                  <span>Search for a cuisine or restaurant name.</span>
                </div>
              ) : (
                <div className="restaurant-grid">
                  {restaurants.map((r, idx) => (
                    <button
                      className="restaurant-card"
                      key={r.id || r.restaurantId || idx}
                      onClick={() => openRestaurant(r)}
                    >
                      {image(r) ? (
                        <img 
                          src={image(r)} 
                          alt="" 
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="restaurant-placeholder">
                          <Utensils />
                        </div>
                      )}
                      <div className="restaurant-card-body">
                        <b>{restaurantName(r)}</b>
                        <span>{r.cuisines?.join(' · ') || r.cuisine || 'Restaurant'}</span>
                        <small>
                          ★ {r.avgRatingString || r.avgRating || r.rating || '—'}{' '}
                          {r.slaString ? ` · ${r.slaString}` : ''}
                        </small>
                      </div>
                      <ChevronRight size={18} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {error && (
        <div className="error">
          <span>{error}</span>
          <button onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}

      <footer>
        All amounts are shown in INR. Estimate uses listed dish prices only; taxes, packaging,
        delivery fees and offers are not included. This tool does not place orders or payments.
      </footer>
    </main>
  );
}
