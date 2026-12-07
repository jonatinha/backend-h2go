import type { Address } from '../types/index.js';
import { settingsRepository } from '../repositories/settingsRepository.js';
import {
  estimateRouteDistanceKm,
  parseShippingZones,
  shippingQuoteForDistanceKm,
  type ShippingQuote,
} from '../utils/shippingZones.js';

export type ShippingConfig = {
  mode: 'fixed' | 'distance';
  fixedFee: number;
  zones: ReturnType<typeof parseShippingZones>;
  maxKm: number;
  origin: { lat: number; lng: number };
};

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export class ShippingService {
  async getConfig(): Promise<ShippingConfig> {
    const modeRaw = (await settingsRepository.getByKey('SHIPPING_MODE')) || 'distance';
    const zones = parseShippingZones(await settingsRepository.getByKey('SHIPPING_ZONES'));
    const maxKm = await settingsRepository.getNumber('SHIPPING_MAX_KM', zones[zones.length - 1]?.maxKm ?? 30);
    const fixedFee = roundMoney(Math.max(0, await settingsRepository.getNumber('SHIPPING_FEE', zones[0]?.fee ?? 0)));
    const origin = await this.getOriginCoordinates();
    return {
      mode: modeRaw === 'fixed' ? 'fixed' : 'distance',
      fixedFee,
      zones,
      maxKm: maxKm > 0 ? maxKm : zones[zones.length - 1]?.maxKm ?? 30,
      origin,
    };
  }

  /** Valor só para carrinho ainda sem lugar escolhido. O frete real sai na cotação. */
  async getShippingFee(): Promise<number> {
    return 0;
  }

  async getMinShippingFee(): Promise<number> {
    const config = await this.getConfig();
    if (config.mode === 'fixed') return config.fixedFee;
    return config.zones[0]?.fee ?? 0;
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
    const config = await this.getConfig();
    const hasPoint =
      latitude != null &&
      longitude != null &&
      !Number.isNaN(latitude) &&
      !Number.isNaN(longitude);

    if (config.mode === 'fixed') {
      let distance_km: number | null = null;
      if (hasPoint) {
        distance_km = estimateRouteDistanceKm(config.origin, { lat: latitude, lng: longitude });
      }
      return {
        distance_km,
        zone: 0,
        shipping_fee: config.fixedFee,
        requires_quote: false,
        mode: 'fixed',
        rule_label: config.fixedFee <= 0 ? 'Frete grátis' : 'Frete fixo',
      };
    }

    if (!hasPoint) {
      throw new Error(
        'SHIPPING_ADDRESS_REQUIRED: Escolha o endereço e marque o local no mapa para calcular o frete.',
      );
    }

    const distance_km = estimateRouteDistanceKm(config.origin, { lat: latitude, lng: longitude });
    return shippingQuoteForDistanceKm(distance_km, config.zones, config.maxKm);
  }

  async resolveShippingFeeForAddress(address: Pick<Address, 'latitude' | 'longitude'>): Promise<number> {
    const quote = await this.quoteForCoordinates(address.latitude, address.longitude);
    if (quote.requires_quote) {
      throw new Error(
        'SHIPPING_QUOTE_REQUIRED: Distância acima da área configurada. Entre em contato para orçamento de frete.',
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
