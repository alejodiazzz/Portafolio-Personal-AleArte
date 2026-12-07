import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

const work = (id: string, over: Record<string, unknown> = {}) => ({
  id, slug: `obra-${id}`, title: `Obra ${id}`, description: null, price: 100000, currency: 'COP',
  height: 30, width: 20, measurement_unit: 'cm', technique: null, category_id: 'c1', creation_date: null,
  availability_status: 'available', display_order: 0, created_at: '', instagram_url: null,
  location_name: null, latitude: null, longitude: null, auction: null,
  cover: { id: `i${id}`, artwork_id: id, storage_path: `ale-arte/artworks/${id}/x`, image_alt: null,
    width: 800, height: 1000, format: 'webp', bytes: 120000, is_cover: true, display_order: 0,
    dominant_color: '#183961', custom_color: null, is_cutout: false, created_at: '' },
  ...over,
})
const CATS = [{ id: 'c1', name: 'Pinturas' }, { id: 'c2', name: 'Murales' }]
let listImpl: () => Promise<unknown[]>

vi.mock('./api', () => ({
  portfolioApi: { listCategories: async () => CATS, listShowcase: () => listImpl() },
}))
vi.mock('./MapaMurales', () => ({
  MapaMurales: ({ works }: { works: unknown[] }) => (
    <div data-testid="mapa-murales" data-count={String(works.length)} />
  ),
}))
import { MapaPage } from './MapaPage'

function renderMapa() {
  return render(
    <MemoryRouter initialEntries={['/mapa']}>
      <Routes>
        <Route path="/mapa" element={<MapaPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  listImpl = async () => [
    work('a1', { latitude: 4.65, longitude: -74.05 }),
    work('a2', { latitude: 4.66, longitude: -74.06 }),
  ]
})

test('renderiza el mapa pasando los murales con ubicación', async () => {
  renderMapa()
  expect(await screen.findByTestId('mapa-murales')).toHaveAttribute('data-count', '2')
})

test('muestra mensaje de carga mientras trae los datos', async () => {
  listImpl = async () => new Promise(() => {})
  renderMapa()
  expect(await screen.findByText('Cargando murales…')).toBeInTheDocument()
})

test('muestra mensaje de error si falla la red', async () => {
  listImpl = async () => { throw new Error('boom') }
  renderMapa()
  expect(await screen.findByRole('alert')).toHaveTextContent('Ocurrió un error, intenta de nuevo')
})

test('muestra aviso cuando no hay murales con ubicación', async () => {
  listImpl = async () => [work('a1'), work('a2')]
  renderMapa()
  expect(await screen.findByText('No hay murales con ubicación registrada aún.')).toBeInTheDocument()
})

test('filtra obras sin coordenadas', async () => {
  listImpl = async () => [
    work('a1', { latitude: 4.65, longitude: -74.05 }),
    work('a2'),
    work('a3', { latitude: null, longitude: -74.06 }),
  ]
  renderMapa()
  expect(await screen.findByTestId('mapa-murales')).toHaveAttribute('data-count', '1')
})
