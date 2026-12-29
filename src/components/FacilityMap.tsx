import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import "leaflet/dist/leaflet.css";

export interface MapPoint { id: string; name: string; lat: number; lng: number; tone?: "eligible" | "partial" | "ineligible" | "neutral"; label?: string; }

const TONE: Record<string, string> = { eligible: "#087F78", partial: "#B45309", ineligible: "#B91C1C", neutral: "#102A43" };

function Fit({ points }: { points: MapPoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const bounds = points.map((p) => [p.lat, p.lng] as [number, number]);
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
  }, [points, map]);
  return null;
}

export default function FacilityMap({ points, height = 380, userPoint, linkBase = "/app/facilities/" }: { points: MapPoint[]; height?: number; userPoint?: { lat: number; lng: number; label: string } | null; linkBase?: string }) {
  return (
    <div style={{ height }} className="w-full overflow-hidden rounded-xl2 border border-navy-100 shadow-card" role="region" aria-label="Map of facilities. Use the list beside the map for keyboard access.">
      <MapContainer center={[9.06, 7.49]} zoom={11} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Fit points={points} />
        {points.map((p) => (
          <CircleMarker key={p.id} center={[p.lat, p.lng]} radius={9} pathOptions={{ color: "#ffffff", weight: 2, fillColor: TONE[p.tone ?? "neutral"], fillOpacity: 0.95 }}>
            <Popup>
              <strong>{p.name}</strong>
              {p.label && <div>{p.label}</div>}
              <div><Link to={`${linkBase}${encodeURIComponent(p.id)}`}>Open profile</Link></div>
            </Popup>
          </CircleMarker>
        ))}
        {userPoint && (
          <CircleMarker center={[userPoint.lat, userPoint.lng]} radius={6} pathOptions={{ color: "#5B3FA0", fillColor: "#5B3FA0", fillOpacity: 0.9 }}>
            <Popup>{userPoint.label}</Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
