import type { City, Photo } from "./travel.ts";

// A future directory index can populate the same Photo objects.
export function cityPhotos(city: City) {
  const photos = new Map<string, Photo>();
  for (const visit of city.visits ?? []) {
    for (const memory of visit.memories ?? []) {
      for (const photo of memory.images ?? []) photos.set(photo.src, photo);
    }
  }
  if (city.coverImage && !photos.has(city.coverImage))
    photos.set(city.coverImage, { src: city.coverImage });
  return [...photos.values()];
}

export function mediaURL(src: string, demo: boolean) {
  // Only the packaged demo has a media provider in this release.
  if (
    !demo ||
    !/^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(webp|png|jpe?g|avif)$/.test(
      src.toLowerCase(),
    )
  )
    return null;
  return "./demo/images/" + src;
}
export function photograph(photo: Photo, demo: boolean) {
  const url = mediaURL(photo.src, demo);
  if (!url) return null;
  const image = new Image();
  image.alt = photo.alt ?? photo.caption ?? "";
  image.loading = "lazy";
  image.onerror = () => image.remove();
  image.src = url;
  return image;
}
