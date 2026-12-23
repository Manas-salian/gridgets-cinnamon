/**
 * Entry point Cinnamon loads. Cinnamon runs extensions as classic scripts, while Gridgets
 * is written as ES modules, so this only imports the real extension and forwards to it.
 */
let metadata = null;
let instance = null;
// Raised by every enable and disable, so an import that finishes after the extension was
// turned off again does not start it.
let generation = 0;

function init(extensionMetadata) {
    metadata = extensionMetadata;
}

function enable() {
    const expected = ++generation;
    import(`file://${metadata.path}/gridgetsExtension.js`)
        .then(module => {
            if (expected !== generation)
                return;
            instance = new module.default(metadata);
            instance.enable();
        })
        .catch(error => global.logError('Gridgets failed to start', error));
}

function disable() {
    generation++;
    instance?.disable();
    instance = null;
}
