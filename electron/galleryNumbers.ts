import type { SavedPhoto } from './types';

type OnlineGallery = { ticket?: { queueNumber?: number }; event?: { id?: string } };

// Explicit admin action only: no network work is added to camera playback.
export async function recoverGalleryNumbers(
  photos: SavedPhoto[],
  read: (url: string) => Promise<OnlineGallery>,
  save: (path: string, identity: Record<string, unknown>) => Promise<unknown>
) {
  let updated = 0;
  let unresolved = 0;
  const recovered = new Map<string, OnlineGallery | null>();
  for (const photo of photos) {
    if (photo.photoNumber != null) continue;
    try {
      if (!photo.galleryUrl) throw new Error('No gallery link');
      const url = new URL(photo.galleryUrl);
      const match = /^\/gallery\/([^/]+)\/?$/.exec(url.pathname);
      if (!match || !['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid gallery link');
      const apiUrl = new URL(`/api/gallery/${match[1]}`, url.origin).href;
      if (!recovered.has(apiUrl)) recovered.set(apiUrl, await read(apiUrl).catch(() => null));
      const data = recovered.get(apiUrl);
      const number = data?.ticket?.queueNumber;
      if (!Number.isSafeInteger(number) || number! < 0) throw new Error('Missing online number');
      if (photo.eventId && data?.event?.id !== photo.eventId) throw new Error('Different event');
      await save(photo.path, { photoNumber: number, ...(data?.event?.id ? { eventId: data.event.id } : {}) });
      updated++;
    } catch {
      // Never infer an online number from a filename or another photo.
      unresolved++;
    }
  }
  return { updated, unresolved };
}
