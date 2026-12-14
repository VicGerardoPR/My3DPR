export default async function TermsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl space-y-6 text-slate-300 text-sm leading-relaxed">
      <h1 className="font-heading font-black text-3xl text-slate-100">{lang === 'en' ? 'Terms and conditions' : 'Términos y Condiciones de Servicio'}</h1>
      <p className="text-xs text-slate-400">{lang === 'en' ? 'Last updated August 2026' : 'Última actualización: Agosto 2026'}</p>

      <div className="space-y-4 bg-brand-dark-card border border-brand-dark-border p-6 rounded-3xl">
        <h2 className="font-heading font-bold text-lg text-slate-100">{lang === 'en' ? '1. General terms' : '1. Condiciones Generales'}</h2>
        <p>{lang === 'en' ? 'When placing an order with MY3D.PR you agree to our manufacturing, shipping and custom printing terms.' : 'Al realizar un pedido en MY3D.PR aceptas nuestros términos de fabricación, envíos e impresiones personalizadas.'}</p>

        <h2 className="font-heading font-bold text-lg text-slate-100">{lang === 'en' ? '2. 3D printing tolerances and finishes' : '2. Tolerancias y Acabados de Impresión 3D'}</h2>
        <p>{lang === 'en' ? 'FDM and resin prints may show subtle layer lines. These are a natural part of the manufacturing process and do not constitute a defect.' : 'Los productos impresos en 3D mediante tecnología FDM o Resina pueden presentar líneas de capa sutiles inherentes al proceso de adición de filamento. Esto no constituye un defecto de fábrica sino la naturaleza artesanal y tecnológica del material.'}</p>
      </div>
    </div>
  );
}
