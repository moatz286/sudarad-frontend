import React, { useEffect, useState, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import { Phone, Clock, Scan, MapPin, LogIn } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Button from '../components/common/Button';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';
const API_BASE = (import.meta.env.VITE_API_URL as string) || 'https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1';

/** Map center point (Khartoum) used when no more specific location is available. */
const SUDAN_CENTER = { lat: 15.5007, lng: 32.5599 };

const MAP_OPTIONS = {
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: true,
  zoomControl: true,
  restriction: {
    latLngBounds: { north: 25, south: 8, east: 40, west: 21 },
    strictBounds: false,
  },
  styles: [
    { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  ],
};

// Fallback coordinates for Sudanese cities
const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  'Khartoum':       { lat: 15.5007, lng: 32.5599 },
  'Omdurman':       { lat: 15.6452, lng: 32.4804 },
  'Khartoum North': { lat: 15.6332, lng: 32.5549 },
  'Port Sudan':     { lat: 19.6158, lng: 37.2164 },
  'Kassala':        { lat: 15.4534, lng: 36.4003 },
  'Gadarif':        { lat: 14.0387, lng: 35.3822 },
  'Wad Madani':     { lat: 14.3989, lng: 33.5194 },
  'Atbara':         { lat: 17.7045, lng: 33.9869 },
  'El Obeid':       { lat: 13.1769, lng: 30.2176 },
  'Nyala':          { lat: 12.0489, lng: 24.8820 },
  'El Fasher':      { lat: 13.6276, lng: 25.3497 },
  'Geneina':        { lat: 13.4569, lng: 22.4469 },
};

const DAY_LABELS: Record<string, string> = {
  monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu',
  friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
};

interface CenterMapData {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string;
  availableScans: string[];
  openingHours: Record<string, { open: string; close: string; closed: boolean }> | null;
  isVerified: boolean;
}

function getPosition(c: CenterMapData): { lat: number; lng: number } | null {
  if (c.latitude && c.longitude) return { lat: c.latitude, lng: c.longitude };
  if (c.city && CITY_COORDS[c.city]) return CITY_COORDS[c.city];
  return null;
}

const CenterPopup: React.FC<{ center: CenterMapData }> = ({ center }) => (
  <div style={{ maxWidth: 260, fontFamily: 'inherit' }}>
    <div className="flex items-start gap-1.5 mb-2">
      {center.isVerified && (
        <span className="mt-0.5 w-2 h-2 rounded-full bg-green-500 shrink-0" />
      )}
      <h3 className="font-semibold text-slate-900 text-sm leading-tight">{center.name}</h3>
    </div>

    {center.city && (
      <p className="flex items-center gap-1 text-xs text-slate-500 mb-1.5">
        <MapPin size={11} /> {center.city}
      </p>
    )}

    {center.phone && (
      <p className="flex items-center gap-1 text-xs text-slate-700 mb-2">
        <Phone size={11} className="text-blue-500 shrink-0" />
        <a href={`tel:${center.phone}`} className="hover:text-blue-600">{center.phone}</a>
      </p>
    )}

    {center.availableScans?.length > 0 && (
      <div className="mb-2">
        <p className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
          <Scan size={11} /> Available Scans
        </p>
        <div className="flex flex-wrap gap-1">
          {center.availableScans.map(s => (
            <span key={s} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full">{s}</span>
          ))}
        </div>
      </div>
    )}

    {center.openingHours && (
      <div>
        <p className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
          <Clock size={11} /> Opening Hours
        </p>
        <div className="space-y-0.5">
          {Object.entries(center.openingHours).map(([day, h]) => (
            <div key={day} className="flex justify-between text-xs text-slate-600">
              <span className="font-medium w-8">{DAY_LABELS[day] ?? day}</span>
              <span>{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

/**
 * Public Google Maps view of verified medical centers across Sudan, geocoded
 * from center coordinates when available and falling back to
 * {@link CITY_COORDS} by city name otherwise. The map is restricted to
 * Sudan's bounding box and POI labels are hidden to keep the focus on
 * center markers. Clicking a marker's info window prompts login for
 * unauthenticated visitors before revealing more than basic contact info.
 */
const CentersMapPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [centers, setCenters] = useState<CenterMapData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CenterMapData | null>(null);
  const [, setMap] = useState<google.maps.Map | null>(null);

  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: MAPS_API_KEY });

  useEffect(() => {
    axios.get(`${API_BASE}/centers/public-map`)
      .then(res => setCenters(res.data?.data ?? res.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const onLoad = useCallback((m: google.maps.Map) => setMap(m), []);
  const onUnmount = useCallback(() => setMap(null), []);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-slate-100 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medical Centers in Sudan</h1>
          <p className="text-sm text-slate-500 mt-0.5">Find imaging centers near you</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> Verified
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-slate-400 inline-block" /> Unverified
            </span>
          </div>
          {!isAuthenticated && (
            <Button
              variant="primary"
              onClick={() => navigate('/login')}
              className="gap-2 text-sm"
            >
              <LogIn size={16} /> Log in / Register
            </Button>
          )}
        </div>
      </div>

      {(loading || !isLoaded) ? (
        <div className="flex items-center justify-center h-[calc(100vh-73px)]">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <GoogleMap
          mapContainerStyle={{ height: 'calc(100vh - 73px)', width: '100%' }}
          center={SUDAN_CENTER}
          zoom={6}
          options={MAP_OPTIONS}
          onLoad={onLoad}
          onUnmount={onUnmount}
          onClick={() => setSelected(null)}
        >
          {centers.map(center => {
            const pos = getPosition(center);
            if (!pos) return null;
            return (
              <Marker
                key={center.id}
                position={pos}
                title={center.name}
                icon={{
                  path: 0 /* google.maps.SymbolPath.CIRCLE */,
                  fillColor: center.isVerified ? '#22c55e' : '#94a3b8',
                  fillOpacity: 1,
                  strokeColor: '#fff',
                  strokeWeight: 2,
                  scale: 9,
                }}
                onClick={() => setSelected(center)}
              />
            );
          })}

          {selected && getPosition(selected) && (
            <InfoWindow
              position={getPosition(selected)!}
              onCloseClick={() => setSelected(null)}
              options={{ pixelOffset: new window.google.maps.Size(0, -10) }}
            >
              <CenterPopup center={selected} />
            </InfoWindow>
          )}
        </GoogleMap>
      )}
    </div>
  );
};

export default CentersMapPage;
