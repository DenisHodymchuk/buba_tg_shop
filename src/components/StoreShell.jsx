"use client";
import React, { useState, useEffect, useCallback } from 'react';
import '@/app/store.css';
import Header from '@/components/Header';
import { supabase } from '@/lib/supabase';
import CartDrawer from '@/components/CartDrawer';
import ProductDialog from '@/components/ProductDialog';
import SmoothScroll from '@/components/SmoothScroll';
import Checkout from '@/components/Checkout';
import OrderHistory from '@/components/OrderHistory';
import Reviews from '@/components/Reviews';
import { StoreFooter } from '@/components/StoreSections';
import { FestiveSnowfall, useSnow } from '@/components/FestiveDecor';
import { AnimatePresence } from 'framer-motion';
import { parseProductSizes } from '@/lib/productSizes';

const CART_STORAGE_KEY = 'buba_store_cart_v1';

const DEFAULT_TONE = { ink: '#1d1503', ground: '#f2b32a' };

export default function StoreShell({ children, overHero = false, tone = DEFAULT_TONE }) {
  const [heroTone, setHeroTone] = useState(tone);
  const snow = useSnow();
  const setHeroInk = useCallback((ink, ground) => setHeroTone({ ink, ground }), []);
  const [cart, setCart] = useState([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [bonuses, setBonuses] = useState(0);
  const [user, setUser] = useState(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isReviewsOpen, setIsReviewsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [storeProducts, setStoreProducts] = useState([]);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 720);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore invalid storage
    }
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart, cartHydrated]);

  useEffect(() => {
    const initTG = () => {
      if (typeof window !== 'undefined' && window?.Telegram?.WebApp) {
        const webApp = window.Telegram.WebApp;
        webApp.ready();
        webApp.expand();

        const checkUser = () => {
          const u = webApp.initDataUnsafe?.user;
          const s = webApp.initDataUnsafe?.start_param;
          if (u) {
            setUser(u);
            syncUser(u, s);
          } else {
            setTimeout(checkUser, 1000);
          }
        };
        checkUser();

        const h = () => setIsHistoryOpen(true);
        window.addEventListener('openOrderHistory', h);
        return () => window.removeEventListener('openOrderHistory', h);
      } else {
        setTimeout(initTG, 500);
      }
    };
    initTG();
  }, []);

  async function syncUser(tgUser, source) {
    if (!supabase) return;
    try {
      const tid = tgUser.id.toString();
      const { data: existing } = await supabase
        .from('customers')
        .select('acquisition_source')
        .eq('tg_id', tid)
        .single();

      const upsertData = {
        tg_id: tid,
        first_name: tgUser.first_name || 'Клієнт',
        last_name: tgUser.last_name || '',
        allow_notifications: true
      };

      if (source && (!existing || !existing.acquisition_source)) {
        upsertData.acquisition_source = source;
      }

      const { data } = await supabase
        .from('customers')
        .upsert(upsertData, { onConflict: 'tg_id' })
        .select('bonuses, cart_data')
        .single();

      if (data) {
        setBonuses(data.bonuses || 0);
        if (data.cart_data && data.cart_data.length > 0) {
          setCart(prev => (prev.length === 0 ? data.cart_data : prev));
        }
      }
    } catch (e) {
      console.error('Full sync exception:', e);
    }
  }

  const syncCartToDB = async (newCart) => {
    if (!user?.id || !supabase) return;
    try {
      const tid = user.id.toString();
      await supabase
        .from('customers')
        .update({
          cart_data: newCart,
          last_cart_activity: new Date().toISOString()
        })
        .eq('tg_id', tid);
    } catch (e) {
      console.error('Error syncing cart:', e);
    }
  };

  const addToCart = (toy) => {
    const sizes = parseProductSizes(toy);
    const chosenSize = toy.selectedSize || (sizes[0]?.label ?? '');
    const unitPrice = toy.selectedSize
      ? (parseFloat(toy.price) || 0)
      : (sizes[0]?.price ?? (parseFloat(toy.price) || 0));
    const displayName = chosenSize ? `${toy.name} (${chosenSize})` : toy.name;

    let updated;
    const existingIndex = cart.findIndex(
      item => item.id === toy.id && (item.selectedSize || '') === chosenSize
    );
    if (existingIndex !== -1) {
      updated = [...cart];
      updated[existingIndex] = { ...updated[existingIndex], quantity: (updated[existingIndex].quantity || 1) + 1 };
    } else {
      updated = [
        ...cart,
        {
          ...toy,
          name: displayName,
          selectedSize: chosenSize,
          price: unitPrice,
          discount: parseFloat(toy.discount) || 0,
          quantity: 1
        }
      ];
    }
    setCart(updated);
    syncCartToDB(updated);
    setIsCartOpen(true);
    if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
      window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
    }
  };

  const updateQuantity = (index, delta) => {
    const updated = [...cart];
    const item = updated[index];
    const newQty = (item.quantity || 1) + delta;
    if (newQty > 0) {
      updated[index] = { ...item, quantity: newQty };
    } else {
      updated.splice(index, 1);
    }
    setCart(updated);
    syncCartToDB(updated);
    if (updated.length === 0) setIsCheckoutOpen(false);
  };

  const removeFromCart = (index) => {
    const updated = [...cart];
    updated.splice(index, 1);
    setCart(updated);
    syncCartToDB(updated);
    if (updated.length === 0) setIsCheckoutOpen(false);
  };

  const cartTotalItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

  return (
    <div className="a3" style={{
      minHeight: '100vh',
      width: '100%',
      margin: 0,
      display: 'flex',
      flexDirection: 'column',
      background: '#f2f4f1',
      color: '#161a17'
    }}>
      <Header
        overHero={overHero && !searchQuery.trim()}
        heroTone={heroTone}
        snow={snow}
        cartCount={cartTotalItems}
        onOpenCart={() => setIsCartOpen(true)}
        onSearch={setSearchQuery}
      />

      <AnimatePresence>
        {isHistoryOpen && (
          <OrderHistory
            isOpen={isHistoryOpen}
            onClose={() => setIsHistoryOpen(false)}
            tgUser={user}
          />
        )}
      </AnimatePresence>

      <Reviews
        isOpen={isReviewsOpen}
        onClose={() => setIsReviewsOpen(false)}
        tgUser={user}
      />

      <main style={{ flex: '1 0 auto', paddingBottom: overHero ? 0 : 40 }}>
        {typeof children === 'function'
          ? children({
              cart,
              addToCart,
              searchQuery,
              setSelectedProduct,
              isMobile,
              storeProducts,
              setStoreProducts,
              setHeroInk
            })
          : children}
      </main>

      <AnimatePresence>
        {isCheckoutOpen && (
          <Checkout
            items={cart}
            bonuses={bonuses}
            onClose={() => setIsCheckoutOpen(false)}
            onRemove={removeFromCart}
            onUpdateQuantity={updateQuantity}
            onOrderSuccess={() => {
              setCart([]);
              syncCartToDB([]);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCartOpen && !isCheckoutOpen && (
          <CartDrawer
            items={cart}
            isMobile={isMobile}
            onClose={() => setIsCartOpen(false)}
            onUpdateQuantity={updateQuantity}
            onRemove={removeFromCart}
            onCheckout={() => {
              setIsCartOpen(false);
              setIsCheckoutOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedProduct && (
          <ProductDialog
            key={selectedProduct.id}
            product={selectedProduct}
            inCartQty={cart.reduce((n, i) => (i.id === selectedProduct.id ? n + (i.quantity || 1) : n), 0)}
            onClose={() => setSelectedProduct(null)}
            addToCart={addToCart}
          />
        )}
      </AnimatePresence>

      <SmoothScroll />
      <FestiveSnowfall enabled={snow.enabled} />
      <StoreFooter />
    </div>
  );
}
