'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2, AlertCircle, Loader2, Copy, Check, RefreshCw,
  LogOut, Eye, EyeOff, ChevronDown, ShieldCheck, Webhook, Sparkles,
  ExternalLink
} from 'lucide-react';
import InstagramIcon from '@/components/InstagramIcon';

const MODE_OPTIONS = [
  { value: 'auto', label: 'Автовизначення' },
  { value: 'instagram_login', label: 'Instagram Login' },
  { value: 'facebook_graph', label: 'Facebook Page' }
];

export default function InstagramSetupPanel({
  configState,
  onRefreshConfig,
  onEnableDemoMode,
  demoMode,
  showToast,
  isMobile
}) {
  const [apiMode, setApiMode] = useState(configState?.apiMode || 'auto');
  const [accessToken, setAccessToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [igAccountId, setIgAccountId] = useState('');
  const [pageId, setPageId] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [webhookSecretInput, setWebhookSecretInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [refreshingToken, setRefreshingToken] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [pagesToPick, setPagesToPick] = useState([]);
  const [capabilities, setCapabilities] = useState(null);
  const [guideOpen, setGuideOpen] = useState(!configState?.connected);
  const [copiedField, setCopiedField] = useState('');
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (configState?.apiMode && !accessToken) {
      setApiMode(configState.apiMode);
    }
  }, [configState?.apiMode]);

  const webhookUrl = origin ? `${origin}/api/webhooks/instagram` : '/api/webhooks/instagram';
  const verifyToken = configState?.webhook?.verifyToken || '';

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      showToast?.('Скопійовано в буфер обміну', 'success');
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      showToast?.('Не вдалося скопіювати', 'error');
    }
  };

  const handleConnect = async (overridePageId = '', overrideIgAccountId = '') => {
    if (!accessToken.trim()) {
      showToast?.('Вставте Access Token від Meta / Instagram', 'error');
      return;
    }
    setConnecting(true);
    try {
      const res = await fetch('/api/instagram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'connect',
          apiMode,
          accessToken: accessToken.trim(),
          igAccountId: overrideIgAccountId || igAccountId.trim(),
          pageId: overridePageId || pageId.trim(),
          appSecret: appSecret.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast?.(data?.error || 'Не вдалося підключити Instagram', 'error');
        return;
      }

      if (data.needsPageSelection && Array.isArray(data.pages)) {
        setPagesToPick(data.pages);
        showToast?.('Оберіть потрібну Facebook-сторінку зі списку', 'info');
        return;
      }

      setPagesToPick([]);
      setCapabilities(data.capabilities || null);
      setAccessToken('');
      setAppSecret('');
      await onRefreshConfig?.(true);
      showToast?.(
        `Instagram @${data?.account?.username || ''} успішно підключено!`,
        'success'
      );
    } catch {
      showToast?.('Помилка з’єднання при підключенні Instagram', 'error');
    } finally {
      setConnecting(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/instagram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test' })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast?.(data?.error || 'Помилка перевірки прав API', 'error');
        return;
      }
      setCapabilities(data.capabilities);
      const allOk =
        data.capabilities?.profile?.ok &&
        data.capabilities?.messages?.ok &&
        data.capabilities?.comments?.ok;
      showToast?.(
        allOk ? 'Усі права API працюють!' : 'Деякі дозволи Meta потребують уваги',
        allOk ? 'success' : 'error'
      );
    } catch {
      showToast?.('Помилка перевірки прав API', 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleRefreshToken = async () => {
    setRefreshingToken(true);
    try {
      const res = await fetch('/api/instagram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'refreshToken' })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast?.(data?.error || 'Не вдалося оновити токен', 'error');
        return;
      }
      await onRefreshConfig?.();
      showToast?.('Токен Instagram подовжено на 60 днів!', 'success');
    } catch {
      showToast?.('Помилка оновлення токена', 'error');
    } finally {
      setRefreshingToken(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      const res = await fetch('/api/instagram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disconnect' })
      });
      if (res.ok) {
        setCapabilities(null);
        await onRefreshConfig?.();
        showToast?.('Instagram відключено', 'info');
      }
    } catch {
      showToast?.('Помилка відключення', 'error');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleRegenerateVerify = async () => {
    setSavingWebhook(true);
    try {
      const res = await fetch('/api/instagram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerateVerifyToken' })
      });
      if (res.ok) {
        await onRefreshConfig?.();
        showToast?.('Згенеровано новий Verify Token', 'success');
      }
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleSaveWebhookSecret = async () => {
    if (!webhookSecretInput.trim()) {
      showToast?.('Введіть App Secret з налаштувань Meta App', 'error');
      return;
    }
    setSavingWebhook(true);
    try {
      const res = await fetch('/api/instagram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'saveWebhookSettings',
          appSecret: webhookSecretInput.trim()
        })
      });
      if (res.ok) {
        setWebhookSecretInput('');
        await onRefreshConfig?.();
        showToast?.('App Secret збережено (підпис Webhook увімкнено)', 'success');
      } else {
        const d = await res.json().catch(() => ({}));
        showToast?.(d?.error || 'Помилка збереження App Secret', 'error');
      }
    } finally {
      setSavingWebhook(false);
    }
  };

  const connected = Boolean(configState?.connected);
  const account = configState?.account;
  const expiryLabel = account?.tokenExpiresAt
    ? new Date(account.tokenExpiresAt).toLocaleDateString('uk-UA')
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Demo Mode CTA when not connected */}
      {!connected && (
        <div
          className="dusk-panel"
          style={{
            padding: isMobile ? 14 : 18,
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            alignItems: isMobile ? 'stretch' : 'center',
            justifyContent: 'space-between',
            gap: 12,
            border: '1px solid var(--color-accent-2-border)',
            background: 'var(--color-accent-2-soft)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--color-paper-2)',
                border: '1px solid var(--color-accent-2-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-accent-2)',
                flexShrink: 0
              }}
            >
              <Sparkles size={16} />
            </div>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--color-ink)' }}>
                {demoMode ? 'Зараз увімкнено демо-режим' : 'Хочете спершу подивитися, як це працює?'}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--color-ink-2)', marginTop: 2, lineHeight: 1.4 }}>
                {demoMode
                  ? 'Ви можете тестувати Direct, коментарі, шаблони та розпізнавання замовлень Gemini на тестових переписках, поки налаштовуєте Meta App.'
                  : 'Відкрийте інтерактивний демо-режим із прикладами повідомлень, коментарів і ШІ-заповненням НП ще до підключення Meta API.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="dusk-btn dusk-btn--ghost"
            onClick={() => onEnableDemoMode?.(!demoMode)}
            style={{
              borderColor: 'var(--color-accent-2-border)',
              color: 'var(--color-accent-2)',
              background: 'var(--color-paper-2)'
            }}
          >
            <Sparkles size={14} />
            {demoMode ? 'Вимкнути демо' : 'Переглянути в демо-режимі'}
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1.15fr) minmax(0, 0.85fr)',
          gap: 16,
          alignItems: 'start'
        }}
      >
        {/* Connection Card */}
        <div className="dusk-panel" style={{ padding: isMobile ? 16 : 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: connected ? 'var(--color-accent-soft)' : 'var(--color-paper-3)',
                  border: `1px solid ${connected ? 'var(--color-accent-border)' : 'var(--color-rule)'}`,
                  color: connected ? 'var(--color-accent)' : 'var(--color-ink-2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <InstagramIcon size={18} />
              </div>
              <div>
                <h2 className="dusk-heading" style={{ fontSize: 17 }}>
                  {connected ? 'Підключений акаунт' : 'Підключення Meta / Instagram API'}
                </h2>
                <p className="dusk-subheading" style={{ fontSize: 12, marginTop: 2 }}>
                  Підтримується Instagram Login (без FB-сторінки) та Facebook Page API
                </p>
              </div>
            </div>
            {connected && (
              <span className="dusk-badge dusk-badge--periwinkle">
                <span className="dusk-dot dusk-dot--periwinkle" style={{ width: 6, height: 6 }} />
                Активно
              </span>
            )}
          </div>

          {connected && account && (
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'var(--color-paper)',
                border: '1px solid var(--color-rule)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {account.profilePictureUrl ? (
                    <img
                      src={account.profilePictureUrl}
                      alt={account.username || 'Instagram'}
                      style={{ width: 42, height: 42, borderRadius: 999, objectFit: 'cover', border: '1px solid var(--color-rule)' }}
                    />
                  ) : (
                    <div className="dusk-initial" style={{ width: 42, height: 42, fontSize: 15 }}>
                      {(account.username || 'IG').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--color-ink)' }}>
                      @{account.username || 'instagram_account'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--color-muted)', marginTop: 2, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <span>
                        {configState.apiMode === 'facebook_graph'
                          ? (account.pageName ? 'Facebook Page API' : 'Meta Unified API')
                          : 'Instagram Login API'}
                      </span>
                      {account.pageName && <span>· {account.pageName}</span>}
                      <span className="dusk-num">· Токен: {configState.maskedToken}</span>
                    </div>
                    {expiryLabel && (
                      <div className="dusk-num" style={{ fontSize: 11.5, color: 'var(--color-accent-2)', marginTop: 2 }}>
                        Орієнтовно діє до: {expiryLabel}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                  onClick={handleTest}
                  disabled={testing}
                >
                  {testing ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />}
                  Перевірити права API
                </button>

                {configState.apiMode === 'instagram_login' && (
                  <button
                    type="button"
                    className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                    onClick={handleRefreshToken}
                    disabled={refreshingToken}
                  >
                    {refreshingToken ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                    Оновити токен (+60 дн.)
                  </button>
                )}

                <button
                  type="button"
                  className="dusk-btn dusk-btn--danger dusk-btn--sm"
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                  style={{ marginLeft: isMobile ? 0 : 'auto' }}
                >
                  <LogOut size={13} />
                  Відключити
                </button>
              </div>

              {capabilities && (
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 8 }}>
                  {[
                    { key: 'profile', label: 'Профіль' },
                    { key: 'messages', label: 'Direct' },
                    { key: 'comments', label: 'Коментарі' }
                  ].map((cap) => {
                    const info = capabilities[cap.key];
                    const ok = Boolean(info?.ok);
                    return (
                      <div
                        key={cap.key}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 9,
                          background: ok ? 'var(--color-accent-soft)' : 'var(--color-danger-soft)',
                          border: `1px solid ${ok ? 'var(--color-accent-border)' : 'var(--color-danger-border)'}`,
                          fontSize: 12,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 3
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: ok ? 'var(--color-accent)' : 'var(--color-danger)', fontWeight: 600 }}>
                          {ok ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                          <span>{cap.label}: {ok ? 'OK' : 'Помилка'}</span>
                        </div>
                        {!ok && info?.error && (
                          <div style={{ fontSize: 10.5, color: 'var(--color-ink-2)', lineHeight: 1.3 }}>
                            {info.error}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Mode selector + token input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-muted)' }}>
              {connected ? 'Перепідключити або оновити токен вручну:' : '1. Оберіть тип токена Meta:'}
            </div>
            <div className="dusk-segmented" style={{ width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
              {MODE_OPTIONS.map((opt) => {
                const active = apiMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`dusk-segmented__item ${active ? 'active' : ''}`}
                    onClick={() => setApiMode(opt.value)}
                    style={{ position: 'relative', background: 'transparent', boxShadow: 'none' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="ig-setup-mode-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 7,
                          background: 'var(--color-paper-3)',
                          border: '1px solid var(--color-accent-border)',
                          zIndex: 0
                        }}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1 }}>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div>
              <label style={{ fontSize: 12, color: 'var(--color-muted)', display: 'block', marginBottom: 6 }}>
                2. Access Token (`IG...` або `EAA...`)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showToken ? 'text' : 'password'}
                  className="dusk-input"
                  placeholder="Вставте довгостроковий токен доступу Meta / Instagram..."
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  style={{ paddingRight: 40, fontSize: 12.5 }}
                />
                <button
                  type="button"
                  onClick={() => setShowToken((p) => !p)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-muted)',
                    cursor: 'pointer',
                    padding: 2
                  }}
                >
                  {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Advanced optional IDs */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((p) => !p)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-muted)',
                  fontSize: 12,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                <ChevronDown
                  size={13}
                  style={{
                    transform: showAdvanced ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.18s ease'
                  }}
                />
                <span>Додатково (App Secret, Page ID, IG Account ID)</span>
              </button>

              <AnimatePresence initial={false}>
                {showAdvanced && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    style={{ overflow: 'hidden' }}
                  >
                    <div
                      style={{
                        paddingTop: 10,
                        display: 'grid',
                        gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                        gap: 10
                      }}
                    >
                      <div>
                        <label style={{ fontSize: 11.5, color: 'var(--color-muted)', display: 'block', marginBottom: 4 }}>
                          IG Account ID (опціонально)
                        </label>
                        <input
                          type="text"
                          className="dusk-input"
                          placeholder="178414..."
                          value={igAccountId}
                          onChange={(e) => setIgAccountId(e.target.value)}
                          style={{ height: 34, fontSize: 12 }}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, color: 'var(--color-muted)', display: 'block', marginBottom: 4 }}>
                          Facebook Page ID (для FB режиму)
                        </label>
                        <input
                          type="text"
                          className="dusk-input"
                          placeholder="102938..."
                          value={pageId}
                          onChange={(e) => setPageId(e.target.value)}
                          style={{ height: 34, fontSize: 12 }}
                        />
                      </div>
                      <div style={{ gridColumn: isMobile ? 'auto' : '1 / -1' }}>
                        <label style={{ fontSize: 11.5, color: 'var(--color-muted)', display: 'block', marginBottom: 4 }}>
                          Meta App Secret (для перевірки підпису Webhook)
                        </label>
                        <input
                          type="password"
                          className="dusk-input"
                          placeholder="Залиште порожнім, якщо вже задано в налаштуваннях"
                          value={appSecret}
                          onChange={(e) => setAppSecret(e.target.value)}
                          style={{ height: 34, fontSize: 12 }}
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Multiple FB pages selector */}
            <AnimatePresence initial={false}>
              {pagesToPick.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  style={{ overflow: 'hidden' }}
                >
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: 'var(--color-paper)',
                      border: '1px solid var(--color-accent-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-ink)' }}>
                      Знайдено кілька сторінок — оберіть ваш Instagram:
                    </div>
                    {pagesToPick.map((p) => (
                      <button
                        key={p.pageId || p.igAccountId}
                        type="button"
                        className="dusk-btn dusk-btn--ghost"
                        onClick={() => handleConnect(p.pageId || '', p.igAccountId || '')}
                        style={{ justifyContent: 'space-between', height: 42 }}
                      >
                        <span style={{ fontWeight: 600 }}>@{p.username}</span>
                        <span style={{ fontSize: 11.5, color: 'var(--color-muted)' }}>{p.pageName}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              className="dusk-btn dusk-btn--primary"
              onClick={() => handleConnect('')}
              disabled={connecting || !accessToken.trim()}
              style={{ width: isMobile ? '100%' : 'fit-content' }}
            >
              {connecting ? <Loader2 size={15} className="animate-spin" /> : <InstagramIcon size={15} />}
              {connecting ? 'Перевіряємо та підключаємо...' : 'Підключити Instagram'}
            </button>
          </div>
        </div>

        {/* Webhook Card */}
        <div className="dusk-panel" style={{ padding: isMobile ? 16 : 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--color-paper-3)',
                border: '1px solid var(--color-rule)',
                color: 'var(--color-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Webhook size={16} />
            </div>
            <div>
              <h2 className="dusk-heading" style={{ fontSize: 16 }}>Webhook для миттєвих подій</h2>
              <p className="dusk-subheading" style={{ fontSize: 12, marginTop: 2 }}>
                Скопіюйте у Meta Developers → Webhooks (поля: messages, comments)
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={{ fontSize: 11.5, color: 'var(--color-muted)', display: 'block', marginBottom: 4 }}>
                Callback URL
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="dusk-input dusk-num"
                  readOnly
                  value={webhookUrl}
                  style={{ height: 34, fontSize: 11.5 }}
                />
                <button
                  type="button"
                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                  onClick={() => copyText('url', webhookUrl)}
                  style={{ height: 34, width: 34, padding: 0 }}
                  title="Копіювати URL"
                >
                  {copiedField === 'url' ? <Check size={13} style={{ color: 'var(--color-accent)' }} /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 11.5, color: 'var(--color-muted)', display: 'block', marginBottom: 4 }}>
                Verify Token
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="dusk-input dusk-num"
                  readOnly
                  value={verifyToken || 'Завантаження...'}
                  style={{ height: 34, fontSize: 11.5 }}
                />
                <button
                  type="button"
                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                  onClick={() => copyText('verify', verifyToken)}
                  disabled={!verifyToken}
                  style={{ height: 34, width: 34, padding: 0 }}
                  title="Копіювати Verify Token"
                >
                  {copiedField === 'verify' ? <Check size={13} style={{ color: 'var(--color-accent)' }} /> : <Copy size={13} />}
                </button>
                <button
                  type="button"
                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                  onClick={handleRegenerateVerify}
                  disabled={savingWebhook}
                  style={{ height: 34, width: 34, padding: 0 }}
                  title="Згенерувати новий токен"
                >
                  <RefreshCw size={13} />
                </button>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 11.5, color: 'var(--color-muted)', display: 'block', marginBottom: 4 }}>
                App Secret {configState?.hasAppSecret ? '· ✅ задано' : '(рекомендовано для безпеки)'}
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="password"
                  className="dusk-input"
                  placeholder={configState?.hasAppSecret ? 'Введіть новий, щоб замінити...' : 'Meta App Secret для HMAC-SHA256...'}
                  value={webhookSecretInput}
                  onChange={(e) => setWebhookSecretInput(e.target.value)}
                  style={{ height: 34, fontSize: 12 }}
                />
                <button
                  type="button"
                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                  onClick={handleSaveWebhookSecret}
                  disabled={savingWebhook || !webhookSecretInput.trim()}
                  style={{ height: 34 }}
                >
                  Зберегти
                </button>
              </div>
            </div>
          </div>

          <div
            style={{
              padding: 10,
              borderRadius: 10,
              background: 'var(--color-paper)',
              border: '1px solid var(--color-rule-soft)',
              fontSize: 11.5,
              color: 'var(--color-muted)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Отримано подій Webhook:</span>
              <span className="dusk-num" style={{ color: 'var(--color-ink)', fontWeight: 600 }}>
                {configState?.webhook?.recentCount || 0}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Останній сигнал:</span>
              <span className="dusk-num" style={{ color: configState?.webhook?.lastReceivedAt ? 'var(--color-accent)' : 'var(--color-muted)' }}>
                {configState?.webhook?.lastReceivedAt
                  ? new Date(configState.webhook.lastReceivedAt).toLocaleString('uk-UA')
                  : 'Ще не надходило'}
              </span>
            </div>
          </div>

          <div className="dusk-apricot-strip" style={{ fontSize: 11.5 }}>
            Панель працює й без Webhook завдяки автооновленню кожні 30 сек, але Webhook фіксує події миттєво (на продакшн-домені з HTTPS).
          </div>
        </div>
      </div>

      {/* Expandable Step-by-Step Guide */}
      <div className="dusk-panel" style={{ overflow: 'hidden' }}>
        <button
          type="button"
          onClick={() => setGuideOpen((p) => !p)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            background: 'transparent',
            border: 'none',
            color: 'var(--color-ink)',
            fontSize: 13.5,
            fontWeight: 600,
            cursor: 'pointer',
            textAlign: 'left'
          }}
        >
          <span>Покрокова інструкція: як отримати токен і підключити ANDE_3D</span>
          <ChevronDown
            size={16}
            style={{
              color: 'var(--color-muted)',
              transform: guideOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.2s ease'
            }}
          />
        </button>

        <AnimatePresence initial={false}>
          {guideOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ overflow: 'hidden' }}
            >
              <div
                style={{
                  padding: '0 20px 20px',
                  borderTop: '1px solid var(--color-rule-soft)',
                  paddingTop: 16,
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                  gap: 16,
                  fontSize: 12.5,
                  color: 'var(--color-ink-2)',
                  lineHeight: 1.55
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontWeight: 600, color: 'var(--color-accent)' }}>
                    Варіант А: Instagram Login (найпростіший, без FB-сторінки)
                  </div>
                  <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <li>У додатку Instagram перевірте, що увімкнено <b>Професійний акаунт (Business або Creator)</b>.</li>
                    <li>
                      В Instagram: <i>Налаштування → Повідомлення та відповіді на розповіді → Дозволити доступ до повідомлень</i> (увімкнути).
                    </li>
                    <li>
                      На{' '}
                      <a
                        href="https://developers.facebook.com/apps"
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: 'var(--color-accent)', textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                      >
                        Meta Developers <ExternalLink size={11} />
                      </a>{' '}
                      створіть застосунок типу <b>Business</b> та додайте продукт <b>Instagram</b>.
                    </li>
                    <li>Увімкніть дозволи: <code>instagram_business_basic</code>, <code>instagram_business_manage_messages</code>, <code>instagram_business_manage_comments</code>.</li>
                    <li>Згенеруйте довгостроковий токен (<code>IG...</code>) та вставте його вище — ми автоматично визначимо ID і зможете подовжувати його в 1 клік.</li>
                  </ol>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontWeight: 600, color: 'var(--color-accent-2)' }}>
                    Варіант Б: Facebook Page + Instagram Business
                  </div>
                  <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <li>Прив’яжіть Instagram Business до вашої Facebook-сторінки магазину.</li>
                    <li>У Meta Developers → Graph API Explorer згенеруйте User/Page токен (<code>EAA...</code>) із правами:</li>
                    <li>
                      <code>instagram_basic</code>, <code>instagram_manage_messages</code>,{' '}
                      <code>pages_messaging</code>, <code>instagram_manage_comments</code>,{' '}
                      <code>pages_show_list</code>, <code>pages_read_engagement</code>,{' '}
                      <code>pages_manage_metadata</code>.
                    </li>
                    <li>Обміняйте короткий токен на довгостроковий (Long-Lived Page Token або System User Token).</li>
                    <li>Вставте токен вище — якщо у вас кілька сторінок, адмінка дасть обрати потрібну.</li>
                    <li>
                      <b>Важливо (Development vs Live):</b> поки Meta App у режимі <i>Development / Standard Access</i>,
                      Meta може блокувати відправку Direct через API клієнтам, які не додані як <i>Testers</i> (помилка{' '}
                      <code>10/2534022</code>). Для всіх клієнтів переведіть застосунок у режим <b>Live</b> та пройдіть{' '}
                      <b>App Review (Advanced Access)</b> або перевірте підключення через <b>Instagram Login</b>.
                    </li>
                  </ol>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
