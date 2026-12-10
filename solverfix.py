"""Re-enable the Numeric Solver in the TI-84 Plus CE emulator state.

The OS image in the state file (No_AppsCE.h84statej) blocks MATH -> Numeric
Solver. patch_state() patches 7 bytes of its OS flash image (key
"asic_rom_flash", RLE_NUMERIC + base64) and leaves the rest of the file
unchanged.
"""
import base64
import re

FLASH_SIZE = 4194304

# address: (original bytes, patched bytes)
PATCH = {
  0x854ED: (b"\xf6\x01", b"\xaf\x00"),  # never draw the strike-through
  0x85D29: (b"\x28\x52", b"\x00\x00"),  # don't ignore key code 0xC9 (Numeric Solver)
  0x85D2D: (b"\x28\x4e", b"\x00\x00"),  # don't ignore key code 0x54
  0x85D72: (b"\x20\x0c", b"\x18\x0c"),  # treat 0xFA16 like other 0xFA tokens
}


def dec(a):
  """Decode an RLE_NUMERIC value: base64 of chars, each optionally followed by
  #count#, with ## meaning a literal #."""
  assert a.startswith("RLE_NUMERIC")
  a = base64.b64decode(a[11:]).decode("latin1")
  c = len(a)
  out = bytearray()
  f = 0
  e = ord(a[f])
  if e == 35 and a[f + 1] == "#":
    f += 1
  f += 1
  r = 1
  if f < c and a[f] == "#" and (f + 1 >= c or a[f + 1] != "#"):
    f += 1
    j = a.index("#", f)
    r = int(a[f:j])
    f = j + 1
  while f < c or r > 0:
    if r <= 0:
      e = ord(a[f])
      f += 1
      if e == 35 and f < c and a[f] == "#":
        f += 1
      r = 1
      if f >= c:
        out.append(e)
        continue
      if a[f] == "#" and (f + 1 >= c or a[f + 1] != "#"):
        f += 1
        j = a.index("#", f)
        r = int(a[f:j])
        f = j + 1
    out.append(e)
    r -= 1
  return bytes(out)


def enc(data):
  """Encode bytes as an RLE_NUMERIC value (inverse of dec)."""
  out, i, n = [], 0, len(data)
  while i < n:
    e, j = data[i], i + 1
    while j < n and data[j] == e:
      j += 1
    out.append("##" if e == 35 else chr(e))
    if j - i > 1:
      out.append("#%d#" % (j - i))
    i = j
  return "RLE_NUMERIC" + base64.b64encode("".join(out).encode("latin1")).decode()


def patch_state(text):
  """Return the .h84statej JSON text with the Numeric Solver patch applied."""
  m = re.search(r'("asic_rom_flash"\s*:\s*")(RLE_NUMERIC[A-Za-z0-9+/=]*)(")', text)
  assert m, "asic_rom_flash not found in state file"
  orig = dec(m.group(2))
  assert len(orig) == FLASH_SIZE, "unexpected flash size: %d" % len(orig)
  flash = bytearray(orig)
  for addr, (old, new) in PATCH.items():
    got = bytes(flash[addr:addr + 2])
    assert got == old, "unexpected bytes at %#x: %s" % (addr, got.hex())
    flash[addr:addr + 2] = new
  value = enc(bytes(flash))
  assert dec(value) == bytes(flash), "RLE round-trip failed"
  changed = [i for i in range(len(orig)) if orig[i] != flash[i]]
  print("solverfix: changed flash bytes:", " ".join("%#x" % i for i in changed))
  return text[:m.start(2)] + value + text[m.end(2):]
