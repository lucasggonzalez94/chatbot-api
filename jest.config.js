/**
 * Configuración de Jest para el proyecto
 */

module.exports = {
  // Directorio raíz de los tests
  testMatch: [
    '**/src/tests/**/*.test.js'
  ],

  // Directorio de cobertura
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/tests/**',
    '!src/app.js',
    '!**/node_modules/**'
  ],

  // Umbral de cobertura
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    }
  },

  // Configuración del entorno de test
  testEnvironment: 'node',

  // Setup de tests
  setupFilesAfterEnv: ['<rootDir>/src/tests/setup.js'],

  // Timeout para tests
  testTimeout: 10000,

  // Limpiar mocks automáticamente
  clearMocks: true,

  // Verbose output
  verbose: true
};
