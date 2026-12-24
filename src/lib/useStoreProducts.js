"use client";
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

/** Видимі товари та обкладинки колекцій для головної сторінки. */
export function useStoreProducts() {
  const [state, setState] = useState({ products: [], covers: {}, loading: true });

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) {
        setState((s) => ({ ...s, loading: false }));
        return;
      }
      try {
        const [{ data }, { data: coversRow }] = await Promise.all([
          supabase
            .from('products')
            .select('*')
            .order('is_trending', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase.from('settings').select('value').eq('key', 'collection_covers').maybeSingle()
        ]);
        if (!alive) return;
        const covers = coversRow?.value && typeof coversRow.value === 'object' ? coversRow.value : {};
        setState({ products: (data || []).filter((p) => !p.is_hidden), covers, loading: false });
      } catch (e) {
        console.error('Store products load failed:', e);
        if (alive) setState((s) => ({ ...s, loading: false }));
      }
    }
    load();
    return () => { alive = false; };
  }, []);

  return state;
}
