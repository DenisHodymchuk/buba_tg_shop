"use client";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { SIZE, LAYER, isReady, preload, preloaded, reducedMotion } from '@/lib/heroLayers';

// Лампу складено з шарів: корпус повторюється кожні 10° (одна складка), хрестовина кожні 90°, ручка має свій кадр на кожні 3°
const PARTS = {
  body: { x: 204, y: 53, w: 312, h: 565, cols: 5 },
  spokes: { x: 216, y: 55, w: 287, h: 47, cols: 6 },
  knob: { x: 196, y: 406, w: 327, h: 138, cols: 8 }
};
const KNOB_STEP = 3;
const KNOB_LIMIT = 114; // далі ручка ховається за лампою
const KNOB_SWING = 125; // на скільки пікселів вона відходить убік
const START = -27;

const sheet = (part, on) => `/images/store/lamp-${part}-${on ? 'on' : 'off'}.webp`;
export const LAMP_SHEETS = Object.keys(PARTS).flatMap((p) => [sheet(p, true), sheet(p, false)]);

const mod = (v, n) => ((v % n) + n) % n;

/** Лампа, яку можна крутити; дотик або клік вмикає й вимикає світло. */
export default function LampSpinner({ still, lit, onToggle }) {
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && LAMP_SHEETS.every((s) => isReady(preloaded(s))));
  const canvasRef = useRef(null);
  const st = useRef({ deg: START, vel: 0, glow: lit ? 1 : 0, lit, drag: null, raf: 0 });

  const paint = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !LAMP_SHEETS.every((s) => isReady(preloaded(s)))) return;
    const { deg, glow } = st.current;
    const put = (part, n, dx = 0) => {
      const { x, y, w, h, cols } = PARTS[part];
      [[false, 1], [true, glow]].forEach(([on, alpha]) => {
        if (alpha <= 0) return;
        ctx.globalAlpha = alpha;
        ctx.drawImage(preloaded(sheet(part, on)), (n % cols) * w, Math.floor(n / cols) * h, w, h, x + dx, y, w, h);
      });
    };
    ctx.clearRect(0, 0, SIZE, SIZE);
    put('body', Math.floor(mod(deg, 10)));
    put('spokes', Math.floor(mod(deg, 90) / 3));
    const a = mod(deg + 180, 360) - 180;
    const near = Math.round(a / KNOB_STEP) * KNOB_STEP;
    if (Math.abs(near) <= KNOB_LIMIT) put('knob', near / KNOB_STEP + KNOB_LIMIT / KNOB_STEP, KNOB_SWING * (Math.sin((a * Math.PI) / 180) - Math.sin((near * Math.PI) / 180)));
    ctx.globalAlpha = 1;
  }, []);

  // один цикл і для інерції, і для плавного світла; зупиняється сам
  const run = useCallback(() => {
    const s = st.current;
    if (s.raf) return;
    const step = () => {
      const goal = s.lit ? 1 : 0;
      if (s.glow !== goal) {
        s.glow += (goal - s.glow) * 0.13;
        if (Math.abs(goal - s.glow) < 0.01) s.glow = goal;
      }
      if (!s.drag) {
        s.deg += s.vel;
        s.vel = Math.abs(s.vel) < 0.06 ? 0 : s.vel * 0.965;
      }
      paint();
      s.raf = s.glow !== goal || s.vel ? requestAnimationFrame(step) : 0;
    };
    s.raf = requestAnimationFrame(step);
  }, [paint]);

  useEffect(() => { st.current.lit = lit; run(); }, [lit, run]);

  useEffect(() => {
    const s = st.current;
    let alive = true;
    const imgs = LAMP_SHEETS.map(preload);
    const check = () => {
      if (!alive || !imgs.every(isReady)) return;
      setReady(true);
      paint();
      if (!reducedMotion()) { s.vel = 12.6; run(); }
    };
    const waiting = imgs.filter((i) => !isReady(i));
    waiting.forEach((i) => i.addEventListener('load', check));
    if (waiting.length === 0) check();
    return () => {
      alive = false;
      waiting.forEach((i) => i.removeEventListener('load', check));
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [paint, run]);

  const onDown = (e) => {
    const s = st.current;
    s.drag = { x: e.clientX, from: e.clientX };
    s.vel = 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    const s = st.current;
    if (!s.drag) return;
    const d = (e.clientX - s.drag.x) * 0.7;
    s.drag.x = e.clientX;
    s.deg += d;
    s.pull = (s.pull || 0) * 0.6 + d * 0.4;
    paint();
  };
  const onUp = (e) => {
    const s = st.current;
    if (!s.drag) return;
    const tap = e.type === 'pointerup' && Math.abs(e.clientX - s.drag.from) < 5;
    s.drag = null;
    s.vel = tap || reducedMotion() ? 0 : s.pull || 0;
    s.pull = 0;
    if (tap) onToggle?.();
    run();
  };

  return (
    <>
      <motion.div {...LAYER} className="a3-hero__obj a3-hero__glow" aria-hidden="true"><span style={{ opacity: lit ? 1 : 0 }} /></motion.div>
      {!ready && <motion.img {...LAYER} exit={{ opacity: 0 }} className="a3-hero__obj" src={still} alt="" fetchPriority="high" />}
      <motion.canvas
        {...LAYER}
        ref={canvasRef}
        className="a3-hero__obj"
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label={`Лампа, яку можна обертати. Світло ${lit ? 'увімкнене' : 'вимкнене'}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{ visibility: ready ? 'visible' : 'hidden' }}
      />
    </>
  );
}
