import Gio from 'gi://Gio';

const PREFERENCES_PROGRAM = 'gridgets-prefs';

/**
 * Opens the preferences window. It runs in a process of its own because it is a GTK 4
 * application and Cinnamon has GTK 3 loaded.
 */
export function launchPreferences(extensionPath) {
    try {
        Gio.Subprocess.new([`${extensionPath}/${PREFERENCES_PROGRAM}`], Gio.SubprocessFlags.NONE);
    } catch (error) {
        console.error('Gridgets: the preferences could not be opened:', error);
    }
}
