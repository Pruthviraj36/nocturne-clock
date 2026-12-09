<div align="center">

# Nocturne

**A mechanical flip clock for your GNOME lock screen.**

Pure black, big flip cards, and a 3D leaf that falls under gravity and bounces as it lands.

![Nocturne on a 1920×1080 lock screen, showing 9:41 PM](docs/images/lockscreen-12h.png)

![GNOME Shell 50](https://img.shields.io/badge/GNOME%20Shell-50-4a86cf?logo=gnome&logoColor=white)
![License: GPL-2.0-or-later](https://img.shields.io/badge/license-GPL--2.0--or--later-blue)

</div>

## The flip

<p align="center">
  <img src="docs/images/flip.gif" alt="One card flipping from 41 to 42" width="300">
</p>

![Six frames of the flip, from 41 to 42](docs/images/flip-sequence.png)

The leaf starts from rest, speeds up as it falls and rebounds a few degrees off the stop. It is drawn with a real perspective projection around the hinge.

## 24-hour clock

Nocturne follows your system clock format. Switch to 24-hour in **Settings → System → Date & Time** and the clock updates on its own.

![Nocturne in 24-hour mode, showing 23:58](docs/images/lockscreen-24h.png)

## Features

- **Native.** The clock is drawn with Cairo inside GNOME Shell. It needs no web view or extra process.
- **Follows your settings.** 12-hour mode shows AM/PM and no leading zero; 24-hour mode shows a leading zero.
- **Keeps time correctly.** Each card flips on its own boundary. After suspend, NTP or time-zone changes, the clock jumps straight to the right time without flipping.
- **Works on every monitor.** Only the primary monitor fades out when the password prompt opens.
- **Costs nothing when unlocked.** The clock and its timers are removed as soon as you unlock.
- **Leaves the login screen alone.** Only the in-session lock screen changes, not GDM.

## Install

### From extensions.gnome.org

Search for **Nocturne** in the *Extension Manager* app or on [extensions.gnome.org](https://extensions.gnome.org).

### From source

```bash
git clone https://github.com/pruthviraj36/nocturne-clock.git
cd nocturne-clock
./install.sh
```

On Wayland, log out and back in, then enable it:

```bash
gnome-extensions enable nocturne-clock@pruthviraj36
```

To try it, lock the screen with **Super + L**. Click or press any key to bring up the password prompt.

## Configuration

Two options live in `nocturne-clock@pruthviraj36/lib/config.js`:

| Option              | Default | What it does                                                                                    |
| ------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `showSeconds`       | `true`  | Shows a third, smaller card for seconds.                                                         |
| `showNotifications` | `false` | Shows the stock notifications and media controls. They are hidden because they overlap the cards. |

Every visual proportion and the flip timing are in `lib/design.js`.

## How it works

`extension.js` wraps `Main.screenShield._ensureUnlockDialog`, because GNOME Shell builds a new `UnlockDialog` each time the screen locks. It hands each dialog to `lib/lockscreen.js`, which:

- hides the blurred wallpaper and the stock clock,
- adds a black layer with the flip cards on each monitor,
- follows the dialog's own fade so the password prompt works as usual.

`metadata.json` declares the `unlock-dialog` session mode so the extension stays active while the screen is locked.

The flip is drawn by `lib/draw.js` from vector outlines. It does not use Clutter's `rotation_angle_x`, because the stage camera is too close and would enlarge the falling leaf about 1.85 times. `lib/draw.js` uses its own camera distance (`DESIGN.CAMERA`) instead.

## Development

```bash
npm test                 # logic tests (Node)
./tools/screenshots.sh   # regenerate the README images (gjs + ImageMagick)
./pack.sh                # build dist/nocturne-clock@pruthviraj36.shell-extension.zip
gjs -m tools/preview.js out/   # contact sheets for tuning the design
```

To debug, watch the GNOME Shell log while you lock and unlock:

```bash
journalctl -f -o cat /usr/bin/gnome-shell
```

## License

Nocturne is free software under the [GNU General Public License v2.0 or later](LICENSE).

The digits are outlines of the **Oswald** typeface (weight 530, stretched 3.3%). Oswald is licensed under the SIL Open Font License 1.1; see [`LICENSE-Oswald-OFL.txt`](nocturne-clock@pruthviraj36/LICENSE-Oswald-OFL.txt). To regenerate them:

```bash
python3 tools/gen-glyphs.py Oswald-VF.ttf > nocturne-clock@pruthviraj36/lib/glyphs.js
```
