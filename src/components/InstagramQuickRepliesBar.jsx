'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, SlidersHorizontal, Plus, Trash2, Check, X, RotateCcw, Edit3, Loader2 } from 'lucide-react';

const CATEGORY_LABELS = {
  general: 'Загальні',
  order: 'Замовлення',
  comment: 'Коментарі'
};

export default function InstagramQuickRepliesBar({
  templates = [],
  context = 'all',
  onSelect,
  onSaveTemplates,
  showToast
}) {
  const [managerOpen, setManagerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState(context === 'comment' ? 'comment' : 'general');
  const [draftText, setDraftText] = useState('');

  const visibleTemplates = useMemo(() => {
    const list = Array.isArray(templates) ? templates : [];
    if (context === 'comment') {
      return [...list].sort((a, b) => {
        const aScore = a.category === 'comment' ? 0 : a.category === 'general' ? 1 : 2;
        const bScore = b.category === 'comment' ? 0 : b.category === 'general' ? 1 : 2;
        return aScore - bScore;
      });
    }
    if (context === 'dm') {
      return [...list].sort((a, b) => {
        const aScore = a.category === 'order' ? 0 : a.category === 'general' ? 1 : 2;
        const bScore = b.category === 'order' ? 0 : b.category === 'general' ? 1 : 2;
        return aScore - bScore;
      });
    }
    return list;
  }, [templates, context]);

  const startNew = () => {
    setEditingId('new');
    setDraftTitle('');
    setDraftCategory(context === 'comment' ? 'comment' : 'order');
    setDraftText('');
  };

  const startEdit = (tpl) => {
    setEditingId(tpl.id);
    setDraftTitle(tpl.title || '');
    setDraftCategory(tpl.category || 'general');
    setDraftText(tpl.text || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftTitle('');
    setDraftText('');
  };

  const persist = async (nextList) => {
    setSaving(true);
    try {
      await onSaveTemplates?.(nextList);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    const title = draftTitle.trim();
    const text = draftText.trim();
    if (!title || !text) {
      showToast?.('Введіть назву та текст шаблону', 'error');
      return;
    }

    let nextList = Array.isArray(templates) ? [...templates] : [];
    if (editingId === 'new') {
      nextList.push({
        id: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        category: draftCategory,
        text
      });
    } else {
      nextList = nextList.map((t) =>
        t.id === editingId ? { ...t, title, category: draftCategory, text } : t
      );
    }

    await persist(nextList);
    cancelEdit();
  };

  const handleDelete = async (id) => {
    const nextList = (Array.isArray(templates) ? templates : []).filter((t) => t.id !== id);
    await persist(nextList);
    if (editingId === id) cancelEdit();
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/instagram/quick-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.templates)) {
        await onSaveTemplates?.(data.templates, true);
        showToast?.('Відновлено стандартні шаблони', 'success');
      } else {
        showToast?.(data?.error || 'Не вдалося відновити шаблони', 'error');
      }
    } catch {
      showToast?.('Помилка з’єднання', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', minWidth: 0, maxWidth: '100%' }}>
      <div
        className="hide-scrollbar"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          flexWrap: 'nowrap',
          overflowX: 'auto',
          paddingBottom: 2,
          minWidth: 0,
          maxWidth: '100%'
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 11,
            color: 'var(--color-muted)',
            flexShrink: 0,
            paddingRight: 2
          }}
        >
          <Zap size={12} style={{ color: 'var(--color-accent-2)' }} />
          <span>Швидко:</span>
        </span>

        {visibleTemplates.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            className="dusk-facet-pill"
            onClick={() => onSelect?.(tpl.text)}
            title={tpl.text}
            style={{
              height: 26,
              padding: '0 10px',
              fontSize: 11.5,
              flexShrink: 0
            }}
          >
            {tpl.title}
          </button>
        ))}

        <button
          type="button"
          className={`dusk-facet-pill ${managerOpen ? 'is-active' : ''}`}
          onClick={() => setManagerOpen((prev) => !prev)}
          style={{
            height: 26,
            padding: '0 10px',
            fontSize: 11.5,
            flexShrink: 0,
            marginLeft: 'auto'
          }}
        >
          <SlidersHorizontal size={11} />
          <span>Шаблони</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {managerOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)' }}>
                  Керування швидкими відповідями
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                    onClick={handleReset}
                    disabled={saving}
                    title="Повернути стандартні шаблони"
                    style={{ height: 26, fontSize: 11 }}
                  >
                    <RotateCcw size={11} /> Скинути
                  </button>
                  <button
                    type="button"
                    className="dusk-btn dusk-btn--primary dusk-btn--sm"
                    onClick={startNew}
                    disabled={saving}
                    style={{ height: 26, fontSize: 11 }}
                  >
                    <Plus size={11} /> Новий
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {editingId && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    style={{ overflow: 'hidden' }}
                  >
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        background: 'var(--color-paper-2)',
                        border: '1px solid var(--color-accent-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8
                      }}
                    >
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          className="dusk-input"
                          placeholder="Назва (наприклад: Реквізити)"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          style={{ flex: '1 1 160px', height: 32, fontSize: 12 }}
                        />
                        <select
                          className="dusk-select"
                          value={draftCategory}
                          onChange={(e) => setDraftCategory(e.target.value)}
                          style={{ width: 140, height: 32, fontSize: 12 }}
                        >
                          <option value="general">Загальні</option>
                          <option value="order">Замовлення</option>
                          <option value="comment">Коментарі</option>
                        </select>
                      </div>
                      <textarea
                        className="dusk-textarea"
                        placeholder="Текст швидкої відповіді..."
                        rows={3}
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        style={{ fontSize: 12.5 }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <button
                          type="button"
                          className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                          onClick={cancelEdit}
                          style={{ height: 28, fontSize: 11.5 }}
                        >
                          <X size={12} /> Скасувати
                        </button>
                        <button
                          type="button"
                          className="dusk-btn dusk-btn--primary dusk-btn--sm"
                          onClick={handleSaveDraft}
                          disabled={saving}
                          style={{ height: 28, fontSize: 11.5 }}
                        >
                          {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                          Зберегти
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                {visibleTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: 'var(--color-paper-2)',
                      border: '1px solid var(--color-rule-soft)'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)' }}>
                          {tpl.title}
                        </span>
                        <span className="dusk-badge dusk-badge--neutral" style={{ fontSize: 10, padding: '2px 6px' }}>
                          {CATEGORY_LABELS[tpl.category] || 'Загальні'}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--color-muted)',
                          marginTop: 3,
                          lineHeight: 1.35,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {tpl.text}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                        onClick={() => startEdit(tpl)}
                        style={{ height: 26, width: 26, padding: 0 }}
                        title="Редагувати"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        type="button"
                        className="dusk-btn dusk-btn--danger dusk-btn--sm"
                        onClick={() => handleDelete(tpl.id)}
                        disabled={saving}
                        style={{ height: 26, width: 26, padding: 0 }}
                        title="Видалити"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
