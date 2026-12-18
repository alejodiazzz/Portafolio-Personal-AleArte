import { lazy, Suspense } from 'react'
import { createBrowserRouter, Link } from 'react-router-dom'
import { ShowcasePage } from '../features/portfolio/ShowcasePage'

// El panel se carga aparte: los visitantes no descargan su código.
const AdminApp = lazy(() => import('../features/admin/AdminApp'))
// El mapa (Leaflet) también: la mayoría de visitas nunca lo abre.
const MapaPage = lazy(() => import('../features/portfolio/MapaPage').then((m) => ({ default: m.MapaPage })))
const CommissionsPage = lazy(() => import('../features/portfolio/CommissionsPage'))

function NotFound() {
  return (
    <main>
      <h1>Página no encontrada</h1>
      <Link to="/">Ir al portafolio</Link>
    </main>
  )
}

export const router = createBrowserRouter([
  { path: '/', element: <ShowcasePage /> },
  { path: '/obra/:slug', element: <ShowcasePage /> },
  {
    path: '/encargos',
    element: (
      <Suspense fallback={<p role="status">Cargando encargos…</p>}>
        <CommissionsPage />
      </Suspense>
    ),
  },
  {
    path: '/mapa',
    element: (
      <Suspense fallback={<p role="status" style={{ padding: 24, color: '#fff', background: '#121110', minHeight: '100dvh', margin: 0 }}>Cargando mapa…</p>}>
        <MapaPage />
      </Suspense>
    ),
  },
  {
    path: '/admin/*',
    element: (
      <Suspense fallback={<p>Cargando…</p>}>
        <AdminApp />
      </Suspense>
    ),
  },
  { path: '*', element: <NotFound /> },
])
