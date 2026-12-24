"use client";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Image as ImageIcon, Loader2, Pipette, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { photoEdge } from '@/lib/photoTone';
import { isHex } from '@/lib/siteContent';

export const PAGES = [
  ['/catalog', 'Каталог'], ['/hits', 'Хіти'], ['/custom-modeling', 'На замовлення'],
  ['/smart-keyholder', 'Розумна ключниця'], ['/delivery', 'Доставка'], ['/faq', 'Питання']
];

export function Field({ label, hint, children }) {
  return (
    <div className="se-field">
      <div className="se-label">{label}</div>
      {children}
      {hint && <div className="se-hint">{hint}</div>}
    </div>
  );
}

export function Text({ label, hint, value, onChange, area, placeholder, max }) {
  const Tag = area ? 'textarea' : 'input';
  return (
    <label className="se-field">
      <span className="se-label">{label}</span>
      <Tag className="dusk-input" value={value || ''} maxLength={max} rows={area ? 3 : undefined} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <span className="se-hint">{hint}</span>}
    </label>
  );
}

export function Pick({ value, options, onChange, label }) {
  return (
    <div className="dusk-segmented se-pick" role="group" aria-label={label}>
      {options.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={value === id} className={`dusk-segmented__item ${value === id ? 'is-active' : ''}`} onClick={() => onChange(id)}>{name}</button>
      ))}
    </div>
  );
}

export function Color({ label, value, onChange, swatches, hint, image }) {
  const [busy, setBusy] = useState(false);
  const fromPhoto = async () => {
    setBusy(true);
    const edge = await readEdge(image);
    setBusy(false);
    if (edge) onChange(edge.hex);
    else alert('Не вдалося прочитати колір із цього фото. Оберіть його вручну.');
  };
  return (
    <Field label={label} hint={hint}>
      <div className="se-colors">
        {swatches.map(([name, hex]) => (
          <button key={hex} type="button" title={name} aria-label={name} aria-pressed={value === hex} style={{ background: hex }} onClick={() => onChange(hex)} />
        ))}
        <label className="se-color-own" title="Свій колір">
          <input type="color" aria-label="Свій колір" value={isHex(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} />
          <span>Свій</span>
        </label>
        {image && <button type="button" className="dusk-btn se-inline" onClick={fromPhoto} disabled={busy}><Pipette size={14} /><span>Колір із фото</span></button>}
      </div>
    </Field>
  );
}

/** Колір тла по краях фото. */
export function readEdge(url) {
  return new Promise((resolve) => {
    if (!url) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const edge = photoEdge(img);
      resolve(edge ? { ...edge, hex: `#${edge.rgb.split(' ').map((n) => Number(n).toString(16).padStart(2, '0')).join('')}` } : null);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Великі фото зменшуємо перед завантаженням, щоб сайт відкривався швидко
async function shrink(file, limit = 1800) {
  if (/svg|gif/.test(file.type)) return { blob: file, ext: file.type.includes('svg') ? 'svg' : 'gif', type: file.type };
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('цей файл не відкривається як зображення. Підійдуть JPG, PNG або WebP');
  const k = Math.min(1, limit / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * k);
  cv.height = Math.round(bmp.height * k);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  const blob = await new Promise((r) => { cv.toBlob(r, 'image/webp', 0.88); });
  if (!blob) throw new Error('браузер не зміг підготувати фото');
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'png', type: blob.type };
}

export function Photo({ label, hint, value, onChange, products, only, auto }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const upload = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    if (!supabase) { alert('База не підключена, фото нікуди зберегти.'); return; }
    setBusy(true);
    try {
      const { blob, ext, type } = await shrink(file);
      const name = `banners/site-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error } = await supabase.storage.from('products').upload(name, blob, { contentType: type, upsert: false });
      if (error) throw error;
      onChange(supabase.storage.from('products').getPublicUrl(name).data.publicUrl);
    } catch (err) {
      alert(`Фото не завантажилося: ${err.message || err}`);
    } finally {
      setBusy(false);
      input.value = '';
    }
  };

  const shown = value || auto;
  return (
    <Field label={label} hint={hint}>
      <div className="se-photo">
        <div className="se-photo__pic">{shown ? <img src={shown} alt="" /> : <ImageIcon size={22} />}</div>
        <div className="se-photo__btns">
          <label className="dusk-btn se-inline">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            <span>{busy ? 'Завантажую' : 'З комп’ютера'}</span>
            <input type="file" accept="image/*" onChange={upload} disabled={busy} className="se-file" aria-label={`${label}: завантажити файл`} />
          </label>
          <button type="button" className="dusk-btn se-inline" onClick={() => setOpen(true)}><Search size={14} /><span>З товарів</span></button>
          {value && <button type="button" className="dusk-btn se-inline" onClick={() => onChange('')}><X size={14} /><span>{auto ? 'Автоматичне' : 'Прибрати'}</span></button>}
        </div>
      </div>
      {open && <PhotoPicker products={products} only={only} onClose={() => setOpen(false)} onPick={(url) => { onChange(url); setOpen(false); }} />}
    </Field>
  );
}

function PhotoPicker({ products, only, onPick, onClose }) {
  const [q, setQ] = useState('');
  const box = useRef(null);
  useEffect(() => { box.current?.querySelector('input')?.focus(); }, []);
  const photos = useMemo(() => {
    const text = q.trim().toLowerCase();
    return products
      .filter((p) => !p.is_hidden && (!only || p.category === only) && (!text || `${p.name} ${p.category}`.toLowerCase().includes(text)))
      .flatMap((p) => [...new Set([p.image_url, ...(p.image_urls || [])].filter(Boolean))].map((url) => ({ url, name: p.name })))
      .slice(0, 120);
  }, [products, only, q]);
  return (
    <div className="se-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <div className="dusk-panel se-modal__box" role="dialog" aria-modal="true" aria-label="Обрати фото товару" ref={box}>
        <div className="se-modal__top">
          <input className="dusk-input" placeholder="Знайти товар" aria-label="Знайти товар" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="dusk-btn" aria-label="Закрити" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="se-modal__grid">
          {photos.map((p, i) => (
            <button key={`${p.url}-${i}`} type="button" title={p.name} onClick={() => onPick(p.url)}><img src={p.url} alt="" loading="lazy" /><span>{p.name}</span></button>
          ))}
          {photos.length === 0 && <p className="se-hint">Таких товарів із фото немає.</p>}
        </div>
      </div>
    </div>
  );
}

export function ProductsPick({ value, onChange, products, max = 60, hint }) {
  const [q, setQ] = useState('');
  const ids = value.map(String);
  const text = q.trim().toLowerCase();
  const list = products
    .filter((p) => !p.is_hidden || ids.includes(String(p.id)))
    .filter((p) => !text || `${p.name} ${p.category}`.toLowerCase().includes(text))
    .sort((a, b) => ids.includes(String(b.id)) - ids.includes(String(a.id)));
  const toggle = (id) => {
    if (ids.includes(id)) onChange(ids.filter((x) => x !== id));
    else if (ids.length < max) onChange([...ids, id]);
  };
  return (
    <div className="se-products">
      <input className="dusk-input" placeholder="Знайти товар" aria-label="Знайти товар" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="se-hint">Обрано: {ids.length}. {hint}</div>
      <div className="se-products__list">
        {list.map((p) => {
          const id = String(p.id);
          return (
            <label key={id}>
              <input type="checkbox" checked={ids.includes(id)} disabled={!ids.includes(id) && ids.length >= max} onChange={() => toggle(id)} />
              {p.image_url ? <img src={p.image_url} alt="" loading="lazy" /> : <span className="se-noimg" />}
              <span>{p.name}{p.is_hidden ? ' (прихований)' : ''}</span>
            </label>
          );
        })}
        {list.length === 0 && <p className="se-hint">Нічого не знайдено.</p>}
      </div>
    </div>
  );
}

export function LinkTo({ value, onChange, products, categories }) {
  const link = value || { type: 'url', url: '/catalog' };
  const known = PAGES.some(([u]) => u === link.url);
  const [own, setOwn] = useState(link.type === 'url' && !known);
  return (
    <Field label="Куди веде">
      <Pick
        label="Куди веде"
        value={link.type}
        onChange={(type) => onChange(type === 'url' ? { type, url: '/catalog' } : type === 'category' ? { type, category: link.category || categories[0] || '' } : { type, products: link.products || [] })}
        options={[['url', 'Сторінка'], ['category', 'Категорія'], ['products', 'Товари']]}
      />
      {link.type === 'url' && (
        <>
          <select className="dusk-input" aria-label="Сторінка" value={own || !known ? 'own' : link.url} onChange={(e) => { const v = e.target.value; setOwn(v === 'own'); onChange({ type: 'url', url: v === 'own' ? '' : v }); }}>
            {PAGES.map(([u, n]) => <option key={u} value={u}>{n}</option>)}
            <option value="own">Своє посилання</option>
          </select>
          {(own || !known) && <input className="dusk-input" aria-label="Своє посилання" value={link.url || ''} placeholder="https://..." onChange={(e) => onChange({ type: 'url', url: e.target.value })} />}
        </>
      )}
      {link.type === 'category' && (
        <select className="dusk-input" aria-label="Категорія" value={link.category || ''} onChange={(e) => onChange({ type: 'category', category: e.target.value })}>
          {link.category && !categories.includes(link.category) && <option value={link.category}>{link.category}</option>}
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      )}
      {link.type === 'products' && <ProductsPick value={link.products || []} onChange={(p) => onChange({ type: 'products', products: p })} products={products} hint="Один товар відкриє свою картку, кілька відкриють добірку." />}
    </Field>
  );
}

/** Рядки «назва: пояснення». */
export function Rows({ label, value, onChange, max = 8, names = ['Назва', 'Пояснення'] }) {
  const set = (i, k, v) => onChange(value.map((r, n) => (n === i ? (k === 0 ? [v, r[1]] : [r[0], v]) : r)));
  const move = (i, d) => { const n = [...value]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); onChange(n); };
  return (
    <Field label={label}>
      {value.map((r, i) => (
        <div key={i} className="se-row">
          <div>
            <input className="dusk-input" aria-label={`${names[0]} ${i + 1}`} placeholder={names[0]} value={r[0] || ''} onChange={(e) => set(i, 0, e.target.value)} />
            <textarea className="dusk-input" rows={2} aria-label={`${names[1]} ${i + 1}`} placeholder={names[1]} value={r[1] || ''} onChange={(e) => set(i, 1, e.target.value)} />
          </div>
          <div className="se-row__btns">
            <button type="button" className="dusk-btn" aria-label="Вище" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
            <button type="button" className="dusk-btn" aria-label="Нижче" disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
            <button type="button" className="dusk-btn se-danger" aria-label="Видалити рядок" onClick={() => onChange(value.filter((_, n) => n !== i))}><Trash2 size={14} /></button>
          </div>
        </div>
      ))}
      {value.length < max && <button type="button" className="dusk-btn se-inline" onClick={() => onChange([...value, ['', '']])}><Plus size={14} /><span>Додати рядок</span></button>}
    </Field>
  );
}
