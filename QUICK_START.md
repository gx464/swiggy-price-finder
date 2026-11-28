# 🚀 Quick Start Guide

## Fastest Way to Run

### Option 1: Double-Click Start File
**Just double-click:** `start-with-mobile.bat`

This will:
- ✅ Show your mobile URL automatically
- ✅ Start the server
- ✅ Ready to use!

### Option 2: PowerShell Script
**Right-click** `START_HERE.ps1` → **Run with PowerShell**

Shows colored output with URLs.

### Option 3: Simple Start
**Double-click:** `start.bat`

Basic start without mobile URL display.

---

## 📱 Access on Mobile

After starting the server, you'll see:
```
========================================
  YOUR MOBILE URLS:
========================================

  Desktop: http://localhost:5173
  Mobile:  http://192.168.1.4:5173    ← USE THIS ON PHONE

========================================
```

**Steps:**
1. **Connect phone to same WiFi** as your computer
2. **Copy the mobile URL** shown in terminal
3. **Open browser on phone** and paste URL
4. **Done!** 🎉

---

## 💾 Save as Bookmark

Once you open on phone:
1. Click browser menu (⋮)
2. Select **"Add to Home Screen"**
3. Now you have an app icon!

---

## 🔧 Troubleshooting

### "Cannot connect" on phone?

**Allow firewall (one-time setup):**

1. Open PowerShell as **Administrator**
2. Run:
```powershell
New-NetFirewallRule -DisplayName "Swiggy Dev Server" -Direction Inbound -LocalPort 5173,4000 -Protocol TCP -Action Allow
```

### Wrong IP address shown?

Run this in PowerShell:
```powershell
ipconfig | Select-String "IPv4"
```

Use the IP under "Wireless LAN adapter Wi-Fi"

---

## ⚡ Pro Tips

### Auto-start on Windows Startup

1. Press `Win + R`
2. Type: `shell:startup`
3. Create shortcut to `start.bat` here

### Create Desktop Shortcut

1. Right-click `start-with-mobile.bat`
2. Send to → Desktop (create shortcut)
3. Rename to "Swiggy Price Finder"

### Use with Phone Hotspot

If using phone's hotspot:
1. Turn on hotspot on phone
2. Connect computer to phone's hotspot
3. Run the start script
4. Use the mobile URL shown

---

## 📂 Project Structure

```
swiggy-price-finder/
├── start.bat                    ← Simple start
├── start-with-mobile.bat        ← Best option (shows mobile URL)
├── START_HERE.ps1               ← PowerShell version
├── QUICK_START.md               ← This file
├── README.md                    ← Full documentation
├── .env                         ← Configuration
├── server/                      ← Backend API
└── client/                      ← Frontend app
```

---

## ⚙️ Configuration

Edit `.env` file to change settings:

```env
PORT=4000                              # Backend port
CLIENT_ORIGIN=http://localhost:5173    # Frontend URL
PUBLIC_BASE_URL=http://localhost:4000  # Backend URL
SESSION_SECRET=your-secret-here        # Change this!
```

---

## 🛑 Stopping the Server

Press `Ctrl + C` in the terminal window

---

## 🔄 Updating the Project

```bash
# Pull latest changes (if using git)
git pull

# Install new dependencies
npm install

# Rebuild
npm run build
```

---

## 📞 Need Help?

Common issues:
- **Port already in use**: Close other apps using port 5173/4000
- **npm not found**: Install Node.js from nodejs.org
- **Dependencies error**: Run `npm install`
- **Build fails**: Delete `node_modules` and run `npm install` again

---

## 🎯 Recommended Workflow

**Daily Use:**
1. Double-click `start-with-mobile.bat`
2. Copy mobile URL from terminal
3. Open on phone browser
4. Add to home screen (first time)
5. Done! Use like a native app 📱

**Development:**
1. Use `npm run dev` in VSCode terminal
2. Edit files
3. See changes instantly (hot reload)
4. Test on both desktop and mobile

---

## ✨ Features Available

- ✅ Search restaurants
- ✅ Browse menus
- ✅ Price comparison
- ✅ Sort by price
- ✅ Filter options
- ✅ Cart estimate
- ✅ Mobile optimized
- ✅ Fast loading

---

**Last Updated:** Current Version
**Made with:** React + TypeScript + Express
