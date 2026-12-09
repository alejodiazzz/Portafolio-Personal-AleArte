import { expect, test } from 'vitest'
import type { ShowcaseArtwork } from './api'
import { agruparPorUbicacion, muralesConUbicacion, type MuralMarker } from './mapa'

const cover = (id: string): ShowcaseArtwork['cover'] => ({
  id, artwork_id: id, storage_path: `ale-arte/artworks/${id}/x`, image_alt: null,
  width: 800, height: 1000, format: 'webp', bytes: 120000, is_cover: true, display_order: 0,
  dominant_color: '#183961', custom_color: null, is_cutout: false, created_at: '',
})

const work = (id: string, over: Partial<ShowcaseArtwork> = {}): ShowcaseArtwork => ({
  id, slug: `obra-${id}`, title: `Obra ${id}`, description: null, price: 100000,
  currency: 'COP', height: 30, width: 20, measurement_unit: 'cm', technique: null,
  category_id: 'c1', creation_date: null, availability_status: 'available',
  display_order: 0, created_at: '', instagram_url: null, location_name: null,
  latitude: null, longitude: null, auction: null, cover: cover(id), ...over,
})

const CATS = [
  { id: 'c1', name: 'Pinturas' },
  { id: 'c2', name: 'Murales' },
]

test('filtra solo obras con latitud y longitud', () => {
  const works = [
    work('a1', { latitude: 4.65, longitude: -74.05, location_name: 'Centro' }),
    work('a2'), // sin coords
    work('a3', { latitude: 4.66, longitude: -74.06 }),
    work('a4', { latitude: null, longitude: -74.07 }), // latitud nula
  ]
  const murales = muralesConUbicacion(works, CATS)
  expect(murales).toHaveLength(2)
  expect(murales.map((m) => m.id)).toEqual(['a1', 'a3'])
})

test('mantiene categoría, ubicación y portada de cada mural', () => {
  const works = [
    work('a1', {
      latitude: 4.65, longitude: -74.05, location_name: 'Plaza',
      category_id: 'c2', title: 'Mural grande',
    }),
  ]
  const [m] = muralesConUbicacion(works, CATS)
  expect(m.categoryName).toBe('Murales')
  expect(m.locationName).toBe('Plaza')
  expect(m.title).toBe('Mural grande')
  expect(m.cover?.storage_path).toBe('ale-arte/artworks/a1/x')
})

test('devuelve array vacío cuando ninguna obra tiene coordenadas', () => {
  const works = [work('a1'), work('a2')]
  expect(muralesConUbicacion(works, CATS)).toEqual([])
})

test('categoría desconocida queda sin nombre', () => {
  const works = [work('a1', { latitude: 4.65, longitude: -74.05, category_id: 'c9' })]
  const [m] = muralesConUbicacion(works, CATS)
  expect(m.categoryName).toBeNull()
})

const mk = (id: string, latitude: number, longitude: number): MuralMarker => ({
  id, slug: id, title: id, latitude, longitude, locationName: null, cover: null, categoryName: null,
})

test('agruparPorUbicacion junta murales con las mismas coordenadas', () => {
  const groups = agruparPorUbicacion([mk('a', 5.71, -72.93), mk('b', 5.71, -72.93), mk('c', 5.8, -72.9)])
  expect(groups).toHaveLength(2)
  expect(groups[0].murals.map((m) => m.id)).toEqual(['a', 'b'])
  expect(groups[1].murals).toHaveLength(1)
})

test('agruparPorUbicacion tolera diferencias de GPS menores a ~1 m', () => {
  const groups = agruparPorUbicacion([mk('a', 5.710001, -72.93), mk('b', 5.710004, -72.93)])
  expect(groups).toHaveLength(1)
})
