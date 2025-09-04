/**
 * Utilidades de logging con enmascaramiento de datos sensibles
 */

/**
 * Enmascara un DNI para logging seguro
 * @param {string} dni - DNI a enmascarar
 * @returns {string} DNI enmascarado (ej: "******123")
 */
function maskDni(dni) {
  if (!dni || typeof dni !== 'string') {
    return 'N/A';
  }
  
  if (dni.length < 3) {
    return '***';
  }
  
  const lastThree = dni.slice(-3);
  const maskedPart = '*'.repeat(Math.max(0, dni.length - 3));
  return maskedPart + lastThree;
}

/**
 * Logger con enmascaramiento automático de datos sensibles
 */
const logger = {
  info: (message, data = {}) => {
    const sanitizedData = sanitizeLogData(data);
    console.log(`[INFO] ${message}`, sanitizedData);
  },
  
  error: (message, error = null, data = {}) => {
    const sanitizedData = sanitizeLogData(data);
    console.error(`[ERROR] ${message}`, error?.message || error, sanitizedData);
  },
  
  warn: (message, data = {}) => {
    const sanitizedData = sanitizeLogData(data);
    console.warn(`[WARN] ${message}`, sanitizedData);
  },
  
  debug: (message, data = {}) => {
    if (process.env.NODE_ENV === 'development') {
      const sanitizedData = sanitizeLogData(data);
      console.debug(`[DEBUG] ${message}`, sanitizedData);
    }
  }
};

/**
 * Sanitiza datos para logging seguro
 * @param {object} data - Datos a sanitizar
 * @returns {object} Datos sanitizados
 */
function sanitizeLogData(data) {
  if (!data || typeof data !== 'object') {
    return data;
  }
  
  const sanitized = { ...data };
  
  // Enmascarar campos sensibles
  if (sanitized.dni) {
    sanitized.dni = maskDni(sanitized.dni);
  }
  
  if (sanitized.phone) {
    sanitized.phone = maskPhone(sanitized.phone);
  }
  
  return sanitized;
}

/**
 * Enmascara un número de teléfono para logging
 * @param {string} phone - Teléfono a enmascarar
 * @returns {string} Teléfono enmascarado
 */
function maskPhone(phone) {
  if (!phone || typeof phone !== 'string') {
    return 'N/A';
  }
  
  if (phone.length < 4) {
    return '***';
  }
  
  const lastFour = phone.slice(-4);
  const maskedPart = '*'.repeat(Math.max(0, phone.length - 4));
  return maskedPart + lastFour;
}

module.exports = {
  maskDni,
  maskPhone,
  logger,
  sanitizeLogData
};
