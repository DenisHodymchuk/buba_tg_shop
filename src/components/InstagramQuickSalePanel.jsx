'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, Plus, Trash2, Search, X, CheckCircle2, Loader2,
  ExternalLink, MessageSquare, ShoppingBag, Palette, Bookmark,
  ChevronUp, Package, ClipboardPaste, UserCheck, Copy, Star, Check
} from 'lucide-react';
import {
  FILAMENT_COLORS,
  QUICK_ITEM_TAGS,
  getColorMeta,
  parseSmartShippingText
} from '@/lib/orderHelpers';
import { novaPoshta } from '@/lib/novaposhta';
import { loadWarehouseData, applyOrderConsumablesDiff } from '@/lib/warehouseStore';
import {
  EMPTY_SALE_FORM,
  loadSaleTemplates,
  applyTemplateToFormData
} from '@/lib/saleTemplatesStore';
import DeadlineMiniPicker from '@/components/DeadlineMiniPicker';

const STATUS_META = {
  new: { label: 'Нові' },
  printing: { label: 'Друк' },
  painting: { label: 'Склейка' },
  preparing: { label: 'Пакування' },
  shipping: { label: 'До відправки' },
  shipped: { label: 'В дорозі' },
  completed: { label: 'Виконано' },
  returned: { label: 'Повернення' },
  cancelled: { label: 'Скасовано' }
};

const QUICK_NOTES = [
  'На подарунок',
  'Терміново',
  'Фото перед відправкою',
  'Не телефонувати',
  'Надійне пакування'
];

const WAREHOUSE_CATS = [
  { id: 'all', label: 'Усі' },
  { id: 'packaging', label: 'Пакування' },
  { id: 'gifts', label: 'Вкладення' },
  { id: 'hardware', label: 'Фурнітура' },
  { id: 'other', label: 'Інше' }
];

function buildOrderSummaryMessage(order) {
  const d = order?.shipping_details || {};
  const items = Array.isArray(d.items) ? d.items : [];
  const itemsText = items.length > 0
    ? items.map((it) => {
        const cols = Array.isArray(it.colors) && it.colors.length ? ` (${it.colors.join(', ')})` : '';
        return `• ${it.name}${cols} ×${it.quantity || 1} — ${Math.round((Number(it.price) || 0) * (Number(it.quantity) || 1))} ₴`;
      }).join('\n')
    : `• Замовлення на суму ${Math.round(Number(order?.total) || 0)} ₴`;

  const lines = [
    `Дякуємо за замовлення ${String(order?.order_number || '').replace(/^MAN-INSTAGRAM-/, '#')} в ANDE_3D! ✨`,
    '',
    itemsText,
    `Разом: ${Math.round(Number(order?.total) || 0)} ₴`
  ];

  if (d.is_cod && Number(d.cod_amount) > 0) {
    lines.push(
      d.prepayment_amount > 0
        ? `Передоплата: ${Math.round(d.prepayment_amount)} ₴ · Наложка: ${Math.round(d.cod_amount)} ₴`
        : `Оплата при отриманні (наложка): ${Math.round(d.cod_amount)} ₴`
    );
  } else if (order?.payment_status === 'paid') {
    lines.push('Статус оплати: сплачено ✅');
  }

  if (d.city === 'Самовивіз') {
    lines.push('Доставка: Самовивіз');
  } else if (d.city) {
    lines.push(`Доставка: ${d.city}${d.warehouse ? `, ${d.warehouse}` : ''}`);
  }

  lines.push('', 'Щойно відправимо — одразу надішлемо ТТН 🤍');
  return lines.join('\n');
}

export default function InstagramQuickSalePanel({
  supabase,
  products = [],
  orders = [],
  context,
  aiSeedRequest,
  onClearAiSeedRequest,
  onOrderCreated,
  onOpenOrderInSales,
  onInsertConfirmation,
  showToast,
  isMobile,
  isOpen,
  onClose,
  demoMode
}) {
  const [formData, setFormData] = useState({ ...EMPTY_SALE_FORM, source: 'instagram' });
  const [saleTemplates, setSaleTemplates] = useState([]);
  const [activeTemplateId, setActiveTemplateId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [aiParsing, setAiParsing] = useState(false);
  const [smartPasteText, setSmartPasteText] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);
  const [allowDemoDbSave, setAllowDemoDbSave] = useState(false);

  // Items / Catalog state
  const [itemTab, setItemTab] = useState('catalog'); // 'catalog' | 'manual'
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('Всі');
  const [catalogDropdownOpen, setCatalogDropdownOpen] = useState(false);
  const [newItem, setNewItem] = useState({ name: '', quantity: '1', price: '', colors: [], item_note: '' });
  const [openColorEditorIdx, setOpenColorEditorIdx] = useState(null);
  const catalogPickerRef = useRef(null);

  // Warehouse consumables state
  const [warehouseItems, setWarehouseItems] = useState([]);
  const [warehouseSearchQuery, setWarehouseSearchQuery] = useState('');
  const [warehouseCategoryFilter, setWarehouseCategoryFilter] = useState('all');
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const warehousePickerRef = useRef(null);

  // Ads state for ROAS attribution
  const [ads, setAds] = useState([]);

  // Nova Poshta autocomplete
  const [npCityQuery, setNpCityQuery] = useState('');
  const [npCities, setNpCities] = useState([]);
  const [npShowCities, setNpShowCities] = useState(false);
  const [npLoadingCities, setNpLoadingCities] = useState(false);
  const [npWarehouses, setNpWarehouses] = useState([]);
  const [npWarehouseQuery, setNpWarehouseQuery] = useState('');
  const [npShowWarehouses, setNpShowWarehouses] = useState(false);
  const [npLoadingWarehouses, setNpLoadingWarehouses] = useState(false);
  const [pendingWarehouseNumber, setPendingWarehouseNumber] = useState('');

  const busyAiRef = useRef(false);
  const prevContextKeyRef = useRef('');

  // Load templates, warehouse items, and ads
  useEffect(() => {
    loadSaleTemplates(supabase).then((list) => setSaleTemplates(Array.isArray(list) ? list : []));
    loadWarehouseData(supabase).then((res) => setWarehouseItems(res?.items || []));

    if (supabase) {
      (async () => {
        try {
          const { data } = await supabase
            .from('advertisements')
            .select('id, platform, product_id, product_name, ad_date')
            .order('ad_date', { ascending: false });
          if (Array.isArray(data)) setAds(data);
        } catch {}
      })();
    }

    const onWhUpdated = (e) => {
      if (e.detail && Array.isArray(e.detail.items)) {
        setWarehouseItems(e.detail.items);
      }
    };
    window.addEventListener('buba_warehouse_updated', onWhUpdated);
    return () => window.removeEventListener('buba_warehouse_updated', onWhUpdated);
  }, [supabase]);

  // Outside click handlers for catalog & warehouse pickers
  useEffect(() => {
    if (!catalogDropdownOpen) return;
    const handleOut = (e) => {
      if (catalogPickerRef.current && !catalogPickerRef.current.contains(e.target)) {
        setCatalogDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOut);
    return () => document.removeEventListener('mousedown', handleOut);
  }, [catalogDropdownOpen]);

  useEffect(() => {
    if (!warehouseDropdownOpen) return;
    const handleOut = (e) => {
      if (warehousePickerRef.current && !warehousePickerRef.current.contains(e.target)) {
        setWarehouseDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOut);
    return () => document.removeEventListener('mousedown', handleOut);
  }, [warehouseDropdownOpen]);

  // Reset form cleanly when switching active conversation/comment
  const contextKey = context
    ? `${context.type}_${context.conversationId || ''}_${context.commentId || ''}_${context.username || ''}`
    : '';

  useEffect(() => {
    if (contextKey && contextKey !== prevContextKeyRef.current) {
      prevContextKeyRef.current = contextKey;
      setCreatedOrder(null);
      setOpenColorEditorIdx(null);
      setActiveTemplateId(null);
      setAllowDemoDbSave(false);
      setSmartPasteText('');
      setNewItem({ name: '', quantity: '1', price: '', colors: [], item_note: '' });
      setFormData({
        ...EMPTY_SALE_FORM,
        source: 'instagram',
        notes: context?.type === 'comment' && context?.text
          ? `З коментаря @${String(context.username || '').replace(/^@/, '')}: ${String(context.text).slice(0, 120)}`
          : ''
      });
      setNpCityQuery('');
      setNpWarehouseQuery('');
      setNpShowCities(false);
      setNpShowWarehouses(false);
      setPendingWarehouseNumber('');
    }
  }, [contextKey, context]);

  const activeTemplate = useMemo(
    () => saleTemplates.find((t) => t.id === activeTemplateId) || null,
    [saleTemplates, activeTemplateId]
  );

  // Linked existing orders for this IG customer/thread/comment
  const linkedOrders = useMemo(() => {
    if (!context) return [];
    const uname = String(context.username || '').replace(/^@/, '').toLowerCase().trim();
    const convId = String(context.conversationId || '').trim();
    const commentId = String(context.commentId || '').trim();
    if (!uname && !convId && !commentId) return [];

    return (Array.isArray(orders) ? orders : [])
      .filter((ord) => {
        const d = ord?.shipping_details || {};
        const ordUser = String(d.ig_username || '').replace(/^@/, '').toLowerCase().trim();
        if (convId && d.ig_conversation_id && String(d.ig_conversation_id) === convId) return true;
        if (commentId && d.ig_comment_id && String(d.ig_comment_id) === commentId) return true;
        if (uname && ordUser && ordUser === uname) return true;
        return false;
      })
      .slice(0, 5);
  }, [orders, context]);

  // Pending manual item safety check (if typed but user forgot to click "+ Додати")
  const pendingManualItem = useMemo(() => {
    const n = String(newItem.name || '').trim();
    const p = parseFloat(newItem.price);
    if (!n || !Number.isFinite(p) || p <= 0) return null;
    return {
      name: n,
      quantity: Math.max(1, parseInt(newItem.quantity, 10) || 1),
      price: p,
      colors: Array.isArray(newItem.colors) ? [...newItem.colors] : [],
      item_note: String(newItem.item_note || '').trim(),
      is_manufactured: false
    };
  }, [newItem]);

  const cartTotal = useMemo(() => {
    return (formData.items || []).reduce(
      (sum, item) => sum + ((parseFloat(item.price) || 0) * (parseInt(item.quantity, 10) || 1)),
      0
    );
  }, [formData.items]);

  const previewCartTotal = cartTotal + (pendingManualItem ? pendingManualItem.price * pendingManualItem.quantity : 0);
  const effectiveTotal = parseFloat(formData.total) || previewCartTotal || 0;

  // Keep COD amount auto-updated when effectiveTotal changes
  const prevEffectiveTotalRef = useRef(effectiveTotal);
  useEffect(() => {
    if (prevEffectiveTotalRef.current !== effectiveTotal) {
      prevEffectiveTotalRef.current = effectiveTotal;
      if (formData.is_cod) {
        const prepay = parseFloat(formData.prepayment_amount) || 0;
        const nextCod = Math.max(0, Math.round(effectiveTotal - prepay));
        setFormData((prev) => ({ ...prev, cod_amount: String(nextCod) }));
      }
    }
  }, [effectiveTotal, formData.is_cod, formData.prepayment_amount]);

  // Repeat customers index from existing orders
  const knownCustomers = useMemo(() => {
    const map = new Map();
    (Array.isArray(orders) ? orders : []).forEach((s) => {
      const d = s?.shipping_details || {};
      const phone = (d.phone || s?.customers?.phone || '').trim();
      const firstName = (d.firstName || s?.customers?.first_name || '').trim();
      const lastName = (d.lastName || s?.customers?.last_name || '').trim();
      if (!phone && !firstName) return;
      if (firstName === 'Гість') return;
      const key = phone || `${firstName}_${lastName}`;
      if (!map.has(key)) {
        map.set(key, {
          firstName,
          lastName,
          phone,
          city: d.city || '',
          cityRef: d.cityRef || '',
          warehouse: d.warehouse || ''
        });
      }
    });
    return Array.from(map.values());
  }, [orders]);

  const matchingCustomers = useMemo(() => {
    const pQuery = String(formData.phone || '').replace(/\D/g, '');
    const nQuery = `${formData.firstName} ${formData.lastName}`.trim().toLowerCase();
    if (pQuery.length < 4 && nQuery.length < 2) return [];
    return knownCustomers.filter((c) => {
      const cPhone = c.phone.replace(/\D/g, '');
      const cName = `${c.firstName} ${c.lastName}`.toLowerCase();
      if (pQuery.length >= 4 && cPhone.includes(pQuery)) return true;
      if (nQuery.length >= 2 && cName.includes(nQuery) && cName !== nQuery) return true;
      return false;
    }).slice(0, 4);
  }, [knownCustomers, formData.phone, formData.firstName, formData.lastName]);

  // Catalog categories & filtered products
  const catalogCategories = useMemo(() => {
    const cats = new Set();
    (Array.isArray(products) ? products : []).forEach((p) => {
      if (p?.category) cats.add(p.category);
    });
    return ['Всі', ...Array.from(cats)];
  }, [products]);

  const filteredCatalogProducts = useMemo(() => {
    const q = catalogSearchQuery.trim().toLowerCase();
    return (Array.isArray(products) ? products : []).filter((p) => {
      if (catalogCategoryFilter !== 'Всі' && p.category !== catalogCategoryFilter) return false;
      if (q && !String(p.name || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, catalogSearchQuery, catalogCategoryFilter]);

  // Filtered warehouse materials
  const filteredWarehouseItems = useMemo(() => {
    const q = warehouseSearchQuery.trim().toLowerCase();
    return (Array.isArray(warehouseItems) ? warehouseItems : []).filter((it) => {
      if (warehouseCategoryFilter !== 'all' && it.category !== warehouseCategoryFilter) return false;
      if (q && !String(it.name || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [warehouseItems, warehouseSearchQuery, warehouseCategoryFilter]);

  // Matching ads grouping (identical to SalesDashboard)
  const matchingAds = useMemo(() => {
    const itemsList = Array.isArray(formData?.items) ? formData.items : [];
    const productIdsInCart = new Set(itemsList.map((item) => item?.product_id).filter(Boolean));
    const productNamesInCart = new Set(itemsList.map((item) => item?.name?.toLowerCase()).filter(Boolean));
    const adsList = Array.isArray(ads) ? ads.filter(Boolean) : [];

    const directAds = adsList.filter(
      (ad) =>
        (ad.product_id && productIdsInCart.has(ad.product_id)) ||
        (ad.product_name &&
          Array.from(productNamesInCart).some((name) =>
            String(ad.product_name).toLowerCase().includes(name)
          ))
    );
    const generalAds = adsList.filter((ad) => !ad.product_id && !directAds.some((da) => da.id === ad.id));
    const otherAds = adsList.filter(
      (ad) => !directAds.some((da) => da.id === ad.id) && !generalAds.some((ga) => ga.id === ad.id)
    );

    return { direct: directAds, general: generalAds, other: otherAds };
  }, [ads, formData?.items]);

  // Nova Poshta city autocomplete
  useEffect(() => {
    if (busyAiRef.current) return;
    if (formData.shipping_method !== 'nova_poshta') return;
    const t = setTimeout(async () => {
      if (busyAiRef.current) return;
      const q = npCityQuery.trim();
      if (q.length >= 2 && (!formData.cityRef || q !== formData.city)) {
        setNpLoadingCities(true);
        const data = await novaPoshta.getCities(q);
        const list = Array.isArray(data) ? data : [];
        setNpCities(list);
        setNpLoadingCities(false);
        if (q !== formData.city) setNpShowCities(true);
        if (!formData.cityRef && list.length > 0) {
          const exact = list.find((c) => c.Description?.toLowerCase() === q.toLowerCase());
          if (exact) {
            setFormData((prev) => ({ ...prev, city: exact.Description, cityRef: exact.Ref }));
          }
        }
      } else if (q.length < 2) {
        setNpCities([]);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [npCityQuery, formData.city, formData.cityRef, formData.shipping_method]);

  // Nova Poshta warehouse fetch on cityRef
  useEffect(() => {
    if (formData.shipping_method !== 'nova_poshta' || !formData.cityRef) {
      setNpWarehouses([]);
      return;
    }
    let active = true;
    (async () => {
      setNpLoadingWarehouses(true);
      let specificMatch = null;
      if (pendingWarehouseNumber) {
        try {
          const sp = await novaPoshta.getWarehouses(formData.cityRef, pendingWarehouseNumber);
          if (Array.isArray(sp) && sp.length > 0) {
            const numStr = String(pendingWarehouseNumber).trim();
            specificMatch = sp.find((w) => String(w.Number) === numStr) || sp[0];
          }
        } catch {}
      }
      const data = await novaPoshta.getWarehouses(formData.cityRef);
      if (!active) return;
      const combined = Array.isArray(data) ? [...data] : [];
      if (specificMatch && !combined.some((w) => w.Ref === specificMatch.Ref)) {
        combined.unshift(specificMatch);
      }
      setNpWarehouses(combined);
      setNpLoadingWarehouses(false);
      if (specificMatch) {
        setFormData((prev) => ({ ...prev, warehouse: specificMatch.Description }));
        setNpWarehouseQuery(specificMatch.Description);
        setNpShowWarehouses(false);
        setPendingWarehouseNumber('');
      }
    })();
    return () => {
      active = false;
    };
  }, [formData.cityRef, pendingWarehouseNumber, formData.shipping_method]);

  // Live warehouse search query
  useEffect(() => {
    if (busyAiRef.current) return;
    if (formData.shipping_method !== 'nova_poshta') return;
    const q = String(npWarehouseQuery || '').trim();
    if (!formData.cityRef || !q || (formData.warehouse && q === String(formData.warehouse).trim())) {
      return;
    }
    const t = setTimeout(async () => {
      if (busyAiRef.current) return;
      setNpLoadingWarehouses(true);
      try {
        const results = await novaPoshta.getWarehouses(formData.cityRef, q);
        if (Array.isArray(results) && results.length > 0) {
          setNpWarehouses((prev) => {
            const existingRefs = new Set(prev.map((w) => w.Ref));
            const newItems = results.filter((w) => !existingRefs.has(w.Ref));
            return [...results, ...newItems, ...prev.filter((w) => !results.some((r) => r.Ref === w.Ref))];
          });
          setNpShowWarehouses(true);
        }
      } finally {
        setNpLoadingWarehouses(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [npWarehouseQuery, formData.cityRef, formData.warehouse, formData.shipping_method]);

  // Exact-number-first warehouse sorting (identical to SalesDashboard)
  const npFilteredWarehouses = useMemo(() => {
    if (!Array.isArray(npWarehouses)) return [];
    const q = String(npWarehouseQuery || '').trim().toLowerCase();
    if (!q || (formData.warehouse && q === String(formData.warehouse).trim().toLowerCase())) {
      return npWarehouses;
    }
    const cleanNum = q.replace(/\D/g, '');
    return npWarehouses
      .filter((w) => {
        if (!w) return false;
        const desc = String(w.Description || '').toLowerCase();
        const num = String(w.Number || '').toLowerCase();
        return num === q || (cleanNum && num === cleanNum) || desc.includes(q) || (cleanNum && desc.includes(cleanNum));
      })
      .sort((a, b) => {
        const aExact = String(a.Number || '') === q || (cleanNum && String(a.Number || '') === cleanNum) ? 0 : 1;
        const bExact = String(b.Number || '') === q || (cleanNum && String(b.Number || '') === cleanNum) ? 0 : 1;
        return aExact - bExact;
      });
  }, [npWarehouses, npWarehouseQuery, formData.warehouse]);

  const applySmartPaste = async (rawText) => {
    const clean = String(rawText || '').trim();
    if (!clean) {
      showToast?.('Вставте текст з даними клієнта', 'error');
      return;
    }
    if (aiParsing) return;

    setAiParsing(true);
    busyAiRef.current = true;
    try {
      let apiHandled = false;
      try {
        const res = await fetch('/api/parse-recipient', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean })
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.ok && data?.parsed) {
            const p = data.parsed;
            const hasAny = Boolean(
              p.firstName || p.lastName || p.phone || p.city || p.warehouse || p.warehouseNumber || p.shippingMethod || p.notes
            );
            if (hasAny) {
              apiHandled = true;
              const updates = {};
              if (p.firstName) updates.firstName = p.firstName;
              if (p.lastName) updates.lastName = p.lastName;
              if (p.phone) updates.phone = p.phone;
              if (p.shippingMethod) updates.shipping_method = p.shippingMethod;

              if (p.shippingMethod === 'pickup') {
                updates.city = 'Самовивіз';
                updates.cityRef = '';
                updates.warehouse = '';
                setNpCityQuery('Самовивіз');
                setNpWarehouseQuery('');
              } else {
                if (p.city) {
                  updates.city = p.city;
                  updates.cityRef = p.cityRef || '';
                  setNpCityQuery(p.city);
                }
                const wh = p.warehouse || p.rawWarehouseHint || '';
                if (wh) {
                  updates.warehouse = wh;
                  setNpWarehouseQuery(wh);
                }
              }

              if (p.notes) {
                const existing = String(formData.notes || '').trim();
                if (!existing.toLowerCase().includes(p.notes.toLowerCase())) {
                  updates.notes = existing ? `${existing} · ${p.notes}` : p.notes;
                }
              }

              setFormData((prev) => ({ ...prev, ...updates }));
              if (Array.isArray(data.warehouses) && data.warehouses.length > 0) {
                setNpWarehouses(data.warehouses);
              }
              setNpShowCities(false);
              setNpShowWarehouses(false);
              setPendingWarehouseNumber('');
              setSmartPasteText('');
              showToast?.(
                data.usedAi ? 'Реквізити розпізнано ШІ (Gemini)' : 'Реквізити розпізнано та заповнено',
                'success'
              );
            }
          }
        }
      } catch {}

      if (!apiHandled) {
        const local = parseSmartShippingText(clean);
        const updates = {};
        if (local.firstName) updates.firstName = local.firstName;
        if (local.lastName) updates.lastName = local.lastName;
        if (local.phone) updates.phone = local.phone;
        if (local.shippingMethod) updates.shipping_method = local.shippingMethod;
        if (local.cityQuery) {
          updates.city = local.cityQuery;
          setNpCityQuery(local.cityQuery);
        }
        if (local.rawWarehouseHint) {
          updates.warehouse = local.rawWarehouseHint;
          setNpWarehouseQuery(local.rawWarehouseHint);
        }
        if (Object.keys(updates).length === 0) {
          showToast?.('Не вдалося розпізнати реквізити з тексту', 'error');
          return;
        }
        setFormData((prev) => ({ ...prev, ...updates }));
        setSmartPasteText('');
        showToast?.('Реквізити розпізнано базовим парсером', 'success');
      }
    } finally {
      setAiParsing(false);
      setTimeout(() => {
        busyAiRef.current = false;
      }, 150);
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        await applySmartPaste(clip);
      } else {
        showToast?.('Буфер обміну порожній', 'error');
      }
    } catch {
      showToast?.('Вставте текст у поле нижче (Ctrl+V)', 'info');
    }
  };

  const handleFieldSmartPaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    const trimmed = pasted.trim();
    if (!trimmed || trimmed.length < 16) return;
    const isMultiline = /[\r\n]/.test(pasted) && trimmed.length >= 20;
    const looksLikeBlock =
      isMultiline ||
      /(?:\+?38|8)?[\s\-()]*0\d{2}[\s\-()]*\d{3}[\s\-()]*\d{2}[\s\-()]*\d{2}/.test(pasted) ||
      /(?:відділення|поштомат|місто|отделение|нп\s*\d)/i.test(pasted);
    if (!looksLikeBlock) return;
    if (isMultiline) {
      e.preventDefault();
      applySmartPaste(pasted);
      return;
    }
    const parsed = parseSmartShippingText(pasted);
    const count = [parsed.phone, parsed.firstName || parsed.lastName, parsed.cityQuery, parsed.warehouseNumber].filter(Boolean).length;
    if (count >= 2) {
      e.preventDefault();
      applySmartPaste(pasted);
    }
  };

  const handleQuickFillGuest = () => {
    setFormData((prev) => ({
      ...prev,
      shipping_method: 'pickup',
      firstName: 'Гість',
      lastName: 'Instagram',
      phone: '+380000000000',
      city: 'Самовивіз',
      cityRef: '',
      warehouse: ''
    }));
    setNpCityQuery('Самовивіз');
    setNpWarehouseQuery('');
  };

  // External "AI -> Sale" click from a chat message bubble
  useEffect(() => {
    if (aiSeedRequest?.text && aiSeedRequest?.ts) {
      applySmartPaste(aiSeedRequest.text);
      onClearAiSeedRequest?.();
    }
  }, [aiSeedRequest?.ts]);

  const handleAddCatalogProduct = (prod) => {
    if (!prod) return;
    const finalPrice = prod.discount > 0 ? Math.round(prod.price * (1 - prod.discount / 100)) : parseFloat(prod.price || 0);
    setFormData((prev) => ({
      ...prev,
      items: [
        ...(prev.items || []),
        {
          product_id: prod.id,
          name: prod.name,
          price: finalPrice,
          quantity: 1,
          colors: [],
          item_note: '',
          is_manufactured: false
        }
      ]
    }));
    setOpenColorEditorIdx(null);
    showToast?.(`Додано: ${prod.name}`, 'success');
  };

  const handleAddManualItem = () => {
    if (!newItem.name.trim() || !newItem.price) {
      showToast?.('Введіть назву та ціну товару', 'error');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      items: [
        ...(prev.items || []),
        {
          name: newItem.name.trim(),
          quantity: Math.max(1, parseInt(newItem.quantity, 10) || 1),
          price: parseFloat(newItem.price) || 0,
          colors: Array.isArray(newItem.colors) ? [...newItem.colors] : [],
          item_note: String(newItem.item_note || '').trim(),
          is_manufactured: false
        }
      ]
    }));
    setNewItem({ name: '', quantity: '1', price: '', colors: [], item_note: '' });
    setOpenColorEditorIdx(null);
  };

  const handleDuplicateCartItem = (idx) => {
    const src = formData.items[idx];
    if (!src) return;
    const cloned = {
      ...src,
      quantity: 1,
      colors: [...(src.colors || [])],
      item_note: src.item_note || '',
      is_manufactured: false
    };
    const updated = [...formData.items];
    updated.splice(idx + 1, 0, cloned);
    setFormData({ ...formData, items: updated });
    setOpenColorEditorIdx(null);
    showToast?.('Позицію продубльовано', 'info');
  };

  const toggleItemColor = (itemIdx, colorLabel) => {
    setFormData((prev) => {
      const updated = [...(prev.items || [])];
      if (!updated[itemIdx]) return prev;
      const cur = Array.isArray(updated[itemIdx].colors) ? [...updated[itemIdx].colors] : [];
      updated[itemIdx] = {
        ...updated[itemIdx],
        colors: cur.includes(colorLabel) ? cur.filter((c) => c !== colorLabel) : [...cur, colorLabel]
      };
      return { ...prev, items: updated };
    });
  };

  const updateItemNote = (itemIdx, noteVal) => {
    setFormData((prev) => {
      const updated = [...(prev.items || [])];
      if (!updated[itemIdx]) return prev;
      updated[itemIdx] = { ...updated[itemIdx], item_note: noteVal };
      return { ...prev, items: updated };
    });
  };

  const handleRemoveItem = (idx) => {
    setFormData((prev) => ({ ...prev, items: (prev.items || []).filter((_, i) => i !== idx) }));
    if (openColorEditorIdx === idx) setOpenColorEditorIdx(null);
  };

  const handleAddConsumableToSale = (whItem) => {
    if (!whItem) return;
    setFormData((prev) => {
      const current = Array.isArray(prev.consumables) ? [...prev.consumables] : [];
      const idx = current.findIndex((c) => (c.item_id || c.itemId) === whItem.id);
      if (idx !== -1) {
        current[idx] = { ...current[idx], quantity: (Number(current[idx].quantity ?? current[idx].qty) || 1) + 1 };
      } else {
        current.push({
          item_id: whItem.id,
          name: whItem.name,
          unit: whItem.unit || 'шт.',
          quantity: 1,
          cost_unit: Number(whItem.cost_unit ?? whItem.unitCost) || 0
        });
      }
      return { ...prev, consumables: current };
    });
  };

  const handleUpdateConsumableQty = (itemId, delta) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.consumables) ? [...prev.consumables] : [];
      const idx = current.findIndex((c) => (c.item_id || c.itemId) === itemId);
      if (idx === -1) return prev;
      const nextQty = (Number(current[idx].quantity ?? current[idx].qty) || 1) + delta;
      if (nextQty <= 0) current.splice(idx, 1);
      else current[idx] = { ...current[idx], quantity: nextQty };
      return { ...prev, consumables: current };
    });
  };

  const applyTemplate = (tpl) => {
    const res = applyTemplateToFormData(formData, tpl, {
      resetFirst: false,
      currentCityQuery: npCityQuery,
      currentWarehouseQuery: npWarehouseQuery
    });
    setActiveTemplateId(tpl.id);
    setFormData({ ...res.formData, source: 'instagram' });
    setNpCityQuery(res.npCityQuery);
    setNpWarehouseQuery(res.npWarehouseQuery);
    showToast?.(`Шаблон «${tpl.name}» застосовано`, 'success');
  };

  const applyPrepaymentPreset = (prepayVal) => {
    const total = effectiveTotal;
    const prepay = Math.min(total, Math.max(0, prepayVal));
    const cod = Math.max(0, Math.round(total - prepay));
    setFormData((prev) => ({
      ...prev,
      is_cod: prepayVal === 0 ? true : cod > 0,
      prepayment_amount: prepay > 0 ? String(prepay) : '',
      cod_amount: String(cod),
      payment_status: prepayVal === 0 ? 'pending' : (cod > 0 ? 'partially_paid' : 'paid')
    }));
  };

  const adjustAdRevenue = async (adId, amountChange) => {
    if (!adId || !supabase) return;
    try {
      const { data } = await supabase.from('advertisements').select('revenue').eq('id', adId).single();
      if (!data) return;
      await supabase
        .from('advertisements')
        .update({ revenue: parseFloat(data.revenue || 0) + amountChange })
        .eq('id', adId);
    } catch {}
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();

    // Auto-include pending manual item if user typed it and forgot "+ Додати"
    const finalItems = pendingManualItem
      ? [...(formData.items || []), pendingManualItem]
      : [...(formData.items || [])];

    const finalCartTotal = finalItems.reduce(
      (sum, it) => sum + ((parseFloat(it.price) || 0) * (parseInt(it.quantity, 10) || 1)),
      0
    );
    const finalTotal = parseFloat(formData.total) || finalCartTotal;

    if (finalItems.length === 0 && !finalTotal) {
      showToast?.('Додайте хоча б один товар або введіть загальну суму', 'error');
      return;
    }

    if (demoMode && !allowDemoDbSave) {
      showToast?.('Увімкнено демо-режим: підтвердьте чекбокс для створення реального запису', 'error');
      return;
    }

    if (!supabase) {
      showToast?.('Supabase не підключено', 'error');
      return;
    }

    setSaving(true);
    try {
      const orderNumber = `MAN-INSTAGRAM-${Math.floor(100000 + Math.random() * 900000)}`;
      const finalCity = formData.shipping_method === 'pickup'
        ? 'Самовивіз'
        : (formData.city || npCityQuery || '').trim();
      const finalWarehouse = formData.shipping_method === 'pickup'
        ? ''
        : (formData.warehouse || npWarehouseQuery || '').trim();
      const nextConsumables = Array.isArray(formData.consumables) ? formData.consumables : [];
      const igUsernameClean = String(context?.username || '').replace(/^@/, '').trim();
      const attributedAdId = formData.sold_via_ad && formData.attributed_ad_id && !String(formData.attributed_ad_id).startsWith('header-')
        ? formData.attributed_ad_id
        : null;

      const saleData = {
        total: finalTotal,
        status: formData.status || 'new',
        payment_status: formData.payment_status || 'pending',
        shipping_method: formData.shipping_method || (finalCity && finalCity !== 'Самовивіз' ? 'nova_poshta' : 'pickup'),
        source: 'instagram',
        order_number: orderNumber,
        shipping_details: {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          phone: formData.phone.trim(),
          city: finalCity,
          cityRef: formData.shipping_method === 'nova_poshta' ? (formData.cityRef || '') : '',
          warehouse: finalWarehouse,
          items: finalItems,
          consumables: nextConsumables,
          is_cod: Boolean(formData.is_cod),
          prepayment_amount: formData.prepayment_amount ? (parseFloat(formData.prepayment_amount) || 0) : 0,
          cod_amount: formData.is_cod ? (parseFloat(formData.cod_amount) || 0) : 0,
          notes: String(formData.notes || '').trim(),
          is_priority: Boolean(formData.is_priority),
          due_date: formData.due_date || '',
          due_days: formData.due_date ? (Number(formData.due_days) || 1) : 1,
          sold_via_ad: Boolean(formData.sold_via_ad),
          attributed_ad_id: attributedAdId,
          ig_username: igUsernameClean,
          ig_user_id: context?.userId || '',
          ig_conversation_id: context?.conversationId || '',
          ig_comment_id: context?.commentId || '',
          ig_media_id: context?.mediaId || '',
          ig_source_type: context?.type || 'dm'
        }
      };

      const { data, error } = await supabase
        .from('orders')
        .insert([saleData])
        .select('*')
        .single();

      if (error) throw error;

      const shortOrderLabel = orderNumber.replace(/^MAN-[A-Z]+-/, '#');
      const fullClientLabel = `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim();

      if (formData.status === 'completed' && attributedAdId) {
        await adjustAdRevenue(attributedAdId, finalTotal);
      }
      if (nextConsumables.length > 0) {
        await applyOrderConsumablesDiff(supabase, shortOrderLabel, fullClientLabel, [], nextConsumables);
      }

      setCreatedOrder(data);
      onOrderCreated?.(data);
      showToast?.(`Продаж ${shortOrderLabel} додано успішно`, 'success');

      setFormData({ ...EMPTY_SALE_FORM, source: 'instagram' });
      setNewItem({ name: '', quantity: '1', price: '', colors: [], item_note: '' });
      setActiveTemplateId(null);
      setNpCityQuery('');
      setNpWarehouseQuery('');
      setAllowDemoDbSave(false);
    } catch (err) {
      console.error('Quick Instagram sale error:', err);
      showToast?.(`Помилка при збереженні: ${err?.message || 'невідома помилка'}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const totalItemsQty = (formData.items || []).reduce((acc, i) => acc + (parseInt(i.quantity, 10) || 1), 0);
  const needsRecipientFill = !formData.phone && !formData.firstName && formData.shipping_method !== 'pickup';

  const panelInner = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--color-paper)' }}>
      {/* STICKY HEADER (matching SalesDashboard command header) */}
      <div
        style={{
          padding: '10px 12px',
          borderBottom: '1px solid var(--color-rule)',
          background: 'var(--color-paper-2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 9,
              background: 'var(--color-accent-soft)',
              border: '1px solid var(--color-accent-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent)',
              flexShrink: 0
            }}
          >
            <ShoppingBag size={14} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <h3 className="dusk-heading" style={{ fontSize: 14.5, margin: 0, whiteSpace: 'nowrap' }}>
                Новий продаж
              </h3>
              {formData.is_priority && (
                <span className="dusk-badge dusk-badge--apricot" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                  Термінове
                </span>
              )}
            </div>
            {context?.username && (
              <div style={{ fontSize: 11, color: 'var(--color-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                @{String(context.username).replace(/^@/, '')} · {context.type === 'comment' ? 'з коментаря' : 'з Direct'}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setFormData((p) => ({ ...p, is_priority: !p.is_priority }))}
            className={`dusk-facet-pill ${formData.is_priority ? 'active-apricot' : ''}`}
            style={{ height: 28, padding: '0 8px', fontSize: 11 }}
            title="Позначити як термінове / пріоритетне"
          >
            <Star
              size={11}
              fill={formData.is_priority ? 'var(--color-accent-2)' : 'transparent'}
              style={{ color: 'var(--color-accent-2)' }}
            />
            <span>Пріоритет</span>
          </button>
          {(isMobile || onClose) && (
            <button
              type="button"
              className="dusk-btn dusk-btn--ghost dusk-btn--sm"
              onClick={onClose}
              style={{ width: 28, height: 28, padding: 0 }}
              title="Закрити"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* SCROLLABLE BODY */}
      <form
        id="ig-quick-sale-form"
        onSubmit={handleSubmit}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}
      >
        {!context ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--color-muted)', fontSize: 12.5, lineHeight: 1.5 }}>
            Оберіть переписку або коментар, щоб миттєво оформити замовлення для цього клієнта.
          </div>
        ) : (
          <>
            {/* Success Banner */}
            <AnimatePresence initial={false}>
              {createdOrder && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  style={{ overflow: 'hidden', flexShrink: 0 }}
                >
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      background: 'var(--color-accent-soft)',
                      border: '1px solid var(--color-accent-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--color-accent)' }}>
                      <CheckCircle2 size={14} />
                      <span className="dusk-num">
                        Створено {String(createdOrder.order_number || '').replace(/^MAN-INSTAGRAM-/, '#')} · {Math.round(Number(createdOrder.total) || 0)} ₴
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                        onClick={() => onOpenOrderInSales?.(createdOrder)}
                        style={{ height: 26, fontSize: 11 }}
                      >
                        <ExternalLink size={11} /> У Продажі
                      </button>
                      {onInsertConfirmation && (
                        <button
                          type="button"
                          className="dusk-btn dusk-btn--primary dusk-btn--sm"
                          onClick={() => onInsertConfirmation(buildOrderSummaryMessage(createdOrder))}
                          style={{ height: 26, fontSize: 11 }}
                        >
                          <MessageSquare size={11} /> Підтвердження в чат
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Linked existing orders */}
            {linkedOrders.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flexShrink: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-muted)' }}>
                  Пов’язані замовлення ({linkedOrders.length})
                </div>
                {linkedOrders.map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => onOpenOrderInSales?.(ord)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 9px',
                      borderRadius: 9,
                      background: 'var(--color-paper-2)',
                      border: '1px solid var(--color-rule)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      color: 'var(--color-ink)'
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="dusk-num" style={{ fontSize: 11.5, fontWeight: 600 }}>
                        {String(ord.order_number || '').replace(/^MAN-[A-Z]+-/, '#')}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--color-muted)' }}>
                        {STATUS_META[ord.status]?.label || ord.status}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span className="dusk-num" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-accent)' }}>
                        {Math.round(Number(ord.total) || 0)} ₴
                      </span>
                      <ExternalLink size={11} style={{ color: 'var(--color-muted)' }} />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Quick Sale Templates Strip */}
            {saleTemplates.length > 0 && (
              <div className="hide-scrollbar" style={{ display: 'flex', alignItems: 'center', gap: 5, overflowX: 'auto', flexWrap: 'nowrap', flexShrink: 0 }}>
                <span style={{ fontSize: 11, color: 'var(--color-muted)', display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                  <Bookmark size={11} style={{ color: 'var(--color-accent)' }} />
                  Шаблони:
                </span>
                {saleTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`dusk-facet-pill ${activeTemplateId === tpl.id ? 'active' : ''}`}
                    style={{ height: 24, fontSize: 11, padding: '0 8px', flexShrink: 0 }}
                  >
                    {tpl.name}
                  </button>
                ))}
                {activeTemplate && (
                  <span style={{ fontSize: 10, color: 'var(--color-accent)', flexShrink: 0 }}>✓</span>
                )}
              </div>
            )}

            {/* ============ 1. ITEMS IN ORDER (SalesDashboard parity) ============ */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <ShoppingBag size={13} style={{ color: 'var(--color-accent)' }} />
                  <span>1. Вироби</span>
                </span>
                <div className="dusk-segmented" style={{ padding: 2 }}>
                  <button
                    type="button"
                    onClick={() => setItemTab('catalog')}
                    className={`dusk-segmented__item ${itemTab === 'catalog' ? 'active' : ''}`}
                    style={{ height: 24, fontSize: 11, padding: '0 8px' }}
                  >
                    З каталогу ({products.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemTab('manual')}
                    className={`dusk-segmented__item ${itemTab === 'manual' ? 'active' : ''}`}
                    style={{ height: 24, fontSize: 11, padding: '0 8px' }}
                  >
                    + Свій виріб
                  </button>
                </div>
              </div>

              {itemTab === 'catalog' ? (
                <div
                  ref={catalogPickerRef}
                  style={{
                    background: 'var(--color-paper-2)',
                    border: catalogDropdownOpen ? '1px solid var(--color-accent-border)' : '1px solid var(--color-rule)',
                    borderRadius: 12,
                    padding: 9,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7
                  }}
                >
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                      <Search size={13} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: catalogDropdownOpen ? 'var(--color-accent)' : 'var(--color-muted)' }} />
                      <input
                        type="text"
                        placeholder="Натисніть для пошуку та вибору фігурки…"
                        value={catalogSearchQuery}
                        onFocus={() => setCatalogDropdownOpen(true)}
                        onClick={() => setCatalogDropdownOpen(true)}
                        onChange={(e) => {
                          setCatalogSearchQuery(e.target.value);
                          if (!catalogDropdownOpen) setCatalogDropdownOpen(true);
                        }}
                        className="dusk-input"
                        style={{ height: 32, paddingLeft: 28, paddingRight: catalogSearchQuery ? 24 : 9, fontSize: 12, borderRadius: 8 }}
                      />
                      {catalogSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setCatalogSearchQuery('')}
                          style={{ position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--color-muted)', cursor: 'pointer', padding: 0 }}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                    {catalogDropdownOpen && (
                      <button
                        type="button"
                        onClick={() => setCatalogDropdownOpen(false)}
                        className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                        style={{ height: 32, padding: '0 8px', fontSize: 11 }}
                      >
                        <ChevronUp size={12} />
                        <span>Згорнути</span>
                      </button>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {catalogDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}
                      >
                        {catalogCategories.length > 2 && (
                          <div className="hide-scrollbar" style={{ display: 'flex', gap: 4, overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: 2 }}>
                            {catalogCategories.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setCatalogCategoryFilter(cat)}
                                className={`dusk-facet-pill ${catalogCategoryFilter === cat ? 'active' : ''}`}
                                style={{ padding: '3px 8px', fontSize: 10.5, flexShrink: 0 }}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                        )}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 200, overflowY: 'auto', paddingRight: 2 }}>
                          {filteredCatalogProducts.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '12px 6px', fontSize: 11.5, color: 'var(--color-muted)' }}>
                              Нічого не знайдено. Перемкніть на «+ Свій виріб».
                            </div>
                          ) : (
                            filteredCatalogProducts.map((prod) => {
                              const finalPrice = prod.discount > 0 ? Math.round(prod.price * (1 - prod.discount / 100)) : prod.price;
                              const inCartCount = (formData.items || [])
                                .filter((i) => i.product_id === prod.id || i.name === prod.name)
                                .reduce((s, i) => s + (parseInt(i.quantity, 10) || 1), 0);
                              return (
                                <button
                                  key={prod.id}
                                  type="button"
                                  onClick={() => handleAddCatalogProduct(prod)}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    width: '100%',
                                    minWidth: 0,
                                    minHeight: 42,
                                    padding: '5px 8px',
                                    borderRadius: 9,
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    background: inCartCount > 0 ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                                    border: inCartCount > 0 ? '1px solid var(--color-accent-border)' : '1px solid var(--color-rule)',
                                    color: 'var(--color-ink)'
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                                    {prod.image_url ? (
                                      <img src={prod.image_url} alt="" style={{ width: 30, height: 30, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }} />
                                    ) : (
                                      <div style={{ width: 30, height: 30, borderRadius: 6, background: 'var(--color-paper-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <ShoppingBag size={12} style={{ color: 'var(--color-muted)' }} />
                                      </div>
                                    )}
                                    <div style={{ overflow: 'hidden', flex: 1 }}>
                                      <div style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {prod.name}
                                      </div>
                                      <div className="dusk-num" style={{ fontSize: 10.5, color: 'var(--color-muted)' }}>
                                        <strong style={{ color: 'var(--color-ink-2)' }}>{finalPrice} ₴</strong>
                                        {inCartCount > 0 && <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}> · у кошику: {inCartCount}</span>}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    style={{
                                      width: 22,
                                      height: 22,
                                      borderRadius: 6,
                                      background: inCartCount > 0 ? 'var(--color-accent)' : 'oklch(100% 0 0 / 0.06)',
                                      color: inCartCount > 0 ? 'var(--color-accent-ink)' : 'var(--color-ink)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: 13,
                                      fontWeight: 600,
                                      flexShrink: 0
                                    }}
                                  >
                                    +
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div
                  style={{
                    background: 'var(--color-paper-2)',
                    border: pendingManualItem ? '1px solid var(--color-accent-2-border)' : '1px solid var(--color-rule)',
                    borderRadius: 12,
                    padding: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 54px 78px', gap: 6 }}>
                    <input
                      type="text"
                      placeholder="Назва індивідуального виробу…"
                      value={newItem.name}
                      onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                      className="dusk-input"
                      style={{ height: 32, fontSize: 12 }}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="К-сть"
                      value={newItem.quantity}
                      onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value.replace(/\D/g, '') })}
                      className="dusk-input dusk-num"
                      style={{ height: 32, fontSize: 12, textAlign: 'center', padding: '0 4px' }}
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Ціна (₴)"
                      value={newItem.price}
                      onChange={(e) => setNewItem({ ...newItem, price: e.target.value.replace(/[^0-9.]/g, '') })}
                      className="dusk-input dusk-num"
                      style={{ height: 32, fontSize: 12, textAlign: 'center', padding: '0 6px' }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      placeholder="Колір або уточнення (необов'язково)…"
                      value={newItem.item_note}
                      onChange={(e) => setNewItem({ ...newItem, item_note: e.target.value })}
                      className="dusk-input"
                      style={{ height: 32, fontSize: 12, flex: 1, minWidth: 0 }}
                    />
                    <button
                      type="button"
                      onClick={handleAddManualItem}
                      className="dusk-btn dusk-btn--primary dusk-btn--sm"
                      style={{ height: 32, padding: '0 11px' }}
                    >
                      <Plus size={13} />
                      <span>Додати</span>
                    </button>
                  </div>
                  {pendingManualItem && (
                    <div className="dusk-num" style={{ fontSize: 10.5, color: 'var(--color-accent-2)' }}>
                      Позиція врахована ({Math.round(pendingManualItem.price * pendingManualItem.quantity)} ₴) — натисніть «Додати» для вибору кольору або одразу створюйте замовлення.
                    </div>
                  )}
                </div>
              )}

              {/* Active Cart Items */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-ink-2)' }}>
                    Кошик замовлення ({totalItemsQty} шт.)
                  </span>
                  {formData.items.length > 0 && (
                    <span className="dusk-num" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-accent)' }}>
                      Разом: {cartTotal.toLocaleString('uk-UA')} ₴
                    </span>
                  )}
                </div>

                {formData.items.length === 0 ? (
                  !pendingManualItem && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--color-paper-2)',
                        border: '1px dashed var(--color-rule)',
                        textAlign: 'center',
                        color: 'var(--color-muted)',
                        fontSize: 11.5
                      }}
                    >
                      Оберіть товар вище або додайте свій виріб
                    </div>
                  )
                ) : (
                  formData.items.map((item, idx) => {
                    const itemColors = Array.isArray(item.colors) ? item.colors : [];
                    const isColorOpen = openColorEditorIdx === idx;
                    return (
                      <div
                        key={idx}
                        style={{
                          background: 'var(--color-paper-2)',
                          border: isColorOpen ? '1px solid var(--color-accent-border)' : '1px solid var(--color-rule)',
                          borderRadius: 11,
                          padding: '8px 10px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6
                        }}
                      >
                        {/* Row 1 */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                          <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--color-ink)', flex: '1 1 110px', minWidth: 0 }}>
                            {idx + 1}. {item.name}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', background: 'var(--color-paper)', border: '1px solid var(--color-rule)', borderRadius: 7, height: 26, overflow: 'hidden' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...formData.items];
                                  if (updated[idx].quantity > 1) {
                                    updated[idx].quantity -= 1;
                                    setFormData({ ...formData, items: updated });
                                  } else {
                                    handleRemoveItem(idx);
                                  }
                                }}
                                style={{ width: 22, height: '100%', border: 'none', background: 'transparent', color: 'var(--color-muted)', cursor: 'pointer', fontWeight: 600 }}
                              >
                                −
                              </button>
                              <span className="dusk-num" style={{ minWidth: 20, textAlign: 'center', color: 'var(--color-ink)', fontSize: 11.5, fontWeight: 600 }}>
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...formData.items];
                                  updated[idx].quantity += 1;
                                  setFormData({ ...formData, items: updated });
                                }}
                                style={{ width: 22, height: '100%', border: 'none', background: 'transparent', color: 'var(--color-accent)', cursor: 'pointer', fontWeight: 600 }}
                              >
                                +
                              </button>
                            </div>

                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2, background: 'var(--color-paper)', border: '1px solid var(--color-rule)', borderRadius: 7, height: 26, padding: '0 6px' }}>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.price}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/[^0-9.]/g, '');
                                  const updated = [...formData.items];
                                  updated[idx].price = val === '' ? 0 : (parseFloat(val) || 0);
                                  setFormData({ ...formData, items: updated });
                                }}
                                className="dusk-num"
                                style={{ width: 38, height: '100%', border: 'none', background: 'transparent', color: 'var(--color-ink)', fontSize: 11.5, fontWeight: 600, textAlign: 'right', padding: 0, outline: 'none' }}
                              />
                              <span style={{ fontSize: 10.5, color: 'var(--color-muted)' }}>₴</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDuplicateCartItem(idx)}
                              className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                              style={{ height: 26, padding: '0 7px', fontSize: 10.5, borderRadius: 7 }}
                              title="Додати ще одну таку ж модель іншого кольору"
                            >
                              <Copy size={10} />
                              <span>+Колір</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              className="dusk-btn dusk-btn--danger dusk-btn--sm"
                              style={{ height: 26, width: 26, padding: 0, borderRadius: 7 }}
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>

                        {/* Row 2: Color toggle, chips & inline note */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setOpenColorEditorIdx(isColorOpen ? null : idx)}
                            className={`dusk-facet-pill ${isColorOpen ? 'active' : ''}`}
                            style={{ padding: '2px 8px', fontSize: 10.5 }}
                          >
                            <Palette size={10} />
                            <span>{isColorOpen ? 'Згорнути' : 'Обрати колір'}</span>
                          </button>

                          {itemColors.map((cName, cIdx) => {
                            const cMeta = getColorMeta(cName);
                            return (
                              <span
                                key={cIdx}
                                onClick={() => toggleItemColor(idx, cName)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  cursor: 'pointer',
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  fontSize: 10.5,
                                  background: 'var(--color-paper)',
                                  color: 'var(--color-ink)',
                                  border: '1px solid var(--color-rule)'
                                }}
                              >
                                <span style={{ width: 7, height: 7, borderRadius: '50%', background: cMeta.gradient || cMeta.hex, border: `1px solid ${cMeta.border || 'rgba(255,255,255,0.2)'}` }} />
                                <span>{cMeta.label}</span>
                                <span style={{ opacity: 0.6, fontSize: 9 }}>✕</span>
                              </span>
                            );
                          })}

                          <input
                            type="text"
                            placeholder="Уточнення (напр. тіло чорне)…"
                            value={item.item_note || ''}
                            onChange={(e) => updateItemNote(idx, e.target.value)}
                            className="dusk-input"
                            style={{ flex: '1 1 120px', minWidth: 100, height: 24, fontSize: 11, padding: '0 7px', borderRadius: 6 }}
                          />
                        </div>

                        <AnimatePresence initial={false}>
                          {isColorOpen && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.16 }}
                              style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6, borderTop: '1px solid var(--color-rule)' }}
                            >
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {FILAMENT_COLORS.map((fc) => {
                                  const selected = itemColors.includes(fc.label);
                                  return (
                                    <button
                                      key={fc.id}
                                      type="button"
                                      onClick={() => toggleItemColor(idx, fc.label)}
                                      className={`dusk-facet-pill ${selected ? 'active' : ''}`}
                                      style={{ padding: '3px 7px', fontSize: 10.5 }}
                                    >
                                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: fc.gradient || fc.hex, border: `1px solid ${fc.border || 'rgba(255,255,255,0.25)'}` }} />
                                      <span>{fc.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {QUICK_ITEM_TAGS.map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => updateItemNote(idx, item.item_note ? `${item.item_note}, ${tag}` : tag)}
                                    className="dusk-facet-pill"
                                    style={{ fontSize: 10, padding: '2px 6px' }}
                                  >
                                    + {tag}
                                  </button>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* ============ 1.5 WAREHOUSE CONSUMABLES ============ */}
            <div
              ref={warehousePickerRef}
              style={{
                background: 'var(--color-paper-2)',
                border: warehouseDropdownOpen ? '1px solid var(--color-accent-border)' : '1px solid var(--color-rule)',
                borderRadius: 12,
                padding: '9px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                flexShrink: 0
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 600, color: 'var(--color-ink)' }}>
                  <Package size={12} style={{ color: 'var(--color-accent)' }} />
                  <span>Списання зі складу</span>
                </span>
                {Array.isArray(formData.consumables) && formData.consumables.length > 0 && (
                  <span className="dusk-num" style={{ fontSize: 10.5, color: 'var(--color-muted)' }}>
                    Собівартість: <strong style={{ color: 'var(--color-ink-2)' }}>
                      {formData.consumables.reduce((acc, c) => acc + (Number(c.quantity ?? c.qty) || 0) * (Number(c.cost_unit ?? c.unitCost) || 0), 0).toFixed(1)} ₴
                    </strong>
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                  <Search size={12} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: warehouseDropdownOpen ? 'var(--color-accent)' : 'var(--color-muted)' }} />
                  <input
                    type="text"
                    placeholder="Коробка, цукерка, пакет…"
                    value={warehouseSearchQuery}
                    onFocus={() => setWarehouseDropdownOpen(true)}
                    onClick={() => setWarehouseDropdownOpen(true)}
                    onChange={(e) => {
                      setWarehouseSearchQuery(e.target.value);
                      if (!warehouseDropdownOpen) setWarehouseDropdownOpen(true);
                    }}
                    className="dusk-input"
                    style={{ height: 30, paddingLeft: 27, paddingRight: warehouseSearchQuery ? 24 : 9, fontSize: 11.5, borderRadius: 8 }}
                  />
                  {warehouseSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setWarehouseSearchQuery('')}
                      style={{ position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--color-muted)', cursor: 'pointer', padding: 0 }}
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
                {warehouseDropdownOpen && (
                  <button
                    type="button"
                    onClick={() => setWarehouseDropdownOpen(false)}
                    className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                    style={{ height: 30, padding: '0 8px', fontSize: 11 }}
                  >
                    <ChevronUp size={12} />
                  </button>
                )}
              </div>

              <AnimatePresence initial={false}>
                {warehouseDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16 }}
                    style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 6 }}
                  >
                    <div className="hide-scrollbar" style={{ display: 'flex', gap: 4, overflowX: 'auto', flexWrap: 'nowrap' }}>
                      {WAREHOUSE_CATS.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setWarehouseCategoryFilter(cat.id)}
                          className={`dusk-facet-pill ${warehouseCategoryFilter === cat.id ? 'active' : ''}`}
                          style={{ padding: '2px 8px', fontSize: 10.5, flexShrink: 0 }}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 145, overflowY: 'auto' }}>
                      {filteredWarehouseItems.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: 10, fontSize: 11, color: 'var(--color-muted)' }}>
                          Матеріалів не знайдено.
                        </div>
                      ) : (
                        filteredWarehouseItems.map((wItem) => {
                          const existing = (formData.consumables || []).find((c) => (c.item_id || c.itemId) === wItem.id);
                          const qtyInStock = Number(wItem.quantity ?? wItem.stock ?? 0);
                          const minQty = Number(wItem.min_quantity ?? wItem.minStock ?? 0);
                          const unitCost = Number(wItem.cost_unit ?? wItem.unitCost ?? 0);
                          const isLow = qtyInStock <= minQty;
                          const addedQty = existing ? Number(existing.quantity ?? existing.qty ?? 1) : 0;

                          return (
                            <button
                              key={wItem.id}
                              type="button"
                              onClick={() => handleAddConsumableToSale(wItem)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                                padding: '5px 8px',
                                borderRadius: 8,
                                cursor: 'pointer',
                                textAlign: 'left',
                                background: existing ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                                border: existing ? '1px solid var(--color-accent-border)' : '1px solid var(--color-rule)',
                                color: 'var(--color-ink)'
                              }}
                            >
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: 11.5, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {wItem.name}
                                </div>
                                <div className="dusk-num" style={{ fontSize: 10.5, color: 'var(--color-muted)' }}>
                                  <span style={{ color: isLow ? 'var(--color-accent-2)' : 'var(--color-ink-2)' }}>{qtyInStock} {wItem.unit || 'шт.'}</span>
                                  {unitCost > 0 && <span> · {unitCost} ₴</span>}
                                  {addedQty > 0 && <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}> · спис: {addedQty}</span>}
                                </div>
                              </div>
                              <span style={{ width: 20, height: 20, borderRadius: 6, background: existing ? 'var(--color-accent)' : 'oklch(100% 0 0 / 0.06)', color: existing ? 'var(--color-accent-ink)' : 'var(--color-ink)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>+</span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {Array.isArray(formData.consumables) && formData.consumables.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, paddingTop: 5, borderTop: '1px solid var(--color-rule)' }}>
                  {formData.consumables.map((c) => {
                    const cId = c.item_id || c.itemId;
                    const cQty = Number(c.quantity ?? c.qty ?? 1);
                    return (
                      <div
                        key={cId}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          background: 'var(--color-paper)',
                          border: '1px solid var(--color-accent-border)',
                          borderRadius: 7,
                          padding: '2px 5px 2px 7px',
                          fontSize: 11
                        }}
                      >
                        <span style={{ color: 'var(--color-ink)', fontWeight: 500 }}>{c.name}</span>
                        <button type="button" onClick={() => handleUpdateConsumableQty(cId, -1)} style={{ border: 'none', background: 'transparent', color: 'var(--color-muted)', cursor: 'pointer' }}>−</button>
                        <span className="dusk-num" style={{ color: 'var(--color-accent)', fontWeight: 600 }}>{cQty}</span>
                        <button type="button" onClick={() => handleUpdateConsumableQty(cId, 1)} style={{ border: 'none', background: 'transparent', color: 'var(--color-muted)', cursor: 'pointer' }}>+</button>
                        <button type="button" onClick={() => handleUpdateConsumableQty(cId, -cQty)} style={{ border: 'none', background: 'transparent', color: 'var(--color-muted)', cursor: 'pointer', display: 'inline-flex' }}>
                          <X size={11} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ============ 2. RECIPIENT & SMART PASTE ============ */}
            <div
              style={{
                background: 'var(--color-paper-2)',
                border: needsRecipientFill ? '1px solid var(--color-accent-2-border)' : '1px solid var(--color-rule)',
                borderRadius: 12,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                flexShrink: 0
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)' }}>
                  2. Отримувач та доставка
                </span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => applySmartPaste(context.rawMessagesText || context.text)}
                    disabled={aiParsing || !(context.rawMessagesText || context.text)}
                    className="dusk-facet-pill active"
                    style={{ padding: '3px 8px', fontSize: 10.5 }}
                    title="Розпізнати реквізити прямо з переписки Instagram через Gemini ШІ"
                  >
                    {aiParsing ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                    <span>З чату</span>
                    <span style={{ fontSize: 9, fontWeight: 700, padding: '0 4px', borderRadius: 999, background: 'var(--color-accent)', color: 'var(--color-accent-ink)' }}>AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    disabled={aiParsing}
                    className="dusk-facet-pill"
                    style={{ padding: '3px 7px', fontSize: 10.5 }}
                    title="Вставити з буфера обміну"
                  >
                    <ClipboardPaste size={11} />
                    <span>Буфер</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickFillGuest}
                    className="dusk-facet-pill"
                    style={{ padding: '3px 7px', fontSize: 10.5 }}
                  >
                    <span>Гість</span>
                  </button>
                </div>
              </div>

              {/* 1-line dashed Smart Paste */}
              <div style={{ display: 'flex', gap: 5 }}>
                <textarea
                  rows={1}
                  disabled={aiParsing}
                  placeholder="Вставте повідомлення клієнта — ШІ (Gemini) розбере…"
                  value={smartPasteText}
                  onPaste={(e) => {
                    const pasted = e.clipboardData?.getData('text');
                    if (pasted && pasted.trim().length > 5) {
                      e.preventDefault();
                      setSmartPasteText(pasted);
                      applySmartPaste(pasted);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (smartPasteText.trim()) applySmartPaste(smartPasteText);
                    }
                  }}
                  onChange={(e) => setSmartPasteText(e.target.value)}
                  className="dusk-input"
                  style={{ height: 30, minHeight: 30, resize: 'none', overflow: 'hidden', lineHeight: '18px', padding: '5px 8px', fontSize: 11.5, flex: 1, minWidth: 0, borderStyle: 'dashed' }}
                />
                {smartPasteText && (
                  <button
                    type="button"
                    disabled={aiParsing}
                    onClick={() => applySmartPaste(smartPasteText)}
                    className="dusk-btn dusk-btn--primary dusk-btn--sm"
                    style={{ height: 30, padding: '0 9px', fontSize: 11 }}
                  >
                    {aiParsing ? <Loader2 size={11} className="animate-spin" /> : 'Ок'}
                  </button>
                )}
              </div>

              {/* Delivery Method Segmented Bar */}
              <div className="dusk-segmented" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {[
                  { id: 'nova_poshta', label: 'Нова Пошта' },
                  { id: 'ukrposhta', label: 'Укрпошта' },
                  { id: 'pickup', label: 'Самовивіз' }
                ].map((dm) => (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => {
                      const isPick = dm.id === 'pickup';
                      setFormData((prev) => ({
                        ...prev,
                        shipping_method: dm.id,
                        city: isPick ? 'Самовивіз' : (prev.city === 'Самовивіз' ? '' : prev.city),
                        cityRef: dm.id === 'nova_poshta' ? prev.cityRef : '',
                        warehouse: isPick ? '' : prev.warehouse
                      }));
                      if (isPick) {
                        setNpCityQuery('Самовивіз');
                        setNpWarehouseQuery('');
                      } else if (npCityQuery === 'Самовивіз') {
                        setNpCityQuery('');
                      }
                    }}
                    className={`dusk-segmented__item ${formData.shipping_method === dm.id ? 'active' : ''}`}
                    style={{ height: 26, fontSize: 11, padding: '0 4px' }}
                  >
                    {dm.label}
                  </button>
                ))}
              </div>

              {/* Labeled Phone / FirstName / LastName */}
              <div>
                <label style={{ fontSize: 10.5, color: 'var(--color-muted)', display: 'block', marginBottom: 3 }}>Телефон</label>
                <input
                  type="tel"
                  placeholder="+380…"
                  value={formData.phone}
                  onPaste={handleFieldSmartPaste}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="dusk-input dusk-mono"
                  style={{ height: 32, fontSize: 12 }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <div>
                  <label style={{ fontSize: 10.5, color: 'var(--color-muted)', display: 'block', marginBottom: 3 }}>Ім’я</label>
                  <input
                    type="text"
                    placeholder="Дмитро"
                    value={formData.firstName}
                    onPaste={handleFieldSmartPaste}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className="dusk-input"
                    style={{ height: 32, fontSize: 12 }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 10.5, color: 'var(--color-muted)', display: 'block', marginBottom: 3 }}>Прізвище</label>
                  <input
                    type="text"
                    placeholder="Коваленко"
                    value={formData.lastName}
                    onPaste={handleFieldSmartPaste}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    className="dusk-input"
                    style={{ height: 32, fontSize: 12 }}
                  />
                </div>
              </div>

              {/* Repeat Customer Banner */}
              {matchingCustomers.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, background: 'var(--color-accent-soft)', padding: '6px 9px', borderRadius: 9, border: '1px solid var(--color-accent-border)' }}>
                  <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--color-accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <UserCheck size={11} /> Постійний клієнт (1 клік):
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {matchingCustomers.map((mc, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            firstName: mc.firstName,
                            lastName: mc.lastName,
                            phone: mc.phone,
                            city: mc.city || prev.city,
                            cityRef: mc.cityRef || prev.cityRef,
                            warehouse: mc.warehouse || prev.warehouse
                          }));
                          if (mc.city) setNpCityQuery(mc.city);
                          if (mc.warehouse) setNpWarehouseQuery(mc.warehouse);
                          showToast?.(`Підтягнуто: ${mc.firstName} ${mc.lastName}`, 'success');
                        }}
                        className="dusk-facet-pill"
                        style={{ background: 'var(--color-paper)', fontSize: 10.5, padding: '2px 7px' }}
                      >
                        {mc.firstName} {mc.lastName} · {mc.phone}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* City & Warehouse Autocomplete */}
              {formData.shipping_method !== 'pickup' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div style={{ position: 'relative' }}>
                    <label style={{ fontSize: 10.5, color: 'var(--color-muted)', display: 'block', marginBottom: 3 }}>Місто</label>
                    <input
                      type="text"
                      autoComplete="new-password"
                      placeholder="Київ, Львів, Дніпро…"
                      value={npCityQuery}
                      onPaste={handleFieldSmartPaste}
                      onChange={(e) => {
                        setNpCityQuery(e.target.value);
                        setFormData((prev) => ({ ...prev, city: e.target.value, cityRef: '' }));
                        setNpShowCities(true);
                      }}
                      onFocus={() => npCities.length > 0 && setNpShowCities(true)}
                      onBlur={() => setTimeout(() => setNpShowCities(false), 200)}
                      className="dusk-input"
                      style={{ height: 32, fontSize: 12 }}
                    />
                    {npLoadingCities && <Loader2 size={12} className="animate-spin" style={{ position: 'absolute', right: 9, bottom: 10, color: 'var(--color-accent)' }} />}
                    <AnimatePresence>
                      {formData.shipping_method === 'nova_poshta' && npShowCities && npCities.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: 'var(--color-paper-2)', borderRadius: 10, border: '1px solid var(--color-rule)', marginTop: 4, maxHeight: 165, overflowY: 'auto', boxShadow: '0 12px 32px rgba(0,0,0,0.45)', padding: 4 }}
                        >
                          {npCities.map((city) => (
                            <button
                              key={city.Ref}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, city: city.Description, cityRef: city.Ref, warehouse: '' }));
                                setNpCityQuery(city.Description);
                                setNpShowCities(false);
                                setNpWarehouseQuery('');
                                setNpShowWarehouses(true);
                              }}
                              style={{ width: '100%', padding: '6px 9px', textAlign: 'left', background: 'transparent', border: 'none', color: 'var(--color-ink)', fontSize: 11.5, borderRadius: 7, cursor: 'pointer' }}
                            >
                              {city.Description} <span style={{ color: 'var(--color-muted)', fontSize: 10.5 }}>({city.AreaDescription})</span>
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div style={{ position: 'relative' }}>
                    <label style={{ fontSize: 10.5, color: 'var(--color-muted)', display: 'block', marginBottom: 3 }}>
                      Відділення / поштомат
                      {formData.cityRef && (
                        <span className="dusk-num" style={{ color: 'var(--color-accent)', marginLeft: 5 }}>
                          {npLoadingWarehouses ? '(пошук…)' : npFilteredWarehouses.length > 0 ? `(${npFilteredWarehouses.length})` : ''}
                        </span>
                      )}
                    </label>
                    <input
                      type="text"
                      autoComplete="new-password"
                      placeholder={formData.shipping_method === 'ukrposhta' ? 'Індекс та адреса…' : '№ відділення або поштомату…'}
                      value={npWarehouseQuery}
                      onPaste={handleFieldSmartPaste}
                      onChange={(e) => {
                        setNpWarehouseQuery(e.target.value);
                        setFormData((prev) => ({ ...prev, warehouse: e.target.value }));
                        setNpShowWarehouses(true);
                      }}
                      onFocus={() => {
                        setNpShowCities(false);
                        if (formData.cityRef || npWarehouses.length > 0) setNpShowWarehouses(true);
                      }}
                      onBlur={() => setTimeout(() => setNpShowWarehouses(false), 220)}
                      className="dusk-input"
                      style={{ height: 32, fontSize: 12 }}
                    />
                    {npLoadingWarehouses && <Loader2 size={12} className="animate-spin" style={{ position: 'absolute', right: 9, bottom: 10, color: 'var(--color-accent)' }} />}
                    <AnimatePresence>
                      {formData.shipping_method === 'nova_poshta' && npShowWarehouses && formData.cityRef && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 90, background: 'var(--color-paper-2)', borderRadius: 10, border: '1px solid var(--color-rule)', marginTop: 4, maxHeight: 175, overflowY: 'auto', boxShadow: '0 12px 32px rgba(0,0,0,0.45)', padding: 4 }}
                        >
                          {npFilteredWarehouses.length > 0 ? (
                            npFilteredWarehouses.slice(0, 80).map((wh) => (
                              <button
                                key={wh.Ref}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setFormData((prev) => ({ ...prev, warehouse: wh.Description }));
                                  setNpWarehouseQuery(wh.Description);
                                  setNpShowWarehouses(false);
                                }}
                                style={{ width: '100%', padding: '6px 9px', textAlign: 'left', background: 'transparent', border: 'none', color: 'var(--color-ink)', fontSize: 11.5, borderRadius: 7, cursor: 'pointer', lineHeight: 1.3 }}
                              >
                                {wh.Description}
                              </button>
                            ))
                          ) : (
                            <div style={{ padding: 10, fontSize: 11, color: 'var(--color-muted)', textAlign: 'center' }}>
                              {npLoadingWarehouses ? 'Шукаємо…' : 'Нічого не знайдено.'}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </div>

            {/* ============ 3. PAYMENT & COD (exact SalesDashboard 3-way) ============ */}
            <div
              style={{
                background: 'var(--color-paper-2)',
                border: '1px solid var(--color-rule)',
                borderRadius: 12,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                flexShrink: 0
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)' }}>
                  3. Оплата та накладений платіж
                </span>
                <span className="dusk-num" style={{ fontSize: 11, color: 'var(--color-muted)' }}>
                  Кошик: <strong style={{ color: 'var(--color-ink-2)' }}>{previewCartTotal.toLocaleString('uk-UA')} ₴</strong>
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 3, padding: 3, borderRadius: 10, background: 'var(--color-paper)', border: '1px solid var(--color-rule)' }}>
                {(() => {
                  const isPaid = formData.payment_status === 'paid' && !formData.is_cod;
                  const isPartialCod = formData.is_cod && (formData.payment_status === 'partially_paid' || Number(formData.prepayment_amount || 0) > 0);
                  const isFullCod = formData.is_cod && !isPartialCod;
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, payment_status: 'paid', is_cod: false, prepayment_amount: '', cod_amount: '' })}
                        style={{
                          height: 28, borderRadius: 7, padding: '0 4px', fontSize: 10.5, fontWeight: isPaid ? 600 : 500,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', whiteSpace: 'nowrap',
                          background: isPaid ? 'var(--color-accent-soft)' : 'transparent',
                          color: isPaid ? 'var(--color-accent)' : 'var(--color-muted)',
                          border: isPaid ? '1px solid var(--color-accent-border)' : '1px solid transparent'
                        }}
                      >
                        <span className={`dusk-dot ${isPaid ? 'dusk-dot--periwinkle' : 'dusk-dot--muted'}`} style={{ width: 5, height: 5 }} />
                        <span>Оплачено</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const curPre = Number(formData.prepayment_amount || 0);
                          const cod = Math.max(0, Math.round(effectiveTotal - (curPre > 0 ? curPre : 0)));
                          setFormData({ ...formData, is_cod: true, payment_status: 'partially_paid', prepayment_amount: curPre > 0 ? String(curPre) : '', cod_amount: String(cod) });
                        }}
                        style={{
                          height: 28, borderRadius: 7, padding: '0 4px', fontSize: 10.5, fontWeight: isPartialCod ? 600 : 500,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', whiteSpace: 'nowrap',
                          background: isPartialCod ? 'var(--color-accent-2-soft)' : 'transparent',
                          color: isPartialCod ? 'var(--color-accent-2)' : 'var(--color-muted)',
                          border: isPartialCod ? '1px solid var(--color-accent-2-border)' : '1px solid transparent'
                        }}
                      >
                        <span className={`dusk-dot ${isPartialCod ? 'dusk-dot--apricot' : 'dusk-dot--muted'}`} style={{ width: 5, height: 5 }} />
                        <span>Аванс+нал.</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => applyPrepaymentPreset(0)}
                        style={{
                          height: 28, borderRadius: 7, padding: '0 4px', fontSize: 10.5, fontWeight: isFullCod ? 600 : 500,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', whiteSpace: 'nowrap',
                          background: isFullCod ? 'var(--color-accent-2-soft)' : 'transparent',
                          color: isFullCod ? 'var(--color-accent-2)' : 'var(--color-muted)',
                          border: isFullCod ? '1px solid var(--color-accent-2-border)' : '1px solid transparent'
                        }}
                      >
                        <span className={`dusk-dot ${isFullCod ? 'dusk-dot--apricot' : 'dusk-dot--muted'}`} style={{ width: 5, height: 5 }} />
                        <span>100% Нал.</span>
                      </button>
                    </>
                  );
                })()}
              </div>

              {(() => {
                const isPartialCod = formData.is_cod && (formData.payment_status === 'partially_paid' || Number(formData.prepayment_amount || 0) > 0);
                if (!formData.is_cod) {
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ fontSize: 11.5, color: 'var(--color-muted)' }}>
                        Фінальна сума {!formData.total && previewCartTotal > 0 ? <span style={{ color: 'var(--color-accent)' }}>(авто)</span> : ''}
                      </span>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: 120 }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder={previewCartTotal > 0 ? `${previewCartTotal}` : '0'}
                          value={formData.total}
                          onChange={(e) => setFormData({ ...formData, total: e.target.value.replace(/[^0-9.]/g, '') })}
                          className="dusk-input dusk-num"
                          style={{ height: 30, fontSize: 12.5, fontWeight: 600, paddingRight: 22, textAlign: 'right' }}
                        />
                        <span style={{ position: 'absolute', right: 8, fontSize: 11, color: 'var(--color-muted)' }}>₴</span>
                      </div>
                    </div>
                  );
                }
                if (!isPartialCod) {
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ fontSize: 11.5, color: 'var(--color-accent-2)', fontWeight: 500 }}>
                        До сплати на пошті
                      </span>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: 120 }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder={previewCartTotal > 0 ? `${previewCartTotal}` : '0'}
                          value={formData.total || formData.cod_amount}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9.]/g, '');
                            setFormData({ ...formData, total: val, cod_amount: val });
                          }}
                          className="dusk-input dusk-num"
                          style={{ height: 30, fontSize: 12.5, fontWeight: 600, paddingRight: 22, textAlign: 'right', borderColor: 'var(--color-accent-2-border)', background: 'var(--color-accent-2-soft)', color: 'var(--color-accent-2)' }}
                        />
                        <span style={{ position: 'absolute', right: 8, fontSize: 11, color: 'var(--color-accent-2)', fontWeight: 600 }}>₴</span>
                      </div>
                    </div>
                  );
                }
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
                    <div>
                      <label style={{ fontSize: 10, color: 'var(--color-muted)', display: 'block', marginBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Аванс</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          value={formData.prepayment_amount}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^0-9.]/g, '');
                            const prepay = parseFloat(val) || 0;
                            setFormData({ ...formData, prepayment_amount: val, cod_amount: String(Math.max(0, Math.round(effectiveTotal - prepay))), payment_status: 'partially_paid' });
                          }}
                          className="dusk-input dusk-num"
                          style={{ height: 30, fontSize: 12, paddingRight: 18 }}
                        />
                        <span style={{ position: 'absolute', right: 6, fontSize: 10, color: 'var(--color-muted)' }}>₴</span>
                      </div>
                    </div>
                    <div>
                      <label style={{ fontSize: 10, color: 'var(--color-accent-2)', fontWeight: 600, display: 'block', marginBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Наложка</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="0"
                          value={formData.cod_amount}
                          onChange={(e) => setFormData({ ...formData, cod_amount: e.target.value.replace(/[^0-9.]/g, '') })}
                          className="dusk-input dusk-num"
                          style={{ height: 30, fontSize: 12, fontWeight: 600, paddingRight: 18, borderColor: 'var(--color-accent-2-border)', background: 'var(--color-accent-2-soft)', color: 'var(--color-accent-2)' }}
                        />
                        <span style={{ position: 'absolute', right: 6, fontSize: 10, color: 'var(--color-accent-2)' }}>₴</span>
                      </div>
                    </div>
                    <div>
                      <label style={{ fontSize: 10, color: 'var(--color-muted)', display: 'block', marginBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Сума</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder={previewCartTotal > 0 ? `${previewCartTotal}` : '0'}
                          value={formData.total}
                          onChange={(e) => setFormData({ ...formData, total: e.target.value.replace(/[^0-9.]/g, '') })}
                          className="dusk-input dusk-num"
                          style={{ height: 30, fontSize: 12, fontWeight: 600, paddingRight: 18 }}
                        />
                        <span style={{ position: 'absolute', right: 6, fontSize: 10, color: 'var(--color-muted)' }}>₴</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* ============ 4. STAGE & DEADLINE ============ */}
            <div
              style={{
                background: 'var(--color-paper-2)',
                border: '1px solid var(--color-rule)',
                borderRadius: 12,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                flexShrink: 0
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)' }}>
                4. Етап виконання та дата готовності
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {Object.keys(STATUS_META).map((stKey) => {
                  const active = formData.status === stKey;
                  return (
                    <button
                      key={stKey}
                      type="button"
                      onClick={() => {
                        const upd = { status: stKey };
                        if (stKey === 'completed') upd.payment_status = 'paid';
                        setFormData({ ...formData, ...upd });
                      }}
                      className={`dusk-facet-pill ${active ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 10.5 }}
                    >
                      <span className={`dusk-dot ${active ? 'dusk-dot--periwinkle' : 'dusk-dot--muted'}`} style={{ width: 5, height: 5 }} />
                      <span>{STATUS_META[stKey].label}</span>
                    </button>
                  );
                })}
              </div>
              <div style={{ paddingTop: 6, borderTop: '1px solid var(--color-rule)' }}>
                <DeadlineMiniPicker
                  value={formData.due_date}
                  days={formData.due_days}
                  onChange={(dateKey) => setFormData({ ...formData, due_date: dateKey })}
                  onDaysChange={(d) => setFormData({ ...formData, due_days: d })}
                  orders={orders}
                />
              </div>
            </div>

            {/* ============ 5. NOTES & AD ATTRIBUTION ============ */}
            <div
              style={{
                background: 'var(--color-paper-2)',
                border: '1px solid var(--color-rule)',
                borderRadius: 12,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                flexShrink: 0
              }}
            >
              <div>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)', display: 'block', marginBottom: 6 }}>
                  5. Коментар та додатково
                </span>
                <input
                  type="text"
                  placeholder="Коментар до замовлення (на подарунок, до п'ятниці)…"
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="dusk-input"
                  style={{ height: 32, fontSize: 12 }}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                  {QUICK_NOTES.map((noteTag) => {
                    const notesStr = formData.notes || '';
                    const isAdded = notesStr.toLowerCase().includes(noteTag.toLowerCase());
                    return (
                      <button
                        key={noteTag}
                        type="button"
                        onClick={() => {
                          const parts = notesStr.split(/\s*[|·]\s*/).map((s) => s.trim()).filter(Boolean);
                          const nextParts = isAdded
                            ? parts.filter((p) => p.toLowerCase() !== noteTag.toLowerCase())
                            : [...parts, noteTag];
                          setFormData({ ...formData, notes: nextParts.join(' · ') });
                        }}
                        className={`dusk-facet-pill ${isAdded ? 'active' : ''}`}
                        style={{ fontSize: 10.5, padding: '2px 7px' }}
                      >
                        {isAdded ? <Check size={9} style={{ color: 'var(--color-accent)' }} /> : <span style={{ opacity: 0.55 }}>+</span>}
                        <span>{noteTag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ad Attribution Toggle */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 7, borderTop: '1px solid var(--color-rule)' }}>
                <div
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, cursor: 'pointer', userSelect: 'none' }}
                  onClick={() =>
                    setFormData((p) => ({
                      ...p,
                      sold_via_ad: !p.sold_via_ad,
                      attributed_ad_id: !p.sold_via_ad ? p.attributed_ad_id : ''
                    }))
                  }
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <div
                      style={{
                        width: 28,
                        height: 16,
                        borderRadius: 999,
                        background: formData.sold_via_ad ? 'var(--color-accent)' : 'var(--color-paper)',
                        border: formData.sold_via_ad ? '1px solid var(--color-accent)' : '1px solid var(--color-rule)',
                        position: 'relative',
                        transition: 'all 0.16s ease',
                        flexShrink: 0
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          top: 2,
                          left: formData.sold_via_ad ? 13 : 2,
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: formData.sold_via_ad ? 'var(--color-accent-ink)' : 'var(--color-muted)',
                          transition: 'left 0.16s ease'
                        }}
                      />
                    </div>
                    <span style={{ fontSize: 11.5, fontWeight: 500, color: formData.sold_via_ad ? 'var(--color-ink)' : 'var(--color-ink-2)' }}>
                      Прив’язати до реклами (ROAS)
                    </span>
                  </div>
                  {formData.sold_via_ad && formData.attributed_ad_id && (
                    <span className="dusk-badge dusk-badge--periwinkle" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                      Обрано
                    </span>
                  )}
                </div>

                {formData.sold_via_ad && (
                  <div style={{ background: 'var(--color-paper)', border: '1px solid var(--color-rule)', borderRadius: 9, padding: 5, display: 'flex', flexDirection: 'column', gap: 3, maxHeight: 140, overflowY: 'auto' }}>
                    {[
                      ...(matchingAds.direct || []).map((ad) => ({ ...ad, _group: 'Підходить' })),
                      ...(matchingAds.general || []).map((ad) => ({ ...ad, _group: 'Загальна' })),
                      ...(matchingAds.other || []).map((ad) => ({ ...ad, _group: null }))
                    ].length === 0 ? (
                      <div style={{ padding: 10, textAlign: 'center', fontSize: 11, color: 'var(--color-muted)' }}>
                        Немає активних рекламних кампаній
                      </div>
                    ) : (
                      [
                        ...(matchingAds.direct || []).map((ad) => ({ ...ad, _group: 'Підходить' })),
                        ...(matchingAds.general || []).map((ad) => ({ ...ad, _group: 'Загальна' })),
                        ...(matchingAds.other || []).map((ad) => ({ ...ad, _group: null }))
                      ].map((ad) => {
                        const isSelected = formData.attributed_ad_id === ad.id;
                        return (
                          <button
                            key={ad.id}
                            type="button"
                            onClick={() => setFormData({ ...formData, attributed_ad_id: isSelected ? '' : ad.id })}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                              padding: '5px 8px',
                              borderRadius: 6,
                              cursor: 'pointer',
                              textAlign: 'left',
                              background: isSelected ? 'var(--color-accent-soft)' : 'transparent',
                              border: isSelected ? '1px solid var(--color-accent-border)' : '1px solid transparent',
                              color: 'var(--color-ink)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, flex: 1 }}>
                              <span className={`dusk-badge ${isSelected ? 'dusk-badge--periwinkle' : 'dusk-badge--neutral'}`} style={{ fontSize: 9.5, padding: '1px 5px', flexShrink: 0 }}>
                                {ad.platform || 'Ad'}
                              </span>
                              <span style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {ad.product_name || 'Загальна реклама'}
                              </span>
                            </div>
                            {isSelected && <Check size={11} style={{ color: 'var(--color-accent)', flexShrink: 0 }} />}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            {demoMode && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 7,
                  padding: '7px 9px',
                  borderRadius: 9,
                  background: 'var(--color-accent-2-soft)',
                  border: '1px solid var(--color-accent-2-border)',
                  fontSize: 10.5,
                  color: 'var(--color-ink-2)',
                  cursor: 'pointer'
                }}
              >
                <input
                  type="checkbox"
                  checked={allowDemoDbSave}
                  onChange={(e) => setAllowDemoDbSave(e.target.checked)}
                  style={{ marginTop: 2 }}
                />
                <span>Демо-режим: підтверджую створення реального запису в «Продажі»</span>
              </label>
            )}
          </>
        )}
      </form>

      {/* STICKY FOOTER (matching SalesDashboard) */}
      {context && (
        <div
          style={{
            padding: '10px 12px',
            borderTop: '1px solid var(--color-rule)',
            background: 'var(--color-paper-2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexShrink: 0
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
              <span style={{ fontSize: 10.5, color: 'var(--color-muted)' }}>До сплати:</span>
              <span className="dusk-num" style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 600, color: 'var(--color-ink)' }}>
                {Math.round(effectiveTotal).toLocaleString('uk-UA')} <span style={{ fontSize: 12 }}>₴</span>
              </span>
            </div>
            {formData.is_cod && formData.cod_amount ? (
              <span className="dusk-badge dusk-badge--apricot dusk-num" style={{ fontSize: 9.5, padding: '1px 6px', marginTop: 2 }}>
                Наложка: {formData.cod_amount} ₴
              </span>
            ) : formData.payment_status === 'paid' ? (
              <span className="dusk-badge dusk-badge--periwinkle" style={{ fontSize: 9.5, padding: '1px 6px', marginTop: 2 }}>
                Оплачено повністю
              </span>
            ) : null}
          </div>

          <button
            type="submit"
            form="ig-quick-sale-form"
            disabled={saving}
            className="dusk-btn dusk-btn--primary"
            style={{ height: 36, padding: '0 13px', fontSize: 12.5 }}
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            <span>{saving ? 'Збереження…' : 'Створити замовлення'}</span>
          </button>
        </div>
      )}
    </div>
  );

  // Mobile / narrow-desktop portal drawer
  if (isMobile) {
    if (typeof document === 'undefined') return null;
    return createPortal(
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              style={{ position: 'fixed', inset: 0, background: 'rgba(8, 10, 18, 0.72)', zIndex: 1200 }}
            />
            <motion.div
              className="dusk-admin-scope dusk-theme"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 400, damping: 36 }}
              style={{
                position: 'fixed',
                top: 0,
                right: 0,
                bottom: 0,
                width: 'min(460px, 100vw)',
                zIndex: 1201,
                borderLeft: '1px solid var(--color-rule)',
                boxShadow: '-16px 0 40px rgba(0, 0, 0, 0.5)'
              }}
            >
              {panelInner}
            </motion.div>
          </>
        )}
      </AnimatePresence>,
      document.body
    );
  }

  // Desktop inline column
  return (
    <div
      className="dusk-panel"
      style={{
        height: '100%',
        maxHeight: '100%',
        minHeight: 0,
        minWidth: 0,
        maxWidth: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: '1px solid var(--color-rule)'
      }}
    >
      {panelInner}
    </div>
  );
}
