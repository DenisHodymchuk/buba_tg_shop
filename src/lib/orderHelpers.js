// Shared helpers and constants for Sales, Production, Kanban, and Shipping

export const FILAMENT_COLORS = [
  { id: 'white', label: 'Білий', hex: '#ffffff', border: '#cbd5e1' },
  { id: 'black', label: 'Чорний', hex: '#18181b', border: '#52525b' },
  { id: 'gray', label: 'Сірий', hex: '#94a3b8', border: '#94a3b8' },
  { id: 'red', label: 'Червоний', hex: '#ef4444', border: '#ef4444' },
  { id: 'blue', label: 'Синій', hex: '#3b82f6', border: '#3b82f6' },
  { id: 'light_blue', label: 'Блакитний', hex: '#38bdf8', border: '#38bdf8' },
  { id: 'green', label: 'Зелений', hex: '#22c55e', border: '#22c55e' },
  { id: 'lime', label: 'Салатовий', hex: '#84cc16', border: '#84cc16' },
  { id: 'yellow', label: 'Жовтий', hex: '#eab308', border: '#eab308' },
  { id: 'orange', label: 'Помаранчевий', hex: '#f97316', border: '#f97316' },
  { id: 'pink', label: 'Рожевий', hex: '#ec4899', border: '#ec4899' },
  { id: 'purple', label: 'Фіолетовий', hex: '#a855f7', border: '#a855f7' },
  { id: 'gold', label: 'Золотий', hex: '#f59e0b', gradient: 'linear-gradient(135deg, #fde047, #ca8a04)', border: '#eab308' },
  { id: 'silver', label: 'Срібний', hex: '#cbd5e1', gradient: 'linear-gradient(135deg, #f8fafc, #64748b)', border: '#94a3b8' },
  { id: 'copper', label: 'Мідь / Бронза', hex: '#d97706', gradient: 'linear-gradient(135deg, #fb923c, #78350f)', border: '#d97706' },
  { id: 'brown', label: 'Коричневий', hex: '#78350f', border: '#a16207' },
  { id: 'beige', label: 'Бежевий', hex: '#fde68a', border: '#fcd34d' },
  { id: 'mint', label: 'М\'ятний', hex: '#2dd4bf', border: '#2dd4bf' },
  { id: 'rainbow', label: 'Веселковий', hex: '#ec4899', gradient: 'linear-gradient(135deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7)', border: '#a855f7' },
  { id: 'chameleon', label: 'Хамелеон / Шовк', hex: '#8b5cf6', gradient: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)', border: '#06b6d4' },
  { id: 'glow', label: 'Світиться (Glow)', hex: '#4ade80', gradient: 'linear-gradient(135deg, #bbf7d0, #22c55e)', border: '#4ade80' },
  { id: 'transparent', label: 'Прозорий', hex: 'rgba(255,255,255,0.25)', border: '#94a3b8' }
];

export const QUICK_ITEM_TAGS = [
  'Матовий',
  'Глянець / Шовк',
  'Як на фото',
  'Брелок з кільцем',
  'Без кільця',
  'Рухома іграшка',
  'Індивідуальний колір'
];

export const QUICK_ORDER_NOTES = [
  '🎁 На подарунок',
  '⚡ Термінове замовлення',
  '📸 Скинути фото перед відправкою',
  '🔕 Не телефонувати',
  '📦 Надійно запакувати'
];

export function getColorMeta(colorNameOrId) {
  if (!colorNameOrId) return null;
  const lower = String(colorNameOrId).toLowerCase().trim();
  return FILAMENT_COLORS.find(
    c => c.id === lower || c.label.toLowerCase() === lower
  ) || { id: lower, label: colorNameOrId, hex: '#a78bfa', border: '#a78bfa' };
}

const KNOWN_UA_CITIES_LIST = [
  // Обласні центри та найбільші міста
  'Київ', 'Харків', 'Одеса', 'Дніпро', 'Львів', 'Запоріжжя', 'Вінниця', 'Чернігів',
  'Рівне', 'Миколаїв', 'Тернопіль', 'Чернівці', 'Хмельницький', 'Кропивницький',
  'Ужгород', 'Луцьк', 'Житомир', 'Суми', 'Полтава', 'Черкаси', 'Івано-Франківськ', 'Херсон',
  // Великі міста та райцентри
  'Кривий Ріг', 'Біла Церква', 'Маріуполь', 'Кременчук', 'Кам\'янське', 'Краматорськ',
  'Мелітополь', 'Слов\'янськ', 'Умань', 'Бердянськ', 'Нікополь', 'Бровари', 'Бориспіль',
  'Ірпінь', 'Буча', 'Вишгород', 'Вишневе', 'Софіївська Борщагівка', 'Петропавлівська Борщагівка',
  'Обухів', 'Васильків', 'Фастів', 'Боярка', 'Гостомель', 'Ворзель', 'Коцюбинське',
  'Чабани', 'Гатне', 'Крюківщина', 'Козин', 'Українка', 'Переяслав', 'Яготин',
  'Білогородка', 'Велика Димерка', 'Мукачево', 'Дрогобич', 'Стрий', 'Червоноград',
  'Шептицький', 'Трускавець', 'Самбір', 'Новий Розділ', 'Старий Самбір', 'Зимна Вода',
  'Сокільники', 'Винники', 'Жовква', 'Броди', 'Золочів', 'Коломия', 'Калуш', 'Надвірна',
  'Долина', 'Кам\'янець-Подільський', 'Нетішин', 'Славута', 'Шепетівка', 'Старокостянтинів',
  'Ковель', 'Нововолинськ', 'Володимир', 'Вараш', 'Дубно', 'Сарни', 'Костопіль',
  'Бердичів', 'Коростень', 'Звягель', 'Новоград-Волинський', 'Коростишів', 'Малин',
  'Конотоп', 'Шостка', 'Охтирка', 'Ромни', 'Глухів', 'Прилуки', 'Ніжин', 'Бахмач',
  'Корюківка', 'Сміла', 'Золотоноша', 'Канів', 'Звенигородка', 'Лубни', 'Миргород',
  'Горішні Плавні', 'Гадяч', 'Первомайськ', 'Вознесенськ', 'Южноукраїнськ', 'Південноукраїнськ',
  'Очаків', 'Чорноморськ', 'Ізмаїл', 'Білгород-Дністровський', 'Подільськ', 'Южне',
  'Південне', 'Теплодар', 'Роздільна', 'Арциз', 'Олександрія', 'Світловодськ', 'Знам\'янка',
  'Павлоград', 'Новомосковськ', 'Самар', 'Жовті Води', 'Марганець', 'Покров',
  'Першотравенськ', 'Шахтарське', 'Синельникове', 'Верхньодніпровськ', 'Енергодар',
  'Токмак', 'Пологи', 'Чугуїв', 'Лозова', 'Ізюм', 'Куп\'янськ', 'Балаклія', 'Люботин',
  'Первомайський', 'Златопіль', 'Богодухів', 'Дергачі', 'Могилів-Подільський', 'Жмеринка',
  'Хмільник', 'Козятин', 'Ладижин', 'Гайсин', 'Нова Каховка', 'Каховка', 'Олешки',
  'Генічеськ', 'Скадовськ', 'Добропілля', 'Покровськ', 'Мирноград', 'Костянтинівка',
  'Дружківка', 'Бахмут', 'Сєвєродонецьк', 'Лисичанськ', 'Рубіжне', 'Березань', 'Славутич',
  'Тетіїв', 'Сквира', 'Богуслав', 'Кагарлик', 'Миронівка', 'Радомишль', 'Олевськ', 'Овруч'
];

const CITY_LOOKUP_MAP = (() => {
  const map = new Map();
  const add = (alias, canonical) => {
    map.set(alias.toLowerCase().replace(/[’ʼ`]/g, '\'').replace(/\s+/g, ' ').trim(), canonical);
  };

  KNOWN_UA_CITIES_LIST.forEach((city) => add(city, city));

  const aliases = {
    'киев': 'Київ',
    'києві': 'Київ',
    'киеве': 'Київ',
    'харьков': 'Харків',
    'харкові': 'Харків',
    'харькове': 'Харків',
    'одесса': 'Одеса',
    'одесі': 'Одеса',
    'одессе': 'Одеса',
    'днепр': 'Дніпро',
    'днепропетровск': 'Дніпро',
    'дніпрі': 'Дніпро',
    'дніпропетровськ': 'Дніпро',
    'львов': 'Львів',
    'львові': 'Львів',
    'львове': 'Львів',
    'запорожье': 'Запоріжжя',
    'запоріжжі': 'Запоріжжя',
    'винница': 'Вінниця',
    'вінниці': 'Вінниця',
    'чернигов': 'Чернігів',
    'ровно': 'Рівне',
    'николаев': 'Миколаїв',
    'тернополь': 'Тернопіль',
    'черновцы': 'Чернівці',
    'хмельницкий': 'Хмельницький',
    'кропивницкий': 'Кропивницький',
    'кировоград': 'Кропивницький',
    'кіровоград': 'Кропивницький',
    'ужгород': 'Ужгород',
    'луцк': 'Луцьк',
    'житомир': 'Житомир',
    'сумы': 'Суми',
    'полтава': 'Полтава',
    'черкассы': 'Черкаси',
    'ивано-франковск': 'Івано-Франківськ',
    'івано франківськ': 'Івано-Франківськ',
    'ивано франковск': 'Івано-Франківськ',
    'херсон': 'Херсон',
    'кривой рог': 'Кривий Ріг',
    'белая церковь': 'Біла Церква',
    'кременчуг': 'Кременчук',
    'каменское': 'Кам\'янське',
    'днепродзержинск': 'Кам\'янське',
    'славянск': 'Слов\'янськ',
    'бердянск': 'Бердянськ',
    'никополь': 'Нікополь',
    'бровары': 'Бровари',
    'борисполь': 'Бориспіль',
    'ирпень': 'Ірпінь',
    'вышгород': 'Вишгород',
    'вишневое': 'Вишневе',
    'софиевская борщаговка': 'Софіївська Борщагівка',
    'петропавловская борщаговка': 'Петропавлівська Борщагівка',
    'обухов': 'Обухів',
    'васильков': 'Васильків',
    'фастов': 'Фастів',
    'гостомель': 'Гостомель',
    'белогородка': 'Білогородка',
    'мукачево': 'Мукачево',
    'дрогобыч': 'Дрогобич',
    'стрий': 'Стрий',
    'коломыя': 'Коломия',
    'каменец-подольский': 'Кам\'янець-Подільський',
    'ковель': 'Ковель',
    'бердичев': 'Бердичів',
    'коростышев': 'Коростишів',
    'конотоп': 'Конотоп',
    'ахтырка': 'Охтирка',
    'прилуки': 'Прилуки',
    'нежин': 'Ніжин',
    'смела': 'Сміла',
    'черноморск': 'Чорноморськ',
    'измаил': 'Ізмаїл',
    'белгород-днестровский': 'Білгород-Дністровський',
    'александрия': 'Олександрія',
    'павлоград': 'Павлоград',
    'желтые воды': 'Жовті Води',
    'новая каховка': 'Нова Каховка',
    'чугуев': 'Чугуїв',
    'изюм': 'Ізюм',
    'жмеринка': 'Жмеринка',
    'могилев-подольский': 'Могилів-Подільський',
    'северодонецк': 'Сєвєродонецьк',
    'мариуполь': 'Маріуполь',
    'краматорск': 'Краматорськ',
    'мелитополь': 'Мелітополь',
    'энергодар': 'Енергодар',
    'каменка': 'Кам\'янка',
    'переяслав-хмельницкий': 'Переяслав',
    'переяслав-хмельницький': 'Переяслав'
  };

  Object.entries(aliases).forEach(([k, v]) => add(k, v));
  return map;
})();

const COMMON_FIRST_NAMES = new Set([
  // Ukrainian & Russian female names + diminutives
  'людмила', 'олена', 'ірина', 'оксана', 'наталія', 'наталя', 'тетяна', 'марія',
  'анна', 'ганна', 'ольга', 'юлія', 'катерина', 'вікторія', 'анастасія', 'дарія',
  'дарина', 'софія', 'поліна', 'аліна', 'діана', 'валерія', 'вероніка', 'христина',
  'кристина', 'марина', 'інна', 'алла', 'лілія', 'галина', 'валентина', 'тамара',
  'лариса', 'любов', 'надія', 'віра', 'єлизавета', 'ліза', 'яна', 'єва', 'злата',
  'мілана', 'кіра', 'уляна', 'соломія', 'олеся', 'леся', 'таїсія', 'ангеліна',
  'каріна', 'ілона', 'жанна', 'олександра', 'євгенія', 'ксенія', 'мар\'яна',
  'маргарита', 'світлана', 'богдана', 'ярослава', 'мирослава', 'сніжана', 'віталіна',
  'руслана', 'зоряна', 'ліна', 'ніна', 'зінаїда', 'раїса', 'клавдія', 'люба',
  'елена', 'ирина', 'татьяна', 'светлана', 'екатерина', 'виктория', 'дарья',
  'наталья', 'анастасия', 'мария', 'софья', 'полина', 'алина', 'диана', 'валерия',
  'кристина', 'анна', 'надежда', 'любовь', 'вера', 'елизавета', 'алиса', 'аліса',
  'влада', 'міла', 'мила', 'кароліна', 'каролина', 'соломія', 'емелія', 'емілія',
  'таміла', 'регіна', 'альона', 'алена', 'юліана', 'неля', 'майя', 'орина',
  'настя', 'катя', 'маша', 'даша', 'саша', 'юля', 'віка', 'вика', 'іра', 'ира',
  'оля', 'таня', 'лена', 'лєна', 'свєта', 'света', 'наташа', 'люда', 'тоня',
  // Ukrainian & Russian male names + diminutives
  'дмитро', 'олександр', 'сергій', 'андрій', 'володимир', 'олексій', 'максим',
  'іван', 'денис', 'роман', 'євген', 'євгеній', 'віталій', 'ігор', 'олег',
  'микола', 'василь', 'петро', 'богдан', 'владислав', 'влад', 'ярослав', 'артем',
  'антон', 'вадим', 'віктор', 'валерій', 'руслан', 'тарас', 'назар', 'назарій',
  'павло', 'михайло', 'юрій', 'станіслав', 'костянтин', 'кирило', 'ілля', 'матвій',
  'тимофій', 'данило', 'даніїл', 'арсен', 'арсеній', 'марко', 'марк', 'гліб',
  'степан', 'григорій', 'анатолій', 'леонід', 'геннадій', 'борис', 'в\'ячеслав',
  'святослав', 'ростислав', 'мирослав', 'любомир', 'орест', 'остап', 'захар',
  'макар', 'едуард', 'артур', 'тимур', 'давид', 'федір', 'георгій', 'єгор',
  'микита', 'нікіта', 'семен', 'валентин', 'зіновій', 'юліан', 'лук\'ян', 'платон',
  'алексей', 'дмитрий', 'сергей', 'андрей', 'владимир', 'николай', 'василий',
  'пётр', 'петр', 'евгений', 'виталий', 'игорь', 'павел', 'михаил', 'юрий',
  'константин', 'кирилл', 'илья', 'даниил', 'григорий', 'анатолий', 'вячеслав',
  'фёдор', 'федор', 'александр', 'никита', 'матвей', 'тимофей', 'арсений',
  'геннадий', 'леонид', 'егорий', 'валера', 'діма', 'дима', 'вова', 'коля',
  'вася', 'петя', 'паша', 'міша', 'миша', 'юра', 'ваня', 'костя', 'рома',
  'женя', 'толік', 'толик', 'стас', 'серьожа', 'сашко', 'слава', 'боря', 'ігорьок'
]);

const NOISE_PHRASES = new Set([
  'відправка', 'відправлення', 'доставка', 'заказ', 'замовлення', 'посилка',
  'реквізити', 'дані', 'дані для відправки', 'дані на відправку', 'дані отримувача',
  'дані одержувача', 'адреса', 'адреса доставки', 'адреса відділення',
  'отримувач', 'одержувач', 'получатель', 'піб', 'фіо', 'телефон', 'тел',
  'номер', 'номер телефону', 'контактний телефон', 'номер отримувача', 'номер одержувача',
  'контакти', 'нова пошта', 'новая почта', 'новою поштою', 'нової пошти', 'нп',
  'укрпошта', 'укрпочта', 'уп', 'самовивіз', 'відділення', 'отделение',
  'поштомат', 'почтомат', 'пошта', 'на пошту', 'на відділення', 'на поштомат',
  'куди', 'кому', 'поштовий індекс', 'індекс', 'місто', 'населений пункт',
  'доброго дня', 'добрий день', 'доброго вечора', 'добрий вечір', 'доброго ранку',
  'привіт', 'вітаю', 'дякую', 'спасибі', 'будь ласка', 'оплата', 'наложка',
  'наложкою', 'наложений', 'наложений платіж', 'накладений', 'накладений платіж',
  'післяплата', 'передплата', 'аванс', 'оплачено', 'оплатив', 'оплатила',
  'оплата наложкою', 'оплата при отриманні', 'на карту', 'карта', 'картка',
  'готівка', 'чек', 'скрін', 'скрин',
  'відправка нп', 'відправка новою поштою', 'відправка нова пошта',
  'доставка нп', 'доставка новою поштою', 'доставка нова пошта'
]);

function lookupKnownCity(raw) {
  if (!raw) return '';
  const norm = String(raw).toLowerCase().replace(/[’ʼ`]/g, '\'').replace(/\s+/g, ' ').trim();
  return CITY_LOOKUP_MAP.get(norm) || '';
}

function titleCaseWord(word) {
  if (!word) return '';
  const isAllLower = word === word.toLowerCase();
  const isAllUpper = word.length > 1 && word === word.toUpperCase();
  if (!isAllLower && !isAllUpper) return word;
  return word
    .toLowerCase()
    .split('-')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join('-');
}

function titleCasePhrase(phrase) {
  return String(phrase || '')
    .split(/\s+/)
    .filter(Boolean)
    .map(titleCaseWord)
    .join(' ');
}

function isKnownFirstName(word) {
  if (!word) return false;
  const clean = String(word).toLowerCase().replace(/[’ʼ`]/g, '\'').replace(/[^а-яіїєґёa-z'\-]/gi, '');
  return COMMON_FIRST_NAMES.has(clean);
}

function isPatronymic(word) {
  if (!word) return false;
  const clean = String(word).toLowerCase().replace(/[’ʼ`]/g, '\'').trim();
  return clean.length >= 6 && /(?:ович|евич|євич|івна|ївна|овна|евна)$/i.test(clean);
}

function looksLikeSurname(word) {
  if (!word) return false;
  const clean = String(word).toLowerCase().replace(/[’ʼ`]/g, '\'').trim();
  if (clean.length < 4 || isKnownFirstName(clean)) return false;
  return /(?:енко|єнко|ський|ська|цький|цька|зький|зька|чук|щук|юк|ук|ович|евич|євич|ов|ова|ев|ева|єв|єва|ін|іна|ин|ина|ко|ак|як|ишин|шин|ейко|айко|уш|аш)$/i.test(clean);
}

function isNoiseSegment(seg) {
  if (!seg) return true;
  const norm = String(seg)
    .toLowerCase()
    .replace(/[’ʼ`]/g, '\'')
    .replace(/[:.\-–—!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm || norm.length < 2) return true;
  if (NOISE_PHRASES.has(norm)) return true;
  if (/^(?:тел|телефон|номер|оплата|наложк|передплат|аванс|відправ|доставк|отримувач|одержувач)\s*[:.\-]*$/i.test(norm)) {
    return true;
  }
  return false;
}

function isStreetSegment(seg) {
  if (!seg) return false;
  return /^(?:вул\.?|вулиця|ул\.?|улица|просп\.?|пр-т\.?|пр\.|проспект|бульв\.?|б-р|бульвар|пров\.?|провулок|пл\.?|площа|жк(?![а-яіїєґё])|буд\.?|дім|дом|кв\.?|корп\.?)(?:\s|$)/i.test(seg.trim());
}

function stripLeadingServicePrefix(seg) {
  let s = String(seg || '').trim();
  const prefixRegex = /^(?:відправка|відправлення|доставка|на\s+відправку|дані\s+(?:для\s+|на\s+)?відправки|реквізити|нова\s*пошта|новая\s*почта|новою\s*поштою|нп(?![а-яіїєґё])|укрпошта|укрпочта|адреса(?:\s+доставки)?|заказ\s+новая\s+почта|замовлення)\s*[:.\-]?\s*/i;
  for (let i = 0; i < 2; i++) {
    const next = s.replace(prefixRegex, '').trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

function splitUkrainianFullName(rawName) {
  const words = String(rawName || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map(titleCaseWord);

  if (words.length === 0) return { firstName: '', lastName: '' };
  if (words.length === 1) return { firstName: words[0], lastName: '' };

  if (words.length >= 3) {
    const [w0, w1, w2] = words;
    if (isPatronymic(w2)) {
      if (isKnownFirstName(w0) && !isKnownFirstName(w1)) {
        return { firstName: w0, lastName: w1 };
      }
      return { lastName: w0, firstName: w1 };
    }
    if (isPatronymic(w1)) {
      return { firstName: w0, lastName: w2 };
    }
  }

  const [w0, w1] = words;
  const w0First = isKnownFirstName(w0);
  const w1First = isKnownFirstName(w1);
  const w0Sur = looksLikeSurname(w0);
  const w1Sur = looksLikeSurname(w1);

  if (w1First && !w0First) {
    return { lastName: w0, firstName: w1 };
  }
  if (w0First && !w1First) {
    return { firstName: w0, lastName: w1 };
  }
  if (w0Sur && !w1Sur) {
    return { lastName: w0, firstName: w1 };
  }
  if (w1Sur && !w0Sur) {
    return { firstName: w0, lastName: w1 };
  }
  return { firstName: w0, lastName: w1 };
}

/**
 * Smart Paste Parser for Ukrainian shipping details from Instagram / Telegram / OLX messages.
 * Supports multiline blocks, service headers ("Відправка"), explicit labels ("Місто Київ", "м.Київ"),
 * Ukrainian/Russian spellings, postomats vs branches, Ukrposhta, and automatic First/Last name order.
 */
export function parseSmartShippingText(rawText) {
  if (!rawText || typeof rawText !== 'string') return {};

  const result = {
    firstName: '',
    lastName: '',
    phone: '',
    cityQuery: '',
    cityCandidates: [],
    regionHint: '',
    warehouseNumber: '',
    isPostomat: false,
    rawWarehouseHint: '',
    shippingMethod: ''
  };

  // 1. Normalize invisible Unicode chars, line endings, apostrophes, and strip emojis/decorative bullets
  let remainingText = rawText
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/\r\n?/g, '\n')
    .replace(/[’ʼ`]/g, '\'')
    .replace(/[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D•▪▫◦●○◆◇▶►➤➔➜➝➞➡]/gu, ' ')
    .replace(/([а-яіїєґё])([А-ЯІЇЄҐЁ])/g, '$1\n$2')
    .replace(/(\d)([А-ЯІЇЄҐЁ])/g, '$1\n$2')
    .replace(/([А-ЯІЇЄҐЁа-яіїєґё])((?:\+?38|8)?0\d{9})(?!\d)/g, '$1\n$2')
    .trim();

  if (!remainingText) return result;

  // 2. Detect explicit shipping method hint
  if (/укр\s*пошт[аиуеі]?|(?<![а-яіїєґё])уп(?![а-яіїєґё])/i.test(remainingText)) {
    result.shippingMethod = 'ukrposhta';
  } else if (/самовив[іи]з/i.test(remainingText)) {
    result.shippingMethod = 'pickup';
  } else if (/нова\s*пошта|новою\s*поштою|нової\s*пошти|новая\s*почта|(?<![а-яіїєґё])нп(?![а-яіїєґё])|поштомат|почтомат/i.test(remainingText)) {
    result.shippingMethod = 'nova_poshta';
  }

  // 3. Extract Ukrainian phone number
  const phoneRegex = /(?:(?:тел(?:ефон)?|т\.|моб(?:\.?|ільний)?|номер(?:\s+телефону)?|контакт)\s*[:.\-]?\s*)?(?:(?<!\d)(?:\+?38|8)?[\s\-()]*0\d{2}[\s\-()]*\d{3}[\s\-()]*\d{2}[\s\-()]*\d{2}(?!\d))/i;
  let phoneMatch = phoneRegex.exec(remainingText);
  if (!phoneMatch) {
    phoneMatch = /(?<!\d)([3-9]\d{8})(?!\d)/.exec(remainingText);
  }

  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('0')) {
      result.phone = `+38${digits}`;
    } else if (digits.length === 11 && digits.startsWith('80')) {
      result.phone = `+3${digits}`;
    } else if (digits.length === 12 && digits.startsWith('380')) {
      result.phone = `+${digits}`;
    } else if (digits.length === 9) {
      result.phone = `+380${digits}`;
    } else {
      result.phone = phoneMatch[0].trim();
    }
    remainingText = remainingText.replace(phoneMatch[0], '\n');
  }

  // 4. Extract warehouse / postomat / Ukrposhta index
  const whPatternA = /(?<![а-яіїєґё])(?:відділення|відд\.?(?![а-яіїєґё])|від\.?(?![а-яіїєґё])|отделение|отд\.?(?![а-яіїєґё])|поштомат|почтомат|пункт\s+видачі|нова\s*пошта|новою\s*поштою|новая\s*почта|нп(?![а-яіїєґё]))\s*(?:нп(?![а-яіїєґё])|нової\s*пошти|№|#|:|\-|\.)*\s*(?:№|#|:)?\s*(\d{1,6}(?:\/\d{1,3})?)(?:\s*\([^)\n]{1,40}\))?/i;
  const whPatternB = /(?<!\d)(?:№|#)?\s*(\d{1,6}(?:\/\d{1,3})?)\s*(?:-\s*[еє]\s*)?(?:відділення|відд\.?(?![а-яіїєґё])|отделение|отд\.?(?![а-яіїєґё])|поштомат|почтомат|нп(?![а-яіїєґё]))(?:\s*\([^)\n]{1,40}\))?/i;
  const whPatternC = /(?:№|#)\s*(\d{1,6}(?:\/\d{1,3})?)(?:\s*\([^)\n]{1,40}\))?/;

  let whMatch = whPatternA.exec(remainingText) || whPatternB.exec(remainingText) || whPatternC.exec(remainingText);
  if (!whMatch && result.shippingMethod === 'ukrposhta') {
    whMatch = /(?<!\d)(\d{5})(?!\d)/.exec(remainingText);
  }

  if (whMatch) {
    const matchedStr = whMatch[0];
    const num = whMatch[1];
    const isPostomat = /поштомат|почтомат/i.test(matchedStr);
    result.isPostomat = isPostomat;
    result.warehouseNumber = num;
    result.rawWarehouseHint = result.shippingMethod === 'ukrposhta' && !isPostomat
      ? num
      : (isPostomat ? `Поштомат №${num}` : `Відділення №${num}`);
    if (!result.shippingMethod && isPostomat) {
      result.shippingMethod = 'nova_poshta';
    }
    remainingText = remainingText.replace(matchedStr, '\n');
  }

  // 5. Extract and strip oblast & district phrases
  const oblastBeforeRegex = /([А-ЯІЇЄҐЁа-яіїєґё'\-]+(?:ська|цька|зька|ская|цкая))\s+(?:обл\.?|область)(?![а-яіїєґё])/i;
  const oblastAfterRegex = /(?<![а-яіїєґё])(?:обл\.?|область)\s*[:.\-]?\s*([А-ЯІЇЄҐЁа-яіїєґё'\-]+)(?![а-яіїєґё])/i;
  const oblastMatch = oblastBeforeRegex.exec(remainingText) || oblastAfterRegex.exec(remainingText);
  if (oblastMatch) {
    result.regionHint = titleCaseWord(oblastMatch[1]);
    remainingText = remainingText.replace(oblastMatch[0], '\n');
  }
  remainingText = remainingText
    .replace(/[А-ЯІЇЄҐЁа-яіїєґё'\-]+\s+(?:р-н\.?|район)(?![а-яіїєґё])/gi, '\n')
    .replace(/(?<![а-яіїєґё])(?:р-н\.?|район)\s*[:.\-]?\s*[А-ЯІЇЄҐЁа-яіїєґё'\-]+(?![а-яіїєґё])/gi, '\n');

  // 6. Split into clean segments
  const rawSegments = remainingText
    .split(/[\n,;\t|]+/)
    .map((s) =>
      s
        .replace(/^[\s\-–—:;,()\[\]"'«»]+|[\s\-–—:;,()\[\]"'«»]+$/g, '')
        .replace(/\.+$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((s) => s.length > 1);

  const explicitCities = [];
  const knownCities = [];
  const fallbackCities = [];
  let explicitName = '';
  const unlabeledSegments = [];

  const pushUniqueCity = (arr, cityVal) => {
    const clean = String(cityVal || '').trim();
    if (!clean || isNoiseSegment(clean)) return;
    const normalized = lookupKnownCity(clean) || titleCasePhrase(clean);
    if (!arr.some((c) => c.toLowerCase() === normalized.toLowerCase())) {
      arr.push(normalized);
    }
  };

  for (const rawSeg of rawSegments) {
    if (isStreetSegment(rawSeg) || isNoiseSegment(rawSeg)) continue;

    const seg = stripLeadingServicePrefix(rawSeg);
    if (!seg || isStreetSegment(seg) || isNoiseSegment(seg)) continue;

    // Explicit recipient label: "Отримувач: Сидоренко Марина"
    const recipientMatch = /^(?:отримувач|одержувач|получатель|піб|фіо|клієнт|ім'я|прізвище|кому)\s*(?:[:.\-]+\s*|\s+)(.+)$/i.exec(seg);
    if (recipientMatch) {
      const candidateName = recipientMatch[1].trim();
      if (candidateName && !/\d/.test(candidateName) && !isNoiseSegment(candidateName)) {
        explicitName = candidateName;
      }
      continue;
    }

    // Explicit city prefix: "Місто Київ", "м.Київ", "м Київ", "с. Бородянка", "смт. Софіївська Борщагівка"
    const cityPrefixMatch = /^(?:м\.|м\s+|місто|г\.|г\s+|город|смт\.?|с\.|с\s+|село|населений\s+пункт|н\.п\.?)\s*[:.\-]?\s*(.+)$/i.exec(seg);
    if (cityPrefixMatch) {
      const tail = cityPrefixMatch[1].trim();
      if (tail && !isNoiseSegment(tail)) {
        const words = tail.split(' ').filter(Boolean);
        const knownTwo = words.length >= 2 ? lookupKnownCity(`${words[0]} ${words[1]}`) : '';
        const knownOne = words.length >= 1 ? lookupKnownCity(words[0]) : '';

        if (knownTwo) {
          pushUniqueCity(explicitCities, knownTwo);
          const rest = words.slice(2).join(' ').trim();
          if (rest && !isNoiseSegment(rest) && !isStreetSegment(rest)) {
            unlabeledSegments.push(rest);
          }
        } else if (knownOne && words.length >= 2) {
          pushUniqueCity(explicitCities, knownOne);
          const rest = words.slice(1).join(' ').trim();
          if (rest && !isNoiseSegment(rest) && !isStreetSegment(rest)) {
            unlabeledSegments.push(rest);
          }
        } else {
          const cleanTail = tail.split(/\s+(?:від|нп|пошт|вул)/i)[0].trim();
          if (cleanTail && !/\d/.test(cleanTail)) {
            pushUniqueCity(explicitCities, cleanTail);
          }
        }
      }
      continue;
    }

    // Direct match against known Ukrainian cities dictionary
    const directKnown = lookupKnownCity(seg);
    if (directKnown) {
      pushUniqueCity(knownCities, directKnown);
      continue;
    }

    // "<City> <1-5 digits>" e.g. "Біла Церква 4" or "Київ 25"
    const cityAndNumMatch = /^([А-ЯІЇЄҐЁа-яіїєґё'\-\s]{2,35}?)\s+(\d{1,5})$/.exec(seg);
    if (cityAndNumMatch && !result.warehouseNumber) {
      const cityPart = cityAndNumMatch[1].trim();
      const numPart = cityAndNumMatch[2];
      const knownPart = lookupKnownCity(cityPart);
      if (knownPart || cityPart.split(' ').length <= 2) {
        pushUniqueCity(knownPart ? knownCities : fallbackCities, knownPart || cityPart);
        result.warehouseNumber = numPart;
        result.rawWarehouseHint = result.shippingMethod === 'ukrposhta' ? numPart : `Відділення №${numPart}`;
        continue;
      }
    }

    // Segment with 3-4 words starting or ending with a known UA city (e.g. "Київ Іваницька Людмила")
    const segWords = seg.split(' ').filter(Boolean);
    if (segWords.length >= 3 && segWords.length <= 5 && !/\d/.test(seg)) {
      const start2 = lookupKnownCity(`${segWords[0]} ${segWords[1]}`);
      const start1 = lookupKnownCity(segWords[0]);
      const end2 = lookupKnownCity(`${segWords[segWords.length - 2]} ${segWords[segWords.length - 1]}`);
      const end1 = lookupKnownCity(segWords[segWords.length - 1]);

      if (start2 && segWords.length >= 4) {
        pushUniqueCity(knownCities, start2);
        unlabeledSegments.push(segWords.slice(2).join(' '));
        continue;
      }
      if (start1 && segWords.length >= 3) {
        pushUniqueCity(knownCities, start1);
        unlabeledSegments.push(segWords.slice(1).join(' '));
        continue;
      }
      if (end2 && segWords.length >= 4) {
        pushUniqueCity(knownCities, end2);
        unlabeledSegments.push(segWords.slice(0, -2).join(' '));
        continue;
      }
      if (end1 && segWords.length >= 3) {
        pushUniqueCity(knownCities, end1);
        unlabeledSegments.push(segWords.slice(0, -1).join(' '));
        continue;
      }
    }

    unlabeledSegments.push(seg);
  }

  // 7. Resolve recipient name vs fallback city from unlabeled segments
  let strongNameCandidate = '';
  let fallbackNameCandidate = '';

  for (const seg of unlabeledSegments) {
    if (/\d/.test(seg) || isNoiseSegment(seg) || isStreetSegment(seg)) continue;
    const words = seg.split(' ').filter(Boolean);
    const hasLetterWords = words.every((w) => /^[А-ЯІЇЄҐЁа-яіїєґёA-Za-z'\-]+$/.test(w));
    if (!hasLetterWords) continue;

    if (words.length >= 2 && words.length <= 3) {
      const hasNameSignal = words.some((w) => isKnownFirstName(w) || isPatronymic(w) || looksLikeSurname(w));
      if (hasNameSignal && !strongNameCandidate) {
        strongNameCandidate = seg;
      } else if (!fallbackNameCandidate) {
        fallbackNameCandidate = seg;
      }
    }
  }

  const nameFound = explicitName || strongNameCandidate || fallbackNameCandidate;

  for (const seg of unlabeledSegments) {
    if (seg === nameFound || /\d/.test(seg) || isNoiseSegment(seg) || isStreetSegment(seg)) continue;
    const words = seg.split(' ').filter(Boolean);
    if (words.length >= 1 && words.length <= 2) {
      pushUniqueCity(fallbackCities, seg);
    }
  }

  // 8. Finalize name & ranked city candidates
  if (nameFound) {
    const splitName = splitUkrainianFullName(nameFound);
    result.firstName = splitName.firstName;
    result.lastName = splitName.lastName;
  }

  const allCities = [];
  [...explicitCities, ...knownCities, ...fallbackCities].forEach((city) => {
    if (!allCities.some((c) => c.toLowerCase() === city.toLowerCase())) {
      allCities.push(city);
    }
  });

  result.cityCandidates = allCities;
  result.cityQuery = allCities[0] || '';

  return result;
}

export function formatCleanPhoneForCopy(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('380')) {
    return digits.slice(2); // Returns 0XXXXXXXXX (very convenient for Nova Poshta app)
  }
  return phone.trim();
}


export const CHANNEL_META = {
  website: { id: 'website', label: 'Сайт' },
  instagram: { id: 'instagram', label: 'Instagram' },
  tiktok: { id: 'tiktok', label: 'TikTok' },
  telegram: { id: 'telegram', label: 'Telegram' },
  olx: { id: 'olx', label: 'OLX' },
  prom: { id: 'prom', label: 'Prom' },
  Rozetka: { id: 'Rozetka', label: 'Rozetka' },
  rozetka: { id: 'rozetka', label: 'Rozetka' },
  other: { id: 'other', label: 'Інше' }
};

export function getChannelMeta(channelId) {
  if (!channelId) return CHANNEL_META.website;
  return CHANNEL_META[channelId] || CHANNEL_META[String(channelId).toLowerCase()] || { id: channelId, label: channelId };
}

/**
 * Повертає реальний залишок до сплати / накладеного платежу по замовленню (₴).
 * Для скасованих, повернутих, виконаних (отриманих) або повністю оплачених замовлень завжди повертає 0.
 */
export function getOrderUnpaidAmount(order) {
  if (!order) return 0;
  const status = order.status || 'new';
  if (status === 'cancelled' || status === 'returned' || status === 'completed') {
    return 0;
  }
  if (order.payment_status === 'paid') {
    return 0;
  }

  let details = order.shipping_details;
  if (typeof details === 'string') {
    try { details = JSON.parse(details); } catch (_) { details = {}; }
  }
  details = details || {};

  const total = Math.max(0, parseFloat(order.total) || 0);
  const prepay = Math.max(0, parseFloat(details.prepayment_amount) || 0);
  const rawCod = parseFloat(details.cod_amount);

  if (details.is_cod) {
    if (!Number.isNaN(rawCod) && rawCod > 0) {
      return rawCod;
    }
    if (prepay > 0) {
      return Math.max(0, total - prepay);
    }
    return total;
  }

  if (prepay > 0) {
    return Math.max(0, total - prepay);
  }

  return total;
}
