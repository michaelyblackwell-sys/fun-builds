# The House

Endless marble halls of statues with a sea under the floor. Leave notes and pictures with the statues and come back for them later.

## Open it
Open `index.html` in a current browser. It needs an internet connection, because three.js and the fonts are loaded from the web.

- Click the floor or a doorway to walk, a statue to visit it. Drag to look around. W A S D or the arrow keys work too, with Shift to go faster.
- Press N to leave a note, L to list your notes, M for the map.
- Opened this way, notes are kept in that one browser.

## How it works
- The halls have no end. Every one is worked out from its place on the map, so it's the same each time you return.
- The statues are carved in the page from simple solids (surface nets), with no model files.
- The tide is worked out from NOAA's published harmonic constants for Baltimore (station 8574680). Against 33 of NOAA's own predictions it was never off by more than 0.03 feet or 5 minutes. These are predictions: wind and storms move the real water.
- The sun and moon stand where they really are over Baltimore.
- One hall's leaves follow the change in air pressure. A real reading needs the page to run inside Claude with a TinyFish connector. Otherwise they follow the usual twice daily tide of the air.
- `cat-3d.js` turns the flat cats from [Desk Cat](../desk-cat/) into solid ones. The page holds its own copies of that file and of `cat.js`.

## Made with
Plain JavaScript and [three.js](https://threejs.org/) 0.149 (MIT License). Marcellus, Alegreya Sans and Caveat, used under the SIL Open Font License. Tide constants from NOAA, which are public domain.

## Not tested
Safari itself, a real iPhone, and speed on a real graphics card. It was tested in Chromium with software drawing.
