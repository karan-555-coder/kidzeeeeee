# 🐐 LilGoat · Kids Learning Games

An offline learning game for kids ages 3 to 6. Tara the star guides kids across floating islands: **Mango Garden**, **Banyan Forest** and **Monsoon Harbor**. Along the way they practice counting, comparing and letter sounds. Then they can visit the Learning Hall or play trending brain games in the Play Zone.

Everything is written in **US English** and read aloud in a **US English (en-US) voice**. A dhol-pop background track plays throughout.

**Tech:** React + TypeScript + Phaser 3 + Electron (desktop) + Capacitor (Android / iOS)

## Screenshots

### Adventure Map

<p align="center">
	<img src="docs/screenshots/explore-map.png" alt="LilGoat adventure map with Mango Garden, Banyan Forest and Monsoon Harbor" width="100%" />
</p>

| 🥭 Mango Garden | 🌳 Banyan Forest | 🌧️ Monsoon Harbor |
| --- | --- | --- |
| Count mangoes, add marigolds, take away cookies | Which is more, which is less, line up smallest to biggest | Listen for letters, vowels and picture-letter matching |

### Tiny Stars (ages 3 to 5)

First steps for children who cannot read yet. Every prompt is spoken (tap the 🔊 bar to hear it again), targets are big, nothing is timed, and a wrong tap gives a hint instead of ending the game.

| Game | What kids learn |
| --- | --- |
| 🎉 **ABC Party** | Tap A to Z or 1 to 20 to see and hear each one |
| 🎈 **Letter Balloons** | Hear a letter and pop its balloon (alphabet) |
| ✏️ **Trace It** | Drag the star to write A to Z and 0 to 9 (writing) |
| 🐥 **Count & Pop** | Touch each thing once, then say how many (counting to 10) |
| 🍪 **Snack Math** | Add and take away snacks with pictures (first math) |
| 🚂 **Number Train** | Find the missing number (number order) |

### Play Zone (Gen Z style)

<p align="center">
	<img src="docs/screenshots/play-zone.png" alt="Play Zone with Game of the day and trending games" width="100%" />
</p>

<p align="center">
	<img src="docs/screenshots/game-math-dash.png" alt="Math Dash runner game" width="49%" />
	<img src="docs/screenshots/game-word-detective.png" alt="Word Detective spelling game" width="49%" />
</p>
<p align="center">
	<img src="docs/screenshots/game-number-merge.png" alt="Number Merge sliding puzzle" width="49%" />
	<img src="docs/screenshots/game-color-sort.png" alt="Color Sort tube puzzle" width="49%" />
</p>

| Game | What kids learn |
| --- | --- |
| 🛠️ **Game Maker** 🔥 | Pick a hero, a place, goodies and trouble, then play your own catch or flying game (creating) |
| 🎹 **Vibe Band** 🔥 | Light up boxes to make a looping beat (music) |
| 🔷 **Shape Fit** | Drag every shape into its hole (shapes) |
| 🏃 **Math Dash** 🔥 | Run through the gate with the right answer and grow your crew (adding, taking away) |
| 🔢 **Number Merge** 🔥 | Slide and join numbers to reach 64 (doubling, adding) |
| 🕵️ **Word Detective** 🔥 | Spell the picture word using color clues (spelling, phonics) |
| 🎨 **Color Sort** 🔥 | Sort balls into tubes and hear color names (colors, logic) |
| ✨ **Vibe Match** | Flip cards and find emoji pairs (memory) |
| 🎧 **Beat Bubbles** | Pop neon bubbles on the beat (rhythm) |
| ⚡ **Thunder Flight** | Zap the sky and grab power-ups (focus) |
| 🐹 **Whack-a-Mole** | Tap moles and catch the golden ones (reflexes) |
| 🧱 **Rainbow Blocks** | Turn and drop blocks to make rainbow rows (shapes) |
| 🛺 **Rickshaw Race** | 3D three-lane race: zoom, collect coins, dodge traffic (speed) |

### Learning Hall and Friends

<p align="center">
	<img src="docs/screenshots/learning-hall.png" alt="Learning Hall with five learning modules" width="49%" />
	<img src="docs/screenshots/friends.png" alt="Friends collection page" width="49%" />
</p>

| Letter Sounds | Rhyme Time | Word Island | Phrase Station | Nursery Rhymes |
| --- | --- | --- | --- | --- |
| Find a picture's first letter | Find the word that rhymes | English words from pictures | Everyday English phrases | Fill in the missing word of a rhyme |

## Features

- **Adventure map:** three island worlds, each with 5 levels of 6 to 10 challenges.
- **Rewards:** stars, a level/XP bar, a daily 🔥 streak with a bonus star, and friend pieces that unlock animal companions (🐰🐊🦜).
- **Gen Z UI:** neon aurora backgrounds, glass cards, a top HUD (avatar, level, streak, stars, sound), a bottom tab bar (Home / Tiny / Play / Learn / Friends), filter chips, a "Game of the day" card and an emoji avatar picker.
- **Learning Hall:** five modules with local pictures, three-choice cards, a gentle hint and spoken words.
- **Sound:** an always-on dhol-pop background loop, sound effects and a US English voice. Mute any time with the 🔊 button.

## Privacy

- No accounts, no ads, no chat, no leaderboards, and no personal data collected.
- Progress is saved only on the device (browser local storage).
- All code, pictures and sounds ship with the app. It works fully offline, and the Android app does not ask for internet permission.
- Android and iOS use the system text-to-speech voice. For the best voice on Android, install the **English (United States)** voice in the phone's text-to-speech settings.

## Quick start

Requires Node.js 22+ and npm.

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Checks

```bash
npm run lint              # code lint (oxlint)
npm run build             # TypeScript check + Vite production build
npm run test:learning     # learning content, answers and local images
npm run test:early        # ages 3 to 5 letters, numbers and tracing shapes
npm run test:generators   # random question edge cases
npm run verify:release    # version numbers match across npm, Android and Apple
python scripts/verify-ui.py   # opens every game in a browser (needs `npm run dev` and Python Playwright)
```

## Desktop and mobile builds

The desktop app is packaged with Electron. Mobile apps use Capacitor with the same React and Phaser code. Phones and tablets work upright and sideways: every screen has a layout for both, and the canvas takes the shape of the device (`src/ui/stage.ts`). The layout respects notches and safe areas, and the Android back button steps back inside the game. Supported: Android 7+ (with an up-to-date Android System WebView; the newest emoji pictures need Android 10+) and iOS / iPadOS 15+.

```bash
# Desktop
npm run dev:electron
npm run build:electron:win:x64
npm run build:electron:mac:arm64

# Mobile: build the web app and sync it into the native projects
npm run mobile:sync
npm run mobile:android    # needs Android Studio + JDK 21
npm run mobile:ios        # needs Xcode

# Android APK/AAB on Windows
cd android
./gradlew.bat assembleDebug bundleRelease
```

The Android project is in `android/` and the iOS project is in `ios/App/`. Store releases must be signed with your own certificates.

## Website

`npm run build` writes the whole site to `dist/`. Upload that folder to any static host over HTTPS; there is no server or database. Files in `dist/assets/` have a hash in their name and can be cached for a year. Do not cache `index.html`, or players will not get updates.

## GitHub Actions

- `.github/workflows/verify.yml` runs on pushes to `main` and on pull requests. It covers the audit, lint, build, content tests, a browser playthrough of every game and an offline Android emulator check.
- `.github/workflows/build-artifacts.yml` runs manually or on a `vX.Y.Z` tag. It builds Windows, macOS, Android and iOS packages and publishes a GitHub Release.

```bash
npm run verify:release -- --tag v1.0.5
git tag -a v1.0.5 -m "Release v1.0.5"
git push origin v1.0.5
```

Optional signing needs repository secrets:
- **iOS:** `IOS_CERTIFICATE_BASE64`, `IOS_CERTIFICATE_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_EXPORT_OPTIONS_PLIST_BASE64`
- **Android:** `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`

## Controls

- **Touch or mouse:** tap islands, cards, games and answers.
- **Keyboard:** arrow keys move, Enter confirms, Esc goes back, keys `1` to `4` choose answers.
- **Gamepad:** D-pad selects, A confirms, B goes back.
- **Mobile:** on-screen controls show only the buttons the current game needs.

## Assets and credits

Learning pictures are local [OpenMoji](https://openmoji.org/) SVGs. To download them again:

```bash
npm run assets:learning
```

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [public/assets/openmoji/ATTRIBUTION.md](public/assets/openmoji/ATTRIBUTION.md) for licenses.

## Project structure

- `src/config/`: worlds, learning content, Phaser config.
- `src/scenes/`: map, learning, friends, rewards and all game scenes (`MathDashScene`, `NumberMergeScene`, `WordDetectiveScene`, `ColorSortScene`, `VibeMatchScene`, `BeatBubblesScene`, and more).
- `src/ui/`: the Gen Z design kit (`genz.ts`), game screen helpers (`gameKit.ts`) and the player profile and streak (`profile.ts`).
- `src/audio/`: background music, sound effects and the US English voice.
- `src/store/`: saved progress, stars, friend pieces and sound settings.
- `public/assets/openmoji/`: local learning pictures.
- `electron/`: desktop app main process.
- `scripts/`: asset download and content checks.

---

Made with ❤️ for little learners everywhere 🌎
