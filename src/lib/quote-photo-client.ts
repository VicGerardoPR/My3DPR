import { supabase } from './supabase';
import { fileHash, photoBucket, photoSpec } from './quote-photo';

export async function uploadQuotePhoto(file: File, english: boolean) {
  const invalid = english
    ? 'Choose a JPG, PNG or WebP photo up to 20 MB.'
    : 'Elige una foto JPG, PNG o WebP de hasta 20 MB.';
  const failed = english ? 'Photo upload failed. Please try again.' : 'No se pudo subir la foto. Intenta de nuevo.';
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw Error(invalid);
  const pixels = bitmap.width * bitmap.height;
  bitmap.close();
  if (pixels > 65_000_000) throw Error(invalid);
  if (!supabase) throw Error(failed);
  const spec = photoSpec.safeParse({ name: file.name, size: file.size, type: file.type, sha256: await fileHash(file) });
  if (!spec.success) throw Error(invalid);
  const response = await fetch('/api/custom-quotes/photo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(spec.data),
  });
  const data = await response.json();
  if (!response.ok) throw Error(english ? failed : data.error || failed);
  const { error } = await supabase.storage
    .from(photoBucket)
    .uploadToSignedUrl('incoming/' + data.key, data.token, file, { cacheControl: '0', upsert: false });
  if (error) throw Error(failed);
  return { ...spec.data, key: data.key };
}
