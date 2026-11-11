import { FastifyInstance } from 'fastify';
import { shippingController } from '../controllers/shippingController.js';

export async function shippingRoutes(fastify: FastifyInstance) {
  fastify.post('/shipping/quote', shippingController.quote.bind(shippingController));
}
