import { NextResponse } from 'next/server';
import {
  loadIgConfig,
  recordWebhookEvent,
  verifyMetaSignature
} from '@/lib/instagramServer';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('hub.mode');
    const token = searchParams.get('hub.verify_token');
    const challenge = searchParams.get('hub.challenge') || '';

    const cfg = await loadIgConfig();
    const expectedToken = String(
      cfg?.verifyToken || process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || ''
    ).trim();

    if (mode === 'subscribe' && expectedToken && token === expectedToken) {
      return new Response(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    return new Response('Forbidden', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  } catch (err) {
    console.error('GET /api/webhooks/instagram error:', err);
    return new Response('Error', { status: 500 });
  }
}

export async function POST(req) {
  try {
    // Must read raw text BEFORE JSON parsing so HMAC-SHA256 matches exact Meta bytes
    const rawBody = await req.text();
    const cfg = await loadIgConfig();
    const appSecret = String(cfg?.appSecret || process.env.INSTAGRAM_APP_SECRET || '').trim();

    if (appSecret) {
      const signature = req.headers.get('x-hub-signature-256') || '';
      const valid = verifyMetaSignature(rawBody, signature, appSecret);
      if (!valid) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 403 });
      }
    }

    let payload = {};
    try {
      payload = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const entries = Array.isArray(payload?.entry) ? payload.entry : [];
    const summaries = [];

    for (const entry of entries) {
      if (Array.isArray(entry?.messaging)) {
        for (const ev of entry.messaging) {
          if (ev?.message) {
            summaries.push({
              type: ev.message.is_echo ? 'message_echo' : 'message',
              senderId: ev.sender?.id || null,
              preview: ev.message.text || (ev.message.attachments ? '[Вкладення]' : '')
            });
          } else if (ev?.postback) {
            summaries.push({
              type: 'postback',
              senderId: ev.sender?.id || null,
              preview: ev.postback.title || ev.postback.payload || ''
            });
          }
        }
      }

      if (Array.isArray(entry?.changes)) {
        for (const ch of entry.changes) {
          if (ch?.field === 'comments' || ch?.field === 'live_comments') {
            const val = ch.value || {};
            summaries.push({
              type: 'comment',
              senderId: val.from?.id || null,
              username: val.from?.username || null,
              preview: val.text || '',
              mediaId: val.media?.id || null,
              commentId: val.id || null
            });
          } else if (ch?.field === 'messages') {
            const val = ch.value || {};
            summaries.push({
              type: 'message',
              senderId: val.sender?.id || null,
              preview: val.message?.text || ''
            });
          }
        }
      }
    }

    if (summaries.length > 0) {
      await recordWebhookEvent(summaries);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/webhooks/instagram error:', err);
    return NextResponse.json({ ok: false, error: err?.message || 'Webhook error' }, { status: 500 });
  }
}
