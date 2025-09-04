/**
 * Manejadores del FSM conversacional para WhatsApp
 */

const { logger } = require('../utils/logger');
const { extractWhatsAppMessage, isValidDni, parseYesNoResponse } = require('../utils/validation');
const { 
  CONVERSATION_STATES, 
  BOT_MESSAGES, 
  createSession, 
  updateSessionActivity, 
  isTriggerMessage,
  isSessionExpired 
} = require('./state');
const sessionService = require('../services/session.service');
const whatsAppService = require('../services/wa.service');
const calendarAdapter = require('../services/calendar.adapter');

/**
 * Maneja la verificación del webhook de WhatsApp (GET)
 * @param {object} req - Request de Express
 * @param {object} res - Response de Express
 */
function handleWebhookVerification(req, res) {
  try {
    const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;

    logger.debug('Verificación de webhook recibida', { mode, token: token ? '***' : 'missing' });

    if (mode === 'subscribe' && token === process.env.VERIFY_TOKEN) {
      logger.info('Webhook verificado exitosamente');
      res.status(200).send(challenge);
    } else {
      logger.warn('Verificación de webhook fallida', { mode, tokenMatch: token === process.env.VERIFY_TOKEN });
      res.status(403).send('Forbidden');
    }
  } catch (error) {
    logger.error('Error en verificación de webhook', error);
    res.status(500).send('Internal Server Error');
  }
}

/**
 * Maneja eventos del webhook de WhatsApp (POST)
 * @param {object} req - Request de Express
 * @param {object} res - Response de Express
 */
async function handleWebhookEvent(req, res) {
  try {
    // ACK rápido a Meta
    res.status(200).send('OK');

    const messageData = extractWhatsAppMessage(req.body);
    
    if (!messageData) {
      logger.debug('Payload sin mensajes válidos, ignorando');
      return;
    }

    logger.info('Mensaje de WhatsApp recibido', {
      waId: messageData.waId,
      type: messageData.type
    });

    // Procesar mensaje en el FSM
    await processMessage(messageData);

  } catch (error) {
    logger.error('Error procesando evento de webhook', error);
  }
}

/**
 * Procesa un mensaje en el FSM conversacional
 * @param {object} messageData - Datos del mensaje extraídos
 */
async function processMessage(messageData) {
  try {
    const { waId, type, text, buttonId } = messageData;

    // Obtener o crear sesión
    let session = await sessionService.getSession(waId);
    
    // Si no hay sesión o está expirada, verificar si es mensaje de inicio
    if (!session || isSessionExpired(session)) {
      const userInput = text || buttonId || '';
      
      if (isTriggerMessage(userInput)) {
        session = createSession(waId);
        await sessionService.setSession(session);
        await whatsAppService.sendText(waId, BOT_MESSAGES.WELCOME);
        return;
      } else {
        // Mensaje fuera de contexto, ignorar
        logger.debug('Mensaje fuera de contexto ignorado', { waId });
        return;
      }
    }

    // Actualizar actividad de la sesión
    session = updateSessionActivity(session);

    // Procesar según el estado actual
    switch (session.state) {
      case CONVERSATION_STATES.ASK_DNI:
        await handleDniInput(session, text);
        break;
        
      case CONVERSATION_STATES.ASK_MINIMO:
        await handleBenefitTypeInput(session, text, buttonId);
        break;
        
      default:
        logger.warn('Estado de sesión desconocido', { waId, state: session.state });
        // Reiniciar sesión
        await sessionService.clearSession(waId);
        break;
    }

  } catch (error) {
    logger.error('Error procesando mensaje', error, { waId: messageData.waId });
  }
}

/**
 * Maneja la entrada de DNI
 * @param {object} session - Sesión actual
 * @param {string} text - Texto ingresado por el usuario
 */
async function handleDniInput(session, text) {
  try {
    if (!text || !isValidDni(text)) {
      await whatsAppService.sendText(session.waId, BOT_MESSAGES.INVALID_DNI);
      return;
    }

    // Guardar DNI y avanzar al siguiente estado
    session.dni = text;
    session.state = CONVERSATION_STATES.ASK_MINIMO;
    
    await sessionService.setSession(session);
    await whatsAppService.sendYesNo(session.waId, BOT_MESSAGES.ASK_BENEFIT_TYPE);

    logger.info('DNI válido recibido, avanzando a pregunta de beneficio', { 
      waId: session.waId,
      dni: text.slice(-3) // Solo últimos 3 dígitos
    });

  } catch (error) {
    logger.error('Error manejando entrada de DNI', error, { waId: session.waId });
    await whatsAppService.sendText(session.waId, BOT_MESSAGES.API_ERROR);
  }
}

/**
 * Maneja la entrada del tipo de beneficio (supera mínimo o no)
 * @param {object} session - Sesión actual
 * @param {string} text - Texto ingresado
 * @param {string} buttonId - ID del botón presionado
 */
async function handleBenefitTypeInput(session, text, buttonId) {
  try {
    const userInput = buttonId || text || '';
    const superaMinimo = parseYesNoResponse(userInput);

    if (superaMinimo === null) {
      await whatsAppService.sendText(session.waId, BOT_MESSAGES.INVALID_YES_NO);
      return;
    }

    // Guardar respuesta y consultar calendario
    session.superaMinimo = superaMinimo;
    session.state = CONVERSATION_STATES.ANSWER;
    
    await sessionService.setSession(session);

    logger.info('Tipo de beneficio recibido, consultando calendario', {
      waId: session.waId,
      superaMinimo
    });

    // Consultar fecha de pago
    const { date, monthLabel } = await calendarAdapter.getPayDateFromApi(session.dni, superaMinimo);

    if (date) {
      const finalMessage = `Según ANSES para ${monthLabel}, tu fecha es ${date}. ${BOT_MESSAGES.RESTART_MESSAGE}`;
      await whatsAppService.sendText(session.waId, finalMessage);
    } else {
      await whatsAppService.sendText(session.waId, BOT_MESSAGES.NO_DATE_FOUND);
    }

    // Limpiar sesión al finalizar
    await sessionService.clearSession(session.waId);

    logger.info('Conversación completada', { waId: session.waId, hasDate: !!date });

  } catch (error) {
    logger.error('Error manejando tipo de beneficio', error, { waId: session.waId });
    await whatsAppService.sendText(session.waId, BOT_MESSAGES.API_ERROR);
    await sessionService.clearSession(session.waId);
  }
}

module.exports = {
  handleWebhookVerification,
  handleWebhookEvent,
  processMessage
};
