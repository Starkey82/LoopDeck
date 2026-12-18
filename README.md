# Loopdeck Studio

Loopdeck is an offline music studio for Windows and Android. Build drum patterns with the step sequencer, edit melodies in the piano roll, and watch notes move down the Note Highway as you play.

The Windows app uses a C# host and WebView2. The Android app uses a Java activity and Android System WebView. Both package the same editor, support local song libraries, and export WAV and JSON files.

## Source layout

- [web/](web/) contains the shared sequencer, song library, audio engine, device integration and phone layout. The [original web editor](https://github.com/Starkey82/LoopDeck/tree/fab1da7f60c0fe9f2c21c038d2e2e4e8a7bdeda2/web) is preserved in the Git history.
- [windows/](windows/) and [android/](android/) contain the platform hosts and app resources.
- [build.ps1](build.ps1) packages the editor from this checkout. The [Windows integration test](tests/TestRunner.cs) checks playback, project persistence, exports and responsive layout.

## Start

Build your target using the [instructions below](#build-from-source), then open the app in `build/`.

- **Windows x64** — Run `Loopdeck.exe`. No installer is needed. It uses .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. Local builds have no publisher signature by default. The WebView2 SDK license is available at the bottom of the app.
- **Android** — Transfer `Loopdeck.apk` to the device and open it with the system package installer. The app targets Android 8 or newer. Use an up-to-date Android System WebView. Android may ask whether to allow installation from the app that opened the file. The studio itself requests no permissions.
- **Music** — Press Play to start the demo. Tap a pad to edit the rhythm. Pick an instrument to edit its notes in the piano roll. Choose Add track and select Sample to load your own audio. On a small screen, use the two step ranges and Mixer. Fold the Note Highway to make room for more tracks.
- **Windows keys** — Space plays or pauses. Ctrl+S saves, Ctrl+Shift+S saves a copy, Ctrl+O opens a project, and Ctrl+E exports audio.

## Save and transfer

Save and autosave use the app's local song library. Windows stores it in `%LOCALAPPDATA%\Loopdeck\Studio\Profile`. On Android it lives in app storage. Back up important songs before uninstalling the Android app or clearing its storage.

1. Open a song and choose **My Songs → Export JSON**. This file includes the project's instruments and any embedded samples.
2. Copy the JSON file to your other device, then choose **My Songs → Import JSON**. Save it under the name you prefer.
3. Repeat for any other songs. You can also use these controls in the original website to bring over existing songs. There is no automatic cloud sync.

For playable audio, select **One bar** or **Full song** and choose **Export WAV**. The file is mono, 44.1 kHz, 16-bit PCM. A WAV is a finished recording. Keep the JSON for future editing.

## Build from source

Use Windows PowerShell from this folder. Keep the checkout path reasonably short for older SDK tools. Output appears in `build`.

### Windows

Use the 64-bit .NET Framework 4.8 compiler. The build script downloads Microsoft.Web.WebView2 1.0.3537.50 from NuGet, checks its SHA-256, then embeds the SDK's managed libraries, native loader, and license. For an offline build, supply `-WebViewSDK` with a path to an unpacked copy of that package.

```powershell
.\build.ps1 -Target Windows
```

To run the integration harness, add `-TestApp` and launch `build\StudioTest.exe` from an empty temporary directory. It uses an isolated test profile, mutes its renderer, writes a screenshot and test files in the current directory, and exits. Look for PASS at the end of `test.txt`. The harness redirects save destinations to its temporary directory.

### Android

Install JDK 17, Android platform 35 and Android build tools 35.0.0. Set `JAVA_HOME` and `ANDROID_HOME` to the JDK and Android SDK directories. Supply `LOOPDECK_KEY` as the absolute path to a PKCS12 keystore with one signing identity. Set `LOOPDECK_PASSWORD` for this process to the keystore password. The same password should protect the private key.

```powershell
.\build.ps1 -Target Android
```

Keep signing material private. To update an installed APK in place, use the original signing key, keep the package name `studio.loopdeck.music`, and increase the version code in `android/AndroidManifest.xml`. A different signing key requires a separate install. Export songs first.
