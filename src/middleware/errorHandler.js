/**
 * Middleware centralizado para manejo de errores
 * Captura todos los errores y los formatea según el estándar requerido
 */

const errorHandler = (err, req, res, next) => {
  console.error('Error capturado:', err);

  // Error personalizado con código específico
  if (err.code) {
    return res.status(err.statusCode || 400).json({
      error: true,
      code: err.code,
      message: err.message
    });
  }

  // Error de validación de Joi
  if (err.isJoi) {
    return res.status(400).json({
      error: true,
      code: 'VALIDATION_ERROR',
      message: err.details[0].message
    });
  }

  // Error de timeout de Puppeteer
  if (err.name === 'TimeoutError') {
    return res.status(408).json({
      error: true,
      code: 'SCRAPING_TIMEOUT',
      message: 'Tiempo de espera agotado al consultar el servicio'
    });
  }

  // Error de conexión de red
  if (err.code === 'ENOTFOUND' || err.code === 'ECONNREFUSED') {
    return res.status(503).json({
      error: true,
      code: 'SERVICE_UNAVAILABLE',
      message: 'El servicio consultado no está disponible temporalmente'
    });
  }

  // Error genérico del servidor
  res.status(500).json({
    error: true,
    code: 'INTERNAL_SERVER_ERROR',
    message: process.env.NODE_ENV === 'production' 
      ? 'Error interno del servidor' 
      : err.message
  });
};

module.exports = errorHandler;
