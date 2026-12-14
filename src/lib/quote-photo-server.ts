import 'server-only';
import { createHash } from 'node:crypto';
import { imageSize } from 'image-size';
import type { SupabaseClient } from '@supabase/supabase-js';
import { photoBucket, type SavedPhoto } from './quote-photo';

type Input = Omit<SavedPhoto, 'width' | 'height'>;
export const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
export async function validatePhoto(bytes: Buffer, input: Input): Promise<SavedPhoto> {
  if (bytes.length !== input.size || digest(bytes) !== input.sha256) throw Error('Mismatch');
  const meta = imageSize(bytes);
  const complete =
    input.type === 'image/jpeg'
      ? meta.type === 'jpg' && bytes.lastIndexOf(Buffer.from([0xff, 0xd9])) > 2
      : input.type === 'image/png'
        ? meta.type === 'png' && bytes.subarray(-8).toString('hex') === '49454e44ae426082'
        : meta.type === 'webp' && bytes.readUInt32LE(4) + 8 === bytes.length;
  if (!complete || !meta.width || !meta.height || meta.width * meta.height > 65_000_000)
    throw Error('Unsupported image');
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
