"use client";
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bookmark, ChevronDown, Plus, Edit3, Trash2 } from 'lucide-react';
import { getTemplateSummary } from '@/lib/saleTemplatesStore';

export default function SaleTemplatesMenu({
  templates = [],
  channels = [],
  isMobile = false,
  onSelectTemplate,
  onCreateTemplate,
  onEditTemplate,
  onDeleteTemplate
}) {
  const [open, setOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const list = Array.isArray(templates) ? templates : [];

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-block', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="dusk-btn-ghost"
        aria-expanded={open}
        aria-haspopup="menu"
        style={{
          minHeight: isMobile ? 32 : 36,
          padding: isMobile ? '0 10px' : '0 13px',
          fontSize: isMobile ? 12 : 13,
          borderColor: open ? 'var(--color-accent-border)' : undefined,
          background: open ? 'var(--color-accent-soft)' : undefined,
          color: open ? 'var(--color-ink)' : undefined
        }}
        title="Створити замовлення за шаблоном або налаштувати шаблони"
      >
        <Bookmark size={isMobile ? 13 : 14} style={{ color: open || list.length > 0 ? 'var(--color-accent)' : 'var(--color-muted)' }} />
        <span>Шаблони</span>
        {list.length > 0 && (
          <span
            className="dusk-num"
            style={{
              fontSize: 10.5,
              fontWeight: 600,
              padding: '1px 6px',
              borderRadius: 999,
              background: open ? 'var(--color-accent)' : 'var(--color-accent-soft)',
              color: open ? 'var(--color-accent-ink)' : 'var(--color-accent)',
              lineHeight: 1.3
            }}
          >
            {list.length}
          </span>
        )}
        <ChevronDown
          size={12}
          style={{
            color: 'var(--color-muted)',
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform var(--dur-micro, 120ms) ease-out'
          }}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              right: 0,
              width: isMobile ? 'min(calc(100vw - 24px), 340px)' : 370,
              zIndex: 120,
              background: 'var(--color-paper-2)',
              border: '1px solid var(--color-rule)',
              borderRadius: 14,
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55), var(--glass-hi)',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '11px 13px',
                borderBottom: '1px solid var(--color-rule)',
                background: 'var(--color-paper)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-ink)' }}>
                  Шаблони продажів
                </span>
                {list.length > 0 && (
                  <span className="dusk-num" style={{ fontSize: 11, color: 'var(--color-muted)' }}>
                    ({list.length})
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onCreateTemplate?.();
                }}
                className="dusk-facet-pill active"
                style={{ padding: '4px 10px', fontSize: 11.5, fontWeight: 600 }}
              >
                <Plus size={12} />
                <span>Новий</span>
              </button>
            </div>

            {/* Body */}
            {list.length === 0 ? (
              <div
                style={{
                  padding: '20px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 10
                }}
              >
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: 'var(--color-muted)' }}>
                  Збережіть типові позиції, доставку та спосіб оплати — і створюйте повторювані замовлення в 1 клік, заповнюючи лише отримувача.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onCreateTemplate?.();
                  }}
                  className="dusk-btn dusk-btn--primary dusk-btn--sm"
                  style={{ height: 32, padding: '0 13px' }}
                >
                  <Plus size={13} />
                  <span>Створити перший шаблон</span>
                </button>
              </div>
            ) : (
              <div
                style={{
                  maxHeight: 330,
                  overflowY: 'auto',
                  padding: 6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4
                }}
              >
                {list.map((tpl) => {
                  const summary = getTemplateSummary(tpl, channels);
                  const isHovered = hoveredId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      onMouseEnter={() => setHoveredId(tpl.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 5px 4px 4px',
                        borderRadius: 10,
                        background: isHovered ? 'var(--color-paper-3)' : 'var(--color-paper)',
                        border: isHovered ? '1px solid var(--color-accent-border)' : '1px solid var(--color-rule)',
                        transition: 'background-color var(--dur-micro, 120ms) ease-out, border-color var(--dur-micro, 120ms) ease-out'
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onSelectTemplate?.(tpl);
                        }}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          border: 'none',
                          background: 'transparent',
                          padding: '5px 6px',
                          textAlign: 'left',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                          color: 'var(--color-ink)'
                        }}
                      >
                        {/* Line 1: Name + Price */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: 'var(--color-ink)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}
                          >
                            {tpl.name}
                          </span>
                          {summary.totalAmount > 0 && (
                            <span
                              className="dusk-num"
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                color: 'var(--color-accent)',
                                flexShrink: 0
                              }}
                            >
                              {summary.totalAmount.toLocaleString('uk-UA')} ₴
                            </span>
                          )}
                        </div>

                        {/* Line 2: Compact Meta Badges */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                          {summary.itemsLabel && (
                            <span
                              className="dusk-badge dusk-badge--neutral"
                              style={{ fontSize: 10.5, padding: '2px 7px', height: 20, maxWidth: 165, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block', lineHeight: '15px' }}
                            >
                              {summary.itemsLabel}
                            </span>
                          )}
                          {summary.shippingLabel && (
                            <span className="dusk-badge dusk-badge--neutral" style={{ fontSize: 10.5, padding: '2px 7px', height: 20 }}>
                              {summary.shippingLabel}
                            </span>
                          )}
                          {summary.paymentLabel && (
                            <span
                              className={`dusk-badge ${
                                summary.paymentTone === 'periwinkle'
                                  ? 'dusk-badge--periwinkle'
                                  : summary.paymentTone === 'apricot'
                                  ? 'dusk-badge--apricot'
                                  : 'dusk-badge--neutral'
                              }`}
                              style={{ fontSize: 10.5, padding: '2px 7px', height: 20 }}
                            >
                              {summary.paymentLabel}
                            </span>
                          )}
                          {summary.channelLabel && (
                            <span className="dusk-badge dusk-badge--neutral" style={{ fontSize: 10.5, padding: '2px 7px', height: 20 }}>
                              {summary.channelLabel}
                            </span>
                          )}
                          {summary.consumablesCount > 0 && (
                            <span className="dusk-badge dusk-badge--neutral dusk-num" style={{ fontSize: 10.5, padding: '2px 7px', height: 20 }}>
                              +{summary.consumablesCount} розх.
                            </span>
                          )}
                          {summary.hasRecipient && (
                            <span className="dusk-badge dusk-badge--apricot" style={{ fontSize: 10.5, padding: '2px 7px', height: 20 }}>
                              Отримувач
                            </span>
                          )}
                        </div>
                      </button>

                      {/* Action Buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen(false);
                            onEditTemplate?.(tpl);
                          }}
                          className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                          style={{ width: 28, height: 28, padding: 0, borderRadius: 7 }}
                          title="Редагувати шаблон"
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTemplate?.(tpl);
                          }}
                          className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                          style={{
                            width: 28,
                            height: 28,
                            padding: 0,
                            borderRadius: 7,
                            color: 'var(--color-danger)',
                            borderColor: 'var(--color-danger-border)'
                          }}
                          title="Видалити шаблон"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
