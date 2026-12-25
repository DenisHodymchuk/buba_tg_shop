'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, Plus, Minus, Trash2, Search, X, CheckCircle2, Loader2,
  ExternalLink, MessageSquare, ShoppingBag, Palette, Bookmark, ChevronDown
} from 'lucide-react';
import { FILAMENT_COLORS, getColorMeta, parseSmartShippingText } from '@/lib/orderHelpers';
import { novaPoshta } from '@/lib/novaposhta';
import {
  EMPTY_SALE_FORM,
  loadSaleTemplates,
  applyTemplateToFormData
} from '@/lib/saleTemplatesStore';
import DeadlineMiniPicker from '@/components/DeadlineMiniPicker';

const STATUS_LABELS = {
  new: 'Нове',
  printing: 'Друк',
  painting: 'Склейка',
  preparing: 'Пакування',
  shipping: 'До відправки',
  shipped: 'В дорозі',
  completed: 'Виконано',
  returned: 'Повернення',
  cancelled: 'Скасовано'
};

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
  const [saving, setSaving] = useState(false);
  const [aiParsing, setAiParsing] = useState(false);
  const [manualTextOpen, setManualTextOpen] = useState(false);
  const [manualPasteText, setManualPasteText] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);
  const [allowDemoDbSave, setAllowDemoDbSave] = useState(false);

  // Item add controls
  const [itemMode, setItemMode] = useState('catalog'); // 'catalog' | 'manual'
  const [productQuery, setProductQuery] = useState('');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [manualItem, setManualItem] = useState({ name: '', price: '', quantity: 1 });
  const [openColorIdx, setOpenColorIdx] = useState(null);

  // Nova Poshta autocomplete
  const [npCityQuery, setNpCityQuery] = useState('');
  const [npCities, setNpCities] = useState([]);
  const [npShowCities, setNpShowCities] = useState(false);
  const [npLoadingCities, setNpLoadingCities] = useState(false);
  const [npWarehouses, setNpWarehouses] = useState([]);
  const [npWarehouseQuery, setNpWarehouseQuery] = useState('');
  const [npShowWarehouses, setNpShowWarehouses] = useState(false);
  const [npLoadingWh, setNpLoadingWh] = useState(false);
  const busyAiRef = useRef(false);
  const prevContextKeyRef = useRef('');

  useEffect(() => {
    loadSaleTemplates(supabase).then((list) => setSaleTemplates(Array.isArray(list) ? list : []));
  }, [supabase]);

  // Reset form cleanly when switching active conversation/comment
  const contextKey = context
    ? `${context.type}_${context.conversationId || ''}_${context.commentId || ''}_${context.username || ''}`
    : '';

  useEffect(() => {
    if (contextKey && contextKey !== prevContextKeyRef.current) {
      prevContextKeyRef.current = contextKey;
      setCreatedOrder(null);
      setOpenColorIdx(null);
      setAllowDemoDbSave(false);
      setManualPasteText('');
      setFormData({
        ...EMPTY_SALE_FORM,
        source: 'instagram',
        notes: context?.type === 'comment' && context?.text
          ? `З коментаря @${context.username || ''}: ${String(context.text).slice(0, 120)}`
          : ''
      });
      setNpCityQuery('');
      setNpWarehouseQuery('');
      setNpShowCities(false);
      setNpShowWarehouses(false);
    }
  }, [contextKey, context]);

  // Match existing orders linked to this Instagram user / thread / comment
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

  const itemsTotal = useMemo(() => {
    return (formData.items || []).reduce(
      (sum, it) => sum + (parseFloat(it.price) || 0) * (parseInt(it.quantity, 10) || 1),
      0
    );
  }, [formData.items]);

  const effectiveTotal = parseFloat(formData.total) || itemsTotal || 0;

  // Keep COD amount auto-updated when toggling or changing prepayment/total
  useEffect(() => {
    if (!formData.is_cod) return;
    const prepay = parseFloat(formData.prepayment_amount) || 0;
    const suggested = Math.max(0, Math.round(effectiveTotal - prepay));
    if (effectiveTotal > 0 && formData.cod_amount !== String(suggested)) {
      setFormData((prev) => ({ ...prev, cod_amount: String(suggested) }));
    }
  }, [formData.is_cod, formData.prepayment_amount, effectiveTotal]);

  // Nova Poshta city autocomplete
  useEffect(() => {
    if (busyAiRef.current) return;
    if (formData.shipping_method !== 'nova_poshta') return;
    const q = npCityQuery.trim();
    if (q.length < 2 || (formData.cityRef && q === formData.city)) {
      return;
    }
    const t = setTimeout(async () => {
      if (busyAiRef.current) return;
      setNpLoadingCities(true);
      try {
        const res = await novaPoshta.getCities(q);
        setNpCities(Array.isArray(res) ? res : []);
        setNpShowCities(true);
      } finally {
        setNpLoadingCities(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [npCityQuery, formData.city, formData.cityRef, formData.shipping_method]);

  // Nova Poshta warehouse fetch on cityRef change
  useEffect(() => {
    if (formData.shipping_method !== 'nova_poshta' || !formData.cityRef) {
      setNpWarehouses([]);
      return;
    }
    let active = true;
    (async () => {
      setNpLoadingWh(true);
      try {
        const list = await novaPoshta.getWarehouses(formData.cityRef, npWarehouseQuery || '', '100');
        if (active && Array.isArray(list)) setNpWarehouses(list);
      } finally {
        if (active) setNpLoadingWh(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [formData.cityRef, formData.shipping_method]);

  // Warehouse live filter query
  useEffect(() => {
    if (busyAiRef.current) return;
    if (formData.shipping_method !== 'nova_poshta' || !formData.cityRef) return;
    const q = npWarehouseQuery.trim();
    if (!q || q === String(formData.warehouse || '').trim()) return;
    const t = setTimeout(async () => {
      setNpLoadingWh(true);
      try {
        const list = await novaPoshta.getWarehouses(formData.cityRef, q, '100');
        if (Array.isArray(list)) {
          setNpWarehouses(list);
          setNpShowWarehouses(true);
        }
      } finally {
        setNpLoadingWh(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [npWarehouseQuery, formData.cityRef, formData.warehouse, formData.shipping_method]);

  const applyAiExtraction = async (textToParse) => {
    const clean = String(textToParse || '').trim();
    if (!clean) {
      showToast?.('Немає тексту для розпізнавання', 'error');
      return;
    }
    if (aiParsing) return;

    setAiParsing(true);
    busyAiRef.current = true;
    try {
      let applied = false;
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
              p.firstName || p.lastName || p.phone || p.city || p.warehouse || p.shippingMethod || p.notes
            );
            if (hasAny) {
              applied = true;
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
                updates.notes = formData.notes
                  ? (formData.notes.includes(p.notes) ? formData.notes : `${formData.notes} · ${p.notes}`)
                  : p.notes;
              }

              setFormData((prev) => ({ ...prev, ...updates }));
              if (Array.isArray(data.warehouses) && data.warehouses.length > 0) {
                setNpWarehouses(data.warehouses);
              }
              setNpShowCities(false);
              setNpShowWarehouses(false);
              setManualTextOpen(false);
              showToast?.(
                data.usedAi ? 'Дані клієнта розпізнано ШІ (Gemini)' : 'Дані клієнта розпізнано',
                'success'
              );
            }
          }
        }
      } catch {
        // fallback below
      }

      if (!applied) {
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
          showToast?.('Не вдалося знайти дані для доставки в цьому тексті', 'error');
          return;
        }
        setFormData((prev) => ({ ...prev, ...updates }));
        setManualTextOpen(false);
        showToast?.('Дані заповнено базовим парсером', 'success');
      }
    } finally {
      setAiParsing(false);
      setTimeout(() => {
        busyAiRef.current = false;
      }, 150);
    }
  };

  // Respond to external "AI → Sale" click from a specific message bubble
  useEffect(() => {
    if (aiSeedRequest?.text && aiSeedRequest?.ts) {
      applyAiExtraction(aiSeedRequest.text);
      onClearAiSeedRequest?.();
    }
  }, [aiSeedRequest?.ts]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = Array.isArray(products) ? products : [];
    if (!q) return list.slice(0, 12);
    return list.filter((p) => String(p.name || '').toLowerCase().includes(q)).slice(0, 12);
  }, [products, productQuery]);

  const addCatalogProduct = (prod) => {
    const disc = parseFloat(prod.discount || 0);
    const price = disc > 0 ? Math.round(parseFloat(prod.price || 0) * (1 - disc / 100)) : parseFloat(prod.price || 0);
    setFormData((prev) => ({
      ...prev,
      items: [
        ...(prev.items || []),
        {
          product_id: prod.id,
          name: prod.name,
          price,
          quantity: 1,
          colors: [],
          item_note: '',
          is_manufactured: false
        }
      ]
    }));
    setProductQuery('');
    setCatalogOpen(false);
  };

  const addManualItem = () => {
    if (!manualItem.name.trim() || !manualItem.price) {
      showToast?.('Введіть назву і ціну товару', 'error');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      items: [
        ...(prev.items || []),
        {
          name: manualItem.name.trim(),
          price: parseFloat(manualItem.price) || 0,
          quantity: Math.max(1, parseInt(manualItem.quantity, 10) || 1),
          colors: [],
          item_note: '',
          is_manufactured: false
        }
      ]
    }));
    setManualItem({ name: '', price: '', quantity: 1 });
  };

  const updateItemQty = (idx, delta) => {
    setFormData((prev) => {
      const next = [...(prev.items || [])];
      if (!next[idx]) return prev;
      const qty = (parseInt(next[idx].quantity, 10) || 1) + delta;
      if (qty <= 0) {
        next.splice(idx, 1);
      } else {
        next[idx] = { ...next[idx], quantity: qty };
      }
      return { ...prev, items: next };
    });
  };

  const toggleItemColor = (idx, colorLabel) => {
    setFormData((prev) => {
      const next = [...(prev.items || [])];
      if (!next[idx]) return prev;
      const cols = Array.isArray(next[idx].colors) ? [...next[idx].colors] : [];
      const exists = cols.includes(colorLabel);
      next[idx] = {
        ...next[idx],
        colors: exists ? cols.filter((c) => c !== colorLabel) : [...cols, colorLabel]
      };
      return { ...prev, items: next };
    });
  };

  const applyTemplate = (tpl) => {
    const res = applyTemplateToFormData(formData, tpl, {
      resetFirst: false,
      currentCityQuery: npCityQuery,
      currentWarehouseQuery: npWarehouseQuery
    });
    setFormData({ ...res.formData, source: 'instagram' });
    setNpCityQuery(res.npCityQuery);
    setNpWarehouseQuery(res.npWarehouseQuery);
    showToast?.(`Шаблон «${tpl.name}» застосовано`, 'success');
  };

  const handleCreateSale = async (e) => {
    e?.preventDefault?.();
    if (!formData.items.length && !formData.total) {
      showToast?.('Додайте хоча б один товар або введіть суму', 'error');
      return;
    }

    if (demoMode && !allowDemoDbSave) {
      showToast?.('Увімкнено демо-режим: підтвердьте чекбокс, якщо хочете записати тестове замовлення в реальну базу', 'error');
      return;
    }

    if (!supabase) {
      showToast?.('Supabase не підключено', 'error');
      return;
    }

    setSaving(true);
    try {
      const finalTotal = effectiveTotal;
      const orderNumber = `MAN-INSTAGRAM-${Math.floor(100000 + Math.random() * 900000)}`;
      const finalCity = formData.shipping_method === 'pickup'
        ? 'Самовивіз'
        : (formData.city || npCityQuery || '').trim();
      const finalWarehouse = formData.shipping_method === 'pickup'
        ? ''
        : (formData.warehouse || npWarehouseQuery || '').trim();

      const igUsernameClean = String(context?.username || '').replace(/^@/, '').trim();

      const saleData = {
        total: finalTotal,
        status: formData.status || 'new',
        payment_status: formData.payment_status || 'pending',
        shipping_method: formData.shipping_method || 'nova_poshta',
        source: 'instagram',
        order_number: orderNumber,
        shipping_details: {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          phone: formData.phone.trim(),
          city: finalCity,
          cityRef: formData.shipping_method === 'nova_poshta' ? (formData.cityRef || '') : '',
          warehouse: finalWarehouse,
          items: formData.items,
          consumables: Array.isArray(formData.consumables) ? formData.consumables : [],
          is_cod: Boolean(formData.is_cod),
          prepayment_amount: formData.prepayment_amount ? (parseFloat(formData.prepayment_amount) || 0) : 0,
          cod_amount: formData.is_cod ? (parseFloat(formData.cod_amount) || 0) : 0,
          notes: formData.notes.trim(),
          is_priority: Boolean(formData.is_priority),
          due_date: formData.due_date || '',
          due_days: formData.due_date ? (Number(formData.due_days) || 1) : 1,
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

      setCreatedOrder(data);
      onOrderCreated?.(data);
      showToast?.(`Продаж ${orderNumber.replace(/^MAN-INSTAGRAM-/, '#')} створено!`, 'success');

      setFormData({ ...EMPTY_SALE_FORM, source: 'instagram' });
      setNpCityQuery('');
      setNpWarehouseQuery('');
      setAllowDemoDbSave(false);
    } catch (err) {
      console.error('Quick Instagram sale error:', err);
      showToast?.(`Помилка створення продажу: ${err?.message || 'невідома помилка'}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const panelInner = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        background: 'var(--color-paper-2)'
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '13px 16px',
          borderBottom: '1px solid var(--color-rule)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexShrink: 0
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <ShoppingBag size={15} style={{ color: 'var(--color-accent)' }} />
            <span className="dusk-heading" style={{ fontSize: 15 }}>Швидкий продаж</span>
          </div>
          {context?.username && (
            <div style={{ fontSize: 11.5, color: 'var(--color-muted)', marginTop: 2 }}>
              @{String(context.username).replace(/^@/, '')} · {context.type === 'comment' ? 'з коментаря' : 'з Direct'}
            </div>
          )}
        </div>
        {(isMobile || onClose) && (
          <button
            type="button"
            className="dusk-btn dusk-btn--ghost dusk-btn--sm"
            onClick={onClose}
            style={{ width: 28, height: 28, padding: 0 }}
            title="Закрити панель продажу"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 12
        }}
      >
        {!context ? (
          <div
            style={{
              padding: 24,
              textAlign: 'center',
              color: 'var(--color-muted)',
              fontSize: 12.5,
              lineHeight: 1.5
            }}
          >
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
                  style={{ overflow: 'hidden' }}
                >
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: 'var(--color-accent-soft)',
                      border: '1px solid var(--color-accent-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--color-accent)' }}>
                      <CheckCircle2 size={15} />
                      <span className="dusk-num">
                        Створено {String(createdOrder.order_number || '').replace(/^MAN-INSTAGRAM-/, '#')} · {Math.round(Number(createdOrder.total) || 0)} ₴
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                        onClick={() => onOpenOrderInSales?.(createdOrder)}
                        style={{ height: 28, fontSize: 11.5 }}
                      >
                        <ExternalLink size={12} /> У Продажі
                      </button>
                      {onInsertConfirmation && (
                        <button
                          type="button"
                          className="dusk-btn dusk-btn--primary dusk-btn--sm"
                          onClick={() => onInsertConfirmation(buildOrderSummaryMessage(createdOrder))}
                          style={{ height: 28, fontSize: 11.5 }}
                        >
                          <MessageSquare size={12} /> Підтвердження в чат
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Linked existing orders */}
            {linkedOrders.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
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
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: 'var(--color-paper)',
                      border: '1px solid var(--color-rule)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      color: 'var(--color-ink)'
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="dusk-num" style={{ fontSize: 12, fontWeight: 600 }}>
                        {String(ord.order_number || '').replace(/^MAN-[A-Z]+-/, '#')}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--color-muted)' }}>
                        {STATUS_LABELS[ord.status] || ord.status}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="dusk-num" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-accent)' }}>
                        {Math.round(Number(ord.total) || 0)} ₴
                      </span>
                      <ExternalLink size={12} style={{ color: 'var(--color-muted)' }} />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* 1-Click Gemini AI autofill */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                  onClick={() => applyAiExtraction(context.rawMessagesText || context.text)}
                  disabled={aiParsing || !(context.rawMessagesText || context.text)}
                  style={{
                    flex: 1,
                    height: 32,
                    borderColor: 'var(--color-accent-border)',
                    background: 'var(--color-accent-soft)',
                    color: 'var(--color-ink)',
                    fontSize: 12
                  }}
                >
                  {aiParsing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} style={{ color: 'var(--color-accent)' }} />}
                  {aiParsing ? 'Розбираємо ШІ...' : 'Заповнити з чату (Gemini ШІ)'}
                </button>
                <button
                  type="button"
                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                  onClick={() => setManualTextOpen((p) => !p)}
                  style={{ height: 32, padding: '0 9px', fontSize: 11.5 }}
                  title="Вставити довільний текст для розбору"
                >
                  <ChevronDown size={13} style={{ transform: manualTextOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.16s' }} />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {manualTextOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    style={{ overflow: 'hidden' }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 2 }}>
                      <textarea
                        className="dusk-textarea"
                        rows={3}
                        placeholder="Вставте реквізити з переписки..."
                        value={manualPasteText}
                        onChange={(e) => setManualPasteText(e.target.value)}
                        style={{ fontSize: 12 }}
                      />
                      <button
                        type="button"
                        className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                        onClick={() => applyAiExtraction(manualPasteText)}
                        disabled={aiParsing || !manualPasteText.trim()}
                      >
                        <Sparkles size={12} /> Розпізнати текст
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Saved sale templates */}
            {saleTemplates.length > 0 && (
              <div className="hide-scrollbar" style={{ display: 'flex', gap: 5, overflowX: 'auto', flexWrap: 'nowrap' }}>
                {saleTemplates.slice(0, 8).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="dusk-facet-pill"
                    onClick={() => applyTemplate(tpl)}
                    style={{ height: 25, fontSize: 11, flexShrink: 0 }}
                  >
                    <Bookmark size={10} />
                    {tpl.name}
                  </button>
                ))}
              </div>
            )}

            {/* Items Section */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted)' }}>Товари</span>
                <div className="dusk-segmented" style={{ padding: 2 }}>
                  {[
                    { id: 'catalog', label: 'Каталог' },
                    { id: 'manual', label: 'Вручну' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`dusk-segmented__item ${itemMode === tab.id ? 'active' : ''}`}
                      onClick={() => setItemMode(tab.id)}
                      style={{ height: 22, padding: '0 8px', fontSize: 11 }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {itemMode === 'catalog' ? (
                <div style={{ position: 'relative' }}>
                  <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted)' }} />
                  <input
                    type="text"
                    className="dusk-input"
                    placeholder="Знайти товар з каталогу..."
                    value={productQuery}
                    onFocus={() => setCatalogOpen(true)}
                    onChange={(e) => {
                      setProductQuery(e.target.value);
                      setCatalogOpen(true);
                    }}
                    style={{ height: 34, paddingLeft: 30, fontSize: 12 }}
                  />
                  {catalogOpen && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        maxHeight: 210,
                        overflowY: 'auto',
                        background: 'var(--color-paper-2)',
                        border: '1px solid var(--color-rule)',
                        borderRadius: 10,
                        padding: 4,
                        zIndex: 50,
                        boxShadow: 'var(--shadow-card)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '2px 4px' }}>
                        <button
                          type="button"
                          onClick={() => setCatalogOpen(false)}
                          style={{ background: 'none', border: 'none', color: 'var(--color-muted)', fontSize: 11, cursor: 'pointer' }}
                        >
                          Закрити
                        </button>
                      </div>
                      {filteredProducts.length === 0 ? (
                        <div style={{ padding: 10, fontSize: 11.5, color: 'var(--color-muted)', textAlign: 'center' }}>
                          Нічого не знайдено
                        </div>
                      ) : (
                        filteredProducts.map((prod) => {
                          const disc = parseFloat(prod.discount || 0);
                          const price = disc > 0
                            ? Math.round(parseFloat(prod.price || 0) * (1 - disc / 100))
                            : Math.round(parseFloat(prod.price || 0));
                          return (
                            <button
                              key={prod.id}
                              type="button"
                              onClick={() => addCatalogProduct(prod)}
                              style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                padding: '7px 8px',
                                borderRadius: 7,
                                border: 'none',
                                background: 'transparent',
                                color: 'var(--color-ink)',
                                fontSize: 12,
                                cursor: 'pointer',
                                textAlign: 'left'
                              }}
                            >
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prod.name}</span>
                              <span className="dusk-num" style={{ color: 'var(--color-accent)', fontWeight: 600, flexShrink: 0 }}>
                                {price} ₴
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input
                    type="text"
                    className="dusk-input"
                    placeholder="Назва позиції..."
                    value={manualItem.name}
                    onChange={(e) => setManualItem((p) => ({ ...p, name: e.target.value }))}
                    style={{ height: 32, fontSize: 12 }}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="number"
                      className="dusk-input dusk-num"
                      placeholder="Ціна ₴"
                      value={manualItem.price}
                      onChange={(e) => setManualItem((p) => ({ ...p, price: e.target.value }))}
                      style={{ height: 32, fontSize: 12, flex: 1 }}
                    />
                    <input
                      type="number"
                      min="1"
                      className="dusk-input dusk-num"
                      placeholder="К-сть"
                      value={manualItem.quantity}
                      onChange={(e) => setManualItem((p) => ({ ...p, quantity: e.target.value }))}
                      style={{ height: 32, fontSize: 12, width: 62 }}
                    />
                    <button
                      type="button"
                      className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                      onClick={addManualItem}
                      style={{ height: 32 }}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              )}

              {/* Cart List */}
              {formData.items.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {formData.items.map((it, idx) => (
                    <div
                      key={`${it.name}_${idx}`}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 9,
                        background: 'var(--color-paper)',
                        border: '1px solid var(--color-rule-soft)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {it.name}
                          </div>
                          <div className="dusk-num" style={{ fontSize: 11, color: 'var(--color-muted)' }}>
                            {Math.round(Number(it.price) || 0)} ₴ / шт.
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <button
                            type="button"
                            className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                            onClick={() => updateItemQty(idx, -1)}
                            style={{ width: 22, height: 22, padding: 0, borderRadius: 6 }}
                          >
                            <Minus size={11} />
                          </button>
                          <span className="dusk-num" style={{ fontSize: 12, minWidth: 16, textAlign: 'center' }}>{it.quantity}</span>
                          <button
                            type="button"
                            className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                            onClick={() => updateItemQty(idx, 1)}
                            style={{ width: 22, height: 22, padding: 0, borderRadius: 6 }}
                          >
                            <Plus size={11} />
                          </button>
                          <button
                            type="button"
                            className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                            onClick={() => setOpenColorIdx(openColorIdx === idx ? null : idx)}
                            style={{ width: 22, height: 22, padding: 0, borderRadius: 6 }}
                            title="Кольори"
                          >
                            <Palette size={11} style={{ color: it.colors?.length ? 'var(--color-accent)' : 'var(--color-muted)' }} />
                          </button>
                          <button
                            type="button"
                            className="dusk-btn dusk-btn--danger dusk-btn--sm"
                            onClick={() => setFormData((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))}
                            style={{ width: 22, height: 22, padding: 0, borderRadius: 6 }}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>

                      {it.colors?.length > 0 && openColorIdx !== idx && (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {it.colors.map((c) => {
                            const meta = getColorMeta(c);
                            return (
                              <span
                                key={c}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: 10.5,
                                  padding: '1px 6px',
                                  borderRadius: 999,
                                  background: 'var(--color-paper-3)',
                                  color: 'var(--color-ink-2)'
                                }}
                              >
                                <span
                                  style={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: 999,
                                    background: meta?.gradient || meta?.hex || '#888'
                                  }}
                                />
                                {c}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <AnimatePresence initial={false}>
                        {openColorIdx === idx && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            style={{ overflow: 'hidden' }}
                          >
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, paddingTop: 4 }}>
                              {FILAMENT_COLORS.slice(0, 14).map((col) => {
                                const selected = (it.colors || []).includes(col.label);
                                return (
                                  <button
                                    key={col.id}
                                    type="button"
                                    onClick={() => toggleItemColor(idx, col.label)}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      padding: '2px 7px',
                                      borderRadius: 999,
                                      fontSize: 10.5,
                                      border: `1px solid ${selected ? 'var(--color-accent-border)' : 'var(--color-rule)'}`,
                                      background: selected ? 'var(--color-accent-soft)' : 'transparent',
                                      color: selected ? 'var(--color-ink)' : 'var(--color-muted)',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    <span style={{ width: 7, height: 7, borderRadius: 999, background: col.gradient || col.hex, border: `1px solid ${col.border}` }} />
                                    {col.label}
                                  </button>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recipient & Delivery */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted)' }}>Отримувач і доставка</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <input
                  type="text"
                  className="dusk-input"
                  placeholder="Прізвище"
                  value={formData.lastName}
                  onChange={(e) => setFormData((p) => ({ ...p, lastName: e.target.value }))}
                  style={{ height: 32, fontSize: 12 }}
                />
                <input
                  type="text"
                  className="dusk-input"
                  placeholder="Ім’я"
                  value={formData.firstName}
                  onChange={(e) => setFormData((p) => ({ ...p, firstName: e.target.value }))}
                  style={{ height: 32, fontSize: 12 }}
                />
              </div>
              <input
                type="tel"
                className="dusk-input dusk-num"
                placeholder="+380..."
                value={formData.phone}
                onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                style={{ height: 32, fontSize: 12 }}
              />

              <div className="dusk-segmented" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {[
                  { id: 'nova_poshta', label: 'Нова Пошта' },
                  { id: 'ukrposhta', label: 'Укрпошта' },
                  { id: 'pickup', label: 'Самовивіз' }
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`dusk-segmented__item ${formData.shipping_method === m.id ? 'active' : ''}`}
                    onClick={() => {
                      setFormData((prev) => ({
                        ...prev,
                        shipping_method: m.id,
                        city: m.id === 'pickup' ? 'Самовивіз' : (prev.city === 'Самовивіз' ? '' : prev.city),
                        cityRef: m.id === 'nova_poshta' ? prev.cityRef : '',
                        warehouse: m.id === 'pickup' ? '' : prev.warehouse
                      }));
                      if (m.id === 'pickup') {
                        setNpCityQuery('Самовивіз');
                        setNpWarehouseQuery('');
                      }
                    }}
                    style={{ height: 26, fontSize: 11, padding: '0 4px' }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {formData.shipping_method !== 'pickup' && (
                <>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="dusk-input"
                      placeholder="Місто..."
                      value={npCityQuery}
                      onChange={(e) => {
                        setNpCityQuery(e.target.value);
                        setFormData((p) => ({ ...p, city: e.target.value, cityRef: '' }));
                      }}
                      onFocus={() => npCities.length > 0 && setNpShowCities(true)}
                      style={{ height: 32, fontSize: 12 }}
                    />
                    {npLoadingCities && (
                      <Loader2 size={12} className="animate-spin" style={{ position: 'absolute', right: 10, top: 10, color: 'var(--color-muted)' }} />
                    )}
                    {formData.shipping_method === 'nova_poshta' && npShowCities && npCities.length > 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          right: 0,
                          maxHeight: 160,
                          overflowY: 'auto',
                          background: 'var(--color-paper-2)',
                          border: '1px solid var(--color-rule)',
                          borderRadius: 9,
                          padding: 4,
                          zIndex: 55,
                          boxShadow: 'var(--shadow-card)'
                        }}
                      >
                        {npCities.map((c) => (
                          <button
                            key={c.Ref}
                            type="button"
                            onClick={() => {
                              setFormData((p) => ({ ...p, city: c.Description, cityRef: c.Ref, warehouse: '' }));
                              setNpCityQuery(c.Description);
                              setNpWarehouseQuery('');
                              setNpShowCities(false);
                            }}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '6px 8px',
                              border: 'none',
                              borderRadius: 6,
                              background: 'transparent',
                              color: 'var(--color-ink)',
                              fontSize: 11.5,
                              cursor: 'pointer'
                            }}
                          >
                            {c.Description}
                            {c.AreaDescription ? ` (${c.AreaDescription})` : ''}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="dusk-input"
                      placeholder={formData.shipping_method === 'ukrposhta' ? 'Індекс / адреса' : 'Відділення або поштомат...'}
                      value={npWarehouseQuery}
                      onChange={(e) => {
                        setNpWarehouseQuery(e.target.value);
                        setFormData((p) => ({ ...p, warehouse: e.target.value }));
                      }}
                      onFocus={() => npWarehouses.length > 0 && setNpShowWarehouses(true)}
                      style={{ height: 32, fontSize: 12 }}
                    />
                    {npLoadingWh && (
                      <Loader2 size={12} className="animate-spin" style={{ position: 'absolute', right: 10, top: 10, color: 'var(--color-muted)' }} />
                    )}
                    {formData.shipping_method === 'nova_poshta' && npShowWarehouses && npWarehouses.length > 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          right: 0,
                          maxHeight: 160,
                          overflowY: 'auto',
                          background: 'var(--color-paper-2)',
                          border: '1px solid var(--color-rule)',
                          borderRadius: 9,
                          padding: 4,
                          zIndex: 55,
                          boxShadow: 'var(--shadow-card)'
                        }}
                      >
                        {npWarehouses.slice(0, 30).map((w) => (
                          <button
                            key={w.Ref}
                            type="button"
                            onClick={() => {
                              setFormData((p) => ({ ...p, warehouse: w.Description }));
                              setNpWarehouseQuery(w.Description);
                              setNpShowWarehouses(false);
                            }}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '6px 8px',
                              border: 'none',
                              borderRadius: 6,
                              background: 'transparent',
                              color: 'var(--color-ink)',
                              fontSize: 11.5,
                              cursor: 'pointer'
                            }}
                          >
                            {w.Description}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Payment & Deadline */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--color-muted)' }}>Оплата і термін</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <input
                  type="number"
                  className="dusk-input dusk-num"
                  placeholder={`Сума (${itemsTotal || 0} ₴)`}
                  value={formData.total}
                  onChange={(e) => setFormData((p) => ({ ...p, total: e.target.value }))}
                  style={{ height: 32, fontSize: 12 }}
                />
                <select
                  className="dusk-select"
                  value={formData.payment_status}
                  onChange={(e) => setFormData((p) => ({ ...p, payment_status: e.target.value }))}
                  style={{ height: 32, fontSize: 12 }}
                >
                  <option value="pending">Очікує оплату</option>
                  <option value="partially_paid">Передоплата</option>
                  <option value="paid">Оплачено</option>
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-ink-2)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(formData.is_cod)}
                    onChange={(e) => setFormData((p) => ({ ...p, is_cod: e.target.checked }))}
                  />
                  Наложка
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-accent-2)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(formData.is_priority)}
                    onChange={(e) => setFormData((p) => ({ ...p, is_priority: e.target.checked }))}
                  />
                  Пріоритет
                </label>
              </div>

              {formData.is_cod && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <input
                    type="number"
                    className="dusk-input dusk-num"
                    placeholder="Аванс ₴"
                    value={formData.prepayment_amount}
                    onChange={(e) => setFormData((p) => ({ ...p, prepayment_amount: e.target.value }))}
                    style={{ height: 32, fontSize: 12 }}
                  />
                  <input
                    type="number"
                    className="dusk-input dusk-num"
                    placeholder="Наложка ₴"
                    value={formData.cod_amount}
                    onChange={(e) => setFormData((p) => ({ ...p, cod_amount: e.target.value }))}
                    style={{ height: 32, fontSize: 12 }}
                  />
                </div>
              )}

              <DeadlineMiniPicker
                value={formData.due_date}
                days={formData.due_days}
                onChange={(val) => setFormData((p) => ({ ...p, due_date: val }))}
                onDaysChange={(val) => setFormData((p) => ({ ...p, due_days: val }))}
                orders={orders}
              />

              <textarea
                className="dusk-textarea"
                rows={2}
                placeholder="Примітка до замовлення..."
                value={formData.notes}
                onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
                style={{ fontSize: 12 }}
              />
            </div>

            {demoMode && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 9,
                  background: 'var(--color-accent-2-soft)',
                  border: '1px solid var(--color-accent-2-border)',
                  fontSize: 11,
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
                <span>Демо-режим: підтверджую, що хочу створити реальний запис у «Продажі»</span>
              </label>
            )}
          </>
        )}
      </div>

      {/* Footer submit */}
      {context && (
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid var(--color-rule)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexShrink: 0,
            background: 'var(--color-paper-2)'
          }}
        >
          <div>
            <div style={{ fontSize: 10.5, color: 'var(--color-muted)' }}>До сплати</div>
            <div className="dusk-num" style={{ fontSize: 17, fontWeight: 600, color: 'var(--color-ink)' }}>
              {Math.round(effectiveTotal)} ₴
            </div>
          </div>
          <button
            type="button"
            className="dusk-btn dusk-btn--primary"
            onClick={handleCreateSale}
            disabled={saving}
            style={{ flex: 1, maxWidth: 210, height: 38 }}
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            {saving ? 'Зберігаємо...' : 'Створити продаж'}
          </button>
        </div>
      )}
    </div>
  );

  // Mobile Portal Drawer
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
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(8, 10, 18, 0.72)',
                zIndex: 1200
              }}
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
                width: 'min(420px, 100vw)',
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

  // Desktop Inline Column
  return (
    <div
      className="dusk-panel"
      style={{
        height: '100%',
        overflow: 'hidden',
        border: '1px solid var(--color-rule)'
      }}
    >
      {panelInner}
    </div>
  );
}
