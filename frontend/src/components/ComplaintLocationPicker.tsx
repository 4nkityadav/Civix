import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { reverseGeocodePoint, searchAddressPlaces } from '../services/authApi';
import type { GeocodePlace } from '../types/auth';

export interface SelectedLocationValue {
  latitude: number | null;
  longitude: number | null;
  formattedAddress: string;
  placeId: string | null;
  source: 'current_location' | 'search' | 'map_pin';
  accuracyMeters: number | null;
  confirmed: boolean;
}

interface ComplaintLocationPickerProps {
  value: SelectedLocationValue;
  onChange: (next: SelectedLocationValue) => void;
  fieldErrors?: Record<string, string>;
}

// Initial pilot default view (Ludhiana, Punjab)
const DEFAULT_CENTER: [number, number] = [30.901, 75.8573];

const PIN_ICON = L.divIcon({
  className: 'cp-map-pin-wrap',
  iconSize: [32, 42],
  iconAnchor: [16, 40],
  html: `
    <svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.7 1 1 7.6 1 15.7C1 26.4 16 40.5 16 40.5C16 40.5 31 26.4 31 15.7C31 7.6 24.3 1 16 1Z" fill="#1B4B82" stroke="#FFFFFF" stroke-width="2.2"/>
      <circle cx="16" cy="15.5" r="5.5" fill="#F59E0B"/>
    </svg>
  `,
});

/**
 * Interactive map pin picker & address search using Leaflet + OpenStreetMap
 * and backend-cached geocoding. Supports:
 *   1. Search for a place or address
 *   2. Use my current location (with permission explanation)
 *   3. Click anywhere on the map or drag the pin
 * Retains exact coordinates even if reverse geocoding is unavailable.
 */
export function ComplaintLocationPicker({
  value,
  onChange,
  fieldErrors = {},
}: ComplaintLocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const latestValueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const reverseTimerRef = useRef<number | null>(null);

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<GeocodePlace[]>([]);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [reversing, setReversing] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const scheduleReverseGeocode = (lat: number, lng: number) => {
    if (reverseTimerRef.current !== null) {
      window.clearTimeout(reverseTimerRef.current);
    }
    setReversing(true);
    reverseTimerRef.current = window.setTimeout(() => {
      reverseGeocodePoint(lat, lng)
        .then((res) => {
          const cur = latestValueRef.current;
          // Only attach the looked-up address if coordinates still match this pin.
          if (
            cur.latitude !== null &&
            cur.longitude !== null &&
            Math.abs(cur.latitude - lat) < 0.0001 &&
            Math.abs(cur.longitude - lng) < 0.0001 &&
            res.formattedAddress
          ) {
            onChangeRef.current({
              ...cur,
              formattedAddress: res.formattedAddress,
              placeId: res.placeId,
            });
          }
        })
        .catch(() => {
          // Keep coordinates safely even if reverse geocoding fails.
        })
        .finally(() => {
          setReversing(false);
        });
    }, 350);
  };

  // Initialize Leaflet map once
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] =
      latestValueRef.current.latitude !== null &&
      latestValueRef.current.longitude !== null
        ? [latestValueRef.current.latitude, latestValueRef.current.longitude]
        : DEFAULT_CENTER;

    const map = L.map(el, {
      center: initialCenter,
      zoom: latestValueRef.current.latitude !== null ? 16 : 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const placeOrMovePin = (
      lat: number,
      lng: number,
      source: 'map_pin' | 'current_location' | 'search',
      shouldReverse: boolean,
    ) => {
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));

      if (!markerRef.current) {
        const marker = L.marker([roundedLat, roundedLng], {
          draggable: true,
          icon: PIN_ICON,
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          const dragLat = Number(pos.lat.toFixed(6));
          const dragLng = Number(pos.lng.toFixed(6));
          onChangeRef.current({
            ...latestValueRef.current,
            latitude: dragLat,
            longitude: dragLng,
            source: 'map_pin',
            accuracyMeters: null,
            placeId: null,
            confirmed: false,
          });
          setGeoMessage(null);
          scheduleReverseGeocode(dragLat, dragLng);
        });

        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng([roundedLat, roundedLng]);
      }

      if (shouldReverse) {
        scheduleReverseGeocode(roundedLat, roundedLng);
      }
      return { roundedLat, roundedLng, source };
    };

    if (
      latestValueRef.current.latitude !== null &&
      latestValueRef.current.longitude !== null
    ) {
      placeOrMovePin(
        latestValueRef.current.latitude,
        latestValueRef.current.longitude,
        latestValueRef.current.source,
        false,
      );
    }

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      placeOrMovePin(nextLat, nextLng, 'map_pin', true);
      onChangeRef.current({
        ...latestValueRef.current,
        latitude: nextLat,
        longitude: nextLng,
        source: 'map_pin',
        accuracyMeters: null,
        placeId: null,
        confirmed: false,
      });
      setGeoMessage(null);
    });

    mapRef.current = map;

    return () => {
      if (reverseTimerRef.current !== null) {
        window.clearTimeout(reverseTimerRef.current);
      }
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Sync marker position whenever value changes externally (search, GPS, manual, reset)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (value.latitude === null || value.longitude === null) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const latLng: [number, number] = [value.latitude, value.longitude];
    if (!markerRef.current) {
      const marker = L.marker(latLng, {
        draggable: true,
        icon: PIN_ICON,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const dragLat = Number(pos.lat.toFixed(6));
        const dragLng = Number(pos.lng.toFixed(6));
        onChangeRef.current({
          ...latestValueRef.current,
          latitude: dragLat,
          longitude: dragLng,
          source: 'map_pin',
          accuracyMeters: null,
          placeId: null,
          confirmed: false,
        });
        setGeoMessage(null);
        scheduleReverseGeocode(dragLat, dragLng);
      });

      markerRef.current = marker;
    } else {
      const cur = markerRef.current.getLatLng();
      if (
        Math.abs(cur.lat - value.latitude) > 0.00001 ||
        Math.abs(cur.lng - value.longitude) > 0.00001
      ) {
        markerRef.current.setLatLng(latLng);
      }
    }
  }, [value.latitude, value.longitude]);

  const handleSearch = async () => {
    const q = searchText.trim();
    if (q.length < 2) {
      setSearchNotice(
        'Type at least 2 characters of an area, road, or landmark.',
      );
      setSearchResults([]);
      return;
    }
    setSearching(true);
    setSearchNotice(null);
    try {
      const places = await searchAddressPlaces(q);
      setSearchResults(places);
      if (places.length === 0) {
        setSearchNotice(
          'No matching places found. Try a broader area name or click directly on the map.',
        );
      }
    } catch {
      setSearchNotice(
        'Address search is unavailable right now. You can still click on the map to drop a pin.',
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSelectPlace = (place: GeocodePlace) => {
    const lat = Number(place.latitude.toFixed(6));
    const lng = Number(place.longitude.toFixed(6));
    setSearchResults([]);
    setSearchNotice(null);
    setGeoMessage(null);
    setSearchText(place.displayName);

    onChange({
      latitude: lat,
      longitude: lng,
      formattedAddress: place.displayName,
      placeId: place.placeId,
      source: 'search',
      accuracyMeters: null,
      confirmed: false,
    });

    mapRef.current?.setView([lat, lng], 16, { animate: true });
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage(
        'Your browser cannot share location. Search for a place or click on the map instead.',
      );
      return;
    }
    setGeoLoading(true);
    setGeoMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Number.isFinite(pos.coords.accuracy)
          ? Math.round(pos.coords.accuracy * 10) / 10
          : null;

        onChange({
          ...value,
          latitude: lat,
          longitude: lng,
          source: 'current_location',
          accuracyMeters: acc,
          placeId: null,
          confirmed: false,
        });

        mapRef.current?.setView([lat, lng], 16, { animate: true });
        scheduleReverseGeocode(lat, lng);
        setGeoMessage(
          'Pin moved to your current location. Drag it if the problem is nearby, then confirm below.',
        );
        setGeoLoading(false);
      },
      (err) => {
        setGeoLoading(false);
        setGeoMessage(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was declined. Search for an address or click the map to drop a pin.'
            : 'Could not read your device location. Search for an address or click the map instead.',
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const hasPin = value.latitude !== null && value.longitude !== null;

  return (
    <div className="map-picker">
      {/* 1. Address search + Use Current Location controls */}
      <div className="map-picker__controls">
        <div className="map-search-bar">
          <input
            type="search"
            className="form-input"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder="Search street, landmark, or area (e.g., Model Town, Ludhiana)"
            aria-label="Search for a place or address"
          />
          <button
            type="button"
            className="btn-action btn-action--secondary"
            onClick={() => void handleSearch()}
            disabled={searching}
          >
            {searching ? 'Searching...' : 'Find Place'}
          </button>
        </div>

        <button
          type="button"
          className="btn-action btn-action--secondary"
          onClick={handleUseCurrentLocation}
          disabled={geoLoading}
          title="Uses your device location once to place the pin—you can still move it"
        >
          {geoLoading ? 'Locating...' : 'Use my current location'}
        </button>
      </div>

      {searchNotice && <p className="form-hint">{searchNotice}</p>}
      {geoMessage && <p className="form-hint">{geoMessage}</p>}

      {/* Place suggestions dropdown */}
      {searchResults.length > 0 && (
        <ul className="map-search-results" aria-label="Matching places">
          {searchResults.map((place, idx) => (
            <li key={`${place.placeId ?? idx}-${place.latitude}`}>
              <button
                type="button"
                className="map-search-result-btn"
                onClick={() => handleSelectPlace(place)}
              >
                <span className="map-search-result-name">
                  {place.displayName}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 2. Interactive Map Canvas */}
      <div className="map-picker__canvas-wrap">
        <div
          ref={mapContainerRef}
          className="map-picker__canvas"
          aria-label="Interactive map: click or drag the pin to mark the problem spot"
        />
        <p className="map-picker__tip">
          Click anywhere on the map or drag the pin to adjust the exact spot.
        </p>
      </div>

      {/* 3. Selected Pin Summary */}
      <div className="map-selected-box">
        <div className="map-selected-box__row">
          <span className="map-selected-box__label">Selected Spot</span>
          {hasPin ? (
            <span className="location-meta-pill">
              {value.latitude!.toFixed(5)}, {value.longitude!.toFixed(5)}
              {value.accuracyMeters !== null
                ? ` · within ${Math.round(value.accuracyMeters)} m`
                : ''}
            </span>
          ) : (
            <span className="form-hint">No pin placed yet</span>
          )}
        </div>

        <div className="form-row">
          <label className="form-label" htmlFor="cp-address">
            Street / Landmark Name{' '}
            {reversing ? '(Looking up address...)' : '(Optional)'}
          </label>
          <input
            id="cp-address"
            type="text"
            className="form-input"
            value={value.formattedAddress}
            onChange={(e) =>
              onChange({ ...value, formattedAddress: e.target.value })
            }
            placeholder="Fills in automatically when you place a pin, or type a nearby landmark"
            maxLength={400}
          />
        </div>

        <button
          type="button"
          className="btn-link map-manual-toggle"
          onClick={() => setShowManualCoords((prev) => !prev)}
        >
          {showManualCoords
            ? 'Hide manual coordinates'
            : 'Enter coordinates manually instead'}
        </button>

        {showManualCoords && (
          <div className="form-grid-2">
            <div className="form-row">
              <label className="form-label" htmlFor="cp-lat">
                Latitude (-90 to 90)
              </label>
              <input
                id="cp-lat"
                type="number"
                step="any"
                className="form-input"
                value={value.latitude ?? ''}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  const valid =
                    e.target.value.trim() !== '' && Number.isFinite(num);
                  onChange({
                    ...value,
                    latitude: valid ? num : null,
                    source: 'map_pin',
                    confirmed: false,
                  });
                  if (valid && value.longitude !== null) {
                    mapRef.current?.setView([num, value.longitude], 15);
                  }
                }}
                placeholder="e.g., 30.900965"
              />
            </div>

            <div className="form-row">
              <label className="form-label" htmlFor="cp-lng">
                Longitude (-180 to 180)
              </label>
              <input
                id="cp-lng"
                type="number"
                step="any"
                className="form-input"
                value={value.longitude ?? ''}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  const valid =
                    e.target.value.trim() !== '' && Number.isFinite(num);
                  onChange({
                    ...value,
                    longitude: valid ? num : null,
                    source: 'map_pin',
                    confirmed: false,
                  });
                  if (valid && value.latitude !== null) {
                    mapRef.current?.setView([value.latitude, num], 15);
                  }
                }}
                placeholder="e.g., 75.857277"
              />
            </div>
          </div>
        )}

        {(fieldErrors['location.latitude'] ||
          fieldErrors['location.longitude']) && (
          <span className="form-error">
            Please place a pin on the map or enter valid coordinates.
          </span>
        )}
      </div>

      {/* 4. Mandatory Pin Confirmation */}
      <label className="confirm-box">
        <input
          type="checkbox"
          checked={value.confirmed}
          disabled={!hasPin}
          onChange={(e) => onChange({ ...value, confirmed: e.target.checked })}
        />
        <span>
          Yes, this pin marks the exact place where the problem is located.
        </span>
      </label>
      {fieldErrors['location.confirmed'] && (
        <span className="form-error">{fieldErrors['location.confirmed']}</span>
      )}
    </div>
  );
}
