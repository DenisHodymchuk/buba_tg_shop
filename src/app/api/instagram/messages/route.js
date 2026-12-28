import { NextResponse } from 'next/server';
import { loadIgConfig, sendDirectMessage } from '@/lib/instagramServer';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const cfg = await loadIgConfig();
    if (!cfg?.accessToken) {
      return NextResponse.json(
        { ok: false, error: 'Instagram ще не підключено. Додайте токен у вкладці «Підключення».' },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const recipientId = String(body?.recipientId || '').trim();
    const commentId = String(body?.commentId || '').trim();
    const text = String(body?.text || '').trim();

    if (!text) {
      return NextResponse.json(
        { ok: false, error: 'Введіть текст повідомлення.' },
        { status: 400 }
      );
    }
    if (!recipientId && !commentId) {
      return NextResponse.json(
        { ok: false, error: 'Вкажіть отримувача (recipientId або commentId).' },
        { status: 400 }
      );
    }

    const sent = await sendDirectMessage(cfg, {
      recipientId: recipientId || undefined,
      commentId: commentId || undefined,
      text
    });

    return NextResponse.json({
      ok: true,
      ...sent
    });
  } catch (err) {
    console.error('POST /api/instagram/messages error:', err);
    return NextResponse.json(
      {
        ok: false,
        error: err?.message || 'Не вдалося надіслати повідомлення в Direct',
        metaCode: err?.metaCode || null,
        metaSubcode: err?.metaSubcode || null,
        rawMessage: err?.rawMessage || ''
      },
      { status: 400 }
    );
  }
}
