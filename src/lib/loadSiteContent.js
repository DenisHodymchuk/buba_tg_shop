import { supabase } from '@/lib/supabase';
import { CONTENT_KEY } from '@/lib/siteContent';

/** Збережені правки вітрини або null, якщо їх ще немає чи база недоступна. */
export async function loadSiteContent() {
  if (!supabase) return null;
  try {
    const { data } = await supabase
      .from('settings')
      .select('value')
      .eq('key', CONTENT_KEY)
      .abortSignal(AbortSignal.timeout(4000))
      .maybeSingle();
    return data?.value && typeof data.value === 'object' ? data.value : null;
  } catch {
    return null;
  }
}
