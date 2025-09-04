# API REST Modular para Scraping de Servicios Públicos + WhatsApp Bot

API REST desarrollada con Node.js y Express para consultar información de distintos servicios públicos mediante scraping web. Incluye un bot de WhatsApp que responde "¿Cuándo cobro?" usando WhatsApp Cloud API. Utiliza una arquitectura modular basada en el patrón Strategy que permite agregar nuevos servicios fácilmente.

## 🚀 Características

- **Arquitectura modular**: Patrón Strategy para handlers escalables
- **Bot de WhatsApp**: FSM conversacional para consultas de ANSES
- **Sesiones inteligentes**: Redis + fallback en memoria con TTL 24h
- **Seguridad robusta**: Helmet.js, CORS, rate limiting, cifrado AES-256-GCM
- **Base de datos**: Integración con Supabase para credenciales cifradas
- **Manejo de errores**: Sistema centralizado con códigos específicos
- **Scraping inteligente**: Puppeteer con múltiples estrategias de extracción
- **Validación**: Joi + Zod para validación robusta

## 📋 Servicios Implementados

### ANSES
- **Endpoint**: `POST /consulta`
- **Parámetros**: `{ "source": "anses", "dni": "12345678" }`
- **Función**: Consulta fecha de cobro de jubilación según DNI

### WhatsApp Bot
- **Endpoint**: `GET/POST /webhook`
- **Función**: Bot conversacional que responde "¿Cuándo cobro?" 
- **Flujo**: Solicita DNI → Pregunta si supera haber mínimo → Consulta calendario ANSES → Responde fecha

## 🛠️ Instalación

### Prerrequisitos
- Node.js >= 16.0.0
- Cuenta en Supabase (gratuita)
- Cuenta en Meta for Developers (para WhatsApp Cloud API)
- Cuenta en Upstash (opcional, para Redis)

### Pasos de instalación

1. **Clonar e instalar dependencias**
```bash
cd api-scraping-servicios
npm install
```

2. **Configurar variables de entorno**
```bash
cp .env.example .env
```

Editar `.env` con tus valores:
```env
PORT=3000
NODE_ENV=development
SUPABASE_URL=tu_url_de_supabase
SUPABASE_ANON_KEY=tu_clave_anonima_de_supabase
ENCRYPTION_KEY=tu_clave_de_cifrado_de_32_caracteres

# WhatsApp Cloud API
META_WA_TOKEN=tu_token_de_meta
META_WA_PHONE_ID=tu_phone_number_id
VERIFY_TOKEN=tu_token_de_verificacion

# Calendar API (endpoint existente)
CALENDAR_API_URL=http://localhost:3000

# Redis (opcional)
REDIS_URL=tu_redis_url
REDIS_TOKEN=tu_redis_token
```

3. **Configurar base de datos en Supabase**
- Crear proyecto en [Supabase](https://supabase.com)
- Ejecutar el script `sql/supabase_schema.sql` en el editor SQL
- Copiar URL y clave anónima al archivo `.env`

4. **Generar clave de cifrado**
```bash
node -e "console.log(require('./src/utils/encryption').generateEncryptionKey())"
```

5. **Configurar WhatsApp Cloud API**
- Crear app en [Meta for Developers](https://developers.facebook.com/)
- Configurar WhatsApp Cloud API
- Obtener token de acceso y Phone Number ID
- Configurar webhook URL: `https://tu-dominio.com/webhook`
- Usar VERIFY_TOKEN definido en tu `.env`

6. **Iniciar servidor**
```bash
# Instalar dependencias nuevas
npm install

# Desarrollo
npm run dev

# Producción
npm start

# Ejecutar tests
npm test
```

## 📡 API Endpoints

### POST /consulta
Endpoint principal para consultar servicios.

**Request Body:**
```json
{
  "source": "anses",
  "dni": "string (requerido para anses)"
}
```

**Respuesta con error:**
```json
{
  "error": true,
  "code": "ERROR_SOURCE_HANDLER_NOT_FOUND",
  "message": "No existe un handler para el source 'xyz'"
}
```

### GET /consulta/sources
Lista todos los servicios disponibles.

### GET /health
Health check del servidor.

## 🔧 Agregar Nuevos Servicios

### 1. Crear Handler
```javascript
// src/handlers/NuevoServicioHandler.js
const BaseHandler = require('./BaseHandler');

class NuevoServicioHandler extends BaseHandler {
  constructor() {
    super('NUEVO_SERVICIO');
  }

  async execute(params) {
    this.validateParams(params, ['userId']);
    
    // Implementar lógica de scraping
    return {
      source: 'NUEVO_SERVICIO',
      data: 'resultado',
      error: false
    };
  }
}

module.exports = NuevoServicioHandler;
```

### 2. Registrar Handler
```javascript
// src/handlers/index.js
const NuevoServicioHandler = require('./NuevoServicioHandler');

function initializeHandlers() {
  // ... handlers existentes
  
  const nuevoHandler = new NuevoServicioHandler();
  handlerRegistry.register('nuevo_servicio', nuevoHandler);
}
```

## 🚨 Códigos de Error

| Código | Descripción |
|--------|-------------|
| `ERROR_SOURCE_HANDLER_NOT_FOUND` | Handler no encontrado para el source |
| `ERROR_CREDENTIALS_NOT_FOUND` | Credenciales no encontradas |
| `ERROR_SCRAPING_FAILED` | Error general de scraping |
| `ERROR_SCRAPING_TIMEOUT` | Timeout en scraping |
| `ERROR_AUTHENTICATION_FAILED` | Fallo de autenticación |
| `VALIDATION_ERROR` | Error de validación de entrada |
| `RATE_LIMIT_EXCEEDED` | Límite de requests excedido |

## 🔒 Seguridad

### Cifrado
- **Algoritmo**: AES-256-GCM con PBKDF2
- **Salt**: 64 bytes aleatorios por credencial
- **Iteraciones**: 100,000 para derivación de clave

### Rate Limiting
- **Ventana**: 15 minutos
- **Límite**: 100 requests por IP

### Headers de Seguridad
- Content Security Policy
- HSTS habilitado
- X-Frame-Options
- X-Content-Type-Options

## 🧪 Testing

```bash
# Ejecutar tests
npm test

# Test de ejemplo con curl
curl -X POST http://localhost:3000/consulta \
  -H "Content-Type: application/json" \
  -d '{"source": "anses", "dni": "12345678"}'
```

## 📁 Estructura del Proyecto

```
src/
├── app.js                 # Aplicación principal
├── handlers/              # Handlers de scraping
│   ├── BaseHandler.js     # Clase base abstracta
│   ├── HandlerRegistry.js # Registro de handlers
│   ├── AnsesHandler.js    # Handler de ANSES
│   └── index.js           # Inicialización
├── middleware/            # Middlewares
│   └── errorHandler.js    # Manejo centralizado de errores
├── routes/                # Rutas de la API
│   └── consulta.js        # Endpoint de consulta
└── utils/                 # Utilidades
    ├── encryption.js      # Cifrado/descifrado
    └── supabase.js        # Cliente de Supabase
```

## 🚀 Despliegue en Producción

### Variables de Entorno Requeridas
```env
NODE_ENV=production
PORT=3000
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_ANON_KEY=tu_clave_produccion
ENCRYPTION_KEY=clave_segura_32_caracteres
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### Consideraciones
- Usar HTTPS en producción
- Configurar proxy reverso (nginx/Apache)
- Monitorear logs y performance
- Implementar backup de base de datos
- Configurar alertas de error

## 🤝 Contribución

1. Fork del proyecto
2. Crear rama feature (`git checkout -b feature/nuevo-servicio`)
3. Commit cambios (`git commit -am 'Agregar nuevo servicio'`)
4. Push a la rama (`git push origin feature/nuevo-servicio`)
5. Crear Pull Request

## 📄 Licencia

MIT License - ver archivo LICENSE para detalles.

## 🆘 Soporte

Para reportar bugs o solicitar nuevas características, crear un issue en el repositorio del proyecto.
