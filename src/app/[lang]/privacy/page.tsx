export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl space-y-6 text-slate-300 text-sm leading-relaxed">
      <h1 className="font-heading font-black text-3xl text-slate-100">{lang === 'en' ? 'Privacy policy – MY3D.PR' : 'Política de Privacidad - MY3D.PR'}</h1>
      <p className="text-xs text-slate-400">{lang === 'en' ? 'Last updated August 2026 • San Juan, Puerto Rico' : 'Última actualización: Agosto 2026 • San Juan, Puerto Rico'}</p>

      <div className="space-y-4 bg-brand-dark-card border border-brand-dark-border p-6 rounded-3xl">
        <h2 className="font-heading font-bold text-lg text-slate-100">{lang === 'en' ? '1. Information collection' : '1. Recopilación de Información'}</h2>
        <p>{lang === 'en' ? 'We collect only the personal data needed to process orders, prepare 3D quotes and ship to Puerto Rico and the United States.' : 'En MY3D.PR recopilamos datos personales únicamente necesarios para procesar tus órdenes de compra, gestionar cotizaciones de modelos 3D y despachar envíos a Puerto Rico y Estados Unidos.'}</p>

        <h2 className="font-heading font-bold text-lg text-slate-100">{lang === 'en' ? '2. 3D files and intellectual property' : '2. Archivos 3D y Propiedad Intelectual'}</h2>
        <p>{lang === 'en' ? 'Any STL, 3MF, OBJ or other documents you provide to Custom Studio remain your exclusive property. We will not share, sell or reuse private designs for other purposes.' : 'Los archivos .STL, .3MF, .OBJ o documentos subidos a nuestro Custom Studio son de propiedad exclusiva del cliente. No compartiremos, venderemos ni reutilizaremos tus diseños privados para otros propósitos.'}</p>

        <h2 className="font-heading font-bold text-lg text-slate-100">{lang === 'en' ? '3. Payment security' : '3. Seguridad de Pagos'}</h2>
        <p>{lang === 'en' ? 'We do not store full card details. We display configured and verified payment methods only. Manual payments remain pending until confirmed by the store.' : 'No almacenamos datos completos de tarjetas. Los métodos de pago disponibles se muestran únicamente cuando han sido configurados y verificados; las órdenes de pago manual permanecen pendientes hasta confirmación del comercio.'}</p>
      </div>
    </div>
  );
}
