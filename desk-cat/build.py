import pathlib
p = pathlib.Path(__file__).parent
s = (p/'src/page.html').read_text().replace('/*CAT*/', (p/'cat.js').read_text()).replace('/*WATER*/', (p/'watercolor.js').read_text()).replace('/*APP*/', (p/'src/app.js').read_text().replace('/*BOX*/', (p/'src/box.js').read_text()))
(p/'desk-cat.html').write_text(s); print(len(s))
