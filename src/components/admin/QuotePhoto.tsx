'use client';
import { useState } from 'react';
import { fileHash, savedPhoto } from '@/lib/quote-photo';

export function QuotePhoto({ id, file }: { id: string; file: unknown }) {
  const [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    [imageFailed, setImageFailed] = useState(false);
  const result = savedPhoto.safeParse(file);
  if (!result.success) return <p role="alert">El formato del adjunto no se reconoce.</p>;
  const photo = result.data;
  const url = '/api/admin/quotes/' + id + '/photo';
  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (blob.size !== photo.size || (await fileHash(blob)) !== photo.sha256) throw Error();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const extension = photo.type === 'image/jpeg' ? 'jpg' : photo.type.slice(6);
      const correct =
        photo.type === 'image/jpeg' ? /\.jpe?g$/i.test(photo.name) : photo.name.toLowerCase().endsWith('.' + extension);
      a.download = correct ? photo.name : photo.name + '.' + extension;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-xl border border-brand-dark-border bg-brand-dark p-4">
      <h3 className="text-sm font-bold">Foto de referencia</h3>
      {imageFailed ? (
        <p>Vista previa no disponible. Intenta descargar el original.</p>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          alt="Foto de referencia del cliente"
          src={url + '?preview=1'}
          className="max-h-72 w-full rounded-lg object-contain"
          onError={() => setImageFailed(true)}
        />
      )}
      <p className="text-xs text-slate-300">
        {photo.name} · {photo.width} × {photo.height} px · {photo.size.toLocaleString('es-PR')} bytes
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={download}
        className="rounded-xl bg-brand-cyan px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-50"
      >
        {busy ? 'Verificando archivo…' : 'Descargar foto original'}
      </button>
      {failed && (
        <p className="text-red-300" role="alert">
          No se pudo verificar la descarga. Actualiza el panel e inténtalo de nuevo.
        </p>
      )}
    </section>
  );
}
