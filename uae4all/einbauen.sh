#!/bin/sh
# Nach "python bau.py gpl --gpl": Kern in die Seite, AROS-Abbild + AROS-ROM neu, Versionskennung neu (alte Spielstaende gelten dann nicht mehr)
cd "$(dirname "$0")" && node abbild_test.cjs 800 test/last.adf 1500 | head -2 | cut -c1-120 && cp aus/gpl/buustar.js aus/gpl/buustar.wasm test/aros.abb ../web/kern/ && cat aros/kick.rom aros/ext.rom | gzip -9 > ../web/kern/aros.romz && printf "window.KERN='%s';\n" "$(cat ../web/kern/buustar.wasm ../web/kern/buustar.js ../web/kern/aros.abb | md5sum | cut -c1-10)" > ../web/kern/version.js && cat ../web/kern/version.js
