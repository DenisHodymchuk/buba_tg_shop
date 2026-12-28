import { NextResponse } from 'next/server';
import {
  loadIgConfig,
  fetchConversations,
  fetchConversationMessages
} from '@/lib/instagramServer';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const cfg = await loadIgConfig();
    if (!cfg?.accessToken) {
      return NextResponse.json({
        ok: true,
        connected: false,
        conversations: [],
        messages: []
      });
    }

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get('conversationId');

    if (conversationId) {
      const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit')) || 50));
      const data = await fetchConversationMessages(cfg, conversationId, { limit });
      return NextResponse.json({
        ok: true,
        connected: true,
        conversationId,
        ...data
      });
    }

    const limit = Math.min(50, Math.max(5, Number(searchParams.get('limit')) || 20));
    const after = searchParams.get('after') || '';
    const fresh = searchParams.get('fresh') === '1';
    const data = await fetchConversations(cfg, { limit, after, fresh });

    return NextResponse.json({
      ok: true,
      connected: true,
      ...data
    });
  } catch (err) {
    console.error('GET /api/instagram/conversations error:', err);
    return NextResponse.json(
      { ok: false, error: err?.message || 'Не вдалося завантажити повідомлення Direct' },
      { status: err?.status === 401 ? 401 : 400 }
    );
  }
}
