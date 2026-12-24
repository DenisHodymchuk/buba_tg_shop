"use client";

const cache = new Map();

/** Темний тон низу фото: у нього плавно переходить підпис на картці. */
export function photoFloor(img) {
  const key = img.currentSrc || img.src;
  if (cache.has(key)) return cache.get(key);
  let tone = null;
  try {
    const N = 24;
    const cv = document.createElement('canvas');
    cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, N, N);
    const from = Math.floor(N * 0.7);
    const d = ctx.getImageData(0, from, N, N - from).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const max = Math.max(r, g, b) || 1;
    // лишаємо відтінок, але тримаємо тон темним, щоб білий текст завжди читався
    const k = 38 / max;
    const lift = (v) => Math.round(8 + v * k * 0.8);
    tone = `${lift(r)} ${lift(g)} ${lift(b)}`;
  } catch {
    tone = null; // фото з чужого сайту без дозволу на читання
  }
  cache.set(key, tone);
  return tone;
}

const edges = new Map();

/** Колір тла фото по краях кадру: ним заливається плитка, тож фото переходить у неї без шва. */
export function photoEdge(img) {
  const key = img.currentSrc || img.src;
  if (edges.has(key)) return edges.get(key);
  let res = null;
  try {
    const N = 32;
    const cv = document.createElement('canvas');
    cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, N, N);
    const d = ctx.getImageData(0, 0, N, N).data;
    const px = [];
    for (let i = 0; i < N; i++) {
      for (const [x, y] of [[i, 0], [0, i], [N - 1, i]]) {
        const k = (y * N + x) * 4;
        px.push([d[k], d[k + 1], d[k + 2]]);
      }
    }
    // медіана стійка до деталей виробу, що торкаються краю
    const mid = [0, 1, 2].map((c) => px.map((p) => p[c]).sort((a, b) => a - b)[px.length >> 1]);
    const lum = mid[0] * 0.3 + mid[1] * 0.59 + mid[2] * 0.11;
    // рівне студійне тло чи звичайна кімната: лише рівне можна непомітно продовжити кольором
    const near = px.filter((p) => Math.abs(p[0] - mid[0]) + Math.abs(p[1] - mid[1]) + Math.abs(p[2] - mid[2]) < 42).length;
    const flat = near / px.length > 0.86;
    res = { color: `rgb(${mid.join(' ')})`, rgb: mid.join(' '), flat, light: flat && lum > 120, dark: flat && lum < 60 };
  } catch {
    res = null;
  }
  edges.set(key, res);
  return res;
}
