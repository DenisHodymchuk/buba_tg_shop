"use client";
import React, { useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { Check, Package, Plus } from 'lucide-react';
import { parseProductSizes } from '@/lib/productSizes';
import { photoEdge, photoFloor } from '@/lib/photoTone';

const SPRING = { stiffness: 170, damping: 20, mass: 0.7 };

/** Картка-постер: фото на всю площу, підпис лежить на ньому. `featured` робить її великою. */
export default function ProductCard({ toy, inCartQty = 0, onProductClick, addToCart, featured = false }) {
  const [sizeIdx, setSizeIdx] = useState(0);
  const [floor, setFloor] = useState(null);
  const [studio, setStudio] = useState(false);
  const [plainLoad, setPlainLoad] = useState(false);
  const floorRead = useRef(false);
  const reduced = useReducedMotion();

  // Глибина: картка злегка нахиляється, а фото всередині зсувається їй назустріч
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const tilt = featured ? 3 : 6;
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-tilt, tilt]), SPRING);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [tilt, -tilt]), SPRING);
  const x = useSpring(useTransform(px, [-0.5, 0.5], [12, -12]), SPRING);
  const y = useSpring(useTransform(py, [-0.5, 0.5], [12, -12]), SPRING);

  const sizes = useMemo(() => parseProductSizes(toy), [toy]);
  const activeIdx = Math.min(sizeIdx, Math.max(0, sizes.length - 1));
  const activeSize = sizes[activeIdx] || null;
  const basePrice = activeSize ? activeSize.price : (Number(toy.price) || 0);
  const hasDiscount = Number(toy.discount) > 0;
  const finalPrice = Math.round(basePrice * (1 - (toy.discount || 0) / 100));
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };

  const onMove = (e) => {
    if (reduced || toy.model_3d || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => { px.set(0); py.set(0); };

  const readFloor = (img) => {
    if (floorRead.current || !img?.naturalWidth) return;
    floorRead.current = true;
    // на темному студійному тлі картка бере точний колір тла, на світлому — затемнений
    const edge = photoEdge(img);
    const t = edge?.dark ? edge.rgb : photoFloor(img);
    if (t) setFloor(t);
    setStudio(Boolean(edge?.dark));
  };

  return (
    <div className={`a3-poster ${featured ? 'a3-poster--big' : ''}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      <motion.article
        className="a3-poster__card"
        style={{ rotateX, rotateY, ...(floor ? { '--floor': floor } : null) }}
        onClick={() => onProductClick?.(toy)}
      >
        {toy.model_3d ? (
          <model-viewer
            src={toy.model_3d}
            alt={toy.name}
            poster={toy.image_url || undefined}
            loading="lazy"
            auto-rotate
            camera-controls
            touch-action="pan-y"
            shadow-intensity="1"
            environment-image="neutral"
            style={{ position: 'absolute', inset: '0 0 22%', width: '100%', height: '78%', background: 'transparent' }}
          />
        ) : toy.image_url ? (
          <motion.div className={`a3-poster__photo ${studio ? 'is-studio' : ''}`} style={{ x, y }}>
            {/* crossOrigin потрібен, щоб прочитати тон; якщо сервер його не дозволяє, фото вантажиться звичайно */}
            <img
              key={plainLoad ? 'plain' : 'cors'}
              src={toy.image_url}
              alt={toy.name}
              loading="lazy"
              crossOrigin={plainLoad ? undefined : 'anonymous'}
              onLoad={(e) => { if (!plainLoad) readFloor(e.currentTarget); }}
              onError={() => setPlainLoad(true)}
            />
          </motion.div>
        ) : (
          <div className="a3-poster__empty"><Package size={40} aria-hidden="true" /></div>
        )}

        {(toy.is_trending || hasDiscount || toy.model_3d) && (
          <div className="a3-poster__tags">
            {hasDiscount && <span className="is-sale">−{toy.discount}%</span>}
            {toy.is_trending && <span>Хіт</span>}
            {toy.model_3d && <span>3D</span>}
          </div>
        )}

        <div className="a3-poster__text">
          <h3 className={toy.name?.length > 28 ? 'is-long' : undefined}><button type="button" onClick={stop(() => onProductClick?.(toy))}>{toy.name}</button></h3>
          {sizes.length > 0 && (
            <div className="a3-poster__sizes" role="group" aria-label="Розмір">
              {sizes.map((s, i) => (
                <button key={`${s.label}-${i}`} type="button" aria-pressed={i === activeIdx} onClick={stop(() => setSizeIdx(i))}>{s.label}</button>
              ))}
            </div>
          )}
          <div className="a3-poster__buy">
            <div className="a3-poster__price">
              {finalPrice.toLocaleString('uk-UA')} ₴
              {hasDiscount && <s>{basePrice.toLocaleString('uk-UA')} ₴</s>}
            </div>
            <motion.button
              type="button"
              className={`a3-poster__add ${inCartQty > 0 ? 'is-in' : ''}`}
              aria-label={inCartQty > 0 ? `У кошику ${inCartQty}. Додати ще: ${toy.name}` : `Додати в кошик: ${toy.name}`}
              whileTap={{ scale: 0.88 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              onClick={stop(() => addToCart({ ...toy, selectedSize: activeSize?.label || '', price: basePrice }))}
            >
              {inCartQty > 0 ? <Check size={22} strokeWidth={3} /> : <Plus size={22} strokeWidth={3} />}
              <span>{inCartQty > 0 ? inCartQty : 'В кошик'}</span>
            </motion.button>
          </div>
        </div>
      </motion.article>
    </div>
  );
}
