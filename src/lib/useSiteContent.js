"use client";
import { useEffect, useMemo, useState } from 'react';
import { mergeContent } from '@/lib/siteContent';
import { loadSiteContent } from '@/lib/loadSiteContent';

const inPreview = () => window.parent !== window && new URLSearchParams(window.location.search).has('preview');

/**
 * Уміст вітрини. Сервер віддає його одразу, браузер звіряє свіжу версію.
 * В адмінці сторінка відкрита у вікні перегляду: тоді чернетка надходить повідомленням від редактора.
 */
export function useSiteContent(initial) {
  const [saved, setSaved] = useState(initial);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (inPreview()) {
      const onMessage = (e) => {
        if (e.origin !== window.location.origin || e.source !== window.parent || e.data?.type !== 'a3-content') return;
        setPreview(e.data);
      };
      // у перегляді посилання не ведуть зі сторінки
      const onClick = (e) => { if (e.target.closest?.('a')) { e.preventDefault(); e.stopPropagation(); } };
      window.addEventListener('message', onMessage);
      document.addEventListener('click', onClick, true);
      window.parent.postMessage({ type: 'a3-ready' }, window.location.origin);
      return () => {
        window.removeEventListener('message', onMessage);
        document.removeEventListener('click', onClick, true);
      };
    }
    let alive = true;
    loadSiteContent().then((v) => { if (alive && v) setSaved((old) => (JSON.stringify(old) === JSON.stringify(v) ? old : v)); });
    return () => { alive = false; };
  }, []);

  const focus = preview?.focus;
  const focusKey = preview?.focusKey;
  useEffect(() => {
    if (!focus) return;
    const el = document.querySelector(`[data-site="${CSS.escape(focus)}"]`);
    const top = el ? el.getBoundingClientRect().top + window.scrollY - 90 : 0;
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  }, [focus, focusKey]);

  const content = useMemo(() => mergeContent(preview ? preview.content : saved), [preview, saved]);
  return { content, covers: preview?.covers || null, slide: preview?.slide || null };
}
