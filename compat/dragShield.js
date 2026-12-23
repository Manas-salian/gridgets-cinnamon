import Clutter from 'gi://Clutter';
import { uiGroup } from './main.js';

let shield = null;

/**
 * Covers the screen while a widget is dragged or resized.
 *
 * On Wayland an event over an application window goes to that window and never reaches the
 * stage, so a pointer that outruns the widget would lose the drag. That includes the
 * desktop itself, which is a window belonging to Nemo. With this in front, every event
 * lands on the stage until the drag ends.
 */
export function raiseDragShield() {
    if (shield)
        return;
    shield = new Clutter.Actor({
        reactive: true,
        width: global.stage.width,
        height: global.stage.height,
    });
    uiGroup.add_child(shield);
}

export function lowerDragShield() {
    shield?.destroy();
    shield = null;
}
