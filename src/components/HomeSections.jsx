"use client";
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import CompareCut from '@/components/CompareCut';
import CategoryTile, { countLabel } from '@/components/CategoryTile';
import ProductCard from '@/components/ProductCard';
import SiteLink from '@/components/SiteLink';
import { TILE_ACCENTS, colorOr, inkFor } from '@/lib/siteContent';

// Перший товар великий (2 × 2), решта заповнює ряди без самотніх карток
const pickRows = (list) => list.slice(0, list.length >= 9 ? 9 : list.length >= 5 ? 5 : 4);

const pad = { paddingTop: 'clamp(72px, 8vw, 112px)' };

/* ---------- Категорії ---------- */

export { TILE_ACCENTS };

// Рендер замість фото, якщо в колекції ще немає жодного зображення
const RENDERS = [
  [/новоріч|різдв|свят/i, 'ball'],
  [/фігур|іграш|твар/i, 'bear'],
  [/органай|підстав|полиц|тримач/i, 'org'],
  [/ваз|декор|дім|інтер/i, 'vase'],
  [/.*/, 'gear']
];
export const renderFor = (name) => RENDERS.find(([re]) => re.test(name))[1];

export const catalogHref = (name) => `/catalog?category=${encodeURIComponent(name)}`;

export function useCollections(products, covers) {
  return useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      if (!p.category) return;
      const c = map.get(p.category) || { name: p.category, count: 0, cover: covers[p.category] || '' };
      c.count += 1;
      if (!c.cover && p.image_url) c.cover = p.image_url;
      map.set(p.category, c);
    });
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [products, covers]);
}

// Решта колекцій завжди складається в повні ряди по чотири: зайве місце забирають перші плитки
const restSize = (i, n) => {
  const extra = n % 4;
  if (extra === 1 && i === 0) return 'f';
  if (extra === 2 && i < 2) return 'w';
  if (extra === 3 && i === 0) return 'w';
  return '';
};

/** Порядок, приховані, назви й кольори плиток з адмінки. */
export function arrangeTiles(collections, tiles) {
  const pos = new Map((tiles.order || []).map((n, i) => [n, i]));
  const at = (c) => (pos.has(c.name) ? pos.get(c.name) : 1000);
  return collections
    .filter((c) => !(tiles.hidden || []).includes(c.name))
    .map((c, i) => ({ c, i }))
    .sort((a, b) => at(a.c) - at(b.c) || a.i - b.i)
    .map(({ c }) => c);
}

export function HomeCategories({ collections, tiles, keyTile, products, onProduct }) {
  const list = arrangeTiles(collections, tiles);
  const top = list.slice(0, 3);
  if (top.length === 0) return null;
  // Велика плитка + дві малі + широка складаються в рівний прямокутник; за меншої кількості малі розтягуються
  const key = keyTile.active !== false;
  const wide = !key && list.length > 3 ? list[3] : null;
  const rest = list.slice(wide ? 4 : 3, wide ? 12 : 11);
  const closed = key || wide;
  const sizeOf = (i) => (i === 0 ? 'l' : top.length === 2 || !closed ? 'w' : '');
  const tile = (c, i, size) => (
    <CategoryTile
      key={c.name}
      name={tiles.titles?.[c.name] || c.name}
      note={countLabel(c.count)}
      href={catalogHref(c.name)}
      cover={c.cover}
      render={renderFor(c.name)}
      accent={colorOr(tiles.colors?.[c.name], TILE_ACCENTS[i % TILE_ACCENTS.length])}
      size={size}
      focus={tiles.focus?.[c.name]}
    />
  );

  return (
    <section className="a3-wrap" data-site="tiles" style={pad} aria-label="Категорії">
      <div className="a3-cats">
        {top.map((c, i) => tile(c, i, sizeOf(i)))}
        {key && (
          <SiteLink link={keyTile.link} title={keyTile.title} products={products} onProduct={onProduct} className="a3-tile a3-tile--w a3-tile--key" style={{ '--accent': colorOr(keyTile.color, '#ffb352'), gridRow: top.length === 1 ? 'span 2' : undefined }}>
            {keyTile.image && <img src={keyTile.image} alt="" loading="lazy" />}
            <span className="a3-tile__head">
              <span className="a3-big a3-tile__name">{keyTile.title}</span>
              {keyTile.note && <span className="a3-tile__note">{keyTile.note}</span>}
            </span>
            <span className="a3-tile__go" aria-hidden="true"><ArrowUpRight size={22} strokeWidth={2.5} /></span>
          </SiteLink>
        )}
        {wide && tile(wide, 3, 'w')}
        {rest.map((c, i) => tile(c, i + 3 + (wide ? 1 : 0), restSize(i, rest.length)))}
      </div>
    </section>
  );
}

/* ---------- Додаткові банери ---------- */

/** Банери, які власник додає між розділами головної. */
export function PromoStrips({ strips, place, products, onProduct }) {
  const list = strips.filter((s) => s.place === place && s.active !== false);
  if (list.length === 0) return null;
  return (
    <section className="a3-wrap" style={{ ...pad, display: 'grid', gap: 12 }} aria-label="Пропозиції">
      {list.map((s) => {
        const ground = colorOr(s.color, '#12141e');
        const ink = inkFor(ground);
        return (
          <div key={s.id} data-site={`strip-${s.id}`} className="a3-strip" style={{ background: ground, color: ink }}>
            {s.image && <img className={s.fit === 'object' ? 'is-object' : ''} src={s.image} alt="" loading="lazy" />}
            <div className="a3-strip__txt">
              <h2 className="a3-h2--xl">{s.title}</h2>
              {s.text && <p>{s.text}</p>}
              {s.button && <SiteLink link={s.link} title={s.title} products={products} onProduct={onProduct} className="a3-btn" style={{ background: ink, color: ground }}>{s.button}</SiteLink>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/* ---------- Хіти та новинки ---------- */

export function HomeShelf({ products, loading, cart, addToCart, onProductClick }) {
  const [tab, setTab] = useState('hits');
  const hits = useMemo(() => {
    const t = products.filter((p) => p.is_trending);
    return pickRows(t.length ? t : products);
  }, [products]);
  const fresh = useMemo(
    () => pickRows([...products].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))),
    [products]
  );
  const qty = useMemo(() => {
    const m = {};
    (cart || []).forEach((i) => { m[i.id] = (m[i.id] || 0) + (i.quantity || 1); });
    return m;
  }, [cart]);
  const list = tab === 'hits' ? hits : fresh;

  return (
    <section className="a3-wrap" style={pad} aria-label="Товари" aria-busy={loading}>
      <div className="a3-tabs">
        <button type="button" aria-pressed={tab === 'hits'} onClick={() => setTab('hits')}><h2 className="a3-h2">Хіти</h2></button>
        <button type="button" aria-pressed={tab === 'new'} onClick={() => setTab('new')}><h2 className="a3-h2">Новинки</h2></button>
        <Link href={tab === 'hits' ? '/hits' : '/catalog'} className="a3-link">{tab === 'hits' ? 'Усі хіти' : 'Увесь каталог'}</Link>
      </div>
      {loading ? (
        <div className="a3-shelf" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="a3-skel" />)}
        </div>
      ) : list.length === 0 ? (
        <p style={{ fontSize: 18, margin: 0 }}>Товари скоро з’являться. А поки можемо надрукувати щось саме для вас.</p>
      ) : (
        <div className="a3-shelf">
          {list.map((toy, i) => (
            <ProductCard key={`${tab}-${toy.id}`} featured={i === 0 && list.length >= 5} toy={toy} inCartQty={qty[toy.id] || 0} onProductClick={onProductClick} addToCart={addToCart} />
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------- Розумна ключниця ---------- */

export function KeyholderSection({ data, products, onProduct }) {
  const [on, setOn] = useState(false);
  const [near, setNear] = useState(false);
  const mouse = (v) => (e) => { if (e.pointerType === 'mouse') setNear(v); };

  return (
    <section className="a3-lamp" data-site="lamp" style={{ marginTop: 'clamp(80px, 9vw, 120px)' }}>
      <div className="a3-lamp__in">
        <div className="a3-lamp__txt">
          <h2 className="a3-h2--xl">{data.title}</h2>
          <p style={{ margin: 0, fontSize: 18, maxWidth: '46ch' }}>{data.text}</p>
          {data.facts.length > 0 && (
            <dl>
              {data.facts.map(([a, b], i) => <React.Fragment key={i}><dt className="a3-big">{a}</dt><dd>{b}</dd></React.Fragment>)}
            </dl>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {data.button && <SiteLink link={data.link} title={data.title} products={products} onProduct={onProduct} className="a3-btn" style={{ background: '#ffb352', color: '#1d1006' }}>{data.button}</SiteLink>}
            <button type="button" className="a3-btn a3-btn--line" aria-pressed={on} onClick={() => setOn(!on)}>{on ? 'Вимкнути світло' : 'Увімкнути світло'}</button>
          </div>
        </div>
        <div className={`a3-lamp__pic ${on || near ? 'is-lit' : ''}`} onPointerEnter={mouse(true)} onPointerLeave={mouse(false)}>
          {data.image && <img src={data.image} alt="" loading="lazy" />}
        </div>
      </div>
    </section>
  );
}

/* ---------- На замовлення ---------- */

export function CustomSection({ data, products, onProduct }) {
  return (
    <section className="a3-wrap a3-custom" data-site="custom" style={pad}>
      {data.image ? <img className="a3-custom__pic" src={data.image} alt="" loading="lazy" /> : <CompareCut />}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, alignItems: 'flex-start' }}>
        <h2 className="a3-h2--xl">{data.title}</h2>
        {data.text && <p style={{ margin: 0, fontSize: 18, maxWidth: '44ch' }}>{data.text}</p>}
        {data.button && <SiteLink link={data.link} title={data.title} products={products} onProduct={onProduct} className="a3-btn">{data.button}</SiteLink>}
      </div>
    </section>
  );
}

/* ---------- Доставка й оплата ---------- */

export function DeliveryFacts({ data }) {
  return (
    <section className="a3-wrap" data-site="delivery" style={{ ...pad, paddingBottom: 56 }}>
      <h2 className="a3-h2" style={{ marginBottom: 28 }}>{data.title}</h2>
      {data.rows.map(([a, b], i) => <div key={i} className="a3-row"><strong>{a}</strong><span>{b}</span></div>)}
    </section>
  );
}
