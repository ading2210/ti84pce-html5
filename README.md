# TI-84 Plus CE HTML5 Emulator

This is a standalone version of the official TI-84 Plus CE HTML5 emulator from Texas Instruments. The emulator assets are downloaded from `mn.testnav.com/client` and are not hosted on this repository.

To run the emulator, host a web server at this directory, then visit it in your browser.
```
$ python3 -m http.server
```

To bundle everything into a standalone HTML file, run the `inline.py` script. The resulting file will be located at `bundled.html`
```
$ python3 -m venv .venv
$ source .venv/bin/activate
$ pip install -r requirements.txt
$ python3 inline.py
```

This repository is licensed under the MIT license. 

## Numeric Solver fix

The OS in the emulator's state file disables MATH → Numeric Solver. `solverfix.py` re-enables it by patching 7 bytes of the OS flash image. To apply it to `bundled.html`, run:
```
$ python3 inline.py --solverfix
```
The GitHub Actions build applies it when the repository variable `SOLVERFIX` is set to `true`.

`index.html` loads the state directly from testnav.com, so it can't be patched at build time. Instead, it shows a "Fix Numeric Solver" bookmarklet (built from `solverfix_console.js`) that applies the same patch to the running emulator. Drag it to your bookmarks bar, click it once the calculator has loaded, press any calculator key, and reopen MATH. The patch is lost when the page is reloaded.
