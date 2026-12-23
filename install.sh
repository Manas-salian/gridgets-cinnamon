#!/bin/sh
# Installs Gridgets for the current user, replacing an earlier copy. Settings and widget
# data live elsewhere and are left alone.
set -eu

uuid='gridgets@rebatnaath.github.com'
source_dir=$(dirname "$(readlink -f "$0")")
extensions_dir="${XDG_DATA_HOME:-$HOME/.local/share}/cinnamon/extensions"
target="$extensions_dir/$uuid"

for program in gjs glib-compile-schemas; do
    if ! command -v "$program" >/dev/null 2>&1; then
        echo "Missing '$program'. Install the packages Gridgets needs with:" >&2
        echo "  sudo apt install gjs gir1.2-adw-1 libglib2.0-bin" >&2
        exit 1
    fi
done

mkdir -p "$extensions_dir"
staging=$(mktemp -d "$extensions_dir/.gridgets-XXXXXX")
trap 'rm -rf "$staging"' EXIT
chmod 755 "$staging"

cd "$source_dir"
cp -r metadata.json extension.js gridgetsExtension.js prefs.js gridgets-prefs LICENSE \
    assets compat components desktopGrid desktopIcons prefs schemas shell utils widgets \
    "$staging"
glib-compile-schemas --strict "$staging/schemas"

rm -rf "$target"
mv "$staging" "$target"
trap - EXIT

echo "Installed to $target"
echo "Turn it on in System Settings > Extensions. If it was already on, log out and back in."
