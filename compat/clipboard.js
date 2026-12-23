import Gio from 'gi://Gio';
import Meta from 'gi://Meta';

/**
 * Reads the clipboard as one mimetype, which Cinnamon's St.Clipboard cannot do for
 * anything but text. `callback` receives a Uint8Array, or null when it holds no such data.
 */
export function readClipboardContent(mimetype, callback) {
    const selection = global.display.get_selection();
    const type = Meta.SelectionType.SELECTION_CLIPBOARD;
    if (!selection.get_mimetypes(type).includes(mimetype)) {
        callback(null);
        return;
    }

    const stream = Gio.MemoryOutputStream.new_resizable();
    selection.transfer_async(type, mimetype, -1, stream, null, (_selection, result) => {
        let content = null;
        try {
            selection.transfer_finish(result);
            stream.close(null);
            content = stream.steal_as_bytes().toArray();
        } catch (error) {
            console.error(`Gridgets: the clipboard could not be read as ${mimetype}:`, error);
        }
        callback(content);
    });
}
