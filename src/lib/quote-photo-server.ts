import 'server-only';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import type { SupabaseClient } from '@supabase/supabase-js';
import { photoBucket, type SavedPhoto } from './quote-photo';

type Input = Omit<SavedPhoto, 'width' | 'height'>;
export const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
export async function validatePhoto(bytes: Buffer, input: Input): Promise<SavedPhoto> {
  if (bytes.length !== input.size || digest(bytes) !== input.sha256) throw Error('Mismatch');
  const image = sharp(bytes, { limitInputPixels: 65_000_000, failOn: 'warning' });
  const meta = await image.metadata();
  if ('image/' + meta.format !== input.type || (meta.pages ?? 1) > 1 || !meta.width || !meta.height)
    throw Error('Unsupported image');
  // Decode to catch truncated files. The preview is discarded, never written over the source.
  await image.resize(64, 64, { fit: 'inside' }).jpeg().toBuffer();
  return { ...input, width: meta.width, height: meta.height };
}

export async function acceptPhoto(client: SupabaseClient, input: Input) {
  const bucket = client.storage.from(photoBucket);
  const path = 'incoming/' + input.key;
  const { data, error } = await bucket.download(path);
  if (error || !data) throw Error('Upload missing');
  const meta = await validatePhoto(Buffer.from(await data.arrayBuffer()), input);
  // The signed upload cannot modify this new location.
  const saved = { ...meta, key: crypto.randomUUID() };
  const moved = await bucket.move(path, 'originals/' + saved.key);
  if (moved.error) throw Error('Could not store photo');
  return saved;
}

export async function purgeExpiredUploads(client: SupabaseClient) {
  const bucket = client.storage.from(photoBucket);
  const { data, error } = await bucket.list('incoming', { limit: 100, sortBy: { column: 'created_at', order: 'asc' } });
  if (error) throw error;
  const expired = data
    .filter((f) => f.id && f.created_at && Date.parse(f.created_at) < Date.now() - 86400000)
    .map((f) => 'incoming/' + f.name);
  if (expired.length) await bucket.remove(expired);
}
