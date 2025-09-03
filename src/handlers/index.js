/**
 * Archivo de inicialización y registro de todos los handlers
 * Registra automáticamente todos los handlers disponibles en el sistema
 */

const handlerRegistry = require('./HandlerRegistry');
const AnsesHandler = require('./AnsesHandler');
const EdemsaHandler = require('./EdemsaHandler');

/**
 * Inicializa y registra todos los handlers disponibles
 */
function initializeHandlers() {
  try {
    console.log('🔧 Inicializando handlers...');

    // Registrar handler de ANSES
    const ansesHandler = new AnsesHandler();
    handlerRegistry.register('anses', ansesHandler);

    // Registrar handler de EDEMSA
    const edemsaHandler = new EdemsaHandler();
    handlerRegistry.register('edemsa', edemsaHandler);

    // Aquí se pueden agregar más handlers en el futuro
    // Ejemplo:
    // const aysamHandler = new AysamHandler();
    // handlerRegistry.register('aysam', aysamHandler);
    
    // const atmHandler = new AtmHandler();
    // handlerRegistry.register('atm', atmHandler);

    const registeredSources = handlerRegistry.getAvailableSources();
    console.log(`✅ Handlers inicializados correctamente. Sources disponibles: ${registeredSources.join(', ')}`);

    return true;
  } catch (error) {
    console.error('❌ Error al inicializar handlers:', error.message);
    throw error;
  }
}

/**
 * Obtiene información sobre todos los handlers registrados
 * @returns {Array} Array con información de cada handler
 */
function getHandlersInfo() {
  const sources = handlerRegistry.getAvailableSources();
  
  return sources.map(source => {
    const handler = handlerRegistry.getHandler(source);
    return {
      source: source.toUpperCase(),
      name: handler.name,
      requiresCredentials: ['edemsa', 'aysam', 'atm'].includes(source.toLowerCase()),
      requiresDni: source.toLowerCase() === 'anses'
    };
  });
}

module.exports = {
  initializeHandlers,
  getHandlersInfo,
  handlerRegistry
};
