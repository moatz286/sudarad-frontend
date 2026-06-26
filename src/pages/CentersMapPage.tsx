import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Phone, Clock, Scan, MapPin, LogIn } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import axios from 'axios';

// Fix leaflet default marker icons in Vite builds
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
  iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
  shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
});

const greenIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const greyIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-grey.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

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

// Fallback coordinates for Sudanese cities
const CITY_COORDS: Record<string, [number, number]> = {
  'Khartoum': [15.5007, 32.5599],
  'Omdurman': [15.6452, 32.4804],
  'Khartoum North': [15.6332, 32.5549],
  'Port Sudan': [19.6158, 37.2164],
  'Kassala': [15.4534, 36.4003],
  'Gadarif': [14.0387, 35.3822],
  'Wad Madani': [14.3989, 33.5194],
  'Atbara': [17.7045, 33.9869],
  'El Obeid': [13.1769, 30.2176],
  'Nyala': [12.0489, 24.8820],
  'El Fasher': [13.6276, 25.3497],
  'Geneina': [13.4569, 22.4469],
};

const DAY_LABELS: Record<string, string> = {
  monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu',
  friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
};

const CentersMapPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [centers, setCenters] = useState<CenterMapData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        // Use public endpoint — no auth header needed
        const res = await axios.get(
          `${(import.meta.env.VITE_API_URL as string) || 'https://sudarad-api-staging-157257014255.me-central1.run.app/api/v1'}/centers/public-map`
        );
        setCenters(res.data?.data ?? res.data ?? []);
      } catch {
        // silently ignore — empty map is fine
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const getCoords = (c: CenterMapData): [number, number] | null => {
    if (c.latitude && c.longitude) return [c.latitude, c.longitude];
    if (c.city && CITY_COORDS[c.city]) return CITY_COORDS[c.city];
    return null;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medical Centers in Sudan</h1>
          <p className="text-sm text-slate-500 mt-0.5">Find imaging centers near you</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 text-xs text-slate-500 mr-4">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-green-500 inline-block" />
              Verified center
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-slate-400 inline-block" />
              Unverified
            </span>
          </div>
          {!isAuthenticated && (
            <button
              onClick={() => navigate('/login')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors"
            >
              <LogIn size={16} /> Log in to see details
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-[calc(100vh-73px)]">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <MapContainer
          center={[15.5, 32.5]}
          zoom={6}
          style={{ height: 'calc(100vh - 73px)', width: '100%' }}
          maxBounds={[[8, 21], [25, 40]]}
          maxBoundsViscosity={0.8}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {centers.map(center => {
            const coords = getCoords(center);
            if (!coords) return null;
            return (
              <Marker
                key={center.id}
                position={coords}
                icon={isAuthenticated && center.isVerified ? greenIcon : greyIcon}
              >
                <Popup minWidth={240} maxWidth={300}>
                  <div className="p-1">
                    <h3 className="font-semibold text-slate-900 text-base mb-1">{center.name}</h3>
                    {center.city && (
                      <p className="flex items-center gap-1 text-sm text-slate-500 mb-2">
                        <MapPin size={13} /> {center.city}
                      </p>
                    )}

                    {isAuthenticated ? (
                      <>
                        {center.phone && (
                          <p className="flex items-center gap-1 text-sm text-slate-700 mb-2">
                            <Phone size={13} className="text-blue-500 shrink-0" />
                            <a href={`tel:${center.phone}`} className="hover:text-blue-600">{center.phone}</a>
                          </p>
                        )}

                        {center.availableScans?.length > 0 && (
                          <div className="mb-2">
                            <p className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
                              <Scan size={12} /> Available Scans
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {center.availableScans.map(s => (
                                <span key={s} className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full">{s}</span>
                              ))}
                            </div>
                          </div>
                        )}

                        {center.openingHours && (
                          <div>
                            <p className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
                              <Clock size={12} /> Opening Hours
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
                      </>
                    ) : (
                      <div className="mt-2 p-2 bg-slate-50 rounded-lg text-center">
                        <p className="text-xs text-slate-500">
                          <button onClick={() => navigate('/login')} className="text-blue-600 hover:underline font-medium">Log in</button>
                          {' '}to see contact info, scan types &amp; hours
                        </p>
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      )}
    </div>
  );
};

export default CentersMapPage;
