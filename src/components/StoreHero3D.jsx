"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Lightbulb, LightbulbOff } from 'lucide-react';
import LampSpinner, { LAMP_SHEETS } from '@/components/LampSpinner';
import SiteLink from '@/components/SiteLink';
import { SIZE, LAYER, isReady, preload, preloaded, reducedMotion } from '@/lib/heroLayers';
import { DEFAULT_CONTENT, OBJECTS, SPOOLS, colorOr, inkFor } from '@/lib/siteContent';

// Кадри обертання лежать на одному аркуші 5 × 4
const FRAMES = 20;
const COLS = 5;
const OUT = [0.4, 0, 1, 1];
const IN = [0.2, 0.8, 0.2, 1];
/** Форма, яку можна крутити мишею чи пальцем. */
function Spinner({ object }) {
  const { still, sheet } = object;
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && isReady(preloaded(sheet)));
  const canvasRef = useRef(null);
  const spin = useRef({ pos: 0, vel: 0, drag: null, raf: 0 });

  const paint = useCallback(() => {
    const img = preloaded(sheet);
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !isReady(img)) return;
    const p = ((spin.current.pos % FRAMES) + FRAMES) % FRAMES;
    const a = Math.floor(p);
    const put = (n, alpha) => {
      const f = n % FRAMES;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (f % COLS) * SIZE, Math.floor(f / COLS) * SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
    };
    put(a, 1);
    if (p - a > 0.02) put(a + 1, p - a);
    ctx.globalAlpha = 1;
  }, [sheet]);

  const settle = useCallback(() => {
    spin.current.vel = 0;
    spin.current.pos = Math.round(spin.current.pos);
    paint();
  }, [paint]);

  const run = useCallback(() => {
    const s = spin.current;
    cancelAnimationFrame(s.raf);
    const step = () => {
      if (s.drag) return;
      s.pos += s.vel;
      s.vel *= 0.965;
      if (Math.abs(s.vel) < 0.012) { settle(); return; }
      paint();
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }, [paint, settle]);

  useEffect(() => {
    const s = spin.current;
    const img = preload(sheet);
    const start = () => {
      setReady(true);
      paint();
      if (!reducedMotion()) { s.vel = 0.7; run(); }
    };
    if (isReady(img)) start();
    else img.addEventListener('load', start);
    return () => { img.removeEventListener('load', start); cancelAnimationFrame(s.raf); };
  }, [sheet, paint, run]);

  const onDown = (e) => {
    cancelAnimationFrame(spin.current.raf);
    spin.current.drag = { x: e.clientX };
    spin.current.vel = 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    const s = spin.current;
    if (!s.drag) return;
    const d = (e.clientX - s.drag.x) * 0.09;
    s.drag.x = e.clientX;
    s.pos += d;
    s.vel = s.vel * 0.6 + d * 0.4;
    paint();
  };
  const onUp = () => {
    if (!spin.current.drag) return;
    spin.current.drag = null;
    if (reducedMotion()) settle(); else run();
  };

  return (
    <>
      {!ready && <motion.img {...LAYER} exit={{ opacity: 0 }} className="a3-r a3-hero__obj" src={still} alt="" fetchPriority="high" />}
      <motion.canvas
        {...LAYER}
        ref={canvasRef}
        className="a3-r a3-hero__obj"
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label="Виріб, який можна обертати"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{ visibility: ready ? 'visible' : 'hidden' }}
      />
    </>
  );
}

function Picture({ slide, lit, onToggle }) {
  if (slide.kind === 'photo') {
    if (!slide.image) return null;
    return <motion.img {...LAYER} className={slide.fit === 'object' ? 'a3-hero__obj a3-hero__cut' : 'a3-hero__photo'} src={slide.image} alt={slide.title || ''} />;
  }
  const object = OBJECTS[slide.object] || OBJECTS.vase;
  if (object.lamp) return <LampSpinner still={object.still} lit={lit} onToggle={onToggle} />;
  if (object.sheet) return <Spinner key={object.sheet} object={object} />;
  return <motion.img {...LAYER} key={object.still} className="a3-r a3-hero__obj" src={object.still} alt="" />;
}

/** Банери вгорі головної. Слайди, тексти, кольори й посилання приходять з адмінки. */
export default function StoreHero3D({ slides, slide, onInkChange, products, onProduct }) {
  const list = useMemo(() => {
    const on = (slides || []).filter((s) => s.active !== false || s.id === slide);
    return on.length ? on : DEFAULT_CONTENT.hero;
  }, [slides, slide]);
  const [picked, setPicked] = useState(null);
  const [plastic, setPlastic] = useState({}); // колір, який обрав покупець, окремо для кожного слайда
  const [dark, setDark] = useState({}); // лампи, у яких покупець вимкнув світло
  const calm = useReducedMotion();

  const S = list.find((x) => x.id === (slide || picked)) || list[0];
  const base = colorOr(S.color, SPOOLS[0][1]);
  const spools = S.kind !== 'photo' && S.spools && !OBJECTS[S.object]?.lamp;
  const ground = (spools && plastic[S.id]) || base;
  const ink = inkFor(ground);
  const isLamp = S.kind !== 'photo' && Boolean(OBJECTS[S.object]?.lamp);
  const lit = !dark[S.id];
  const toggle = () => setDark((m) => ({ ...m, [S.id]: !m[S.id] }));
  const spoolName = SPOOLS.find(([, hex]) => hex === ground.toLowerCase())?.[0];

  useEffect(() => { onInkChange?.(ink, ground); }, [ink, ground, onInkChange]);

  useEffect(() => {
    // спершу сторінка, потім картинки решти банерів
    const timer = setTimeout(() => list.forEach((x) => {
      const o = OBJECTS[x.object] || OBJECTS.vase;
      const need = x.kind === 'photo' ? [x.image] : o.lamp ? LAMP_SHEETS : [o.sheet || o.still];
      need.filter(Boolean).forEach(preload);
    }), 1200);
    return () => clearTimeout(timer);
  }, [list]);

  // напис зникає швидко, а новий піднімається рядок за рядком
  const line = (i) => ({
    initial: { opacity: 0, y: calm ? 0 : 26 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.55, ease: IN, delay: 0.2 + i * 0.07 } },
    exit: { opacity: 0, y: calm ? 0 : -14, transition: { duration: 0.2, ease: OUT } }
  });

  return (
    <section className="a3-hero" data-site="hero" aria-label="Банери" style={{ backgroundColor: ground, color: ink }}>
      <AnimatePresence initial={false}>
        <Picture key={S.id} slide={S} lit={lit} onToggle={toggle} />
      </AnimatePresence>

      <div className="a3-hero__in">
        <div className="a3-wrap">
          <AnimatePresence initial={false}>
            <div key={S.id} className="a3-hero__txt">
              <motion.h1 {...line(0)} className={(S.title || '').length > 34 ? 'is-long' : undefined}>{S.title}</motion.h1>
              {S.text && <motion.p {...line(1)}>{S.text}</motion.p>}
              {S.button && (
                <motion.div {...line(2)} className="a3-hero__cta">
                  <SiteLink link={S.link} title={S.title} products={products} onProduct={onProduct} className="a3-btn" style={{ background: ink, color: ground }}>{S.button}</SiteLink>
                </motion.div>
              )}
            </div>
          </AnimatePresence>
          <div className="a3-hero__bar">
            <div className="a3-hero__tabs" role="group" aria-label="Обрати банер">
              {list.length > 1 && list.map((x) => (
                <button key={x.id} type="button" aria-pressed={x.id === S.id} onClick={() => setPicked(x.id)}>{x.tab || x.title}</button>
              ))}
            </div>
            <AnimatePresence initial={false}>
              {isLamp && (
                <motion.div key="light" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.4, delay: 0.25 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                  <button type="button" className="a3-btn a3-btn--line a3-light" onClick={toggle}>
                    {lit ? <LightbulbOff size={20} aria-hidden="true" /> : <Lightbulb size={20} aria-hidden="true" />}{lit ? 'Вимкнути світло' : 'Увімкнути світло'}
                  </button>
                </motion.div>
              )}
              {spools && (
                <motion.div key="spools" className="a3-spools" role="group" aria-label="Колір пластику" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.4, delay: 0.25 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
                  {spoolName && <span className="a3-spools__name" style={{ marginRight: 10, fontWeight: 500 }}>Пластик: {spoolName.toLowerCase()}</span>}
                  {SPOOLS.map(([name, hex]) => {
                    const on = hex === ground.toLowerCase();
                    return (
                      <button key={name} type="button" aria-label={name} aria-pressed={on} onClick={() => setPlastic((m) => ({ ...m, [S.id]: hex }))}>
                        <span style={{ background: hex, boxShadow: on ? `0 0 0 3px ${hex}, 0 0 0 6px ${ink}` : `0 0 0 2px ${ink}55` }} />
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
