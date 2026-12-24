import { supabase } from '@/lib/supabase';
import { CONTENT_KEY, COVERS_KEY, mergeContent } from '@/lib/siteContent';

const swapKey = (map, from, to) => {
  if (!map || !(from in map)) return map;
  const { [from]: value, ...rest } = map;
  return { ...rest, [to]: value };
};

/** Обкладинки колекцій після перейменування. */
export const renameInCovers = (covers, from, to) => swapKey(covers || {}, from, to);

/** Плитки, порядок і посилання банерів після перейменування. */
export function renameInContent(content, from, to) {
  const link = (x) => (x?.link?.type === 'category' && x.link.category === from ? { ...x, link: { ...x.link, category: to } } : x);
  const swap = (list) => list.map((n) => (n === from ? to : n));
  const { tiles } = content;
  const titles = { ...tiles.titles };
  delete titles[from]; // окремий підпис плитки більше не потрібен: тепер це справжня назва
  return {
    ...content,
    hero: content.hero.map(link),
    strips: content.strips.map(link),
    keyTile: link(content.keyTile),
    lamp: link(content.lamp),
    custom: link(content.custom),
    tiles: {
      ...tiles, titles, order: swap(tiles.order), hidden: swap(tiles.hidden),
      colors: swapKey(tiles.colors, from, to), focus: swapKey(tiles.focus, from, to)
    }
  };
}

const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

/** Перейменовує категорію всюди: у товарах, списку категорій, фото колекцій і банерах. Повертає остаточну назву. */
export async function renameCategory(from, rawTo) {
  const to = String(rawTo || '').trim().replace(/\s+/g, ' ');
  if (!supabase) throw new Error('база не підключена');
  if (!to) throw new Error('назва не може бути порожньою');
  if (to.length > 60) throw new Error('назва задовга, залиште до 60 символів');
  if (to === from) return to;
  if (to.toLowerCase() === 'всі') throw new Error('назва «Всі» зайнята кнопкою каталогу');

  const [cats, used, settings] = await Promise.all([
    supabase.from('categories').select('name').then(must),
    supabase.from('products').select('category').then(must),
    supabase.from('settings').select('key, value').in('key', [CONTENT_KEY, COVERS_KEY]).then(must)
  ]);
  const same = (n) => n && n !== from && n.trim().toLowerCase() === to.toLowerCase();
  if (cats.some((c) => same(c.name)) || used.some((p) => same(p.category))) throw new Error(`категорія «${to}» уже є`);

  const content = mergeContent(settings.find((r) => r.key === CONTENT_KEY)?.value);
  const covers = settings.find((r) => r.key === COVERS_KEY)?.value || {};

  must(await supabase.from('products').update({ category: to }).eq('category', from));
  try {
    must(await supabase.from('categories').update({ name: to }).eq('name', from));
    must(await supabase.from('settings').upsert(
      [{ key: CONTENT_KEY, value: renameInContent(content, from, to) }, { key: COVERS_KEY, value: renameInCovers(covers, from, to) }],
      { onConflict: 'key' }
    ));
  } catch (err) {
    // не лишаємо товари з новою назвою, а категорію зі старою
    await supabase.from('categories').update({ name: from }).eq('name', to);
    await supabase.from('products').update({ category: from }).eq('category', to);
    throw err;
  }
  return to;
}
