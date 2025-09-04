/**
 * Adapter para consumir el endpoint existente de calendario de ANSES
 */

const { request } = require('undici');
const { logger } = require('../utils/logger');

/**
 * Adapter para el calendario de ANSES
 */
class CalendarAdapter {
  constructor() {
    this.baseUrl = process.env.CALENDAR_API_URL || 'http://localhost:3000';
    this.timeout = 10000; // 10 segundos
  }

  /**
   * Obtiene la fecha de pago desde la API existente
   * @param {string} dni - DNI del usuario
   * @param {boolean} superaMinimo - Si supera el haber mínimo
   * @returns {Promise<{date: string|null, monthLabel: string}>} Fecha y mes
   */
  async getPayDateFromApi(dni, superaMinimo) {
    try {
      logger.debug('Consultando calendario ANSES', { 
        dni: dni.slice(-3), // Solo últimos 3 dígitos para logs
        superaMinimo 
      });

      const benefitType = superaMinimo ? 'supera_minimo' : 'minimo';
      
      const payload = {
        source: 'anses',
        dni,
        benefitType
      };

      const { statusCode, body } = await request(`${this.baseUrl}/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        timeout: this.timeout
      });

      const responseData = await body.json();

      if (statusCode !== 200) {
        logger.error('Error en API de calendario', null, {
          statusCode,
          error: responseData
        });
        return {
          date: null,
          monthLabel: 'mes actual'
        };
      }

      // Extraer fecha del response
      const payDate = this.extractPayDate(responseData);
      const monthLabel = this.extractMonthLabel(responseData);

      logger.info('Fecha obtenida del calendario', {
        hasDate: !!payDate,
        monthLabel
      });

      return {
        date: payDate,
        monthLabel
      };

    } catch (error) {
      logger.error('Error consultando calendario ANSES', error);
      
      return {
        date: null,
        monthLabel: 'mes actual'
      };
    }
  }

  /**
   * Extrae la fecha de pago del response de la API
   * @param {object} responseData - Respuesta de la API
   * @returns {string|null} Fecha en formato DD/MM/YYYY o null
   */
  extractPayDate(responseData) {
    try {
      // Buscar en diferentes posibles estructuras del response
      if (responseData.data?.paymentDate) {
        return this.formatDate(responseData.data.paymentDate);
      }

      if (responseData.data?.fecha) {
        return this.formatDate(responseData.data.fecha);
      }

      if (responseData.paymentDate) {
        return this.formatDate(responseData.paymentDate);
      }

      if (responseData.fecha) {
        return this.formatDate(responseData.fecha);
      }

      // Buscar en el contenido si hay fechas en formato DD/MM/YYYY
      const content = JSON.stringify(responseData);
      const dateMatch = content.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
      
      if (dateMatch) {
        return dateMatch[1];
      }

      return null;

    } catch (error) {
      logger.error('Error extrayendo fecha de pago', error);
      return null;
    }
  }

  /**
   * Extrae el label del mes del response
   * @param {object} responseData - Respuesta de la API
   * @returns {string} Label del mes
   */
  extractMonthLabel(responseData) {
    try {
      // Buscar información del mes en el response
      if (responseData.data?.month) {
        return responseData.data.month;
      }

      if (responseData.month) {
        return responseData.month;
      }

      // Generar label del mes actual como fallback
      const now = new Date();
      const months = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
      ];
      
      return `${months[now.getMonth()]} de ${now.getFullYear()}`;

    } catch (error) {
      logger.error('Error extrayendo label del mes', error);
      return 'mes actual';
    }
  }

  /**
   * Formatea una fecha al formato DD/MM/YYYY
   * @param {string|Date} date - Fecha a formatear
   * @returns {string|null} Fecha formateada o null
   */
  formatDate(date) {
    try {
      if (!date) return null;

      // Si ya está en formato DD/MM/YYYY, devolverla tal como está
      if (typeof date === 'string' && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(date)) {
        return date;
      }

      // Intentar parsear como Date
      const dateObj = new Date(date);
      
      if (isNaN(dateObj.getTime())) {
        return null;
      }

      const day = dateObj.getDate().toString().padStart(2, '0');
      const month = (dateObj.getMonth() + 1).toString().padStart(2, '0');
      const year = dateObj.getFullYear();

      return `${day}/${month}/${year}`;

    } catch (error) {
      logger.error('Error formateando fecha', error);
      return null;
    }
  }

  /**
   * Verifica que el adapter esté configurado correctamente
   * @returns {boolean} True si está configurado
   */
  isConfigured() {
    return !!this.baseUrl;
  }

  /**
   * Obtiene información de configuración
   * @returns {object} Estado de configuración
   */
  getConfigStatus() {
    return {
      baseUrl: this.baseUrl,
      timeout: this.timeout,
      isConfigured: this.isConfigured()
    };
  }
}

// Instancia singleton
const calendarAdapter = new CalendarAdapter();

module.exports = calendarAdapter;
