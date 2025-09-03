/**
 * Registro de handlers usando patrón Strategy
 * Permite agregar nuevos handlers dinámicamente sin modificar el código base
 */

class HandlerRegistry {
  constructor() {
    this.handlers = new Map();
  }

  /**
   * Registra un nuevo handler para un source específico
   * @param {string} source - Nombre del servicio (anses, edemsa, etc.)
   * @param {Object} handler - Instancia del handler que implementa el método execute()
   */
  register(source, handler) {
    if (!source || typeof source !== 'string') {
      throw new Error('El nombre del source debe ser una cadena no vacía');
    }

    if (!handler || typeof handler.execute !== 'function') {
      throw new Error('El handler debe implementar el método execute()');
    }

    this.handlers.set(source.toLowerCase(), handler);
    console.log(`✅ Handler registrado para source: ${source}`);
  }

  /**
   * Obtiene un handler para un source específico
   * @param {string} source - Nombre del servicio
   * @returns {Object} Handler correspondiente al source
   */
  getHandler(source) {
    if (!source || typeof source !== 'string') {
      const error = new Error('El source debe ser una cadena no vacía');
      error.code = 'INVALID_SOURCE_FORMAT';
      error.statusCode = 400;
      throw error;
    }

    const handler = this.handlers.get(source.toLowerCase());
    
    if (!handler) {
      const error = new Error(`No existe un handler para el source '${source}'`);
      error.code = 'ERROR_SOURCE_HANDLER_NOT_FOUND';
      error.statusCode = 404;
      throw error;
    }

    return handler;
  }

  /**
   * Verifica si existe un handler para un source
   * @param {string} source - Nombre del servicio
   * @returns {boolean} true si existe el handler
   */
  hasHandler(source) {
    return this.handlers.has(source.toLowerCase());
  }

  /**
   * Lista todos los sources disponibles
   * @returns {Array<string>} Array con los nombres de todos los sources registrados
   */
  getAvailableSources() {
    return Array.from(this.handlers.keys());
  }

  /**
   * Ejecuta el handler correspondiente al source con los parámetros dados
   * @param {string} source - Nombre del servicio
   * @param {Object} params - Parámetros para el handler
   * @returns {Promise<Object>} Resultado de la ejecución del handler
   */
  async execute(source, params) {
    try {
      const handler = this.getHandler(source);
      
      // Validar parámetros requeridos
      if (!params || typeof params !== 'object') {
        const error = new Error('Los parámetros deben ser un objeto válido');
        error.code = 'INVALID_PARAMETERS';
        error.statusCode = 400;
        throw error;
      }

      console.log(`🔄 Ejecutando handler para source: ${source}`);
      const startTime = Date.now();
      
      const result = await handler.execute(params);
      
      const executionTime = Date.now() - startTime;
      console.log(`✅ Handler ejecutado exitosamente para ${source} en ${executionTime}ms`);
      
      return result;
    } catch (error) {
      console.error(`❌ Error ejecutando handler para ${source}:`, error.message);
      throw error;
    }
  }

  /**
   * Desregistra un handler
   * @param {string} source - Nombre del servicio a desregistrar
   * @returns {boolean} true si se desregistró exitosamente
   */
  unregister(source) {
    const deleted = this.handlers.delete(source.toLowerCase());
    if (deleted) {
      console.log(`🗑️ Handler desregistrado para source: ${source}`);
    }
    return deleted;
  }

  /**
   * Limpia todos los handlers registrados
   */
  clear() {
    this.handlers.clear();
    console.log('🧹 Todos los handlers han sido limpiados');
  }
}

// Instancia singleton del registro
const handlerRegistry = new HandlerRegistry();

module.exports = handlerRegistry;
