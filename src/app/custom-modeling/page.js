"use client";
import React, { useMemo, useState } from 'react';
import StoreShell from '@/components/StoreShell';
import CompareCut from '@/components/CompareCut';

const TELEGRAM = 'https://t.me/ande_3d_manager';
const TONE = { ink: '#0b1b2b', ground: '#7db0e2' };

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

const TERMS = [
  ['Вартість', 'Називаємо після аналізу складності. Консультація безкоштовна.'],
  ['Термін', 'Індивідуально під кожен виріб, погоджуємо до початку роботи.'],
  ['Складність', 'Від простої деталі до складного механізму.'],
  ['Що потрібно від вас', 'Фото й заміри. Креслення допоможе, але не обов’язкове.']
];

export default function CustomModelingPage() {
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

  const link = `${TELEGRAM}?text=${encodeURIComponent(message)}`;

  return (
    <StoreShell overHero tone={TONE}>
      <section className="a3-hero a3-corder">
        <img className="a3-r a3-corder__pic" src="/images/store/gear.webp" alt="" />
        <div className="a3-hero__in">
          <div className="a3-wrap">
            <div className="a3-hero__txt">
              <h1>Маєте ідею? Надрукуємо</h1>
              <p>Змоделюємо й виготовимо виріб за вашим фото, замірами або файлом.</p>
              <a href="#brief" className="a3-btn" style={{ background: TONE.ink, color: TONE.ground }}>Скласти запит</a>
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

      <section className="a3-wrap" style={{ paddingTop: 'clamp(80px, 9vw, 128px)', paddingBottom: 96 }}>
        <h2 className="a3-h2" style={{ marginBottom: 28 }}>Умови</h2>
        {TERMS.map(([a, b]) => <div key={a} className="a3-row"><strong>{a}</strong><span>{b}</span></div>)}
      </section>
    </StoreShell>
  );
}
