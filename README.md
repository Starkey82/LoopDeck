# Loopdeck

Build a beat, layer chords over it, and turn a one-bar idea into a song. Loopdeck runs offline on Windows and Android. The same editor also runs in a browser.

**[Download for Windows x64](https://github.com/Starkey82/LoopDeck/releases/latest/download/Loopdeck-Windows-x64.exe)** · **[Download for Android](https://github.com/Starkey82/LoopDeck/releases/latest/download/Loopdeck-Android.apk)** · [Release notes and checksums](https://github.com/Starkey82/LoopDeck/releases/latest)

![Loopdeck on Windows with the demo song, transport controls, Note Highway and six color-coded instrument tracks](docs/screenshots/desktop.png)

## Install and play

- **Windows** — Save `Loopdeck-Windows-x64.exe` and run it directly. It uses .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. The executable is unsigned, so Windows may display a publisher warning.
- **Android** — Open `Loopdeck-Android.apk` in your file manager on Android 8 or newer. Android may ask for permission to install from that app. Use an up-to-date Android System WebView. To update, install the new APK over your existing copy.

Press **Play** to hear **Loopdeck Demo**. The colored notes on **Note Highway** reach the rings as each instrument plays. The speed menu changes how fast the notes move on screen. **Tempo** changes how fast the music plays. Collapse the highway to give the editor more space.

## Play a Beatles preset

Open **My Songs → The Beatles** or use the **Song** menu. Pick **Here Comes the Sun**, **Let It Be**, **Come Together**, **Hey Jude** or **Twist and Shout**. The selection follows [Official Charts’ UK streaming ranking](https://www.officialcharts.com/chart-news/the-official-top-40-most-streamed-the-beatles-songs-in-the-uk-revealed/). Each preset is an editable 8- or 12-bar instrumental arrangement made with Loopdeck sounds. No Beatles recordings or vocals are included.

Try **Come Together** and press **Play**. The bass track opens in the piano roll. Tap **S** on that track to hear the riff by itself, then tap **S** again to bring the band back. Change a note and use **Save As** to name your remix. You can reopen the original preset any time.

## Make your first loop

### 1. Program a beat

Choose **New Song**, give it a name and select **Create**. Leave the tempo at **120 BPM** and the playback mode at **One bar**. Each row is an instrument and each column is one sixteenth note. Tap the following pads to build a simple dance beat.

| Track | Steps to turn on | What to listen for |
| --- | --- | --- |
| Kick | 1, 5, 9, 13 | A steady pulse on every beat |
| Snare | 5, 13 | A backbeat on beats two and four |
| Hi-Hat | 3, 7, 11, 15 | A short hit between the kicks |

Press **Play** and leave **Repeat** on. Tap a lit pad to remove a hit. Try a little **Swing** to delay every other step. Use **M** to mute a track or **S** to hear it solo.

### 2. Add a melody or a chord

Select **Synth** and scroll to **Piano Roll**. Tap a key on the left to hear the pitch. Tap cells on the same row to repeat a note, or stack notes in one column to play a chord. Try **C4**, **D#4** and **G4** together on step 1. Add **F4** on step 6 and **G4** on step 11.

![A six-track pattern with the Synth row selected and purple chords in the piano roll](docs/screenshots/editor.png)

### 3. Shape the sound

Choose **Instrument** for the selected track. **Pad note** sets its base pitch. **Tone** changes brightness, and **Decay** changes how long the sound rings out. Use **Audition** to listen before selecting **Apply**.

To play a recording, choose **Add track**, change **Sound** to **Sample**, pick an audio file, then choose **Audition** and **Add**.

<img src="docs/screenshots/instrument.png" width="620" alt="Edit instrument dialog with Synth selected, a C4 pad note and sliders for tone, decay and volume">

### 4. Turn the loop into a song

Press the overlapping squares beside **Pattern 01** to duplicate it. In **Pattern 02**, add a clap on step 16 as a pickup into the next bar. Switch **One bar** to **Full song**, select **Pattern 01** and press **Play** to hear both bars in order. Use **+ New pattern** in the pattern menu for a blank bar.

## On a phone

Use **1–8** and **9–16** to switch between the two halves of the bar. The sequencer and piano roll follow the same selection. Tap **Mixer** to reveal the per-track volume, mute and solo controls. Tap it again to return to the pads.

<p align="center">
  <img src="docs/screenshots/android.png" width="40%" alt="Loopdeck on Android showing playback controls and the Note Highway">
  <img src="docs/screenshots/android-steps.png" width="40%" alt="Android with the highway collapsed and the first eight steps ready to edit">
</p>

## Save, transfer and export

**Save** stores a checkpoint in **My Songs**. Edits after that checkpoint are autosaved as a draft. Choose **Revert** to discard the draft and restore the last checkpoint, or **Save As** to keep a different version.

<img src="docs/screenshots/library.png" width="690" alt="My Songs with two saved songs, the original presets and five Beatles arrangements with Here Comes the Sun selected">

| What you want | What to do |
| --- | --- |
| Move a song between the site, Windows or Android | Open the song, choose **My Songs → Export JSON**, transfer the file, then use **My Songs → Import JSON** on the other device. The project includes embedded samples. |
| Share a recording | Pick **One bar** for a loop or **Full song** for the entire arrangement. Choose **Export WAV** and save the file. The recording uses mono, 44.1 kHz, 16-bit PCM. |
| Protect your work | Keep a JSON backup before uninstalling, clearing browser data or switching devices. Each app and browser has its own local library. |

### Windows shortcuts

| Keys | Action |
| --- | --- |
| Space | Play or pause |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save a copy |
| Ctrl+O | Import a JSON project |
| Ctrl+E | Export WAV |

## Build from source

The [shared editor](web/) contains the Web Audio engine, song library and interface. The [Windows host](windows/) uses C# and WebView2. The [Android host](android/) uses Java and Android System WebView. The [original web editor](https://github.com/Starkey82/LoopDeck/tree/fab1da7f60c0fe9f2c21c038d2e2e4e8a7bdeda2/web) is preserved in the Git history.

Run the following commands in Windows PowerShell at the repository root. Output goes to `build/`.

### Windows

Use the 64-bit .NET Framework 4.8 compiler. The build script downloads Microsoft.Web.WebView2 1.0.3537.50 from NuGet, checks its SHA-256, then embeds the SDK's managed libraries, native loader, and license. For an offline build, supply `-WebViewSDK` with a path to an unpacked copy of that package.

```powershell
.\build.ps1 -Target Windows
```

To run the integration harness, add `-TestApp` and launch `build\StudioTest.exe` from an empty temporary directory. It uses an isolated test profile, mutes its renderer, writes screenshots and test files in the current directory, and exits. Look for PASS at the end of `test.txt`. The harness redirects save destinations to its temporary directory.

### Android

Install JDK 17, Android platform 35 and Android build tools 35.0.0. Set `JAVA_HOME` and `ANDROID_HOME` to the JDK and Android SDK directories. Supply `LOOPDECK_KEY` as the absolute path to a PKCS12 keystore with one signing identity. Set `LOOPDECK_PASSWORD` for this process to the keystore password. The same password should protect the private key.

```powershell
.\build.ps1 -Target Android
```

Keep the keystore and password private. Use the same signing key and package name for in-place Android updates.

### Release versioning

Set [VERSION](VERSION) to `YYYY.MM.DD.N` before building. The first release on December 18, 2026 is `2026.12.18.1`. Another release that day is `2026.12.18.2`. Reset the last number to 1 on a new day. The build script validates the date and the daily number (1–999), stamps both apps and generates the Android version code.

Use the version as the GitHub release tag with a leading `v`. Publish the EXE and APK as `Loopdeck-Windows-x64.exe` and `Loopdeck-Android.apk` so the website and README always download the latest release.
