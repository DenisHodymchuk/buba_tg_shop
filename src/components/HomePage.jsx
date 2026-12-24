"use client";
import React, { Suspense } from 'react';
import StoreShell from '@/components/StoreShell';
import Storefront from '@/components/Storefront';
import StoreHero3D from '@/components/StoreHero3D';
import {
  HomeCategories, HomeShelf, KeyholderSection, CustomSection, DeliveryFacts, PromoStrips, useCollections
} from '@/components/HomeSections';
import { useStoreProducts } from '@/lib/useStoreProducts';
import { useSiteContent } from '@/lib/useSiteContent';

function HomeContent({ content, slide, draftCovers, cart, addToCart, searchQuery, setSelectedProduct, setHeroInk }) {
  const { products, covers, loading } = useStoreProducts();
  const collections = useCollections(products, draftCovers || covers);
  const shop = { products, onProduct: setSelectedProduct };

  if (searchQuery.trim()) {
    return (
      <Suspense fallback={null}>
        <Storefront
          addToCart={addToCart}
          searchQuery={searchQuery}
          onProductClick={setSelectedProduct}
          cart={cart}
          homeMode
        />
      </Suspense>
    );
  }

  return (
    <>
      <StoreHero3D slides={content.hero} slide={slide} onInkChange={setHeroInk} {...shop} />
      <HomeCategories collections={collections} tiles={content.tiles} keyTile={content.keyTile} {...shop} />
      <PromoStrips strips={content.strips} place="tiles" {...shop} />
      <HomeShelf products={products} loading={loading} cart={cart} addToCart={addToCart} onProductClick={setSelectedProduct} />
      <PromoStrips strips={content.strips} place="shelf" {...shop} />
      {content.lamp.active !== false && <KeyholderSection data={content.lamp} {...shop} />}
      {content.custom.active !== false && <CustomSection data={content.custom} {...shop} />}
      <PromoStrips strips={content.strips} place="end" {...shop} />
      {content.delivery.active !== false && <DeliveryFacts data={content.delivery} />}
    </>
  );
}

export default function HomePage({ initial }) {
  const { content, covers, slide } = useSiteContent(initial);
  return (
    <StoreShell overHero>
      {(shop) => <HomeContent content={content} slide={slide} draftCovers={covers} {...shop} />}
    </StoreShell>
  );
}
