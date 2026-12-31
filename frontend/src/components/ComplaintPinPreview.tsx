import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

interface ComplaintPinPreviewProps {
  latitude: number;
  longitude: number;
  label?: string | null;
}

const PIN_ICON = L.divIcon({
  className: 'cp-map-pin-wrap',
  iconSize: [28, 36],
  iconAnchor: [14, 34],
  html: `
    <svg width="28" height="36" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.7 1 1 7.6 1 15.7C1 26.4 16 40.5 16 40.5C16 40.5 31 26.4 31 15.7C31 7.6 24.3 1 16 1Z" fill="#1B4B82" stroke="#FFFFFF" stroke-width="2.4"/>
      <circle cx="16" cy="15.5" r="5" fill="#F59E0B"/>
    </svg>
  `,
});

/**
 * Compact read-only Leaflet preview showing the exact pinned spot inside
 * the officer's Complaint Review page.
 */
export function ComplaintPinPreview({
  latitude,
  longitude,
  label,
}: ComplaintPinPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [latitude, longitude],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([latitude, longitude], { icon: PIN_ICON }).addTo(map);
    if (label) marker.bindTooltip(label);

    return () => {
      map.remove();
    };
  }, [latitude, longitude, label]);

  return (
    <div
      ref={containerRef}
      className="authority-pin-preview"
      aria-label="Exact map pin preview"
    />
  );
}
