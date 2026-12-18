import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import * as L from 'leaflet'
import type { Map as LeafletMap } from 'leaflet'
import { MapContainer, TileLayer, Marker, Popup, useMap, CircleMarker } from 'react-leaflet'
import { buildWhatsAppLink } from '../../config/contact'
import MarkerClusterGroup from 'react-leaflet-markercluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import { imageUrl } from '../../lib/cloudinary'
import { agruparPorUbicacion, type MuralMarker } from './mapa'

const COLORS = [
  '#183961', '#7a1f2b', '#2d5a27', '#8a4b23', '#5b3a2e',
  '#4a6fa5', '#9a7b12', '#6b3f69', '#2a6f6b', '#6b645c',
]

const PIN_PATH = 'M20 1C9.5 1 1 9.5 1 20c0 14.5 19 33 19 33s19-18.5 19-33C39 9.5 30.5 1 20 1z'

/** Pin en forma de gota: color propio, borde blanco y, si hay varios murales en el mismo lugar, su cantidad. */
function muralIcon(index: number, count: number) {
  const color = COLORS[index % COLORS.length]
  const inner = count > 1
    ? `<text x="20" y="25" text-anchor="middle" font-size="15" font-weight="700" fill="${color}" font-family="system-ui, sans-serif">${count}</text>`
    : ''
  return L.divIcon({
    className: 'sc-mural-icon',
    html: `<div class="sc-pin"><svg viewBox="0 0 40 54" width="40" height="54" aria-hidden="true" focusable="false">
      <path d="${PIN_PATH}" fill="${color}" stroke="#fff" stroke-width="2.5"/>
      <circle cx="20" cy="20" r="${count > 1 ? 11 : 7}" fill="#fff"/>${inner}
    </svg></div>`,
    iconSize: [40, 54],
    iconAnchor: [20, 54],
    popupAnchor: [0, -48],
    count,
  } as L.DivIconOptions)
}

/** Clúster coherente con los pines: círculo azul oscuro con la suma real de murales (no de pines). */
type ClusterLike = { getAllChildMarkers: () => L.Marker[] }

function clusterIcon(cluster: ClusterLike) {
  const total = cluster.getAllChildMarkers().reduce((n, mk) => {
    const opts = mk.options.icon?.options as { count?: number } | undefined
    return n + (opts?.count ?? 1)
  }, 0)
  return L.divIcon({
    className: 'sc-cluster-wrap',
    html: `<div class="sc-cluster"><span>${total}</span></div>`,
    iconSize: [44, 44],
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
  const groups = useMemo(() => agruparPorUbicacion(works), [works])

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
        <div>
          <h1>Mapa de murales</h1>
          <p className="sc-mapa-head-count">{works.length} mural{works.length !== 1 ? 'es' : ''}</p>
        </div>
        <a className="sc-mapa-quote" href={buildWhatsAppLink({ message: 'Hola, Alejandro. Quiero cotizar un mural para mi espacio.' })} target="_blank" rel="noopener noreferrer">Cotizar un mural</a>
      </header>

      <div className="sc-mapa">
        <MapContainer
          center={[4.65, -74.05]}
          zoom={12}
          maxZoom={19}
          style={{ height: '100%', width: '100%' } as CSSProperties}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <MapBridge onMap={handleMap} />
          <FitToMurals works={works} />
          <>
            <MarkerClusterGroup
              spiderfyOnMaxZoom={true}
              spiderfyDistanceMultiplier={1.6}
              showCoverageOnHover={false}
              zoomToBoundsOnClick={true}
              maxClusterRadius={44}
              iconCreateFunction={clusterIcon}>
              {groups.map((g, i) => {
                const first = g.murals[0]
                const many = g.murals.length > 1
                const label = many ? `${g.murals.length} murales en ${first.locationName ?? 'este lugar'}` : first.title
                return (
                  <Marker
                    key={g.key}
                    position={[g.latitude, g.longitude]}
                    icon={muralIcon(i, g.murals.length)}
                    title={label}
                    alt={`Mural: ${label}`}>
                    <Popup maxWidth={300} minWidth={240} autoPanPaddingTopLeft={[18, 16]} autoPanPaddingBottomRight={[18, 90]}>
                      <div className="sc-mapa-popup-group">
                        {many && (
                          <p className="sc-mapa-popup-head">
                            {g.murals.length} murales en este lugar{first.locationName ? ` · ${first.locationName}` : ''}
                          </p>
                        )}
                        <ul className="sc-mapa-popup-list">
                          {g.murals.map((m) => (
                            <li key={m.id} className="sc-mapa-popup">
                              {m.cover && (
                                <img src={imageUrl(m.cover.storage_path, 400)} alt="" className="sc-mapa-popup-img" loading="lazy" />
                              )}
                              <div className="sc-mapa-popup-body">
                                <h3 className="sc-mapa-popup-title">{m.title}</h3>
                                {!many && m.locationName && <p className="sc-mapa-popup-place">{m.locationName}</p>}
                                <button type="button" className="sc-mapa-popup-btn" aria-label={`Ver obra: ${m.title}`} onClick={() => goObra(m.slug)}>
                                  Ver obra <span aria-hidden="true">→</span>
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </Popup>
                  </Marker>
                )
              })}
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
