# Desk Cat

A cat made at random that walks along your screen. Keep the ones you like, share one as a short code, or raise one by hand and teach it words.

## Open it
Open `desk-cat.html` in a browser. A cat walks along the bottom of the page, and you can make new ones, name them, switch between cartoon and watercolor, and teach them.

To have it walk over your other windows, the page has to be published as an artifact in Claude and installed with **Install as app** in the Claude app for Mac. Clicks go through the cat.

## How it works
- `cat.js` makes, stores and draws a cat. A cat is a set of genes packed into a code like `CAT-7K2M-P0QX-93DA-WT`. Don't reorder `GENES`: saved codes depend on it.
- `watercolor.js` is a second way to draw the same cat.
- `src/app.js` is the behavior: walking, climbing windows, resting, and learning. When you teach it, three treats and it's sure. There's no AI in it.
- `src/box.js` draws the cabinet for a magic trick it does now and then.
- `python3 build.py` joins the parts into `desk-cat.html`.

## Made with
Plain JavaScript and canvas, everything drawn in code. Nunito, used under the SIL Open Font License.

## Not tested
Tested in Chromium with a stand-in for the Mac window. An early version ran on a Mac. Hopping on folders and windows hasn't been confirmed on one.
