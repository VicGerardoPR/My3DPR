import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { CartProvider } from '@/lib/cart-store';
import { Locale } from '@/lib/i18n';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  if ((await params).lang === 'en') return {
    title: { absolute: 'MY3D.PR | 3D Printing in Puerto Rico' },
    description: 'Made-to-order 3D prints and custom designs from Puerto Rico. Shipping to Puerto Rico and the United States.',
  };
  return {};
}

export default async function LangLayout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: Locale = rawLang === 'en' ? 'en' : 'es';
  return (
    <CartProvider>
      <AnnouncementBar lang={lang} />
      <Header lang={lang} />
      <main className="flex-1">{children}</main>
      <Footer lang={lang} />
      <CartDrawer lang={lang} />
    </CartProvider>
  );
}
