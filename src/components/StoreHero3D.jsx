"use client";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// Кольори пластику: назва, колір, колір тексту на ньому
const SPOOLS = [
  ['Жовтий', '#f2b32a', '#1d1503'],
  ['Томатний', '#dc4630', '#1c0a06'],
  ['Зелений', '#13735a', '#f1f7f2'],
  ['Блакитний', '#7db0e2', '#0b1b2b'],
  ['Рожевий', '#ec95b1', '#2a0d17'],
  ['Молочний', '#dcdfd8', '#161a17'],
  ['Графіт', '#40474c', '#f1f4f2']
];

const SCENES = {
  vase: {
    tab: 'Ваза', color: 0, title: 'Надрукуємо у\u00a0вашому кольорі',
    text: 'Оберіть пластик і покрутіть вазу.', cta: 'Відкрити каталог', alt: 'Ваза, яку можна обертати',
    still: '/images/store/vase.webp', sheet: '/images/store/vase-spin.webp'
  },
  tree: {
    tab: 'Ялинка', color: 2, title: 'Ялинка, що\u00a0не осиплеться',
    text: 'Настільний новорічний декор із нашої майстерні.', cta: 'Обрати новорічне', alt: 'Настільна ялинка, яку можна обертати',
    still: '/images/store/tree.webp', sheet: '/images/store/tree-spin.webp'
  },
  key: {
    tab: 'Ключниця', title: 'Світло, щойно ви\u00a0зайшли',
    text: 'Розумна ключниця з датчиком руху за\u00a01\u00a0200\u00a0₴.', cta: 'Дивитися ключницю',
    ground: '#150d08', ink: '#fbeedd'
  }
};

// Кадри обертання лежать на одному аркуші 5 × 4
const FRAMES = 20;
const COLS = 5;
const SIZE = 720;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function StoreHero3D({ onInkChange, holidayHref = '/catalog' }) {
  const [scene, setScene] = useState('vase');
  const [color, setColor] = useState(SCENES.vase.color);
  const [ready, setReady] = useState({});
  const canvasRef = useRef(null);
  const sheets = useRef({});
  const spin = useRef({ pos: 0, vel: 0, drag: null, raf: 0 });

  const S = SCENES[scene];
  const isPhoto = scene === 'key';
  const spool = SPOOLS[color];
  const ground = isPhoto ? S.ground : spool[1];
  const ink = isPhoto ? S.ink : spool[2];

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
    const sheet = SCENES[scene].sheet;
    if (!sheet) return undefined;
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

  const pick = (key) => {
    setScene(key);
    if (SCENES[key].color !== undefined) setColor(SCENES[key].color);
  };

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

  const showCanvas = !isPhoto && Boolean(ready[scene]);
  const href = isPhoto ? '/smart-keyholder' : scene === 'tree' ? holidayHref : '/catalog';

  return (
    <section className="a3-hero" aria-label="Банери" style={{ backgroundColor: ground, color: ink }}>
      <img
        className="a3-hero__photo"
        src="/images/smart-keyholder/deer-sunset-lamp.jpg"
        alt={isPhoto ? 'Розумна ключниця «Олені на заході сонця» з увімкненим підсвічуванням' : ''}
        style={{ opacity: isPhoto ? 1 : 0 }}
      />
      {!isPhoto && !showCanvas && <img className="a3-r a3-hero__obj" src={S.still} alt={S.alt} fetchPriority="high" />}
      <canvas
        ref={canvasRef}
        className="a3-r a3-hero__obj"
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label={S.alt || ''}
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
            <h1>{S.title}</h1>
            <p>{S.text}</p>
            <Link href={href} className="a3-btn" style={{ background: ink, color: ground }}>{S.cta}</Link>
          </div>
          <div className="a3-hero__bar">
            <div className="a3-hero__tabs" role="group" aria-label="Обрати банер">
              {Object.entries(SCENES).map(([key, s]) => (
                <button key={key} type="button" aria-pressed={key === scene} onClick={() => pick(key)}>{s.tab}</button>
              ))}
            </div>
            {!isPhoto && (
              <div className="a3-spools" role="group" aria-label="Колір пластику">
                <span className="a3-spools__name" style={{ marginRight: 10, fontWeight: 500 }}>Пластик: {spool[0].toLowerCase()}</span>
                {SPOOLS.map(([name, hex], i) => (
                  <button key={name} type="button" aria-label={name} aria-pressed={i === color} onClick={() => setColor(i)}>
                    <span style={{ background: hex, boxShadow: i === color ? `0 0 0 3px ${hex}, 0 0 0 6px ${ink}` : `0 0 0 2px ${ink}55` }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
