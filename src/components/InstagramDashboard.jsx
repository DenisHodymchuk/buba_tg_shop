'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageCircle, MessageSquare, Settings, RefreshCw, Search, Send,
  Sparkles, Loader2, ArrowLeft, ShoppingBag, CornerDownRight, ExternalLink,
  Clock, CheckCircle2, AlertCircle, X
} from 'lucide-react';
import InstagramIcon from '@/components/InstagramIcon';
import InstagramSetupPanel from '@/components/InstagramSetupPanel';
import InstagramQuickRepliesBar from '@/components/InstagramQuickRepliesBar';
import InstagramQuickSalePanel from '@/components/InstagramQuickSalePanel';
import {
  DEMO_IG_ACCOUNT,
  DEMO_CONVERSATIONS,
  DEMO_MEDIA,
  DEMO_COMMENTS
} from '@/lib/instagramDemoData';

const SEEN_STORAGE_KEY = 'ig_seen_state';

function formatShortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
}

function getInitials(name = '') {
  const clean = String(name || '').replace(/^@/, '').trim();
  if (!clean) return 'IG';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export default function InstagramDashboard({
  supabase,
  orders = [],
  products = [],
  showToast,
  isMobile: isMobileProp,
  onOrderCreated,
  onOpenOrderInSales,
  onUnreadCountChange
}) {
  const [viewportMobile, setViewportMobile] = useState(false);
  const [isNarrowDesktop, setIsNarrowDesktop] = useState(false);
  useEffect(() => {
    const check = () => {
      setViewportMobile(window.innerWidth < 768);
      setIsNarrowDesktop(window.innerWidth < 1220);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  const isMobile = typeof isMobileProp === 'boolean' ? isMobileProp : viewportMobile;

  const [activeTab, setActiveTab] = useState('setup'); // 'dm' | 'comments' | 'setup'
  const [configState, setConfigState] = useState({ connected: false, apiMode: 'auto', account: null, webhook: {} });
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [demoMode, setDemoMode] = useState(false);

  const [quickReplies, setQuickReplies] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [convError, setConvError] = useState(null);
  const [selectedConvId, setSelectedConvId] = useState(null);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [mediaList, setMediaList] = useState([]);
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentsError, setCommentsError] = useState(null);

  // Filters
  const [convSearch, setConvSearch] = useState('');
  const [convFilter, setConvFilter] = useState('all'); // 'all' | 'unread' | 'has_order' | 'window24'
  const [commentFilter, setCommentFilter] = useState('all'); // 'all' | 'unanswered' | 'answered'
  const [selectedMediaId, setSelectedMediaId] = useState('');

  // Composer states
  const [dmDraft, setDmDraft] = useState('');
  const [sendingDm, setSendingDm] = useState(false);
  const [activeCommentAction, setActiveCommentAction] = useState(null); // { id, mode: 'public' | 'private' }
  const [commentReplyDraft, setCommentReplyDraft] = useState('');
  const [sendingCommentReply, setSendingCommentReply] = useState(false);

  // Quick Sale side panel state
  const [salePanelOpen, setSalePanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1220 : true
  );
  const [commentSaleContext, setCommentSaleContext] = useState(null);
  const [aiSeedRequest, setAiSeedRequest] = useState(null);

  // Unread tracking
  const [seenMap, setSeenMap] = useState({});
  const didInitialTabRef = useRef(false);
  const messagesContainerRef = useRef(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(SEEN_STORAGE_KEY);
        if (raw) setSeenMap(JSON.parse(raw) || {});
      } catch {
        // ignore
      }
    }
  }, []);

  const markConvSeen = useCallback((convId, timestampIso) => {
    if (!convId || !timestampIso) return;
    setSeenMap((prev) => {
      if (prev[convId] === timestampIso) return prev;
      const next = { ...prev, [convId]: timestampIso };
      if (typeof window !== 'undefined') {
        localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(next));
      }
      return next;
    });
  }, []);

  const loadConfig = useCallback(async (forceOpenWorkspace = false) => {
    try {
      const res = await fetch('/api/instagram/config', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setConfigState(data);
        if (!didInitialTabRef.current || forceOpenWorkspace) {
          didInitialTabRef.current = true;
          if (data.connected) {
            setDemoMode(false);
            setActiveTab((prev) => (prev === 'setup' || forceOpenWorkspace ? 'dm' : prev));
          } else {
            setActiveTab('setup');
          }
        }
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  const loadQuickReplies = useCallback(async () => {
    try {
      const res = await fetch('/api/instagram/quick-replies', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.templates)) {
        setQuickReplies(data.templates);
      }
    } catch {
      // ignore
    }
  }, []);

  const saveQuickRepliesList = useCallback(async (nextList, alreadySaved = false) => {
    if (alreadySaved) {
      setQuickReplies(nextList);
      return;
    }
    try {
      const res = await fetch('/api/instagram/quick-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templates: nextList })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.templates)) {
        setQuickReplies(data.templates);
        showToast?.('Шаблони відповідей збережено', 'success');
      } else {
        showToast?.(data?.error || 'Не вдалося зберегти шаблони', 'error');
      }
    } catch {
      showToast?.('Помилка збереження шаблонів', 'error');
    }
  }, [showToast]);

  const fetchConversationsList = useCallback(async (silent = false) => {
    if (demoMode) {
      setConversations((prev) => (prev.length ? prev : DEMO_CONVERSATIONS));
      setConvError(null);
      return;
    }
    if (!configState.connected) {
      setConversations([]);
      return;
    }
    if (!silent) setLoadingConvs(true);
    setConvError(null);
    try {
      const res = await fetch('/api/instagram/conversations', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        setConvError(data?.error || 'Помилка завантаження Direct');
        return;
      }
      setConversations(Array.isArray(data.conversations) ? data.conversations : []);
    } catch {
      setConvError('Не вдалося зв’язатися з сервером');
    } finally {
      if (!silent) setLoadingConvs(false);
    }
  }, [demoMode, configState.connected]);

  const fetchCommentsList = useCallback(async (silent = false) => {
    if (demoMode) {
      setMediaList((prev) => (prev.length ? prev : DEMO_MEDIA));
      setComments((prev) => (prev.length ? prev : DEMO_COMMENTS));
      setCommentsError(null);
      return;
    }
    if (!configState.connected) {
      setMediaList([]);
      setComments([]);
      return;
    }
    if (!silent) setLoadingComments(true);
    setCommentsError(null);
    try {
      const res = await fetch('/api/instagram/comments', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        setCommentsError(data?.error || 'Помилка завантаження коментарів');
        return;
      }
      setMediaList(Array.isArray(data.media) ? data.media : []);
      setComments(Array.isArray(data.comments) ? data.comments : []);
    } catch {
      setCommentsError('Не вдалося зв’язатися з сервером');
    } finally {
      if (!silent) setLoadingComments(false);
    }
  }, [demoMode, configState.connected]);

  useEffect(() => {
    loadConfig();
    loadQuickReplies();
  }, [loadConfig, loadQuickReplies]);

  useEffect(() => {
    if (loadingConfig) return;
    if (configState.connected || demoMode) {
      fetchConversationsList(false);
      fetchCommentsList(false);
    }
  }, [loadingConfig, configState.connected, demoMode, fetchConversationsList, fetchCommentsList]);

  // 30-second gentle background polling when connected & visible
  useEffect(() => {
    if (!configState.connected || demoMode) return;
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetchConversationsList(true);
      fetchCommentsList(true);
    }, 30000);
    return () => clearInterval(id);
  }, [configState.connected, demoMode, fetchConversationsList, fetchCommentsList]);

  const handleEnableDemoMode = (enable) => {
    setDemoMode(enable);
    if (enable) {
      setConversations(DEMO_CONVERSATIONS);
      setMediaList(DEMO_MEDIA);
      setComments(DEMO_COMMENTS);
      setSelectedConvId(isMobile ? null : DEMO_CONVERSATIONS[0].id);
      setActiveTab('dm');
      showToast?.('Демо-режим увімкнено', 'info');
    } else {
      setConversations([]);
      setMediaList([]);
      setComments([]);
      setSelectedConvId(null);
      if (!configState.connected) setActiveTab('setup');
    }
  };

  // Auto-select first conversation on desktop when loaded
  useEffect(() => {
    if (!isMobile && !selectedConvId && conversations.length > 0 && activeTab === 'dm') {
      setSelectedConvId(conversations[0].id);
    }
  }, [isMobile, selectedConvId, conversations, activeTab]);

  // Load full thread messages when selecting a real conversation
  const handleSelectConversation = async (conv) => {
    setSelectedConvId(conv.id);
    setCommentSaleContext(null);
    markConvSeen(conv.id, conv.updatedTime);

    if (demoMode || !configState.connected) return;
    setLoadingMsgs(true);
    try {
      const res = await fetch(`/api/instagram/conversations?conversationId=${encodeURIComponent(conv.id)}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.messages)) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conv.id
              ? {
                  ...c,
                  messages: data.messages,
                  within24h: data.within24h ?? c.within24h,
                  hoursLeft24h: data.hoursLeft24h ?? c.hoursLeft24h,
                  lastMessage: data.messages[data.messages.length - 1] || c.lastMessage
                }
              : c
          )
        );
      }
    } catch {
      // keep preview messages
    } finally {
      setLoadingMsgs(false);
    }
  };

  // Index Instagram orders by username / conversationId for fast badges
  const orderIndex = useMemo(() => {
    const byUser = new Map();
    const byConv = new Map();
    let totalCount = 0;
    let totalSum = 0;

    (Array.isArray(orders) ? orders : []).forEach((ord) => {
      if (ord.source === 'instagram' && ord.status !== 'cancelled' && ord.status !== 'returned') {
        totalCount += 1;
        totalSum += parseFloat(ord.total || 0);
      }
      const d = ord?.shipping_details || {};
      const u = String(d.ig_username || '').replace(/^@/, '').toLowerCase().trim();
      const cid = String(d.ig_conversation_id || '').trim();
      if (u) byUser.set(u, (byUser.get(u) || 0) + 1);
      if (cid) byConv.set(cid, (byConv.get(cid) || 0) + 1);
    });

    return { byUser, byConv, totalCount, totalSum: Math.round(totalSum) };
  }, [orders]);

  const isConvUnread = useCallback(
    (c) => {
      if (!c || c.lastMessageIsFromMe) return false;
      const seenAt = seenMap[c.id];
      if (!seenAt) return true;
      return new Date(c.updatedTime || 0).getTime() > new Date(seenAt).getTime();
    },
    [seenMap]
  );

  const unreadDmsCount = useMemo(
    () => conversations.filter((c) => isConvUnread(c)).length,
    [conversations, isConvUnread]
  );
  const unansweredCommentsCount = useMemo(
    () => comments.filter((c) => !c.isRepliedByUs).length,
    [comments]
  );

  useEffect(() => {
    onUnreadCountChange?.(configState.connected ? unreadDmsCount + unansweredCommentsCount : 0);
  }, [configState.connected, unreadDmsCount, unansweredCommentsCount, onUnreadCountChange]);

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      const uname = String(c.customer?.username || '').toLowerCase();
      const hasOrder =
        orderIndex.byConv.has(c.id) || (uname && orderIndex.byUser.has(uname));

      if (convFilter === 'unread' && !isConvUnread(c)) return false;
      if (convFilter === 'has_order' && !hasOrder) return false;
      if (convFilter === 'window24' && !c.within24h) return false;

      if (q) {
        const hay = `${uname} ${c.customer?.name || ''} ${c.lastMessage?.text || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [conversations, convSearch, convFilter, orderIndex, isConvUnread]);

  const filteredComments = useMemo(() => {
    return comments.filter((c) => {
      if (selectedMediaId && c.mediaId !== selectedMediaId) return false;
      if (commentFilter === 'unanswered' && c.isRepliedByUs) return false;
      if (commentFilter === 'answered' && !c.isRepliedByUs) return false;
      return true;
    });
  }, [comments, selectedMediaId, commentFilter]);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) || null,
    [conversations, selectedConvId]
  );

  // Keep latest message visible when opening or receiving messages in a thread
  useEffect(() => {
    if (activeTab !== 'dm' || !selectedConvId) return;
    const el = messagesContainerRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(raf);
  }, [activeTab, selectedConvId, selectedConv?.messages?.length]);

  // Build context for InstagramQuickSalePanel
  const activeSaleContext = useMemo(() => {
    if (activeTab === 'comments' || commentSaleContext) {
      return commentSaleContext;
    }
    if (!selectedConv) return null;
    const customerMsgs = (selectedConv.messages || [])
      .filter((m) => !m.isFromMe && m.text)
      .map((m) => m.text)
      .join('\n');
    return {
      type: 'dm',
      username: selectedConv.customer?.username || '',
      userId: selectedConv.customer?.id || '',
      conversationId: selectedConv.id,
      rawMessagesText: customerMsgs
    };
  }, [activeTab, commentSaleContext, selectedConv]);

  // Send Direct message
  const handleSendDm = async () => {
    const text = dmDraft.trim();
    if (!text || !selectedConv || sendingDm) return;

    setSendingDm(true);
    const optimistic = {
      id: `local_${Date.now()}`,
      text,
      createdTime: new Date().toISOString(),
      isFromMe: true,
      senderUsername: demoMode ? DEMO_IG_ACCOUNT.username : (configState?.account?.username || ''),
      attachments: [],
      story: null
    };

    try {
      if (!demoMode) {
        const res = await fetch('/api/instagram/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientId: selectedConv.customer?.id,
            text
          })
        });
        const data = await res.json();
        if (!res.ok || data.ok === false) {
          showToast?.(data?.error || 'Не вдалося надіслати повідомлення', 'error');
          return;
        }
        optimistic.id = data.messageId || optimistic.id;
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConv.id
            ? {
                ...c,
                messages: [...(c.messages || []), optimistic],
                lastMessage: optimistic,
                lastMessageIsFromMe: true,
                updatedTime: optimistic.createdTime
              }
            : c
        )
      );
      markConvSeen(selectedConv.id, optimistic.createdTime);
      setDmDraft('');
      showToast?.(demoMode ? 'Повідомлення надіслано (демо)' : 'Повідомлення надіслано', 'success');
    } catch {
      showToast?.('Помилка надсилання повідомлення', 'error');
    } finally {
      setSendingDm(false);
    }
  };

  // Send comment public reply or private DM reply
  const handleSendCommentAction = async (comment) => {
    const text = commentReplyDraft.trim();
    if (!text || !activeCommentAction || sendingCommentReply) return;

    setSendingCommentReply(true);
    try {
      if (activeCommentAction.mode === 'private') {
        if (!demoMode) {
          const res = await fetch('/api/instagram/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ commentId: comment.id, text })
          });
          const data = await res.json();
          if (!res.ok || data.ok === false) {
            showToast?.(data?.error || 'Не вдалося надіслати приватну відповідь', 'error');
            return;
          }
        }
        showToast?.(
          demoMode ? 'Приватну відповідь у Direct надіслано (демо)' : 'Відповідь надіслано клієнту в Direct!',
          'success'
        );
      } else {
        let replyObj = {
          id: `reply_${Date.now()}`,
          text,
          username: demoMode ? DEMO_IG_ACCOUNT.username : (configState?.account?.username || 'ande_3d'),
          timestamp: new Date().toISOString(),
          likeCount: 0,
          isFromMe: true
        };
        if (!demoMode) {
          const res = await fetch('/api/instagram/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ commentId: comment.id, message: text })
          });
          const data = await res.json();
          if (!res.ok || data.ok === false) {
            showToast?.(data?.error || 'Не вдалося відповісти на коментар', 'error');
            return;
          }
          if (data.reply) replyObj = data.reply;
        }
        setComments((prev) =>
          prev.map((c) =>
            c.id === comment.id
              ? { ...c, replies: [...(c.replies || []), replyObj], isRepliedByUs: true }
              : c
          )
        );
        showToast?.(demoMode ? 'Відповідь на коментар додано (демо)' : 'Відповідь опубліковано!', 'success');
      }

      setCommentReplyDraft('');
      setActiveCommentAction(null);
    } catch {
      showToast?.('Помилка надсилання відповіді', 'error');
    } finally {
      setSendingCommentReply(false);
    }
  };

  const handleOpenSaleForComment = (comment) => {
    setCommentSaleContext({
      type: 'comment',
      username: comment.username || '',
      userId: comment.userId || '',
      commentId: comment.id,
      mediaId: comment.mediaId,
      mediaCaption: comment.mediaCaption,
      text: comment.text,
      rawMessagesText: comment.text
    });
    setSalePanelOpen(true);
  };

  const handleInsertConfirmation = (summaryText) => {
    if (activeTab === 'dm' && selectedConv) {
      setDmDraft(summaryText);
      if (isMobile) setSalePanelOpen(false);
      showToast?.('Підтвердження вставлено в поле відповіді', 'success');
    } else if (commentSaleContext?.commentId) {
      setActiveCommentAction({ id: commentSaleContext.commentId, mode: 'private' });
      setCommentReplyDraft(summaryText);
      if (isMobile) setSalePanelOpen(false);
      showToast?.('Підтвердження вставлено для відповіді в Direct', 'success');
    }
  };

  const activeAccount = demoMode ? DEMO_IG_ACCOUNT : configState?.account;
  const isWorkspaceReady = Boolean(configState?.connected || demoMode);

  const tabs = [
    { id: 'dm', label: 'Direct', icon: MessageCircle, count: unreadDmsCount || null },
    { id: 'comments', label: 'Коментарі', icon: MessageSquare, count: unansweredCommentsCount || null },
    { id: 'setup', label: 'Підключення', icon: Settings, count: null }
  ];

  const handleRefreshAll = () => {
    loadConfig();
    if (isWorkspaceReady) {
      fetchConversationsList(false);
      fetchCommentsList(false);
      showToast?.('Дані Instagram оновлено', 'success');
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        height: !isMobile && activeTab === 'dm' && isWorkspaceReady ? 'calc(100vh - 78px)' : 'auto',
        minHeight: !isMobile && activeTab === 'dm' && isWorkspaceReady ? 420 : 'auto',
        overflow: !isMobile && activeTab === 'dm' && isWorkspaceReady ? 'hidden' : 'visible'
      }}
    >
      {/* Compact Header */}
      <div
        className="dusk-glass"
        style={{
          padding: isMobile ? '10px 12px' : '10px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: isMobile ? 8 : 0,
          flexShrink: 0,
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: isMobile ? 'wrap' : 'nowrap',
            minWidth: 0
          }}
        >
          {/* Left: Brand + @handle + compact desktop inline stats */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: isMobile ? '1 1 auto' : '0 1 auto' }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 9,
                background: isWorkspaceReady ? 'var(--color-accent-soft)' : 'var(--color-paper-3)',
                border: `1px solid ${isWorkspaceReady ? 'var(--color-accent-border)' : 'var(--color-rule)'}`,
                color: isWorkspaceReady ? 'var(--color-accent)' : 'var(--color-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <InstagramIcon size={15} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'nowrap', minWidth: 0 }}>
                <h1 className="dusk-heading" style={{ fontSize: isMobile ? 16 : 17, whiteSpace: 'nowrap' }}>
                  Instagram
                </h1>
                {demoMode && (
                  <span className="dusk-badge dusk-badge--apricot" style={{ fontSize: 10, padding: '2px 7px', flexShrink: 0 }}>
                    Демо
                  </span>
                )}
                {!demoMode && configState?.connected && (
                  <span className="dusk-badge dusk-badge--periwinkle" style={{ fontSize: 10, padding: '2px 7px', flexShrink: 0 }}>
                    <span className="dusk-dot dusk-dot--periwinkle" style={{ width: 5, height: 5 }} />
                    @{activeAccount?.username || 'connected'}
                  </span>
                )}
                {!isMobile && isWorkspaceReady && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      marginLeft: 6,
                      paddingLeft: 10,
                      borderLeft: '1px solid var(--color-rule)',
                      minWidth: 0,
                      overflow: 'hidden'
                    }}
                  >
                    <span className="dusk-badge dusk-badge--neutral dusk-num" style={{ fontSize: 11, padding: '3px 8px', flexShrink: 0 }}>
                      Direct: <strong style={{ color: 'var(--color-ink)', marginLeft: 3 }}>{conversations.length}</strong>
                    </span>
                    <span
                      className={`dusk-badge dusk-num ${unansweredCommentsCount > 0 ? 'dusk-badge--apricot' : 'dusk-badge--neutral'}`}
                      style={{ fontSize: 11, padding: '3px 8px', flexShrink: 0 }}
                    >
                      Комент.: <strong style={{ marginLeft: 3 }}>{unansweredCommentsCount}</strong>
                    </span>
                    <span className="dusk-badge dusk-badge--periwinkle dusk-num" style={{ fontSize: 11, padding: '3px 8px', flexShrink: 0 }}>
                      Продажі: <strong style={{ marginLeft: 3 }}>{orderIndex.totalCount}</strong>
                      <span style={{ opacity: 0.78, marginLeft: 4 }}>· {orderIndex.totalSum} ₴</span>
                    </span>
                  </div>
                )}
              </div>
              {!isMobile && (activeTab === 'setup' || !isWorkspaceReady) && (
                <p className="dusk-subheading" style={{ fontSize: 11.5, marginTop: 2 }}>
                  Direct-повідомлення, коментарі під публікаціями та швидке створення продажів
                </p>
              )}
            </div>
          </div>

          {/* Right: Segmented tabs + refresh */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, width: isMobile ? '100%' : 'auto', justifyContent: isMobile ? 'space-between' : 'flex-end' }}>
            <div className="dusk-segmented" style={{ padding: 2 }}>
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={`dusk-segmented__item ${active ? 'active' : ''}`}
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id !== 'comments') setCommentSaleContext(null);
                    }}
                    style={{ position: 'relative', background: 'transparent', boxShadow: 'none', height: 28, padding: isMobile ? '0 8px' : '0 10px', fontSize: 12 }}
                  >
                    {active && (
                      <motion.span
                        layoutId="ig-main-tab-pill"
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
                    <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Icon size={13} />
                      <span>{tab.label}</span>
                      {tab.count > 0 && (
                        <span
                          className="dusk-num"
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '1px 5px',
                            borderRadius: 999,
                            background: 'var(--color-accent-2-soft)',
                            color: 'var(--color-accent-2)'
                          }}
                        >
                          {tab.count}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="dusk-btn dusk-btn--ghost dusk-btn--sm"
              onClick={handleRefreshAll}
              disabled={loadingConvs || loadingComments}
              style={{ height: 32, width: 32, padding: 0 }}
              title="Оновити"
            >
              <RefreshCw size={13} className={loadingConvs || loadingComments ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Mobile compact inline stats strip */}
        {isMobile && (
          <div className="hide-scrollbar" style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', flexWrap: 'nowrap', minWidth: 0 }}>
            <span className="dusk-badge dusk-badge--neutral dusk-num" style={{ fontSize: 10.5, padding: '2px 7px', flexShrink: 0 }}>
              Direct: {conversations.length}
              {unreadDmsCount > 0 ? ` (${unreadDmsCount} нові)` : ''}
            </span>
            <span className={`dusk-badge dusk-num ${unansweredCommentsCount > 0 ? 'dusk-badge--apricot' : 'dusk-badge--neutral'}`} style={{ fontSize: 10.5, padding: '2px 7px', flexShrink: 0 }}>
              Комент.: {unansweredCommentsCount}
            </span>
            <span className="dusk-badge dusk-badge--periwinkle dusk-num" style={{ fontSize: 10.5, padding: '2px 7px', flexShrink: 0 }}>
              Продажі: {orderIndex.totalCount} · {orderIndex.totalSum} ₴
            </span>
          </div>
        )}
      </div>

      {/* Body with smooth AnimatePresence tab switch */}
      {loadingConfig ? (
        <div className="dusk-panel" style={{ padding: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--color-muted)' }}>
          <Loader2 size={18} className="animate-spin" /> Завантажуємо Instagram...
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {activeTab === 'setup' ? (
            <motion.div
              key="ig-tab-setup"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              <InstagramSetupPanel
                configState={configState}
                onRefreshConfig={loadConfig}
                onEnableDemoMode={handleEnableDemoMode}
                demoMode={demoMode}
                showToast={showToast}
                isMobile={isMobile}
              />
            </motion.div>
          ) : !isWorkspaceReady ? (
            <motion.div
              key="ig-tab-empty"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="dusk-panel"
              style={{ padding: isMobile ? 24 : 44, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
            >
              <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--color-accent-soft)', border: '1px solid var(--color-accent-border)', color: 'var(--color-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <InstagramIcon size={24} />
              </div>
              <h2 className="dusk-heading" style={{ fontSize: 20 }}>Підключіть ваш Instagram</h2>
              <p className="dusk-subheading" style={{ maxWidth: 460 }}>
                Щоб читати повідомлення Direct, відповідати на коментарі та створювати замовлення в 1 клік, підключіть Meta API або спробуйте демо-режим.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="dusk-btn dusk-btn--primary" onClick={() => setActiveTab('setup')}>
                  <Settings size={15} /> Налаштувати підключення
                </button>
                <button type="button" className="dusk-btn dusk-btn--ghost" onClick={() => handleEnableDemoMode(true)}>
                  <Sparkles size={15} style={{ color: 'var(--color-accent-2)' }} /> Спробувати демо-режим
                </button>
              </div>
            </motion.div>
          ) : activeTab === 'dm' ? (
            <motion.div
              key="ig-tab-dm"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              style={{
                flex: 1,
                display: 'grid',
                gridTemplateColumns: isMobile
                  ? 'minmax(0, 1fr)'
                  : salePanelOpen && !isNarrowDesktop
                    ? 'minmax(215px, 248px) minmax(0, 1fr) minmax(350px, 395px)'
                    : 'minmax(220px, 260px) minmax(0, 1fr)',
                gridTemplateRows: isMobile ? 'auto' : 'minmax(0, 1fr)',
                gap: 10,
                width: '100%',
                maxWidth: '100%',
                minWidth: 0,
                minHeight: isMobile ? 480 : 0,
                maxHeight: isMobile ? 'none' : '100%',
                overflow: isMobile ? 'visible' : 'hidden'
              }}
            >
              {/* Left Column: Conversation list */}
              {(!isMobile || !selectedConvId) && (
                <div
                  className="dusk-panel"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    border: '1px solid var(--color-rule)',
                    minWidth: 0,
                    minHeight: isMobile ? 420 : 0,
                    height: isMobile ? 'auto' : '100%',
                    maxHeight: isMobile ? 'none' : '100%'
                  }}
                >
                  <div style={{ padding: 12, borderBottom: '1px solid var(--color-rule)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ position: 'relative' }}>
                      <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-muted)' }} />
                      <input
                        type="text"
                        className="dusk-input"
                        placeholder="Пошук @username або тексту..."
                        value={convSearch}
                        onChange={(e) => setConvSearch(e.target.value)}
                        style={{ height: 32, paddingLeft: 30, fontSize: 12 }}
                      />
                    </div>
                    <div className="hide-scrollbar" style={{ display: 'flex', gap: 5, overflowX: 'auto', flexWrap: 'nowrap' }}>
                      {[
                        { id: 'all', label: 'Всі' },
                        { id: 'unread', label: 'Нові' },
                        { id: 'has_order', label: 'Є продаж' },
                        { id: 'window24', label: '24 год' }
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`dusk-facet-pill ${convFilter === f.id ? 'is-active' : ''}`}
                          onClick={() => setConvFilter(f.id)}
                          style={{ height: 24, fontSize: 11, padding: '0 9px', flexShrink: 0 }}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {convError && (
                      <div style={{ padding: 12, fontSize: 12, color: 'var(--color-danger)', background: 'var(--color-danger-soft)', borderRadius: 9, margin: 4 }}>
                        {convError}
                      </div>
                    )}
                    {loadingConvs && conversations.length === 0 ? (
                      <div style={{ padding: 24, textAlign: 'center', color: 'var(--color-muted)', fontSize: 12 }}>
                        <Loader2 size={16} className="animate-spin" />
                      </div>
                    ) : filteredConversations.length === 0 ? (
                      <div style={{ padding: 24, textAlign: 'center', color: 'var(--color-muted)', fontSize: 12 }}>
                        Діалогів не знайдено
                      </div>
                    ) : (
                      filteredConversations.map((conv) => {
                        const active = conv.id === selectedConvId;
                        const unread = isConvUnread(conv);
                        const uname = String(conv.customer?.username || '').toLowerCase();
                        const linkedCount = (orderIndex.byConv.get(conv.id) || 0) || (uname ? (orderIndex.byUser.get(uname) || 0) : 0);

                        return (
                          <button
                            key={conv.id}
                            type="button"
                            onClick={() => handleSelectConversation(conv)}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 10,
                              padding: '10px 10px',
                              borderRadius: 10,
                              border: `1px solid ${active ? 'var(--color-accent-border)' : 'transparent'}`,
                              background: active ? 'var(--color-accent-soft)' : 'transparent',
                              cursor: 'pointer',
                              textAlign: 'left',
                              transition: 'background-color 0.14s ease'
                            }}
                          >
                            <div className="dusk-initial" style={{ width: 34, height: 34, fontSize: 11.5 }}>
                              {getInitials(conv.customer?.name || conv.customer?.username)}
                            </div>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                <span style={{ fontSize: 12.5, fontWeight: unread ? 700 : 600, color: 'var(--color-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  @{conv.customer?.username || conv.customer?.name}
                                </span>
                                <span className="dusk-num" style={{ fontSize: 10.5, color: 'var(--color-muted)', flexShrink: 0 }}>
                                  {formatShortTime(conv.updatedTime)}
                                </span>
                              </div>
                              <div
                                style={{
                                  fontSize: 11.5,
                                  color: unread ? 'var(--color-ink-2)' : 'var(--color-muted)',
                                  marginTop: 2,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                              >
                                {conv.lastMessageIsFromMe ? 'Ви: ' : ''}
                                {conv.lastMessage?.text || (conv.lastMessage?.attachments?.length ? '[Вкладення]' : 'Повідомлення')}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                                {unread && <span className="dusk-dot dusk-dot--apricot" style={{ width: 6, height: 6 }} />}
                                {linkedCount > 0 && (
                                  <span className="dusk-badge dusk-badge--periwinkle" style={{ fontSize: 10, padding: '1px 6px' }}>
                                    {linkedCount} зам.
                                  </span>
                                )}
                                {!conv.within24h && (
                                  <span className="dusk-badge dusk-badge--neutral" style={{ fontSize: 9.5, padding: '1px 5px', opacity: 0.75 }}>
                                    &gt;24г
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Middle Column: Active chat thread */}
              {(!isMobile || selectedConvId) && (
                <div
                  className="dusk-panel"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    border: '1px solid var(--color-rule)',
                    minWidth: 0,
                    minHeight: isMobile ? 'calc(100vh - 220px)' : 0,
                    height: isMobile ? 'auto' : '100%',
                    maxHeight: isMobile ? 'none' : '100%'
                  }}
                >
                  {!selectedConv ? (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted)', fontSize: 13 }}>
                      Оберіть діалог ліворуч
                    </div>
                  ) : (
                    <>
                      {/* Chat Header */}
                      <div
                        style={{
                          padding: '11px 14px',
                          borderBottom: '1px solid var(--color-rule)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexShrink: 0
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          {isMobile && (
                            <button
                              type="button"
                              className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                              onClick={() => setSelectedConvId(null)}
                              style={{ width: 30, height: 30, padding: 0 }}
                            >
                              <ArrowLeft size={14} />
                            </button>
                          )}
                          <div className="dusk-initial" style={{ width: 32, height: 32, fontSize: 11 }}>
                            {getInitials(selectedConv.customer?.name || selectedConv.customer?.username)}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--color-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              @{selectedConv.customer?.username || selectedConv.customer?.name}
                            </div>
                            <div className="dusk-num" style={{ fontSize: 11, color: selectedConv.within24h ? 'var(--color-accent)' : 'var(--color-accent-2)', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Clock size={10} />
                              {selectedConv.within24h
                                ? `Вікно відповіді: ~${selectedConv.hoursLeft24h} год`
                                : 'Поза 24-год. вікном Meta'}
                            </div>
                          </div>
                        </div>

                        {(isMobile || !salePanelOpen || isNarrowDesktop) && (
                          <button
                            type="button"
                            className="dusk-btn dusk-btn--primary dusk-btn--sm"
                            onClick={() => setSalePanelOpen(true)}
                          >
                            <ShoppingBag size={13} /> Продаж
                          </button>
                        )}
                      </div>

                      {/* Messages list */}
                      <div
                        ref={messagesContainerRef}
                        style={{ flex: 1, minHeight: 0, minWidth: 0, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 9 }}
                      >
                        {loadingMsgs && (
                          <div style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--color-muted)' }}>
                            <Loader2 size={13} className="animate-spin" style={{ display: 'inline', marginRight: 6 }} />
                            Підтягуємо історію...
                          </div>
                        )}
                        {(selectedConv.messages || []).map((msg) => (
                          <div
                            key={msg.id}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: msg.isFromMe ? 'flex-end' : 'flex-start',
                              gap: 3
                            }}
                          >
                            {msg.story && (
                              <span className="dusk-badge dusk-badge--neutral" style={{ fontSize: 10, padding: '1px 6px' }}>
                                {msg.story.kind === 'reply' ? 'Відповідь на сторіс' : 'Згадка в сторіс'}
                              </span>
                            )}
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, maxWidth: '86%' }}>
                              <div
                                style={{
                                  padding: '9px 12px',
                                  borderRadius: msg.isFromMe ? '13px 13px 4px 13px' : '13px 13px 13px 4px',
                                  background: msg.isFromMe ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                                  border: `1px solid ${msg.isFromMe ? 'var(--color-accent-border)' : 'var(--color-rule)'}`,
                                  color: 'var(--color-ink)',
                                  fontSize: 13,
                                  lineHeight: 1.45,
                                  whiteSpace: 'pre-wrap',
                                  wordBreak: 'break-word'
                                }}
                              >
                                {msg.text}
                                {Array.isArray(msg.attachments) && msg.attachments.map((att, i) => (
                                  <div key={i} style={{ marginTop: msg.text ? 6 : 0 }}>
                                    {att.type === 'image' && att.url ? (
                                      <img
                                        src={att.url}
                                        alt="Вкладення"
                                        style={{ maxWidth: 220, maxHeight: 220, borderRadius: 8, display: 'block' }}
                                      />
                                    ) : att.url ? (
                                      <a
                                        href={att.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{ color: 'var(--color-accent)', fontSize: 12, textDecoration: 'underline' }}
                                      >
                                        Відкрити вкладення
                                      </a>
                                    ) : null}
                                  </div>
                                ))}
                              </div>

                              {!msg.isFromMe && msg.text && (
                                <button
                                  type="button"
                                  className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                                  onClick={() => {
                                    setSalePanelOpen(true);
                                    setAiSeedRequest({ text: msg.text, ts: Date.now() });
                                  }}
                                  title="Розібрати реквізити через Gemini ШІ у продаж"
                                  style={{ height: 26, width: 26, padding: 0, borderRadius: 8, flexShrink: 0 }}
                                >
                                  <Sparkles size={12} style={{ color: 'var(--color-accent)' }} />
                                </button>
                              )}
                            </div>
                            <span className="dusk-num" style={{ fontSize: 10.5, color: 'var(--color-muted)', padding: '0 4px' }}>
                              {formatShortTime(msg.createdTime)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Composer + Quick Replies */}
                      <div
                        style={{
                          padding: 12,
                          borderTop: '1px solid var(--color-rule)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          flexShrink: 0,
                          background: 'var(--color-paper-2)'
                        }}
                      >
                        <InstagramQuickRepliesBar
                          templates={quickReplies}
                          context="dm"
                          onSelect={(txt) => setDmDraft((prev) => (prev ? `${prev}\n${txt}` : txt))}
                          onSaveTemplates={saveQuickRepliesList}
                          showToast={showToast}
                        />

                        {!selectedConv.within24h && (
                          <div className="dusk-apricot-strip" style={{ fontSize: 11.5, padding: '6px 10px' }}>
                            З останнього повідомлення клієнта минуло понад 24 години — Meta може відхилити відповідь у Direct.
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', minWidth: 0, width: '100%' }}>
                          <textarea
                            className="dusk-textarea"
                            rows={2}
                            placeholder="Напишіть відповідь у Direct (Enter — надіслати)..."
                            value={dmDraft}
                            onChange={(e) => setDmDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSendDm();
                              }
                            }}
                            style={{ flex: 1, minWidth: 0, fontSize: 13, minHeight: 42, maxHeight: 110, resize: 'none' }}
                          />
                          <button
                            type="button"
                            className="dusk-btn dusk-btn--primary"
                            onClick={handleSendDm}
                            disabled={sendingDm || !dmDraft.trim()}
                            style={{ height: 44, width: 44, padding: 0, flexShrink: 0 }}
                            title="Надіслати"
                          >
                            {sendingDm ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Right Column: Inline Quick Sale Panel (Desktop) */}
              {!isMobile && salePanelOpen && !isNarrowDesktop && (
                <InstagramQuickSalePanel
                  supabase={supabase}
                  products={products}
                  orders={orders}
                  context={activeSaleContext}
                  aiSeedRequest={aiSeedRequest}
                  onClearAiSeedRequest={() => setAiSeedRequest(null)}
                  onOrderCreated={onOrderCreated}
                  onOpenOrderInSales={onOpenOrderInSales}
                  onInsertConfirmation={handleInsertConfirmation}
                  showToast={showToast}
                  isMobile={false}
                  isOpen={true}
                  onClose={() => setSalePanelOpen(false)}
                  demoMode={demoMode}
                />
              )}
            </motion.div>
          ) : (
            /* COMMENTS TAB */
            <motion.div
              key="ig-tab-comments"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              style={{
                display: 'grid',
                gridTemplateColumns: !isMobile && commentSaleContext && !isNarrowDesktop
                  ? 'minmax(0, 1fr) minmax(355px, 405px)'
                  : 'minmax(0, 1fr)',
                gap: 12,
                alignItems: 'start',
                width: '100%',
                maxWidth: '100%',
                minWidth: 0
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: '100%', minWidth: 0 }}>
                {/* Filters + Media Strip */}
                <div className="dusk-panel" style={{ padding: 11, display: 'flex', flexDirection: 'column', gap: 9, width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box', overflow: 'hidden' }}>
                  <div className="hide-scrollbar" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', overflowX: 'auto', minWidth: 0, maxWidth: '100%' }}>
                    {[
                      { id: 'all', label: `Всі (${comments.length})` },
                      { id: 'unanswered', label: `Без відповіді (${unansweredCommentsCount})` },
                      { id: 'answered', label: `З відповіддю (${comments.length - unansweredCommentsCount})` }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`dusk-facet-pill ${commentFilter === f.id ? 'is-active' : ''}`}
                        onClick={() => setCommentFilter(f.id)}
                        style={{ flexShrink: 0 }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {mediaList.length > 0 && (
                    <div className="hide-scrollbar" style={{ display: 'flex', gap: 8, overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: 2, minWidth: 0, maxWidth: '100%' }}>
                      <button
                        type="button"
                        className={`dusk-facet-pill ${!selectedMediaId ? 'is-active' : ''}`}
                        onClick={() => setSelectedMediaId('')}
                        style={{ height: 42, flexShrink: 0 }}
                      >
                        Усі публікації
                      </button>
                      {mediaList.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedMediaId(selectedMediaId === m.id ? '' : m.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            height: 42,
                            padding: '3px 10px 3px 4px',
                            borderRadius: 10,
                            border: `1px solid ${selectedMediaId === m.id ? 'var(--color-accent-border)' : 'var(--color-rule)'}`,
                            background: selectedMediaId === m.id ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                            color: 'var(--color-ink-2)',
                            cursor: 'pointer',
                            flexShrink: 0,
                            maxWidth: 210
                          }}
                        >
                          {m.thumbnailUrl ? (
                            <img src={m.thumbnailUrl} alt="" style={{ width: 34, height: 34, borderRadius: 7, objectFit: 'cover', flexShrink: 0 }} />
                          ) : (
                            <div style={{ width: 34, height: 34, borderRadius: 7, background: 'var(--color-paper-3)', flexShrink: 0 }} />
                          )}
                          <span style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {m.caption || m.mediaType}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {commentsError && (
                  <div style={{ padding: 12, borderRadius: 10, background: 'var(--color-danger-soft)', border: '1px solid var(--color-danger-border)', color: 'var(--color-danger)', fontSize: 12.5 }}>
                    {commentsError}
                  </div>
                )}

                {loadingComments && comments.length === 0 ? (
                  <div className="dusk-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--color-muted)' }}>
                    <Loader2 size={18} className="animate-spin" />
                  </div>
                ) : filteredComments.length === 0 ? (
                  <div className="dusk-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--color-muted)', fontSize: 13 }}>
                    Коментарів за цим фільтром немає
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: '100%', minWidth: 0 }}>
                    {filteredComments.map((c) => {
                      const actionHere = activeCommentAction?.id === c.id ? activeCommentAction : null;
                      return (
                        <div
                          key={c.id}
                          className="dusk-panel"
                          style={{
                            padding: isMobile ? 12 : 14,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 9,
                            width: '100%',
                            maxWidth: '100%',
                            minWidth: 0,
                            boxSizing: 'border-box',
                            overflow: 'hidden',
                            border: `1px solid ${!c.isRepliedByUs ? 'var(--color-accent-2-border)' : 'var(--color-rule)'}`
                          }}
                        >
                          {/* Top row: post preview + status */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                              {c.mediaThumbnail && (
                                <img
                                  src={c.mediaThumbnail}
                                  alt=""
                                  style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', flexShrink: 0, border: '1px solid var(--color-rule)' }}
                                />
                              )}
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--color-ink)' }}>
                                    @{c.username}
                                  </span>
                                  <span className="dusk-num" style={{ fontSize: 11, color: 'var(--color-muted)' }}>
                                    {formatShortTime(c.timestamp)}
                                  </span>
                                  {c.isRepliedByUs ? (
                                    <span className="dusk-badge dusk-badge--periwinkle" style={{ fontSize: 10, padding: '2px 7px' }}>
                                      <CheckCircle2 size={10} /> Відповіли
                                    </span>
                                  ) : (
                                    <span className="dusk-badge dusk-badge--apricot" style={{ fontSize: 10, padding: '2px 7px' }}>
                                      <AlertCircle size={10} /> Чекає відповіді
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11.5, color: 'var(--color-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                  {c.mediaCaption || 'Публікація Instagram'}
                                </div>
                              </div>
                            </div>
                            {c.mediaPermalink && (
                              <a
                                href={c.mediaPermalink}
                                target="_blank"
                                rel="noreferrer"
                                className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                                style={{ height: 28, width: 28, padding: 0 }}
                                title="Відкрити публікацію"
                              >
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>

                          {/* Comment body */}
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: 10,
                              background: 'var(--color-paper)',
                              border: '1px solid var(--color-rule-soft)',
                              color: 'var(--color-ink)',
                              fontSize: 13.5,
                              lineHeight: 1.45
                            }}
                          >
                            {c.text}
                          </div>

                          {/* Existing Replies */}
                          {Array.isArray(c.replies) && c.replies.length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 14, borderLeft: '2px solid var(--color-rule)' }}>
                              {c.replies.map((r) => (
                                <div
                                  key={r.id}
                                  style={{
                                    padding: '7px 10px',
                                    borderRadius: 9,
                                    background: r.isFromMe ? 'var(--color-accent-soft)' : 'var(--color-paper)',
                                    border: `1px solid ${r.isFromMe ? 'var(--color-accent-border)' : 'var(--color-rule-soft)'}`,
                                    fontSize: 12.5,
                                    color: 'var(--color-ink-2)'
                                  }}
                                >
                                  <span style={{ fontWeight: 600, color: r.isFromMe ? 'var(--color-accent)' : 'var(--color-ink)', marginRight: 6 }}>
                                    @{r.username}
                                  </span>
                                  <span>{r.text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Action buttons */}
                          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className={`dusk-btn dusk-btn--sm ${actionHere?.mode === 'public' ? 'dusk-btn--primary' : 'dusk-btn--ghost'}`}
                              onClick={() => {
                                if (actionHere?.mode === 'public') {
                                  setActiveCommentAction(null);
                                } else {
                                  setActiveCommentAction({ id: c.id, mode: 'public' });
                                  setCommentReplyDraft('');
                                }
                              }}
                            >
                              <CornerDownRight size={13} /> Відповісти
                            </button>
                            <button
                              type="button"
                              className={`dusk-btn dusk-btn--sm ${actionHere?.mode === 'private' ? 'dusk-btn--primary' : 'dusk-btn--ghost'}`}
                              onClick={() => {
                                if (actionHere?.mode === 'private') {
                                  setActiveCommentAction(null);
                                } else {
                                  setActiveCommentAction({ id: c.id, mode: 'private' });
                                  setCommentReplyDraft('');
                                }
                              }}
                            >
                              <MessageCircle size={13} /> У Direct
                            </button>
                            <button
                              type="button"
                              className="dusk-btn dusk-btn--ghost dusk-btn--sm"
                              onClick={() => handleOpenSaleForComment(c)}
                              style={{ borderColor: 'var(--color-accent-border)', color: 'var(--color-accent)', marginLeft: isMobile ? 0 : 'auto' }}
                            >
                              <ShoppingBag size={13} /> Створити продаж
                            </button>
                          </div>

                          {/* Expandable inline reply box */}
                          <AnimatePresence initial={false}>
                            {actionHere && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                style={{ overflow: 'hidden' }}
                              >
                                <div
                                  style={{
                                    paddingTop: 8,
                                    borderTop: '1px solid var(--color-rule-soft)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8
                                  }}
                                >
                                  <div style={{ fontSize: 11.5, color: actionHere.mode === 'private' ? 'var(--color-accent-2)' : 'var(--color-accent)', fontWeight: 600 }}>
                                    {actionHere.mode === 'private'
                                      ? `Приватна відповідь у Direct для @${c.username} (ліміт Meta: 1 раз до 7 днів)`
                                      : `Публічна відповідь під коментарем @${c.username}`}
                                  </div>
                                  <InstagramQuickRepliesBar
                                    templates={quickReplies}
                                    context={actionHere.mode === 'private' ? 'dm' : 'comment'}
                                    onSelect={(txt) => setCommentReplyDraft((prev) => (prev ? `${prev}\n${txt}` : txt))}
                                    onSaveTemplates={saveQuickRepliesList}
                                    showToast={showToast}
                                  />
                                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', minWidth: 0, width: '100%' }}>
                                    <textarea
                                      className="dusk-textarea"
                                      rows={2}
                                      placeholder="Введіть текст відповіді..."
                                      value={commentReplyDraft}
                                      onChange={(e) => setCommentReplyDraft(e.target.value)}
                                      style={{ flex: 1, minWidth: 0, fontSize: 12.5, minHeight: 42, resize: 'none' }}
                                    />
                                    <button
                                      type="button"
                                      className="dusk-btn dusk-btn--primary"
                                      onClick={() => handleSendCommentAction(c)}
                                      disabled={sendingCommentReply || !commentReplyDraft.trim()}
                                      style={{ height: 42, flexShrink: 0 }}
                                    >
                                      {sendingCommentReply ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                                      {actionHere.mode === 'private' ? 'В Direct' : 'Опублікувати'}
                                    </button>
                                    <button
                                      type="button"
                                      className="dusk-btn dusk-btn--ghost"
                                      onClick={() => setActiveCommentAction(null)}
                                      style={{ height: 42, width: 42, padding: 0, flexShrink: 0 }}
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Desktop Quick Sale Column for Comments */}
              {!isMobile && commentSaleContext && !isNarrowDesktop && (
                <div
                  style={{
                    position: 'sticky',
                    top: 0,
                    height: 'calc(100vh - 140px)',
                    minHeight: 420,
                    maxHeight: 'calc(100vh - 140px)',
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: 0,
                    overflow: 'hidden'
                  }}
                >
                  <InstagramQuickSalePanel
                    supabase={supabase}
                    products={products}
                    orders={orders}
                    context={commentSaleContext}
                    aiSeedRequest={aiSeedRequest}
                    onClearAiSeedRequest={() => setAiSeedRequest(null)}
                    onOrderCreated={onOrderCreated}
                    onOpenOrderInSales={onOpenOrderInSales}
                    onInsertConfirmation={handleInsertConfirmation}
                    showToast={showToast}
                    isMobile={false}
                    isOpen={true}
                    onClose={() => setCommentSaleContext(null)}
                    demoMode={demoMode}
                  />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Slide-over drawer for mobile OR narrow desktop (<1260px) */}
      {(isMobile || isNarrowDesktop) && isWorkspaceReady && (activeTab === 'dm' || activeTab === 'comments') && (
        <InstagramQuickSalePanel
          supabase={supabase}
          products={products}
          orders={orders}
          context={activeSaleContext}
          aiSeedRequest={aiSeedRequest}
          onClearAiSeedRequest={() => setAiSeedRequest(null)}
          onOrderCreated={onOrderCreated}
          onOpenOrderInSales={onOpenOrderInSales}
          onInsertConfirmation={handleInsertConfirmation}
          showToast={showToast}
          isMobile={true}
          isOpen={Boolean((isMobile || isNarrowDesktop) && salePanelOpen && activeSaleContext)}
          onClose={() => setSalePanelOpen(false)}
          demoMode={demoMode}
        />
      )}
    </div>
  );
}
