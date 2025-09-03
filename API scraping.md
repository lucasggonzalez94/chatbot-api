Quiero que desarrolles una API REST modular con Node.js y Express, cuyo objetivo sea consultar información de distintos servicios públicos mediante scraping. La solución debe cumplir con los siguientes requerimientos:

🧩 1. Arquitectura modular por source
- La API debe tener un endpoint único: POST /consulta.
- Este endpoint recibirá un JSON con los campos:
  - source: nombre del servicio (ej. "anses", "edemsa", etc.)
  - userId: identificador del usuario (para obtener credenciales si el servicio las requiere).
  - dni: número de documento (si aplica).
- Según el source, se debe invocar un handler específico que contenga el scraper correspondiente.

🛠️ 2. Servicios iniciales
- Implementar handlers para los siguientes sources:
  - anses: hacer scraping para obtener fecha de cobro de jubilación, según el DNI.
  - edemsa, aysam, atm: recuperar credenciales del usuario desde Supabase (según userId), y hacer scraping para obtener el monto a pagar y la fecha de vencimiento.

🧱 3. Base de datos (Supabase u opción gratuita equivalente)
- Usar Supabase como backend para almacenar las credenciales de los usuarios de forma cifrada.
- Debe existir una función utilitaria para acceder a Supabase y obtener credenciales en base al userId.

🔒 4. Seguridad
- La API debe estar preparada para producción:
  - Uso de HTTPS.
  - Middleware de seguridad como Helmet.js.
  - Cifrado de datos sensibles (por ejemplo, AES para credenciales en base de datos).
  - Sanitización de inputs y manejo robusto de errores.

❌ 5. Manejo de errores
- Toda respuesta con error debe devolver un JSON con la estructura:

{
  "error": true,
  "code": "ERROR_SOURCE_HANDLER_NOT_FOUND",
  "message": "No existe un handler para el source 'xyz'"
}

- O bien errores específicos como: ERROR_CREDENTIALS_NOT_FOUND, ERROR_SCRAPING_FAILED, etc.

📦 6. Librerías recomendadas

- Scraping: usar Puppeteer o Cheerio, según el caso.
- Seguridad: Helmet, dotenv, bcrypt o crypto.
- Base de datos: Supabase JS SDK o alternativa sin costo como Firebase o SQLite.

🔁 7. Escalabilidad

- La arquitectura debe ser escalable para añadir nuevos handlers en el futuro.
- Idealmente, usar un patrón como Strategy o registro dinámico de handlers para cada source.

📤 8. Formato de respuesta exitosa

{
  "source": "Edemsa",
  "monto": 10500.50,
  "vencimiento": "03/09/2025",
  "error": false
}

Crea el proyecto desde cero, incluyendo:

- Estructura básica del proyecto.
- Routers, middlewares y utils.
- Un ejemplo funcional para ANSES y EDEMSA.