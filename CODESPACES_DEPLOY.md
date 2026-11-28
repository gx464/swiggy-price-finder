# Deploy to GitHub Codespaces (24/7 Access)

Your app will run on GitHub's servers and be accessible via a public URL anytime!

## Steps:

### 1. Push to GitHub (if not done yet)
```powershell
git add .
git commit -m "Add Codespaces configuration"
git push
```

### 2. Create Codespace
1. Go to: https://github.com/gx464/swiggy-price-finder
2. Click the green **"Code"** button
3. Click **"Codespaces"** tab
4. Click **"Create codespace on main"**

### 3. Wait for Setup (2-3 minutes)
Codespace will automatically:
- Install dependencies
- Build the app
- Start the server on port 8080

### 4. Get Your Public URL
1. In the Codespace, look for "Ports" tab (bottom panel)
2. Find port 8080
3. Right-click → **"Port Visibility"** → **"Public"**
4. Copy the forwarded address (looks like: `https://abc123-8080.app.github.dev`)

### 5. Access Anywhere!
- Use that URL on any device
- Works 24/7 as long as Codespace is running
- Free: 60 hours/month (120 hours for Pro accounts)

## Important Notes:

### Keep Codespace Running
- Codespaces auto-stop after 30 minutes of inactivity
- To keep it running: Go to Settings → Change timeout to max (4 hours)
- Or periodically visit the URL to keep it active

### Free Tier Limits
- 60 core-hours/month free
- 15 GB storage
- 2 cores = 30 hours of runtime

### Cost After Free Tier
- $0.18/hour for 2-core machine
- ~$5.40 for 30 hours
- Still cheaper than paid hosting!

## Alternative: Keep It Always Running

If you need 24/7 without manual intervention:

1. **Upgrade to GitHub Pro** ($4/month)
   - Get 180 hours/month free
   - That's 90 hours on 2-core machine

2. **Use Replit** (alternative)
   - Visit: https://replit.com
   - Import from GitHub
   - Deploy as "Always On" ($7/month)

3. **Request Swiggy Whitelisting** (best free solution)
   - Use Railway deployment (already set up)
   - Request whitelisting via Swiggy Builders Club
   - Once approved, Railway works forever free

## Recommended Approach:

**For Testing/Personal Use:**
→ Use Codespaces (free 60 hours)

**For Production/Sharing:**
→ Request Railway URL whitelisting from Swiggy
