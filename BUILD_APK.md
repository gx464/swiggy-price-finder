# Build Android APK

This guide will help you create an Android APK that bundles the entire Swiggy Price Finder app.

## Prerequisites

You need:
- Node.js installed (you already have this)
- Java JDK 17 or higher
- Android SDK

## Easiest Way: Use Expo

### 1. Install EAS CLI:
```powershell
npm install -g eas-cli
```

### 2. Create Expo account (free):
- Go to: https://expo.dev/signup
- Sign up

### 3. Build APK (Expo will build it in the cloud):
```powershell
# Login
eas login

# Configure
eas build:configure

# Build Android APK
eas build -p android --profile preview
```

This creates an APK you can install on any Android phone!

---

## Alternative: Capacitor (Faster Setup)

I'll create a Capacitor setup that wraps your web app as a native Android app.

### 1. Install Capacitor:
```powershell
npm install @capacitor/core @capacitor/cli @capacitor/android
```

### 2. Initialize Capacitor:
```powershell
npx cap init "Swiggy Price Finder" com.swiggy.pricefinder
```

### 3. Add Android platform:
```powershell
npx cap add android
```

### 4. Build web assets:
```powershell
npm run build
```

### 5. Copy to Android:
```powershell
npx cap copy android
```

### 6. Open Android Studio and build APK:
```powershell
npx cap open android
```

Then in Android Studio: Build → Build Bundle(s) / APK(s) → Build APK(s)

---

## Simplest: Use Online Builder

**I recommend this - no local setup needed!**

### Use AppGyver / Capacitor Live:

1. Go to: https://www.appgyver.com
2. Create account
3. Upload your built web app
4. Download APK

OR

### Use Termux + pkg2zip:

Already have Termux? Just:
```bash
# In Termux
pkg install aapt apksigner
# Then follow Termux setup from earlier
```

---

## Which method do you want me to set up?

1. **Expo** (cloud build, easiest, takes 10 min)
2. **Capacitor** (local build, needs Android Studio)
3. **Online builder** (upload web app, get APK)
4. **Just use Termux** (no APK needed, run directly)

Tell me which one!
