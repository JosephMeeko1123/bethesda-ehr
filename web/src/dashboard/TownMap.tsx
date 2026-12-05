/**
 * Where patients live, on a real map (OpenStreetMap tiles via Leaflet). One circle per town, its
 * area proportional to the number of patients; clicking a circle opens those patients. Only the
 * map view is requested from the tile server, never patient data. Loaded on demand (Leaflet is
 * the dashboard's largest dependency).
 */
import 'leaflet/dist/leaflet.css'
import { Text } from '@mantine/core'
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import { useNavigate } from 'react-router'
import type { Profile } from '../api'

// Towns the practice draws from, so the map needs no geocoding service. A Map, not an object,
// so a city named like an object property ("constructor") can't match.
const TOWNS = new Map<string, [number, number]>(
  Object.entries({
    albany: [44.6365, -123.1059],
    brownsville: [44.3932, -122.9848],
    corvallis: [44.5646, -123.262],
    'cottage grove': [43.7976, -123.0595],
    dallas: [44.9193, -123.317],
    eugene: [44.0521, -123.0868],
    halsey: [44.3826, -123.1084],
    harrisburg: [44.274, -123.1704],
    independence: [44.8512, -123.1868],
    jefferson: [44.719, -123.009],
    'junction city': [44.2193, -123.2051],
    keizer: [44.9901, -123.0262],
    lebanon: [44.5365, -122.907],
    monmouth: [44.8485, -123.234],
    philomath: [44.5401, -123.3676],
    salem: [44.9429, -123.0351],
    scio: [44.7051, -122.8495],
    'sweet home': [44.3976, -122.7362],
    springfield: [44.0462, -123.022],
    stayton: [44.8007, -122.794],
    silverton: [45.0051, -122.7834],
    woodburn: [45.1437, -122.8554],
  }),
)

export default function TownMap({ places, height }: { places: Profile['places']; height: number }) {
  const navigate = useNavigate()
  const mapped = places.filter(
    (p) => (p.state ?? 'OR').toUpperCase() === 'OR' && TOWNS.has(p.city.toLowerCase()),
  )
  const elsewhere =
    places.reduce((n, p) => n + p.count, 0) - mapped.reduce((n, p) => n + p.count, 0)
  const max = Math.max(1, ...mapped.map((p) => p.count))
  const points = mapped.map((p) => TOWNS.get(p.city.toLowerCase())!)
  const bounds: [[number, number], [number, number]] = points.length
    ? [
        [Math.min(...points.map((q) => q[0])), Math.min(...points.map((q) => q[1]))],
        [Math.max(...points.map((q) => q[0])), Math.max(...points.map((q) => q[1]))],
      ]
    : [
        [44.0, -123.4],
        [45.0, -122.7],
      ]
  return (
    <>
      {/* `isolation` keeps Leaflet's high z-index panes beneath dialogs; `key` re-fits on resize. */}
      <div style={{ isolation: 'isolate' }}>
        <MapContainer
          key={height}
          bounds={bounds}
          boundsOptions={{ padding: [24, 24] }}
          scrollWheelZoom={false}
          style={{ height, borderRadius: 'var(--mantine-radius-md)' }}
          attributionControl
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          {mapped.map((p) => (
            <CircleMarker
              key={p.city}
              center={TOWNS.get(p.city.toLowerCase())!}
              radius={6 + 14 * Math.sqrt(p.count / max)}
              pathOptions={{
                color: '#ae3ec9', // grape.7 (SVG attributes can't read CSS variables)
                fillColor: '#cc5de8', // grape.5
                fillOpacity: 0.55,
                weight: 2,
              }}
              eventHandlers={{ click: () => navigate(`/patients?q=${encodeURIComponent(p.city)}`) }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                {p.city}: {p.count} {p.count === 1 ? 'patient' : 'patients'}
              </Tooltip>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      {elsewhere > 0 && (
        <Text size="xs" c="dimmed" mt={4}>
          {elsewhere} {elsewhere === 1 ? 'patient lives' : 'patients live'} outside these towns.
        </Text>
      )}
    </>
  )
}
