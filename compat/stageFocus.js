import Cinnamon from 'gi://Cinnamon';

/**
 * Gives the stage keyboard input while something inside one of `getRoots()` has key focus.
 *
 * Cinnamon leaves the keyboard with the focused window until the stage asks for it, so
 * without this a text field on the desktop shows a caret and receives no keys. Returns a
 * function that stops watching.
 */
export function watchStageFocus(getRoots) {
    let isHoldingFocus = false;
    const signalId = global.stage.connect('notify::key-focus', () => {
        const focus = global.stage.get_key_focus();
        const isOurs = Boolean(focus) && getRoots().some(root => root.contains(focus));
        if (isOurs && global.stage_input_mode === Cinnamon.StageInputMode.NORMAL) {
            isHoldingFocus = true;
            global.stage_input_mode = Cinnamon.StageInputMode.FOCUSED;
        } else if (!isOurs && isHoldingFocus) {
            isHoldingFocus = false;
            if (global.stage_input_mode === Cinnamon.StageInputMode.FOCUSED)
                global.stage_input_mode = Cinnamon.StageInputMode.NORMAL;
        }
    });
    return () => global.stage.disconnect(signalId);
}
