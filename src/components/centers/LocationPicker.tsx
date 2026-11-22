import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleMap, Marker, useJsApiLoader } from '@react-google-maps/api';
import { Crosshair, Loader2, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { autocompleteAddress, getPlace, reverseGeocode } from '../../api/geo';
import type { PlaceSuggestion, ResolvedPlace } from '../../api/geo';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';
const SUDAN_CENTER = { lat: 15.5007, lng: 32.5599 };
const MAP_HEIGHT = { width: '100%', height: '280px' };

export interface LocationValue {
  address: string;
  latitude: number | null;
  longitude: number | null;
}

interface Props {
  value: LocationValue;
  /** Called with the new address/coordinates (and the city Google resolved, when known). */
  onChange: (next: LocationValue, resolved?: Pick<ResolvedPlace, 'city' | 'state'>) => void;
  inputClassName: string;
}

const newSession = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

/** Address box with Google suggestions, a "use my location" GPS button, and a
 *  draggable pin on a Google map. All Places calls go through our backend. */
const LocationPicker: React.FC<Props> = ({ value, onChange, inputClassName }) => {
  const { t, i18n } = useTranslation('settings');
  const lang = i18n.language?.startsWith('ar') ? 'ar' : 'en';
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: MAPS_API_KEY });
  const [query, setQuery] = useState(value.address);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = useRef(newSession());
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const skipNext = useRef(true);

  // Keep the box in sync when the parent loads or replaces the address.
  useEffect(() => {
    setQuery(value.address);
    skipNext.current = true;
  }, [value.address]);

  useEffect(() => {
    if (skipNext.current) { skipNext.current = false; return; }
    clearTimeout(debounce.current);
    if (query.trim().length < 3) { setSuggestions([]); return; }
    debounce.current = setTimeout(async () => {
      try {
        setSuggestions(await autocompleteAddress(query.trim(), session.current, lang));
      } catch {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(debounce.current);
  }, [query, lang]);

  const apply = useCallback((p: ResolvedPlace) => {
    skipNext.current = true;
    setQuery(p.address);
    setSuggestions([]);
    onChange({ address: p.address, latitude: p.latitude, longitude: p.longitude }, { city: p.city, state: p.state });
  }, [onChange]);

  const pick = async (s: PlaceSuggestion) => {
    setBusy(true); setError(null);
    try {
      apply(await getPlace(s.placeId, session.current, lang));
      session.current = newSession(); // a pick ends the billing session
    } catch { setError(t('location.lookupFailed')); }
    finally { setBusy(false); }
  };

  const resolveCoords = async (lat: number, lng: number) => {
    setBusy(true); setError(null);
    try {
      apply(await reverseGeocode(lat, lng, lang));
    } catch {
      // Keep the coordinates even if the address lookup fails.
      onChange({ address: value.address, latitude: lat, longitude: lng });
      setError(t('location.lookupFailed'));
    } finally { setBusy(false); }
  };

  const useGps = () => {
    if (!navigator.geolocation) { setError(t('location.gpsUnsupported')); return; }
    setBusy(true); setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => { void resolveCoords(pos.coords.latitude, pos.coords.longitude); },
      (err) => {
        setBusy(false);
        setError(err.code === err.PERMISSION_DENIED ? t('location.gpsDenied') : t('location.gpsFailed'));
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const hasPin = value.latitude != null && value.longitude != null;
  const pin = hasPin ? { lat: value.latitude as number, lng: value.longitude as number } : null;

  return (
    <div className="space-y-3 md:col-span-2">
      <div className="relative">
        <MapPin className="absolute start-3 top-1/2 -translate-y-1/2 text-secondary-400" size={16} />
        <input
          id="center-address"
          value={query}
          autoComplete="off"
          onChange={(e) => { setQuery(e.target.value); onChange({ ...value, address: e.target.value }); }}
          className={inputClassName}
          placeholder={t('general.addressPlaceholder')}
        />
        {suggestions.length > 0 && (
          <ul className="absolute z-20 mt-1 w-full bg-white border border-secondary-200 rounded-xl shadow-lg max-h-64 overflow-auto">
            {suggestions.map((s) => (
              <li key={s.placeId}>
                <button type="button" onClick={() => void pick(s)} className="w-full text-start px-4 py-2.5 hover:bg-secondary-50 text-sm">
                  <span className="font-medium text-secondary-900">{s.mainText}</span>
                  {s.secondaryText && <span className="text-secondary-500"> — {s.secondaryText}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button type="button" onClick={useGps} disabled={busy}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-secondary-200 text-sm hover:bg-secondary-50 disabled:opacity-50">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
          {t('location.useMyLocation')}
        </button>
        {pin && <span dir="ltr" className="text-xs font-mono text-secondary-500">{pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</span>}
      </div>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}

      {isLoaded && MAPS_API_KEY ? (
        <div className="rounded-xl overflow-hidden border border-secondary-200">
          <GoogleMap
            mapContainerStyle={MAP_HEIGHT}
            center={pin ?? SUDAN_CENTER}
            zoom={pin ? 16 : 6}
            options={{ streetViewControl: false, mapTypeControl: false, fullscreenControl: false }}
            onClick={(e) => { if (e.latLng) void resolveCoords(e.latLng.lat(), e.latLng.lng()); }}
          >
            {pin && (
              <Marker position={pin} draggable
                onDragEnd={(e) => { if (e.latLng) void resolveCoords(e.latLng.lat(), e.latLng.lng()); }} />
            )}
          </GoogleMap>
        </div>
      ) : null}
      <p className="text-xs text-secondary-500">{t('location.mapHint')}</p>
    </div>
  );
};

export default LocationPicker;
