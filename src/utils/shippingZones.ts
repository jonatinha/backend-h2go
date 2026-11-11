/** Tabela H2Go Smart — distância da rota (sede CEP 18430-049) × faixa de frete. */
export const SHIPPING_ZONES = [
  { zone: 1, maxKm: 5, fee: 4.99 },
  { zone: 2, maxKm: 8, fee: 6.99 },
  { zone: 3, maxKm: 12, fee: 9.99 },
  { zone: 4, maxKm: 15, fee: 12.99 },
  { zone: 5, maxKm: 20, fee: 16.99 },
  { zone: 6, maxKm: 25, fee: 21.99 },
  { zone: 7, maxKm: 30, fee: 26.99 },
] as const;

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
  distance_km: number;
  zone: number;
  shipping_fee: number;
  requires_quote: boolean;
};

export function shippingQuoteForDistanceKm(distanceKm: number): ShippingQuote {
  if (distanceKm > 30) {
    return {
      distance_km: distanceKm,
      zone: 8,
      shipping_fee: 0,
      requires_quote: true,
    };
  }
  for (const band of SHIPPING_ZONES) {
    if (distanceKm <= band.maxKm) {
      return {
        distance_km: distanceKm,
        zone: band.zone,
        shipping_fee: band.fee,
        requires_quote: false,
      };
    }
  }
  const last = SHIPPING_ZONES[SHIPPING_ZONES.length - 1];
  return {
    distance_km: distanceKm,
    zone: last.zone,
    shipping_fee: last.fee,
    requires_quote: false,
  };
}
