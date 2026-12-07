import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-map">{children}</div>,
  TileLayer: () => null,
  Marker: ({ position, children, icon }: { position: number[]; icon: unknown; children: React.ReactNode }) => (
    <div data-testid="leaflet-marker" data-pos={String(position)} data-icon={String(icon)}>{children}</div>
  ),
  Popup: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-popup">{children}</div>,
  CircleMarker: () => null,
  useMap: () => ({ flyTo: vi.fn() }),
}))
vi.mock('react-leaflet-markercluster', () => ({
  MarkerClusterGroup: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="marker-cluster">{children}</div>
  ),
}))
vi.mock('leaflet', () => ({
  divIcon: vi.fn(() => ({})),
}))

import type { MuralMarker } from './mapa'
import { MapaMurales } from './MapaMurales'

const m = (over: Partial<MuralMarker> = {}): MuralMarker => ({
  id: 'm1', slug: 'mural-1', title: 'Mural Uno', latitude: 4.65, longitude: -74.05,
  locationName: 'Centro', cover: null, categoryName: 'Murales', ...over,
})

function renderMapa(works: MuralMarker[], categories = [{ id: 'c2', name: 'Murales' }], onObraClick = vi.fn()) {
  return render(
    <MapaMurales works={works} categories={categories} onObraClick={onObraClick} />,
  )
}

test('renderiza un marcador por mural con ubicación', () => {
  renderMapa([m(), m({ id: 'm2', slug: 'mural-2', title: 'Mural Dos', latitude: 4.66, longitude: -74.06 })])
  const markers = screen.getAllByTestId('leaflet-marker')
  expect(markers).toHaveLength(2)
  expect(markers[0]).toHaveAttribute('data-pos', '4.65,-74.05')
})

test('popup muestra título, ubicación, categoría y botón Ver obra', () => {
  const onObraClick = vi.fn()
  renderMapa([m()], [{ id: 'c2', name: 'Murales' }], onObraClick)
  const marker = screen.getByTestId('leaflet-marker')
  const popup = within(marker).getByTestId('leaflet-popup')
  expect(popup).toHaveTextContent('Mural Uno')
  expect(popup).toHaveTextContent('Centro')
  expect(popup).toHaveTextContent('Murales')
  fireEvent.click(within(popup).getByRole('button', { name: /Ver obra/ }))
  expect(onObraClick).toHaveBeenCalledWith('mural-1')
})

test('filtra por categoría al pulsar el botón', () => {
  renderMapa([m({ categoryName: 'Murales' }), m({ categoryName: 'Pinturas' })],
    [{ id: 'c1', name: 'Pinturas' }, { id: 'c2', name: 'Murales' }])
  fireEvent.click(screen.getByRole('button', { name: 'Pinturas' }))
  const cluster = screen.getByTestId('marker-cluster')
  const markers = cluster.querySelectorAll('[data-testid="leaflet-marker"]')
  expect(markers).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Pinturas' })).toHaveAttribute('aria-pressed', 'true')
})

test('botón Todas vuelve a mostrar todos los murales', () => {
  renderMapa([m({ categoryName: 'Murales' }), m({ categoryName: 'Pinturas' })],
    [{ id: 'c1', name: 'Pinturas' }, { id: 'c2', name: 'Murales' }])
  fireEvent.click(screen.getByRole('button', { name: 'Pinturas' }))
  fireEvent.click(screen.getByRole('button', { name: 'Todas' }))
  const markers = screen.getAllByTestId('leaflet-marker')
  expect(markers).toHaveLength(2)
})
