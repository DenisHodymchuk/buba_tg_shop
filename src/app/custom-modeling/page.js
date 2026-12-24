import OrderPage from '@/components/OrderPage';
import { loadSiteContent } from '@/lib/loadSiteContent';

// Правки з адмінки потрапляють у готову сторінку не пізніше ніж за хвилину; браузер бачить їх одразу
export const revalidate = 60;

export default async function Page() {
  return <OrderPage initial={await loadSiteContent()} />;
}
