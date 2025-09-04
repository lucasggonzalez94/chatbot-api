/**
 * Tests para utilidades de validación
 */

const { 
  extractWhatsAppMessage, 
  isValidDni, 
  parseYesNoResponse 
} = require('../../utils/validation');

describe('Validation Utils', () => {
  describe('extractWhatsAppMessage', () => {
    test('debe extraer mensaje de texto correctamente', () => {
      const payload = {
        entry: [{
          changes: [{
            value: {
              messages: [{
                from: '5492615551111',
                id: 'wamid.HBgLN...',
                timestamp: '1699999999',
                type: 'text',
                text: {
                  body: 'Cuándo cobro?'
                }
              }]
            }
          }]
        }]
      };

      const result = extractWhatsAppMessage(payload);
      
      expect(result).toEqual({
        waId: '5492615551111',
        messageId: 'wamid.HBgLN...',
        timestamp: '1699999999',
        type: 'text',
        text: 'Cuándo cobro?'
      });
    });

    test('debe extraer mensaje de botón correctamente', () => {
      const payload = {
        entry: [{
          changes: [{
            value: {
              messages: [{
                from: '5492615551111',
                type: 'interactive',
                interactive: {
                  type: 'button_reply',
                  button_reply: {
                    id: 'YES',
                    title: 'Sí'
                  }
                }
              }]
            }
          }]
        }]
      };

      const result = extractWhatsAppMessage(payload);
      
      expect(result).toEqual({
        waId: '5492615551111',
        messageId: null,
        timestamp: null,
        type: 'interactive',
        buttonId: 'YES',
        buttonTitle: 'Sí'
      });
    });

    test('debe retornar null para payload inválido', () => {
      expect(extractWhatsAppMessage({})).toBe(null);
      expect(extractWhatsAppMessage(null)).toBe(null);
      expect(extractWhatsAppMessage({ entry: [] })).toBe(null);
    });

    test('debe retornar null para payload sin mensajes', () => {
      const payload = {
        entry: [{
          changes: [{
            value: {
              messages: []
            }
          }]
        }]
      };

      expect(extractWhatsAppMessage(payload)).toBe(null);
    });
  });

  describe('isValidDni', () => {
    test('debe validar DNI correctos', () => {
      expect(isValidDni('1234567')).toBe(true);
      expect(isValidDni('12345678')).toBe(true);
      expect(isValidDni('123456789')).toBe(true);
    });

    test('debe rechazar DNI incorretos', () => {
      expect(isValidDni('123456')).toBe(false); // Muy corto
      expect(isValidDni('1234567890')).toBe(false); // Muy largo
      expect(isValidDni('12345a78')).toBe(false); // Con letras
      expect(isValidDni('12.345.678')).toBe(false); // Con puntos
      expect(isValidDni('')).toBe(false);
      expect(isValidDni(null)).toBe(false);
      expect(isValidDni(undefined)).toBe(false);
    });
  });

  describe('parseYesNoResponse', () => {
    test('debe reconocer respuestas afirmativas', () => {
      expect(parseYesNoResponse('YES')).toBe(true);
      expect(parseYesNoResponse('SI')).toBe(true);
      expect(parseYesNoResponse('sí')).toBe(true);
      expect(parseYesNoResponse('s')).toBe(true);
      expect(parseYesNoResponse('si')).toBe(true);
      expect(parseYesNoResponse('yes')).toBe(true);
      expect(parseYesNoResponse('y')).toBe(true);
      expect(parseYesNoResponse('  SÍ  ')).toBe(true); // Con espacios
    });

    test('debe reconocer respuestas negativas', () => {
      expect(parseYesNoResponse('NO')).toBe(false);
      expect(parseYesNoResponse('no')).toBe(false);
      expect(parseYesNoResponse('n')).toBe(false);
      expect(parseYesNoResponse('  NO  ')).toBe(false); // Con espacios
    });

    test('debe retornar null para respuestas no reconocidas', () => {
      expect(parseYesNoResponse('maybe')).toBe(null);
      expect(parseYesNoResponse('tal vez')).toBe(null);
      expect(parseYesNoResponse('')).toBe(null);
      expect(parseYesNoResponse(null)).toBe(null);
      expect(parseYesNoResponse(undefined)).toBe(null);
      expect(parseYesNoResponse(123)).toBe(null);
    });
  });
});
