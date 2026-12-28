"""Makes the screensaver copies and their zip from dust-clock.html. Run: python3 build.py"""
import pathlib, zipfile
here = pathlib.Path(__file__).parent; out = here/'screensaver'/'DustClock'; out.mkdir(parents=True, exist_ok=True)
page = (here/'dust-clock.html').read_text(); line = 'const SAVER = null;'
assert page.count(line) == 1
for name, grain in {'fine': -10, 'usual': 0, 'coarse': 10, 'coarsest': 20}.items():
    (out/f'{name}.html').write_text(page.replace(line, 'const SAVER = {grain: %d, hours24: null}; // hours24: true for 24-hour time, false for 12-hour, null to follow the Mac' % grain))
with zipfile.ZipFile(here/'Dust Clock Screensaver.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(out.iterdir()): z.write(f, f'DustClock/{f.name}')
