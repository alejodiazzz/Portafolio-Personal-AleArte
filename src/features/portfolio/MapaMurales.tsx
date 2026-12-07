import { useEffect, useMemo, useState, type CSSProperties } from 'react'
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

function colorFor(index: number) {
  return COLORS[index % COLORS.length]
}

/** Icono de marcador circular con el color de la categoría. */
function muralIcon(color: string) {
  return L.divIcon({
    className: 'sc-mural-icon',
    html: `
      <div style="
        width: 24px; height: 24px;
        border-radius: 50%;
        background: ${color};
        border: 3px solid #ffffff;
        box-shadow: 0 2px 4px rgba(0,0,0,0.35);
        display: flex; align-items: center; justify-content: center;
      ">
        <div style="width: 10px; height: 10px; border-radius: 50%; background: #ffffff;"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 24],
    popupAnchor: [0, -22],
  })
}

/** Centro el mapa en la ubicación del usuario si el navegador lo permite. */
function GeoLocate({ onLocate }: { onLocate: (lat: number, lon: number) => void }) {
  const map = useMap()
  useEffect(() => {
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
  categories,
  onObraClick,
}: {
  works: MuralMarker[]
  categories: { id: string; name: string }[]
  onObraClick?: (slug: string) => void
}) {
  const [cat, setCat] = useState<string | null>(null)
  const [userLat, setUserLat] = useState<number | null>(null)
  const [userLon, setUserLon] = useState<number | null>(null)

  // Works already carry categoryName; filter by matching the selected category id.
  const byCat = useMemo(() => new Map(categories.map((c) => [c.name, c.id])), [categories])
  const filtered = useMemo(() => {
    if (!cat) return works
    const id = byCat.get(cat)
    return id ? works.filter((w) => w.categoryName ? categories.find((c) => c.id === id)?.name === w.categoryName : false) : works
  }, [works, cat, byCat, categories])

  if (filtered.length === 0) {
    return (
      <div className="sc-mapa-empty">
        <p>No hay murales con ubicación en el área seleccionada.</p>
      </div>
    )
  }

  const goObra = (slug: string) => { onObraClick?.(slug) }

  return (
    <div className="sc-mapa-wrap">
      <header className="sc-mapa-head">
        <h2>Mapa de murales</h2>
        <div className="sc-mapa-cats" role="group" aria-label="Filtrar por categoría">
          <button type="button" aria-pressed={!cat} onClick={() => setCat(null)}>Todas</button>
          {categories.map((c) => (
            <button key={c.id} type="button" aria-pressed={cat === c.name} onClick={() => setCat(c.name)}>
              {c.name}
            </button>
          ))}
        </div>
        {userLat != null && (
          <button type="button" className="sc-mapa-geo" onClick={() => { setUserLat(null); setUserLon(null) }}>
            <span aria-hidden="true">📍</span> Ver todos
          </button>
        )}
        <p className="sc-mapa-head-count">{filtered.length} mural{(filtered.length !== 1 ? 'es' : '')}</p>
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
              {filtered.map((m, i) => (
                <Marker key={m.id} position={[m.latitude, m.longitude]} icon={muralIcon(colorFor(i))}>
                  <Popup>
                    <div className="sc-mapa-popup">
                      {m.cover && (
                        <img src={imageUrl(m.cover.storage_path, 400)} alt="" className="sc-mapa-popup-img" loading="lazy" />
                      )}
                      <div className="sc-mapa-popup-body">
                        <h3 className="sc-mapa-popup-title">{m.title}</h3>
                        {m.locationName && <p className="sc-mapa-popup-place">{m.locationName}</p>}
                        {m.categoryName && <p className="sc-mapa-popup-cat">{m.categoryName}</p>}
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
              <CircleMarker center={[userLat, userLon]} radius={9} color="#183961" fillColor="#ffffff" fillOpacity={0.9} weight={2}>
                <Popup>Tu ubicación</Popup>
              </CircleMarker>
            )}
          </>
        </MapContainer>
      </div>
    </div>
  )
}
