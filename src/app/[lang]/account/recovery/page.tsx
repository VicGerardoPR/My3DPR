import type { Metadata } from 'next';
import { PasswordRecovery } from '@/components/admin/PasswordRecovery';
export const metadata: Metadata = { title: 'Configurar contraseña', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function RecoveryPage({ params }: { params: Promise<{ lang: string }> }) {
  return <PasswordRecovery en={(await params).lang === 'en'} />;
}
