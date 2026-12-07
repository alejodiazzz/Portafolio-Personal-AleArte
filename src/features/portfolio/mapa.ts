import type { ArtworkImage } from '../../types'
import type { ShowcaseArtwork } from './api'

export type MuralMarker = {
  id: string
  slug: string
  title: string
  latitude: number
  longitude: number
  locationName: string | null
  cover: ArtworkImage | null
  categoryName: string | null
}

export function muralesConUbicacion(works: ShowcaseArtwork[], categories: { id: string; name: string }[]): MuralMarker[] {
  const catById = new Map(categories.map((c) => [c.id, c.name]))
  return works
    .filter((w) => w.latitude != null && w.longitude != null)
    .map((w) => ({
      id: w.id,
      slug: w.slug,
      title: w.title,
      latitude: w.latitude!,
      longitude: w.longitude!,
      locationName: w.location_name ?? null,
      cover: w.cover ?? null,
      categoryName: w.category_id ? catById.get(w.category_id) ?? null : null,
    }))
}
