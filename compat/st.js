/**
 * Cinnamon's St toolkit, with the alignment behaviour these widgets were written for.
 *
 * Cinnamon's St.Bin (and St.Button and St.ScrollView, which derive from it) redefines
 * x-align and y-align as St.Align values describing the *child*. The widgets use the
 * Clutter meaning, where the properties place the actor itself inside its parent and the
 * child carries its own alignment. The subclasses here restore that meaning; everything
 * else is handed through from St untouched.
 */
import GiSt from 'gi://St';
import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';

const actorProto = Clutter.Actor.prototype;

const BIN_ALIGN = Object.freeze({
    [Clutter.ActorAlign.FILL]: GiSt.Align.MIDDLE,
    [Clutter.ActorAlign.START]: GiSt.Align.START,
    [Clutter.ActorAlign.CENTER]: GiSt.Align.MIDDLE,
    [Clutter.ActorAlign.END]: GiSt.Align.END,
});

/** Splits off the two alignment parameters, which must not reach the St constructor. */
function splitAlignment(params) {
    const { x_align: xAlign, y_align: yAlign, ...rest } = params;
    return { xAlign, yAlign, rest };
}

function applyActorAlignment(actor, xAlign, yAlign) {
    if (xAlign !== undefined)
        actorProto.set_x_align.call(actor, xAlign);
    if (yAlign !== undefined)
        actorProto.set_y_align.call(actor, yAlign);
}

const Button = GObject.registerClass({
    GTypeName: 'GridgetsStButton',
}, class GridgetsStButton extends GiSt.Button {
    _init(params = {}) {
        const { xAlign, yAlign, rest } = splitAlignment(params);
        super._init(rest);
        applyActorAlignment(this, xAlign, yAlign);
        this._syncChildAlignment();
        this.connect('notify::child', () => this._syncChildAlignment());
    }

    /** Places the child the way its own Clutter alignment asks for. */
    _syncChildAlignment() {
        const child = this.get_child();
        if (!child)
            return;
        const xAlign = actorProto.get_x_align.call(child);
        const yAlign = actorProto.get_y_align.call(child);
        this.set_alignment(BIN_ALIGN[xAlign], BIN_ALIGN[yAlign]);
        // A generated text label is centred, as it is in every St theme; only a child
        // supplied by the widget fills the button.
        const isOwnLabel = Boolean(this.get_label());
        this.set_fill(
            !isOwnLabel && xAlign === Clutter.ActorAlign.FILL,
            !isOwnLabel && yAlign === Clutter.ActorAlign.FILL);
    }

    get x_align() {
        return actorProto.get_x_align.call(this);
    }

    set x_align(value) {
        actorProto.set_x_align.call(this, value);
    }

    get y_align() {
        return actorProto.get_y_align.call(this);
    }

    set y_align(value) {
        actorProto.set_y_align.call(this, value);
    }
});

const ScrollView = GObject.registerClass({
    GTypeName: 'GridgetsStScrollView',
}, class GridgetsStScrollView extends GiSt.ScrollView {
    _init(params = {}) {
        const { xAlign, yAlign, rest } = splitAlignment(params);
        super._init(rest);
        applyActorAlignment(this, xAlign, yAlign);
    }

    /** add_actor is what binds the child's adjustments to the scroll bars here. */
    set_child(child) {
        this.add_actor(child);
    }
});

export default Object.create(GiSt, {
    Button: { value: Button, enumerable: true },
    ScrollView: { value: ScrollView, enumerable: true },
});
