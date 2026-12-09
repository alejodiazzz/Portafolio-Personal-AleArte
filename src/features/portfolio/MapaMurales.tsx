import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import * as L from 'leaflet'
import type { Map as LeafletMap } from 'leaflet'
import { MapContainer, TileLayer, Marker, Popup, useMap, CircleMarker } from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-markercluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import { imageUrl } from '../../lib/cloudinary'
import type { MuralMarker } from './mapa'

const COLORS = [
  '#183961', '#f0e8d8', '#7a1f2b', '#2d5a27', '#8a4b23', '#5b3a2e',
  '#b5838d', '#4a6fa5', '#c9a227', '#6b645c',
]

/** Detalle a 120%: marcador circular con borde doble y punto central, sin emojis ni gradientes. */
function muralIcon(index: number) {
  const color = COLORS[index % COLORS.length]
  return L.divIcon({
    className: 'sc-mural-icon',
    html: `
      <div style="
        width: 34px; height: 34px;
        border-radius: 50%;
        background: ${color};
        border: 3.5px solid #ffffff;
        box-shadow: 0 4px 10px -2px rgba(0,0,0,0.5);
        display: flex; align-items: center; justify-content: center;
      ">
        <div style="width: 13px; height: 13px; border-radius: 50%; background: #ffffff; box-shadow: 0 0 0 1px rgba(0,0,0,0.08);"></div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -28],
  })
}

/** Encuadra todos los murales al cargar: evita un mapa «vacío» cuando están fuera de la vista inicial. */
function FitToMurals({ works }: { works: MuralMarker[] }) {
  const map = useMap()
  useEffect(() => {
    if (works.length === 0) return
    if (works.length === 1) {
      map.setView([works[0].latitude, works[0].longitude], 15)
      return
    }
    const lats = works.map((w) => w.latitude)
    const lons = works.map((w) => w.longitude)
    map.fitBounds(
      [[Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]],
      { padding: [56, 56], maxZoom: 15 },
    )
  }, [map, works])
  return null
}

/** Expone la instancia del mapa a controles React fuera del contenedor de Leaflet. */
function MapBridge({ onMap }: { onMap: (map: LeafletMap) => void }) {
  const map = useMap()
  useEffect(() => { onMap(map) }, [map, onMap])
  return null
}

type LocateState = 'idle' | 'locating' | 'error'

export function MapaMurales({
  works,
  onObraClick,
}: {
  works: MuralMarker[]
  onObraClick?: (slug: string) => void
}) {
  const [map, setMap] = useState<LeafletMap | null>(null)
  const [user, setUser] = useState<{ lat: number; lon: number } | null>(null)
  const [locate, setLocate] = useState<LocateState>('idle')
  const handleMap = useCallback((m: LeafletMap) => setMap(m), [])

  /** Geolocalización solo a petición del usuario (nunca mueve el mapa por sorpresa). */
  const locateMe = () => {
    if (!map || !navigator.geolocation) { setLocate('error'); return }
    setLocate('locating')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUser({ lat: coords.latitude, lon: coords.longitude })
        setLocate('idle')
        map.flyTo([coords.latitude, coords.longitude], 14, { duration: 1.2 })
      },
      () => setLocate('error'),
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 10_000 },
    )
  }

  const goObra = (slug: string) => { onObraClick?.(slug) }

  if (works.length === 0) {
    return (
      <div className="sc-mapa-empty">
        <h1>Mapa de murales</h1>
        <p>No hay murales con ubicación registrada aún.</p>
      </div>
    )
  }

  return (
    <div className="sc-mapa-wrap">
      <header className="sc-mapa-head">
        <a className="sc-mapa-back" href="/">
          <span aria-hidden="true">←</span> Portafolio
        </a>
        <h1>Mapa de murales</h1>
        <p className="sc-mapa-head-count">{works.length} mural{works.length !== 1 ? 'es' : ''}</p>
      </header>

      <div className="sc-mapa">
        <MapContainer
          center={[4.65, -74.05]}
          zoom={12}
          style={{ height: '100%', width: '100%' } as CSSProperties}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <MapBridge onMap={handleMap} />
          <FitToMurals works={works} />
          <>
            <MarkerClusterGroup disableClusteringAtZoom={13} spiderfyOnMaxZoom={false} showCoverageOnHover={false} zoomToBoundsOnClick={true}>
              {works.map((m, i) => (
                <Marker key={m.id} position={[m.latitude, m.longitude]} icon={muralIcon(i)} title={m.title} alt={`Mural: ${m.title}`}>
                  <Popup>
                    <div className="sc-mapa-popup">
                      {m.cover && (
                        <img src={imageUrl(m.cover.storage_path, 400)} alt="" className="sc-mapa-popup-img" loading="lazy" />
                      )}
                      <div className="sc-mapa-popup-body">
                        <h3 className="sc-mapa-popup-title">{m.title}</h3>
                        {m.locationName && <p className="sc-mapa-popup-place">{m.locationName}</p>}
                      </div>
                      <button type="button" className="sc-mapa-popup-btn" onClick={() => goObra(m.slug)}>
                        Ver obra <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MarkerClusterGroup>
            {user && (
              <CircleMarker center={[user.lat, user.lon]} radius={9} color="#183961" fillColor="#ffffff" fillOpacity={0.95} weight={2}>
                <Popup>Tu ubicación</Popup>
              </CircleMarker>
            )}
          </>
        </MapContainer>

        <div className="sc-mapa-tools">
          <button type="button" className="sc-mapa-locate" onClick={locateMe} disabled={locate === 'locating'}>
            {locate === 'locating' ? 'Buscando…' : 'Cerca de mí'}
          </button>
          <p className="sc-mapa-status" role="status" aria-live="polite">
            {locate === 'error' ? 'No pudimos acceder a tu ubicación. Activa el permiso en tu navegador e inténtalo de nuevo.' : ''}
          </p>
        </div>
      </div>
    </div>
  )
}
