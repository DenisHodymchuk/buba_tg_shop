import crypto from 'node:crypto';
import { supabase } from '@/lib/supabase';

export const IG_CONFIG_KEY = 'instagram_config';
export const IG_QUICK_REPLIES_KEY = 'instagram_quick_replies';
export const IG_WEBHOOK_META_KEY = 'instagram_webhook_meta';
export const IG_SEEN_STATE_KEY = 'instagram_seen_state';
export const GRAPH_API_VERSION = 'v22.0';

const IG_GRAPH_BASE = `https://graph.instagram.com/${GRAPH_API_VERSION}`;
const FB_GRAPH_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

const CONFIG_CACHE_TTL_MS = 30_000;
const CONVERSATIONS_CACHE_TTL_MS = 15_000;
const COMMENTS_CACHE_TTL_MS = 25_000;

const igCache = {
  config: { value: null, expiresAt: 0 },
  conversations: new Map(),
  comments: new Map()
};

function getCachedEntry(map, key) {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.value;
}

function setCachedEntry(map, key, value, ttlMs) {
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
  if (map.size > 40) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
}

export function invalidateIgDataCache(scope = 'all') {
  if (scope === 'all' || scope === 'config') {
    igCache.config = { value: null, expiresAt: 0 };
  }
  if (scope === 'all' || scope === 'conversations') {
    igCache.conversations.clear();
  }
  if (scope === 'all' || scope === 'comments') {
    igCache.comments.clear();
  }
}

export const DEFAULT_QUICK_REPLIES = [
  {
    id: 'qr_price_stock',
    title: 'Ціна і наявність',
    category: 'general',
    text: 'Вітаємо! Дякуємо за звернення до ANDE_3D ✨ Ціна та доступні кольори залежать від обраного розміру — підкажіть, який варіант і колір вам подобається, і ми одразу все порахуємо!'
  },
  {
    id: 'qr_lead_time',
    title: 'Терміни друку',
    category: 'general',
    text: 'Виготовляємо під замовлення на 3D-принтері зазвичай за 1–3 робочі дні залежно від завантаження черги. Якщо потрібно на конкретну дату — напишіть, постараємося встигнути!'
  },
  {
    id: 'qr_ask_np',
    title: 'Запит даних НП',
    category: 'order',
    text: 'Для оформлення відправки Новою Поштою надішліть, будь ласка:\n1. Прізвище та ім’я\n2. Номер телефону\n3. Місто та № відділення або поштомату\n4. Спосіб оплати (повна на картку чи передоплата + наложка)'
  },
  {
    id: 'qr_payment',
    title: 'Оплата / передоплата',
    category: 'order',
    text: 'Можемо відправити по повній оплаті на картку або з мінімальною передоплатою 150 ₴ і рештою наложеним платежем на Новій Пошті. Який варіант вам зручніший? Надішлю реквізити 💳'
  },
  {
    id: 'qr_replied_dm',
    title: 'Відповіли в Direct',
    category: 'comment',
    text: 'Відповіли вам у Direct з усіма деталями та ціною! Перевірте, будь ласка, запити повідомлень ✨'
  },
  {
    id: 'qr_shipped_ttn',
    title: 'Відправлено / ТТН',
    category: 'order',
    text: 'Ваше замовлення вже запаковане та готове до відправки! Номер ТТН Нової Пошти надішлемо одразу після реєстрації посилки. Дякуємо, що обираєте ANDE_3D 🤍'
  }
];

function generateVerifyToken() {
  return `ande3d_ig_${crypto.randomBytes(12).toString('hex')}`;
}

function getEnvFallbackConfig() {
  const token = String(process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  if (!token) {
    const envVerify = String(process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || '').trim();
    const envSecret = String(process.env.INSTAGRAM_APP_SECRET || '').trim();
    if (!envVerify && !envSecret) return null;
    return {
      accessToken: '',
      apiMode: process.env.INSTAGRAM_API_MODE || 'auto',
      igAccountId: String(process.env.INSTAGRAM_ACCOUNT_ID || '').trim(),
      pageId: String(process.env.INSTAGRAM_PAGE_ID || '').trim(),
      appSecret: envSecret,
      verifyToken: envVerify || ''
    };
  }
  return {
    accessToken: token,
    apiMode: process.env.INSTAGRAM_API_MODE || 'auto',
    igAccountId: String(process.env.INSTAGRAM_ACCOUNT_ID || '').trim(),
    igAppScopedId: '',
    username: '',
    name: '',
    profilePictureUrl: '',
    pageId: String(process.env.INSTAGRAM_PAGE_ID || '').trim(),
    pageName: '',
    appSecret: String(process.env.INSTAGRAM_APP_SECRET || '').trim(),
    verifyToken: String(process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || '').trim(),
    tokenExpiresAt: null,
    source: 'env'
  };
}

export async function loadIgConfig({ ensureVerifyToken = false, bypassCache = false } = {}) {
  if (!bypassCache && igCache.config.value && Date.now() < igCache.config.expiresAt) {
    if (!ensureVerifyToken || igCache.config.value.verifyToken) {
      return igCache.config.value;
    }
  }

  let dbConfig = null;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('settings')
        .select('value')
        .eq('key', IG_CONFIG_KEY)
        .maybeSingle();
      if (!error && data?.value && typeof data.value === 'object') {
        dbConfig = data.value;
      }
    } catch {
      // ignore read errors and check env fallback
    }
  }

  const envFallback = getEnvFallbackConfig();
  let cfg = null;

  if (dbConfig && dbConfig.accessToken) {
    cfg = {
      ...dbConfig,
      appSecret: dbConfig.appSecret || envFallback?.appSecret || '',
      verifyToken: dbConfig.verifyToken || envFallback?.verifyToken || ''
    };
  } else if (envFallback?.accessToken) {
    cfg = {
      ...(dbConfig || {}),
      ...envFallback,
      verifyToken: dbConfig?.verifyToken || envFallback.verifyToken || '',
      appSecret: dbConfig?.appSecret || envFallback.appSecret || ''
    };
  } else if (dbConfig) {
    cfg = {
      ...dbConfig,
      appSecret: dbConfig.appSecret || envFallback?.appSecret || '',
      verifyToken: dbConfig.verifyToken || envFallback?.verifyToken || ''
    };
  } else if (envFallback) {
    cfg = envFallback;
  }

  if (ensureVerifyToken) {
    if (!cfg) {
      cfg = {
        accessToken: '',
        apiMode: 'auto',
        igAccountId: '',
        pageId: '',
        appSecret: '',
        verifyToken: generateVerifyToken(),
        updatedAt: new Date().toISOString()
      };
      await saveIgConfig(cfg).catch(() => {});
    } else if (!cfg.verifyToken) {
      cfg = {
        ...cfg,
        verifyToken: generateVerifyToken(),
        updatedAt: new Date().toISOString()
      };
      await saveIgConfig(cfg).catch(() => {});
    }
  }

  igCache.config = {
    value: cfg,
    expiresAt: Date.now() + CONFIG_CACHE_TTL_MS
  };
  return cfg;
}

export async function saveIgConfig(config) {
  if (!supabase) throw new Error('Supabase не ініціалізовано');
  const payload = {
    ...(config || {}),
    updatedAt: new Date().toISOString()
  };
  const { error } = await supabase
    .from('settings')
    .upsert({ key: IG_CONFIG_KEY, value: payload }, { onConflict: 'key' });
  if (error) {
    throw new Error(error.message || 'Помилка збереження конфігурації Instagram');
  }
  invalidateIgDataCache('all');
  return payload;
}

export async function clearIgConfig() {
  const existing = await loadIgConfig({ bypassCache: true }).catch(() => null);
  if (!supabase) return;
  const kept = {
    accessToken: '',
    apiMode: existing?.apiMode || 'auto',
    igAccountId: '',
    igAppScopedId: '',
    username: '',
    name: '',
    profilePictureUrl: '',
    pageId: '',
    pageName: '',
    tokenExpiresAt: null,
    appSecret: existing?.appSecret || '',
    verifyToken: existing?.verifyToken || generateVerifyToken(),
    updatedAt: new Date().toISOString()
  };
  await supabase
    .from('settings')
    .upsert({ key: IG_CONFIG_KEY, value: kept }, { onConflict: 'key' });
  invalidateIgDataCache('all');
}

export function createNewVerifyToken() {
  return generateVerifyToken();
}

export async function loadQuickReplies() {
  if (!supabase) return DEFAULT_QUICK_REPLIES;
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', IG_QUICK_REPLIES_KEY)
      .maybeSingle();
    if (!error && Array.isArray(data?.value) && data.value.length > 0) {
      return data.value;
    }
  } catch {
    // fallback to defaults
  }
  return DEFAULT_QUICK_REPLIES;
}

export async function saveQuickReplies(list) {
  if (!supabase) throw new Error('Supabase не ініціалізовано');
  const cleaned = (Array.isArray(list) ? list : [])
    .map((item, idx) => ({
      id: String(item?.id || `qr_${Date.now()}_${idx}`),
      title: String(item?.title || '').trim().slice(0, 60),
      category: ['general', 'order', 'comment'].includes(item?.category) ? item.category : 'general',
      text: String(item?.text || '').trim().slice(0, 1000)
    }))
    .filter((item) => item.title && item.text);

  const { error } = await supabase
    .from('settings')
    .upsert({ key: IG_QUICK_REPLIES_KEY, value: cleaned }, { onConflict: 'key' });
  if (error) {
    throw new Error(error.message || 'Помилка збереження шаблонів відповідей');
  }
  return cleaned;
}

export async function loadWebhookMeta() {
  const empty = {
    lastReceivedAt: null,
    lastEventType: null,
    recentCount: 0,
    recentEvents: []
  };
  if (!supabase) return empty;
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', IG_WEBHOOK_META_KEY)
      .maybeSingle();
    if (!error && data?.value && typeof data.value === 'object') {
      const events = Array.isArray(data.value.recentEvents) ? data.value.recentEvents : [];
      return {
        lastReceivedAt: data.value.lastReceivedAt || null,
        lastEventType: data.value.lastEventType || null,
        recentCount: Number(data.value.recentCount || events.length || 0),
        recentEvents: events
      };
    }
  } catch {
    // ignore
  }
  return empty;
}

export async function recordWebhookEvent(eventSummaries = []) {
  if (!supabase) return;
  const list = Array.isArray(eventSummaries) ? eventSummaries.filter(Boolean) : [eventSummaries].filter(Boolean);
  if (list.length === 0) return;

  try {
    const existing = await loadWebhookMeta();
    const nowIso = new Date().toISOString();
    const normalizedNew = list.map((ev) => ({
      type: String(ev.type || 'unknown'),
      senderId: ev.senderId ? String(ev.senderId) : null,
      username: ev.username ? String(ev.username) : null,
      preview: ev.preview ? String(ev.preview).slice(0, 140) : '',
      mediaId: ev.mediaId ? String(ev.mediaId) : null,
      commentId: ev.commentId ? String(ev.commentId) : null,
      receivedAt: nowIso
    }));

    const merged = [...normalizedNew, ...(existing.recentEvents || [])].slice(0, 50);
    const nextMeta = {
      lastReceivedAt: nowIso,
      lastEventType: normalizedNew[0].type,
      recentCount: Number(existing.recentCount || 0) + normalizedNew.length,
      recentEvents: merged
    };

    await supabase
      .from('settings')
      .upsert({ key: IG_WEBHOOK_META_KEY, value: nextMeta }, { onConflict: 'key' });
    if (normalizedNew.some((ev) => ev.type === 'message' || ev.type === 'message_echo' || ev.type === 'postback')) {
      invalidateIgDataCache('conversations');
    }
    if (normalizedNew.some((ev) => ev.type === 'comment')) {
      invalidateIgDataCache('comments');
    }
  } catch {
    // webhook must still return 200 even if logging fails
  }
}

function maskSecret(str) {
  const s = String(str || '');
  if (!s) return '';
  if (s.length <= 10) return '••••••••';
  return `${s.slice(0, 4)}${'•'.repeat(10)}${s.slice(-4)}`;
}

export function sanitizeIgConfigForClient(cfg, webhookMeta = null) {
  const hasToken = Boolean(cfg?.accessToken);
  const webhook = {
    verifyToken: cfg?.verifyToken || '',
    lastReceivedAt: webhookMeta?.lastReceivedAt || null,
    lastEventType: webhookMeta?.lastEventType || null,
    recentCount: Number(webhookMeta?.recentCount || 0),
    recentEvents: Array.isArray(webhookMeta?.recentEvents) ? webhookMeta.recentEvents.slice(0, 10) : []
  };

  if (!hasToken) {
    return {
      connected: false,
      apiMode: cfg?.apiMode || 'auto',
      maskedToken: '',
      hasAppSecret: Boolean(cfg?.appSecret),
      account: null,
      webhook
    };
  }

  return {
    connected: true,
    apiMode: cfg.apiMode || 'instagram_login',
    maskedToken: maskSecret(cfg.accessToken),
    hasAppSecret: Boolean(cfg.appSecret),
    account: {
      id: cfg.igAccountId || '',
      appScopedId: cfg.igAppScopedId || '',
      username: cfg.username || '',
      name: cfg.name || '',
      profilePictureUrl: cfg.profilePictureUrl || '',
      pageId: cfg.pageId || '',
      pageName: cfg.pageName || '',
      tokenExpiresAt: cfg.tokenExpiresAt || null
    },
    webhook
  };
}

function sanitizeAccessToken(raw) {
  return String(raw || '').replace(/[\s"']+/g, '').replace(/^Bearer/i, '');
}

function mapMetaError(errorObj, status) {
  const code = Number(errorObj?.code || 0);
  const subcode = Number(errorObj?.error_subcode || 0);
  const msg = String(errorObj?.message || '').trim();
  const lower = msg.toLowerCase();

  if (code === 190) {
    if (lower.includes('user access token')) {
      return 'Потрібен User Access Token або прив’язаний Instagram на обраній Facebook-сторінці (Meta 190).';
    }
    if (lower.includes('malformed')) {
      return 'Токен скопійовано неповністю або із зайвими символами. Скопіюйте його кнопкою копіювання в Graph API Explorer (Meta 190).';
    }
    return 'Токен доступу Meta недійсний або прострочений. Оновіть або перепідключіть токен у вкладці «Підключення».' + (msg ? ` (Meta 190: ${msg})` : '');
  }
  if (code === 10 && (subcode === 2534022 || lower.includes('allowed window') || lower.includes('24 hour'))) {
    return `Meta відхилила повідомлення (обмеження вікна / доступу). (Meta ${code}${subcode ? `/${subcode}` : ''}${msg ? `: ${msg}` : ''})`;
  }
  if (lower.includes('outside of allowed window') || lower.includes('24-hour') || lower.includes('24 hour')) {
    return `Meta відхилила повідомлення (обмеження 24-год. вікна / доступу). (Meta ${code || '?'}${subcode ? `/${subcode}` : ''}${msg ? `: ${msg}` : ''})`;
  }
  if (code === 200 || code === 3 || code === 10) {
    return `Недостатньо прав доступу Meta API (${code}${subcode ? `/${subcode}` : ''}): ${msg || 'перевірте дозволи instagram_business_manage_messages / comments.'}`;
  }
  if (code === 4 || code === 17 || code === 613 || code === 32) {
    return 'Перевищено ліміт запитів Meta API. Зачекайте кілька хвилин і повторіть спробу.';
  }
  if (code === 100 && lower.includes('nonexisting field')) {
    return `Поле недоступне для цього типу токена або версії API: ${msg}`;
  }
  return msg || `Помилка Meta Graph API (HTTP ${status})`;
}

export function getHostForMode(apiMode) {
  return apiMode === 'facebook_graph' ? 'facebook' : 'instagram';
}

export async function metaFetch(host, path, { accessToken, method = 'GET', params = null, body = null } = {}) {
  const base = host === 'facebook' ? FB_GRAPH_BASE : IG_GRAPH_BASE;
  const cleanPath = String(path || '').startsWith('/') ? path : `/${path}`;
  const url = new URL(`${base}${cleanPath}`);

  if (params && typeof params === 'object') {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    });
  }

  const headers = {};
  if (accessToken) {
    headers['Authorization'] = `Bearer ${sanitizeAccessToken(accessToken)}`;
  }
  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body !== null && body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(12000)
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || data?.error) {
    const err = new Error(mapMetaError(data?.error, res.status));
    err.status = res.status;
    err.metaCode = data?.error?.code || null;
    err.metaSubcode = data?.error?.error_subcode || null;
    err.rawMessage = data?.error?.message || '';
    throw err;
  }

  return data || {};
}

function detectModeFromToken(token, requestedMode = 'auto') {
  const clean = sanitizeAccessToken(token);
  if (/^IG/i.test(clean)) return 'instagram_login';
  if (/^EAA/i.test(clean)) return 'facebook_graph';
  if (requestedMode === 'instagram_login' || requestedMode === 'facebook_graph') {
    return requestedMode;
  }
  return 'auto';
}

export async function discoverInstagramAccount({ accessToken, apiMode = 'auto', pageId = '', igAccountId = '' }) {
  const token = sanitizeAccessToken(accessToken);
  if (!token) {
    throw new Error('Вставте Access Token від Meta або Instagram.');
  }

  const detected = detectModeFromToken(token, apiMode);

  const tryInstagramLogin = async () => {
    const me = await metaFetch('instagram', '/me', {
      accessToken: token,
      params: { fields: 'user_id,id,username,name,account_type,profile_picture_url' }
    });
    const resolvedId = String(me.user_id || me.id || igAccountId || '').trim();
    if (!resolvedId) {
      throw new Error('Instagram API не повернув ID акаунта.');
    }
    return {
      apiMode: 'instagram_login',
      accessToken: token,
      igAccountId: resolvedId,
      igAppScopedId: String(me.id || ''),
      username: String(me.username || ''),
      name: String(me.name || me.username || ''),
      profilePictureUrl: String(me.profile_picture_url || ''),
      pageId: '',
      pageName: ''
    };
  };

  const tryFacebookGraph = async () => {
    // 1. Direct Instagram Account ID provided
    if (igAccountId) {
      const ig = await metaFetch('facebook', `/${encodeURIComponent(igAccountId)}`, {
        accessToken: token,
        params: { fields: 'id,username,name,profile_picture_url' }
      });
      let resolvedPageId = String(pageId || '').trim();
      let resolvedPageName = '';

      if (!resolvedPageId) {
        try {
          const mePage = await metaFetch('facebook', '/me', {
            accessToken: token,
            params: { fields: 'id,name,instagram_business_account{id}' }
          });
          if (mePage?.instagram_business_account?.id === ig.id) {
            resolvedPageId = String(mePage.id || '');
            resolvedPageName = String(mePage.name || '');
          }
        } catch {
          // ignore
        }
      }

      return {
        apiMode: 'facebook_graph',
        accessToken: token,
        igAccountId: String(ig.id || igAccountId),
        igAppScopedId: '',
        username: String(ig.username || ''),
        name: String(ig.name || ig.username || ''),
        profilePictureUrl: String(ig.profile_picture_url || ''),
        pageId: resolvedPageId,
        pageName: resolvedPageName
      };
    }

    // 2. Try /me as a Facebook Page token
    try {
      const me = await metaFetch('facebook', '/me', {
        accessToken: token,
        params: {
          fields: 'id,name,category,instagram_business_account{id,username,name,profile_picture_url},connected_instagram_account{id,username,name,profile_picture_url}'
        }
      });
      const ig = me?.instagram_business_account || me?.connected_instagram_account;
      if (ig?.id) {
        return {
          apiMode: 'facebook_graph',
          accessToken: token,
          igAccountId: String(ig.id),
          igAppScopedId: '',
          username: String(ig.username || ''),
          name: String(ig.name || ig.username || ''),
          profilePictureUrl: String(ig.profile_picture_url || ''),
          pageId: String(me.id || ''),
          pageName: String(me.name || '')
        };
      }
      if (me?.id && me?.category) {
        throw new Error(
          `Токен дійсний для Facebook-сторінки «${me.name || me.id}», але Meta не повернула прив’язаний Instagram-акаунт. Перевірте: 1) чи прив’язано Instagram (Бізнес або Автор) у налаштуваннях цієї Facebook-сторінки; 2) чи додано дозвіл instagram_basic при генерації токена.`
        );
      }
    } catch (meErr) {
      if (
        (meErr?.metaCode === 190 && !String(meErr?.rawMessage || '').toLowerCase().includes('nonexisting field')) ||
        String(meErr?.message || '').includes('Токен дійсний для Facebook-сторінки')
      ) {
        throw meErr;
      }
      // might be a User token without page fields directly on /me
    }

    // 3. Try /me/accounts (Facebook User token)
    let allPages = [];
    try {
      const accountsRes = await metaFetch('facebook', '/me/accounts', {
        accessToken: token,
        params: {
          fields: 'id,name,access_token,instagram_business_account{id,username,name,profile_picture_url},connected_instagram_account{id,username,name,profile_picture_url}',
          limit: '50'
        }
      });
      allPages = Array.isArray(accountsRes?.data) ? accountsRes.data : [];
    } catch (accErr) {
      if (accErr?.metaCode === 190 && !String(accErr?.rawMessage || '').toLowerCase().includes('nonexisting field')) {
        throw accErr;
      }
      // Unified Login SUAT tokens may lack pages_show_list; proceed to Steps 4–6
    }

    const pagesWithIg = allPages.filter(
      (p) => p?.instagram_business_account?.id || p?.connected_instagram_account?.id
    );

    if (pagesWithIg.length === 0) {
      // 4. Unified Login SUAT: assigned Instagram accounts directly on System User
      let igAccounts = [];
      for (const edge of ['/me/assigned_instagram_accounts', '/me/instagram_accounts']) {
        try {
          const igRes = await metaFetch('facebook', edge, {
            accessToken: token,
            params: { fields: 'id,username,name,profile_picture_url', limit: '50' }
          });
          const found = (Array.isArray(igRes?.data) ? igRes.data : []).filter((a) => a?.id);
          if (found.length > 0) {
            igAccounts = found;
            break;
          }
        } catch {
          // try next edge
        }
      }

      if (igAccounts.length > 0) {
        const chosenIg = igAccountId
          ? igAccounts.find((a) => String(a.id) === String(igAccountId))
          : igAccounts.length === 1
            ? igAccounts[0]
            : null;

        if (chosenIg) {
          return {
            apiMode: 'facebook_graph',
            accessToken: token,
            igAccountId: String(chosenIg.id),
            igAppScopedId: '',
            username: String(chosenIg.username || ''),
            name: String(chosenIg.name || chosenIg.username || ''),
            profilePictureUrl: String(chosenIg.profile_picture_url || ''),
            pageId: '',
            pageName: ''
          };
        }

        return {
          needsPageSelection: true,
          pages: igAccounts.map((ig) => ({
            pageId: '',
            pageName: 'Instagram Unified Login',
            igAccountId: String(ig.id),
            username: String(ig.username || ''),
            name: String(ig.name || ''),
            profilePictureUrl: String(ig.profile_picture_url || '')
          }))
        };
      }

      // 5. Fallback: inspect debug_token granular_scopes target_ids
      try {
        const dbg = await metaFetch('facebook', '/debug_token', {
          accessToken: token,
          params: { input_token: token }
        });
        const granular = Array.isArray(dbg?.data?.granular_scopes) ? dbg.data.granular_scopes : [];
        const priorityScopes = [
          'instagram_basic',
          'instagram_manage_messages',
          'instagram_manage_comments',
          'instagram_content_publish'
        ];
        const orderedScopes = [
          ...priorityScopes.map((s) => granular.find((g) => g?.scope === s)).filter(Boolean),
          ...granular.filter((g) => g && !priorityScopes.includes(g.scope))
        ];
        const targetIds = [];
        for (const g of orderedScopes) {
          if (Array.isArray(g?.target_ids)) {
            for (const tid of g.target_ids) {
              const cleanTid = String(tid || '').trim();
              if (cleanTid && !targetIds.includes(cleanTid)) targetIds.push(cleanTid);
            }
          }
        }

        for (const tid of targetIds.slice(0, 10)) {
          try {
            const directIg = await metaFetch('facebook', `/${encodeURIComponent(tid)}`, {
              accessToken: token,
              params: { fields: 'id,username,name,profile_picture_url' }
            });
            if (directIg?.id && directIg?.username) {
              return {
                apiMode: 'facebook_graph',
                accessToken: token,
                igAccountId: String(directIg.id),
                igAppScopedId: '',
                username: String(directIg.username || ''),
                name: String(directIg.name || directIg.username || ''),
                profilePictureUrl: String(directIg.profile_picture_url || ''),
                pageId: '',
                pageName: ''
              };
            }
          } catch {
            // might be a Facebook Page ID instead of IG ID
          }

          try {
            const pageObj = await metaFetch('facebook', `/${encodeURIComponent(tid)}`, {
              accessToken: token,
              params: {
                fields: 'id,name,instagram_business_account{id,username,name,profile_picture_url},connected_instagram_account{id,username,name,profile_picture_url}'
              }
            });
            const linkedIg = pageObj?.instagram_business_account || pageObj?.connected_instagram_account;
            if (linkedIg?.id) {
              return {
                apiMode: 'facebook_graph',
                accessToken: token,
                igAccountId: String(linkedIg.id),
                igAppScopedId: '',
                username: String(linkedIg.username || ''),
                name: String(linkedIg.name || linkedIg.username || ''),
                profilePictureUrl: String(linkedIg.profile_picture_url || ''),
                pageId: String(pageObj.id || ''),
                pageName: String(pageObj.name || '')
              };
            }
          } catch {
            // continue to next candidate ID
          }
        }
      } catch {
        // continue to graph.instagram.com fallback
      }

      // 6. Fallback: try graph.instagram.com/me directly (in case token works there)
      try {
        return await tryInstagramLogin();
      } catch {
        // continue to final error
      }

      // 7. Helpful error
      if (allPages.length > 0) {
        const names = allPages.map((p) => `«${p.name || p.id}»`).join(', ');
        throw new Error(
          `Токен дійсний. Знайдено Facebook-сторінки: ${names}, але на жодній із них Meta не повернула прив’язаний Instagram-акаунт. Перевірте, що Instagram (Бізнес або Автор) прив’язано до сторінки та надано дозвіл instagram_basic (або вкажіть IG Account ID у розділі «Додатково»).`
        );
      }
      throw new Error(
        'Не знайдено прив’язаного Instagram Business/Creator акаунта на жодній Facebook-сторінці або в Unified Login. Переконайтеся, що акаунт переведено у професійний режим, або вкажіть IG Account ID вручну в розділі «Додатково».'
      );
    }

    let chosen = null;
    if (pageId) {
      chosen = pagesWithIg.find((p) => String(p.id) === String(pageId));
    } else if (pagesWithIg.length === 1) {
      chosen = pagesWithIg[0];
    }

    if (!chosen) {
      return {
        needsPageSelection: true,
        pages: pagesWithIg.map((p) => {
          const pageIg = p.instagram_business_account || p.connected_instagram_account;
          return {
            pageId: String(p.id),
            pageName: String(p.name || ''),
            igAccountId: String(pageIg.id),
            username: String(pageIg.username || ''),
            name: String(pageIg.name || ''),
            profilePictureUrl: String(pageIg.profile_picture_url || '')
          };
        })
      };
    }

    const ig = chosen.instagram_business_account || chosen.connected_instagram_account;
    return {
      apiMode: 'facebook_graph',
      accessToken: String(chosen.access_token || token),
      igAccountId: String(ig.id),
      igAppScopedId: '',
      username: String(ig.username || ''),
      name: String(ig.name || ig.username || ''),
      profilePictureUrl: String(ig.profile_picture_url || ''),
      pageId: String(chosen.id),
      pageName: String(chosen.name || '')
    };
  };

  if (detected === 'instagram_login') {
    try {
      return await tryInstagramLogin();
    } catch (igErr) {
      if (igErr?.metaCode === 190 && !/^IG/i.test(token)) {
        return tryFacebookGraph();
      }
      throw igErr;
    }
  }
  if (detected === 'facebook_graph') {
    try {
      return await tryFacebookGraph();
    } catch (fbErr) {
      if (fbErr?.metaCode === 190 && !/^EAA/i.test(token)) {
        return tryInstagramLogin();
      }
      throw fbErr;
    }
  }

  // Fallback auto-probe
  try {
    return await tryInstagramLogin();
  } catch (igErr) {
    try {
      return await tryFacebookGraph();
    } catch {
      throw igErr;
    }
  }
}

export async function refreshInstagramLoginToken(accessToken) {
  const url = new URL('https://graph.instagram.com/refresh_access_token');
  url.searchParams.set('grant_type', 'ig_refresh_token');
  url.searchParams.set('access_token', String(accessToken || '').trim());

  const res = await fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000)
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || data?.error || !data?.access_token) {
    throw new Error(mapMetaError(data?.error, res.status));
  }

  const expiresIn = Number(data.expires_in || 60 * 24 * 3600);
  const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

  return {
    accessToken: String(data.access_token),
    expiresIn,
    tokenExpiresAt
  };
}

export async function testInstagramCapabilities(cfg) {
  const host = getHostForMode(cfg.apiMode);
  const profilePath = cfg.apiMode === 'facebook_graph' && cfg.igAccountId ? `/${cfg.igAccountId}` : '/me';
  const primaryConvNode = cfg.apiMode === 'facebook_graph' ? (cfg.igAccountId || cfg.pageId || 'me') : 'me';
  const mediaNode = cfg.apiMode === 'facebook_graph' ? (cfg.igAccountId || 'me') : 'me';

  const result = {
    profile: { ok: false, error: null },
    messages: { ok: false, error: null },
    comments: { ok: false, error: null }
  };

  try {
    await metaFetch(host, profilePath, {
      accessToken: cfg.accessToken,
      params: { fields: cfg.apiMode === 'facebook_graph' ? 'id,username' : 'user_id,id,username' }
    });
    result.profile.ok = true;
  } catch (err) {
    result.profile.error = err.message;
  }

  try {
    await metaFetch(host, `/${primaryConvNode}/conversations`, {
      accessToken: cfg.accessToken,
      params: { platform: 'instagram', limit: '1', fields: 'id' }
    });
    result.messages.ok = true;
  } catch (err) {
    if (
      cfg.apiMode === 'facebook_graph' &&
      err?.metaCode === 100 &&
      cfg.igAccountId &&
      cfg.pageId &&
      String(cfg.igAccountId) !== String(cfg.pageId)
    ) {
      try {
        await metaFetch(host, `/${cfg.pageId}/conversations`, {
          accessToken: cfg.accessToken,
          params: { platform: 'instagram', limit: '1', fields: 'id' }
        });
        result.messages.ok = true;
      } catch (fbErr) {
        result.messages.error = fbErr.message;
      }
    } else {
      result.messages.error = err.message;
    }
  }

  try {
    await metaFetch(host, `/${mediaNode}/media`, {
      accessToken: cfg.accessToken,
      params: { limit: '1', fields: 'id,comments_count' }
    });
    result.comments.ok = true;
  } catch (err) {
    result.comments.error = err.message;
  }

  return result;
}

function getSelfIds(cfg) {
  const ids = new Set();
  if (cfg?.igAccountId) ids.add(String(cfg.igAccountId));
  if (cfg?.igAppScopedId) ids.add(String(cfg.igAppScopedId));
  if (cfg?.pageId) ids.add(String(cfg.pageId));
  return ids;
}

function isFromOurAccount(sender, cfg) {
  if (!sender) return false;
  const selfIds = getSelfIds(cfg);
  if (sender.id && selfIds.has(String(sender.id))) return true;
  if (
    cfg?.username &&
    sender.username &&
    String(sender.username).toLowerCase() === String(cfg.username).toLowerCase()
  ) {
    return true;
  }
  return false;
}

function parseAttachments(rawAttachments) {
  const list = Array.isArray(rawAttachments?.data)
    ? rawAttachments.data
    : Array.isArray(rawAttachments)
      ? rawAttachments
      : [];

  return list
    .map((att) => {
      const imageUrl = att?.image_data?.url || att?.image_data?.preview_url || null;
      const videoUrl = att?.video_data?.url || att?.video_data?.preview_url || null;
      const payloadUrl = att?.payload?.url || att?.file_url || null;
      let type = att?.type || 'file';
      if (imageUrl) type = 'image';
      else if (videoUrl) type = 'video';
      return {
        type,
        url: imageUrl || videoUrl || payloadUrl || null,
        mimeType: att?.mime_type || null,
        name: att?.name || null
      };
    })
    .filter((a) => a.url || a.name);
}

function parseStoryContext(story) {
  if (!story || typeof story !== 'object') return null;
  if (story.reply_to) {
    return {
      kind: 'reply',
      id: story.reply_to.id || null,
      link: story.reply_to.link || null
    };
  }
  if (story.mention) {
    return {
      kind: 'mention',
      id: story.mention.id || null,
      link: story.mention.link || null
    };
  }
  return null;
}

function parseShares(rawShares) {
  const list = Array.isArray(rawShares?.data)
    ? rawShares.data
    : Array.isArray(rawShares)
      ? rawShares
      : [];

  return list
    .map((sh) => ({
      link: sh?.link ? String(sh.link) : null,
      name: sh?.name ? String(sh.name) : null
    }))
    .filter((sh) => sh.link || sh.name);
}

function normalizeMessage(msg, cfg) {
  const from = msg?.from || {};
  const isFromMe = isFromOurAccount(from, cfg);
  return {
    id: String(msg?.id || ''),
    text: String(msg?.message || ''),
    createdTime: msg?.created_time || null,
    isFromMe,
    senderId: from?.id ? String(from.id) : '',
    senderUsername: from?.username ? String(from.username) : '',
    senderName: from?.name ? String(from.name) : '',
    attachments: parseAttachments(msg?.attachments),
    story: parseStoryContext(msg?.story),
    shares: parseShares(msg?.shares)
  };
}

function compute24hWindow(messages, { updatedTime = null, isPartial = false } = {}) {
  let lastCustomerTimeMs = 0;
  for (const m of messages) {
    if (!m.isFromMe && m.createdTime) {
      const ts = new Date(m.createdTime).getTime();
      if (Number.isFinite(ts) && ts > lastCustomerTimeMs) {
        lastCustomerTimeMs = ts;
      }
    }
  }
  if (!lastCustomerTimeMs) {
    if (isPartial && updatedTime) {
      const updTs = new Date(updatedTime).getTime();
      const updAgeMs = Date.now() - updTs;
      if (Number.isFinite(updTs) && updAgeMs < 24 * 60 * 60 * 1000) {
        return { within24h: true, hoursLeft24h: null, lastCustomerMessageAt: null, windowKnown: false };
      }
    }
    return { within24h: false, hoursLeft24h: 0, lastCustomerMessageAt: null, windowKnown: true };
  }
  const elapsedMs = Date.now() - lastCustomerTimeMs;
  const windowMs = 24 * 60 * 60 * 1000;
  const leftMs = Math.max(0, windowMs - elapsedMs);
  return {
    within24h: leftMs > 0,
    hoursLeft24h: leftMs > 0 ? Math.max(0.1, Number((leftMs / (60 * 60 * 1000)).toFixed(1))) : 0,
    lastCustomerMessageAt: new Date(lastCustomerTimeMs).toISOString(),
    windowKnown: true
  };
}

export async function fetchConversations(cfg, { limit = 20, after = '', fresh = false } = {}) {
  const cacheKey = `${cfg.apiMode}:${cfg.igAccountId || cfg.pageId || 'me'}:${limit}:${after}`;
  if (!fresh) {
    const cached = getCachedEntry(igCache.conversations, cacheKey);
    if (cached) return cached;
  }

  const host = getHostForMode(cfg.apiMode);
  const primaryConvNode = cfg.apiMode === 'facebook_graph' ? (cfg.igAccountId || cfg.pageId || 'me') : 'me';
  const convParams = {
    platform: 'instagram',
    limit: String(limit),
    after: after || undefined,
    fields: 'id,updated_time,participants,messages.limit(3){id,message,from,created_time}'
  };

  let res;
  try {
    res = await metaFetch(host, `/${primaryConvNode}/conversations`, {
      accessToken: cfg.accessToken,
      params: convParams
    });
  } catch (err) {
    if (
      cfg.apiMode === 'facebook_graph' &&
      err?.metaCode === 100 &&
      cfg.igAccountId &&
      cfg.pageId &&
      String(cfg.igAccountId) !== String(cfg.pageId)
    ) {
      res = await metaFetch(host, `/${cfg.pageId}/conversations`, {
        accessToken: cfg.accessToken,
        params: convParams
      });
    } else {
      throw err;
    }
  }

  const rawList = Array.isArray(res?.data) ? res.data : [];
  const conversations = rawList.map((conv) => {
    const participants = Array.isArray(conv?.participants?.data)
      ? conv.participants.data
      : [];

    const rawMsgs = Array.isArray(conv?.messages?.data) ? conv.messages.data : [];
    const messages = rawMsgs
      .map((m) => normalizeMessage(m, cfg))
      .sort((a, b) => new Date(a.createdTime || 0).getTime() - new Date(b.createdTime || 0).getTime());

    let customerParticipant = participants.find((p) => !isFromOurAccount(p, cfg)) || null;
    if (!customerParticipant?.id || isFromOurAccount(customerParticipant, cfg)) {
      const custMsg = messages.find((m) => !m.isFromMe && m.senderId);
      if (custMsg) {
        customerParticipant = {
          id: custMsg.senderId,
          username: custMsg.senderUsername || customerParticipant?.username || '',
          name: custMsg.senderName || custMsg.senderUsername || customerParticipant?.name || ''
        };
      } else {
        customerParticipant = customerParticipant || participants[0] || {};
      }
    }

    const lastMessage = messages[messages.length - 1] || null;
    const isPartial = rawMsgs.length >= 3;
    const windowInfo = compute24hWindow(messages, {
      updatedTime: conv.updated_time || lastMessage?.createdTime || null,
      isPartial
    });

    return {
      id: String(conv.id),
      updatedTime: conv.updated_time || lastMessage?.createdTime || null,
      customer: {
        id: String(customerParticipant.id || ''),
        username: String(customerParticipant.username || ''),
        name: String(customerParticipant.name || customerParticipant.username || 'Клієнт Instagram')
      },
      messages,
      fullLoaded: !isPartial,
      lastMessage,
      lastMessageIsFromMe: Boolean(lastMessage?.isFromMe),
      ...windowInfo
    };
  });

  conversations.sort(
    (a, b) => new Date(b.updatedTime || 0).getTime() - new Date(a.updatedTime || 0).getTime()
  );

  const result = {
    conversations,
    paging: {
      nextAfter: res?.paging?.cursors?.after || null,
      hasNext: Boolean(res?.paging?.next)
    }
  };
  setCachedEntry(igCache.conversations, cacheKey, result, CONVERSATIONS_CACHE_TTL_MS);
  return result;
}

export async function fetchConversationMessages(cfg, conversationId, { limit = 50 } = {}) {
  const host = getHostForMode(cfg.apiMode);
  let res;
  try {
    res = await metaFetch(host, `/${encodeURIComponent(conversationId)}/messages`, {
      accessToken: cfg.accessToken,
      params: {
        fields: 'id,message,from,to,created_time,attachments,story,shares',
        limit: String(limit)
      }
    });
  } catch (err) {
    if (err?.metaCode === 100) {
      res = await metaFetch(host, `/${encodeURIComponent(conversationId)}/messages`, {
        accessToken: cfg.accessToken,
        params: {
          fields: 'id,message,from,to,created_time,attachments,story',
          limit: String(limit)
        }
      });
    } else {
      throw err;
    }
  }

  const rawMsgs = Array.isArray(res?.data) ? res.data : [];
  const messages = rawMsgs
    .map((m) => normalizeMessage(m, cfg))
    .sort((a, b) => new Date(a.createdTime || 0).getTime() - new Date(b.createdTime || 0).getTime());

  return {
    messages,
    fullLoaded: true,
    ...compute24hWindow(messages, { isPartial: false })
  };
}

export async function sendDirectMessage(cfg, { recipientId, commentId, text }) {
  const messageText = String(text || '').trim();
  if (!messageText) {
    throw new Error('Введіть текст повідомлення.');
  }
  if (!recipientId && !commentId) {
    throw new Error('Не вказано отримувача повідомлення.');
  }

  const host = getHostForMode(cfg.apiMode);
  const recipient = commentId
    ? { comment_id: String(commentId) }
    : { id: String(recipientId) };

  let res;
  if (cfg.apiMode === 'facebook_graph') {
    const primaryNode = cfg.igAccountId || cfg.pageId || 'me';
    const primaryBody = {
      recipient,
      ...(!cfg.igAccountId && cfg.pageId && !commentId ? { messaging_type: 'RESPONSE' } : {}),
      message: { text: messageText }
    };

    try {
      res = await metaFetch(host, `/${primaryNode}/messages`, {
        accessToken: cfg.accessToken,
        method: 'POST',
        body: primaryBody
      });
    } catch (primaryErr) {
      const canFallbackToPage =
        (primaryErr?.metaCode === 100 || primaryErr?.metaCode === 10) &&
        cfg.igAccountId &&
        cfg.pageId &&
        String(cfg.igAccountId) !== String(cfg.pageId);

      if (!canFallbackToPage) {
        throw primaryErr;
      }

      try {
        res = await metaFetch(host, `/${cfg.pageId}/messages`, {
          accessToken: cfg.accessToken,
          method: 'POST',
          body: {
            recipient,
            ...(commentId ? {} : { messaging_type: 'RESPONSE' }),
            message: { text: messageText }
          }
        });
      } catch (fallbackErr) {
        if (primaryErr?.metaCode === 10 && fallbackErr?.metaCode === 200) {
          throw primaryErr;
        }
        throw fallbackErr;
      }
    }
  } else {
    res = await metaFetch(host, '/me/messages', {
      accessToken: cfg.accessToken,
      method: 'POST',
      body: {
        recipient,
        message: { text: messageText }
      }
    });
  }

  invalidateIgDataCache('conversations');
  return {
    messageId: String(res.message_id || res.id || `local_${Date.now()}`),
    recipientId: String(res.recipient_id || recipientId || ''),
    createdTime: new Date().toISOString()
  };
}

function normalizeMediaComments(items, m, cfg) {
  return (Array.isArray(items) ? items : []).map((c) => {
    const repliesRaw = Array.isArray(c?.replies?.data) ? c.replies.data : [];
    const replies = repliesRaw
      .map((r) => {
        const rUser = String(r?.username || r?.from?.username || '');
        const isFromUs =
          isFromOurAccount(r?.from, cfg) ||
          (cfg?.username && rUser.toLowerCase() === String(cfg.username).toLowerCase());
        return {
          id: String(r.id),
          text: String(r.text || ''),
          username: rUser,
          timestamp: r.timestamp || null,
          likeCount: Number(r.like_count || 0),
          isFromMe: Boolean(isFromUs)
        };
      })
      .sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());

    const authorUsername = String(c?.username || c?.from?.username || '');
    return {
      id: String(c.id),
      text: String(c.text || ''),
      username: authorUsername,
      userId: c?.from?.id ? String(c.from.id) : '',
      timestamp: c.timestamp || null,
      likeCount: Number(c.like_count || 0),
      hidden: Boolean(c.hidden),
      replies,
      isRepliedByUs: replies.some((r) => r.isFromMe),
      mediaId: m.id,
      mediaCaption: m.caption,
      mediaThumbnail: m.thumbnailUrl,
      mediaPermalink: m.permalink,
      mediaType: m.mediaType
    };
  });
}

export async function fetchMediaAndComments(cfg, { mediaLimit = 20, mediaId = '', fresh = false } = {}) {
  const cacheKey = `${cfg.apiMode}:${cfg.igAccountId || cfg.pageId || 'me'}:${mediaLimit}:${mediaId}`;
  if (!fresh) {
    const cached = getCachedEntry(igCache.comments, cacheKey);
    if (cached) return cached;
  }

  const host = getHostForMode(cfg.apiMode);
  const mediaNode = cfg.apiMode === 'facebook_graph' ? (cfg.igAccountId || 'me') : 'me';

  const mapMedia = (m) => ({
    id: String(m.id),
    caption: String(m.caption || ''),
    mediaType: String(m.media_type || 'IMAGE'),
    mediaUrl: m.media_url || null,
    thumbnailUrl: m.thumbnail_url || m.media_url || null,
    permalink: m.permalink || null,
    timestamp: m.timestamp || null,
    commentsCount: Number(m.comments_count || 0),
    likeCount: Number(m.like_count || 0)
  });

  if (!mediaId) {
    try {
      const nestedRes = await metaFetch(host, `/${mediaNode}/media`, {
        accessToken: cfg.accessToken,
        params: {
          fields:
            'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,comments_count,like_count,comments.limit(30){id,text,username,timestamp,like_count,hidden,from,replies{id,text,username,timestamp,from,like_count}}',
          limit: String(mediaLimit)
        }
      });

      const rawMedia = Array.isArray(nestedRes?.data) ? nestedRes.data : [];
      const media = rawMedia.map(mapMedia);
      const comments = [];
      for (let i = 0; i < rawMedia.length; i++) {
        const items = Array.isArray(rawMedia[i]?.comments?.data) ? rawMedia[i].comments.data : [];
        if (items.length > 0) {
          comments.push(...normalizeMediaComments(items, media[i], cfg));
        }
      }
      comments.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());

      const result = { media, comments };
      setCachedEntry(igCache.comments, cacheKey, result, COMMENTS_CACHE_TTL_MS);
      return result;
    } catch (nestedErr) {
      if (nestedErr?.metaCode !== 100) {
        throw nestedErr;
      }
      // Fall back to separate per-media /comments calls if nested comments field is rejected
    }
  }

  const mediaRes = await metaFetch(host, `/${mediaNode}/media`, {
    accessToken: cfg.accessToken,
    params: {
      fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,comments_count,like_count',
      limit: String(mediaLimit)
    }
  });

  const media = (Array.isArray(mediaRes?.data) ? mediaRes.data : []).map(mapMedia);

  const targetMedia = mediaId
    ? media.filter((m) => m.id === String(mediaId))
    : media.filter((m) => m.commentsCount > 0);

  const comments = [];
  const batchSize = 8;

  for (let i = 0; i < targetMedia.length; i += batchSize) {
    const batch = targetMedia.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(
      batch.map(async (m) => {
        const cRes = await metaFetch(host, `/${encodeURIComponent(m.id)}/comments`, {
          accessToken: cfg.accessToken,
          params: {
            fields: 'id,text,username,timestamp,like_count,hidden,from,replies{id,text,username,timestamp,from,like_count}',
            limit: '50'
          }
        });
        return normalizeMediaComments(cRes?.data, m, cfg);
      })
    );

    batchResults.forEach((r) => {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        comments.push(...r.value);
      }
    });
  }

  comments.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());

  const result = { media, comments };
  setCachedEntry(igCache.comments, cacheKey, result, COMMENTS_CACHE_TTL_MS);
  return result;
}

export async function replyToComment(cfg, { commentId, message }) {
  const cleanId = String(commentId || '').trim();
  const cleanMsg = String(message || '').trim();
  if (!cleanId) throw new Error('Не вказано ID коментаря.');
  if (!cleanMsg) throw new Error('Введіть текст відповіді.');

  const host = getHostForMode(cfg.apiMode);
  const res = await metaFetch(host, `/${encodeURIComponent(cleanId)}/replies`, {
    accessToken: cfg.accessToken,
    method: 'POST',
    body: { message: cleanMsg }
  });

  invalidateIgDataCache('comments');
  return {
    id: String(res.id || `reply_${Date.now()}`),
    text: cleanMsg,
    username: cfg.username || 'ande_3d',
    timestamp: new Date().toISOString(),
    likeCount: 0,
    isFromMe: true
  };
}

export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret) return true;
  const sig = String(signatureHeader || '').trim();
  if (!sig || !sig.startsWith('sha256=')) return false;

  const expectedHex = crypto
    .createHmac('sha256', String(appSecret))
    .update(rawBody, 'utf8')
    .digest('hex');

  const receivedHex = sig.slice(7).trim();
  try {
    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(receivedHex, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
