import Gio from 'gi://Gio';

export const SETTINGS_SCHEMA_ID = 'org.cinnamon.extensions.gridgets';

/** Loads the settings from the schema compiled inside the extension directory. */
export function loadSettings(extensionPath) {
    const source = Gio.SettingsSchemaSource.new_from_directory(
        `${extensionPath}/schemas`, Gio.SettingsSchemaSource.get_default(), false);
    const schema = source.lookup(SETTINGS_SCHEMA_ID, true);
    if (!schema)
        throw new Error(`Schema ${SETTINGS_SCHEMA_ID} was not found in ${extensionPath}/schemas`);
    return new Gio.Settings({ settings_schema: schema });
}
