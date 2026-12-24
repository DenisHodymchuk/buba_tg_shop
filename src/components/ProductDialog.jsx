"use client";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Package, Plus, X } from 'lucide-react';
import { parseProductSizes, stripProductMeta } from '@/lib/productSizes';
import { photoEdge } from '@/lib/photoTone';

const SWATCH = {
  'білий': '#ffffff', 'чорний': '#000000', 'червоний': '#ef4444', 'синій': '#3b82f6',
  'зелений': '#22c55e', 'жовтий': '#eab308', 'помаранчевий': '#f97316', 'фіолетовий': '#a855f7',
  'рожевий': '#ec4899', 'сірий': '#71717a', 'золотий': '#fbbf24', 'срібний': '#e4e4e7',
};
const swatch = (name) => {
  const n = name.toLowerCase();
  if (n.includes('веселк')) return 'linear-gradient(to right, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7)';
  return SWATCH[n] || (/^#[0-9a-f]{3,8}$/i.test(n) ? n : null);
};

/** Фото в картці: студійне зливається з тлом, звичайне заповнює всю половину. */
function Photo({ src, alt, onEdge }) {
  const [plain, setPlain] = useState(false);
  const [fit, setFit] = useState('');

  const onLoad = (e) => {
    const img = e.currentTarget;
    const edge = plain ? null : photoEdge(img);
    if (edge?.dark) {
      setFit('is-studio');
      onEdge(edge.color);
      return;
    }
    // заповнюємо кадр, лише якщо обріжеться небагато; інакше показуємо фото цілим
    const box = img.parentElement.getBoundingClientRect();
    const k = (img.naturalWidth / img.naturalHeight) / (box.width / box.height);
    setFit(Math.min(k, 1 / k) > 0.72 ? 'is-cover' : 'is-whole');
  };

  return (
    <img
      key={plain ? 'plain' : 'cors'}
      className={fit}
      src={src}
      alt={alt}
      crossOrigin={plain ? undefined : 'anonymous'}
      onLoad={onLoad}
      onError={() => setPlain(true)}
    />
  );
}

/** Вікно товару. */
export default function ProductDialog({ product, inCartQty = 0, onClose, addToCart }) {
  const [idx, setIdx] = useState(0);
  const [sizeIdx, setSizeIdx] = useState(0);
  const [ground, setGround] = useState('#12141e');
  const reduced = useReducedMotion();
  const box = useRef(null);
  const swipe = useRef(null);

  const media = useMemo(() => {
    const photos = [...new Set([product.image_url, ...(product.image_urls || [])].filter(Boolean))].map((src) => ({ src }));
    return product.model_3d ? [{ model: product.model_3d }, ...photos] : photos;
  }, [product]);
  const current = media[Math.min(idx, media.length - 1)];
  const many = media.length > 1;
  const step = (d) => setIdx((i) => (i + d + media.length) % media.length);

  const sizes = useMemo(() => parseProductSizes(product), [product]);
  const size = sizes[Math.min(sizeIdx, Math.max(0, sizes.length - 1))] || null;
  const discount = Number(product.discount) || 0;
  const cut = (v) => Math.round(v * (1 - discount / 100));
  const base = size ? size.price : (Number(product.price) || 0);
  const colors = (product.colors || '').split(',').map((c) => c.trim()).filter(Boolean);
  const description = stripProductMeta(product.description) || 'Якісний 3D-друкований виріб власного виробництва.';

  // сторінка під вікном не прокручується, а фокус після закриття повертається на картку
  useEffect(() => {
    const before = document.activeElement;
    const root = document.documentElement;
    const { overflow } = root.style;
    const { paddingRight } = document.body.style;
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden';
    if (bar > 0) document.body.style.paddingRight = `${bar}px`;
    box.current?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
    if (many && e.target.tagName !== 'MODEL-VIEWER') {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    }
    if (e.key === 'Tab') {
      const all = [...box.current.querySelectorAll('button, [tabindex="0"], model-viewer')];
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  const onPointerUp = (e) => {
    if (!swipe.current || !many) return;
    const dx = e.clientX - swipe.current.x;
    const dy = e.clientY - swipe.current.y;
    swipe.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  };

  const shift = reduced ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.98 };

  return (
    <div className="a3-pd">
      <motion.div className="a3-pd__veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        ref={box}
        className="a3-pd__box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="a3-pd-name"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={shift}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={shift}
        transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ '--ground': ground }}
      >
        <button type="button" className="a3-pd__round a3-pd__close" aria-label="Закрити" onClick={onClose}><X size={22} strokeWidth={2.5} /></button>

        <div className="a3-pd__scroll">
          <div
            className="a3-pd__media"
            onPointerDown={(e) => { swipe.current = !current?.model && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY } : null; }}
            onPointerUp={onPointerUp}
            onPointerCancel={() => { swipe.current = null; }}
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={current?.model || current?.src || 'none'}
                className="a3-pd__pic"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                {current?.model ? (
                  <model-viewer
                    src={current.model}
                    alt={product.name}
                    auto-rotate
                    camera-controls
                    touch-action="pan-y"
                    shadow-intensity="1"
                    environment-image="neutral"
                    style={{ width: '100%', height: '100%', background: 'transparent' }}
                  />
                ) : current ? (
                  <Photo src={current.src} alt={product.name} onEdge={setGround} />
                ) : (
                  <span className="a3-pd__none"><Package size={56} aria-hidden="true" /></span>
                )}
              </motion.div>
            </AnimatePresence>

            {many && (
              <div className="a3-pd__nav">
                <div className="a3-pd__thumbs" role="group" aria-label="Фото товару">
                  {media.map((m, i) => (
                    <button key={m.model || m.src} type="button" aria-pressed={i === idx} aria-label={m.model ? '3D-модель' : `Фото ${i + 1}`} onClick={() => setIdx(i)}>
                      {m.model ? '3D' : <img src={m.src} alt="" />}
                    </button>
                  ))}
                </div>
                <div className="a3-pd__arrows">
                  <button type="button" className="a3-pd__round" aria-label="Попереднє фото" onClick={() => step(-1)}><ChevronLeft size={24} strokeWidth={2.5} /></button>
                  <button type="button" className="a3-pd__round" aria-label="Наступне фото" onClick={() => step(1)}><ChevronRight size={24} strokeWidth={2.5} /></button>
                </div>
              </div>
            )}
          </div>

          <div className="a3-pd__side">
            <div className="a3-pd__info">
              {product.category && <span className="a3-pd__cat">{product.category}</span>}
              <h2 id="a3-pd-name" className={product.name?.length > 28 ? 'is-long' : undefined}>{product.name}</h2>
              {sizes.length > 0 && (
                <div className="a3-pd__sizes" role="group" aria-label="Розмір">
                  {sizes.map((s, i) => (
                    <button key={`${s.label}-${i}`} type="button" aria-pressed={s === size} onClick={() => setSizeIdx(i)}>
                      <strong>{s.label}</strong><span>{cut(s.price).toLocaleString('uk-UA')} ₴</span>
                    </button>
                  ))}
                </div>
              )}
              <p>{description}</p>
              <dl>
                <div><dt>Матеріал</dt><dd>{product.plastic_type || 'PLA Eco'}</dd></div>
                {product.weight && <div><dt>Вага</dt><dd>{product.weight}</dd></div>}
                {colors.length > 0 && (
                  <div><dt>Кольори</dt><dd className="a3-pd__colors">
                    {colors.map((c) => <span key={c}>{swatch(c) && <i style={{ background: swatch(c) }} />}{c}</span>)}
                  </dd></div>
                )}
              </dl>
            </div>
            <div className="a3-pd__buy">
              <div className="a3-pd__price">{cut(base).toLocaleString('uk-UA')} ₴{discount > 0 && <s>{base.toLocaleString('uk-UA')} ₴</s>}</div>
              <button
                type="button"
                className="a3-btn"
                onClick={() => { addToCart({ ...product, selectedSize: size?.label || '', price: base }); onClose(); }}
              >
                <Plus size={20} strokeWidth={3} />{inCartQty > 0 ? `Додати ще (є ${inCartQty})` : 'В кошик'}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
