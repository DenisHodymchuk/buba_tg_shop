export const SALE_TEMPLATES_STORAGE_KEY = 'buba_sale_templates';

export const EMPTY_SALE_FORM = {
  source: 'instagram',
  shipping_method: 'nova_poshta',
  firstName: '',
  lastName: '',
  phone: '',
  city: '',
  cityRef: '',
  warehouse: '',
  total: '',
  payment_status: 'pending',
  status: 'new',
  items: [],
  consumables: [],
  is_cod: false,
  prepayment_amount: '',
  cod_amount: '',
  notes: '',
  is_priority: false,
  due_date: '',
  due_days: 1,
  sold_via_ad: false,
  attributed_ad_id: ''
};

export const TEMPLATE_SECTION_META = [
  { key: 'items', label: 'Товари' },
  { key: 'consumables', label: 'Розхідники' },
  { key: 'source', label: 'Канал' },
  { key: 'shipping', label: 'Доставка' },
  { key: 'payment', label: 'Оплата' },
  { key: 'stage', label: 'Етап і примітка' },
  { key: 'ad', label: 'Реклама' },
  { key: 'recipient', label: 'Отримувач' }
];

export const DEFAULT_TEMPLATE_SECTIONS = {
  items: true,
  consumables: false,
  source: true,
  shipping: true,
  payment: true,
  stage: false,
  ad: false,
  recipient: false
};

const SHIPPING_SHORT_LABELS = {
  nova_poshta: 'НП',
  ukrposhta: 'Укрпошта',
  pickup: 'Самовивіз'
};

export function inferTemplateSections(formData) {
  const fd = formData || {};
  const hasItems = (Array.isArray(fd.items) && fd.items.length > 0) || Boolean(String(fd.total || '').trim());
  const hasConsumables = Array.isArray(fd.consumables) && fd.consumables.length > 0;
  const hasStageDetails = Boolean(
    (fd.status && fd.status !== 'new') ||
    String(fd.notes || '').trim() ||
    fd.is_priority
  );

  return {
    items: hasItems,
    consumables: hasConsumables,
    source: true,
    shipping: true,
    payment: true,
    stage: hasStageDetails,
    ad: Boolean(fd.sold_via_ad),
    recipient: false
  };
}

export function suggestTemplateName(formData, channels = []) {
  const fd = formData || {};
  const parts = [];

  const items = Array.isArray(fd.items) ? fd.items : [];
  if (items.length > 0) {
    const rawName = String(items[0]?.name || 'Товар').trim();
    const shortName = rawName.length > 24 ? `${rawName.slice(0, 23).trim()}…` : rawName;
    parts.push(items.length > 1 ? `${shortName} +${items.length - 1}` : shortName);
  } else if (String(fd.total || '').trim()) {
    parts.push(`${fd.total} ₴`);
  }

  if (fd.shipping_method && SHIPPING_SHORT_LABELS[fd.shipping_method]) {
    parts.push(SHIPPING_SHORT_LABELS[fd.shipping_method]);
  }

  const isPaid = fd.payment_status === 'paid' && !fd.is_cod;
  const isPartialCod = fd.is_cod && (fd.payment_status === 'partially_paid' || Number(fd.prepayment_amount || 0) > 0);
  if (isPaid) {
    parts.push('Оплачено');
  } else if (isPartialCod) {
    parts.push('Аванс+наложка');
  } else if (fd.is_cod) {
    parts.push('Наложка');
  } else if (fd.source && Array.isArray(channels) && channels.length > 0) {
    const ch = channels.find((c) => c.value === fd.source);
    if (ch?.label && parts.length < 2) {
      parts.push(ch.label);
    }
  }

  return parts.join(' · ') || 'Шаблон продажу';
}

export function normalizeTemplateItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    ...item,
    name: String(item?.name || '').trim(),
    quantity: Math.max(1, parseInt(item?.quantity, 10) || 1),
    price: parseFloat(item?.price) || 0,
    colors: Array.isArray(item?.colors) ? [...item.colors] : (item?.color ? [item.color] : []),
    item_note: String(item?.item_note || item?.color_details || item?.note || ''),
    is_manufactured: false
  }));
}

export function normalizeTemplateConsumables(consumables) {
  if (!Array.isArray(consumables)) return [];
  return consumables.map((c) => ({ ...c }));
}

export function buildSaleTemplate({ id, name, formData, sections, existingCreatedAt } = {}) {
  const fd = formData || EMPTY_SALE_FORM;
  const nowIso = new Date().toISOString();

  const normalizedSections = {};
  TEMPLATE_SECTION_META.forEach(({ key }) => {
    normalizedSections[key] = Boolean(sections?.[key]);
  });

  const data = {};

  if (normalizedSections.items) {
    data.items = normalizeTemplateItems(fd.items);
    data.total = fd.total !== undefined && fd.total !== null && String(fd.total).trim() !== ''
      ? String(fd.total).trim()
      : '';
  } else {
    data.items = [];
    data.total = '';
  }

  if (normalizedSections.consumables) {
    data.consumables = normalizeTemplateConsumables(fd.consumables);
  } else {
    data.consumables = [];
  }

  if (normalizedSections.source) {
    data.source = fd.source || 'instagram';
  }

  if (normalizedSections.shipping) {
    data.shipping_method = fd.shipping_method || 'nova_poshta';
  }

  if (normalizedSections.payment) {
    data.payment_status = fd.payment_status || 'pending';
    data.is_cod = Boolean(fd.is_cod);
    data.prepayment_amount = fd.prepayment_amount ? String(fd.prepayment_amount) : '';
    data.cod_amount = fd.is_cod && fd.cod_amount !== undefined && fd.cod_amount !== null && String(fd.cod_amount) !== ''
      ? String(fd.cod_amount)
      : '';
  }

  if (normalizedSections.stage) {
    data.status = fd.status || 'new';
    data.is_priority = Boolean(fd.is_priority);
    data.notes = String(fd.notes || '').trim();
  }

  if (normalizedSections.ad) {
    data.sold_via_ad = Boolean(fd.sold_via_ad);
    data.attributed_ad_id = fd.sold_via_ad ? (fd.attributed_ad_id || '') : '';
  }

  if (normalizedSections.recipient) {
    data.firstName = String(fd.firstName || '').trim();
    data.lastName = String(fd.lastName || '').trim();
    data.phone = String(fd.phone || '').trim();
    if ((fd.shipping_method || data.shipping_method) !== 'pickup') {
      data.city = String(fd.city || '').trim();
      data.cityRef = String(fd.cityRef || '').trim();
      data.warehouse = String(fd.warehouse || '').trim();
    } else {
      data.city = 'Самовивіз';
      data.cityRef = '';
      data.warehouse = '';
    }
  }

  return {
    id: id || `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: String(name || '').trim() || suggestTemplateName(fd),
    sections: normalizedSections,
    data,
    created_at: existingCreatedAt || nowIso,
    updated_at: nowIso
  };
}

export function applyTemplateToFormData(
  currentFormData,
  template,
  { resetFirst = false, currentCityQuery, currentWarehouseQuery } = {}
) {
  const base = resetFirst
    ? { ...EMPTY_SALE_FORM }
    : {
        ...(currentFormData || EMPTY_SALE_FORM),
        items: normalizeTemplateItems(currentFormData?.items || []),
        consumables: normalizeTemplateConsumables(currentFormData?.consumables || [])
      };

  const next = { ...base };
  let npCityQuery = resetFirst
    ? ''
    : (currentCityQuery !== undefined ? currentCityQuery : (next.city || ''));
  let npWarehouseQuery = resetFirst
    ? ''
    : (currentWarehouseQuery !== undefined ? currentWarehouseQuery : (next.warehouse || ''));

  const sections = template?.sections || {};
  const d = template?.data || {};

  if (sections.items) {
    next.items = normalizeTemplateItems(d.items || []);
    next.total = d.total ? String(d.total) : '';
  }

  if (sections.consumables) {
    next.consumables = normalizeTemplateConsumables(d.consumables || []);
  }

  if (sections.source && d.source) {
    next.source = d.source;
  }

  if (sections.shipping && d.shipping_method) {
    next.shipping_method = d.shipping_method;
    if (d.shipping_method === 'pickup') {
      next.city = 'Самовивіз';
      next.cityRef = '';
      next.warehouse = '';
      npCityQuery = 'Самовивіз';
      npWarehouseQuery = '';
    } else {
      if (next.city === 'Самовивіз') next.city = '';
      if (npCityQuery === 'Самовивіз') npCityQuery = '';
    }
  }

  if (sections.recipient) {
    if (resetFirst || d.firstName) next.firstName = d.firstName || '';
    if (resetFirst || d.lastName) next.lastName = d.lastName || '';
    if (resetFirst || d.phone) next.phone = d.phone || '';
    if (next.shipping_method !== 'pickup') {
      if (resetFirst || d.city) {
        next.city = d.city || '';
        npCityQuery = d.city || '';
      }
      if (resetFirst || d.cityRef) {
        next.cityRef = d.cityRef || '';
      }
      if (resetFirst || d.warehouse) {
        next.warehouse = d.warehouse || '';
        npWarehouseQuery = d.warehouse || '';
      }
    }
  }

  if (sections.payment) {
    next.payment_status = d.payment_status || 'pending';
    next.is_cod = Boolean(d.is_cod);
    next.prepayment_amount = d.prepayment_amount ? String(d.prepayment_amount) : '';

    const nextItemsTotal = (next.items || []).reduce(
      (sum, item) => sum + ((parseFloat(item.price) || 0) * (parseInt(item.quantity, 10) || 1)),
      0
    );
    const nextEffectiveTotal = parseFloat(next.total) || nextItemsTotal || 0;

    if (!next.is_cod) {
      next.cod_amount = '';
    } else if (sections.items && d.cod_amount !== '' && d.cod_amount !== undefined && d.cod_amount !== null) {
      next.cod_amount = String(d.cod_amount);
    } else if (nextEffectiveTotal > 0) {
      const prepay = parseFloat(next.prepayment_amount) || 0;
      next.cod_amount = String(Math.max(0, Math.round(nextEffectiveTotal - prepay)));
    } else {
      next.cod_amount = '';
    }
  }

  if (sections.stage) {
    if (d.status) next.status = d.status;
    next.is_priority = Boolean(d.is_priority);
    if (d.notes || resetFirst) {
      next.notes = d.notes || '';
    }
  }

  if (sections.ad) {
    next.sold_via_ad = Boolean(d.sold_via_ad);
    next.attributed_ad_id = d.sold_via_ad ? (d.attributed_ad_id || '') : '';
  }

  const missingRecipient = next.shipping_method !== 'pickup'
    ? (!String(next.phone || '').trim() && !String(next.firstName || '').trim() && !String(next.city || '').trim())
    : (!String(next.phone || '').trim() && !String(next.firstName || '').trim());

  return {
    formData: next,
    npCityQuery,
    npWarehouseQuery,
    missingRecipient
  };
}

export function getTemplateSummary(template, channels = []) {
  const sections = template?.sections || {};
  const d = template?.data || {};
  const items = Array.isArray(d.items) ? d.items : [];
  const itemsCount = items.reduce((sum, it) => sum + (parseInt(it?.quantity, 10) || 1), 0);
  const itemsTotal = items.reduce(
    (sum, it) => sum + ((parseFloat(it?.price) || 0) * (parseInt(it?.quantity, 10) || 1)),
    0
  );
  const totalAmount = sections.items ? (parseFloat(d.total) || itemsTotal || 0) : 0;

  let itemsLabel = '';
  if (sections.items) {
    if (items.length === 1) {
      itemsLabel = `${items[0].name}${itemsCount > 1 ? ` ×${itemsCount}` : ''}`;
    } else if (items.length > 1) {
      itemsLabel = `${items[0].name} +${items.length - 1} (${itemsCount} шт.)`;
    } else if (totalAmount > 0) {
      itemsLabel = `Сума ${totalAmount} ₴`;
    }
  }

  const consumablesCount = sections.consumables && Array.isArray(d.consumables)
    ? d.consumables.length
    : 0;

  const shippingLabel = sections.shipping && d.shipping_method
    ? (SHIPPING_SHORT_LABELS[d.shipping_method] || '')
    : '';

  let paymentLabel = '';
  let paymentTone = 'neutral';
  if (sections.payment) {
    const isPaid = d.payment_status === 'paid' && !d.is_cod;
    const isPartialCod = d.is_cod && (d.payment_status === 'partially_paid' || Number(d.prepayment_amount || 0) > 0);
    if (isPaid) {
      paymentLabel = 'Оплачено';
      paymentTone = 'periwinkle';
    } else if (isPartialCod) {
      const prepay = Number(d.prepayment_amount || 0);
      paymentLabel = prepay > 0 ? `Аванс ${prepay} ₴ + наложка` : 'Аванс + наложка';
      paymentTone = 'apricot';
    } else if (d.is_cod) {
      paymentLabel = 'Наложка';
      paymentTone = 'apricot';
    } else if (d.payment_status === 'partially_paid') {
      paymentLabel = 'Частково';
      paymentTone = 'apricot';
    } else if (d.payment_status === 'verifying') {
      paymentLabel = 'Перевірка';
      paymentTone = 'apricot';
    } else {
      paymentLabel = 'Очікує оплату';
      paymentTone = 'apricot';
    }
  }

  let channelLabel = '';
  if (sections.source && d.source) {
    const found = Array.isArray(channels) ? channels.find((c) => c.value === d.source) : null;
    channelLabel = found ? found.label : d.source;
  }

  const hasRecipient = Boolean(
    sections.recipient && (d.firstName || d.lastName || d.phone || d.city)
  );

  return {
    itemsLabel,
    totalAmount,
    consumablesCount,
    shippingLabel,
    paymentLabel,
    paymentTone,
    channelLabel,
    hasRecipient
  };
}

function getLocalSaleTemplates() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SALE_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

export async function loadSaleTemplates(supabase) {
  const local = getLocalSaleTemplates();
  if (!supabase) return local;

  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', SALE_TEMPLATES_STORAGE_KEY)
      .maybeSingle();

    if (!error && data && Array.isArray(data.value)) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(SALE_TEMPLATES_STORAGE_KEY, JSON.stringify(data.value));
      }
      return data.value;
    }

    if (!error && !data && local.length > 0) {
      await supabase
        .from('settings')
        .upsert({ key: SALE_TEMPLATES_STORAGE_KEY, value: local }, { onConflict: 'key' });
    }
  } catch (_) {}

  return local;
}

export async function saveSaleTemplates(supabase, templates) {
  const list = Array.isArray(templates) ? templates : [];
  if (typeof window !== 'undefined') {
    localStorage.setItem(SALE_TEMPLATES_STORAGE_KEY, JSON.stringify(list));
  }

  if (!supabase) return { ok: true, error: null };

  try {
    const { error } = await supabase
      .from('settings')
      .upsert({ key: SALE_TEMPLATES_STORAGE_KEY, value: list }, { onConflict: 'key' });
    if (error) {
      return { ok: false, error };
    }
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: err };
  }
}
