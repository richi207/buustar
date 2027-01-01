# Buustar

Amiga 500 & Amiga 1200 games in the browser, made for TV remotes and Bluetooth controllers (Xbox, PlayStation, 8BitDo).
© 2026 Daniel Richner (Bruuxer – https://bruuxer.com)
Page: https://bruuxer.com/games/buustar/

Buustar contains no commercial games and no Commodore Kickstart. Users load their own files; everything stays on their device.

## Licence & Attribution

GNU General Public License, version 2 (see `LICENSE`), without any warranty.

You are welcome to freely use, modify, and redistribute this code under the terms of the GNU GPL v2 — please keep the copyright notice and attribution to **Bruuxer / Daniel Richner** intact.

- **Web interface & Buustar wrapper:** © 2026 Daniel Richner (Bruuxer – https://bruuxer.com), GNU GPL v2 (including procedural pixel-art header & icons, optional Amiga 500/1200 side panels, lightweight IndexedDB save-thumbnail index, autosave quota protection, and optional 960×720 TV performance mode).
- **Emulator:** UAE, © Bernd Schmidt and others; uae4all, © Chui, Chips and others
  (https://github.com/Chips-fr/uae4all-rpi). Modified by Bruuxer / Daniel Richner in December 2026 (including WebAssembly wrapper, Amiga 500 OCS/ECS & Amiga 1200 AGA 256-color / HAM8 / 32 & 64-bit FMODE graphics, selectable 68000 / 68EC020 CPU mode, 2 MB Chip RAM + 4 MB Zorro-II Fast RAM, AROS BltBitMap, InitResident, Backbone OOP, WaitTOF/STOP, LVO reset & CIA timer compatibility fixes, Gayle IDE HDF hardfile support, TV-remote momentum & direction-latching assists, Bluetooth gamepad & optional 2-player joystick port, and 550+ automatic game control profiles). Every changed file says so in its first line.
- **Operating system:** AROS, © The AROS Development Team, AROS Public License (`web/AROS-LICENSE.txt`).
  `uae4all/aros/kick.rom` and `ext.rom` are unmodified AROS builds (version 51.5, 4 January 2023).
  AROS source code: https://github.com/aros-development-team/AROS
- **Solid Gold:** Night OWL Design, public domain (https://aminet.net/package/game/jump/SolidGold).
- **Super Wormy:** © Rob Hewitt (Coagulus Software), freeware, included with kind permission of the author (https://eab.abime.net/showthread.php?t=103271).
- `uae4all/huelle/inc/zlib.h` is only a small stub.

The two assembler CPU cores of uae4all (FAME, Cyclone) are not used and not included; Buustar uses the CPU core of UAE.

## Build

You need Python 3, Node.js and Emscripten (built with 7.0.5, `em++` in the path).

    cd uae4all
    python bau.py gpl --gpl     # compiles the emulator to WebAssembly
    sh einbauen.sh              # copies it to web/kern and creates the AROS start image

Then serve the folder `web` with any web server, for example `node server.cjs` (port 3132).
