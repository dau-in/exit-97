<div align="center">

<a href="https://exit97.vercel.app/">
<img src="docs/media/banner.gif" width="840" alt="Exit 97: the title card, then the hack browser, with snow falling" />
</a>

# Exit 97

**A simple way to play Super Mario World ROM hacks. Pick one, press load.**

The game has 96 exits. The hacks are the next one.

### [Play it at exit97.vercel.app](https://exit97.vercel.app/)

<p>
<a href="https://exit97.vercel.app/"><img alt="Live demo" src="https://img.shields.io/badge/demo-live-0f7a50?style=flat-square&labelColor=1a1240" /></a>
<img alt="No build" src="https://img.shields.io/badge/build-none-c92a45?style=flat-square&labelColor=1a1240" />
<img alt="No dependencies" src="https://img.shields.io/badge/npm%20install-not%20needed-0f7a50?style=flat-square&labelColor=1a1240" />
<img alt="Snes9x" src="https://img.shields.io/badge/core-Snes9x%20WASM-422d84?style=flat-square&labelColor=1a1240" />
<img alt="WebGL" src="https://img.shields.io/badge/WebGL-CRT%20filters-ffc23d?style=flat-square&labelColor=1a1240" />
<img alt="PWA" src="https://img.shields.io/badge/PWA-plays%20offline-0f7a50?style=flat-square&labelColor=1a1240" />
<img alt="License" src="https://img.shields.io/badge/license-MIT-c92a45?style=flat-square&labelColor=1a1240" />
</p>

</div>

---

Every December I end up playing Christmas hacks of Super Mario World. This is
that habit turned into a place: dressed up for the season, open all year.

ZSNES was my favorite way to do it, so this looks the way I remember it, with a
few ideas of its own. Snow settles on the windows. Drag one and it falls off.

<div align="center">
<img src="docs/media/snow.gif" width="620" alt="A window with snow piled on top is dragged by its title bar, and the snow falls off while Santa flies past" />
</div>

## <img src="docs/media/signs/game.png" width="32" align="top" alt="" /> Game

1. Pick a hack. They come from [SMW Central](https://www.smwcentral.net), with
   their screenshots, difficulty and authors.
2. Press **LOAD**. The first time, it asks for your own copy of *Super Mario
   World (USA)*, as `.sfc`, `.smc` or `.zip`.
3. Play. The patch is downloaded, checked and applied in the browser.

The ROM stays in your browser and is never uploaded. **There are no ROMs here,
and no links to any.** The right one has the CRC32 `b19ed489`.

## <img src="docs/media/signs/features.png" width="32" align="top" alt="" /> Features

### Rewind

Hold <kbd>Backspace</kbd>, or the left trigger of a gamepad, and the game runs
backwards. Kaizo hacks feel different after that.

<div align="center">
<img src="docs/media/rewind.gif" width="620" alt="A snowman hops into a present and falls to pieces. Backspace goes down, the picture ripples like a tape, and everything runs backwards until the snowman is whole again" />
</div>

### The logbook

What you played, when, and for how long, one December after another. It writes
itself.

<div align="center">
<img src="docs/media/logbook.gif" width="576" alt="An open notebook with a page for each December. A pencil adds the last hack played, its date and the hours" />
</div>

### And also

<table>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/finding.png" width="176" alt="" /><br /><b>Finding one</b><br /><sub>The best of all time first, by votes. Filters, or SURPRISE ME.</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/states.png" width="176" alt="" /><br /><b>Coming back</b><br /><sub>A save and ten state slots per hack, with a picture of each.</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/backup.png" width="176" alt="" /><br /><b>Backups</b><br /><sub>Everything in one zip, the saves as plain <code>.srm</code> files.</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/phone.png" width="176" alt="" /><br /><b>Phones</b><br /><sub>A thumb between Y and B holds both: run and jump.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/offline.png" width="176" alt="" /><br /><b>Offline</b><br /><sub>Install it. The last thirty hacks you played need no network.</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/link.png" width="176" alt="" /><br /><b>Sharing</b><br /><sub>LINK copies an address that opens <a href="https://exit97.vercel.app/?hack=43171">that very hack</a>.</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/music.png" width="176" alt="" /><br /><b>Music box</b><br /><sub>Four old carols in season, with a bit of SNES-style echo.</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/media/figures/monitor.png" width="176" alt="" /><br /><b>Any monitor</b><br /><sub>60 fps at 144 and 180 Hz, and there is a test for it.</sub></td>
</tr>
</table>

In Chrome or Edge on a computer, pick a folder once and it gets a fresh backup
every time you quit a hack.

## <img src="docs/media/signs/video.png" width="32" align="top" alt="" /> Video

| Sharp pixels | CRT monitor | Living room TV |
| :-: | :-: | :-: |
| <img src="docs/media/filter-sharp.png" width="250" alt="A Christmas tree, a snowman and a candy cane, in clean square pixels" /> | <img src="docs/media/filter-crt.png" width="250" alt="The same scene with the scanlines and glow of a CRT monitor" /> | <img src="docs/media/filter-tv.png" width="250" alt="The same scene, softer, as on an old television" /> |

Six filters, drawn by one shader at the real resolution of your screen. Curved
glass is optional, and best left off if your monitor is already curved.
WHOLE-NUMBER SIZE gives every scanline the same height.

The pictures above went through those same filters, and the snowman through the
same rewind.

## <img src="docs/media/signs/controls.png" width="32" align="top" alt="" /> Controls

|  | Keyboard |  | Keyboard |
| --- | --- | --- | --- |
| D-pad | Arrows | L / R | <kbd>D</kbd> / <kbd>C</kbd> |
| A / B | <kbd>X</kbd> / <kbd>Z</kbd> | Start | <kbd>Enter</kbd> |
| X / Y | <kbd>S</kbd> / <kbd>A</kbd> | Select | <kbd>Right shift</kbd> |

<kbd>Backspace</kbd> rewinds, <kbd>Esc</kbd> opens the menu, <kbd>F2</kbd> saves a state, <kbd>F3</kbd> picks
a slot, <kbd>F4</kbd> loads it. Moving the mouse over the game brings up the same.

Gamepads just work, menus included. The left trigger rewinds and the right one
opens the menu. The top right corner says which one is connected and in what
mode, and CONTROLS changes any button, even in the middle of a game.

## <img src="docs/media/signs/run.png" width="32" align="top" alt="" /> Run it

Node 20 or newer. Nothing to install, nothing to build.

```sh
npm run dev          # http://localhost:3000
npm test             # patching, filters, themes, backups, the carols
npm run test:e2e     # the whole thing in Chromium, needs Playwright
npm run test:speed   # 60 fps at 60, 144 and 180 Hz, needs Playwright
```

It deploys to Vercel as it is.

## <img src="docs/media/signs/hood.png" width="32" align="top" alt="" /> Under the hood

<details>
<summary>What each file does</summary>

```
api/              search, hack and download: SMW Central allows no CORS, so these pass it on
lib/smwc.js       the SMW Central client
public/js/
  app.js          windows, menus and the flow between them
  ui.js           the window manager and drop lists
  scene.js        sky, land, weather, and the snow on the windows
  themes.js       which theme goes with which dates
  player.js       Snes9x, saves and states
  pads.js         gamepads: their names, their buttons and changing them
  pace.js         keeps the sound from cutting out on slow phones
  tube.js         the filters
  bps.js          BPS patching and CRC32
  touch.js        the pad for phones
  sound.js        the music box and the bells, played with Web Audio
  carols.js       the carols, as notes
  logbook.js      what was played, year by year
  backup.js       everything in a zip, and back
  credits.js      who made this possible
  room.js         the room in the credits
  roll.js         the names in the credits, and the ship that lights them up
tools/            builds the pixel font, the logo, the icons and the figures above
```

</details>

## <img src="docs/media/signs/limits.png" width="32" align="top" alt="" /> Known limitations

- Only `.bps` patches for the USA ROM.
- Saves live in the browser. Clear its data without a backup and they are gone.
- Old hacks that lean on the bugs of old emulators may misbehave in Snes9x.
- Christmas is the only theme so far, so it snows all year. The carols do wait for December.

## <img src="docs/media/signs/credits.png" width="32" align="top" alt="" /> Credits

<div align="center">
<img src="docs/media/room.gif" width="572" alt="A room at night with Christmas lights. Someone with long pale hair and a Santa hat plays on an old television while it snows outside" />
</div>

Made by [dauin](https://github.com/dau-in), who also made
[Channel 3](https://github.com/dau-in/channel-3), an NES that behaves like a
television.

- **Hacks**: their authors, hosted by [SMW Central](https://www.smwcentral.net).
- **Emulation**: [Snes9x](https://github.com/snes9xgit/snes9x) and
  [RetroArch](https://github.com/libretro/RetroArch).
- **In a browser**: [Nostalgist.js](https://github.com/arianrhodsandlot/nostalgist),
  by arianrhodsandlot.
- **Unzipping**: [fflate](https://github.com/101arrowz/fflate), by 101arrowz.
- **Music**: Franz Xaver Gruber (*Silent Night*, 1818) and whoever sang the others
  first. Arranged here.
- **My avatar**, the picture on the wall in the app: art by
  [@inoitoh](https://x.com/inoitoh).
- **Inspiration**: [ZSNES](https://www.zsnes.com). None of its code or art is
  used here.

## <img src="docs/media/signs/license.png" width="32" align="top" alt="" /> License

[MIT](LICENSE) for everything made here: code, font, art, filters and
arrangements. The copies in `public/vendor` keep their own MIT licenses.

Snes9x **does not allow commercial use**, and RetroArch is GPLv3. Neither is in
this repository: your browser fetches them from their own CDN.

A fan project, not affiliated with Nintendo.
