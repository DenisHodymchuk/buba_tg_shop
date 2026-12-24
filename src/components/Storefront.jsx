"use client";
import React, { useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Percent, X, ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import ProductCard from '@/components/ProductCard';
import CategoryTile, { countLabel } from '@/components/CategoryTile';
import { TILE_ACCENTS, catalogHref, renderFor } from '@/components/HomeSections';

function SectionActionLink({ href, label }) {
  const [hovered, setHovered] = useState(false);

  return (
    <Link
      href={href}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        height: 32,
        padding: '0 13px',
        borderRadius: 999,
        background: hovered ? '#ffffff' : '#fbfcfa',
        border: hovered
          ? '1px solid rgba(22, 26, 23, 0.27)'
          : '1px solid rgba(22, 26, 23, 0.153)',
        color: '#161a17',
        fontSize: 14,
        fontWeight: 600,
        textDecoration: 'none',
        whiteSpace: 'nowrap',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        transition: 'background-color 0.16s ease, border-color 0.16s ease'
      }}
    >
      <span>{label}</span>
      <ArrowRight
        size={13}
        style={{
          color: '#161a17',
          transform: hovered ? 'translateX(2px)' : 'translateX(0)',
          transition: 'transform 0.16s ease'
        }}
      />
    </Link>
  );
}

export default function Storefront({
  addToCart,
  searchQuery,
  onProductClick,
  cart = [],
  onProductsLoaded,
  onlyTrending = false,
  hideBestsellers = false,
  bestsellersOnly = false,
  homeMode = false
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const idsParam = searchParams?.get('ids') || '';
  const categoryParam = searchParams?.get('category') || '';
  const bannerTitleParam = searchParams?.get('bannerTitle') || '';

  const selectedIdsSet = useMemo(() => {
    if (!idsParam) return null;
    const list = idsParam.split(',').map(s => s.trim()).filter(Boolean);
    return list.length > 0 ? new Set(list) : null;
  }, [idsParam]);

  const [products, setProducts] = useState([]);
  const [collectionCovers, setCollectionCovers] = useState({});
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('Всі');
  const [sortBy, setSortBy] = useState('popular');
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (categoryParam) {
      setActiveCategory(categoryParam);
    }
  }, [categoryParam]);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    async function fetchProducts() {
      setLoading(true);
      if (!supabase) { setLoading(false); return; }
      const [{ data }, { data: coversRow }] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .order('is_trending', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('settings')
          .select('value')
          .eq('key', 'collection_covers')
          .single(),
      ]);
      if (coversRow?.value && typeof coversRow.value === 'object') {
        setCollectionCovers(coversRow.value);
      }
      if (data) {
        const visible = data.filter(p => !p.is_hidden);
        setProducts(visible);
        // старе посилання на перейменовану категорію показує весь каталог, а не порожню сторінку
        setActiveCategory(prev => (prev === 'Всі' || visible.some(p => p.category === prev) ? prev : 'Всі'));
        onProductsLoaded?.(visible);
      }
      setLoading(false);
    }
    fetchProducts();
  }, []);

  const categoriesWithCounts = useMemo(() => {
    const counts = { 'Всі': products.length };
    products.forEach(p => {
      if (p.category) {
        counts[p.category] = (counts[p.category] || 0) + 1;
      }
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [products]);

  const filtered = useMemo(() => {
    let result = onlyTrending ? products.filter(p => p.is_trending) : [...products];
    if (selectedIdsSet) {
      result = result.filter(p => selectedIdsSet.has(String(p.id)));
    }
    if (activeCategory !== 'Всі') {
      result = result.filter(p => p.category === activeCategory);
    }
    if (onlyDiscounted) {
      result = result.filter(p => Number(p.discount) > 0);
    }
    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(p =>
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'price_asc') {
      result.sort((a, b) => {
        const pa = a.price * (1 - (a.discount || 0) / 100);
        const pb = b.price * (1 - (b.discount || 0) / 100);
        return pa - pb;
      });
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => {
        const pa = a.price * (1 - (a.discount || 0) / 100);
        const pb = b.price * (1 - (b.discount || 0) / 100);
        return pb - pa;
      });
    } else if (sortBy === 'discount') {
      result.sort((a, b) => (b.discount || 0) - (a.discount || 0));
    }

    return result;
  }, [products, activeCategory, onlyDiscounted, searchQuery, sortBy]);

  const collections = useMemo(() => {
    const map = new Map();
    products.forEach(p => {
      if (!p.category) return;
      const existing = map.get(p.category) || {
        name: p.category,
        count: 0,
        coverImage: collectionCovers[p.category] || '',
      };
      existing.count += 1;
      if (!existing.coverImage && p.image_url) {
        existing.coverImage = p.image_url;
      }
      map.set(p.category, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [products, collectionCovers]);

  const bestsellers = useMemo(() => {
    const trending = products.filter(p => p.is_trending);
    return trending.length > 0 ? trending : products.slice(0, 20);
  }, [products]);

  const bestsellersScrollRef = useRef(null);
  const bestsellersScrollPosRef = useRef(0);
  const bestsellersPausedRef = useRef(false);
  const bestsellersManualTimeoutRef = useRef(null);
  const shouldLoopBestsellers = bestsellers.length > (isMobile ? 2 : 5);
  const displayedBestsellers = useMemo(
    () => (shouldLoopBestsellers ? [...bestsellers, ...bestsellers] : bestsellers),
    [bestsellers, shouldLoopBestsellers]
  );

  useEffect(() => {
    if (!shouldLoopBestsellers) return;
    let rafId;
    let lastTime = performance.now();
    const speedPxPerSec = isMobile ? 28 : 36;
    if (bestsellersScrollRef.current) {
      bestsellersScrollPosRef.current = bestsellersScrollRef.current.scrollLeft;
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const el = bestsellersScrollRef.current;
      if (el && !bestsellersPausedRef.current) {
        bestsellersScrollPosRef.current += speedPxPerSec * dt;
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > 0 && bestsellersScrollPosRef.current >= halfWidth) {
          bestsellersScrollPosRef.current -= halfWidth;
        }
        el.scrollLeft = bestsellersScrollPosRef.current;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [shouldLoopBestsellers, isMobile]);

  const showCollections = !onlyTrending && !selectedIdsSet && activeCategory === 'Всі' && !(searchQuery && searchQuery.trim()) && collections.length > 0;
  const showBestsellers = !onlyTrending && !hideBestsellers && activeCategory === 'Всі' && !onlyDiscounted && !(searchQuery && searchQuery.trim()) && bestsellers.length > 0;

  const cartQtyMap = useMemo(() => {
    const map = {};
    (cart || []).forEach(item => {
      map[item.id] = (map[item.id] || 0) + (item.quantity || 1);
    });
    return map;
  }, [cart]);

  if (loading) {
    return (
      <div style={{ maxWidth: 1360, margin: '0 auto', padding: '80px 20px', display: 'flex', justifyContent: 'center' }}>
        <div style={{
          width: 34,
          height: 34,
          border: '2.5px solid rgba(22, 26, 23, 0.15)',
          borderTopColor: '#161a17',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
      </div>
    );
  }

  return (
    <div style={{
      maxWidth: 1360,
      margin: '0 auto',
      padding: isMobile ? '0 20px 32px' : '0 40px 44px',
      width: '100%',
      position: 'relative',
      zIndex: 10
    }}>
      {/* Bestsellers Section (compact, above Collections) */}
      {showBestsellers && (
        <section id="bestsellers" style={{ paddingTop: isMobile ? 16 : 24, paddingBottom: isMobile ? 10 : 14 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: isMobile ? 10 : 14
          }}>
            <h2 style={{
              fontSize: isMobile ? 36 : 46,
              fontWeight: 800,
              color: '#161a17',
              margin: 0,
              letterSpacing: '-0.02em'
            }}>
              Хіти продажів
            </h2>

            <SectionActionLink href="/hits" label="Дивитись усі" />
          </div>

          <div
            ref={bestsellersScrollRef}
            onMouseEnter={() => { bestsellersPausedRef.current = true; }}
            onMouseLeave={() => {
              if (bestsellersScrollRef.current) {
                bestsellersScrollPosRef.current = bestsellersScrollRef.current.scrollLeft;
              }
              bestsellersPausedRef.current = false;
            }}
            onTouchStart={() => { bestsellersPausedRef.current = true; }}
            onTouchEnd={() => {
              clearTimeout(bestsellersManualTimeoutRef.current);
              bestsellersManualTimeoutRef.current = setTimeout(() => {
                if (bestsellersScrollRef.current) {
                  bestsellersScrollPosRef.current = bestsellersScrollRef.current.scrollLeft;
                }
                bestsellersPausedRef.current = false;
              }, 2000);
            }}
            className="no-scrollbar"
            style={{
              display: 'flex',
              gap: isMobile ? 10 : 12,
              overflowX: 'auto',
              paddingBottom: 2
            }}
          >
            {displayedBestsellers.map((toy, idx) => (
              <div
                key={`hit-${toy.id}-${idx}`}
                style={{
                  flex: isMobile
                    ? '0 0 calc((100% - 10px) / 2)'
                    : '0 0 calc((100% - 48px) / 5)',
                  minWidth: 0,
                  display: 'flex'
                }}
              >
                <ProductCard
                  toy={toy}
                  inCartQty={cartQtyMap[toy.id] || 0}
                  onProductClick={onProductClick}
                  addToCart={addToCart}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Collections Section (hidden once a collection is selected) */}
      {showCollections && (
        <section id="collections" style={{ paddingTop: isMobile ? 16 : 24, paddingBottom: isMobile ? 6 : 10 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: isMobile ? 12 : 16
          }}>
            <h2 style={{
              fontSize: isMobile ? 38 : 50,
              fontWeight: 800,
              color: '#161a17',
              margin: 0,
              letterSpacing: '-0.025em'
            }}>
              Колекції
            </h2>
            <SectionActionLink href="/catalog" label="Всі колекції" />
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: isMobile
              ? 'repeat(2, minmax(0, 1fr))'
              : 'repeat(4, minmax(0, 1fr))',
            gap: isMobile ? 10 : 16
          }}>
            {collections.slice(0, isMobile ? 4 : 8).map((col, idx) => (
              <CategoryTile
                key={col.name}
                name={col.name}
                note={countLabel(col.count)}
                href={catalogHref(col.name)}
                cover={col.coverImage}
                render={renderFor(col.name)}
                accent={TILE_ACCENTS[idx % TILE_ACCENTS.length]}
                size="s"
              />
            ))}
          </div>
        </section>
      )}

      {/* Full Catalog Section */}
      {!bestsellersOnly && (!homeMode || Boolean(searchQuery && searchQuery.trim())) && (
      <section id="catalog" style={{ paddingTop: isMobile ? 18 : 28 }}>
        {/* Unified Top Header & Toolbar */}
        <div style={{
          display: 'flex',
          alignItems: isMobile ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 12 : 16,
          marginBottom: isMobile ? 14 : 20
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{
              fontSize: isMobile ? 38 : 52,
              fontWeight: 800,
              color: '#161a17',
              margin: 0,
              letterSpacing: '-0.025em'
            }}>
              {activeCategory !== 'Всі' ? activeCategory : 'Каталог 3D-виробів'}
            </h2>
            {activeCategory !== 'Всі' && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('Всі');
                  if (categoryParam) router.push('/catalog');
                }}
                style={{
                  height: 28,
                  padding: '0 11px',
                  borderRadius: 999,
                  border: '1px solid rgba(22, 26, 23, 0.17)',
                  background: '#fbfcfa',
                  color: '#3a423c',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <X size={12} />
                <span>Усі колекції</span>
              </button>
            )}
            {selectedIdsSet && (
              <button
                type="button"
                onClick={() => router.push('/catalog')}
                style={{
                  height: 26,
                  padding: '0 10px',
                  borderRadius: 999,
                  border: '1px solid rgba(184, 54, 34, 0.35)',
                  background: 'rgba(184, 54, 34, 0.14)',
                  color: '#b83622',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <span>{bannerTitleParam || 'Підбірка з банера'}</span>
                <X size={12} />
              </button>
            )}
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            width: isMobile ? '100%' : 'auto',
            justifyContent: isMobile ? 'space-between' : 'flex-end'
          }}>
            <button
              type="button"
              onClick={() => setOnlyDiscounted(!onlyDiscounted)}
              style={{
                height: 36,
                padding: '0 13px',
                borderRadius: 11,
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                border: onlyDiscounted
                  ? '1px solid rgba(184, 54, 34, 0.5)'
                  : '1px solid rgba(22, 26, 23, 0.136)',
                background: onlyDiscounted
                  ? 'rgba(184, 54, 34, 0.16)'
                  : '#fbfcfa',
                color: onlyDiscounted ? '#b83622' : '#3a423c',
                transition: 'all 0.15s ease'
              }}
            >
              <Percent size={13} style={{ color: '#b83622' }} />
              <span>Зі знижкою</span>
            </button>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: '#fbfcfa',
              border: '1px solid rgba(22, 26, 23, 0.136)',
              borderRadius: 11,
              padding: 3,
              gap: 2
            }}>
              {[
                { id: 'popular', label: 'Популярні' },
                { id: 'price_asc', label: 'Дешевші' },
                { id: 'price_desc', label: 'Дорожчі' }
              ].map(opt => {
                const active = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    style={{
                      position: 'relative',
                      height: 28,
                      padding: isMobile ? '0 10px' : '0 12px',
                      borderRadius: 8,
                      border: 'none',
                      fontSize: 14,
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                      background: 'transparent',
                      color: active ? '#161a17' : '#4d554f',
                      transition: 'color 0.14s ease'
                    }}
                  >
                    {active && (
                      <span
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 8,
                          background: 'rgba(22, 26, 23, 0.17)',
                          zIndex: 0
                        }}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1 }}>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div style={{
            background: '#fbfcfa',
            border: '1px solid rgba(22, 26, 23, 0.119)',
            borderRadius: 16,
            padding: '56px 20px',
            textAlign: 'center',
            color: '#4d554f'
          }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#161a17', marginBottom: 6 }}>
              За вашим запитом нічого не знайдено
            </div>
            <div style={{ fontSize: 14, marginBottom: 16 }}>
              Спробуйте змінити категорію або очистити пошуковий запит
            </div>
            <button
              type="button"
              onClick={() => { setActiveCategory('Всі'); setOnlyDiscounted(false); }}
              style={{
                height: 36,
                padding: '0 16px',
                borderRadius: 9,
                border: '1px solid rgba(22, 26, 23, 0.21)',
                background: 'rgba(22, 26, 23, 0.084)',
                color: '#161a17',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Показати всі вироби
            </button>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: isMobile
              ? 'repeat(2, minmax(0, 1fr))'
              : 'repeat(auto-fill, minmax(270px, 1fr))',
            gap: isMobile ? 10 : 16
          }}>
            {filtered.map((toy) => (
              <ProductCard
                key={toy.id}
                toy={toy}
                inCartQty={cartQtyMap[toy.id] || 0}
                onProductClick={onProductClick}
                addToCart={addToCart}
              />
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  );
}
