import type { SavedPhoto } from './types';

export function galleryPhotoLabel(photo: SavedPhoto): string {
  return photo.photoNumber != null ? `Photo #${photo.photoNumber}` : `Local #${photo.name.replace(/\.[^.]+$/, '')}`;
}

export function searchGalleryPhotos(photos: SavedPhoto[], search: string): SavedPhoto[] {
  const query = search.trim().replace(/^photo\s*#?\s*|^#\s*/i, '').trim();
  if (!query) return photos;
  if (/^\d+$/.test(query)) {
    // Exact numbers avoid mixing Photo #12 with #112, or with local file 12.
    return photos.filter(photo => photo.photoNumber != null
      ? photo.photoNumber === Number(query)
      : Number(photo.name.replace(/\.[^.]+$/, '')) === Number(query));
  }
  return photos.filter(photo => photo.name.toLowerCase().includes(query.toLowerCase()));
}

export function duplicatePhotoNumbers(photos: SavedPhoto[]): Set<number> {
  const seen = new Set<number>();
  const duplicates = new Set<number>();
  for (const photo of photos) {
    if (photo.photoNumber == null) continue;
    if (seen.has(photo.photoNumber)) duplicates.add(photo.photoNumber);
    seen.add(photo.photoNumber);
  }
  return duplicates;
}
