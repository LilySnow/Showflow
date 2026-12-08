# Installing Showflow

No technical knowledge needed. It takes about five minutes.

## 1. Download

Go to the **[Releases page](https://github.com/LilySnow/showflow/releases/latest)**
and, under **Assets**, click:

- **Mac:** the file ending in **`-mac.dmg`** (works on all Macs, old and new)
- **Windows:** the file ending in **`-windows.exe`**

## 2a. Install on a Mac

1. Open the downloaded `.dmg` file (it's in your **Downloads** folder).
2. In the window that appears, **drag the Showflow icon onto the Applications folder**.
3. Open **Applications** and double-click **Showflow**.

**The first time, your Mac shows a warning** such as *"Showflow" Not Opened* or
*Apple could not verify "Showflow" is free of malware*. That's because Showflow
is a free community project and isn't registered with Apple (yet). To open it:

1. Click **Done** (not "Move to Trash").
2. Open **System Settings → Privacy & Security**.
3. Scroll down. Next to *"Showflow" was blocked*, click **Open Anyway**.
4. Enter your Mac password, then click **Open Anyway** once more.

You only have to do this once. After that, Showflow opens like any other app.

> **If the Mac says Showflow "is damaged and can't be opened"**: this can
> happen with downloaded apps that aren't registered with Apple. Ask someone
> to open **Terminal** (in Applications → Utilities), paste this line and
> press Enter, then open Showflow again:
>
> ```
> xattr -dr com.apple.quarantine /Applications/Showflow.app
> ```

## 2b. Install on Windows

1. Double-click the downloaded `.exe` file.
2. If a blue window says **"Windows protected your PC"**: click **More info**,
   then **Run anyway**. (Same reason as on the Mac: the app isn't registered
   with Microsoft yet.)
3. Follow the installer: **Next → Install → Finish**.
4. Showflow is now in the **Start menu** and on the **desktop**.

## 3. Connect the projector

Plug in the projector or TV. Your computer must use it as a **second screen**,
not a copy of your own screen:

- **Mac:** System Settings → Displays. Under *Use as*, choose **Extended
  display** (not *Mirror*).
- **Windows:** press **Windows key + P** and choose **Extend**.

In Showflow, click the menu next to **Audience** at the top and pick the
projector. Click **Audience** to switch it on. Do the same with **Stage** for a
screen facing the band, if you have one.

## 4. Use the team's shared folder (Google Drive)

If your team keeps its songs on Google Drive:

1. Install **[Google Drive for desktop](https://www.google.com/drive/download/)**
   and sign in.
2. In Showflow, click **Folder…** (next to *Songs*) and choose the team's
   **Showflow** folder in Google Drive.

**On the computer used during the service**, also do this once, so everything
works even without internet: open Google Drive's settings (the Drive icon in
the menu bar or taskbar → ⚙ → Preferences) and choose **Mirror files**. Or
right-click the Showflow folder → **Offline access → Available offline**.

## Updating

Download the new version from the Releases page and install it the same way.
Your songs, playlists and settings are kept.

## Removing Showflow

- **Mac:** drag Showflow from Applications to the Trash.
- **Windows:** Settings → Apps → Showflow → Uninstall.

Your songs, playlists and media stay in the Showflow folder (in your Documents, or on Google Drive).

## Questions or problems?

Open an issue on the
[project page](https://github.com/LilySnow/showflow/issues), or ask the person
who sent you this link.
