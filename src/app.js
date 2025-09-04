const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const queryRoutes = require('./routes/query');
const webhookRoutes = require('./routes/webhook');
const errorHandler = require('./middleware/errorHandler');
const { initializeHandlers } = require('./handlers');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración de rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutos
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // límite de requests por ventana
  message: {
    error: true,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Demasiadas solicitudes desde esta IP, intenta nuevamente más tarde.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Middlewares de seguridad
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? 
    ['https://yourdomain.com'] : 
    ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));

app.use(compression());
app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Middleware para logging básico
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Rutas
app.use('/query', queryRoutes);
app.use('/webhook', webhookRoutes);

// Ruta de health check global
app.get('/', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'API de scraping de servicios públicos con WhatsApp Bot',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Ruta de health check detallada
app.get('/health', (req, res) => {
  try {
    const whatsAppService = require('./services/wa.service');
    const calendarAdapter = require('./services/calendar.adapter');
    
    res.json({ 
      status: 'OK', 
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      services: {
        whatsapp: whatsAppService.getConfigStatus(),
        calendar: calendarAdapter.getConfigStatus(),
        redis: {
          configured: !!(process.env.REDIS_URL && process.env.REDIS_TOKEN)
        }
      },
      endpoints: [
        'GET /',
        'GET /health',
        'GET /query/health',
        'GET /query/sources',
        'POST /query',
        'GET /webhook',
        'POST /webhook',
        'GET /webhook/health'
      ]
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Error en health check',
      timestamp: new Date().toISOString()
    });
  }
});

// Middleware de manejo de errores (debe ir al final)
app.use(errorHandler);

// Manejo de rutas no encontradas
app.use('*', (req, res) => {
  res.status(404).json({
    error: true,
    code: 'ROUTE_NOT_FOUND',
    message: `Ruta ${req.originalUrl} no encontrada`
  });
});

// Inicializar handlers antes de arrancar el servidor
initializeHandlers();

// Función para iniciar el servidor con manejo de errores
function startServer() {
  const server = app.listen(PORT, () => {
    console.log(`🚀 Servidor ejecutándose en puerto ${PORT}`);
    console.log(`🌍 Entorno: ${process.env.NODE_ENV || 'development'}`);
  });

  // Manejo de error EADDRINUSE
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`❌ Puerto ${PORT} en uso. Reintentando en 2 segundos...`);
      setTimeout(() => {
        server.close();
        startServer();
      }, 2000);
    } else {
      console.error('❌ Error del servidor:', err);
      process.exit(1);
    }
  });

  // Manejo graceful de cierre del proceso
  process.on('SIGTERM', () => {
    server.close(() => {
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    server.close(() => {
      process.exit(0);
    });
  });

  return server;
}

// Iniciar el servidor
startServer();

module.exports = app;
