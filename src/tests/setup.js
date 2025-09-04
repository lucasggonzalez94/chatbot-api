/**
 * Configuración global para tests
 */

// Configurar variables de entorno para tests
process.env.NODE_ENV = 'test';
process.env.META_WA_TOKEN = 'test_token';
process.env.META_WA_PHONE_ID = 'test_phone_id';
process.env.VERIFY_TOKEN = 'test_verify_token';
process.env.CALENDAR_API_URL = 'http://localhost:3000';

// Mock de console para tests más limpios
global.console = {
  ...console,
  // Silenciar logs en tests, pero mantener errores
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: console.error
};

// Configurar timeout global para operaciones async
jest.setTimeout(10000);
