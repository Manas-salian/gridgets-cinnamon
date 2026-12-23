# Gridgets - Cinnamon Desktop Widgets

<!-- ![Gridgets Showcase](github/showcase.png) -->


| ![](github/showcase1.png) | ![](github/showcase2.png) | 
| :---: | :---: |

Gridgets is a Cinnamon extension that puts widgets on your desktop on a responsive grid.
Add a clock, weather, notes, music, a system monitor or an image, then move, resize and
style each one on its own. It is a port of the GNOME Shell extension of the same name, and
is developed against Cinnamon 6.8 on Linux Mint, in both the X11 and the Wayland session.

<!-- ## User Guide

For a detailed walkthrough of all widgets, customization options, and desktop interactions, see the [User Guide](github/user-guide/README.md). -->

> [!NOTE]
> This is a fork of [rebatnaath/gridgets](https://github.com/rebatnaath/gridgets), which
> designed and built the widgets for GNOME Shell. Use the original on GNOME: this version
> runs only on Cinnamon. Like the original, the port was written with heavy LLM assistance.
>
> Not tested yet: several monitors and HiDPI scaling. Reports are welcome.

## Features

Widgets sit on a 60-column grid, snap to the cell you drop them on, and resize from the
corner handle. Each one keeps its own colours, fonts, corner radius and size, and
follows the system light and dark theme. Show the grid on one monitor or on all of them.

29 widgets ship with it: weather, time, calendar, music, system monitor, notes,
clipboard, pomodoro, tasks, GitHub, RSS, mood and images.

The right-click menu carries **Small**, **Medium** and **Large** presets. **Show Desktop
Icons** draws your desktop folder on the grid alongside the widgets, so a file added there
shows up on the desktop.

> [!IMPORTANT]
> **Nemo and desktop icons**
>
> Nemo draws the desktop icons on Cinnamon. While it does, the grid lets clicks on the
> empty desktop through, so Nemo's icons and its right-click menu keep working. Reach the
> Gridgets preferences by right-clicking a widget, or from **System Settings >
> Extensions**. A widget covers any icon beneath it.
>
> Gridgets can draw the icons itself instead: turn Nemo's off in **System Settings >
> Desktop**, then turn on **Show Desktop Icons** on the **Desktop** page of the Gridgets
> preferences. Every file and folder in your desktop folder then sits on the grid like any
> other widget, and right-clicking the empty desktop opens the Gridgets menu. **Show
> Application Launchers** adds entries from your application menu.

## Widget Requirements

Most widgets need nothing beyond Cinnamon. A few read data from another application:

| Widget | Needs | If missing |
| --- | --- | --- |
| Weather, Solar Schedule | GNOME Weather | cannot be added |
| World Clock | a city saved in GNOME Weather or GNOME Clocks | no cities to pick from |
| Calendar grid (event dots) | Evolution Data Server | adds fine, no events shown |

A widget that cannot be added is greyed out in the store with a tooltip saying what to
install.

## Known Limitations

**Music and browsers.** A browser registers itself as an MPRIS player and publishes
`MetadataChanged` for whatever it considers active. Most browsers do not implement `Next`
and `Previous`, so the skip buttons do nothing while the browser is the active player.
Hovering a video preview makes the browser publish that preview's metadata, which can
replace the playing track in the widget until real playback metadata arrives again.

**Flatpak-only GNOME Weather.** Gridgets looks for the executable on `PATH`, so a
Flatpak install is not found.

## Installation

1. Install what the preferences window needs. It is a GTK 4 application, separate from
   Cinnamon itself:
   ```bash
   sudo apt install gjs gir1.2-adw-1 libglib2.0-bin
   ```
2. Download the project and install the extension for your user:
   ```bash
   git clone https://github.com/Manas-salian/gridgets-cinnamon.git
   cd gridgets-cinnamon
   ./install.sh
   ```
3. Open **System Settings > Extensions**, select **Gridgets** and press **+** to turn it on.

Run `./install.sh` again to update. Log out and back in afterwards, because Cinnamon keeps
the old code loaded until then. Settings and widget data are kept.

To uninstall, remove Gridgets from the same Extensions page.

## Configuration

Click the gear icon next to Gridgets in **System Settings > Extensions**, or right-click a
widget and choose **Gridgets Preferences...**.

## Links

- [Changelog](CHANGELOG.md) - what changed in each release.
- [Contributing guide](CONTRIBUTING.md) - read it before opening an issue or pull request.
- [GPL-3.0 licence](LICENSE).

Thanks to [rebatnaath](https://github.com/rebatnaath) for creating Gridgets, and to
everyone who has contributed to it through code, bug reports and
suggestions.
