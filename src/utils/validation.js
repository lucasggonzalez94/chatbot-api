const { z } = require('zod');

/**
 * Esquemas de validación para payloads de WhatsApp usando Zod
 */

// Schema para validar mensajes de texto de WhatsApp
const whatsappTextMessageSchema = z.object({
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          value: z.object({
            messages: z.array(
              z.object({
                from: z.string(),
                id: z.string(),
                timestamp: z.string(),
                type: z.literal('text'),
                text: z.object({
                  body: z.string()
                })
              })
            ).optional()
          })
        })
      )
    })
  )
});

// Schema para validar mensajes interactivos (botones) de WhatsApp
const whatsappInteractiveMessageSchema = z.object({
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          value: z.object({
            messages: z.array(
              z.object({
                from: z.string(),
                id: z.string().optional(),
                timestamp: z.string().optional(),
                type: z.literal('interactive'),
                interactive: z.object({
                  type: z.literal('button_reply'),
                  button_reply: z.object({
                    id: z.string(),
                    title: z.string()
                  })
                })
              })
            ).optional()
          })
        })
      )
    })
  )
});

// Schema unificado para cualquier mensaje de WhatsApp
const whatsappWebhookSchema = z.object({
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          value: z.object({
            messages: z.array(
              z.union([
                z.object({
                  from: z.string(),
                  id: z.string().optional(),
                  timestamp: z.string().optional(),
                  type: z.literal('text'),
                  text: z.object({
                    body: z.string()
                  })
                }),
                z.object({
                  from: z.string(),
                  id: z.string().optional(),
                  timestamp: z.string().optional(),
                  type: z.literal('interactive'),
                  interactive: z.object({
                    type: z.literal('button_reply'),
                    button_reply: z.object({
                      id: z.string(),
                      title: z.string()
                    })
                  })
                })
              ])
            ).optional()
          })
        })
      )
    })
  )
});

/**
 * Extrae información del mensaje de WhatsApp de forma segura
 * @param {object} payload - Payload del webhook de WhatsApp
 * @returns {object|null} Información extraída o null si no es válida
 */
function extractWhatsAppMessage(payload) {
  try {
    const result = whatsappWebhookSchema.safeParse(payload);
    
    if (!result.success) {
      return null;
    }
    
    const data = result.data;
    const messages = data.entry?.[0]?.changes?.[0]?.value?.messages;
    
    if (!messages || messages.length === 0) {
      return null;
    }
    
    const message = messages[0];
    
    const extracted = {
      waId: message.from,
      messageId: message.id || null,
      timestamp: message.timestamp || null,
      type: message.type
    };
    
    if (message.type === 'text') {
      extracted.text = message.text.body;
    } else if (message.type === 'interactive') {
      extracted.buttonId = message.interactive.button_reply.id;
      extracted.buttonTitle = message.interactive.button_reply.title;
    }
    
    return extracted;
    
  } catch (error) {
    return null;
  }
}

/**
 * Valida formato de DNI argentino
 * @param {string} dni - DNI a validar
 * @returns {boolean} True si es válido
 */
function isValidDni(dni) {
  if (!dni || typeof dni !== 'string') {
    return false;
  }
  
  return /^\d{7,9}$/.test(dni);
}

/**
 * Normaliza respuesta de botón o texto para "sí/no"
 * @param {string} input - Input del usuario (texto o ID de botón)
 * @returns {boolean|null} True para "sí", false para "no", null si no reconoce
 */
function parseYesNoResponse(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }
  
  const normalized = input.toLowerCase().trim();
  
  // IDs de botones
  if (normalized === 'yes' || normalized === 'si') {
    return true;
  }
  
  if (normalized === 'no') {
    return false;
  }
  
  // Texto libre
  if (['sí', 's', 'si', 'yes', 'y'].includes(normalized)) {
    return true;
  }
  
  if (['no', 'n'].includes(normalized)) {
    return false;
  }
  
  return null;
}

module.exports = {
  whatsappWebhookSchema,
  whatsappTextMessageSchema,
  whatsappInteractiveMessageSchema,
  extractWhatsAppMessage,
  isValidDni,
  parseYesNoResponse
};
