// Fixed lattice values keep the mist stationary as the camera moves.
function lattice(x: number, y: number) {
  let seed = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  seed = Math.imul(seed ^ (seed >>> 13), 1274126177);
  return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function noise(x: number, y: number) {
  const col = Math.floor(x);
  const row = Math.floor(y);
  const u = smooth(x - col);
  const v = smooth(y - row);
  const top = (1 - u) * lattice(col, row) + u * lattice(col + 1, row);
  const bottom =
    (1 - u) * lattice(col, row + 1) + u * lattice(col + 1, row + 1);
  return top * (1 - v) + bottom * v;
}

export function visibility(
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const dx = Math.min(x, width - 1 - x);
  const dy = Math.min(y, height - 1 - y);
  const band = 36;
  if (Math.min(dx, dy) >= 2 * band) return 1;
  const cloud =
    0.5 * noise(x / 39, y / 39) +
    0.28 * noise(x / 17, y / 17) +
    0.15 * noise(x / 8, y / 8) +
    0.07 * noise(x / 3, y / 3);
  const start = band * cloud;
  const fade = (d: number) =>
    smooth(Math.max(0, Math.min(1, (d - start) / band)));
  return fade(dx) * fade(dy);
}
