import Gdk from 'gi://Gdk?version=4.0';
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { loadSettings } from './compat/settings.js';
import { buildAppearancePage } from './prefs/appearancePage.js';
import { buildWidgetsPage } from './prefs/widgetsPage.js';
import { buildGlobalSettingsPage } from './prefs/globalSettingsPage.js';
import { buildRegionPage } from './prefs/regionPage.js';
import { buildInsightsPage } from './prefs/insightsPage.js';
import { buildShortcutsPage } from './prefs/shortcutsPage.js';

/** Returns a window size that always fits the primary monitor with margins. */
function fitWindowToMonitor() {
    const DEFAULT_W = 800;
    const DEFAULT_H = 600;
    const display = Gdk.Display.get_default();
    if (!display) return { width: DEFAULT_W, height: DEFAULT_H, smallScreen: false };

    const monitors = display.get_monitors();
    if (monitors.get_n_items() === 0) return { width: DEFAULT_W, height: DEFAULT_H, smallScreen: false };

    const monitor = monitors.get_item(0);
    // get_geometry() already reports logical (application) pixels.
    const geometry = monitor.get_geometry();
    const usableWidth = geometry.width;
    const usableHeight = geometry.height;

    return {
        width: Math.min(DEFAULT_W, Math.floor(usableWidth * 0.9)),
        height: Math.min(DEFAULT_H, Math.floor(usableHeight * 0.85)),
        smallScreen: usableWidth < 1100 || usableHeight < 750,
    };
}

function fillPreferencesWindow(window, settings, extensionPath) {
    const { width, height, smallScreen } = fitWindowToMonitor();
    // AdwPreferencesWindow is a breakpoint window: it has NO minimum size
    // of its own, and libadwaita requires width/height-request to be set
    // explicitly (they define the smallest supported size). Without them,
    // Adwaita logs "exceeds AdwBreakpointBin width" on every resize pass.
    const reqWidth = Math.min(width, 800);
    const reqHeight = Math.min(height, 600);
    window.width_request = reqWidth;
    window.height_request = reqHeight;
    window.set_default_size(width, height);
    // On small screens (e.g. nested-shell testing) a fixed-size window is
    // cramped or overflows; fill the monitor instead.
    if (smallScreen)
        window.maximize();
    window.set_search_enabled(false);

    const pages = [
        buildWidgetsPage(window, settings, extensionPath),
        buildAppearancePage(settings),
        buildGlobalSettingsPage(settings),
        buildRegionPage(settings),
        buildInsightsPage(settings),
        buildShortcutsPage(settings),
    ];

    for (const page of pages) {
        window.add(page);
    }
}

const extensionPath = GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0]);
const settings = loadSettings(extensionPath);

// A single instance: opening the preferences again raises the window already up, which
// follows the widget to edit through the settings.
const application = new Adw.Application({
    application_id: 'io.github.rebatnaath.Gridgets',
    flags: Gio.ApplicationFlags.DEFAULT_FLAGS,
});
application.connect('activate', () => {
    let window = application.active_window;
    if (!window) {
        window = new Adw.PreferencesWindow({ application, title: 'Gridgets' });
        fillPreferencesWindow(window, settings, extensionPath);
    }
    window.present();
});
application.run([]);
