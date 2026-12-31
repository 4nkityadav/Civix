import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { AuthorityMapPin } from '../types/auth';

interface AuthorityMapViewProps {
  pins: AuthorityMapPin[];
  onOpenComplaint: (id: string) => void;
  formatCategory: (id: string) => string;
  formatStatus: (status: string) => string;
}

const DEFAULT_CENTER: [number, number] = [30.901, 75.8573];

function pinColor(status: string, priority: string | null): string {
  if (status === 'resolved') return '#15803d';
  if (priority === 'high') return '#b91c1c';
  if (status === 'in_progress' || status === 'assigned') return '#1b4b82';
  return '#d97706';
}

function makePinIcon(color: string) {
  return L.divIcon({
    className: 'cp-map-pin-wrap',
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    html: `
      <svg width="28" height="36" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 1C7.7 1 1 7.6 1 15.7C1 26.4 16 40.5 16 40.5C16 40.5 31 26.4 31 15.7C31 7.6 24.3 1 16 1Z" fill="${color}" stroke="#FFFFFF" stroke-width="2.4"/>
        <circle cx="16" cy="15.5" r="5" fill="#FFFFFF"/>
      </svg>
    `,
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Color-coded Leaflet map displaying reported complaints for officers.
 */
export function AuthorityMapView({
  pins,
  onOpenComplaint,
  formatCategory,
  formatStatus,
}: AuthorityMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const openRef = useRef(onOpenComplaint);

  useEffect(() => {
    openRef.current = onOpenComplaint;
  }, [onOpenComplaint]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds: [number, number][] = [];

    for (const pin of pins) {
      const coords: [number, number] = [pin.latitude, pin.longitude];
      bounds.push(coords);

      const marker = L.marker(coords, {
        icon: makePinIcon(pinColor(pin.status, pin.priority)),
      });

      const popupDiv = document.createElement('div');
      popupDiv.className = 'authority-map-popup';
      popupDiv.innerHTML = `
        <strong>${escapeHtml(pin.title)}</strong>
        <div class="authority-map-popup__meta">
          <span>${escapeHtml(formatCategory(pin.category))}</span>
          <span>${escapeHtml(formatStatus(pin.status))}</span>
        </div>
        ${
          pin.formattedAddress
            ? `<p class="authority-map-popup__addr">${escapeHtml(pin.formattedAddress)}</p>`
            : ''
        }
      `;

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'authority-map-popup__btn';
      openBtn.textContent = 'Review Complaint';
      openBtn.addEventListener('click', () => openRef.current(pin.id));
      popupDiv.appendChild(openBtn);

      marker.bindPopup(popupDiv);
      marker.addTo(layer);
    }

    if (bounds.length === 1 && bounds[0]) {
      map.setView(bounds[0], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [pins, formatCategory, formatStatus]);

  return (
    <div className="authority-map-wrap">
      <div className="authority-map-legend" aria-label="Map pin legend">
        <span className="legend-item">
          <i className="legend-dot legend-dot--amber" /> Waiting / Review
        </span>
        <span className="legend-item">
          <i className="legend-dot legend-dot--navy" /> Assigned / In Progress
        </span>
        <span className="legend-item">
          <i className="legend-dot legend-dot--red" /> High Priority
        </span>
        <span className="legend-item">
          <i className="legend-dot legend-dot--green" /> Resolved
        </span>
      </div>
      <div
        ref={containerRef}
        className="authority-map-canvas"
        aria-label="Map of reported complaints"
      />
    </div>
  );
}
