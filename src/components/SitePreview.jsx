"use client";
import React, { useEffect, useRef, useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';

const SIZES = { desktop: [1360, 900], phone: [390, 780] };

/** Справжня сторінка магазину з чернеткою замість збереженого вмісту. */
export default function SitePreview({ page, content, covers, focus, slide }) {
  const [device, setDevice] = useState('desktop');
  const [width, setWidth] = useState(0);
  const box = useRef(null);
  const frame = useRef(null);
  const last = useRef(null);

  useEffect(() => {
    const el = box.current;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    last.current = { type: 'a3-content', content, covers, focus, slide, focusKey: `${page}:${focus}:${slide || ''}` };
    frame.current?.contentWindow?.postMessage(last.current, window.location.origin);
  }, [content, covers, focus, slide, page]);

  useEffect(() => {
    const onReady = (e) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === 'a3-ready') {
        frame.current.contentWindow.postMessage(last.current, window.location.origin);
      }
    };
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, []);

  const [w, h] = SIZES[device];
  const k = width ? Math.min(1, width / w, device === 'phone' ? 0.85 : 1) : 0;
  return (
    <div className="dusk-panel se-preview">
      <div className="se-preview__top">
        <strong>Перегляд</strong>
        <div className="dusk-segmented" role="group" aria-label="Пристрій">
          <button type="button" aria-pressed={device === 'desktop'} className={`dusk-segmented__item ${device === 'desktop' ? 'is-active' : ''}`} onClick={() => setDevice('desktop')}><Monitor size={14} /> Комп’ютер</button>
          <button type="button" aria-pressed={device === 'phone'} className={`dusk-segmented__item ${device === 'phone' ? 'is-active' : ''}`} onClick={() => setDevice('phone')}><Smartphone size={14} /> Телефон</button>
        </div>
      </div>
      <div ref={box} className="se-preview__box" style={{ height: h * k || 300 }}>
        <iframe
          ref={frame}
          key={page}
          title="Перегляд сайту"
          src={`${page}?preview=1`}
          style={{ width: w, height: h, transform: `scale(${k || 0.4})`, left: Math.max(0, (width - w * k) / 2) }}
        />
      </div>
    </div>
  );
}
