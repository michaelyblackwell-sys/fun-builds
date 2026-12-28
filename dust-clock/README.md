# Dust Clock

A clock to leave open full screen. Dust drifts in a shaft of window light, gathers into the time as the minute turns, wears thin as the minute goes by, then blows away. On the hour, the old minute falls instead.

## Open it
Open `dust-clock.html` in a browser. It is one file and works offline. The slider makes the dust finer or coarser, and the buttons fade when the mouse rests.

The light follows the clock: sun from 6 AM to 6 PM, moon the rest of the time.

## As a Mac screensaver
`screensaver/DustClock/` has four copies with no buttons, from fine to coarsest. They run through [WebViewScreenSaver](https://github.com/liquidx/webviewscreensaver), a free helper by someone else. The steps are in `Read me first.txt` in that folder. After changing `dust-clock.html`, run `python3 build.py` to make them again.

## Made with
Plain JavaScript and WebGL. The graphics card moves the grains. The numerals are Young Serif, digits only, used under the SIL Open Font License (`font-license-young-serif.txt`).

## Not tested
It runs as a screensaver on one Mac. Firefox and phones haven't been tried.
