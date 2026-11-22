// src/api/geo.ts
import api from './axios';

export interface PlaceSuggestion {
  placeId: string;
  text: string;
  mainText: string;
  secondaryText: string;
}

export interface ResolvedPlace {
  address: string;
  latitude: number;
  longitude: number;
  city?: string;
  state?: string;
}

const unwrap = <T,>(response: { data: { data?: T } | T }): T => {
  const p = response.data as { data?: T } | T;
  return (p && typeof p === 'object' && 'data' in p ? (p as { data?: T }).data : p) as T;
};

/** Address suggestions for a partial query, biased toward Sudan (server proxies Google Places). */
export const autocompleteAddress = async (q: string, sessionToken: string, language: string): Promise<PlaceSuggestion[]> =>
  unwrap<PlaceSuggestion[]>(await api.get('/geo/autocomplete', { params: { q, sessionToken, language } }));

/** Coordinates and formatted address of a chosen suggestion. */
export const getPlace = async (placeId: string, sessionToken: string, language: string): Promise<ResolvedPlace> =>
  unwrap<ResolvedPlace>(await api.get(`/geo/place/${encodeURIComponent(placeId)}`, { params: { sessionToken, language } }));

/** Address of a coordinate (GPS / dragged pin). */
export const reverseGeocode = async (lat: number, lng: number, language: string): Promise<ResolvedPlace> =>
  unwrap<ResolvedPlace>(await api.get('/geo/reverse', { params: { lat, lng, language } }));
