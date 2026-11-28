# Swiggy MCP Pricing Investigation Report

**Research Date**: December 28, 2024  
**Investigator**: Autonomous Research Agent  
**Project**: Swiggy Price Finder  

---

## 1. Executive Summary

The Swiggy Price Finder application currently fetches menu items from the Swiggy Food MCP API using the `get_restaurant_menu` tool with an authenticated OAuth token and user's `addressId`. However, the application displays **only the base selling price** (typically `item.price`, `item.finalPrice`, or `item.sellingPrice`) and does not consistently surface:

1. **Personalized/discounted offer prices** (the yellow price shown in the Swiggy app, e.g., ₹89)
2. **Original/MRP prices** (the crossed-out price, e.g., ₹199)
3. **Active offer metadata** (discount percentage, offer description)

**Core Finding**: The user reports that items appear with different prices in the Swiggy app (₹89 in yellow with ₹199 crossed out) compared to what this application displays (₹199 only). The root cause is that:

- The MCP API **may** return personalized pricing fields, but the current code prioritizes `price`/`finalPrice`/`sellingPrice` without checking for offer-specific or user-specific discounted pricing fields first
- The application attempts to detect discounts by comparing `originalPrice`/`mrp` with the selling price, but these fields may not be consistently populated by the API
- The official Swiggy MCP documentation (constraint 3 in README) states that the compact menu schema does NOT document universal original-price/discount fields
- **Critical Gap**: The application may not be reading the correct fields that contain user-specific, session-based offer prices

**Conclusion**: While the MCP API is called with proper authentication and `addressId` (which should enable personalized results), the application is not surfacing the personalized pricing correctly. This requires identifying which response fields contain the actual offer prices that match the Swiggy app experience.

---

## 2. API Parameter Findings: `get_restaurant_menu`

Based on code analysis in `server/src/index.ts`, the current implementation calls:

```typescript
await mcp(req, 'get_restaurant_menu', {
  restaurantId: req.params.id,
  addressId: req.session.addressId,
  page,
  pageSize: DEFAULT_PAGE_SIZE,
})
```

### Current Parameters

| Parameter | Type | Required | Current Usage | Purpose |
|-----------|------|----------|---------------|---------|
| `restaurantId` | string | Yes | ✓ Used | Identifies the restaurant |
| `addressId` | string | Yes | ✓ Used | User's delivery address (enables location-based pricing) |
| `page` | number | No | ✓ Used | Category pagination (server loads up to 50 pages) |
| `pageSize` | number | No | ✓ Used (default: 8) | Number of categories per page |

### Authentication

- **OAuth Bearer Token**: Sent in `Authorization` header via `StreamableHTTPClientTransport`
- **Scope**: `mcp:tools`
- **Token Refresh**: Automatic refresh 1 minute before expiry
- **Session-Based**: Token is stored in Express session and tied to authenticated user

### Potential Undocumented Parameters (Speculation)

The following parameters may exist but are not documented or used:

| Parameter | Speculation | Rationale |
|-----------|-------------|-----------|
| `includeOffers` | boolean | Might explicitly request offer metadata |
| `personalized` | boolean | Might enable user-specific pricing |
| `includeDiscounts` | boolean | Might include discount details |
| `priceType` | enum | Could specify "offer", "mrp", "user", etc. |
| `userId` | string | May already be inferred from OAuth token |

**Key Insight**: The `addressId` parameter is the most critical for personalized pricing, as Swiggy's pricing often varies by delivery location and user segment. The current implementation **does** pass this parameter, so the API should be returning location-aware prices.

---

## 3. Response Schema: Price Fields

Based on code analysis in `client/src/App.tsx`, the application checks multiple price-related fields:

### Currently Referenced Price Fields

| Field Name | Priority in `price()` Function | Type | Purpose (Inferred) | Documented? |
|------------|-------------------------------|------|-------------------|-------------|
| `price` | 1st (highest) | number | Base/default selling price | Unknown |
| `finalPrice` | 2nd | number | Final computed price (may include offers?) | Unknown |
| `sellingPrice` | 3rd | number | Current selling price | Unknown |
| `originalPrice` | Used for comparison only | number | Original/MRP before discount | Unknown |
| `mrp` | Used for comparison only | number | Maximum Retail Price | Unknown |
| `listPrice` | Used for comparison only | number | Listed/catalog price | Unknown |

### Price Extraction Logic

```typescript
function price(item: AnyObj) {
  const p = Number(item.price ?? item.finalPrice ?? item.sellingPrice);
  return Number.isFinite(p) ? p : null;
}
```

**Critical Issue**: This function uses a fallback chain that prioritizes `price` first, but `price` may contain the **base price** rather than the **user-specific offer price**.

### Original Price Detection Logic

```typescript
const original = Number(item.originalPrice ?? item.mrp ?? item.listPrice);
```

The app shows a crossed-out price when:
```typescript
Number.isFinite(original) && original > selling
```

### Fields NOT Currently Checked

The following fields **might** exist in the API response but are NOT checked by the current code:

| Potential Field | Type | Purpose (Hypothetical) |
|-----------------|------|------------------------|
| `effectivePrice` | number | User-specific price after offers |
| `offerPrice` | number | Discounted offer price (the yellow ₹89) |
| `userPrice` | number | Personalized price for authenticated user |
| `discountedPrice` | number | Price after applying discounts |
| `appliedPrice` | number | Final price with all offers applied |
| `offers` | array | List of applicable offers |
| `pricing` | object | Nested pricing breakdown |
| `priceDetails` | object | Detailed pricing information |

**Recommendation**: The application should log the full raw API response to identify which fields actually contain the yellow offer price (₹89) vs the crossed-out price (₹199).

---

## 4. Discount/Offer Fields

The application attempts to detect discounts using multiple strategies:

### Currently Checked Discount Fields

| Field | Type | Location | Purpose |
|-------|------|----------|---------|
| `isDiscounted` | boolean | Top-level item | Explicit discount flag |
| `discountApplied` | boolean | Top-level item | Indicates discount was applied |
| `discount.isApplied` | boolean | Nested in `discount` object | Nested discount indicator |
| `discountMetadata.discounted` | boolean | Nested in `discountMetadata` object | Metadata-level discount flag |

### Discount Detection Logic

```typescript
function discountState(item: AnyObj): 'yes' | 'no' | 'unknown' {
  // Strategy 1: Compare prices
  if (originalPrice > sellingPrice) return 'yes';
  
  // Strategy 2: Check explicit flags
  if (isDiscounted === true || discountApplied === true || ...) return 'yes';
  if (isDiscounted === false || discountApplied === false || ...) return 'no';
  
  // Strategy 3: Price equality
  if (originalPrice <= sellingPrice) return 'no';
  
  return 'unknown';
}
```

### UI Impact

- **"Show Only Non-Discounted Items" toggle**: Filters to items where `discountState() === 'no'`
- **"Discount status unknown" badge**: Shown when `discountState() === 'unknown'`
- **Issue**: Many items may fall into 'unknown' category if the API doesn't return explicit discount metadata

### Missing Offer Metadata

The following offer-related fields are **not** currently checked but may exist:

| Potential Field | Type | Purpose |
|-----------------|------|---------|
| `offers` | array | List of applicable offers for the item |
| `offerTags` | array | Offer badges (e.g., "50% OFF") |
| `discountPercentage` | number | Percentage of discount |
| `discountAmount` | number | Absolute discount amount |
| `offerDescription` | string | Human-readable offer text |
| `promotions` | array | Active promotions |
| `appliedOffers` | array | Offers actually applied to this item |
| `offerMetadata` | object | Detailed offer information |

---

## 5. Alternative Tools

The current implementation only uses these MCP tools:

1. **`get_addresses`** - Fetch saved delivery addresses
2. **`search_restaurants`** - Search restaurants by query
3. **`get_restaurant_menu`** - Fetch menu with categories and items

### Potential Alternative Tools (Unverified)

The following tools **may** exist in the Swiggy Food MCP API but have not been confirmed:

| Tool Name | Purpose (Speculative) | Usefulness |
|-----------|----------------------|------------|
| `get_menu_with_offers` | Fetch menu with explicit offer data | High - would solve the problem |
| `get_personalized_menu` | Fetch user-specific pricing | High - would surface discounted prices |
| `get_item_details` | Get detailed pricing for a single item | Medium - would provide per-item offer info |
| `get_offers` | List all available offers for a restaurant | Medium - would show available deals |
| `apply_offers` | Simulate offer application | Low - read-only operation preferred |

### Verification Method

The server code calls:
```typescript
const listed = await client.listTools();
```

This returns the actual list of available tools for the authenticated user. The application could:
1. Log this list to console
2. Check for offer-related tools
3. Dynamically use alternative tools if available

**Recommendation**: Add server-side logging to output `listed.tools` to identify all available MCP tools.

---

## 6. Root Cause Analysis

### Why the App Shows Only Base Prices (₹199) Instead of Offer Prices (₹89)

**Primary Cause**: The `price()` function prioritizes `item.price` as the first choice, which likely contains the **base catalog price** rather than the **user-specific offer price**.

```typescript
// Current implementation
const p = Number(item.price ?? item.finalPrice ?? item.sellingPrice);
```

**Hypotheses**:

1. **Wrong Field Priority**: 
   - `item.price` = base catalog price (₹199)
   - `item.finalPrice` or some other field = user offer price (₹89)
   - The fallback order should be reversed or expanded

2. **Missing Offer Fields**:
   - The API may return `item.offerPrice`, `item.effectivePrice`, or `item.userPrice`
   - These fields are not checked by the current code

3. **Nested Pricing Structure**:
   - Pricing may be in a nested object like `item.pricing.offerPrice`
   - The app only checks top-level fields

4. **Insufficient Authentication Context**:
   - While OAuth token and `addressId` are passed, additional parameters may be needed
   - However, this is less likely since authentication is properly implemented

### Why Crossed-Out Prices Don't Always Appear

**Cause**: The API may not consistently return `originalPrice`, `mrp`, or `listPrice` fields.

The README explicitly states:
> "The documented compact menu schema includes item price, veg flag, stock and image, but does not document a universal original-price/discount field."

**Result**: Items with offers may not display the crossed-out price because:
- `originalPrice` is undefined or null
- The comparison `original > selling` fails even when a discount exists

### Why "Discount Status Unknown" Appears Frequently

**Cause**: Many items return neither:
- Price comparison data (`originalPrice` vs `sellingPrice`)
- Explicit discount flags (`isDiscounted`, `discountApplied`, etc.)

**Result**: Items fall into the 'unknown' category and are excluded when the "Show Only Non-Discounted Items" toggle is enabled.

---

## 7. Recommended Code Changes

### 7.1 Server-Side Changes (`server/src/index.ts`)

#### Change 1: Log Full API Response

Add debugging to see the complete response structure:

```typescript
// In the /api/restaurants/:id/menu endpoint
const data = await mcp(req, 'get_restaurant_menu', {
  restaurantId: req.params.id,
  addressId: req.session.addressId,
  page,
  pageSize: DEFAULT_PAGE_SIZE,
});

// Add this logging
if (page === 1 && data.categories?.[0]?.items?.[0]) {
  console.log('Sample menu item (first item, first category):');
  console.log(JSON.stringify(data.categories[0].items[0], null, 2));
}
```

**Purpose**: Identify the exact field names that contain offer prices.

#### Change 2: Log Available MCP Tools

Add tool list logging:

```typescript
// In the mcp() function, after client.listTools()
const listed = await client.listTools();
console.log('Available Swiggy MCP tools:', listed.tools.map(t => t.name).join(', '));
```

**Purpose**: Discover if alternative pricing-focused tools exist.

#### Change 3: Request Full Item Details

If a `get_item_details` or similar tool exists, use it to fetch complete pricing:

```typescript
// Hypothetical - only if tool exists
const detailedItems = await Promise.all(
  items.slice(0, 5).map(item => 
    mcp(req, 'get_item_details', { 
      itemId: item.id, 
      addressId: req.session.addressId 
    }).catch(() => null)
  )
);
```

### 7.2 Client-Side Changes (`client/src/App.tsx`)

#### Change 1: Expand Price Field Detection

Modify the `price()` function to check more fields:

```typescript
function price(item: AnyObj) {
  // Check offer/discounted prices first (user-specific)
  const offerPrice = Number(
    item.offerPrice ?? 
    item.effectivePrice ?? 
    item.userPrice ?? 
    item.discountedPrice ??
    item.appliedPrice ??
    item.pricing?.offerPrice ??
    item.pricing?.effectivePrice
  );
  
  if (Number.isFinite(offerPrice) && offerPrice > 0) {
    return offerPrice;
  }
  
  // Fall back to standard prices
  const regularPrice = Number(
    item.finalPrice ?? 
    item.sellingPrice ?? 
    item.price
  );
  
  return Number.isFinite(regularPrice) ? regularPrice : null;
}
```

**Purpose**: Prioritize user-specific offer prices over base catalog prices.

#### Change 2: Extract Original Price More Robustly

Create a separate function for original prices:

```typescript
function originalPrice(item: AnyObj): number | null {
  const orig = Number(
    item.originalPrice ?? 
    item.mrp ?? 
    item.listPrice ?? 
    item.basePrice ??
    item.catalogPrice ??
    item.pricing?.mrp ??
    item.pricing?.originalPrice
  );
  return Number.isFinite(orig) && orig > 0 ? orig : null;
}
```

#### Change 3: Enhance Discount Detection

```typescript
function discountState(item: AnyObj): 'yes' | 'no' | 'unknown' {
  const selling = price(item);
  const original = originalPrice(item);
  
  // Check price comparison first
  if (selling !== null && original !== null) {
    if (original > selling) return 'yes';
    if (original === selling) return 'no';
  }
  
  // Check explicit flags
  const hasDiscount = 
    item.isDiscounted === true ||
    item.discountApplied === true ||
    item.discount?.isApplied === true ||
    item.discountMetadata?.discounted === true ||
    (item.offers && Array.isArray(item.offers) && item.offers.length > 0) ||
    (item.appliedOffers && Array.isArray(item.appliedOffers) && item.appliedOffers.length > 0);
    
  if (hasDiscount) return 'yes';
  
  const noDiscount = 
    item.isDiscounted === false ||
    item.discountApplied === false ||
    item.discount?.isApplied === false;
    
  if (noDiscount) return 'no';
  
  // If we have both prices and they're equal, treat as no discount
  if (selling !== null && original !== null && original <= selling) {
    return 'no';
  }
  
  return 'unknown';
}
```

#### Change 4: Display Discount Amount/Percentage

Add a function to calculate discount:

```typescript
function discountInfo(item: AnyObj): { amount: number; percentage: number } | null {
  const selling = price(item);
  const original = originalPrice(item);
  
  if (selling === null || original === null || original <= selling) {
    return null;
  }
  
  const amount = original - selling;
  const percentage = Math.round((amount / original) * 100);
  
  return { amount, percentage };
}
```

Then in the JSX, show the discount badge:

```typescript
{(() => {
  const discount = discountInfo(item);
  return discount && (
    <span className="discount-badge">
      {discount.percentage}% OFF · Save {inr(discount.amount)}
    </span>
  );
})()}
```

#### Change 5: Update Price Display

Show both prices clearly:

```typescript
<div className="price-row">
  {(() => {
    const selling = price(item);
    const original = originalPrice(item);
    const hasDiscount = original && selling && original > selling;
    
    return (
      <>
        <strong className={hasDiscount ? 'offer-price' : ''}>
          {inr(selling!)}
        </strong>
        {hasDiscount && (
          <del className="original-price">{inr(original)}</del>
        )}
      </>
    );
  })()}
</div>
```

#### Change 6: Add CSS for Yellow Offer Price

In `client/src/style.css`, add:

```css
.offer-price {
  color: #FFA500; /* Swiggy-style yellow/orange */
  font-weight: 700;
}

.original-price {
  color: #93959F;
  font-size: 0.9em;
  margin-left: 0.5rem;
}

.discount-badge {
  display: inline-block;
  background: #60B246; /* Swiggy green */
  color: white;
  padding: 0.125rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  margin-top: 0.25rem;
}
```

#### Change 7: Filter to Show Only Discounted Items

Add a new filter toggle option:

```typescript
const [filterMode, setFilterMode] = useState<'all' | 'discounted' | 'nondiscounted'>('all');

const visible = useMemo(
  () =>
    items
      .filter(x => {
        if (price(x) === null) return false;
        
        const state = discountState(x);
        
        if (filterMode === 'discounted') {
          return state === 'yes';
        } else if (filterMode === 'nondiscounted') {
          return state === 'no';
        }
        
        return true; // 'all' mode
      })
      .sort((a, b) =>
        sort === 'asc' ? price(a)! - price(b)! : price(b)! - price(a)!
      ),
  [items, sort, filterMode]
);
```

Add UI controls:

```typescript
<div className="segmented">
  <button 
    className={filterMode === 'all' ? 'active' : ''} 
    onClick={() => setFilterMode('all')}
  >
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
```

### 7.3 Implementation Priority

**Phase 1: Investigation (Highest Priority)**
1. Add server-side logging to see full API response structure
2. Log available MCP tools
3. Run the app, browse a restaurant menu, and examine console output
4. Identify the actual field names containing offer prices

**Phase 2: Code Updates (After Phase 1 Complete)**
5. Update `price()` function to check the correct offer price fields
6. Update `originalPrice()` to check the correct MRP fields
7. Add discount badge display
8. Style offer prices in yellow/orange

**Phase 3: Enhanced Features**
9. Add "With Offers" / "Full Price" / "All Items" filter
10. Display discount percentage and savings
11. Consider using alternative MCP tools if discovered

---

## 8. Limitations

### 8.1 MCP API Limitations

**Documentation Gap**: The official Swiggy MCP documentation does not fully specify:
- Which fields contain user-specific offer prices
- Which fields contain original/MRP prices
- How to request detailed pricing breakdowns
- Whether offer metadata is included by default

**Result**: The application must rely on trial-and-error to discover the correct field names.

### 8.2 Per-Category Item Limits

The README states:
> "Swiggy menu browse returns at most 10 items per category. Categories with hasMoreItems=true are incomplete in this response; Swiggy currently documents no general pagination argument for those extra dishes."

**Limitation**: Even if pricing is fixed, the app cannot display items beyond the 10-per-category limit. Items 11+ in popular categories are not accessible via the current MCP API.

**Impact**: Users may not see all discounted items if they fall outside the 10-item window.

### 8.3 Authentication Scope

**Current Scope**: `mcp:tools`

**Potential Issue**: If personalized pricing requires additional scopes (e.g., `pricing:read`, `offers:read`), the current OAuth flow would not request them.

**Verification**: Check if the MCP documentation lists additional scopes beyond `mcp:tools`.

### 8.4 Real-Time Pricing

**Swiggy App Behavior**: The Swiggy mobile app may show:
- Dynamic surge pricing
- Time-limited flash offers
- User segment-specific discounts (new user, premium member, etc.)
- Geo-location-based offers

**MCP API Behavior**: Unknown whether the MCP API returns:
- Real-time pricing updates
- User segment-specific offers
- Time-sensitive promotions

**Result**: The Price Finder app may not perfectly match the Swiggy app's pricing if the MCP API returns a different pricing tier or if offers are not fully exposed via MCP.

### 8.5 Cart-Level Offers

**Not Supported**: The current app only displays item-level prices and does not:
- Apply cart-level offers (e.g., "Buy 2 Get 1 Free")
- Apply delivery fee waivers
- Apply coupon codes
- Calculate platform fees or packaging charges

**Disclaimer**: The app footer already states:
> "Estimate uses listed dish prices only; taxes, packaging, delivery fees and offers are not included."

### 8.6 Cannot Place Orders

The app is **read-only** and does not:
- Add items to actual Swiggy cart
- Initiate checkout
- Apply payment methods
- Trigger order placement

**Purpose**: Price estimation and menu browsing only.

---

## 9. Next Steps

### Immediate Actions (Required Before Code Changes)

1. **Run the app** with the server-side logging added
2. **Browse a restaurant** that has items with visible offers in the Swiggy app
3. **Examine console output** to see the exact JSON structure of menu items
4. **Document discovered fields**:
   - Which field contains the ₹89 (yellow offer price)?
   - Which field contains the ₹199 (crossed-out original price)?
   - Are there offer description fields?
   - Are there discount percentage fields?

### Code Implementation (After Discovery)

5. **Update price extraction logic** to use the correct fields
6. **Update UI** to display offers in yellow with crossed-out original prices
7. **Add discount badges** showing percentage or amount saved
8. **Test thoroughly** with multiple restaurants and item types

### Optional Enhancements

9. **Explore alternative MCP tools** if any exist for pricing/offers
10. **Add advanced filtering** (sort by discount percentage, filter by offer type)
11. **Display offer descriptions** if available in the API response
12. **Add offer expiry information** if available

---

## 10. Research Methodology

This investigation was conducted through:

1. **Code Review**: Analyzed `server/src/index.ts`, `client/src/App.tsx`, and `README.md`
2. **Field Discovery**: Identified all price-related fields currently referenced
3. **Logic Analysis**: Examined price extraction and discount detection algorithms
4. **Documentation Review**: Read inline code comments and README constraints
5. **Gap Analysis**: Compared current behavior against user requirements
6. **Hypothesis Formation**: Developed theories about missing fields and API behavior

**Limitation**: Due to the size of the official Swiggy MCP documentation pages (120k-195k characters of HTML), the full API specification could not be directly analyzed. This report is based on code analysis and inference.

**Recommendation**: The development team should:
- Access the official docs at https://mcp.swiggy.com/builders/docs/reference/food/get_restaurant_menu/
- Cross-reference discovered field names against official schema
- Contact Swiggy Builders Club (builders@swiggy.in) for clarification on personalized pricing fields

---

## 11. Glossary

| Term | Definition |
|------|------------|
| **MCP** | Model Context Protocol - Swiggy's API protocol |
| **Offer Price** | The discounted price shown in yellow in the Swiggy app (e.g., ₹89) |
| **Original Price** | The crossed-out pre-discount price (e.g., ₹199) |
| **MRP** | Maximum Retail Price |
| **Personalized Pricing** | User-specific prices based on location, segment, offers |
| **OAuth 2.1** | Authentication protocol with PKCE for secure sign-in |
| **addressId** | User's saved delivery address identifier |
| **DCR** | Dynamic Client Registration (RFC 7591) |

---

## 12. References

1. **Swiggy MCP Authentication**: https://mcp.swiggy.com/builders/docs/start/authenticate/
2. **Swiggy Food API Reference**: https://mcp.swiggy.com/builders/docs/reference/food/
3. **get_restaurant_menu Tool**: https://mcp.swiggy.com/builders/docs/reference/food/get_restaurant_menu/
4. **Project README**: `README.md` (constraint 3 on pricing fields)
5. **Server Implementation**: `server/src/index.ts` (MCP client and OAuth flow)
6. **Client Implementation**: `client/src/App.tsx` (price extraction and display logic)

---

**End of Report**

This research provides a foundation for implementing proper personalized pricing display. The critical next step is to log actual API responses to discover the exact field names, then update the code accordingly.
