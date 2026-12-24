"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SiteLink from '@/components/SiteLink';
import { DEFAULT_CONTENT, OBJECTS, SPOOLS, colorOr, inkFor } from '@/lib/siteContent';

// Кадри обертання лежать на одному аркуші 5 × 4
const FRAMES = 20;
const COLS = 5;
const SIZE = 720;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Банери вгорі головної. Слайди, тексти, кольори й посилання приходять з адмінки. */
export default function StoreHero3D({ slides, slide, onInkChange, products, onProduct }) {
  const list = useMemo(() => {
    const on = (slides || []).filter((s) => s.active !== false || s.id === slide);
    return on.length ? on : DEFAULT_CONTENT.hero;
  }, [slides, slide]);
  const [picked, setPicked] = useState(null);
  const [plastic, setPlastic] = useState({}); // колір, який обрав покупець, окремо для кожного слайда
  const [ready, setReady] = useState({});
  const [seen, setSeen] = useState({});
  const canvasRef = useRef(null);
  const sheets = useRef({});
  const spin = useRef({ pos: 0, vel: 0, drag: null, raf: 0 });

  const S = list.find((x) => x.id === (slide || picked)) || list[0];
  const isPhoto = S.kind === 'photo';
  const shape = OBJECTS[S.object] ? S.object : 'vase';
  const object = isPhoto ? null : OBJECTS[shape];
  const scene = object?.sheet ? shape : null; // тільки форми з аркушем кадрів крутяться
  const base = colorOr(S.color, SPOOLS[0][1]);
  const ground = (!isPhoto && S.spools && plastic[S.id]) || base;
  const ink = inkFor(ground);
  const spoolName = SPOOLS.find(([, hex]) => hex === ground.toLowerCase())?.[0];

  useEffect(() => { onInkChange?.(ink, ground); }, [ink, ground, onInkChange]);

  const paint = useCallback((key) => {
    const img = sheets.current[key];
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !img?.naturalWidth) return;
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
  }, []);

  const settle = useCallback((key) => {
    spin.current.vel = 0;
    spin.current.pos = Math.round(spin.current.pos);
    paint(key);
  }, [paint]);

  const run = useCallback((key) => {
    const s = spin.current;
    cancelAnimationFrame(s.raf);
    const step = () => {
      if (s.drag) return;
      s.pos += s.vel;
      s.vel *= 0.965;
      if (Math.abs(s.vel) < 0.012) { settle(key); return; }
      paint(key);
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }, [paint, settle]);

  useEffect(() => {
    if (!scene) return undefined;
    const { sheet } = OBJECTS[scene];
    let alive = true;
    const s = spin.current;
    const start = () => {
      if (!alive) return;
      setReady((r) => (r[scene] ? r : { ...r, [scene]: true }));
      paint(scene);
      if (!reducedMotion()) { s.vel = 0.7; run(scene); }
    };
    const known = sheets.current[scene];
    if (known?.complete && known.naturalWidth) start();
    else {
      const img = new Image();
      sheets.current[scene] = img;
      img.onload = start;
      img.src = sheet;
    }
    return () => { alive = false; cancelAnimationFrame(s.raf); };
  }, [scene, paint, run]);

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
    paint(scene);
  };
  const onUp = () => {
    if (!spin.current.drag) return;
    spin.current.drag = null;
    if (reducedMotion()) settle(scene); else run(scene);
  };

  const pick = (id) => { setSeen((m) => ({ ...m, [S.id]: true, [id]: true })); setPicked(id); };

  const showCanvas = Boolean(scene && ready[scene]);

  return (
    <section className="a3-hero" data-site="hero" aria-label="Банери" style={{ backgroundColor: ground, color: ink }}>
      {list.filter((x) => x.kind === 'photo' && x.image && (x.id === S.id || seen[x.id])).map((x) => (
        <img
          key={x.id}
          className={x.fit === 'object' ? 'a3-hero__obj a3-hero__cut' : 'a3-hero__photo'}
          src={x.image}
          alt={x.id === S.id ? (x.title || '') : ''}
          style={{ opacity: x.id === S.id ? 1 : 0 }}
        />
      ))}
      {object && !showCanvas && <img key={shape} className="a3-r a3-hero__obj" src={object.still} alt="" fetchPriority="high" />}
      <canvas
        ref={canvasRef}
        className="a3-r a3-hero__obj"
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label={scene ? 'Виріб, який можна обертати' : ''}
        aria-hidden={!showCanvas}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{ opacity: showCanvas ? 1 : 0, pointerEvents: showCanvas ? 'auto' : 'none' }}
      />

      <div className="a3-hero__in">
        <div className="a3-wrap">
          <div className="a3-hero__txt">
            <h1 className={(S.title || '').length > 34 ? 'is-long' : undefined}>{S.title}</h1>
            {S.text && <p>{S.text}</p>}
            {S.button && <SiteLink link={S.link} title={S.title} products={products} onProduct={onProduct} className="a3-btn" style={{ background: ink, color: ground }}>{S.button}</SiteLink>}
          </div>
          <div className="a3-hero__bar">
            <div className="a3-hero__tabs" role="group" aria-label="Обрати банер">
              {list.length > 1 && list.map((x) => (
                <button key={x.id} type="button" aria-pressed={x.id === S.id} onClick={() => pick(x.id)}>{x.tab || x.title}</button>
              ))}
            </div>
            {!isPhoto && S.spools && (
              <div className="a3-spools" role="group" aria-label="Колір пластику">
                {spoolName && <span className="a3-spools__name" style={{ marginRight: 10, fontWeight: 500 }}>Пластик: {spoolName.toLowerCase()}</span>}
                {SPOOLS.map(([name, hex]) => {
                  const on = hex === ground.toLowerCase();
                  return (
                    <button key={name} type="button" aria-label={name} aria-pressed={on} onClick={() => setPlastic((m) => ({ ...m, [S.id]: hex }))}>
                      <span style={{ background: hex, boxShadow: on ? `0 0 0 3px ${hex}, 0 0 0 6px ${ink}` : `0 0 0 2px ${ink}55` }} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
