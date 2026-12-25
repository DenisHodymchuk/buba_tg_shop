import { NextResponse } from 'next/server';
import {
  loadIgConfig,
  saveIgConfig,
  clearIgConfig,
  loadWebhookMeta,
  sanitizeIgConfigForClient,
  discoverInstagramAccount,
  refreshInstagramLoginToken,
  testInstagramCapabilities,
  createNewVerifyToken
} from '@/lib/instagramServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [cfg, webhookMeta] = await Promise.all([
      loadIgConfig({ ensureVerifyToken: true }),
      loadWebhookMeta()
    ]);
    return NextResponse.json(sanitizeIgConfigForClient(cfg, webhookMeta));
  } catch (err) {
    console.error('GET /api/instagram/config error:', err);
    return NextResponse.json(
      { error: err?.message || 'Помилка завантаження налаштувань Instagram' },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '').trim();
    const existing = await loadIgConfig({ ensureVerifyToken: true });
    const webhookMeta = await loadWebhookMeta();

    if (action === 'disconnect') {
      await clearIgConfig();
      const fresh = await loadIgConfig({ ensureVerifyToken: true });
      return NextResponse.json({
        ok: true,
        ...sanitizeIgConfigForClient(fresh, webhookMeta)
      });
    }

    if (action === 'regenerateVerifyToken') {
      const nextCfg = {
        ...(existing || {}),
        verifyToken: createNewVerifyToken()
      };
      await saveIgConfig(nextCfg);
      return NextResponse.json({
        ok: true,
        ...sanitizeIgConfigForClient(nextCfg, webhookMeta)
      });
    }

    if (action === 'saveWebhookSettings') {
      const nextCfg = { ...(existing || {}) };
      if (body.verifyToken !== undefined) {
        const cleanVerify = String(body.verifyToken || '').trim();
        if (cleanVerify) nextCfg.verifyToken = cleanVerify;
      }
      if (body.appSecret !== undefined) {
        const cleanSecret = String(body.appSecret || '').trim();
        if (cleanSecret) {
          nextCfg.appSecret = cleanSecret;
        } else if (body.clearAppSecret === true) {
          nextCfg.appSecret = '';
        }
      }
      await saveIgConfig(nextCfg);
      return NextResponse.json({
        ok: true,
        ...sanitizeIgConfigForClient(nextCfg, webhookMeta)
      });
    }

    if (action === 'connect') {
      const rawToken = String(body?.accessToken || '').trim();
      if (!rawToken) {
        return NextResponse.json(
          { error: 'Вставте Access Token від Meta / Instagram.' },
          { status: 400 }
        );
      }

      const discovered = await discoverInstagramAccount({
        accessToken: rawToken,
        apiMode: body?.apiMode || 'auto',
        pageId: String(body?.pageId || '').trim(),
        igAccountId: String(body?.igAccountId || '').trim()
      });

      if (discovered.needsPageSelection) {
        return NextResponse.json({
          ok: true,
          needsPageSelection: true,
          pages: discovered.pages
        });
      }

      let finalAccessToken = discovered.accessToken;
      let tokenExpiresAt = null;
      if (discovered.apiMode === 'instagram_login') {
        tokenExpiresAt = new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString();
      }

      const nextCfg = {
        ...(existing || {}),
        apiMode: discovered.apiMode,
        accessToken: finalAccessToken,
        igAccountId: discovered.igAccountId,
        igAppScopedId: discovered.igAppScopedId || '',
        username: discovered.username || '',
        name: discovered.name || '',
        profilePictureUrl: discovered.profilePictureUrl || '',
        pageId: discovered.pageId || '',
        pageName: discovered.pageName || '',
        tokenExpiresAt,
        verifyToken: existing?.verifyToken || createNewVerifyToken(),
        appSecret:
          body?.appSecret !== undefined && String(body.appSecret).trim()
            ? String(body.appSecret).trim()
            : existing?.appSecret || ''
      };

      await saveIgConfig(nextCfg);
      const capabilities = await testInstagramCapabilities(nextCfg).catch(() => null);

      return NextResponse.json({
        ok: true,
        capabilities,
        ...sanitizeIgConfigForClient(nextCfg, webhookMeta)
      });
    }

    if (action === 'refreshToken') {
      if (!existing?.accessToken) {
        return NextResponse.json({ error: 'Instagram ще не підключено.' }, { status: 400 });
      }
      if (existing.apiMode !== 'instagram_login') {
        return NextResponse.json(
          { error: 'Автоматичне оновлення (+60 днів) підтримується для режиму Instagram Login.' },
          { status: 400 }
        );
      }

      const refreshed = await refreshInstagramLoginToken(existing.accessToken);
      const nextCfg = {
        ...existing,
        accessToken: refreshed.accessToken,
        tokenExpiresAt: refreshed.tokenExpiresAt
      };
      await saveIgConfig(nextCfg);

      return NextResponse.json({
        ok: true,
        tokenExpiresAt: refreshed.tokenExpiresAt,
        ...sanitizeIgConfigForClient(nextCfg, webhookMeta)
      });
    }

    if (action === 'test') {
      if (!existing?.accessToken) {
        return NextResponse.json({ error: 'Instagram ще не підключено.' }, { status: 400 });
      }
      const capabilities = await testInstagramCapabilities(existing);
      return NextResponse.json({ ok: true, capabilities });
    }

    return NextResponse.json({ error: 'Невідома дія' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/instagram/config error:', err);
    return NextResponse.json(
      { error: err?.message || 'Помилка запиту налаштувань Instagram' },
      { status: 400 }
    );
  }
}
