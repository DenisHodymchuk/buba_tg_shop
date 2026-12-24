"use client";
import { useEffect } from 'react';

const EASE_MS = 130; // що більше, то довше сторінка «доїжджає»

// Віконця, списки й меню з власною прокруткою лишаємо браузеру
function scrollsItself(node) {
  for (let el = node; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.tagName === 'MODEL-VIEWER' || el.tagName === 'SELECT') return true;
    if (getComputedStyle(el).position === 'fixed') return true;
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
  }
  return false;
}

/** Плавна прокрутка коліщатком миші та до розділів сторінки. Тачпад, телефон і клавіатура вже плавні самі. */
export default function SmoothScroll() {
  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    let raf = 0;
    let target = 0;
    let pos = 0;
    let time = 0;
    let fine = -1000; // коли востаннє рухався тачпад

    const max = () => root.scrollHeight - window.innerHeight;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };

    const step = (now) => {
      // сторінку зрушив хтось інший: перехід, смуга прокрутки, клавіші
      if (Math.abs(window.scrollY - pos) > 3) { raf = 0; return; }
      const dt = Math.min(64, Math.max(1, now - time));
      time = now;
      target = Math.min(target, max());
      pos += (target - pos) * (1 - Math.exp(-dt / EASE_MS));
      const done = Math.abs(target - pos) < 0.5;
      if (done) pos = target;
      window.scrollTo({ top: pos, behavior: 'instant' });
      raf = done ? 0 : requestAnimationFrame(step);
    };

    const go = (y) => {
      target = Math.max(0, Math.min(max(), y));
      if (raf) return;
      pos = window.scrollY;
      time = performance.now();
      raf = requestAnimationFrame(step);
    };

    const onWheel = (e) => {
      if (calm.matches || e.defaultPrevented || e.ctrlKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.deltaMode === 0 && Math.abs(e.deltaY) < 50) fine = e.timeStamp;
      if (e.timeStamp - fine < 250) { stop(); return; }
      if (root.style.overflow === 'hidden' || scrollsItself(e.target)) { stop(); return; }
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaMode === 2 ? e.deltaY * window.innerHeight * 0.9 : e.deltaY;
      go((raf ? target : window.scrollY) + px);
    };

    const onClick = (e) => {
      if (calm.matches || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const id = e.target.closest?.('a[href^="#"]')?.getAttribute('href').slice(1);
      const el = id && document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      window.history.pushState(null, '', `#${id}`);
      go(el.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0));
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('click', onClick);
    window.addEventListener('pointerdown', stop);
    window.addEventListener('keydown', stop);
    window.addEventListener('touchstart', stop, { passive: true });
    return () => {
      stop();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('click', onClick);
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('keydown', stop);
      window.removeEventListener('touchstart', stop);
    };
  }, []);

  return null;
}
