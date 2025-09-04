/**
 * Servicio para enviar mensajes a WhatsApp Cloud API
 */

const { request } = require('undici');
const { logger } = require('../utils/logger');

/**
 * Servicio de WhatsApp Cloud API
 */
class WhatsAppService {
  constructor() {
    this.token = process.env.META_WA_TOKEN;
    this.phoneId = process.env.META_WA_PHONE_ID;
    this.baseUrl = 'https://graph.facebook.com/v18.0';
  }

  /**
   * Envía un mensaje de texto simple
   * @param {string} to - Número de WhatsApp del destinatario
   * @param {string} body - Texto del mensaje
   * @returns {Promise<object>} Respuesta de la API
   */
  async sendText(to, body) {
    const payload = {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: {
        body
      }
    };

    return await this.sendMessage(payload);
  }

  /**
   * Envía un mensaje interactivo con botones Sí/No
   * @param {string} to - Número de WhatsApp del destinatario
   * @param {string} body - Texto del mensaje
   * @returns {Promise<object>} Respuesta de la API
   */
  async sendYesNo(to, body) {
    const payload = {
      messaging_product: 'whatsapp',
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text: body
        },
        action: {
          buttons: [
            {
              type: 'reply',
              reply: {
                id: 'YES',
                title: 'Sí'
              }
            },
            {
              type: 'reply',
              reply: {
                id: 'NO',
                title: 'No'
              }
            }
          ]
        }
      }
    };

    return await this.sendMessage(payload);
  }

  /**
   * Envía un mensaje a través de la API de WhatsApp
   * @param {object} payload - Payload del mensaje
   * @returns {Promise<object>} Respuesta de la API
   */
  async sendMessage(payload) {
    if (!this.token || !this.phoneId) {
      throw new Error('META_WA_TOKEN y META_WA_PHONE_ID son requeridos');
    }

    const url = `${this.baseUrl}/${this.phoneId}/messages`;

    try {
      logger.debug('Enviando mensaje a WhatsApp', { 
        to: payload.to,
        type: payload.type 
      });

      const { statusCode, body } = await request(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const responseData = await body.json();

      if (statusCode !== 200) {
        logger.error('Error en API de WhatsApp', null, {
          statusCode,
          error: responseData
        });
        throw new Error(`WhatsApp API error: ${statusCode} - ${responseData.error?.message || 'Unknown error'}`);
      }

      logger.info('Mensaje enviado exitosamente', {
        messageId: responseData.messages?.[0]?.id,
        to: payload.to
      });

      return responseData;

    } catch (error) {
      logger.error('Error enviando mensaje a WhatsApp', error, {
        to: payload.to,
        type: payload.type
      });
      throw error;
    }
  }

  /**
   * Verifica que el servicio esté configurado correctamente
   * @returns {boolean} True si está configurado
   */
  isConfigured() {
    return !!(this.token && this.phoneId);
  }

  /**
   * Obtiene información de configuración (sin datos sensibles)
   * @returns {object} Estado de configuración
   */
  getConfigStatus() {
    return {
      hasToken: !!this.token,
      hasPhoneId: !!this.phoneId,
      isConfigured: this.isConfigured()
    };
  }
}

// Instancia singleton
const whatsAppService = new WhatsAppService();

module.exports = whatsAppService;
