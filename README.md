# ISquare

A React Native (Expo) app that converts photos to square format before posting to Instagram.

When posting multiple photos on Instagram, the app crops non-square photos to fit a square frame. ISquare adds white padding to keep the full photo visible — no cropping, no stretching.

## Screenshots

| App UI | Before → After |
|---|---|
| ![App UI](samples/IMG_2610.PNG) | ![Before and after](samples/IMG_2609.PNG) |

## Features

- Pick multiple photos from your device album at once
- Preview every photo as it will look after conversion (white padding visible)
- Batch convert all selected photos to square JPEG with a single tap
- Saves converted photos to a dedicated **ISquare** album in your gallery
- Works with HEIC photos from iPhone cameras

## How it works

1. Each photo is converted from HEIC to JPEG and resized to max 1080 px using `expo-image-manipulator`
2. A hidden WebView canvas draws a white square background then centers the image inside it using `contain` scaling
3. The resulting square JPEG is saved to your photo library via `expo-media-library`

## Project structure

```
assets/                         # App icon and splash screen images
src/
  libs/
    index.js                    # All lib functions: pickPhotos, processPhoto,
                                #   saveImageToGallery, getSquareSize
  ui/
    home/
      HomeScreen.js             # Main screen UI
      components/
        PhotoGrid.js            # 3-column preview grid
        WebViewCompositor.js    # Hidden WebView canvas compositor
  __tests__/
    test.unit.js                # Unit tests (16 tests, 100% line coverage)
App.js                          # Root component
app.json                        # Expo configuration + permissions
```

## Requirements

- Node.js 18+
- Expo CLI
- Expo Go app on your iPhone or Android device

## Getting started

```bash
# Install dependencies
npm install

# Start the development server
npx expo start

# Or start with tunnel (if on different network to your phone)
npx expo install @expo/ngrok --save-dev
npx expo start --tunnel
```

Scan the QR code with Expo Go on your device.

## Deploy to iPhone (no paid Apple Developer account)

You can sideload the app directly onto your personal iPhone using a free Apple ID via Xcode. The app will be valid for 7 days before needing to be re-signed.

```bash
# 1. Generate native iOS project files
npx expo prebuild

# 2. Install CocoaPods dependencies
cd ios && pod install && cd ..

# 3. Open the Xcode workspace (not the .xcodeproj)
open ios/ISquare.xcworkspace
```

Then in Xcode:

1. Select the project root in the navigator → **Signing & Capabilities** tab
2. Under **Team**, select **Personal Team** (your Apple ID — add it in Xcode → Settings → Accounts if not listed)
3. Change the scheme build configuration to **Release**: Product → Scheme → Edit Scheme → Run → change **Build Configuration** to `Release`
4. Connect your iPhone, select it as the run target, and hit **Run** (▶)
5. On your iPhone, go to **Settings → General → VPN & Device Management** and trust your developer certificate

> **Note:** Free accounts are limited to 3 app IDs and 7-day certificate validity. Re-run from step 3 to re-sign when it expires.

## Dependencies

| Package | Purpose |
|---|---|
| `expo-image-picker` | Multi-photo album selection |
| `expo-image-manipulator` | HEIC→JPEG conversion and resize |
| `react-native-webview` | Hidden canvas for square compositing |
| `expo-file-system` | Read/write image files as base64 |
| `expo-media-library` | Save converted photos to gallery |

## Notes

- Converted photos are saved to a dedicated **ISquare** album, separate from Camera Roll
- Original photos are never modified
- Output is capped at 1080×1080 px to match Instagram's display resolution
- The app requires photo library read permission (to pick) and write permission (to save)
