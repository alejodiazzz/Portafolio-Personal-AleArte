import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '../../lib/useAsync'
import { isLightColor, safeColor } from '../../lib/color'
import type { CSSProperties } from 'react'
import { portfolioApi } from './api'
import { MapaMurales } from './MapaMurales'
import { muralesConUbicacion } from './mapa'
import './mapa.css'

function Frame({ color, children }: { color: string | null; children: React.ReactNode }) {
  const bg = safeColor(color)
  useEffect(() => {
    document.body.style.backgroundColor = bg
    return () => { document.body.style.backgroundColor = '' }
  }, [bg])
  return (
    <div className={`sc-map-page${isLightColor(bg) ? ' is-light' : ''}`} style={{ '--bg': bg } as CSSProperties}>
      {children}
    </div>
  )
}

export function MapaPage() {
  const navigate = useNavigate()
  useEffect(() => { document.title = 'Mapa de murales · Ale Arte' }, [])
  const state = useAsync(() => Promise.all([portfolioApi.listShowcase(), portfolioApi.listCategories()]), [])
  if (state.status === 'loading') return <Frame color={null}><p className="sc-map-message">Cargando murales…</p></Frame>
  if (state.status === 'error') return <Frame color={null}><p className="sc-map-message sc-map-error" role="alert">{state.message}</p></Frame>
  const [works] = state.data
  const murales = muralesConUbicacion(works, [])
  if (!murales.length) return (
    <Frame color={null}>
      <div className="sc-map-empty">
        <h2>Mapa de murales</h2>
        <p>No hay murales con ubicación registrada aún.</p>
      </div>
    </Frame>
  )
  return (
    <Frame color={null}>
      <MapaMurales works={murales} onObraClick={(slug) => navigate(`/obra/${slug}`)} />
    </Frame>
  )
}
