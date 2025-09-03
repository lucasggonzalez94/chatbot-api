const puppeteer = require('puppeteer');
const BaseHandler = require('./BaseHandler');

/**
 * Handler para consultar fecha de cobro de jubilación en ANSES
 * Realiza scraping del sitio web oficial de ANSES
 */

class AnsesHandler extends BaseHandler {
  constructor() {
    super('ANSES');
    this.baseUrl = 'https://www.anses.gob.ar/consultas/calendario-de-pagos';
  }

  /**
   * Ejecuta el scraping para obtener la fecha de cobro según el DNI
   * @param {Object} params - Parámetros de consulta
   * @param {string} params.dni - Número de documento
   * @returns {Promise<Object>} Resultado con la fecha de cobro
   */
  async execute(params) {
    this.validateParams(params, ['dni']);

    const { dni } = params;

    // Validar formato de DNI
    if (!/^\d{7,8}$/.test(dni)) {
      const error = new Error('El DNI debe tener entre 7 y 8 dígitos numéricos');
      error.code = 'INVALID_DNI_FORMAT';
      error.statusCode = 400;
      throw error;
    }

    let browser = null;
    let page = null;

    try {
      console.log(`🔍 Consultando fecha de cobro ANSES para DNI: ${dni}`);

      // Obtener el último dígito del DNI
      const ultimoDigito = dni.slice(-1);
      console.log(`📋 Último dígito del DNI: ${ultimoDigito}`);

      browser = await puppeteer.launch(this.getPuppeteerConfig());
      page = await browser.newPage();

      // Configurar headers para parecer un navegador real
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      // Navegar a la página del calendario de pagos
      await page.goto(this.baseUrl, { 
        waitUntil: 'networkidle2',
        timeout: this.timeout 
      });

      // Esperar a que cargue el contenido
      await page.waitForTimeout(3000);

      // Buscar la fecha de cobro según el último dígito del DNI
      const fechaCobro = await page.evaluate((ultimoDigito) => {
        // Buscar todos los elementos con clase "date"
        const dateElements = document.querySelectorAll('.date');
        
        for (const dateElement of dateElements) {
          // Buscar el elemento que contiene "Documentos terminados en X"
          const documentoElement = dateElement.querySelector('.documento h4');
          if (documentoElement) {
            const documentoText = documentoElement.textContent;
            
            // Verificar si coincide con el último dígito del DNI
            if (documentoText.includes(`terminados en ${ultimoDigito}`)) {
              // Obtener la fecha del elemento hermano
              const fechaElement = dateElement.querySelector('.fecha h3');
              if (fechaElement) {
                return fechaElement.textContent.trim();
              }
            }
          }
        }
        
        return null;
      }, ultimoDigito);

      if (!fechaCobro) {
        // Si no se encuentra la fecha específica, intentar obtener información general
        const mesACobrar = await page.evaluate(() => {
          const mesElement = document.querySelector('.cobroMes');
          return mesElement ? mesElement.textContent.trim() : null;
        });

        if (mesACobrar) {
          const error = new Error(`No se encontró fecha específica para DNI terminado en ${ultimoDigito}. Mes a cobrar: ${mesACobrar}`);
          error.code = 'ERROR_FECHA_NO_ENCONTRADA';
          error.statusCode = 404;
          throw error;
        }

        throw new Error('No se pudo obtener la información del calendario de pagos de ANSES');
      }

      // Formatear la fecha (viene en formato d/m, agregar año actual)
      const currentYear = new Date().getFullYear();
      let fechaFormateada = fechaCobro;
      
      // Si la fecha no tiene año, agregarlo
      if (!/\/\d{4}$/.test(fechaCobro)) {
        fechaFormateada = `${fechaCobro}/${currentYear}`;
      }

      // Convertir a formato DD/MM/YYYY
      const fechaFinal = this.formatDate(fechaFormateada);

      console.log(`✅ Fecha de cobro ANSES obtenida: ${fechaFinal} para DNI terminado en ${ultimoDigito}`);

      return {
        source: 'ANSES',
        fechaCobro: fechaFinal,
        dni: dni,
        ultimoDigito: ultimoDigito,
        error: false
      };

    } catch (error) {
      this.handleScrapingError(error, 'al consultar ANSES');
    } finally {
      if (page) await page.close();
      if (browser) await browser.close();
    }
  }
}

module.exports = AnsesHandler;
