"use client";
import React, { Suspense } from 'react';
import StoreShell from '@/components/StoreShell';
import Storefront from '@/components/Storefront';
import StoreHero3D from '@/components/StoreHero3D';
import {
  HomeCategories, HomeShelf, KeyholderSection, CustomSection, DeliveryFacts, useCollections, catalogHref
} from '@/components/HomeSections';
import { useStoreProducts } from '@/lib/useStoreProducts';

function HomeContent({ cart, addToCart, searchQuery, setSelectedProduct, setHeroInk }) {
  const { products, covers, loading } = useStoreProducts();
  const collections = useCollections(products, covers);
  const holiday = collections.find((c) => /новоріч|різдв|свят/i.test(c.name));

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
      <StoreHero3D onInkChange={setHeroInk} holidayHref={holiday ? catalogHref(holiday.name) : '/catalog'} />
      <HomeCategories collections={collections} />
      <HomeShelf products={products} loading={loading} cart={cart} addToCart={addToCart} onProductClick={setSelectedProduct} />
      <KeyholderSection />
      <CustomSection />
      <DeliveryFacts />
    </>
  );
}

export default function Home() {
  return (
    <StoreShell overHero>
      {(shop) => <HomeContent {...shop} />}
    </StoreShell>
  );
}
