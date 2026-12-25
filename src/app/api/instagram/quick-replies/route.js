import { NextResponse } from 'next/server';
import {
  DEFAULT_QUICK_REPLIES,
  loadQuickReplies,
  saveQuickReplies
} from '@/lib/instagramServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const templates = await loadQuickReplies();
    return NextResponse.json({ ok: true, templates });
  } catch (err) {
    console.error('GET /api/instagram/quick-replies error:', err);
    return NextResponse.json({ ok: true, templates: DEFAULT_QUICK_REPLIES });
  }
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.action === 'reset') {
      const saved = await saveQuickReplies(DEFAULT_QUICK_REPLIES);
      return NextResponse.json({ ok: true, templates: saved });
    }

    const templates = Array.isArray(body?.templates) ? body.templates : null;
    if (!templates) {
      return NextResponse.json(
        { ok: false, error: 'Некоректний список шаблонів' },
        { status: 400 }
      );
    }

    const saved = await saveQuickReplies(templates);
    return NextResponse.json({ ok: true, templates: saved });
  } catch (err) {
    console.error('POST /api/instagram/quick-replies error:', err);
    return NextResponse.json(
      { ok: false, error: err?.message || 'Помилка збереження шаблонів' },
      { status: 400 }
    );
  }
}
