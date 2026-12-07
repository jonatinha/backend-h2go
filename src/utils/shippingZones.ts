/** Tabela padrão H2Go — usada quando o OPS ainda não salvou faixas próprias. */
export const SHIPPING_ZONES = [
  { maxKm: 5, fee: 4.99 },
  { maxKm: 8, fee: 6.99 },
  { maxKm: 12, fee: 9.99 },
  { maxKm: 15, fee: 12.99 },
  { maxKm: 20, fee: 16.99 },
  { maxKm: 25, fee: 21.99 },
  { maxKm: 30, fee: 26.99 },
] as const;

export type ShippingBand = { maxKm: number; fee: number };

/** Aproxima distância de rota a partir de linha reta (fator rodoviário). */
const ROAD_FACTOR = 1.28;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function estimateRouteDistanceKm(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
): number {
  return Math.round(haversineKm(origin, destination) * ROAD_FACTOR * 10) / 10;
}

export type ShippingQuote = {
  distance_km: number | null;
  zone: number;
  shipping_fee: number;
  requires_quote: boolean;
  mode: 'fixed' | 'distance' | 'pickup';
  rule_label: string;
};

export function parseShippingZones(raw: string | null | undefined): ShippingBand[] {
  if (!raw?.trim()) return SHIPPING_ZONES.map((zone) => ({ ...zone }));
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return SHIPPING_ZONES.map((zone) => ({ ...zone }));
    const zones = parsed
      .map((row) => {
        const item = row as { maxKm?: unknown; max_km?: unknown; fee?: unknown };
        return {
          maxKm: Number(item.maxKm ?? item.max_km),
          fee: Number(item.fee),
        };
      })
      .filter((row) => Number.isFinite(row.maxKm) && row.maxKm > 0 && Number.isFinite(row.fee) && row.fee >= 0)
      .sort((a, b) => a.maxKm - b.maxKm);
    return zones.length ? zones : SHIPPING_ZONES.map((zone) => ({ ...zone }));
  } catch {
    return SHIPPING_ZONES.map((zone) => ({ ...zone }));
  }
}

export function shippingQuoteForDistanceKm(
  distanceKm: number,
  zones: readonly ShippingBand[] = SHIPPING_ZONES,
  maxKm = 30,
): ShippingQuote {
  const bands = zones.length ? zones : SHIPPING_ZONES;
  const limit = maxKm > 0 ? maxKm : bands[bands.length - 1].maxKm;
  if (distanceKm > limit) {
    return {
      distance_km: distanceKm,
      zone: bands.length + 1,
      shipping_fee: 0,
      requires_quote: true,
      mode: 'distance',
      rule_label: `Acima de ${limit} km`,
    };
  }
  for (let index = 0; index < bands.length; index += 1) {
    const band = bands[index];
    if (distanceKm <= band.maxKm) {
      return {
        distance_km: distanceKm,
        zone: index + 1,
        shipping_fee: band.fee,
        requires_quote: false,
        mode: 'distance',
        rule_label: `Até ${band.maxKm} km`,
      };
    }
  }
  const last = bands[bands.length - 1];
  return {
    distance_km: distanceKm,
    zone: bands.length,
    shipping_fee: last.fee,
    requires_quote: false,
    mode: 'distance',
    rule_label: `Até ${last.maxKm} km`,
  };
}
