/**
 * Clase base abstracta para todos los handlers de scraping
 * Define la interfaz común que deben implementar todos los handlers
 */

class BaseHandler {
  constructor(name) {
    this.name = name;
    this.timeout = 30000; // 30 segundos por defecto
  }

  /**
   * Método abstracto que debe ser implementado por cada handler específico
   * @param {Object} params - Parámetros necesarios para el scraping
   * @returns {Promise<Object>} Resultado del scraping
   */
  async execute(params) {
    throw new Error(`El método execute() debe ser implementado por ${this.constructor.name}`);
  }

  /**
   * Valida los parámetros comunes requeridos
   * @param {Object} params - Parámetros a validar
   * @param {Array<string>} requiredFields - Campos requeridos
   */
  validateParams(params, requiredFields = []) {
    if (!params || typeof params !== 'object') {
      const error = new Error('Los parámetros deben ser un objeto válido');
      error.code = 'INVALID_PARAMETERS';
      error.statusCode = 400;
      throw error;
    }

    for (const field of requiredFields) {
      if (!params[field]) {
        const error = new Error(`El campo '${field}' es requerido`);
        error.code = 'MISSING_REQUIRED_FIELD';
        error.statusCode = 400;
        throw error;
      }
    }
  }

  /**
   * Configura Puppeteer con opciones de seguridad
   * @returns {Object} Configuración de Puppeteer
   */
  getPuppeteerConfig() {
    return {
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor'
      ],
      timeout: this.timeout,
      defaultViewport: {
        width: 1366,
        height: 768
      }
    };
  }

  /**
   * Maneja errores comunes de scraping
   * @param {Error} error - Error capturado
   * @param {string} context - Contexto donde ocurrió el error
   */
  handleScrapingError(error, context = '') {
    console.error(`Error en ${this.name} ${context}:`, error.message);

    if (error.name === 'TimeoutError') {
      const customError = new Error(`Tiempo de espera agotado al consultar ${this.name}`);
      customError.code = 'ERROR_SCRAPING_TIMEOUT';
      customError.statusCode = 408;
      throw customError;
    }

    if (error.message.includes('net::ERR_NAME_NOT_RESOLVED') || 
        error.message.includes('net::ERR_INTERNET_DISCONNECTED')) {
      const customError = new Error(`No se pudo conectar con el servicio ${this.name}`);
      customError.code = 'ERROR_NETWORK_CONNECTION';
      customError.statusCode = 503;
      throw customError;
    }

    if (error.message.includes('Element not found') || 
        error.message.includes('No node found')) {
      const customError = new Error(`La estructura de la página de ${this.name} ha cambiado`);
      customError.code = 'ERROR_PAGE_STRUCTURE_CHANGED';
      customError.statusCode = 502;
      throw customError;
    }

    // Error genérico de scraping
    const customError = new Error(`Error al realizar scraping en ${this.name}: ${error.message}`);
    customError.code = 'ERROR_SCRAPING_FAILED';
    customError.statusCode = 500;
    throw customError;
  }

  /**
   * Limpia y formatea texto extraído del scraping
   * @param {string} text - Texto a limpiar
   * @returns {string} Texto limpio
   */
  cleanText(text) {
    if (!text || typeof text !== 'string') {
      return '';
    }

    return text
      .replace(/\s+/g, ' ')
      .replace(/\n+/g, ' ')
      .trim();
  }

  /**
   * Convierte texto de fecha a formato ISO
   * @param {string} dateText - Texto de fecha
   * @returns {string} Fecha en formato DD/MM/YYYY
   */
  formatDate(dateText) {
    if (!dateText) return null;

    // Buscar patrones de fecha comunes
    const datePatterns = [
      /(\d{1,2})\/(\d{1,2})\/(\d{4})/,  // DD/MM/YYYY
      /(\d{1,2})-(\d{1,2})-(\d{4})/,   // DD-MM-YYYY
      /(\d{4})-(\d{1,2})-(\d{1,2})/    // YYYY-MM-DD
    ];

    for (const pattern of datePatterns) {
      const match = dateText.match(pattern);
      if (match) {
        const [, day, month, year] = match;
        return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
      }
    }

    return dateText;
  }

  /**
   * Convierte texto de monto a número
   * @param {string} amountText - Texto del monto
   * @returns {number} Monto como número
   */
  parseAmount(amountText) {
    if (!amountText) return 0;

    // Remover símbolos de moneda y espacios
    const cleanAmount = amountText
      .replace(/[$\s]/g, '')
      .replace(/\./g, '')
      .replace(',', '.');

    const amount = parseFloat(cleanAmount);
    return isNaN(amount) ? 0 : amount;
  }
}

module.exports = BaseHandler;
