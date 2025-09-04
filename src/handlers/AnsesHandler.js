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
   * @param {string} [params.benefitType] - Tipo de prestación: 'minimo' o 'supera_minimo'
   * @returns {Promise<Object>} Resultado con la fecha de cobro
   */
  async execute(params) {
    this.validateParams(params, ['dni']);

    const { dni, benefitType } = params;

    if (!/^\d{7,8}$/.test(dni)) {
      const error = new Error('El DNI debe tener entre 7 y 8 dígitos numéricos');
      error.code = 'INVALID_DNI_FORMAT';
      error.statusCode = 400;
      throw error;
    }

    let browser = null;
    let page = null;

    try {
      const lastDigit = dni.slice(-1);

      browser = await puppeteer.launch(this.getPuppeteerConfig());
      page = await browser.newPage();
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      await page.goto(this.baseUrl, { 
        waitUntil: 'networkidle2',
        timeout: this.timeout 
      });

      await page.waitForTimeout(3000);

      const result = await page.evaluate((lastDigit, benefitType) => {

        const searchDateInSection = (sectionElement, sectionName, preferredType) => {
          const section = typeof sectionElement === 'string' 
            ? document.querySelector(sectionElement) 
            : sectionElement;
            
          if (!section) {
            return null;
          }

          const dateElements = section.querySelectorAll('.date');
          const candidates = [];
          
          for (const dateElement of dateElements) {
            const documentElement = dateElement.querySelector('.documento h4, .documento h3');
            const dateTextElement = dateElement.querySelector('.fecha h3');
            
            if (documentElement && dateTextElement) {
              const documentText = documentElement.textContent.toLowerCase();
              const dateText = dateTextElement.textContent.trim();
              const lastDigitStr = lastDigit.toString();
              
              let matchingPatterns;
              if (preferredType === 'minimo') {
                matchingPatterns = [
                  // Patrón exacto: "terminados en X" (MÁXIMA prioridad para mínimo)
                  { pattern: `terminados en ${lastDigitStr}`, priority: 1 },
                  // Patrones de rangos: "X y Y" (prioridad media para mínimo)
                  { pattern: new RegExp(`\\b${lastDigitStr}\\s+y\\s+\\d\\b`), priority: 2 },
                  { pattern: new RegExp(`\\b\\d\\s+y\\s+${lastDigitStr}\\b`), priority: 2 },
                  // Patrón de lista: "X, Y y Z" (prioridad baja)
                  { pattern: new RegExp(`\\b${lastDigitStr}\\s*,`), priority: 3 },
                  { pattern: new RegExp(`,\\s*${lastDigitStr}\\s+y`), priority: 3 },
                  { pattern: new RegExp(`y\\s+${lastDigitStr}\\b`), priority: 3 }
                ];
              } else {
                matchingPatterns = [
                  { pattern: new RegExp(`\\b${lastDigitStr}\\s+y\\s+\\d\\b`), priority: 1 },
                  { pattern: new RegExp(`\\b\\d\\s+y\\s+${lastDigitStr}\\b`), priority: 1 },
                  { pattern: `terminados en ${lastDigitStr}`, priority: 2 },
                  { pattern: new RegExp(`\\b${lastDigitStr}\\s*,`), priority: 3 },
                  { pattern: new RegExp(`,\\s*${lastDigitStr}\\s+y`), priority: 3 },
                  { pattern: new RegExp(`y\\s+${lastDigitStr}\\b`), priority: 3 }
                ];
              }
              
              for (const { pattern, priority } of matchingPatterns) {
                let matches = false;
                if (typeof pattern === 'string') {
                  matches = documentText.includes(pattern);
                } else {
                  matches = pattern.test(documentText);
                }
                
                if (matches) {
                  candidates.push({
                    date: dateText,
                    section: sectionName,
                    found: true,
                    documentText: documentElement.textContent.trim(),
                    priority: priority
                  });
                  break;
                }
              }
            }
          }

          candidates.sort((a, b) => a.priority - b.priority);
          
          return candidates.length > 0 ? candidates[0] : null;
        };

        const searchSectionByTitle = (titleText) => {
          const sections = document.querySelectorAll('section, .accordion-item');
          for (const section of sections) {
            const titles = section.querySelectorAll('h1, h2, h3, h4');
            for (const title of titles) {
              if (title.textContent.includes(titleText)) {
                return section;
              }
            }
          }
          return null;
        };

        const minimumSection = searchSectionByTitle('no superen el haber mínimo');
        const exceedsSection = searchSectionByTitle('superen el haber mínimo');

        const selectorsByType = {
          minimo: [
            // Versión desktop
            'section.ocultoMobile.bannerGris .hijo',
            // Versión móvil
            '.accordion-item .hijo'
          ],
          supera_minimo: [
            // Versión desktop
            'section.ocultoMobile:not(.bannerGris) .embarazo',
            // Versión móvil
            '.accordion-item .embarazo'
          ]
        };

        if (benefitType) {
          if (benefitType === 'minimo') {
            for (const selector of selectorsByType.minimo) {
              const result = searchDateInSection(selector, 'Jubilaciones y pensiones que no superen el haber mínimo', 'minimo');
              if (result) return result;
            }
            return { 
              found: false, 
              error: `No se encontró fecha para DNI terminado en ${lastDigit} en la sección de jubilaciones que no superen el haber mínimo`
            };
          } else if (benefitType === 'supera_minimo') {
            for (const selector of selectorsByType.supera_minimo) {
              const result = searchDateInSection(selector, 'Jubilaciones y pensiones que superen el haber mínimo', 'supera_minimo');
              if (result) return result;
            }
            
            const fallbackResult = searchDateInSection(document.body, 'Jubilaciones y pensiones que superen el haber mínimo', 'supera_minimo');
            if (fallbackResult) return fallbackResult;
            
            return { 
              found: false, 
              error: `No se encontró fecha para DNI terminado en ${lastDigit} en la sección de jubilaciones que superen el haber mínimo`
            };
          }
        }

        for (const selector of selectorsByType.minimo) {
          const result = searchDateInSection(selector, 'Jubilaciones y pensiones que no superen el haber mínimo', 'minimo');
          if (result) return result;
        }

        for (const selector of selectorsByType.supera_minimo) {
          const result = searchDateInSection(selector, 'Jubilaciones y pensiones que superen el haber mínimo', 'supera_minimo');
          if (result) return result;
        }

        const dateElements = document.querySelectorAll('.date');
        
        for (const dateElement of dateElements) {
          const documentElement = dateElement.querySelector('.documento h4, .documento h3');
          if (documentElement) {
            const documentText = documentElement.textContent;
            
            if (documentText.includes(`terminados en ${lastDigit}`) || 
                documentText.includes(`${lastDigit} y`) || 
                documentText.includes(`y ${lastDigit}`)) {
              const dateTextElement = dateElement.querySelector('.fecha h3');
              if (dateTextElement) {
                return {
                  date: dateTextElement.textContent.trim(),
                  section: 'Sección general (fallback)',
                  found: true
                };
              }
            }
          }
        }
        
        return { 
          found: false
        };
      }, lastDigit, benefitType);

      if (!result || !result.found) {
        const paymentMonth = await page.evaluate(() => {
          const monthElement = document.querySelector('.cobroMes');
          return monthElement ? monthElement.textContent.trim() : null;
        });

        if (paymentMonth) {
          const error = new Error(`No se encontró fecha específica para DNI terminado en ${lastDigit}. Mes a cobrar: ${paymentMonth}`);
          error.code = 'ERROR_FECHA_NO_ENCONTRADA';
          error.statusCode = 404;
          throw error;
        }

        throw new Error('No se pudo obtener la información del calendario de pagos de ANSES');
      }

      const currentYear = new Date().getFullYear();
      let formattedDate = result.date;
      
      if (!/\/\d{4}$/.test(result.date)) {
        formattedDate = `${result.date}/${currentYear}`;
      }

      const finalDate = this.formatDate(formattedDate);

      console.log(`✅ Fecha de cobro ANSES obtenida: ${finalDate} para DNI terminado en ${lastDigit}`);
      console.log(`📍 Sección encontrada: ${result.section}`);

      const response = {
        source: 'ANSES',
        paymentDate: finalDate,
        dni: dni,
        lastDigit: lastDigit,
        benefitType: result.section,
        error: false
      };


      return response;

    } catch (error) {
      this.handleScrapingError(error, 'al consultar ANSES');
    } finally {
      if (page) await page.close();
      if (browser) await browser.close();
    }
  }
}

module.exports = AnsesHandler;
