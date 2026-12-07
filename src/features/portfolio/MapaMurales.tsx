import { useMemo, useState, type CSSProperties } from 'react'
import * as L from 'leaflet'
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

function GeoLocate({ onLocate }: { onLocate: (lat: number, lon: number) => void }) {
  const map = useMap()
  useMemo(() => {
    if (!navigator.geolocation) return
    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        map.flyTo([latitude, longitude], 14, { duration: 1.2 })
        onLocate(latitude, longitude)
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 10_000 },
    )
    return () => navigator.geolocation.clearWatch(watch)
  }, [map, onLocate])
  return null
}

export function MapaMurales({
  works,
  onObraClick,
}: {
  works: MuralMarker[]
  onObraClick?: (slug: string) => void
}) {
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLon, setUserLon] = useState<number | null>(null)

  const goObra = (slug: string) => { onObraClick?.(slug) }

  if (works.length === 0) {
    return (
      <div className="sc-mapa-empty">
        <h2>Mapa de murales</h2>
        <p>No hay murales con ubicación registrada aún.</p>
      </div>
    )
  }

  return (
    <div className="sc-mapa-wrap">
      <header className="sc-mapa-head">
        <h2>Mapa de murales</h2>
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
          <GeoLocate onLocate={(lat, lon) => { setUserLat(lat); setUserLon(lon) }} />
          <>
            <MarkerClusterGroup disableClusteringAtZoom={13} spiderfyOnMaxZoom={false} showCoverageOnHover={false} zoomToBoundsOnClick={true}>
              {works.map((m, i) => (
                <Marker key={m.id} position={[m.latitude, m.longitude]} icon={muralIcon(i)}>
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
            {userLat != null && userLon != null && (
              <CircleMarker center={[userLat, userLon]} radius={9} color="#183961" fillColor="#ffffff" fillOpacity={0.95} weight={2}>
                <Popup>Tu ubicación</Popup>
              </CircleMarker>
            )}
          </>
        </MapContainer>
      </div>
    </div>
  )
}
