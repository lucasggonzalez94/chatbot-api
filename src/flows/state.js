/**
 * Estados y tipos para el FSM conversacional del bot de WhatsApp
 */

/**
 * Estados posibles de la conversación
 */
const CONVERSATION_STATES = {
  ASK_DNI: 'ASK_DNI',
  ASK_MINIMO: 'ASK_MINIMO', 
  ANSWER: 'ANSWER'
};

/**
 * Mensajes del bot para cada estado
 */
const BOT_MESSAGES = {
  WELCOME: '¡Hola! Te ayudo a consultar cuándo cobrás tu jubilación de ANSES. Por favor, enviame tu DNI (solo números):',
  
  INVALID_DNI: 'El DNI debe tener entre 7 y 9 dígitos numéricos. Por favor, envialo nuevamente:',
  
  ASK_BENEFIT_TYPE: '¿Tu jubilación supera el haber mínimo?',
  
  INVALID_YES_NO: 'Por favor, respondé "Sí" o "No" usando los botones o escribiendo tu respuesta:',
  
  API_ERROR: 'No pude obtener el calendario de ANSES ahora. Probá en unos minutos.',
  
  NO_DATE_FOUND: 'No encontré información de fechas de pago para tu DNI en el calendario actual.',
  
  RESTART_MESSAGE: 'Para empezar de nuevo, escribí: ¿Cuándo cobro?'
};

/**
 * Palabras clave que inician la conversación
 */
const TRIGGER_PHRASES = [
  'cuando cobro',
  'cuándo cobro',
  'cuando pago',
  'cuándo pago',
  'fecha de cobro',
  'fecha de pago',
  'cobro',
  'pago',
  'jubilacion',
  'jubilación',
  'anses'
];

/**
 * Estructura de una sesión de conversación
 * @typedef {Object} Session
 * @property {string} waId - ID de WhatsApp del usuario
 * @property {string} state - Estado actual de la conversación
 * @property {string|null} dni - DNI del usuario (si ya lo proporcionó)
 * @property {boolean|null} superaMinimo - Si supera el haber mínimo (si ya respondió)
 * @property {number} lastActivity - Timestamp de última actividad
 */

/**
 * Crea una nueva sesión
 * @param {string} waId - ID de WhatsApp del usuario
 * @returns {Session} Nueva sesión
 */
function createSession(waId) {
  return {
    waId,
    state: CONVERSATION_STATES.ASK_DNI,
    dni: null,
    superaMinimo: null,
    lastActivity: Date.now()
  };
}

/**
 * Actualiza el timestamp de última actividad de una sesión
 * @param {Session} session - Sesión a actualizar
 * @returns {Session} Sesión actualizada
 */
function updateSessionActivity(session) {
  return {
    ...session,
    lastActivity: Date.now()
  };
}

/**
 * Verifica si un mensaje contiene una frase que inicia la conversación
 * @param {string} message - Mensaje del usuario
 * @returns {boolean} True si contiene una frase de inicio
 */
function isTriggerMessage(message) {
  if (!message || typeof message !== 'string') {
    return false;
  }
  
  const normalizedMessage = message.toLowerCase().trim();
  
  return TRIGGER_PHRASES.some(phrase => 
    normalizedMessage.includes(phrase)
  );
}

/**
 * Verifica si una sesión ha expirado (más de 24 horas de inactividad)
 * @param {Session} session - Sesión a verificar
 * @returns {boolean} True si ha expirado
 */
function isSessionExpired(session) {
  if (!session || !session.lastActivity) {
    return true;
  }
  
  const TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
  return (Date.now() - session.lastActivity) > TTL_MS;
}

module.exports = {
  CONVERSATION_STATES,
  BOT_MESSAGES,
  TRIGGER_PHRASES,
  createSession,
  updateSessionActivity,
  isTriggerMessage,
  isSessionExpired
};
