"use client";
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import StoreShell from '@/components/StoreShell';
import ProductCard from '@/components/ProductCard';
import { supabase } from '@/lib/supabase';
import { parseProductSizes } from '@/lib/productSizes';
import { photoEdge } from '@/lib/photoTone';
import { colorOr, inkFor } from '@/lib/siteContent';
import { useSiteContent } from '@/lib/useSiteContent';

const NIGHT = { ink: '#fbfcfa', ground: '#12141e' };
const SORTS = [['featured', 'Усі'], ['price_asc', 'Дешевші'], ['price_desc', 'Дорожчі']];

const priceOf = (p) => (Number(p.price) || 0) * (1 - (Number(p.discount) || 0) / 100);

/** Банер хітів: виріб на пів екрана, а тло сторінки продовжує тло його фото. */
function HitsHero({ data, list, cartQty, addToCart, onOpen, onTone }) {
  const [idx, setIdx] = useState(0);
  const [sizeIdx, setSizeIdx] = useState(0);
  const [edges, setEdges] = useState({});
  const toy = list[Math.min(idx, list.length - 1)];
  const accent = colorOr(data.color, '#f2b32a');

  const sizes = useMemo(() => parseProductSizes(toy), [toy]);
  const size = sizes[Math.min(sizeIdx, Math.max(0, sizes.length - 1))] || null;
  const base = size ? size.price : Number(toy.price) || 0;
  const hasDiscount = Number(toy.discount) > 0;
  const price = Math.round(base * (1 - (toy.discount || 0) / 100));
  const edge = edges[toy.id];
  const ground = edge?.dark ? edge.color : NIGHT.ground;
  const qty = cartQty[toy.id] || 0;

  useEffect(() => { onTone?.(NIGHT.ink, ground); }, [ground, onTone]);

  const read = (id) => (e) => {
    const t = photoEdge(e.currentTarget);
    if (t) setEdges((m) => (m[id] ? m : { ...m, [id]: t }));
  };
  const pick = (i) => { setIdx(i); setSizeIdx(0); };

  return (
    <section className="a3-hero a3-hits" data-site="hits" style={{ backgroundColor: ground, color: NIGHT.ink }}>
      <AnimatePresence initial={false}>
        <motion.div
          key={toy.id}
          className={`a3-hits__pic ${edge && !edge.dark ? 'is-framed' : ''}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
        >
          {toy.image_url && <HeroPhoto src={toy.image_url} alt={toy.name} onLoad={read(toy.id)} />}
        </motion.div>
      </AnimatePresence>

      <div className="a3-hero__in">
        <div className="a3-wrap">
          <div className="a3-hits__txt">
            <h1 className={data.title.length > 9 ? 'is-long' : undefined} style={{ color: accent }}>{data.title}</h1>
            <h2>{toy.name}</h2>
            {sizes.length > 0 && (
              <div className="a3-poster__sizes" role="group" aria-label="Розмір">
                {sizes.map((s, i) => (
                  <button key={`${s.label}-${i}`} type="button" aria-pressed={s === size} onClick={() => setSizeIdx(i)}>{s.label}</button>
                ))}
              </div>
            )}
            <div className="a3-hits__buy">
              <span className="a3-hits__price">{price.toLocaleString('uk-UA')} ₴{hasDiscount && <s>{base.toLocaleString('uk-UA')} ₴</s>}</span>
              <button type="button" className="a3-btn" style={{ background: accent, color: inkFor(accent) }} onClick={() => addToCart({ ...toy, selectedSize: size?.label || '', price: base })}>
                {qty > 0 ? <><Check size={20} strokeWidth={3} />У кошику: {qty}</> : <><Plus size={20} strokeWidth={3} />В кошик</>}
              </button>
              <button type="button" className="a3-btn a3-btn--line" onClick={() => onOpen(toy)}>Детальніше</button>
            </div>
          </div>
          {list.length > 1 && (
            <div className="a3-hits__thumbs" role="group" aria-label="Обрати хіт">
              {list.map((p, i) => (
                <button key={p.id} type="button" aria-pressed={i === idx} aria-label={p.name} title={p.name} onClick={() => pick(i)}>
                  {p.image_url && <img src={p.image_url} alt="" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function HeroPhoto({ src, alt, onLoad }) {
  const [plain, setPlain] = useState(false);
  return (
    <img
      key={plain ? 'plain' : 'cors'}
      src={src}
      alt={alt}
      crossOrigin={plain ? undefined : 'anonymous'}
      onLoad={plain ? undefined : onLoad}
      onError={() => setPlain(true)}
    />
  );
}

function HitsContent({ data, cart, addToCart, searchQuery, setSelectedProduct, setHeroInk }) {
  const [hits, setHits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('featured');

  useEffect(() => {
    let active = true;
    async function loadHits() {
      if (supabase) {
        const { data: rows, error } = await supabase
          .from('products')
          .select('*')
          .eq('is_trending', true)
          .order('created_at', { ascending: false });
        if (active && !error && Array.isArray(rows)) setHits(rows.filter((p) => !p.is_hidden));
      }
      if (active) setLoading(false);
    }
    loadHits();
    return () => { active = false; };
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const list = useMemo(() => {
    const out = q ? hits.filter((p) => `${p.name || ''} ${p.category || ''}`.toLowerCase().includes(q)) : [...hits];
    if (sortBy === 'price_asc') out.sort((a, b) => priceOf(a) - priceOf(b));
    if (sortBy === 'price_desc') out.sort((a, b) => priceOf(b) - priceOf(a));
    return out;
  }, [hits, q, sortBy]);

  // у банері обрані в адмінці товари, а якщо не обрано, чотири найновіші хіти
  const featured = useMemo(() => {
    const chosen = data.products.map((id) => hits.find((p) => String(p.id) === String(id))).filter(Boolean);
    return chosen.length ? chosen.slice(0, 6) : hits.slice(0, 4);
  }, [hits, data.products]);

  const cartQty = useMemo(() => {
    const m = {};
    (cart || []).forEach((i) => { m[i.id] = (m[i.id] || 0) + (i.quantity || 1); });
    return m;
  }, [cart]);

  return (
    <>
      {!q && (hits.length > 0 ? (
        <HitsHero data={data} list={featured} cartQty={cartQty} addToCart={addToCart} onOpen={setSelectedProduct} onTone={setHeroInk} />
      ) : (
        <section className="a3-hero a3-hits" aria-busy={loading} style={{ backgroundColor: NIGHT.ground, color: NIGHT.ink }}>
          <div className="a3-hero__in"><div className="a3-wrap"><div className="a3-hits__txt">
            <h1 className={data.title.length > 9 ? 'is-long' : undefined} style={{ color: colorOr(data.color, '#f2b32a') }}>{data.title}</h1>
            {!loading && <p style={{ fontSize: 19, margin: 0 }}>Добірка ще збирається. Подивіться весь каталог.</p>}
            {!loading && <Link href="/catalog" className="a3-btn" style={{ background: '#f2b32a', color: '#1d1503', alignSelf: 'flex-start' }}>Відкрити каталог</Link>}
          </div></div></div>
        </section>
      ))}

      {(loading || hits.length > 0) && (
        <section className="a3-wrap" style={{ paddingTop: q ? 40 : 'clamp(56px, 6vw, 84px)', paddingBottom: 40 }}>
          <div className="a3-hits__bar">
            <h2 className="a3-h2">{q ? 'Знайдені хіти' : 'Уся добірка'}</h2>
            <div className="a3-pick" role="radiogroup" aria-label="Сортування">
              {SORTS.map(([id, label]) => (
                <label key={id}><input type="radio" name="hits-sort" checked={sortBy === id} onChange={() => setSortBy(id)} /><span>{label}</span></label>
              ))}
            </div>
          </div>
          {loading ? (
            <div className="a3-shelf" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="a3-skel" />)}</div>
          ) : list.length === 0 ? (
            <p style={{ fontSize: 18 }}>За цим запитом хітів немає. <Link href="/catalog" className="a3-link">Шукати в каталозі</Link></p>
          ) : (
            <div className="a3-shelf">
              {list.map((toy) => (
                <ProductCard key={toy.id} toy={toy} inCartQty={cartQty[toy.id] || 0} onProductClick={setSelectedProduct} addToCart={addToCart} />
              ))}
            </div>
          )}
          <div style={{ marginTop: 40, display: 'flex', justifyContent: 'center' }}>
            <Link href="/catalog" className="a3-btn">Увесь каталог</Link>
          </div>
        </section>
      )}
    </>
  );
}

export default function HitsPage({ initial }) {
  const { content } = useSiteContent(initial);
  return (
    <StoreShell overHero tone={NIGHT}>
      {(shop) => <HitsContent data={content.hits} {...shop} />}
    </StoreShell>
  );
}
