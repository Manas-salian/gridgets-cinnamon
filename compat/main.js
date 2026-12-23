/** The parts of Cinnamon's ui/main.js the grid uses, as an ES module. */
const CinnamonMain = imports.ui.main;

export const layoutManager = CinnamonMain.layoutManager;
export const keybindingManager = CinnamonMain.keybindingManager;
export const uiGroup = CinnamonMain.uiGroup;
export const notify = CinnamonMain.notify;

/**
 * Lets an actor receive clicks. An X11 session only passes the stage the input that falls
 * on tracked actors; Wayland picks actors directly and ignores this. Cinnamon untracks the
 * actor by itself when it is destroyed.
 */
export function trackInput(actor) {
    if (!layoutManager.isTrackingChrome(actor))
        layoutManager.addChrome(actor, { doNotAdd: true });
}

/** The part of a monitor no panel covers, on whichever edges the panels sit. */
export function getWorkArea(monitorIndex) {
    const { x, y, width, height } = layoutManager.getWorkAreaForMonitor(monitorIndex);
    return { x, y, width, height };
}
