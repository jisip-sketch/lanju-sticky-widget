# Sticky Widget

Repository: https://github.com/jisip-sketch/lanju-sticky-widget (main branch).

Android app scaffold for the PRO 3 / PRO 3L core workflow:

Open app > enter or edit note > Save > confirmation > view saved note in home-screen widget.

## Core workflow

- User: students who need a short reminder visible on the phone.
- Input: one note, trimmed, required, maximum 100 characters. Optional bookmark link (http or https). The app adds `https://` when the user leaves it out.
- Invalid case: empty or spaces-only note. The app shows "Enter a note before saving." and keeps the previous saved note. A bad link shows "Enter a full link, like https://example.com." and also keeps the previous saved note.
- Output: the saved note in the app's saved state. The Android widget and the lock-screen notification show the same note and the bookmark link.
- Sample data: `Bookmark PRO 3` with `https://example.com/class-schedule`.

## Structure

- `src/note.ts` - data model, note and link validation rules and local storage.
- `src/main.ts` - editor screen and saved-state screen.
- `src/style.css` - Tailwind CSS 4 + daisyUI 5.
- `vite.config.ts` - Vite with the Tailwind plugin.
- `src-tauri/` - Tauri 2 shell configuration.
- `src-tauri/gen/android/` - generated Android project with the native code:
  - `MainActivity.kt` - adds the `LanJuWidget` bridge to the WebView.
  - `StickyWidgetProviderWidget.kt` - home-screen widget provider.
  - `res/layout/sticky_widget.xml`, `res/xml/sticky_widget_info.xml` - widget UI and settings.
  - `AndroidManifest.xml` - widget receiver.

After a save, the frontend calls `window.LanJuWidget.setNote(noteText, url)`. The bridge writes the note and link to `SharedPreferences` and updates all widget instances. The notification and the widget open the bookmark link when one is saved, otherwise they open the app. `window.LanJuWidget.openUrl(url)` opens the link from the app screen.

## Requirements

- Node.js
- Rust with Android targets
- Java 17
- Android SDK with NDK (tested with NDK 27.0.12077973)
- Android device or emulator

Set `JAVA_HOME`, `ANDROID_HOME` and `NDK_HOME` before building.

## Run the frontend (browser)

```
npm install
npm run dev
```

Open http://127.0.0.1:1420. The widget bridge is absent in a browser.

## Build the Android app

```
npm install
npm run tauri -- android build --debug --apk --target aarch64
```

The APK is in `src-tauri/gen/android/app/build/outputs/apk/`.

## Install and run

```
adb install -r src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
```

1. Open Sticky Widget and save a note with an optional bookmark link.
2. Long-press the home screen, add the Sticky Widget from the launcher.
3. Check that the widget shows the saved note and the link. Tap the widget to open the link.
4. Check the lock-screen notification. Tap it to open the link.
5. Save a spaces-only note and check that the error shows and the old note stays.
6. Enter a bad link such as `not a link` and check the link error.
7. Clear the app data, save a note and tap "Don't allow" on the notification prompt. Check that the saved screen shows the notifications-off notice and the widget still shows the note.

## Widget design

The widget is a rounded sticky-note card: a small "STICKY NOTE" label, the note text, and the bookmark link in a pill. It is resizable in both directions (minimum about 2 cells wide by 1 cell high).

Adaptive sizes use `onAppWidgetOptionsChanged` and the widget size options:

- Current portrait size: width = `OPTION_APPWIDGET_MIN_WIDTH`, height = `OPTION_APPWIDGET_MAX_HEIGHT`.
- Current landscape size: width = `OPTION_APPWIDGET_MAX_WIDTH`, height = `OPTION_APPWIDGET_MIN_HEIGHT`.
- Normal (3 x 2 cells, 255 x 205 dp on the 440 dpi test phone): note 18 sp, label 10 sp, link 11 sp.
- Compact (under 220 dp wide or 120 dp tall, e.g. 2 x 2 = 165 x 205 dp or 3 x 1 = 255 x 94 dp): note 14 sp, label 9 sp, link 10 sp.
- Very compact (under 120 dp tall, e.g. 3 x 1 = 255 x 94 dp): the "STICKY NOTE" label is hidden.

Tested on the Android 15 emulator (Pixel Launcher): 3 x 2 gives 18 sp with label; 2 x 2 gives 14 sp with label; 3 x 1 and 2 x 1 give 14 sp and hide the label. The widget can be resized down to 2 x 1.

## Lock screen

Modern Android phones do not allow third-party home-screen widgets on the lock screen. So the app uses two ways:

- It saves the note as a public notification. This shows the note on the lock screen on phones. The notification has the subtext "Shown on lock screen". Android 13 and newer asks for notification permission on the first save.
- The widget also declares `keyguard` support (`android:widgetCategory="home_screen|keyguard"`). This works only on devices that still support lock-screen widgets, such as some tablets.
- If the user denies the notification prompt, or turns notifications off in Settings, the note still saves to the widget. The saved screen then shows: "Saved. Notifications are off, so the note cannot show on the lock screen. Allow notifications in the phone Settings to turn it on." The notice comes back from the `LanJuWidget` bridge through `window.__stickyNotifyPermission`.

## Limits

- One note and one bookmark link. No multiple notes, alarms, accounts or cloud sync.
- The saved note uses web `localStorage` for the app screen. The widget reads `SharedPreferences`. The bridge copies the note on every save.
