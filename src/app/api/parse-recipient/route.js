import { NextResponse } from 'next/server';
import { parseSmartShippingText } from '@/lib/orderHelpers';
import { loadNpConfig } from '@/lib/novaposhtaServer';

export const dynamic = 'force-dynamic';

const GEMINI_MODEL_CHAIN = [
  { model: 'gemini-2.5-flash', extraGenConfig: { thinkingConfig: { thinkingBudget: 0 } } },
  { model: 'gemini-3.5-flash-lite', extraGenConfig: {} },
  { model: 'gemini-flash-lite-latest', extraGenConfig: {} }
];

const NP_API_URL = 'https://api.novaposhta.ua/v2.0/json/';

const RECIPIENT_SYSTEM_PROMPT = `You extract Ukrainian delivery recipient details from messy customer messages (Instagram, Telegram, Viber, OLX, including glued text without spaces/newlines, emojis, typos, or free-form prose) into strict JSON.

Rules:
1. firstName: ONLY the recipient's first name (Ім'я), capitalized. NEVER put surname or patronymic here.
2. lastName: ONLY the recipient's surname (Прізвище), capitalized. Handle both "Прізвище Ім'я" (e.g. "Іваницька Людмила" -> firstName: "Людмила", lastName: "Іваницька") and "Ім'я Прізвище". If 3 words with patronymic (По-батькові), drop the patronymic.
3. phone: Ukrainian phone number normalized strictly to "+380XXXXXXXXX", or "" if absent.
4. city: ONLY the Ukrainian nominative city/town/village name WITHOUT prefixes ("м.", "місто", "с.", "смт", "г."). Convert Russian spellings to Ukrainian ("Киев"->"Київ", "Харьков"->"Харків", "Одесса"->"Одеса", "Днепр"->"Дніпро", "Львов"->"Львів"). NEVER return service/header words like "Відправка", "Доставка", "Нова Пошта", "Реквізити", "Дані", "Отримувач".
5. regionHint: Oblast name ONLY if explicitly mentioned in the message (e.g. "Київська", "Львівська"), otherwise "". Never copy the city name into regionHint.
6. warehouseNumber: ONLY digits (and optional "/digits") of the Nova Poshta branch/postomat number (e.g. "250", "33307", "25/1") or 5-digit Ukrposhta postal code, else "".
7. isPostomat: true ONLY if the message explicitly mentions "поштомат" or "почтомат", else false.
8. rawWarehouseHint: Human-readable warehouse or address hint (e.g. "Відділення №250", "Поштомат №33307", or Ukrposhta index/street), else "".
9. shippingMethod: "nova_poshta" if Nova Poshta / НП / поштомат / відділення is mentioned, "ukrposhta" if Укрпошта / УП is mentioned, "pickup" if самовивіз is mentioned, else "".
10. notes: Optional customer delivery note ONLY if explicitly written (e.g. "Не телефонувати", "На подарунок", "До п'ятниці"), else "". Never copy headers like "Відправка", payment details, or extracted recipient fields here.`;

const RECIPIENT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    firstName: { type: 'STRING' },
    lastName: { type: 'STRING' },
    phone: { type: 'STRING' },
    city: { type: 'STRING' },
    regionHint: { type: 'STRING' },
    warehouseNumber: { type: 'STRING' },
    isPostomat: { type: 'BOOLEAN' },
    rawWarehouseHint: { type: 'STRING' },
    shippingMethod: { type: 'STRING' },
    notes: { type: 'STRING' }
  },
  required: [
    'firstName',
    'lastName',
    'phone',
    'city',
    'regionHint',
    'warehouseNumber',
    'isPostomat',
    'rawWarehouseHint',
    'shippingMethod',
    'notes'
  ]
};

const CITY_NOISE_SET = new Set([
  'відправка', 'відправлення', 'доставка', 'нова пошта', 'новая почта',
  'новою поштою', 'нп', 'укрпошта', 'укрпочта', 'реквізити', 'дані',
  'дані для відправки', 'отримувач', 'одержувач', 'получатель', 'адреса',
  'замовлення', 'заказ', 'посилка', 'самовивіз', 'відділення', 'поштомат'
]);

function normalizeUaPhone(rawPhone) {
  const s = String(rawPhone || '').trim();
  if (!s) return '';
  const digits = s.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) return `+38${digits}`;
  if (digits.length === 11 && digits.startsWith('80')) return `+3${digits}`;
  if (digits.length === 12 && digits.startsWith('380')) return `+${digits}`;
  if (digits.length === 9 && /^[3-9]/.test(digits)) return `+380${digits}`;
  return digits.length >= 9 ? s : '';
}

function cleanCityString(rawCity) {
  const cleaned = String(rawCity || '')
    .trim()
    .replace(/^(?:м\.|м\s+|місто|г\.|г\s+|город|смт\.?|с\.|с\s+|село|населений\s+пункт|н\.п\.?)\s*[:.\-]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || CITY_NOISE_SET.has(cleaned.toLowerCase())) return '';
  return cleaned;
}

function normalizeParsedPayload(raw = {}) {
  const shippingMethod = ['nova_poshta', 'ukrposhta', 'pickup'].includes(raw.shippingMethod)
    ? raw.shippingMethod
    : '';
  const city = cleanCityString(raw.city);
  let regionHint = String(raw.regionHint || '').trim();
  if (regionHint && city && regionHint.toLowerCase() === city.toLowerCase()) {
    regionHint = '';
  }

  const isPostomat = Boolean(raw.isPostomat);
  const warehouseNumber = String(raw.warehouseNumber || '')
    .trim()
    .replace(/^[^\d]+/, '')
    .match(/^\d{1,6}(?:\/\d{1,3})?$/)?.[0] || '';

  let rawWarehouseHint = String(raw.rawWarehouseHint || '').trim();
  if (!rawWarehouseHint && warehouseNumber) {
    rawWarehouseHint = shippingMethod === 'ukrposhta' && !isPostomat
      ? warehouseNumber
      : (isPostomat ? `Поштомат №${warehouseNumber}` : `Відділення №${warehouseNumber}`);
  }

  return {
    firstName: String(raw.firstName || '').trim(),
    lastName: String(raw.lastName || '').trim(),
    phone: normalizeUaPhone(raw.phone),
    city,
    regionHint,
    warehouseNumber,
    isPostomat,
    rawWarehouseHint,
    shippingMethod,
    notes: String(raw.notes || '').trim()
  };
}

async function extractWithGemini(text, apiKey) {
  let lastError = '';

  for (const { model, extraGenConfig } of GEMINI_MODEL_CHAIN) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text }] }],
          systemInstruction: { parts: [{ text: RECIPIENT_SYSTEM_PROMPT }] },
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
            responseSchema: RECIPIENT_RESPONSE_SCHEMA,
            ...extraGenConfig
          }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        lastError = `${model}: ${res.status} ${data?.error?.message || 'API error'}`;
        continue;
      }

      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        lastError = `${model}: empty candidate text`;
        continue;
      }

      const jsonMatch = rawText.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
      const parsedJson = JSON.parse(jsonMatch);
      return {
        ok: true,
        model,
        parsed: normalizeParsedPayload(parsedJson)
      };
    } catch (err) {
      lastError = `${model}: ${err?.message || 'request failed'}`;
    }
  }

  return { ok: false, error: lastError || 'All Gemini models failed' };
}

async function npAddressCall(apiKey, calledMethod, methodProperties = {}) {
  try {
    const res = await fetch(NP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        apiKey: apiKey || '',
        modelName: 'Address',
        calledMethod,
        methodProperties
      })
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data?.success && Array.isArray(data.data) ? data.data : [];
  } catch (_) {
    return [];
  }
}

function pickBestNpCity(cities, query, regionHint = '') {
  if (!Array.isArray(cities) || cities.length === 0) return null;
  const qLower = String(query || '').toLowerCase().trim();
  const regionRoot = String(regionHint || '').toLowerCase().slice(0, 5);
  const baseCityDesc = (c) => String(c?.Description || '').split('(')[0].trim().toLowerCase();
  const matchesRegion = (c) => regionRoot && String(c?.AreaDescription || '').toLowerCase().includes(regionRoot);

  return (
    (regionRoot && cities.find((c) => String(c?.Description || '').toLowerCase() === qLower && matchesRegion(c))) ||
    cities.find((c) => String(c?.Description || '').toLowerCase() === qLower) ||
    (regionRoot && cities.find((c) => baseCityDesc(c) === qLower && matchesRegion(c))) ||
    cities.find((c) => baseCityDesc(c) === qLower) ||
    (regionRoot && cities.find((c) => matchesRegion(c))) ||
    cities[0]
  );
}

function pickBestNpWarehouse(whList, warehouseNumber, isPostomat) {
  if (!Array.isArray(whList) || whList.length === 0) return null;
  const isWhPostomat = (w) =>
    w?.CategoryOfWarehouse === 'Postomat' ||
    /поштомат|почтомат/i.test(String(w?.Description || ''));

  if (warehouseNumber) {
    const numStr = String(warehouseNumber).trim();
    const sameNum = whList.filter((w) => String(w?.Number || '') === numStr);
    return (
      sameNum.find((w) => (isPostomat ? isWhPostomat(w) : !isWhPostomat(w))) ||
      sameNum[0] ||
      whList.find((w) => (isPostomat ? isWhPostomat(w) : !isWhPostomat(w))) ||
      whList[0]
    );
  }
  return whList[0];
}

async function resolveNovaPoshtaOnServer(parsed, cityCandidates = []) {
  const result = {
    city: parsed.city || '',
    cityRef: '',
    warehouse: parsed.rawWarehouseHint || '',
    warehouses: []
  };

  if (parsed.shippingMethod === 'pickup') {
    return {
      city: 'Самовивіз',
      cityRef: '',
      warehouse: '',
      warehouses: []
    };
  }

  if (parsed.shippingMethod === 'ukrposhta') {
    return result;
  }

  const candidates = (
    Array.isArray(cityCandidates) && cityCandidates.length > 0
      ? cityCandidates
      : (parsed.city ? [parsed.city] : [])
  )
    .map(cleanCityString)
    .filter(Boolean)
    .slice(0, 3);

  if (candidates.length === 0) return result;

  let npApiKey = process.env.NEXT_PUBLIC_NOVA_POSHTA_API_KEY || '';
  try {
    const npConfig = await loadNpConfig();
    if (npConfig?.apiKey) npApiKey = npConfig.apiKey;
  } catch (_) {}

  for (const cand of candidates) {
    const cities = await npAddressCall(npApiKey, 'getCities', {
      FindByString: cand,
      Limit: '20'
    });
    const bestCity = pickBestNpCity(cities, cand, parsed.regionHint);
    if (!bestCity) continue;

    result.city = bestCity.Description || cand;
    result.cityRef = bestCity.Ref || '';

    if (bestCity.Ref && (parsed.warehouseNumber || parsed.rawWarehouseHint)) {
      let whList = [];
      if (parsed.warehouseNumber) {
        whList = await npAddressCall(npApiKey, 'getWarehouses', {
          CityRef: bestCity.Ref,
          WarehouseId: String(parsed.warehouseNumber).trim(),
          Limit: '50'
        });
        if (whList.length === 0) {
          whList = await npAddressCall(npApiKey, 'getWarehouses', {
            CityRef: bestCity.Ref,
            FindByString: String(parsed.warehouseNumber).trim(),
            Limit: '100'
          });
        }
      } else {
        whList = await npAddressCall(npApiKey, 'getWarehouses', {
          CityRef: bestCity.Ref,
          FindByString: parsed.rawWarehouseHint,
          Limit: '100'
        });
      }

      const matchedWh = pickBestNpWarehouse(whList, parsed.warehouseNumber, parsed.isPostomat);
      if (matchedWh) {
        result.warehouse = matchedWh.Description || result.warehouse;
        result.warehouses = whList;
      }
    }

    break;
  }

  return result;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';

    if (!rawText) {
      return NextResponse.json(
        { error: 'Порожній текст для розпізнавання' },
        { status: 400 }
      );
    }

    const text = rawText.slice(0, 2500);
    const geminiKey = String(
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_AI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      ''
    ).trim();

    let parsed = null;
    let cityCandidates = [];
    let usedAi = false;
    let model = null;
    let fallbackReason = null;

    if (geminiKey) {
      const aiRes = await extractWithGemini(text, geminiKey);
      if (aiRes.ok && aiRes.parsed) {
        parsed = aiRes.parsed;
        usedAi = true;
        model = aiRes.model;
      } else {
        fallbackReason = 'ai_error';
        console.warn('Gemini parse-recipient fallback:', aiRes.error);
      }
    } else {
      fallbackReason = 'missing_api_key';
    }

    if (!parsed) {
      const local = parseSmartShippingText(text);
      cityCandidates = Array.isArray(local.cityCandidates) ? local.cityCandidates : [];
      parsed = normalizeParsedPayload({
        firstName: local.firstName,
        lastName: local.lastName,
        phone: local.phone,
        city: local.cityQuery,
        regionHint: local.regionHint,
        warehouseNumber: local.warehouseNumber,
        isPostomat: local.isPostomat,
        rawWarehouseHint: local.rawWarehouseHint,
        shippingMethod: local.shippingMethod,
        notes: ''
      });
    }

    const npResolved = await resolveNovaPoshtaOnServer(parsed, cityCandidates);

    return NextResponse.json({
      ok: true,
      usedAi,
      model,
      fallbackReason,
      parsed: {
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        phone: parsed.phone,
        city: npResolved.city || parsed.city,
        cityRef: npResolved.cityRef || '',
        warehouse: npResolved.warehouse || parsed.rawWarehouseHint,
        warehouseNumber: parsed.warehouseNumber,
        isPostomat: parsed.isPostomat,
        rawWarehouseHint: parsed.rawWarehouseHint,
        shippingMethod: parsed.shippingMethod,
        notes: parsed.notes,
        regionHint: parsed.regionHint
      },
      warehouses: npResolved.warehouses
    });
  } catch (err) {
    console.error('POST /api/parse-recipient error:', err);
    return NextResponse.json(
      { error: err?.message || 'Помилка розпізнавання реквізитів' },
      { status: 500 }
    );
  }
}
