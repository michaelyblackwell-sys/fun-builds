# Autumn Battery

Your battery as a tree: green at full charge, turning and dropping leaves as it drains, bare at 5%, and in blossom while plugged in. It has three art styles: Pixels, Paint and Classic.

## Open it
Open `index.html` in a browser for a preview with a battery slider and a plug button.

To have it on a Mac's desktop following the real battery, the page has to be published as an artifact in Claude and installed with **Install as app** in the Claude app for Mac.

## How it works
- It asks the browser for the battery first. As a backup, and only if you press the button for it, it runs macOS's own `pmset -g batt`.
- Leaves have a fixed order they fall in, so the tree at 40% is always the same tree. Change `seed` to grow another.
- `STYLES` lists the three painters. All three draw the same tree.
- It draws only when something changes, plus one falling leaf every 40 seconds.

## Made with
Plain JavaScript and canvas. Alegreya and Alegreya Sans, used under the SIL Open Font License.

## Not tested
Tested in Chromium with a stand-in for the Mac window. I haven't confirmed the installed version against a real battery.
