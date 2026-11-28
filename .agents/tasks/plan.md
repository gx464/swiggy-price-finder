# Implementation Plan: Personalized Pricing Display

## Overview

The Swiggy Price Finder currently displays only base catalog prices (e.g., ₹199) but needs to show personalized offer prices (e.g., ₹89 in orange/yellow) with crossed-out original prices, discount badges showing percentage and savings, and filter controls for discounted/non-discounted items. The user reports that the Swiggy mobile app shows different pricing than the web app displays.

## Background

Based on code analysis and the investigation report:
- The Swiggy MCP API is called with proper OAuth tokens and addressId (enabling personalized pricing)
- The current `price()` function prioritizes `item.price` first, which likely contains the base catalog price
- Offer-specific fields like `offerPrice`, `effectivePrice`, `userPrice`, `appliedPrice` may exist but are not checked
- The API schema documentation does not fully specify pricing fields (README constraint 3)
- Server-side logging is needed to discover the actual field names in API responses

## Implementation Steps

- [ ] 1. **Add server-side API response logging to discover pricing field names**  
      In `server/src/index.ts`, inside the GET `/api/restaurants/:id/menu` endpoint, add console logging after the `mcp()` call. On page 1 only: (a) log the list of available MCP tools from `listed.tools`, (b) log a sample menu item from `data.categories[0].items[0]` as formatted JSON to show all price-related fields.  
      **Files:** `server/src/index.ts` (around line 290-320, inside the while loop)  
      **Verify:** Run `npm run dev`, open the app, sign in, select an address, open a restaurant. Check the terminal console for "Available MCP tools: [...]" and "Sample menu item (first category, first item):" with full JSON structure showing price fields.

- [ ] 2. **Update price() to prioritize offer fields before base price fields**  
      In `client/src/App.tsx`, locate the `price()` function (around line 70). Rewrite it to check offer-specific fields FIRST: `item.offerPrice ?? item.effectivePrice ?? item.userPrice ?? item.discountedPrice ?? item.appliedPrice ?? item.pricing?.offerPrice ?? item.pricing?.effectivePrice`. Only fall back to `item.finalPrice ?? item.sellingPrice ?? item.price` if none of the offer fields exist. Use `Number.isFinite()` checks as before.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` and confirm TypeScript compiles without errors.

- [ ] 3. **Add originalPrice() helper function**  
      In `client/src/App.tsx`, add a new function below `price()`: `function originalPrice(item: AnyObj): number | null`. Check these fields: `item.originalPrice ?? item.mrp ?? item.listPrice ?? item.basePrice ?? item.catalogPrice ?? item.pricing?.mrp ?? item.pricing?.originalPrice`. Return the first valid finite number or null.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` to confirm TypeScript compilation succeeds.

- [ ] 4. **Enhance discountState() to check additional fields**  
      In `client/src/App.tsx`, update `discountState()` function (around line 90). Add checks for: (a) `item.offers` array (if `Array.isArray(item.offers) && item.offers.length > 0` return 'yes'), (b) `item.appliedOffers` array (same check). Also update the original/selling comparison to use `originalPrice(item)` and `price(item)` instead of inline field access.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` to confirm no TypeScript errors.

- [ ] 5. **Add discountInfo() helper function**  
      In `client/src/App.tsx`, add `function discountInfo(item: AnyObj): { amount: number; percentage: number } | null`. Calculate: `const selling = price(item); const original = originalPrice(item);` If both are valid and `original > selling`, return `{ amount: original - selling, percentage: Math.round((original - selling) / original * 100) }`. Otherwise return null.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` and confirm compilation passes.

- [ ] 6. **Update visible useMemo to continue using price() for sorting**  
      No code change needed here. The existing `visible` useMemo already sorts by `price(a)! - price(b)!`. Since `price()` now returns the offer price, sorting automatically uses the correct price. Document this in a comment: `// Sorts by offer price (price() now returns offerPrice first)`.  
      **Files:** `client/src/App.tsx` (around line 180)  
      **Verify:** Visual inspection during code review.

- [ ] 7. **Replace onlyFullPrice state with filterMode state**  
      In `client/src/App.tsx`, find `const [onlyFullPrice, setOnlyFullPrice] = useState(false);` (around line 160). Replace with: `const [filterMode, setFilterMode] = useState<'all' | 'discounted' | 'nondiscounted'>('all');`.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` to confirm TypeScript accepts the new type.

- [ ] 8. **Update visible useMemo filter logic to use filterMode**  
      In `client/src/App.tsx`, update the `visible` useMemo (around line 180). Replace the existing `!onlyFullPrice || discountState(x) === 'no'` filter logic with: `if (filterMode === 'discounted') return discountState(x) === 'yes'; if (filterMode === 'nondiscounted') return discountState(x) === 'no'; return true; // 'all' mode shows everything`. Keep the `price(x) !== null` check.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` and confirm no errors.

- [ ] 9. **Update result-line text to reflect active filter**  
      In `client/src/App.tsx`, find the JSX `<div className="result-line">` (around line 260). Update the text to: `{visible.length} priced items${filterMode === 'discounted' ? ' with offers' : filterMode === 'nondiscounted' ? ' at full price' : ''}`.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` to confirm syntax is valid.

- [ ] 10. **Replace the toggle with a three-button segmented control**  
      In `client/src/App.tsx`, locate the `<label className="toggle">` JSX with the checkbox for onlyFullPrice (around lines 270-285). Remove it entirely. Add a new filter control section matching the existing sort controls layout: `<div className="controls"><div className="sort-label"><SlidersHorizontal size={17} /> Filter items</div><div className="segmented"><button className={filterMode === 'all' ? 'active' : ''} onClick={() => setFilterMode('all')}>All Items</button><button className={filterMode === 'discounted' ? 'active' : ''} onClick={() => setFilterMode('discounted')}>With Offers</button><button className={filterMode === 'nondiscounted' ? 'active' : ''} onClick={() => setFilterMode('nondiscounted')}>Full Price</button></div></div>`. Place this immediately after the existing sort controls.  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` and confirm compilation succeeds. Run `npm run dev` and verify three buttons render correctly.

- [ ] 11. **Update dish price-row JSX to show offer price, crossed-out original, and discount badge**  
      In `client/src/App.tsx`, find the `.menu-grid` JSX where dishes are rendered (around line 310-350). Locate the `<div className="price-row">` section. Rewrite it:
      ```tsx
      {(() => {
        const selling = price(item);
        const original = originalPrice(item);
        const discount = discountInfo(item);
        return (
          <>
            <div className="price-row">
              <strong className={discount ? 'offer-price' : ''}>
                {inr(selling!)}
              </strong>
              {original && original > selling! && (
                <del className="original-price">{inr(original)}</del>
              )}
            </div>
            {discount && (
              <span className="discount-badge">
                {discount.percentage}% OFF · Save {inr(discount.amount)}
              </span>
            )}
          </>
        );
      })()}
      ```  
      **Files:** `client/src/App.tsx`  
      **Verify:** Run `npm run build -w client` to confirm JSX is valid. Run `npm run dev` and open a restaurant to see pricing display (may not show colors until CSS is added in next step).

- [ ] 12. **Add CSS classes for offer-price, original-price, and discount-badge**  
      In `client/src/style.css`, add new styles at the end of the file (before the responsive section):
      ```css
      .offer-price {
        color: #fc8019;
        font-weight: 700;
      }

      .original-price {
        color: #93959F;
        font-size: 0.85em;
        margin-left: 0.4rem;
        text-decoration: line-through;
      }

      .discount-badge {
        display: inline-block;
        background: #60B246;
        color: white;
        padding: 0.15rem 0.5rem;
        border-radius: 0.3rem;
        font-size: 0.7rem;
        font-weight: 600;
        margin-top: 0.3rem;
      }
      ```  
      **Files:** `client/src/style.css`  
      **Verify:** Run `npm run dev`, open a restaurant with discounted items. Verify offer prices appear in orange, original prices are gray and crossed out, and discount badges are green with white text.

- [ ] 13. **Final integration test of all features**  
      Run the full application with `npm run dev`. Sign in with Swiggy OAuth, select a saved address, search and open a restaurant with offers. Verify:
      1. Server console shows API response logging with pricing fields
      2. Items with discounts display orange offer price, gray crossed-out original price, and green discount badge
      3. Items without discounts show regular black price with no badge
      4. "All Items" button shows all items
      5. "With Offers" button filters to only discounted items
      6. "Full Price" button filters to only non-discounted items
      7. Adding discounted items to cart uses the offer price in cart total
      8. Responsive layout works on narrow viewport (<600px)  
      **Files:** All modified files  
      **Verify:** Manual testing in browser at http://localhost:5173 and console output verification.

## Notes

- **No package.json changes:** This plan does not add or remove dependencies
- **TypeScript strict mode:** All changes maintain strict type checking
- **Existing features preserved:** OAuth, MCP integration, cart, restaurant search all remain unchanged
- **Field name discovery:** Step 1 is critical - if API field names differ from assumptions, steps 2-5 may need adjustment based on actual logged field names
- **Swiggy orange color:** Using #fc8019 which is Swiggy's brand orange (also called yellow in the original request)
- **Swiggy green color:** Using #60B246 for discount badges, matching Swiggy's offer badge color

## Build & Test Commands

- **Build server:** `npm run build -w server` (compiles TypeScript to `server/dist/`)
- **Build client:** `npm run build -w client` (Vite build to `client/dist/`)
- **Build all:** `npm run build` (builds both workspaces)
- **Dev mode:** `npm run dev` (runs both servers concurrently, backend on :4000, frontend on :5173)
- **Test:** No automated tests. Manual verification by running dev servers and testing in browser.

## Success Criteria

- Items with personalized offers display the offer price in orange (#fc8019)
- Original prices display crossed-out in gray (#93959F) when higher than offer price
- Discount badges show percentage and amount saved in green (#60B246)
- Three-button filter ("All Items" / "With Offers" / "Full Price") works correctly
- Cart calculations use the offer price (effective price)
- TypeScript compilation succeeds with no errors
- All existing features (OAuth, restaurant search, cart, etc.) continue to work
