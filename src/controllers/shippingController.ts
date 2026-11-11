import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { formatError, formatSuccess } from '../utils/response.js';
import { shippingService } from '../services/shippingService.js';
import { pickupService } from '../services/pickupService.js';

const quoteSchema = z.object({
  fulfillment_type: z.enum(['delivery', 'pickup']).default('delivery'),
  latitude: z.coerce.number().nullable().optional(),
  longitude: z.coerce.number().nullable().optional(),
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
        }),
      );
    }

    try {
      const quote = await shippingService.quoteForCoordinates(body.latitude, body.longitude);
      if (quote.requires_quote) {
        return reply.status(400).send(
          formatError(
            'SHIPPING_QUOTE_REQUIRED',
            'Distância acima de 30 km. Fale conosco para orçamento de frete.',
            request.requestId,
          ),
        );
      }
      return reply.send(formatSuccess(quote));
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Não foi possível calcular o frete.';
      return reply.status(400).send(formatError('SHIPPING_FAILED', message, request.requestId));
    }
  }
}

export const shippingController = new ShippingController();
