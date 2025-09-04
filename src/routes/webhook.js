/**
 * Rutas del webhook de WhatsApp Cloud API
 */

const express = require('express');
const { handleWebhookVerification, handleWebhookEvent } = require('../flows/handlers');
const { logger } = require('../utils/logger');

const router = express.Router();

/**
 * GET /webhook - Verificación del webhook de Meta
 * Usado por Meta para verificar que el endpoint es válido
 */
router.get('/', handleWebhookVerification);

/**
 * POST /webhook - Recepción de eventos de WhatsApp
 * Recibe mensajes y eventos de WhatsApp Cloud API
 */
router.post('/', handleWebhookEvent);

/**
 * GET /webhook/health - Health check específico del webhook
 */
router.get('/health', (req, res) => {
  try {
    const whatsAppService = require('../services/wa.service');
    const calendarAdapter = require('../services/calendar.adapter');
    
    const status = {
      status: 'OK',
      module: 'webhook',
      timestamp: new Date().toISOString(),
      services: {
        whatsapp: whatsAppService.getConfigStatus(),
        calendar: calendarAdapter.getConfigStatus(),
        redis: {
          configured: !!(process.env.REDIS_URL && process.env.REDIS_TOKEN)
        }
      },
      environment: {
        hasVerifyToken: !!process.env.VERIFY_TOKEN,
        hasMetaToken: !!process.env.META_WA_TOKEN,
        hasPhoneId: !!process.env.META_WA_PHONE_ID,
        hasCalendarUrl: !!process.env.CALENDAR_API_URL
      }
    };

    res.json(status);
  } catch (error) {
    logger.error('Error en health check del webhook', error);
    res.status(500).json({
      error: true,
      code: 'WEBHOOK_HEALTH_CHECK_FAILED',
      message: 'Error en el health check del webhook'
    });
  }
});

module.exports = router;
