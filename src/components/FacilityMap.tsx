import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import maplibregl, { type GeoJSONSource, type MapGeoJSONFeature } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export interface MapPoint { id: string; name: string; lat: number; lng: number; tone?: "eligible" | "partial" | "ineligible" | "neutral"; label?: string; }

const TONE: Record<string, string> = { eligible: "#087F78", partial: "#B45309", ineligible: "#B91C1C", neutral: "#102A43" };
const STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

const emptyCollection = (): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: [] });

export default function FacilityMap({ points, height = 380, userPoint, linkBase = "/app/facilities/" }: { points: MapPoint[]; height?: number; userPoint?: { lat: number; lng: number; label: string } | null; linkBase?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const navigate = useNavigate();
  const latest = useRef({ points, userPoint });
  latest.current = { points, userPoint };

  useEffect(() => {
    if (!el.current) return;
    const map = new maplibregl.Map({ container: el.current, style: STYLE, center: [7.49, 9.06], zoom: 11, attributionControl: { compact: true } });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => {
      map.addSource("facilities", { type: "geojson", data: emptyCollection() });
      map.addSource("user", { type: "geojson", data: emptyCollection() });
      map.addLayer({
        id: "facility-dots", type: "circle", source: "facilities",
        paint: { "circle-radius": 9, "circle-color": ["get", "color"], "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 },
      });
      map.addLayer({
        id: "user-dot", type: "circle", source: "user",
        paint: { "circle-radius": 6, "circle-color": "#5B3FA0", "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 },
      });
      map.on("click", "facility-dots", (e) => {
        const f = e.features?.[0] as MapGeoJSONFeature | undefined;
        if (!f) return;
        const id = String(f.properties?.id ?? "");
        const name = String(f.properties?.name ?? "");
        const label = String(f.properties?.label ?? "");
        const wrap = document.createElement("div");
        const strong = document.createElement("strong");
        strong.textContent = name;
        wrap.appendChild(strong);
        if (label) { const d = document.createElement("div"); d.textContent = label; wrap.appendChild(d); }
        const a = document.createElement("a");
        a.href = `${linkBase}${encodeURIComponent(id)}`;
        a.textContent = "Open profile";
        a.className = "font-semibold text-teal-700 underline";
        a.onclick = (ev) => { ev.preventDefault(); popup.remove(); navigate(a.getAttribute("href") ?? "/app/discover"); };
        wrap.appendChild(a);
        const popup = new maplibregl.Popup({ offset: 12 }).setLngLat(e.lngLat).setDOMContent(wrap).addTo(map);
      });
      map.on("mouseenter", "facility-dots", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "facility-dots", () => { map.getCanvas().style.cursor = ""; });
      sync();
    });
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sync() {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const { points: pts, userPoint: up } = latest.current;
    const src = map.getSource("facilities") as GeoJSONSource | undefined;
    const usr = map.getSource("user") as GeoJSONSource | undefined;
    if (!src || !usr) return;
    src.setData({
      type: "FeatureCollection",
      features: pts.map((p) => ({
        type: "Feature", geometry: { type: "Point", coordinates: [p.lng, p.lat] },
        properties: { id: p.id, name: p.name, label: p.label ?? "", color: TONE[p.tone ?? "neutral"] },
      })),
    });
    usr.setData({
      type: "FeatureCollection",
      features: up ? [{ type: "Feature", geometry: { type: "Point", coordinates: [up.lng, up.lat] }, properties: { label: up.label } }] : [],
    });
    if (pts.length) {
      const lngs = pts.map((p) => p.lng);
      const lats = pts.map((p) => p.lat);
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 40, maxZoom: 13, duration: 0 });
    }
  }

  useEffect(() => { sync(); }, [points, userPoint]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ height }} className="relative w-full overflow-hidden rounded-xl2 border border-navy-100 shadow-card" role="region" aria-label="Map of facilities. The list beside the map offers the same facilities with keyboard access.">
      <div ref={el} className="h-full w-full" />
    </div>
  );
}
