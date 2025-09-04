const express = require('express');
const Joi = require('joi');
const handlerRegistry = require('../handlers/HandlerRegistry');

const router = express.Router();

/**
 * Schema de validación para el endpoint de consulta
 */
const querySchema = Joi.object({
  source: Joi.string()
    .required()
    .min(2)
    .max(50)
    .pattern(/^[a-zA-Z0-9_-]+$/)
    .messages({
      'string.empty': 'El campo source es requerido',
      'string.min': 'El source debe tener al menos 2 caracteres',
      'string.max': 'El source no puede exceder 50 caracteres',
      'string.pattern.base': 'El source solo puede contener letras, números, guiones y guiones bajos'
    }),
  
  dni: Joi.string()
    .when('source', {
      is: 'anses',
      then: Joi.required(),
      otherwise: Joi.optional()
    })
    .pattern(/^\d{7,8}$/)
    .messages({
      'string.pattern.base': 'El DNI debe contener entre 7 y 8 dígitos numéricos',
      'any.required': 'El DNI es requerido para consultas de ANSES'
    }),

  // Aceptar tanto benefitType (nuevo) como tipoPrestacion (compatibilidad)
  benefitType: Joi.string()
    .when('source', {
      is: 'anses',
      then: Joi.optional(),
      otherwise: Joi.forbidden()
    })
    .valid('minimo', 'supera_minimo')
    .messages({
      'any.only': 'El tipo de prestación debe ser "minimo" o "supera_minimo"',
      'any.unknown': 'El parámetro benefitType solo es válido para consultas de ANSES'
    }),

  tipoPrestacion: Joi.string()
    .when('source', {
      is: 'anses',
      then: Joi.optional(),
      otherwise: Joi.forbidden()
    })
    .valid('minimo', 'supera_minimo')
    .messages({
      'any.only': 'El tipo de prestación debe ser "minimo" o "supera_minimo"',
      'any.unknown': 'El parámetro tipoPrestacion solo es válido para consultas de ANSES'
    }),
  
  // Parámetros adicionales opcionales
  additionalParams: Joi.object().optional()
});

/**
 * Middleware de validación de entrada
 */
const validateInput = (req, res, next) => {
  const { error, value } = querySchema.validate(req.body, { 
    abortEarly: false,
    stripUnknown: true 
  });

  if (error) {
    return res.status(400).json({
      error: true,
      code: 'VALIDATION_ERROR',
      message: error.details[0].message,
      details: error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }))
    });
  }

  // Normalizar: mapear tipoPrestacion -> benefitType si aplica
  if (!value.benefitType && value.tipoPrestacion) {
    value.benefitType = value.tipoPrestacion;
    delete value.tipoPrestacion;
  }

  req.validatedData = value;
  next();
};

/**
 * POST /consulta
 * Endpoint principal para consultar información de servicios públicos
 */
router.post('/', validateInput, async (req, res, next) => {
  try {
    const { source, userId, dni, nic, benefitType, additionalParams } = req.validatedData;
    
    console.log(`📥 Nueva consulta recibida - Source: ${source}, UserId: ${userId || 'N/A'}, DNI: ${dni || 'N/A'}, NIC: ${nic || 'N/A'}, BenefitType: ${benefitType || 'N/A'}`);

    // Verificar si existe handler para el source
    if (!handlerRegistry.hasHandler(source)) {
      return res.status(404).json({
        error: true,
        code: 'ERROR_SOURCE_HANDLER_NOT_FOUND',
        message: `No existe un handler para el source '${source}'`,
        availableSources: handlerRegistry.getAvailableSources()
      });
    }

    // Preparar parámetros para el handler
    const handlerParams = {
      userId,
      dni,
      nic,
      benefitType,
      ...additionalParams
    };

    // Ejecutar handler correspondiente
    const result = await handlerRegistry.execute(source, handlerParams);

    console.log(`✅ Consulta exitosa para source: ${source}`);

    // Responder con el resultado
    res.json(result);

  } catch (error) {
    console.error(`❌ Error en consulta:`, error.message);
    next(error);
  }
});

/**
 * GET /sources
 * Endpoint para obtener la lista de sources disponibles
 */
router.get('/sources', (req, res) => {
  try {
    const availableSources = handlerRegistry.getAvailableSources();
    
    res.json({
      sources: availableSources,
      total: availableSources.length,
      error: false
    });
  } catch (error) {
    res.status(500).json({
      error: true,
      code: 'ERROR_GETTING_SOURCES',
      message: 'Error al obtener la lista de sources disponibles'
    });
  }
});

/**
 * GET /health
 * Endpoint de health check específico para el módulo de consultas
 */
router.get('/health', (req, res) => {
  try {
    const availableSources = handlerRegistry.getAvailableSources();
    
    res.json({
      status: 'OK',
      module: 'consulta',
      availableSources,
      timestamp: new Date().toISOString(),
      error: false
    });
  } catch (error) {
    res.status(500).json({
      error: true,
      code: 'HEALTH_CHECK_FAILED',
      message: 'Error en el health check del módulo de consultas'
    });
  }
});

module.exports = router;
