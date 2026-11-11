import type { Address } from '../types/index.js';
import { settingsRepository } from '../repositories/settingsRepository.js';
import {
  estimateRouteDistanceKm,
  shippingQuoteForDistanceKm,
  SHIPPING_ZONES,
  type ShippingQuote,
} from '../utils/shippingZones.js';

export class ShippingService {
  async getMinShippingFee(): Promise<number> {
    return SHIPPING_ZONES[0].fee;
  }

  /** Mantido para compatibilidade: taxa mínima da zona 1 (sem coordenadas). */
  async getShippingFee(_city?: string): Promise<number> {
    const legacy = await settingsRepository.getNumber('SHIPPING_FEE', SHIPPING_ZONES[0].fee);
    return legacy > 0 ? legacy : SHIPPING_ZONES[0].fee;
  }

  async getOriginCoordinates(): Promise<{ lat: number; lng: number }> {
    const lat = await settingsRepository.getNumber('SHIPPING_ORIGIN_LAT', -24.2209);
    const lng = await settingsRepository.getNumber('SHIPPING_ORIGIN_LNG', -48.7656);
    return { lat, lng };
  }

  async quoteForCoordinates(
    latitude?: number | null,
    longitude?: number | null,
  ): Promise<ShippingQuote> {
    if (latitude == null || longitude == null || Number.isNaN(latitude) || Number.isNaN(longitude)) {
      const fee = await this.getShippingFee();
      return {
        distance_km: 0,
        zone: 1,
        shipping_fee: fee,
        requires_quote: false,
      };
    }

    const origin = await this.getOriginCoordinates();
    const distance_km = estimateRouteDistanceKm(origin, { lat: latitude, lng: longitude });
    return shippingQuoteForDistanceKm(distance_km);
  }

  async resolveShippingFeeForAddress(address: Pick<Address, 'latitude' | 'longitude'>): Promise<number> {
    const quote = await this.quoteForCoordinates(address.latitude, address.longitude);
    if (quote.requires_quote) {
      throw new Error(
        'SHIPPING_QUOTE_REQUIRED: Distância acima de 30 km. Entre em contato para orçamento de frete.',
      );
    }
    return quote.shipping_fee;
  }

  async isCityCovered(city: string, state: string): Promise<boolean> {
    const allowedCity = (await settingsRepository.getByKey('STORE_CITY')) || 'Ribeirão Branco';
    const allowedState = (await settingsRepository.getByKey('STORE_STATE')) || 'SP';

    const normalize = (str: string) =>
      str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();

    const normalizedCity = normalize(city);
    const normalizedAllowed = normalize(allowedCity);

    const normalizedState = state.trim().toUpperCase();
    const normalizedAllowedState = allowedState.trim().toUpperCase();

    return normalizedCity === normalizedAllowed && normalizedState === normalizedAllowedState;
  }
}

export const shippingService = new ShippingService();
