// Re-enable the Numeric Solver in a running, unpatched copy of the
// TI-84 Plus CE emulator page. Used as the bookmarklet on index.html (or paste
// into the DevTools console), then press any calculator key.
// Same four 2-byte patches as solverfix.py, applied to the emulator's live
// memory. Lasts until the page is reloaded.
(() => {
  const SIZE = 14047232; // emulator memory: 4 MB flash at 0, RAM at 0xD00000
  const PATCH = [
    [0x854ED, [0xF6, 0x01], [0xAF, 0x00]], // never draw the strike-through
    [0x85D29, [0x28, 0x52], [0x00, 0x00]], // don't ignore key code 0xC9 (Numeric Solver)
    [0x85D2D, [0x28, 0x4E], [0x00, 0x00]], // don't ignore key code 0x54
    [0x85D72, [0x20, 0x0C], [0x18, 0x0C]], // treat 0xFA16 like other 0xFA tokens
  ];
  const hex = (n) => n.toString(16).toUpperCase();
  const is = (mem, a, b) => mem[a] === b[0] && mem[a + 1] === b[1];
  // Log to the console and show a short on-page message (for bookmarklet use).
  const say = (msg, err) => {
    (err ? console.error : console.log)(msg);
    const el = document.createElement('div');
    el.textContent = msg;
    el.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;'
      + 'padding:8px 14px;border-radius:6px;font:14px sans-serif;color:#fff;'
      + 'background:' + (err ? '#b00020' : '#2e7d32') + ';box-shadow:0 2px 8px rgba(0,0,0,.3)';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), err ? 10000 : 5000);
  };

  const apply = (mem) => {
    const bad = PATCH.filter(([a, o, n]) => !is(mem, a, o) && !is(mem, a, n));
    if (bad.length) {
      say('solverfix: unexpected bytes, nothing changed: '
        + bad.map(([a]) => `0x${hex(a)}: ${hex(mem[a])} ${hex(mem[a + 1])}`).join(', '), true);
      return;
    }
    for (const [a, , n] of PATCH) { mem[a] = n[0]; mem[a + 1] = n[1]; }
    window.__calcMem = mem;
    say('solverfix: patched. Close and reopen the MATH menu.');
  };

  if (window.__calcMem) return apply(window.__calcMem);
  if (typeof TI83PCE !== 'function') return say('solverfix: calculator emulator not found on this page.', true);

  // The emulator lives in a closure, so catch its memory array the next time
  // the page's code touches it, then remove the hooks.
  const restores = [];
  let done = false;
  const hook = (obj, name, getMem) => {
    const d = Object.getOwnPropertyDescriptor(obj, name);
    const orig = obj[name];
    if (name === 'constructor' || typeof orig !== 'function' || (d && !('value' in d))) return;
    obj[name] = function (...args) {
      if (!done) {
        let mem = null;
        try { mem = getMem(this); } catch (e) {}
        if (mem) { done = true; restores.forEach((r) => r()); apply(mem); }
      }
      return orig.apply(this, args);
    };
    restores.push(d ? () => { obj[name] = orig; } : () => { delete obj[name]; });
  };

  // 1. Typed-array methods called on the 14 MB memory array (e.g. block copies).
  for (const m of ['subarray', 'set', 'fill', 'slice']) {
    hook(Uint8Array.prototype, m, (t) => (t instanceof Uint8Array && t.length === SIZE ? t : null));
  }
  // 2. Methods of the global emulator class (instance.pa.memory.Sa).
  for (let p = TI83PCE.prototype; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
    for (const k of Object.getOwnPropertyNames(p)) {
      hook(p, k, (t) => {
        const s = t && t.pa && t.pa.memory && t.pa.memory.Sa;
        return s && s.length === SIZE ? s : null;
      });
    }
  }
  say('solverfix: waiting. Press any key on the calculator.');
})();
