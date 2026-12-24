"use client";
import React, { useEffect, useMemo, useState } from 'react';
import StoreShell from '@/components/StoreShell';
import CompareCut from '@/components/CompareCut';
import { OBJECTS, colorOr, inkFor, telegramUrl } from '@/lib/siteContent';
import { useSiteContent } from '@/lib/useSiteContent';


const HAVE = ['Фото', 'Заміри', 'Креслення', 'STL-файл', 'Лише ідея'];
const KINDS = [
  { name: 'Фігурка', render: 'bear' },
  { name: 'Деталь або запчастина', render: 'gear' },
  { name: 'Органайзер чи підставка', render: 'org' },
  { name: 'Декор', render: 'vase' },
  { name: 'Подарунок', render: 'ball' }
];
const COLORS = [
  ['Жовтий', '#f2b32a'], ['Червоний', '#dc4630'], ['Зелений', '#13735a'], ['Блакитний', '#7db0e2'],
  ['Рожевий', '#ec95b1'], ['Білий', '#dcdfd8'], ['Чорний', '#40474c']
];

/** Повідомляє шапці кольори банера. */
function Tone({ ink, ground, set }) {
  useEffect(() => { set(ink, ground); }, [ink, ground, set]);
  return null;
}

export default function OrderPage({ initial }) {
  const { content } = useSiteContent(initial);
  const data = content.order;
  const ground = colorOr(data.color, '#7db0e2');
  const ink = inkFor(ground);
  const [have, setHave] = useState(['Фото']);
  const [kind, setKind] = useState(0);
  const [color, setColor] = useState(0);
  const [size, setSize] = useState('');
  const [note, setNote] = useState('');

  const toggleHave = (name) => setHave((list) => (list.includes(name) ? list.filter((x) => x !== name) : [...list, name]));

  const message = useMemo(() => [
    'Добрий день! Хочу замовити 3D-друк.',
    `Що: ${KINDS[kind].name.toLowerCase()}`,
    have.length ? `Маю: ${HAVE.filter((h) => have.includes(h)).map((h) => (h === 'STL-файл' ? h : h.toLowerCase())).join(', ')}` : '',
    size.trim() ? `Розмір: ${size.trim()}` : '',
    `Колір: ${COLORS[color][0].toLowerCase()}`,
    note.trim() ? `Деталі: ${note.trim()}` : ''
  ].filter(Boolean).join('\n'), [have, kind, color, size, note]);

  const link = `${telegramUrl(data.telegram)}?text=${encodeURIComponent(message)}`;

  return (
    <StoreShell overHero tone={{ ink, ground }}>
      {({ setHeroInk }) => (
      <>
      <Tone ink={ink} ground={ground} set={setHeroInk} />
      <section className="a3-hero a3-corder" data-site="order" style={{ backgroundColor: ground, color: ink }}>
        {data.kind === 'photo' && data.image
          ? <img className="a3-corder__pic a3-corder__photo" src={data.image} alt="" />
          : <img className={`${OBJECTS[data.object]?.color ? '' : 'a3-r'} a3-corder__pic`} src={(OBJECTS[data.object] || OBJECTS.gear).still} alt="" />}
        <div className="a3-hero__in">
          <div className="a3-wrap">
            <div className="a3-hero__txt">
              <h1>{data.title}</h1>
              {data.text && <p>{data.text}</p>}
              <a href="#brief" className="a3-btn" style={{ background: ink, color: ground }}>{data.button || 'Скласти запит'}</a>
            </div>
          </div>
        </div>
      </section>

      <section id="brief" className="a3-wrap" style={{ paddingTop: 'clamp(72px, 8vw, 112px)', scrollMarginTop: 40 }}>
        <div className="a3-brief">
          <form onSubmit={(e) => { e.preventDefault(); window.open(link, '_blank', 'noopener,noreferrer'); }}>
            <h2 className="a3-h2">Розкажіть, що потрібно</h2>
            <fieldset>
              <legend>Що друкуємо?</legend>
              <div className="a3-pick">
                {KINDS.map((k, i) => (
                  <label key={k.name}><input type="radio" name="kind" checked={i === kind} onChange={() => setKind(i)} /><span>{k.name}</span></label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Що у вас уже є?</legend>
              <div className="a3-pick">
                {HAVE.map((h) => (
                  <label key={h}><input type="checkbox" checked={have.includes(h)} onChange={() => toggleHave(h)} /><span>{h}</span></label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Колір: {COLORS[color][0].toLowerCase()}</legend>
              <div className="a3-pick a3-pick--color">
                {COLORS.map(([name, hex], i) => (
                  <label key={name} title={name}><input type="radio" name="color" aria-label={name} checked={i === color} onChange={() => setColor(i)} /><span style={{ '--c': hex, background: hex }} /></label>
                ))}
              </div>
            </fieldset>
            <div>
              <label className="a3-brief__label" htmlFor="brief-size">Приблизний розмір</label>
              <input id="brief-size" className="a3-field" value={size} maxLength={60} placeholder="Наприклад, 15 см заввишки" onChange={(e) => setSize(e.target.value)} />
            </div>
            <div className="a3-brief__note">
              <label className="a3-brief__label" htmlFor="brief-note">Деталі</label>
              <textarea id="brief-note" className="a3-field" value={note} maxLength={600} placeholder="Для чого виріб, скільки штук, на коли потрібно" onChange={(e) => setNote(e.target.value)} />
            </div>
          </form>

          <div className="a3-brief__side">
            <div className="a3-brief__pic" style={{ backgroundColor: COLORS[color][1] }}>
              <img className="a3-r" src={`/images/store/${KINDS[kind].render}.webp`} alt={`Приклад: ${KINDS[kind].name.toLowerCase()}, колір ${COLORS[color][0].toLowerCase()}`} />
            </div>
            <div className="a3-brief__msg" role="group" tabIndex={0} aria-label="Текст вашого запиту">{message}</div>
            <a href={link} target="_blank" rel="noopener noreferrer" className="a3-btn">Надіслати в Telegram</a>
            <p>Відкриється чат із готовим текстом. Фото чи файл додайте вже там.</p>
          </div>
        </div>
      </section>

      <section className="a3-wrap a3-custom" style={{ paddingTop: 'clamp(80px, 9vw, 128px)' }}>
        <CompareCut />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <h2 className="a3-h2--xl">Спершу модель, потім виріб</h2>
          <p style={{ margin: 0, fontSize: 18, maxWidth: '44ch' }}>Будуємо 3D-модель за вашими матеріалами й друкуємо її з PLA або міцнішого PETG. Посуньте лінію, щоб побачити різницю.</p>
        </div>
      </section>

      <section className="a3-wrap" data-site="order-rows" style={{ paddingTop: 'clamp(80px, 9vw, 128px)', paddingBottom: 96 }}>
        <h2 className="a3-h2" style={{ marginBottom: 28 }}>Умови</h2>
        {data.rows.map(([a, b], i) => <div key={i} className="a3-row"><strong>{a}</strong><span>{b}</span></div>)}
      </section>
      </>
      )}
    </StoreShell>
  );
}
