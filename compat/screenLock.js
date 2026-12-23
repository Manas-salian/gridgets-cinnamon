import Gio from 'gi://Gio';

/** Calls back each time the Cinnamon screensaver unlocks. Returns the unsubscribe function. */
export function onScreenUnlocked(callback) {
    const subscription = Gio.DBus.session.signal_subscribe(
        null, 'org.cinnamon.ScreenSaver', 'ActiveChanged', '/org/cinnamon/ScreenSaver', null,
        Gio.DBusSignalFlags.NONE,
        (_connection, _sender, _path, _interface, _signal, parameters) => {
            const [isActive] = parameters.deepUnpack();
            if (!isActive)
                callback();
        });
    return () => Gio.DBus.session.signal_unsubscribe(subscription);
}
