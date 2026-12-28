import { NextResponse } from 'next/server';
import {
  loadIgConfig,
  fetchMediaAndComments,
  replyToComment
} from '@/lib/instagramServer';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const cfg = await loadIgConfig();
    if (!cfg?.accessToken) {
      return NextResponse.json({
        ok: true,
        connected: false,
        media: [],
        comments: []
      });
    }

    const { searchParams } = new URL(req.url);
    const mediaId = searchParams.get('mediaId') || '';
    const mediaLimit = Math.min(40, Math.max(5, Number(searchParams.get('limit')) || 20));
    const fresh = searchParams.get('fresh') === '1';

    const data = await fetchMediaAndComments(cfg, { mediaLimit, mediaId, fresh });
    return NextResponse.json({
      ok: true,
      connected: true,
      ...data
    });
  } catch (err) {
    console.error('GET /api/instagram/comments error:', err);
    return NextResponse.json(
      { ok: false, error: err?.message || 'Не вдалося завантажити коментарі Instagram' },
      { status: 400 }
    );
  }
}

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
    const commentId = String(body?.commentId || '').trim();
    const message = String(body?.message || '').trim();

    if (!commentId || !message) {
      return NextResponse.json(
        { ok: false, error: 'Вкажіть коментар і текст відповіді.' },
        { status: 400 }
      );
    }

    const reply = await replyToComment(cfg, { commentId, message });
    return NextResponse.json({ ok: true, reply });
  } catch (err) {
    console.error('POST /api/instagram/comments error:', err);
    return NextResponse.json(
      { ok: false, error: err?.message || 'Не вдалося опублікувати відповідь на коментар' },
      { status: 400 }
    );
  }
}
