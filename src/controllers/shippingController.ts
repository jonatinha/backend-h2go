import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { formatError, formatSuccess } from '../utils/response.js';
import { shippingService } from '../services/shippingService.js';
import { pickupService } from '../services/pickupService.js';

const quoteSchema = z.object({
  fulfillment_type: z.enum(['delivery', 'pickup']).default('delivery'),
  latitude: z.coerce.number().nullable().optional(),
  longitude: z.coerce.number().nullable().optional(),
  street: z.string().max(255).optional(),
  number: z.string().max(40).optional(),
  neighborhood: z.string().max(120).optional(),
  city: z.string().max(120).optional(),
  state: z.string().max(8).optional(),
});

export class ShippingController {
  async quote(request: FastifyRequest, reply: FastifyReply) {
    const body = quoteSchema.parse(request.body ?? {});
    if (body.fulfillment_type === 'pickup') {
      const fee = await pickupService.getPickupShippingFee();
      return reply.send(
        formatSuccess({
          shipping_fee: fee,
          distance_km: null,
          zone: 0,
          requires_quote: false,
          mode: 'pickup',
          rule_label: fee <= 0 ? 'Retirada grátis' : 'Taxa de retirada',
        }),
      );
    }

    try {
      const quote = await shippingService.quoteForCoordinates(body.latitude, body.longitude, {
        street: body.street || '',
        number: body.number || '',
        neighborhood: body.neighborhood || '',
        city: body.city || '',
        state: body.state || '',
      });
      if (quote.requires_quote) {
        return reply.status(400).send(
          formatError(
            'SHIPPING_QUOTE_REQUIRED',
            'Distância acima da área configurada. Fale conosco para orçamento de frete.',
            request.requestId,
          ),
        );
      }
      return reply.send(formatSuccess(quote));
    } catch (e) {
      const raw = e instanceof Error ? e.message : 'Não foi possível calcular o frete.';
      const code = raw.includes(':') ? raw.split(':')[0] : 'SHIPPING_FAILED';
      const message = raw.replace(/^[^:]+:\s*/, '');
      return reply.status(400).send(formatError(code || 'SHIPPING_FAILED', message, request.requestId));
    }
  }
}

export const shippingController = new ShippingController();
