"use client";
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Eye, EyeOff, ExternalLink, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { SnowSetting } from '@/components/FestiveDecor';
import SitePreview from '@/components/SitePreview';
import { Color, Field, LinkTo, Photo, Pick, ProductsPick, Rows, Text, readEdge } from '@/components/SiteEditorFields';
import { renameCategory, renameInContent, renameInCovers } from '@/lib/renameCategory';
import { CONTENT_KEY, COVERS_KEY, DEFAULT_CONTENT, OBJECTS, SPOOLS, TILE_ACCENTS, mergeContent } from '@/lib/siteContent';

const SECTIONS = [
  ['Головна', [['hero', 'Банери вгорі'], ['tiles', 'Категорії'], ['strips', 'Додаткові банери'], ['lamp', 'Про ключницю'], ['custom', 'Друк на замовлення'], ['delivery', 'Доставка й оплата']]],
  ['Інші сторінки', [['hits', 'Хіти'], ['order', 'На замовлення']]],
  ['Оформлення', [['snow', 'Сніг']]]
];
const PAGE = { hits: '/hits', order: '/custom-modeling' };
const PLACES = [['tiles', 'Після категорій'], ['shelf', 'Після товарів'], ['end', 'Перед доставкою']];
const DARKS = [['Нічний', '#12141e'], ['Кава', '#150d08'], ...SPOOLS.map(([n, c]) => [n, c])];
const LIGHTS = [['Кораловий', '#ff7a5c'], ['Рожевий', '#ff9dc0'], ['Блакитний', '#8cc4ff'], ['Жовтий', '#ffc64d'], ['М’ятний', '#7fe0b8'], ['Бузковий', '#c3a6ff'], ['Білий', '#fbfcfa']];

// Незбережені правки переживають перехід між вкладками адмінки
let kept = null;

const newId = (p) => `${p}-${Date.now().toString(36)}`;

export default function BannersAdmin({ products = [], categories = [], onCategoryRenamed }) {
  const [content, setContent] = useState(() => kept?.content || mergeContent(null));
  const [covers, setCovers] = useState(() => kept?.covers || {});
  const [saved, setSaved] = useState(() => kept?.saved || '');
  const [state, setState] = useState(() => (kept ? 'ready' : 'loading')); // loading | ready | saving | failed
  const [justSaved, setJustSaved] = useState(false);
  const [section, setSection] = useState('hero');
  const [heroId, setHeroId] = useState('');
  const [renames, setRenames] = useState(0);
  const [stripId, setStripId] = useState('');

  useEffect(() => {
    if (kept) return undefined;
    let alive = true;
    async function load() {
      if (!supabase) { setState('failed'); return; }
      const { data, error } = await supabase.from('settings').select('key, value').in('key', [CONTENT_KEY, COVERS_KEY]);
      if (!alive) return;
      if (error || !Array.isArray(data)) { setState('failed'); return; }
      const c = mergeContent(data.find((r) => r.key === CONTENT_KEY)?.value);
      const v = data.find((r) => r.key === COVERS_KEY)?.value;
      const cov = v && typeof v === 'object' ? v : {};
      setContent(c);
      setCovers(cov);
      setSaved(JSON.stringify([c, cov]));
      setState('ready');
    }
    load();
    return () => { alive = false; };
  }, []);

  const dirty = state !== 'loading' && state !== 'failed' && saved !== JSON.stringify([content, covers]);

  useEffect(() => {
    if (state === 'ready') kept = dirty ? { content, covers, saved } : null;
  }, [content, covers, saved, dirty, state]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = async () => {
    setState('saving');
    const { error } = await supabase.from('settings').upsert(
      [{ key: CONTENT_KEY, value: content }, { key: COVERS_KEY, value: covers }],
      { onConflict: 'key' }
    );
    setState('ready');
    if (error) { alert(`Не збереглося: ${error.message}. Правки лишилися тут, спробуйте ще раз.`); return; }
    setSaved(JSON.stringify([content, covers]));
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const discard = () => {
    if (!confirm('Скасувати всі незбережені зміни?')) return;
    const [c, v] = JSON.parse(saved);
    setContent(c);
    setCovers(v);
  };

  const patch = (key, v) => setContent((c) => ({ ...c, [key]: typeof v === 'function' ? v(c[key]) : Array.isArray(c[key]) ? v : { ...c[key], ...v } }));
  // назва категорії змінюється одразу всюди, а незбережені правки банерів лишаються незбереженими
  const rename = async (from, name) => {
    const to = await renameCategory(from, name);
    if (to === from) return;
    setContent((c) => renameInContent(c, from, to));
    setCovers((m) => renameInCovers(m, from, to));
    setSaved((s) => { const [c, m] = JSON.parse(s); return JSON.stringify([renameInContent(c, from, to), renameInCovers(m, from, to)]); });
    setRenames((n) => n + 1); // перегляд заново читає товари
    onCategoryRenamed?.(from, to);
  };

  const reset = () => {
    if (!confirm('Повернути цей розділ до початкового вигляду? На сайті це з’явиться після збереження.')) return;
    setContent((c) => ({ ...c, [section]: DEFAULT_CONTENT[section], ...(section === 'tiles' ? { keyTile: DEFAULT_CONTENT.keyTile } : null) }));
  };

  // категорії в тому ж порядку, що й на сайті
  const cats = useMemo(() => {
    const m = new Map();
    products.forEach((p) => {
      if (p.is_hidden || !p.category) return;
      const x = m.get(p.category) || { name: p.category, count: 0, auto: '' };
      x.count += 1;
      if (!x.auto && p.image_url) x.auto = p.image_url;
      m.set(p.category, x);
    });
    return [...m.values()].sort((a, b) => b.count - a.count);
  }, [products]);
  const catNames = useMemo(() => [...new Set([...cats.map((c) => c.name), ...categories.map((c) => c?.name).filter(Boolean)])], [cats, categories]);

  if (state === 'loading') return <div className="dusk-panel" style={{ padding: 48, textAlign: 'center', color: 'var(--color-muted)' }}>Завантажую налаштування сайту…</div>;
  if (state === 'failed') return <div className="dusk-panel" style={{ padding: 48, textAlign: 'center' }}>Не вдалося прочитати налаштування. Перевірте інтернет і оновіть сторінку.</div>;

  const common = { products, categories: catNames };
  const hero = content.hero.find((x) => x.id === heroId) || content.hero[0];
  const strip = content.strips.find((x) => x.id === stripId) || content.strips[0];
  const page = PAGE[section] || '/';
  const focus = section === 'strips' ? (strip ? `strip-${strip.id}` : 'tiles') : section === 'snow' ? 'hero' : section;

  return (
    <div className="se">
      <Styles />
      <div className="dusk-panel se-bar">
        <div>
          <h2>Вигляд сайту</h2>
          <p role="status">{dirty ? 'Є незбережені зміни. На сайті їх поки не видно.' : justSaved ? 'Збережено, покупці вже бачать нову версію.' : 'Усе збережено.'}</p>
        </div>
        <div className="se-bar__btns">
          <a className="dusk-btn" href={page} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /><span>Відкрити сайт</span></a>
          {dirty && <button type="button" className="dusk-btn" onClick={discard}>Скасувати зміни</button>}
          <button type="button" className="dusk-btn dusk-btn--primary" disabled={!dirty || state === 'saving'} onClick={save}>
            {state === 'saving' ? <Loader2 size={15} className="animate-spin" /> : justSaved && !dirty ? <Check size={15} /> : <Save size={15} />}
            <span>{state === 'saving' ? 'Зберігаю' : 'Зберегти на сайт'}</span>
          </button>
        </div>
      </div>

      <nav className="se-nav" aria-label="Розділи сайту">
        {SECTIONS.map(([group, items]) => (
          <div key={group}>
            <span>{group}</span>
            {items.map(([id, name]) => <button key={id} type="button" aria-pressed={section === id} className={section === id ? 'is-on' : ''} onClick={() => setSection(id)}>{name}</button>)}
          </div>
        ))}
      </nav>

      <div className="se-grid">
        <div className="dusk-panel se-form">
          {section === 'hero' && (
            <Items
              items={content.hero}
              current={hero?.id}
              onCurrent={setHeroId}
              onChange={(v) => patch('hero', v)}
              keepOne
              addLabel="Додати банер"
              make={() => ({ id: newId('b'), active: true, tab: 'Новий', kind: 'object', object: 'bear', color: '#7db0e2', spools: false, fit: 'object', image: '', title: 'Новий банер', text: '', button: 'Дивитися', link: { type: 'url', url: '/catalog' } })}
              nameOf={(x) => x.title}
            >
              {(x, set) => <SlideForm x={x} set={set} {...common} hero />}
            </Items>
          )}

          {section === 'tiles' && <TilesForm content={content} patch={patch} covers={covers} setCovers={setCovers} cats={cats} onRename={rename} {...common} />}

          {section === 'strips' && (
            <>
              <p className="se-hint">Широкі банери між розділами головної: акція, новинка, оголошення.</p>
              <Items
                items={content.strips}
                current={strip?.id}
                onCurrent={setStripId}
                onChange={(v) => patch('strips', v)}
                addLabel="Додати банер"
                make={() => ({ id: newId('s'), active: true, place: 'tiles', color: '#12141e', fit: 'object', image: '', title: 'Новий банер', text: '', button: 'Дивитися', link: { type: 'url', url: '/catalog' } })}
                nameOf={(x) => x.title}
              >
                {(x, set) => <SlideForm x={x} set={set} {...common} />}
              </Items>
            </>
          )}

          {section === 'lamp' && (
            <>
              <Shown value={content.lamp.active} onChange={(active) => patch('lamp', { active })} />
              <Text label="Заголовок" value={content.lamp.title} max={90} onChange={(title) => patch('lamp', { title })} />
              <Text label="Текст" area value={content.lamp.text} max={300} onChange={(text) => patch('lamp', { text })} />
              <Rows label="Цифри" max={4} names={['Велике число', 'Пояснення']} value={content.lamp.facts} onChange={(facts) => patch('lamp', { facts })} />
              <Text label="Текст кнопки" value={content.lamp.button} max={40} onChange={(button) => patch('lamp', { button })} />
              <LinkTo value={content.lamp.link} onChange={(link) => patch('lamp', { link })} {...common} />
              <Photo label="Фото" value={content.lamp.image} onChange={(image) => patch('lamp', { image })} products={products} />
            </>
          )}

          {section === 'custom' && (
            <>
              <Shown value={content.custom.active} onChange={(active) => patch('custom', { active })} />
              <Text label="Заголовок" value={content.custom.title} max={90} onChange={(title) => patch('custom', { title })} />
              <Text label="Текст" area value={content.custom.text} max={400} onChange={(text) => patch('custom', { text })} />
              <Text label="Текст кнопки" value={content.custom.button} max={40} onChange={(button) => patch('custom', { button })} />
              <LinkTo value={content.custom.link} onChange={(link) => patch('custom', { link })} {...common} />
              <Photo label="Своє фото" hint="Без фото тут повзунок «Ваш файл, готовий виріб»." value={content.custom.image} onChange={(image) => patch('custom', { image })} products={products} />
            </>
          )}

          {section === 'delivery' && (
            <>
              <Shown value={content.delivery.active} onChange={(active) => patch('delivery', { active })} />
              <Text label="Заголовок" value={content.delivery.title} max={60} onChange={(title) => patch('delivery', { title })} />
              <Rows label="Рядки" value={content.delivery.rows} onChange={(rows) => patch('delivery', { rows })} />
              <p className="se-hint">Це блок на головній. Окрема сторінка «Доставка» має свій текст і тут не змінюється.</p>
            </>
          )}

          {section === 'hits' && (
            <>
              <Text label="Великий напис" value={content.hits.title} max={24} onChange={(title) => patch('hits', { title })} />
              <Color label="Колір напису й кнопки" value={content.hits.color} onChange={(color) => patch('hits', { color })} swatches={LIGHTS} />
              <Field label="Товари в банері" hint="Тут лише товари з позначкою «Хіт». Якщо нічого не обрати, сайт покаже чотири найновіші.">
                <ProductsPick value={content.hits.products} max={6} onChange={(p) => patch('hits', { products: p })} products={products.filter((p) => p.is_trending)} hint="Не більше шести." />
              </Field>
            </>
          )}

          {section === 'order' && (
            <>
              <Text label="Заголовок" value={content.order.title} max={60} onChange={(title) => patch('order', { title })} />
              <Text label="Текст" area value={content.order.text} max={200} onChange={(text) => patch('order', { text })} />
              <Text label="Текст кнопки" value={content.order.button} max={40} onChange={(button) => patch('order', { button })} />
              <Picture x={content.order} set={(v) => patch('order', v)} products={products} />
              <Color label="Колір банера" value={content.order.color} onChange={(color) => patch('order', { color })} swatches={DARKS} image={content.order.kind === 'photo' ? content.order.image : ''} />
              <Text label="Telegram, куди приходять запити" value={content.order.telegram} max={60} placeholder="ande_3d_manager" onChange={(telegram) => patch('order', { telegram })} />
              <Rows label="Умови внизу сторінки" value={content.order.rows} onChange={(rows) => patch('order', { rows })} />
            </>
          )}

          {section === 'snow' && <><SnowSetting /><p className="se-hint">Цей перемикач зберігається одразу.</p></>}

          {section !== 'snow' && section !== 'strips' && (
            <button type="button" className="dusk-btn se-reset" onClick={reset}><RotateCcw size={14} /><span>Повернути початковий вигляд</span></button>
          )}
          {dirty && <button type="button" className="dusk-btn dusk-btn--primary se-save2" disabled={state === 'saving'} onClick={save}><Save size={15} /><span>Зберегти на сайт</span></button>}
        </div>

        <SitePreview key={renames} page={page} content={content} covers={covers} focus={focus} slide={section === 'hero' ? hero?.id : null} />
      </div>
    </div>
  );
}

function Shown({ value, onChange }) {
  const on = value !== false;
  return (
    <label className="se-check"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /><span>Показувати на сайті</span></label>
  );
}

/** Форма виробу або своє фото. */
function Picture({ x, set, products }) {
  // студійне фото на темному тлі показуємо цілим і беремо його колір, звичайне розтягуємо
  const onPhoto = async (image) => {
    set({ image });
    const edge = await readEdge(image);
    if (edge?.dark) set({ fit: 'object', color: edge.hex });
    else if (edge) set({ fit: 'fill' });
  };
  return (
    <>
      <Field label="Картинка">
        <Pick label="Картинка" value={x.kind || 'photo'} onChange={(kind) => set({ kind })} options={[['photo', 'Своє фото'], ['object', '3D-форма']]} />
      </Field>
      {x.kind === 'object' ? (
        <label className="se-field">
          <span className="se-label">Форма</span>
          <select className="dusk-input" value={x.object} onChange={(e) => set({ object: e.target.value })}>
            {Object.entries(OBJECTS).map(([id, o]) => <option key={id} value={id}>{o.name}</option>)}
          </select>
        </label>
      ) : <Photo label="Фото" value={x.image} onChange={onPhoto} products={products} hint="Найкраще квадратне фото від 1000 пікселів." />}
    </>
  );
}

function SlideForm({ x, set, hero, products, categories }) {
  const photo = !hero || x.kind === 'photo';
  const onPhoto = async (image) => {
    set({ image });
    const edge = await readEdge(image);
    if (edge?.dark) set({ fit: 'object', color: edge.hex });
    else if (edge) set({ fit: 'fill' });
  };
  return (
    <>
      <Text label="Заголовок" value={x.title} max={70} onChange={(title) => set({ title })} />
      <Text label="Текст" area value={x.text} max={200} onChange={(text) => set({ text })} />
      <Text label="Текст кнопки" hint="Порожнє поле прибирає кнопку." value={x.button} max={40} onChange={(button) => set({ button })} />
      <LinkTo key={x.id} value={x.link} onChange={(link) => set({ link })} products={products} categories={categories} />
      {hero ? <Picture x={x} set={set} products={products} /> : <Photo label="Фото" value={x.image} onChange={onPhoto} products={products} />}
      {photo && x.image && (
        <Field label="Як показати фото">
          <Pick label="Як показати фото" value={x.fit === 'object' ? 'object' : 'fill'} onChange={(fit) => set({ fit })} options={[['object', 'Фото цілком'], ['fill', 'На всю половину']]} />
        </Field>
      )}
      <Color label="Колір банера" value={x.color} onChange={(color) => set({ color })} swatches={DARKS} image={photo ? x.image : ''} hint="Колір тексту сайт підбере сам." />
      {hero && x.kind === 'object' && !OBJECTS[x.object]?.lamp && (
        <label className="se-check"><input type="checkbox" checked={Boolean(x.spools)} onChange={(e) => set({ spools: e.target.checked })} /><span>Покупець може міняти колір пластику</span></label>
      )}
      {hero
        ? <Text label="Коротка назва внизу банера" value={x.tab} max={18} onChange={(tab) => set({ tab })} />
        : (
          <Field label="Місце на головній">
            <Pick label="Місце на головній" value={x.place} onChange={(place) => set({ place })} options={PLACES} />
          </Field>
        )}
    </>
  );
}

/** Список банерів: порядок, приховати, копія, видалити. Обраний розгортається. */
function Items({ items, current, onCurrent, onChange, make, addLabel, nameOf, children, keepOne }) {
  const shown = items.filter((x) => x.active !== false).length;
  const update = (id, v) => onChange((all) => all.map((x) => (x.id === id ? { ...x, ...v } : x)));
  const move = (i, d) => { const n = [...items]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); onChange(n); };
  const add = (x) => { onChange([...items, x]); onCurrent(x.id); };
  return (
    <div className="se-items">
      {items.map((x, i) => {
        const on = x.active !== false;
        const last = keepOne && on && shown === 1;
        const thumb = x.kind === 'object' ? OBJECTS[x.object]?.still : x.image;
        return (
          <div key={x.id} className={`se-item ${x.id === current ? 'is-open' : ''} ${on ? '' : 'is-off'}`}>
            <div className="se-item__top">
              <button type="button" className="se-item__name" aria-expanded={x.id === current} onClick={() => onCurrent(x.id)}>
                <span className="se-item__pic" style={{ background: x.color }}>{thumb && <img src={thumb} alt="" style={x.kind === 'object' && !OBJECTS[x.object]?.color ? { mixBlendMode: 'hard-light' } : undefined} />}</span>
                <span>{nameOf(x) || 'Без назви'}{!on && <em>Прихований</em>}</span>
              </button>
              <div className="se-item__btns">
                <button type="button" className="dusk-btn" aria-label="Вище" title="Вище" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
                <button type="button" className="dusk-btn" aria-label="Нижче" title="Нижче" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
                <button type="button" className="dusk-btn" aria-label={on ? 'Приховати' : 'Показати'} title={last ? 'Останній видимий банер приховати не можна' : on ? 'Приховати' : 'Показати'} disabled={last} onClick={() => update(x.id, { active: !on })}>{on ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                <button type="button" className="dusk-btn" aria-label="Зробити копію" title="Зробити копію" onClick={() => add({ ...x, id: newId('c') })}><Copy size={14} /></button>
                <button type="button" className="dusk-btn se-danger" aria-label="Видалити" title={last ? 'Останній видимий банер видалити не можна' : 'Видалити'} disabled={last} onClick={() => { if (confirm(`Видалити банер «${nameOf(x)}»?`)) onChange(items.filter((y) => y.id !== x.id)); }}><Trash2 size={14} /></button>
              </div>
            </div>
            {x.id === current && <div className="se-item__form">{children(x, (v) => update(x.id, v))}</div>}
          </div>
        );
      })}
      <button type="button" className="dusk-btn dusk-btn--primary se-inline" onClick={() => add(make())}><Plus size={15} /><span>{addLabel}</span></button>
    </div>
  );
}

/** Назва колекції: на відміну від решти полів, змінюється одразу. */
function CategoryName({ name, count, onRename }) {
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const next = value.trim();
  const submit = async (e) => {
    e.preventDefault();
    if (!next || next === name || busy) return;
    setBusy(true);
    setError('');
    try {
      await onRename(next);
    } catch (err) {
      setError(`Не перейменовано: ${err.message}.`);
      setBusy(false);
    }
  };
  return (
    <form className="se-field" onSubmit={submit}>
      <label className="se-label" htmlFor="se-cat-name">Назва колекції</label>
      <div className="se-rename">
        <input id="se-cat-name" className="dusk-input" maxLength={60} value={value} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" className="dusk-btn" disabled={!next || next === name || busy}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}<span>Перейменувати</span></button>
      </div>
      <span className={error ? 'se-error' : 'se-hint'} role={error ? 'alert' : undefined}>{error || `Зміниться одразу на всьому сайті й у товарах (${count}).`}</span>
    </form>
  );
}

function TilesForm({ content, patch, covers, setCovers, cats, onRename, products, categories }) {
  const { tiles, keyTile } = content;
  const [open, setOpen] = useState('');
  const at = (n) => { const i = tiles.order.indexOf(n); return i < 0 ? 1000 : i; };
  const list = cats.map((c, i) => ({ ...c, i })).sort((a, b) => at(a.name) - at(b.name) || a.i - b.i);
  const visible = list.filter((c) => !tiles.hidden.includes(c.name));
  const move = (i, d) => { const n = list.map((c) => c.name); const [x] = n.splice(i, 1); n.splice(i + d, 0, x); patch('tiles', { order: n }); };
  const setKey = (v) => patch('keyTile', v);
  const setCover = (name, url) => setCovers((m) => { const n = { ...m }; if (url) n[name] = url; else delete n[name]; return n; });
  return (
    <>
      <p className="se-hint">Перша категорія велика. На головній поміщаються перші одинадцять.</p>
      <div className="se-items">
        {list.map((c, i) => {
          const off = tiles.hidden.includes(c.name);
          const color = tiles.colors[c.name] || TILE_ACCENTS[Math.max(0, visible.findIndex((v) => v.name === c.name)) % TILE_ACCENTS.length];
          return (
            <div key={c.name} className={`se-item ${open === c.name ? 'is-open' : ''} ${off ? 'is-off' : ''}`}>
              <div className="se-item__top">
                <button type="button" className="se-item__name" aria-expanded={open === c.name} onClick={() => setOpen(open === c.name ? '' : c.name)}>
                  <span className="se-item__pic" style={{ background: '#12141e' }}>{(covers[c.name] || c.auto) && <img src={covers[c.name] || c.auto} alt="" />}</span>
                  <span>{tiles.titles[c.name] || c.name}{off && <em>Прихована</em>}</span>
                </button>
                <div className="se-item__btns">
                  <button type="button" className="dusk-btn" aria-label="Вище" title="Вище" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
                  <button type="button" className="dusk-btn" aria-label="Нижче" title="Нижче" disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
                  <button type="button" className="dusk-btn" aria-label={off ? 'Показати' : 'Приховати'} title={off ? 'Показати' : 'Приховати'} disabled={!off && visible.length === 1} onClick={() => patch('tiles', { hidden: off ? tiles.hidden.filter((n) => n !== c.name) : [...tiles.hidden, c.name] })}>{off ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                </div>
              </div>
              {open === c.name && (
                <div className="se-item__form">
                  <CategoryName name={c.name} count={c.count} onRename={async (v) => { await onRename(c.name, v); setOpen(v.replace(/\s+/g, ' ')); }} />
                  {tiles.titles[c.name] && <Text label="Окремий підпис на головній" value={tiles.titles[c.name]} max={40} onChange={(v) => patch('tiles', { titles: { ...tiles.titles, [c.name]: v } })} hint="Очистьте поле, щоб показувалася назва колекції." />}
                  <Color label="Колір назви" value={color} onChange={(v) => patch('tiles', { colors: { ...tiles.colors, [c.name]: v } })} swatches={LIGHTS} />
                  <Photo label="Фото" value={covers[c.name] || ''} auto={c.auto} only={c.name} onChange={(url) => setCover(c.name, url)} products={products} />
                  <label className="se-field">
                    <span className="se-label">Що видно на фото</span>
                    <input type="range" min="0" max="100" value={tiles.focus[c.name] ?? 70} onChange={(e) => patch('tiles', { focus: { ...tiles.focus, [c.name]: Number(e.target.value) } })} />
                    <span className="se-hint">Ліворуч верх фото, праворуч низ. Працює для звичайних фото; студійні показуються цілими.</span>
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <h3 className="se-h">Широка плитка</h3>
      <Shown value={keyTile.active} onChange={(active) => setKey({ active })} />
      <Text label="Назва" value={keyTile.title} max={40} onChange={(title) => setKey({ title })} />
      <Text label="Підпис" value={keyTile.note} max={60} onChange={(note) => setKey({ note })} />
      <Color label="Колір назви" value={keyTile.color} onChange={(color) => setKey({ color })} swatches={LIGHTS} />
      <Photo label="Фото" value={keyTile.image} onChange={(image) => setKey({ image })} products={products} />
      <LinkTo value={keyTile.link} onChange={(link) => setKey({ link })} products={products} categories={categories} />
    </>
  );
}

function Styles() {
  return (
    <style>{`
.se{display:flex;flex-direction:column;gap:14px;container-type:inline-size;font-size:14px;color:var(--color-ink)}
.se .se-bar{padding:14px 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
.se-bar h2{font-size:18px;font-weight:700;margin:0}.se-bar p{margin:4px 0 0;font-size:13px;color:var(--color-muted)}
.se-bar__btns{display:flex;flex-wrap:wrap;gap:8px}
.se-nav{display:flex;flex-wrap:wrap;gap:10px 28px}
.se-nav>div{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.se-nav span{font-size:13px;color:var(--color-muted);margin-right:4px}
.se-nav button{min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--color-rule);background:transparent;color:var(--color-ink-2);font:inherit;font-weight:500;cursor:pointer}
.se-nav button.is-on{background:var(--color-accent);border-color:var(--color-accent);color:var(--color-accent-ink);font-weight:700}
.se-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start}
.se-form{padding:18px;display:flex;flex-direction:column;gap:18px;min-width:0}
.se-field{display:flex;flex-direction:column;gap:8px;min-width:0}
.se-label{font-size:13px;font-weight:600;color:var(--color-ink-2)}.se-hint{font-size:13px;line-height:1.45;color:var(--color-muted);margin:0}
.se .dusk-input{width:100%;font-size:14px}.se textarea.dusk-input{height:auto;min-height:64px;padding-top:9px;padding-bottom:9px;resize:vertical;line-height:1.45}
.se-inline{align-self:flex-start}.se-h{font-size:16px;font-weight:700;margin:8px 0 0;padding-top:18px;border-top:1px solid var(--color-rule)}
.se-pick{display:inline-flex;flex-wrap:wrap;align-self:flex-start}
.se-check{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:500}.se-check input{width:18px;height:18px;accent-color:var(--color-accent)}
.se-colors{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.se-colors>button:not(.dusk-btn){width:32px;height:32px;border-radius:50%;border:1px solid var(--color-rule);padding:0;cursor:pointer}
.se-colors>button[aria-pressed=true]{box-shadow:0 0 0 2px var(--color-paper-2),0 0 0 4px var(--color-accent)}
.se-color-own{display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:13px}.se-color-own input{width:36px;height:32px;padding:0;border:0;background:none;cursor:pointer}
.se-photo{display:flex;gap:12px;align-items:center}
.se-photo__pic{flex:none;width:96px;height:96px;border-radius:12px;overflow:hidden;background:#12141e;color:#8b90a0;display:grid;place-items:center}.se-photo__pic img{width:100%;height:100%;object-fit:cover}
.se-photo__btns{display:flex;flex-wrap:wrap;gap:8px}.se-photo__btns label{position:relative;cursor:pointer}
.se-file{position:absolute;inset:0;opacity:0;cursor:pointer;font-size:0}.se-photo__btns label:focus-within{outline:2px solid var(--color-focus);outline-offset:2px}
.se-items{display:flex;flex-direction:column;gap:8px}
.se-item{border:1px solid var(--color-rule);border-radius:14px;min-width:0}.se-item.is-open{border-color:var(--color-accent)}
.se-item.is-off .se-item__pic{opacity:.45}
.se-item__top{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px}
.se-item__name{flex:1 1 180px;min-width:0;display:flex;align-items:center;gap:12px;border:0;background:none;color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer;padding:2px}
.se-item__name>span:last-child{min-width:0;overflow-wrap:anywhere}.se-item__name em{display:block;font-style:normal;font-weight:500;font-size:13px;color:var(--color-muted)}
.se-item__pic{flex:none;isolation:isolate;width:52px;height:44px;border-radius:9px;overflow:hidden}.se-item__pic img{width:100%;height:100%;object-fit:cover;display:block}
.se-item__btns{display:flex;gap:4px}.se-item__btns .dusk-btn,.se-row__btns .dusk-btn{width:34px;height:34px;min-height:34px;padding:0;justify-content:center}
.se-item__form{padding:14px 12px 16px;border-top:1px solid var(--color-rule);display:flex;flex-direction:column;gap:18px}
.se-danger{color:var(--color-danger)!important}
.se-row{display:flex;gap:8px}.se-row>div:first-child{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}.se-row__btns{display:flex;flex-direction:column;gap:4px}
.se-products{display:flex;flex-direction:column;gap:8px}
.se-products__list{max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;border:1px solid var(--color-rule);border-radius:12px;padding:6px}
.se-products__list label{display:flex;align-items:center;gap:10px;padding:5px;border-radius:8px;cursor:pointer}.se-products__list label:hover{background:var(--color-paper-3)}
.se-products__list img,.se-noimg{width:36px;height:36px;border-radius:8px;object-fit:cover;flex:none;background:#12141e}
.se-products__list input{flex:none;width:17px;height:17px;accent-color:var(--color-accent)}
.se-rename{display:flex;gap:8px}.se-rename .dusk-input{flex:1;min-width:0}.se-rename .dusk-btn{flex:none}.se-error{font-size:13px;font-weight:600;color:var(--color-danger)}
.se-reset{align-self:flex-start}
.se-preview{padding:12px;min-width:0}.se-preview__top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;padding:0 4px}
.se-preview__top .dusk-segmented__item{display:inline-flex;align-items:center;gap:6px}
.se-preview__box{position:relative;overflow:hidden;border-radius:12px;background:var(--color-paper)}
.se-preview__box iframe{position:absolute;top:0;border:0;transform-origin:0 0;background:#f2f4f1}
.se-modal{position:fixed;inset:0;z-index:12000;background:rgb(8 9 14/.7);display:grid;place-items:center;padding:20px}
.se-modal__box{width:min(860px,100%);max-height:86vh;padding:16px;display:flex;flex-direction:column;gap:12px}
.se-modal__top{display:flex;gap:8px}.se-modal__grid{overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.se-modal__grid button{border:1px solid var(--color-rule);border-radius:12px;padding:6px;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer;min-width:0}
.se-modal__grid button:hover{border-color:var(--color-accent)}
.se-modal__grid img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:8px;display:block;margin-bottom:6px}.se-modal__grid span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.se-save2{align-self:stretch;justify-content:center}
@container (min-width:900px){.se-grid{grid-template-columns:minmax(360px,440px) minmax(0,1fr)}.se-form{height:max(520px,calc(100dvh - 290px));overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}.se-form>*{flex:none}.se-save2{display:none!important}}
@container (max-width:899px){.se-grid>.se-preview{order:-1}}
`}</style>
  );
}
