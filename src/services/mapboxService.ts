import { env } from '../config/env.js';
import { assertReverseGeocodeAllowed, recordReverseGeocodeUsage } from './mapboxUsageGuard.js';

const GEOCODE_BASE = 'https://api.mapbox.com/geocoding/v5/mapbox.places';

export function isMapboxServerConfigured(): boolean {
  return Boolean(env.MAPBOX_ACCESS_TOKEN?.trim());
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  clientIp: string
): Promise<{ place_name: string; center: [number, number] }> {
  const token = env.MAPBOX_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error('Mapbox não configurado no servidor (MAPBOX_ACCESS_TOKEN).');
  }

  assertReverseGeocodeAllowed(clientIp);

  const url = `${GEOCODE_BASE}/${lng},${lat}.json?limit=1&language=pt&access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Mapbox geocoding falhou (${res.status}): ${text.slice(0, 200)}`);
  }

  const body = (await res.json()) as {
    features?: Array<{ place_name?: string; center?: [number, number] }>;
  };

  const feature = body.features?.[0];
  if (!feature?.place_name || !feature.center) {
    throw new Error('Nenhum endereço encontrado para estas coordenadas.');
  }

  recordReverseGeocodeUsage(clientIp);
  return { place_name: feature.place_name, center: feature.center };
}

/** Busca um ponto a partir do endereço escrito. Retorna null se o mapa não estiver disponível. */
export async function forwardGeocode(
  query: string,
  proximity?: { lat: number; lng: number },
): Promise<{ lat: number; lng: number } | null> {
  const token = env.MAPBOX_ACCESS_TOKEN?.trim();
  const text = query.trim();
  if (!token || text.length < 3) return null;

  const bias = proximity ? `&proximity=${proximity.lng},${proximity.lat}` : '';
  const url = `${GEOCODE_BASE}/${encodeURIComponent(text)}.json?country=br&language=pt&limit=1&types=address,neighborhood,locality,place${bias}&access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url);
  if (!res.ok) return null;

  const body = (await res.json()) as {
    features?: Array<{ center?: [number, number] }>;
  };
  const center = body.features?.[0]?.center;
  if (!center || center.length < 2) return null;
  const [lng, lat] = center;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

const DIRECTIONS_BASE = 'https://api.mapbox.com/directions/v5/mapbox/driving';

/** Distância de rota em km; retorna null se Mapbox indisponível ou rota não encontrada. */
export async function getDrivingDistanceKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<number | null> {
  const token = env.MAPBOX_ACCESS_TOKEN?.trim();
  if (!token) return null;

  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `${DIRECTIONS_BASE}/${coords}?overview=false&access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url);
  if (!res.ok) return null;

  const body = (await res.json()) as { routes?: Array<{ distance?: number }> };
  const meters = body.routes?.[0]?.distance;
  if (meters == null) return null;
  return meters / 1000;
}
