"use client";
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import CompareCut from '@/components/CompareCut';
import CategoryTile, { countLabel } from '@/components/CategoryTile';
import ProductCard from '@/components/ProductCard';

// Перший товар великий (2 × 2), решта заповнює ряди без самотніх карток
const pickRows = (list) => list.slice(0, list.length >= 9 ? 9 : list.length >= 5 ? 5 : 4);

const pad = { paddingTop: 'clamp(72px, 8vw, 112px)' };

/* ---------- Категорії ---------- */

export const TILE_ACCENTS = ['#ff7a5c', '#ff9dc0', '#8cc4ff', '#ffc64d'];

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

export function HomeCategories({ collections }) {
  const top = collections.slice(0, 3);
  const rest = collections.slice(3, 11);
  if (top.length === 0) return null;
  // Велика плитка + дві малі + ключниця складаються в рівний прямокутник; за меншої кількості малі розтягуються
  const sizeOf = (i) => (i === 0 ? 'l' : top.length === 2 ? 'w' : '');

  return (
    <section className="a3-wrap" style={pad} aria-label="Категорії">
      <div className="a3-cats">
        {top.map((c, i) => (
          <CategoryTile
            key={c.name}
            name={c.name}
            note={countLabel(c.count)}
            href={catalogHref(c.name)}
            cover={c.cover}
            render={renderFor(c.name)}
            accent={TILE_ACCENTS[i]}
            size={sizeOf(i)}
          />
        ))}
        <Link href="/smart-keyholder" className="a3-tile a3-tile--w a3-tile--key" style={{ '--accent': '#ffb352', gridRow: top.length === 1 ? 'span 2' : undefined }}>
          <img src="/images/smart-keyholder/man-dog-lake-lamp.jpg" alt="" loading="lazy" />
          <span className="a3-tile__head">
            <span className="a3-big a3-tile__name">Розумні ключниці</span>
            <span className="a3-tile__note">Світло за рухом, 1 200 ₴</span>
          </span>
          <span className="a3-tile__go" aria-hidden="true"><ArrowUpRight size={22} strokeWidth={2.5} /></span>
        </Link>
        {rest.map((c, i) => (
          <CategoryTile
            key={c.name}
            name={c.name}
            note={countLabel(c.count)}
            href={catalogHref(c.name)}
            cover={c.cover}
            render={renderFor(c.name)}
            accent={TILE_ACCENTS[(i + 3) % TILE_ACCENTS.length]}
            size={restSize(i, rest.length)}
          />
        ))}
      </div>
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

export function KeyholderSection() {
  const [on, setOn] = useState(false);
  const [near, setNear] = useState(false);
  const mouse = (v) => (e) => { if (e.pointerType === 'mouse') setNear(v); };

  return (
    <section className="a3-lamp" style={{ marginTop: 'clamp(80px, 9vw, 120px)' }}>
      <div className="a3-lamp__in">
        <div className="a3-lamp__txt">
          <h2 className="a3-h2--xl">Підійдіть ближче, і вона засвітиться</h2>
          <p style={{ margin: 0, fontSize: 18, maxWidth: '46ch' }}>Ключниця бачить рух за 2–3 метри, вмикає тепле світло і сама гасне через 20 секунд.</p>
          <dl>
            <dt className="a3-big">7–14 днів</dt><dd>без заряджання</dd>
            <dt className="a3-big">1,5 години</dt><dd>повна зарядка через Type-C</dd>
            <dt className="a3-big">5 гачків</dt><dd>для зв’язок ключів</dd>
          </dl>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Link href="/smart-keyholder" className="a3-btn" style={{ background: '#ffb352', color: '#1d1006' }}>Замовити за 1 200 ₴</Link>
            <button type="button" className="a3-btn a3-btn--line" aria-pressed={on} onClick={() => setOn(!on)}>{on ? 'Вимкнути світло' : 'Увімкнути світло'}</button>
          </div>
        </div>
        <div className={`a3-lamp__pic ${on || near ? 'is-lit' : ''}`} onPointerEnter={mouse(true)} onPointerLeave={mouse(false)}>
          <img src="/images/smart-keyholder/deer-sunset-lamp.jpg" alt="Ключниця «Олені на заході сонця»" loading="lazy" />
        </div>
      </div>
    </section>
  );
}

/* ---------- На замовлення ---------- */

export function CustomSection() {
  return (
    <section className="a3-wrap a3-custom" style={pad}>
      <CompareCut />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, alignItems: 'flex-start' }}>
        <h2 className="a3-h2--xl">Надрукуємо те, чого немає в каталозі</h2>
        <p style={{ margin: 0, fontSize: 18, maxWidth: '44ch' }}>Від простої деталі до складного механізму. Надішліть фото, заміри, креслення або STL. Вартість і термін назвемо після аналізу моделі.</p>
        <Link href="/custom-modeling" className="a3-btn">Надіслати ідею</Link>
      </div>
    </section>
  );
}

/* ---------- Доставка й оплата ---------- */

const FACTS = [
  ['По Україні', 'Нова Пошта та Укрпошта. Від 3 000 ₴ доставка безкоштовна.'],
  ['За кордон', 'Нова Пошта та Укрпошта.'],
  ['Оплата', 'Карткою онлайн або післяплата з авансом 50%.'],
  ['Матеріали', 'PLA для декору та іграшок, міцніший PETG для підставок і деталей.']
];

export function DeliveryFacts() {
  return (
    <section className="a3-wrap" style={{ ...pad, paddingBottom: 56 }}>
      <h2 className="a3-h2" style={{ marginBottom: 28 }}>Доставка й оплата</h2>
      {FACTS.map(([a, b]) => <div key={a} className="a3-row"><strong>{a}</strong><span>{b}</span></div>)}
    </section>
  );
}
