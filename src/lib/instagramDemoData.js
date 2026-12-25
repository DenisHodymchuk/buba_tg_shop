const now = Date.now();
const min = 60 * 1000;
const hr = 60 * min;

const isoAgo = (ms) => new Date(now - ms).toISOString();

export const DEMO_IG_ACCOUNT = {
  id: '17841400000000000',
  appScopedId: 'demo_self',
  username: 'ande_3d.demo',
  name: 'ANDE_3D • Демо-студія',
  profilePictureUrl: '',
  pageId: '',
  pageName: '',
  tokenExpiresAt: null
};

export const DEMO_CONVERSATIONS = [
  {
    id: 'demo_conv_1',
    updatedTime: isoAgo(12 * min),
    customer: {
      id: 'demo_user_olena',
      username: 'olena_k.home',
      name: 'Олена Коваленко'
    },
    within24h: true,
    hoursLeft24h: 23.8,
    lastCustomerMessageAt: isoAgo(12 * min),
    lastMessageIsFromMe: false,
    messages: [
      {
        id: 'demo_m1',
        text: 'Добрий день! Підкажіть, будь ласка, чи є в наявності розумна ключниця в чорному матовому кольорі?',
        createdTime: isoAgo(42 * min),
        isFromMe: false,
        senderId: 'demo_user_olena',
        senderUsername: 'olena_k.home',
        senderName: 'Олена Коваленко',
        attachments: [],
        story: { kind: 'reply', id: 'story_1', link: null }
      },
      {
        id: 'demo_m2',
        text: 'Вітаємо! Так, друкуємо під замовлення за 1–2 дні ✨ Чорний матовий зараз є в наявності.',
        createdTime: isoAgo(34 * min),
        isFromMe: true,
        senderId: 'demo_self',
        senderUsername: 'ande_3d.demo',
        senderName: 'ANDE_3D',
        attachments: [],
        story: null
      },
      {
        id: 'demo_m3',
        text: 'Супер, беру 1 шт! Ось дані для відправки:\nКоваленко Олена\n097 451 22 89\nм. Львів, відділення НП №24\nМожна з передоплатою 150 грн і рештою наложкою?',
        createdTime: isoAgo(12 * min),
        isFromMe: false,
        senderId: 'demo_user_olena',
        senderUsername: 'olena_k.home',
        senderName: 'Олена Коваленко',
        attachments: [],
        story: null
      }
    ]
  },
  {
    id: 'demo_conv_2',
    updatedTime: isoAgo(2 * hr),
    customer: {
      id: 'demo_user_maksym',
      username: 'maks_design.ua',
      name: 'Максим Бондар'
    },
    within24h: true,
    hoursLeft24h: 22.0,
    lastCustomerMessageAt: isoAgo(2 * hr),
    lastMessageIsFromMe: false,
    messages: [
      {
        id: 'demo_m4',
        text: 'Привіт! Скільки коштує настільна лампа, яку ви показували в останньому Reels? І чи можна в теплому білому?',
        createdTime: isoAgo(2 * hr),
        isFromMe: false,
        senderId: 'demo_user_maksym',
        senderUsername: 'maks_design.ua',
        senderName: 'Максим Бондар',
        attachments: [],
        story: null
      }
    ]
  },
  {
    id: 'demo_conv_3',
    updatedTime: isoAgo(6 * hr),
    customer: {
      id: 'demo_user_iryna',
      username: 'ira_petrenko',
      name: 'Ірина Петренко'
    },
    within24h: true,
    hoursLeft24h: 17.5,
    lastCustomerMessageAt: isoAgo(6.5 * hr),
    lastMessageIsFromMe: true,
    messages: [
      {
        id: 'demo_m5',
        text: 'Дякую, оплатила повністю 890 грн! Чекаю на вазу в кольорі слонова кістка 🤍',
        createdTime: isoAgo(6.5 * hr),
        isFromMe: false,
        senderId: 'demo_user_iryna',
        senderUsername: 'ira_petrenko',
        senderName: 'Ірина Петренко',
        attachments: [],
        story: null
      },
      {
        id: 'demo_m6',
        text: 'Оплату отримали, дякуємо! Поставили в чергу на друк, завтра відправимо Новою Поштою ✨',
        createdTime: isoAgo(6 * hr),
        isFromMe: true,
        senderId: 'demo_self',
        senderUsername: 'ande_3d.demo',
        senderName: 'ANDE_3D',
        attachments: [],
        story: null
      }
    ]
  },
  {
    id: 'demo_conv_4',
    updatedTime: isoAgo(30 * hr),
    customer: {
      id: 'demo_user_taras',
      username: 'taras_melnyk',
      name: 'Тарас Мельник'
    },
    within24h: false,
    hoursLeft24h: 0,
    lastCustomerMessageAt: isoAgo(30 * hr),
    lastMessageIsFromMe: false,
    messages: [
      {
        id: 'demo_m7',
        text: 'Доброго дня, підкажіть чи робите індивідуальні підставки під навушники з гравіюванням?',
        createdTime: isoAgo(30 * hr),
        isFromMe: false,
        senderId: 'demo_user_taras',
        senderUsername: 'taras_melnyk',
        senderName: 'Тарас Мельник',
        attachments: [],
        story: null
      }
    ]
  }
].map((c) => ({
  ...c,
  lastMessage: c.messages[c.messages.length - 1]
}));

export const DEMO_MEDIA = [
  {
    id: 'demo_media_1',
    caption: 'Нова настільна лампа з димером 💡 Друкуємо в матовому чорному, білому та графітовому кольорах.',
    mediaType: 'REELS',
    mediaUrl: null,
    thumbnailUrl: '/images/store/lamp-body-on.webp',
    permalink: 'https://instagram.com',
    timestamp: isoAgo(18 * hr),
    commentsCount: 2,
    likeCount: 184
  },
  {
    id: 'demo_media_2',
    caption: 'Ребриста 3D-ваза для сухоцвітів — мінімалістичний акцент у вітальню.',
    mediaType: 'IMAGE',
    mediaUrl: null,
    thumbnailUrl: '/images/store/vase.webp',
    permalink: 'https://instagram.com',
    timestamp: isoAgo(48 * hr),
    commentsCount: 2,
    likeCount: 267
  },
  {
    id: 'demo_media_3',
    caption: 'Органайзер на робочий стіл: порядок для ключів, годинника та кабелів.',
    mediaType: 'CAROUSEL_ALBUM',
    mediaUrl: null,
    thumbnailUrl: '/images/store/org.webp',
    permalink: 'https://instagram.com',
    timestamp: isoAgo(96 * hr),
    commentsCount: 1,
    likeCount: 112
  }
];

export const DEMO_COMMENTS = [
  {
    id: 'demo_c1',
    text: 'Яка ціна лампи? Дуже стильно виглядає 😍',
    username: 'nata_decor',
    userId: 'demo_c_user_1',
    timestamp: isoAgo(25 * min),
    likeCount: 3,
    hidden: false,
    replies: [],
    isRepliedByUs: false,
    mediaId: 'demo_media_1',
    mediaCaption: DEMO_MEDIA[0].caption,
    mediaThumbnail: DEMO_MEDIA[0].thumbnailUrl,
    mediaPermalink: DEMO_MEDIA[0].permalink,
    mediaType: DEMO_MEDIA[0].mediaType
  },
  {
    id: 'demo_c2',
    text: 'Ціна? І чи є в наявності чорний матовий?',
    username: 'dmitro_v_kyiv',
    userId: 'demo_c_user_2',
    timestamp: isoAgo(3 * hr),
    likeCount: 1,
    hidden: false,
    replies: [
      {
        id: 'demo_cr1',
        text: 'Відповіли вам у Direct з усіма деталями та ціною! ✨',
        username: 'ande_3d.demo',
        timestamp: isoAgo(2.5 * hr),
        likeCount: 1,
        isFromMe: true
      }
    ],
    isRepliedByUs: true,
    mediaId: 'demo_media_1',
    mediaCaption: DEMO_MEDIA[0].caption,
    mediaThumbnail: DEMO_MEDIA[0].thumbnailUrl,
    mediaPermalink: DEMO_MEDIA[0].permalink,
    mediaType: DEMO_MEDIA[0].mediaType
  },
  {
    id: 'demo_c3',
    text: 'Хочу замовити цю вазу! Напишіть, будь ласка, скільки коштує висота 22 см.',
    username: 'sofia.interiors',
    userId: 'demo_c_user_3',
    timestamp: isoAgo(55 * min),
    likeCount: 2,
    hidden: false,
    replies: [],
    isRepliedByUs: false,
    mediaId: 'demo_media_2',
    mediaCaption: DEMO_MEDIA[1].caption,
    mediaThumbnail: DEMO_MEDIA[1].thumbnailUrl,
    mediaPermalink: DEMO_MEDIA[1].permalink,
    mediaType: DEMO_MEDIA[1].mediaType
  },
  {
    id: 'demo_c4',
    text: 'Брав таку на подарунок — якість друку топ 👍',
    username: 'andriy.k',
    userId: 'demo_c_user_4',
    timestamp: isoAgo(16 * hr),
    likeCount: 4,
    hidden: false,
    replies: [
      {
        id: 'demo_cr2',
        text: 'Щиро дякуємо за відгук! Раді, що сподобалась 🤍',
        username: 'ande_3d.demo',
        timestamp: isoAgo(15 * hr),
        likeCount: 1,
        isFromMe: true
      }
    ],
    isRepliedByUs: true,
    mediaId: 'demo_media_2',
    mediaCaption: DEMO_MEDIA[1].caption,
    mediaThumbnail: DEMO_MEDIA[1].thumbnailUrl,
    mediaPermalink: DEMO_MEDIA[1].permalink,
    mediaType: DEMO_MEDIA[1].mediaType
  },
  {
    id: 'demo_c5',
    text: 'Підкажіть, чи підійде під годинник Apple Watch Ultra?',
    username: 'vova_tech',
    userId: 'demo_c_user_5',
    timestamp: isoAgo(4 * hr),
    likeCount: 0,
    hidden: false,
    replies: [],
    isRepliedByUs: false,
    mediaId: 'demo_media_3',
    mediaCaption: DEMO_MEDIA[2].caption,
    mediaThumbnail: DEMO_MEDIA[2].thumbnailUrl,
    mediaPermalink: DEMO_MEDIA[2].permalink,
    mediaType: DEMO_MEDIA[2].mediaType
  }
];
