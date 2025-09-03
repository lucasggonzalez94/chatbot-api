const axios = require('axios');
const cheerio = require('cheerio');
const BaseHandler = require('./BaseHandler');

/**
 * Handler para consultar monto y fecha de vencimiento en EDEMSA
 * Utiliza el endpoint AJAX directo sin necesidad de login o captcha
 */

class EdemsaHandler extends BaseHandler {
  constructor() {
    super('EDEMSA');
    this.loginUrl = 'https://oficinavirtual.edemsa.com/login.php?destino=oficina';
    this.apiUrl = 'https://oficinavirtual.edemsa.com/Pms/vista/v_tabla_factura_consulta_deuda.php';
  }

  /**
   * Obtiene una sesión válida consultando con NIC
   * @param {string} nic - Número de NIC
   * @returns {Promise<Object>} Cookies de sesión
   */
  async getValidSession(nic) {
    try {
      // Crear instancia de axios con jar de cookies
      const axiosInstance = axios.create({
        withCredentials: true,
        timeout: this.timeout
      });

      // Paso 1: Obtener la página de login para obtener cookies iniciales
      const loginPageResponse = await axiosInstance.get(this.loginUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
        }
      });

      // Extraer cookies de la respuesta
      const cookies = loginPageResponse.headers['set-cookie'];
      let cookieString = '';
      
      if (cookies) {
        cookieString = cookies.map(cookie => cookie.split(';')[0]).join('; ');
      }

      // Paso 2: Realizar consulta por NIC (esto debería establecer la sesión)
      const consultaUrl = 'https://oficinavirtual.edemsa.com/consulta_lista_factura.php';
      
      const consultaResponse = await axiosInstance.post(consultaUrl, new URLSearchParams({
        'nic': nic,
        'captcha': '', // Intentaremos sin captcha primero
        'consultar': 'CONSULTAR'
      }), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
          'Referer': this.loginUrl,
          'Cookie': cookieString
        }
      });

      // Actualizar cookies si hay nuevas
      const newCookies = consultaResponse.headers['set-cookie'];
      if (newCookies) {
        const additionalCookies = newCookies.map(cookie => cookie.split(';')[0]).join('; ');
        cookieString = cookieString ? `${cookieString}; ${additionalCookies}` : additionalCookies;
      }

      return { cookieString, axiosInstance };
    } catch (error) {
      throw new Error(`Error obteniendo sesión válida: ${error.message}`);
    }
  }

  /**
   * Ejecuta la consulta para obtener monto y vencimiento de la factura
   * @param {Object} params - Parámetros de consulta
   * @param {string} params.nic - Número de NIC del cliente
   * @returns {Promise<Object>} Resultado con monto y fecha de vencimiento
   */
  async execute(params) {
    this.validateParams(params, ['nic']);

    const { nic } = params;

    // Validar formato de NIC
    if (!/^\d{6,8}$/.test(nic)) {
      const error = new Error('El NIC debe tener entre 6 y 8 dígitos numéricos');
      error.code = 'INVALID_NIC_FORMAT';
      error.statusCode = 400;
      throw error;
    }

    try {
      console.log(`🔍 Consultando factura EDEMSA para NIC: ${nic}`);

      // Paso 1: Obtener sesión válida
      const { cookieString } = await this.getValidSession(nic);

      // Paso 2: Realizar petición AJAX con cookies de sesión
      const headers = {
        'accept': '*/*',
        'accept-language': 'en-US,en;q=0.9',
        'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'origin': 'https://oficinavirtual.edemsa.com',
        'referer': 'https://oficinavirtual.edemsa.com/consulta_lista_factura.php',
        'sec-ch-ua': '"Chromium";v="135", "Not:A Brand";v="99", "Google Chrome";v="135"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
        'x-requested-with': 'XMLHttpRequest',
        'Cookie': cookieString
      };

      // Datos del formulario
      const formData = new URLSearchParams({
        'page': '1',
        'nic': nic
      });

      // Realizar petición AJAX
      const response = await axios.post(this.apiUrl, formData, {
        headers,
        timeout: this.timeout
      });

      if (response.status !== 200) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const htmlContent = response.data;
      
      if (!htmlContent || htmlContent.trim() === '') {
        const error = new Error(`No se encontraron datos para el NIC ${nic}`);
        error.code = 'ERROR_NIC_NOT_FOUND';
        error.statusCode = 404;
        throw error;
      }

      // Parsear HTML con Cheerio
      const $ = cheerio.load(htmlContent);

      // Extraer facturas pendientes
      const facturasPendientes = [];
      
      $('.row.pb-3.pt-3').each((index, element) => {
        const $row = $(element);
        
        // Buscar estado PENDIENTE
        const estado = $row.find('.col-3:contains("PENDIENTE")').text().trim();
        
        if (estado === 'PENDIENTE') {
          // Extraer monto
          const montoText = $row.find('.col-3').eq(1).text().trim();
          const monto = this.parseAmount(montoText);
          
          // Extraer fecha de vencimiento
          const fechaText = $row.find('.col-3').eq(2).text().trim();
          const vencimiento = this.formatDate(fechaText);
          
          facturasPendientes.push({
            monto,
            vencimiento,
            estado: 'PENDIENTE'
          });
        }
      });

      if (facturasPendientes.length === 0) {
        // Verificar si hay facturas pero todas están pagadas
        const totalFacturas = $('.row.pb-3.pt-3').length;
        
        if (totalFacturas > 0) {
          return {
            source: 'EDEMSA',
            nic: nic,
            monto: 0,
            vencimiento: null,
            estado: 'SIN_DEUDA',
            mensaje: 'No hay facturas pendientes de pago',
            error: false
          };
        } else {
          const error = new Error(`No se encontraron facturas para el NIC ${nic}`);
          error.code = 'ERROR_NO_FACTURAS_FOUND';
          error.statusCode = 404;
          throw error;
        }
      }

      // Tomar la factura más próxima a vencer (primera pendiente)
      const facturaPendiente = facturasPendientes[0];

      console.log(`✅ Información EDEMSA obtenida - NIC: ${nic}, Monto: $${facturaPendiente.monto}, Vencimiento: ${facturaPendiente.vencimiento}`);

      return {
        source: 'EDEMSA',
        nic: nic,
        monto: facturaPendiente.monto,
        vencimiento: facturaPendiente.vencimiento,
        estado: facturaPendiente.estado,
        totalFacturasPendientes: facturasPendientes.length,
        todasLasFacturas: facturasPendientes,
        error: false
      };

    } catch (error) {
      if (error.code && error.statusCode) {
        throw error; // Re-lanzar errores personalizados
      }
      
      if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        const customError = new Error('No se pudo conectar con el servicio de EDEMSA');
        customError.code = 'ERROR_NETWORK_CONNECTION';
        customError.statusCode = 503;
        throw customError;
      }

      if (error.code === 'ECONNABORTED') {
        const customError = new Error('Tiempo de espera agotado al consultar EDEMSA');
        customError.code = 'ERROR_TIMEOUT';
        customError.statusCode = 408;
        throw customError;
      }

      this.handleScrapingError(error, 'al consultar EDEMSA');
    }
  }
}

module.exports = EdemsaHandler;
