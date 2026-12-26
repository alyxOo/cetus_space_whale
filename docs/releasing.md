# Releasing

One game, five places where it can run. The sources in `src/` are the same for all of them.

| Where   | What people get                                    | Who builds it                                                   |
| ------- | -------------------------------------------------- | --------------------------------------------------------------- |
| Web     | https://alyxoo.github.io/cetus_space_whale/        | you, with `npm run build`. GitHub Pages shows what is on `main` |
| Linux   | `.deb` and `.AppImage`                             | GitHub, from `apps/desktop`                                     |
| Windows | an installer and a portable `.exe`                 | GitHub, from `apps/desktop`                                     |
| macOS   | a `.dmg` each for Apple and Intel processors       | GitHub, from `apps/desktop`                                     |
| Android | an `.apk` to install and an `.aab` for Google Play | GitHub, from `apps/android`                                     |

The desktop apps are a window of Chromium ([Electron](https://www.electronjs.org)), so the game looks and runs the same everywhere. The Android app is a full screen page inside of a small Java app.
Both carry the whole game inside, never go online and keep the progress on the device. A save file moves it from one to the other.

## A new version

1. Raise `version` in `package.json`. All apps read it there.
2. `npm run build`, commit and push to `main`. The web version is online a minute later.
3. On GitHub open **Actions**, choose **release** and press **Run workflow**. That builds all apps, starts each of them on a real machine of its kind (Android in an emulator) and plays for half a minute. The Mac that GitHub lends has no graphics, so there the app only starts and quits, and somebody with a Mac should have a look at it. It takes about ten minutes and publishes nothing. The apps and pictures of them lie at the bottom of the page of that run. If one of them fails, **Re-run failed jobs** tries only that one again. At the end of 2026 GitHub often had no Mac to spare, and the job for it gave up after 15 minutes without having done anything.
4. If you like them, give the version a tag:

   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```

   Or do the same without a terminal: **Releases**, **Draft a new release**, type `v0.1.0` as a new tag, and press **Publish release**.

   All apps are built and tried again, and then the version stands under **Releases** for everybody, with all files. If one of the apps fails, nothing is released. Only the Mac may be missing: then **Re-run failed jobs** adds its apps later.

5. Which file is for whom stands on the page of the release already, it comes from [release-page.md](release-page.md). Press the pencil there to write what is new.

## Keys

Nothing here is needed for the web, Linux and Windows. Keys go into the repository settings under **Secrets and variables**, **Actions**, never into the code.

### Android

Android only installs apps that are signed, and an update only if it carries the same signature as the version before. So make a key once and keep it for good. Without it there is only a trial version, which has a new signature every time.

```bash
keytool -genkeypair -v -keystore cetus.keystore -alias cetus -keyalg RSA -keysize 4096 -validity 20000
base64 -w0 cetus.keystore > cetus.keystore.txt
```

| Secret                 | What                                |
| ---------------------- | ----------------------------------- |
| `ANDROID_KEY`          | what stands in `cetus.keystore.txt` |
| `ANDROID_KEY_PASSWORD` | the password you gave to `keytool`  |

Delete the text file afterwards. Keep `cetus.keystore` and its password in a safe place outside of this repository, for example beside your other backups.

### macOS

Without a certificate a Mac refuses to open the app at first. People have to try once, then open **System Settings**, **Privacy & Security** and press **Open Anyway**.
To spare them that you need the Apple Developer Program for 99 dollars a year, and there a certificate of the kind Developer ID Application, exported as a `.p12` file.

| Secret                       | What                                                        |
| ---------------------------- | ----------------------------------------------------------- |
| `APPLE_CERTIFICATE`          | the `.p12` file, `base64 -w0 certificate.p12`               |
| `APPLE_CERTIFICATE_PASSWORD` | its password                                                |
| `APPLE_ID`                   | the mail address of your Apple account                      |
| `APPLE_APP_PASSWORD`         | an app-specific password from https://account.apple.com     |
| `APPLE_TEAM_ID`              | the ten characters that Apple shows on your membership page |

### Windows

The installer is not signed, so Windows shows a blue warning: **More info**, **Run anyway**. A certificate against that costs money every year. If you get one, hand it to electron-builder in `release.yml` the way it is done for macOS.

## Good to know for the people who download it

- **Ubuntu, Debian**: take the `.deb`. It puts the game into the menu and keeps the sandbox of Chromium. The AppImage starts there as well, but Ubuntu 24.04 and newer do not let it use that sandbox, so it switches it off by itself.
- **Android**: whoever installs the `.apk` by hand has to allow it for the browser once. It needs Android 10 or newer.

## Google Play

An account costs 25 dollars once. New personal accounts have to let at least 12 people test the app for 14 days in a row before it may be published ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)).
Upload the `.aab` file from the release. Google then signs what people download itself, and your key only proves that an upload comes from you.
The form about data is short: the app has no permission to go online and collects nothing.

## On your own computer

You need the same as for the game itself, see the [README](../README.md).

```bash
npm run build:apps              # apps/web, the game as the apps carry it
cd apps/desktop
npm ci
npm start                       # the desktop app without packing it
npm run pack                    # packages for the system you are on, in apps/desktop/dist
cd ../trial && npm ci
node desktop.mjs pictures       # starts the packed app and plays
```

For Android open `apps/android` in Android Studio after `npm run build:apps`, or use Gradle 9.6 with `gradle installDebug` while a phone is connected.
