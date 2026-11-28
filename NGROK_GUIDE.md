# Access Your App From Anywhere with Ngrok

Since Swiggy only whitelists `localhost` for OAuth, we use **ngrok** to create a public tunnel to your local server.

## What is Ngrok?
Ngrok creates a public HTTPS URL (like `https://abc123.ngrok.io`) that forwards all traffic to your `localhost:8080`. Since the actual server runs on localhost, Swiggy OAuth works!

## Setup (One Time)

1. **Download ngrok:**
   - Visit: https://ngrok.com/download
   - Or install with chocolatey: `choco install ngrok`
   
2. **Sign up (free):**
   - Create account at https://dashboard.ngrok.com/signup
   - Get your authtoken from https://dashboard.ngrok.com/get-started/your-authtoken
   
3. **Configure ngrok:**
   ```powershell
   ngrok config add-authtoken YOUR_TOKEN_HERE
   ```

## Usage Every Time

### Option 1: Automatic (use the script)
```powershell
.\RUN_PUBLIC.bat
```
This will:
1. Build and start the app on localhost:8080
2. Create ngrok tunnel
3. Show you the public URL

### Option 2: Manual
```powershell
# Terminal 1 - Start the app
npm run build
npm start

# Terminal 2 - Start ngrok
ngrok http 8080
```

## After Starting Ngrok

You'll see output like:
```
Forwarding    https://abc123.ngrok.io -> http://localhost:8080
```

**Use that URL on ANY device, ANY network!**
- On your phone: `https://abc123.ngrok.io`
- Share with friends: `https://abc123.ngrok.io`
- Works anywhere in the world!

## Important Notes

- **Keep laptop running**: The app runs on your laptop, ngrok just tunnels it
- **Free tier limits**: 
  - URL changes every restart (use paid plan for static URLs)
  - 40 connections/minute limit
- **Stop ngrok**: Press Ctrl+C in the ngrok terminal
- **Stop app**: Close the app terminal or press Ctrl+C

## Alternative: Cloudflare Tunnel (Free Forever)

If you don't want ngrok's changing URLs:
```powershell
# Install cloudflared
choco install cloudflared

# Start tunnel
cloudflared tunnel --url http://localhost:8080
```

Cloudflare gives you a temporary URL that also works anywhere!

## Production Solution

For permanent deployment without whitelisting issues:
1. Request Railway URL whitelisting from Swiggy Builders Club
2. OR host your own OAuth server that proxies to Swiggy
3. OR use a static ngrok domain (paid plan ~$8/month)
