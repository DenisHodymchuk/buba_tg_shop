// Спільне для форм у банерах: розмір полотна, плавна поява та картинки, завантажені наперед

export const SIZE = 720;

// Прозорість міняємо на самій картинці: обгортка вимкнула б змішування з кольором тла
export const LAYER = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.75, ease: 'easeInOut' } },
  exit: { opacity: 0, transition: { duration: 0.55, ease: 'easeInOut' } }
};

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const cache = new Map();
/** Наступні банери вантажаться наперед, щоб перехід не смикався. */
export function preload(src) {
  if (!cache.has(src)) {
    const img = new Image();
    img.src = src;
    cache.set(src, img);
  }
  return cache.get(src);
}
export const preloaded = (src) => cache.get(src);
export const isReady = (img) => Boolean(img?.complete && img.naturalWidth);
