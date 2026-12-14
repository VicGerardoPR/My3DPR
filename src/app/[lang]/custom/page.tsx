'use client';

import { maxPhotoSize, photoTypes } from '@/lib/quote-photo';
import { uploadQuotePhoto } from '@/lib/quote-photo-client';
import { useState, use, useEffect } from 'react';
import { Sparkles, CheckCircle } from 'lucide-react';
import { Locale, dictionaries } from '@/lib/i18n';

export default function CustomStudioPage({ params }: { params: Promise<{ lang: Locale }> }) {
  const { lang } = use(params);
  const dict = dictionaries[lang].custom;

  const [formData, setFormData] = useState({
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    project_name: '',
    description: '',
    desired_size: '',
    quantity: 1,
    colors: '',
    material: 'PLA Premium',
    budget: '',
  });

  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [invalidPhoto, setInvalidPhoto] = useState(false);
  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const [submittedRequestNumber, setSubmittedRequestNumber] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || invalidPhoto) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      const attachment = photo ? await uploadQuotePhoto(photo, lang === 'en') : undefined;
      const response = await fetch('/api/custom-quotes', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          photo: attachment,
          quantity: Number(formData.quantity),
          budget: formData.budget ? Number(formData.budget) : undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No fue posible registrar la solicitud.');
      setSubmittedRequestNumber(result.requestNumber);
    } catch (err) {
      setErrorMessage(
        lang === 'en'
          ? 'Unable to submit your request. Check the details and try again.'
          : err instanceof Error
            ? err.message
            : 'No fue posible registrar la solicitud.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl space-y-8">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 bg-brand-cyan/20 border border-brand-cyan/40 text-brand-cyan text-xs font-bold px-4 py-1.5 rounded-full">
          <Sparkles className="w-4 h-4" />
          <span>MY3D CUSTOM STUDIO</span>
        </div>
        <h1 className="font-heading font-black text-3xl sm:text-4xl text-slate-100">{dict.title}</h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
          {dict.subtitle}{' '}
          {lang === 'en'
            ? 'Describe your project to request a quote.'
            : 'Describe tu proyecto para solicitar una cotización.'}
        </p>
      </div>

      {submittedRequestNumber ? (
        <div className="bg-brand-dark-card border-2 border-brand-cyan rounded-3xl p-8 text-center space-y-4 shadow-cyan-glow animate-in zoom-in-95">
          <div className="w-16 h-16 rounded-full bg-brand-cyan/20 border border-brand-cyan text-brand-cyan mx-auto flex items-center justify-center">
            <CheckCircle className="w-8 h-8" />
          </div>
          <h2 className="font-heading font-black text-2xl text-slate-100">
            {lang === 'en' ? 'Request received!' : '¡Solicitud Enviada con Éxito!'}
          </h2>
          <p className="text-sm text-slate-300">
            {lang === 'en' ? 'Quote reference:' : 'Número de Cotización Registrado:'}{' '}
            <span className="font-bold text-brand-cyan">{submittedRequestNumber}</span>
            {photo && (
              <span className="block text-sm text-slate-200">
                {lang === 'en' ? 'Photo received' : 'Foto recibida'} · {photo.name}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-400">
            {lang === 'en'
              ? 'We will review your request and contact you by email.'
              : 'Revisaremos tu solicitud y te contactaremos por correo electrónico.'}
          </p>
          <button
            onClick={() => {
              setSubmittedRequestNumber(null);
              setPhoto(null);
              setInvalidPhoto(false);
              setFormData({
                customer_name: '',
                customer_email: '',
                customer_phone: '',
                project_name: '',
                description: '',
                desired_size: '',
                quantity: 1,
                colors: '',
                material: 'PLA Premium',
                budget: '',
              });
            }}
            className="text-xs font-bold bg-brand-cyan text-slate-950 px-6 py-3 rounded-xl hover:bg-white transition-colors"
          >
            {lang === 'en' ? 'Submit another request' : 'Enviar Otra Solicitud'}
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-brand-dark-card border border-brand-dark-border rounded-3xl p-6 sm:p-10 space-y-6 shadow-2xl"
        >
          {/* Customer Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {lang === 'en' ? 'Full name *' : 'Nombre Completo *'}
              </label>
              <input
                type="text"
                required
                value={formData.customer_name}
                onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                placeholder="Ej. Carlos Rivera"
                className="w-full bg-brand-dark border border-brand-dark-border text-slate-200 text-xs rounded-xl px-3.5 py-3 focus:border-brand-cyan focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {lang === 'en' ? 'Email *' : 'Correo Electrónico *'}
              </label>
              <input
                type="email"
                required
                value={formData.customer_email}
                onChange={(e) => setFormData({ ...formData, customer_email: e.target.value })}
                placeholder="carlos@gmail.com"
                className="w-full bg-brand-dark border border-brand-dark-border text-slate-200 text-xs rounded-xl px-3.5 py-3 focus:border-brand-cyan focus:outline-none"
              />
            </div>
          </div>

          {/* Project Details */}
          <div className="space-y-4 pt-4 border-t border-brand-dark-border">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {lang === 'en' ? 'Project name *' : 'Nombre del Proyecto *'}
              </label>
              <input
                type="text"
                required
                value={formData.project_name}
                onChange={(e) => setFormData({ ...formData, project_name: e.target.value })}
                placeholder="Ej. Protoboard Enclosure / Figura Mech Custom"
                className="w-full bg-brand-dark border border-brand-dark-border text-slate-200 text-xs rounded-xl px-3.5 py-3 focus:border-brand-cyan focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {lang === 'en'
                  ? 'Description and specifications (20 characters minimum) *'
                  : 'Descripción y especificaciones (mínimo 20 caracteres) *'}
              </label>
              <textarea
                required
                minLength={20}
                maxLength={5000}
                rows={4}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Explica detalles del proyecto, tamaño aproximado (cm), rellenos (infill %) y requerimientos especiales..."
                className="w-full bg-brand-dark border border-brand-dark-border text-slate-200 text-xs rounded-xl p-3.5 focus:border-brand-cyan focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-dashed border-slate-600 bg-brand-dark p-4">
            <label htmlFor="quote-photo" className="block text-sm font-semibold text-slate-200">
              {lang === 'en' ? 'Reference photo (optional)' : 'Foto de referencia (opcional)'}
            </label>
            <p id="photo-help" className="text-xs text-slate-400">
              {lang === 'en'
                ? 'JPG, PNG or WebP up to 20 MB. Our team can download the original, including embedded metadata.'
                : 'JPG, PNG o WebP de hasta 20 MB. Nuestro equipo podrá descargar el original con sus metadatos.'}
            </p>
            <input
              type="file"
              id="quote-photo"
              aria-describedby="photo-help"
              accept={photoTypes.join(',')}
              disabled={loading}
              className="w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-brand-cyan file:px-3 file:py-2 file:font-semibold file:text-slate-950"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                const bad = !!f && (!f.size || f.size > maxPhotoSize || !photoTypes.some((type) => type === f.type));
                setPhoto(bad ? null : f);
                setInvalidPhoto(bad);
                setErrorMessage(null);
              }}
            />
            {invalidPhoto && (
              <p role="alert" className="text-xs text-red-300">
                {lang === 'en'
                  ? 'Choose a supported photo or remove this file.'
                  : 'Elige una foto compatible o quita este archivo.'}
              </p>
            )}
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL, never sent to an image optimizer
              <img
                className="max-h-48 w-full rounded-lg object-contain"
                src={preview}
                alt={lang === 'en' ? 'Photo preview' : 'Vista previa de la foto'}
              />
            )}
            {(photo || invalidPhoto) && (
              <button
                type="button"
                disabled={loading}
                className="text-sm text-brand-cyan underline"
                onClick={() => {
                  setPhoto(null);
                  setInvalidPhoto(false);
                  setErrorMessage(null);
                  (document.getElementById('quote-photo') as HTMLInputElement).value = '';
                }}
              >
                {lang === 'en' ? 'Remove file' : 'Quitar archivo'}
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || invalidPhoto}
            className="w-full bg-gradient-to-r from-brand-cyan to-brand-cyan-dark text-slate-950 font-extrabold text-sm py-4 rounded-2xl shadow-cyan-glow hover:scale-102 transition-all flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? (lang === 'en' ? 'Submitting…' : 'Procesando…') : dict.submit}</span>
          </button>
          {errorMessage && (
            <p role="alert" className="text-xs text-red-400">
              {errorMessage}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
