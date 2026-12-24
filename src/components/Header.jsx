"use client";
import React, { useEffect, useRef, useState } from 'react';
import { Search, Snowflake, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_LINKS = [
  { href: '/catalog', label: 'Каталог' },
  { href: '/hits', label: 'Хіти' },
  { href: '/custom-modeling', label: 'На замовлення' },
  { href: '/delivery', label: 'Доставка' },
  { href: '/faq', label: 'Питання' }
];

function SearchField({ value, onChange, className = '', style, autoFocus }) {
  return (
    <div className={`a3-search ${className}`} style={style}>
      <Search size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
      <input type="text" enterKeyHint="search" value={value} autoFocus={autoFocus} placeholder="Пошук" aria-label="Пошук товарів" onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" aria-label="Очистити пошук" onClick={() => onChange('')}><X size={16} /></button>}
    </div>
  );
}

export default function Header({ cartCount, onOpenCart, onSearch, overHero = false, heroTone, snow }) {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  // top: прозора на самому верху; hero: колір банера; page: світла, коли банер позаду
  const [zone, setZone] = useState('top');
  const headRef = useRef(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!overHero) return undefined;
    const onScroll = () => {
      const hero = document.querySelector('.a3-hero');
      const end = (hero?.offsetHeight || 700) - (headRef.current?.offsetHeight || 76);
      setZone(window.scrollY >= end ? 'page' : window.scrollY > 4 ? 'hero' : 'top');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [overHero]);

  const search = (val) => { setQuery(val); onSearch?.(val); };
  const links = NAV_LINKS.map((l) => (
    <Link key={l.href} href={l.href} aria-current={pathname === l.href ? 'page' : undefined}>{l.label}</Link>
  ));

  return (
    <header
      ref={headRef}
      className={`a3-head ${overHero ? `a3-head--${zone}` : ''}`}
      style={overHero ? { position: 'fixed', '--hero-ink': heroTone?.ink, '--hero-ground': heroTone?.ground } : undefined}
    >
      <div className="a3-wrap">
        <div className="a3-head__row">
          <Link href="/" className="a3-big a3-head__logo">ANDE3D</Link>
          <nav className="a3-nav a3-only-d" aria-label="Головне меню">{links}</nav>
          <SearchField value={query} onChange={search} className="a3-only-d" style={{ marginLeft: 'auto', width: 210 }} />
          <button
            type="button"
            className="a3-head__cart a3-only-m"
            aria-label={searchOpen ? 'Закрити пошук' : 'Відкрити пошук'}
            aria-expanded={searchOpen}
            onClick={() => { if (searchOpen) search(''); setSearchOpen(!searchOpen); }}
            style={{ marginLeft: 'auto', width: 46, padding: 0, alignItems: 'center', justifyContent: 'center' }}
          >
            {searchOpen ? <X size={18} /> : <Search size={18} />}
          </button>
          {snow?.allowed && (
            <button
              type="button"
              className={`a3-head__cart a3-head__snow ${snow.enabled ? '' : 'is-off'}`}
              aria-pressed={snow.enabled}
              aria-label="Сніг на сайті"
              title={snow.enabled ? 'Вимкнути сніг' : 'Увімкнути сніг'}
              onClick={snow.toggle}
            >
              <Snowflake size={20} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="a3-head__cart" onClick={onOpenCart}>Кошик{cartCount > 0 ? ` ${cartCount}` : ''}</button>
        </div>
        <div className="a3-only-m a3-head__more">
          {searchOpen
            ? <SearchField value={query} onChange={search} autoFocus style={{ flex: 1 }} />
            : <nav className="a3-nav" aria-label="Меню">{links}</nav>}
        </div>
      </div>
    </header>
  );
}
