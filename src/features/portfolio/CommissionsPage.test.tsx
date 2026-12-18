import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import CommissionsPage from './CommissionsPage'
import { portfolioApi } from './api'

vi.mock('./api', () => ({
  portfolioApi: {
    listShowcase: vi.fn(),
    listCategories: vi.fn(),
  },
}))

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.mocked(portfolioApi.listCategories).mockResolvedValue([])
})

afterEach(() => vi.restoreAllMocks())

test('muestra una obra de ejemplo y cotiza con un mensaje acorde al servicio', async () => {
  vi.mocked(portfolioApi.listShowcase).mockResolvedValue([{
    id: '1', slug: 'nobleza-de-mirada', title: 'Nobleza de mirada', description: null,
    price: null, currency: 'COP', width: 15, height: 10, measurement_unit: 'cm', technique: 'Acrílico',
    category_id: 'mascotas', creation_date: null, availability_status: 'commission', display_order: 0,
    created_at: '', instagram_url: null, location_name: null, latitude: null, longitude: null, auction: null,
    cover: {
      id: '2', artwork_id: '1', storage_path: 'nobleza', image_alt: 'Retrato de un perro', width: 900, height: 600,
      is_cover: true, display_order: 0, dominant_color: null, custom_color: null, is_cutout: false,
      format: 'webp', bytes: 1000, created_at: '',
    },
  }])
  render(<MemoryRouter><CommissionsPage /></MemoryRouter>)

  const service = screen.getByRole('heading', { name: 'Retratos de mascotas' }).closest('article')!
  const example = await within(service).findByRole('link', { name: 'Ver obra: Nobleza de mirada' })
  expect(example).toHaveAttribute('href', '/obra/nobleza-de-mirada')
  const quote = within(service).getByRole('link', { name: 'Cotizar mi mascota' })
  const url = new URL(quote.getAttribute('href')!)
  expect(url.hostname).toBe('wa.me')
  expect(url.searchParams.get('text')).toBe('Hola, Alejandro. Quiero cotizar un retrato de mi mascota.')
})

test('permite cotizar aunque el catálogo de obras no esté disponible', async () => {
  vi.mocked(portfolioApi.listShowcase).mockRejectedValue(new Error('Sin conexión'))
  render(<MemoryRouter><CommissionsPage /></MemoryRouter>)

  const quoteLinks = await screen.findAllByRole('link', { name: 'Cotizar por WhatsApp' })
  expect(quoteLinks[0]).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Cómo funciona un encargo' })).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Sobre mí' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Ver tamaños y tarifas' })).toHaveAttribute('href', '#tarifas')
  const rates = screen.getByRole('table', { name: 'Tarifas de acrílico sobre lienzo' })
  expect(within(rates).getAllByRole('row')).toHaveLength(11)
  expect(within(rates).getByRole('row', { name: /13 × 18.*45\.000/ })).toBeVisible()
  expect(within(rates).getByRole('row', { name: /100 × 80.*400\.000/ })).toBeVisible()
  expect(screen.getByText('Envío gratis en pedidos desde $125.000 COP.')).toBeVisible()
})
