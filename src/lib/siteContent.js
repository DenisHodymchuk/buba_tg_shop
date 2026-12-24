// Уміст вітрини, яким керує адмінка. Тут стандартні значення та правила; самі правки лежать у settings.store_content.

export const CONTENT_KEY = 'store_content';
export const COVERS_KEY = 'collection_covers';

// Кольори пластику: назва, колір, колір тексту на ньому
export const SPOOLS = [
  ['Жовтий', '#f2b32a', '#1d1503'],
  ['Томатний', '#dc4630', '#1c0a06'],
  ['Зелений', '#13735a', '#f1f7f2'],
  ['Блакитний', '#7db0e2', '#0b1b2b'],
  ['Рожевий', '#ec95b1', '#2a0d17'],
  ['Молочний', '#dcdfd8', '#161a17'],
  ['Графіт', '#40474c', '#f1f4f2']
];

// 3D-форми, які малює сам сайт. sheet є в тих, що крутяться; color: форма має власні кольори, а не колір тла.
export const OBJECTS = {
  vase: { name: 'Ваза (крутиться)', still: '/images/store/vase.webp', sheet: '/images/store/vase-spin.webp' },
  tree: { name: 'Ялинка (крутиться)', still: '/images/store/tree.webp', sheet: '/images/store/tree-spin.webp' },
  lamp: { name: 'Лампа (крутиться, вмикається світло)', still: '/images/store/lamp.webp', lamp: true, color: true },
  bear: { name: 'Ведмедик', still: '/images/store/bear.webp' },
  ball: { name: 'Куля', still: '/images/store/ball.webp' },
  org: { name: 'Органайзер', still: '/images/store/org.webp' },
  gear: { name: 'Шестерні', still: '/images/store/gear.webp' }
};

export const TILE_ACCENTS = ['#ff7a5c', '#ff9dc0', '#8cc4ff', '#ffc64d'];

const toUrl = (url) => ({ type: 'url', url });

export const DEFAULT_CONTENT = {
  hero: [
    {
      id: 'vase', active: true, tab: 'Ваза', kind: 'object', object: 'vase', color: '#f2b32a', spools: true,
      title: 'Надрукуємо у\u00a0вашому кольорі', text: 'Оберіть пластик і покрутіть вазу.',
      button: 'Відкрити каталог', link: toUrl('/catalog')
    },
    {
      id: 'tree', active: true, tab: 'Ялинка', kind: 'object', object: 'tree', color: '#13735a', spools: true,
      title: 'Ялинка, що\u00a0не осиплеться', text: 'Настільний новорічний декор із нашої майстерні.',
      button: 'Обрати новорічне', link: { type: 'category', category: 'Новорічні прикраси' }
    },
    {
      id: 'key', active: true, tab: 'Ключниця', kind: 'photo', fit: 'fill', image: '/images/smart-keyholder/deer-sunset-lamp.jpg', color: '#150d08',
      title: 'Світло, щойно ви\u00a0зайшли', text: 'Розумна ключниця з датчиком руху за\u00a01\u00a0200\u00a0₴.',
      button: 'Дивитися ключницю', link: toUrl('/smart-keyholder')
    }
  ],
  tiles: { order: [], hidden: [], titles: {}, colors: {}, focus: {} },
  keyTile: {
    active: true, title: 'Розумні ключниці', note: 'Світло за рухом, 1 200 ₴', color: '#ffb352',
    image: '/images/smart-keyholder/man-dog-lake-lamp.jpg', link: toUrl('/smart-keyholder')
  },
  strips: [],
  lamp: {
    active: true, title: 'Підійдіть ближче, і вона засвітиться',
    text: 'Ключниця бачить рух за 2–3 метри, вмикає тепле світло і сама гасне через 20 секунд.',
    facts: [['7–14 днів', 'без заряджання'], ['1,5 години', 'повна зарядка через Type-C'], ['5 гачків', 'для зв’язок ключів']],
    button: 'Замовити за 1 200 ₴', link: toUrl('/smart-keyholder'), image: '/images/smart-keyholder/deer-sunset-lamp.jpg'
  },
  custom: {
    active: true, title: 'Надрукуємо те, чого немає в каталозі',
    text: 'Від простої деталі до складного механізму. Надішліть фото, заміри, креслення або STL. Вартість і термін назвемо після аналізу моделі.',
    button: 'Надіслати ідею', link: toUrl('/custom-modeling'), image: ''
  },
  delivery: {
    active: true, title: 'Доставка й оплата',
    rows: [
      ['По Україні', 'Нова Пошта та Укрпошта. Від 3 000 ₴ доставка безкоштовна.'],
      ['За кордон', 'Нова Пошта та Укрпошта.'],
      ['Оплата', 'Карткою онлайн або післяплата з авансом 50%.'],
      ['Матеріали', 'PLA для декору та іграшок, міцніший PETG для підставок і деталей.']
    ]
  },
  hits: { title: 'Хіти', color: '#f2b32a', products: [] },
  order: {
    title: 'Маєте ідею? Надрукуємо', text: 'Змоделюємо й виготовимо виріб за вашим фото, замірами або файлом.', button: 'Скласти запит',
    color: '#7db0e2', kind: 'object', object: 'gear', image: '', telegram: 'ande_3d_manager',
    rows: [
      ['Вартість', 'Називаємо після аналізу складності. Консультація безкоштовна.'],
      ['Термін', 'Індивідуально під кожен виріб, погоджуємо до початку роботи.'],
      ['Складність', 'Від простої деталі до складного механізму.'],
      ['Що потрібно від вас', 'Фото й заміри. Креслення допоможе, але не обов’язкове.']
    ]
  }
};

const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Накладає збережене на стандартне, тож нові поля з’являються самі, а зіпсовані дані не ламають сайт. */
export function mergeContent(saved) {
  const out = {};
  for (const [key, base] of Object.entries(DEFAULT_CONTENT)) {
    const v = saved?.[key];
    if (Array.isArray(base)) out[key] = Array.isArray(v) ? v.filter(isObj) : base;
    else {
      out[key] = { ...base };
      if (isObj(v)) {
        for (const [k, val] of Object.entries(v)) {
          const b = base[k];
          if (b === undefined) continue;
          if (Array.isArray(b) ? Array.isArray(val) : isObj(b) ? isObj(val) : typeof val === typeof b) out[key][k] = val;
        }
      }
    }
  }
  return out;
}

export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
export const colorOr = (v, fallback) => (isHex(v) ? v : fallback);

/** Колір тексту, який читається на цьому тлі. */
export function inkFor(hex) {
  const known = SPOOLS.find(([, c]) => c === (hex || '').toLowerCase());
  if (known) return known[2];
  if (!isHex(hex)) return '#fbfcfa';
  const lin = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return lin[0] * 0.2126 + lin[1] * 0.7152 + lin[2] * 0.0722 > 0.18 ? '#161a17' : '#fbfcfa';
}

/** Лише сторінки сайту та звичайні посилання; усе інше веде в каталог. */
export function safeUrl(url) {
  const u = String(url || '').trim();
  if (/^\/(?!\/)/.test(u) || /^#/.test(u) || /^(https?:\/\/|tel:|mailto:)/i.test(u)) return u;
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(u)) return `https://${u}`;
  return '/catalog';
}

export function linkHref(link, title = '') {
  if (link?.type === 'category' && link.category) return `/catalog?category=${encodeURIComponent(link.category)}`;
  if (link?.type === 'products' && link.products?.length) {
    return `/catalog?ids=${encodeURIComponent(link.products.join(','))}&bannerTitle=${encodeURIComponent(title.replace(/\u00a0/g, ' ') || 'Підбірка')}`;
  }
  return safeUrl(link?.type === 'url' ? link.url : '/catalog');
}

export const telegramUrl = (name) => {
  const n = String(name || '').trim().replace(/^(https?:\/\/)?(t\.me|telegram\.me)\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return `https://t.me/${/^\w{4,}$/.test(n) ? n : DEFAULT_CONTENT.order.telegram}`;
};
