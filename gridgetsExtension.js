// This project uses LLMs as a helper (templates, boilerplate, auto-completion, git-push, commit, readme and docs generation)
// while the majority of the code is written and verified by a human.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from './compat/main.js';
import { loadSettings } from './compat/settings.js';
import { lowerDragShield } from './compat/dragShield.js';
import { watchStageFocus } from './compat/stageFocus.js';
import { DesktopGrid } from './desktopGrid/index.js';
import { copyDesktopIcon, cutDesktopIcon, startIconRename } from './desktopGrid/iconActions.js';
import { getSelectedIcon, onSelectionChanged, clearIconSelection } from './desktopIcons/desktopIconWidget.js';
import { clearMoodStoreCache } from './utils/moodStore.js';
import { clearGeocodeCache } from './widgets/weather/weatherCommon.js';
import { clearArtworkCaches } from './widgets/music/artwork.js';
import { clearRssEngines } from './utils/rssEngine.js';
import { clearArticleImageCache } from './utils/articleImage.js';
import { clearLastGoodCaches } from './utils/lastGoodCache.js';
import { clearConnectivityWatch } from './utils/connectivity.js';
import { resetSystemMonitorEngines } from './utils/systemMonitorEngine.js';
import { clearEnsuredDirectories, openPortalSettings } from './utils/widgetUtils.js';
import { findThemePreset } from './utils/themePresets.js';
import { clearMusicPlaybackState } from './widgets/music/playbackState.js';
import { clearMusicPolls, clearMusicRetainedState } from './widgets/music/index.js';
import { clearPlayerControlState } from './widgets/music/mpris.js';
import { screenTimeEngine } from './utils/screenTimeEngine.js';
import { APP_LAUNCHERS_KEY, SHOW_APP_LAUNCHERS_KEY } from './desktopIcons/appLaunchers.js';
import {
    SHOW_DESKTOP_ICONS_KEY,
    SHOW_HIDDEN_DESKTOP_ICONS_KEY,
    startDesktopIconWatch,
    stopDesktopIconWatch,
    syncDesktopIcons,
} from './desktopIcons/desktopIcons.js';

// Nemo draws the desktop icons on Cinnamon. Running both puts two sets of icons on the
// same wallpaper, which is why enabling this warns rather than silently covering Nemo's.
const NEMO_DESKTOP_SCHEMA_ID = 'org.nemo.desktop';
const NEMO_SHOW_ICONS_KEY = 'show-desktop-icons';

// Panels report their size one at a time while the session starts or a panel is edited.
const WORK_AREA_SETTLE_MS = 250;

// Hotkey names are shared by everything running in Cinnamon.
const HOTKEY_PREFIX = 'gridgets-';
const ICON_SHORTCUT_NAMES = Object.freeze([
    'rename-selected-icon',
    'cut-selected-icon',
    'copy-selected-icon',
]);

/** Null when Nemo is not installed: opening a missing schema would abort Cinnamon. */
function openNemoDesktopSettings() {
    const schema = Gio.SettingsSchemaSource.get_default().lookup(NEMO_DESKTOP_SCHEMA_ID, true);
    return schema?.has_key(NEMO_SHOW_ICONS_KEY) ? new Gio.Settings({ settings_schema: schema }) : null;
}

export default class GridgetsExtension {
    constructor(metadata) {
        this.metadata = metadata;
        this.path = metadata.path;
    }

    enable() {
        this._desktopGrids = [];
        this._monitorsChangedId = 0;
        this._settingSignalIds = [];
        this._interfaceSignalId = 0;
        this._accentSignalId = 0;
        this._focusWindowId = 0;
        this._settings = loadSettings(this.path);
        this._interfaceSettings = Gio.Settings.new('org.gnome.desktop.interface');
        this._portalSettings = openPortalSettings();
        this._portalSignalId = 0;
        this._workAreaSettleId = 0;
        this._workAreasSignature = '';
        this._hasIconShortcuts = false;
        this._nemoSettings = openNemoDesktopSettings();
        this._nemoSignalId = 0;

        this._migrateOldThemeSettings();
        this._watchIconSelection();
        this._watchFocusWindow();

        this._settingSignalIds.push(
            this._settings.connect('changed::global-monitor', () => this._rebuildGrids())
        );
        this._settingSignalIds.push(
            this._settings.connect('changed::theme', () => this._rebuildGrids())
        );
        this._settingSignalIds.push(
            this._settings.connect('changed::accent-color-override', () => this._rebuildGrids())
        );
        // Synced before the grids are built so icons are part of the first layout rather
        // than appearing a moment later, and the key is not watched by the grids either:
        // this rebuild is the only rebuild for it.
        this._settingSignalIds.push(
            this._settings.connect(`changed::${SHOW_DESKTOP_ICONS_KEY}`, () => {
                if (this._settings.get_boolean(SHOW_DESKTOP_ICONS_KEY)) {
                    this._warnIfNemoDrawsIcons();
                    syncDesktopIcons(this._settings);
                    startDesktopIconWatch(this._settings);
                } else {
                    stopDesktopIconWatch();
                }
                this._rebuildGrids();
            })
        );

        if (this._settings.get_boolean(SHOW_DESKTOP_ICONS_KEY)) {
            this._warnIfNemoDrawsIcons();
            syncDesktopIcons(this._settings);
            startDesktopIconWatch(this._settings);
        }

        // Watched here for the same reason as SHOW_DESKTOP_ICONS_KEY, and for one more:
        // which entries change is only known once the folder has been read again, so a
        // grid reacting to this key on its own would rebuild before the layout knew.
        this._settingSignalIds.push(
            this._settings.connect(`changed::${SHOW_HIDDEN_DESKTOP_ICONS_KEY}`, () => {
                if (!this._settings.get_boolean(SHOW_DESKTOP_ICONS_KEY))
                    return;
                syncDesktopIcons(this._settings);
                this._rebuildGrids();
            })
        );

        // Same reason as the two keys above: the set of entries is only known once the
        // folder and the chosen launchers have been read again, so the sync happens here
        // and the grids are told to rebuild afterwards rather than reacting on their own.
        for (const key of [SHOW_APP_LAUNCHERS_KEY, APP_LAUNCHERS_KEY]) {
            this._settingSignalIds.push(
                this._settings.connect(`changed::${key}`, () => {
                    if (!this._settings.get_boolean(SHOW_DESKTOP_ICONS_KEY))
                        return;
                    syncDesktopIcons(this._settings);
                    this._rebuildGrids();
                })
            );
        }

        this._screenTimeRelease = screenTimeEngine.acquire();

        this._createAndShowGrids();

        this._monitorsChangedId = Main.layoutManager.connect('monitors-changed', () => {
            this._rebuildGrids();
        });
        this._workAreasChangedId = global.display.connect('workareas-changed', () => {
            this._queueWorkAreaRebuild();
        });
        this._stopWatchingStageFocus = watchStageFocus(() => this._desktopGrids);

        if (this._portalSettings)
            this._portalSignalId = this._portalSettings.connect('changed::color-scheme', () => this._rebuildGrids());
        if (this._nemoSettings) {
            this._nemoSignalId = this._nemoSettings.connect(`changed::${NEMO_SHOW_ICONS_KEY}`, () => {
                this._desktopGrids.forEach(grid => this._syncGridReactivity(grid));
            });
        }

        this._interfaceSignalId = this._interfaceSettings.connect('changed::color-scheme', () => {
            this._rebuildGrids();
        });

        if (this._interfaceSettings.settings_schema.has_key('accent-color')) {
            this._accentSignalId = this._interfaceSettings.connect('changed::accent-color', () => {
                this._rebuildGrids();
            });
        }
    }

    disable() {
        if (this._focusWindowId > 0) {
            global.display.disconnect(this._focusWindowId);
            this._focusWindowId = 0;
        }
        if (this._stopWatchingIconSelection) {
            this._stopWatchingIconSelection();
            this._stopWatchingIconSelection = null;
        }
        this._removeIconShortcuts();
        if (this._monitorsChangedId > 0) {
            Main.layoutManager.disconnect(this._monitorsChangedId);
            this._monitorsChangedId = 0;
        }
        if (this._workAreasChangedId) {
            global.display.disconnect(this._workAreasChangedId);
            this._workAreasChangedId = 0;
        }
        if (this._workAreaSettleId) {
            GLib.Source.remove(this._workAreaSettleId);
            this._workAreaSettleId = 0;
        }
        if (this._stopWatchingStageFocus) {
            global.stage.set_key_focus(null);
            this._stopWatchingStageFocus();
            this._stopWatchingStageFocus = null;
        }
        if (this._portalSignalId) {
            this._portalSettings.disconnect(this._portalSignalId);
            this._portalSignalId = 0;
        }
        this._portalSettings = null;
        if (this._nemoSignalId) {
            this._nemoSettings.disconnect(this._nemoSignalId);
            this._nemoSignalId = 0;
        }
        this._nemoSettings = null;
        if (this._interfaceSettings && this._interfaceSignalId > 0) {
            this._interfaceSettings.disconnect(this._interfaceSignalId);
            this._interfaceSignalId = 0;
        }
        if (this._interfaceSettings && this._accentSignalId > 0) {
            this._interfaceSettings.disconnect(this._accentSignalId);
            this._accentSignalId = 0;
        }
        this._interfaceSettings = null;
        if (this._settings && this._settingSignalIds.length > 0) {
            this._settingSignalIds.forEach(id => this._settings.disconnect(id));
            this._settingSignalIds = [];
        }
        this._settings = null;

        stopDesktopIconWatch();
        this._removeAllGrids();
        lowerDragShield();
        if (this._screenTimeRelease) {
            this._screenTimeRelease();
            this._screenTimeRelease = null;
        }
        clearMoodStoreCache();
        clearGeocodeCache();
        clearArtworkCaches();
        clearRssEngines();
        clearArticleImageCache();
        clearLastGoodCaches();
        clearConnectivityWatch();
        resetSystemMonitorEngines();
        clearMusicPlaybackState();
        clearMusicPolls();
        clearMusicRetainedState();
        clearPlayerControlState();
        clearEnsuredDirectories();
    }

    _migrateOldThemeSettings() {
        const currentTheme = this._settings.get_string('theme');
        if (!currentTheme || !findThemePreset(currentTheme))
            this._settings.set_string('theme', 'adwaita');
    }

    /**
     * Binds the three desktop-icon shortcuts for exactly as long as one of them is
     * selected.
     *
     * A global hotkey rather than a key handler on the grid: the grid only sees a key
     * press while something inside it holds focus, and a desktop icon never does.
     *
     * Muffin holds an accelerator away from every other application for as long as a
     * binding for it exists, so leaving them registered permanently would take Ctrl+X,
     * Ctrl+C and F2 out of the file manager and out of every text field for as long as the
     * extension is enabled. Registering on selection gives them up again the moment the
     * selection goes.
     */
    _watchIconSelection() {
        this._stopWatchingIconSelection = onSelectionChanged(selection => {
            if (selection)
                this._addIconShortcuts();
            else
                this._removeIconShortcuts();
        });
    }

    /**
     * Drops the desktop icon selection when a window takes focus.
     *
     * A file manager keeps its own selection, so an icon left lit here after the user has
     * moved on to a window is the one selection that is stale: the shortcuts stay bound to
     * it and nothing on screen says it is no longer what the next keystroke will act on.
     */
    _watchFocusWindow() {
        this._focusWindowId = global.display.connect('notify::focus-window', () => {
            clearIconSelection();
        });
    }

    _addIconShortcuts() {
        if (this._hasIconShortcuts)
            return;
        this._hasIconShortcuts = true;
        const actions = {
            'rename-selected-icon': (grid, node, widgetData) => startIconRename(grid, node, widgetData),
            'cut-selected-icon': (_grid, node, widgetData) => cutDesktopIcon(node, widgetData),
            'copy-selected-icon': (_grid, node, widgetData) => copyDesktopIcon(node, widgetData),
        };
        for (const name of ICON_SHORTCUT_NAMES) {
            const bindings = this._settings.get_strv(name).filter(binding => binding);
            if (bindings.length > 0) {
                Main.keybindingManager.addHotKeyArray(`${HOTKEY_PREFIX}${name}`, bindings,
                    () => this._actOnSelectedIcon(actions[name]));
            }
        }
    }

    _removeIconShortcuts() {
        if (!this._hasIconShortcuts)
            return;
        this._hasIconShortcuts = false;
        for (const name of ICON_SHORTCUT_NAMES)
            Main.keybindingManager.removeHotKey(`${HOTKEY_PREFIX}${name}`);
    }

    /** Runs an action on the selected icon. Only reachable while the bindings are held. */
    _actOnSelectedIcon(action) {
        const selection = getSelectedIcon();
        if (!selection)
            return;
        action(selection.grid, selection.actor, selection.widgetData);
    }

    _nemoDrawsIcons() {
        return Boolean(this._nemoSettings?.get_boolean(NEMO_SHOW_ICONS_KEY));
    }

    _warnIfNemoDrawsIcons() {
        if (this._nemoDrawsIcons()) {
            Main.notify('Two sets of desktop icons',
                'Nemo is drawing desktop icons too. Turn its icons off in System Settings, Desktop.');
        }
    }

    /**
     * Decides who gets clicks on the empty desktop. While Nemo shows its icons they lie
     * under the grid, so the grid lets everything but the widgets through. Otherwise the
     * grid takes those clicks and offers its own desktop menu.
     */
    _syncGridReactivity(grid) {
        grid.reactive = this._settings.get_boolean(SHOW_DESKTOP_ICONS_KEY) || !this._nemoDrawsIcons();
        if (grid.reactive)
            Main.trackInput(grid);
        else
            Main.layoutManager.untrackChrome(grid);
    }

    _spawnGrid(monitorIndex) {
        const grid = new DesktopGrid(this.path, this._settings, this.metadata, monitorIndex, this._interfaceSettings);
        // The desklet layer is above the wallpaper and Nemo's icons and below every window,
        // and it is the one layer Cinnamon keeps from taking clicks meant for a window on
        // X11. Index 0 leaves the user's own desklets on top.
        global.desklet_container.insert_child_at_index(grid, 0);
        this._syncGridReactivity(grid);
        this._desktopGrids.push(grid);
    }

    _describeWorkAreas() {
        return JSON.stringify(Main.layoutManager.monitors.map((_monitor, index) => Main.getWorkArea(index)));
    }

    /** Refits the grids after a panel appears, moves or is resized. */
    _queueWorkAreaRebuild() {
        if (this._workAreaSettleId)
            GLib.Source.remove(this._workAreaSettleId);
        this._workAreaSettleId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, WORK_AREA_SETTLE_MS, () => {
            this._workAreaSettleId = 0;
            // The signal also fires for windows and workspaces that change nothing here.
            if (this._describeWorkAreas() !== this._workAreasSignature)
                this._rebuildGrids();
            return GLib.SOURCE_REMOVE;
        });
    }

    _createAndShowGrids() {
        if (this._desktopGrids.length > 0)
            return;
        this._workAreasSignature = this._describeWorkAreas();

        const settings = this._settings;
        const monitorMode = settings.get_string('global-monitor') || 'primary';
        const nMonitors = global.display.get_n_monitors();

        if (nMonitors === 0) {
            this._spawnGrid(null);
            return;
        }

        if (monitorMode === 'each' && nMonitors > 1) {
            for (let i = 0; i < nMonitors; i++)
                this._spawnGrid(i);
        } else if (monitorMode === 'primary') {
            this._spawnGrid(global.display.get_primary_monitor());
        } else if (monitorMode === 'all') {
            this._spawnGrid(null);
        } else {
            const targetIdx = parseInt(monitorMode, 10);
            const primaryIdx = global.display.get_primary_monitor();
            const validIdx = (!isNaN(targetIdx) && targetIdx >= 0 && targetIdx < nMonitors) ? targetIdx : primaryIdx;
            this._spawnGrid(validIdx);
        }
    }

    _removeAllGrids() {
        this._desktopGrids.forEach(grid => grid.destroy());
        this._desktopGrids = [];
    }

    _rebuildGrids() {
        this._removeAllGrids();
        this._createAndShowGrids();
    }
}
