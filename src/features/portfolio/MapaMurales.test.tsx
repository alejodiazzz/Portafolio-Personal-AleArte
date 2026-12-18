import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

const fakeMap = vi.hoisted(() => ({ flyTo: () => {}, fitBounds: () => {}, setView: () => {} }))

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-map">{children}</div>,
  TileLayer: () => null,
  Marker: ({ position, children, icon }: { position: number[]; icon: unknown; children: React.ReactNode }) => (
    <div data-testid="leaflet-marker" data-pos={String(position)} data-icon={String(icon)}>{children}</div>
  ),
  Popup: ({ children }: { children: React.ReactNode }) => <div data-testid="leaflet-popup">{children}</div>,
  CircleMarker: () => null,
  useMap: () => fakeMap,
}))
vi.mock('react-leaflet-markercluster', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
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

function renderMapa(works: MuralMarker[], onObraClick = vi.fn()) {
  return render(<MapaMurales works={works} onObraClick={onObraClick} />)
}

test('renderiza un marcador por mural con ubicación', () => {
  renderMapa([m(), m({ id: 'm2', slug: 'mural-2', title: 'Mural Dos', latitude: 4.66, longitude: -74.06 })])
  const markers = screen.getAllByTestId('leaflet-marker')
  expect(markers).toHaveLength(2)
  expect(markers[0]).toHaveAttribute('data-pos', '4.65,-74.05')
})

test('popup muestra título, ubicación y botón Ver obra que navega', () => {
  const onObraClick = vi.fn()
  renderMapa([m()], onObraClick)
  const marker = screen.getByTestId('leaflet-marker')
  const popup = within(marker).getByTestId('leaflet-popup')
  expect(popup).toHaveTextContent('Mural Uno')
  expect(popup).toHaveTextContent('Centro')
  fireEvent.click(within(popup).getByRole('button', { name: /Ver obra/ }))
  expect(onObraClick).toHaveBeenCalledWith('mural-1')
})

test('muestra el contador de murales', () => {
  renderMapa([m(), m({ id: 'm2' })])
  expect(screen.getByText('2 murales')).toBeInTheDocument()
})

test('muestra contador singular cuando hay un mural', () => {
  renderMapa([m()])
  expect(screen.getByText('1 mural')).toBeInTheDocument()
})

test('murales en la misma ubicación comparten pin y todos aparecen en el popup', () => {
  const onObraClick = vi.fn()
  renderMapa([m(), m({ id: 'm2', slug: 'mural-2', title: 'Mural Dos' })], onObraClick)
  expect(screen.getAllByTestId('leaflet-marker')).toHaveLength(1)
  const popup = screen.getByTestId('leaflet-popup')
  expect(popup).toHaveTextContent('2 murales en este lugar')
  expect(popup).toHaveTextContent('Mural Uno')
  expect(popup).toHaveTextContent('Mural Dos')
  expect(within(popup).getByRole('button', { name: 'Ver obra: Mural Uno' })).toBeVisible()
  fireEvent.click(within(popup).getByRole('button', { name: 'Ver obra: Mural Dos' }))
  expect(onObraClick).toHaveBeenCalledWith('mural-2')
})
