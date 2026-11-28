# 🌐 Deploy to Cloud - Use Anywhere!

## Why Deploy?

**Without deployment:**
- ❌ Need laptop running
- ❌ Need to be on same WiFi
- ❌ Can't use outside home

**With deployment:**
- ✅ Use anywhere with internet
- ✅ Works on phone only
- ✅ No laptop needed
- ✅ Share with friends
- ✅ Always online 24/7

---

## 🚀 Deploy to Vercel (Easiest - 5 Minutes)

### Step 1: Create Vercel Account

1. Go to: https://vercel.com
2. Click **"Sign Up"**
3. Sign up with **GitHub** (easiest)

### Step 2: Install Git (if not installed)

Download from: https://git-scm.com/download/win

### Step 3: Create GitHub Repository

1. Go to: https://github.com/new
2. Name: `swiggy-price-finder`
3. Click **"Create repository"**

### Step 4: Push Your Code to GitHub

Open PowerShell in your project folder:

```powershell
# Initialize git
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit"

# Add GitHub remote (replace YOUR-USERNAME)
git remote add origin https://github.com/YOUR-USERNAME/swiggy-price-finder.git

# Push
git branch -M main
git push -u origin main
```

### Step 5: Deploy on Vercel

**Option A: Via Vercel Website (Easiest)**
1. Go to: https://vercel.com/new
2. Click **"Import Project"**
3. Select your GitHub repo
4. Click **"Deploy"**
5. Wait 2 minutes
6. **DONE!** You get a URL like: `https://swiggy-price-finder.vercel.app`

**Option B: Via Command Line**
```powershell
# Install Vercel CLI
npm install -g vercel

# Login
vercel login

# Deploy
vercel

# Follow prompts, select defaults
```

### Step 6: Configure Environment Variables

In Vercel dashboard:
1. Go to **Settings** → **Environment Variables**
2. Add these:
   - `SESSION_SECRET`: (random 32+ characters)
   - `NODE_ENV`: `production`
   - `CLIENT_ORIGIN`: Your Vercel URL
   - `PUBLIC_BASE_URL`: Your Vercel URL

### Step 7: Update Swiggy OAuth Redirect

Email **builders@swiggy.in** to allowlist:
```
https://your-app.vercel.app/api/auth/callback
```

### Step 8: Use on Phone!

Open: `https://your-app.vercel.app` on any phone, anywhere! 🎉

---

## 🚂 Deploy to Railway (Alternative)

### Step 1: Create Account
Go to: https://railway.app

### Step 2: New Project
1. Click **"New Project"**
2. Select **"Deploy from GitHub repo"**
3. Select your repository
4. Click **"Deploy"**

### Step 3: Configure
Railway auto-detects Node.js and builds!

### Step 4: Get URL
Railway gives you: `https://swiggy-price-finder-production.up.railway.app`

### Step 5: Add Environment Variables
In Railway dashboard:
- `SESSION_SECRET`
- `PORT` (Railway provides this automatically)

---

## 🎨 Deploy to Render (Another Option)

### Step 1: Create Account
Go to: https://render.com

### Step 2: New Web Service
1. Click **"New +"** → **"Web Service"**
2. Connect GitHub
3. Select repo

### Step 3: Configure
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm run start -w server`

### Step 4: Done!
Get URL: `https://swiggy-price-finder.onrender.com`

---

## 📱 After Deployment

### Save to Home Screen (iPhone)
1. Open URL in Safari
2. Tap Share button
3. Select **"Add to Home Screen"**
4. Tap **"Add"**
5. Now it's like a real app! 📱

### Save to Home Screen (Android)
1. Open URL in Chrome
2. Tap menu (⋮)
3. Select **"Add to Home screen"**
4. Tap **"Add"**
5. App icon appears on home screen! 📱

---

## 🔄 Updating Your Deployed App

After making changes locally:

```powershell
# Commit changes
git add .
git commit -m "Updated features"

# Push to GitHub
git push

# Vercel/Railway/Render auto-deploys!
```

**That's it!** Your live site updates automatically! ✨

---

## 💰 Pricing (All Have FREE Tiers)

### Vercel FREE Tier:
- ✅ Unlimited deployments
- ✅ 100GB bandwidth/month
- ✅ HTTPS included
- ✅ Fast CDN
- **Perfect for this project!**

### Railway FREE Tier:
- ✅ $5 credit/month
- ✅ ~500 hours/month
- ✅ Enough for personal use

### Render FREE Tier:
- ✅ 750 hours/month
- ✅ Auto-sleep after 15 min inactivity
- ✅ Wakes up when accessed

---

## 🎯 Recommended: Vercel

**Why Vercel?**
- ✅ Easiest to setup
- ✅ Best FREE tier
- ✅ Super fast
- ✅ Auto HTTPS
- ✅ No credit card needed
- ✅ Perfect for this app

---

## 🔒 Important: Swiggy OAuth

For production deployment, you MUST:
1. Use HTTPS URL (all platforms provide this)
2. Email Swiggy to allowlist your production callback URL:
   ```
   https://your-app.vercel.app/api/auth/callback
   ```
3. Update `.env` with production URLs

---

## 🆘 Need Help?

Common issues:

**"Build failed"**
- Make sure `npm run build` works locally first
- Check build logs on platform

**"OAuth not working"**
- Swiggy must allowlist your production URL
- Check environment variables are set

**"Site is slow"**
- Vercel: Should be fast
- Railway: FREE tier has limitations
- Render: Wakes from sleep (~30s delay)

---

## ✅ Quick Checklist

Deploy to Vercel:
- [ ] Create Vercel account
- [ ] Push code to GitHub
- [ ] Import to Vercel
- [ ] Add environment variables
- [ ] Request Swiggy OAuth allowlist
- [ ] Test on phone
- [ ] Add to home screen
- [ ] Share with friends! 🎉

---

## 🌟 After Deployment

You'll have:
- ✅ Public URL (e.g., `swiggy-price-finder.vercel.app`)
- ✅ Works on any phone
- ✅ Works anywhere with internet
- ✅ No laptop needed
- ✅ Share link with friends
- ✅ Auto-updates when you push code
- ✅ FREE forever!

---

**Start Here:** https://vercel.com/new

**Questions?** Let me know and I'll help you deploy! 🚀
