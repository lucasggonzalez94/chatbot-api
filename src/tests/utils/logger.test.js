/**
 * Tests para utilidades de logging
 */

const { maskDni, maskPhone, sanitizeLogData } = require('../../utils/logger');

describe('Logger Utils', () => {
  describe('maskDni', () => {
    test('debe enmascarar DNI correctamente', () => {
      expect(maskDni('12345678')).toBe('*****678');
      expect(maskDni('1234567')).toBe('****567');
      expect(maskDni('123456789')).toBe('******789');
    });

    test('debe manejar casos edge', () => {
      expect(maskDni('')).toBe('N/A');
      expect(maskDni(null)).toBe('N/A');
      expect(maskDni(undefined)).toBe('N/A');
      expect(maskDni('12')).toBe('***');
      expect(maskDni('123')).toBe('123');
    });

    test('debe manejar tipos incorretos', () => {
      expect(maskDni(12345678)).toBe('N/A');
      expect(maskDni({})).toBe('N/A');
      expect(maskDni([])).toBe('N/A');
    });
  });

  describe('maskPhone', () => {
    test('debe enmascarar teléfono correctamente', () => {
      expect(maskPhone('5491123456789')).toBe('*********6789');
      expect(maskPhone('1234')).toBe('1234');
      expect(maskPhone('12345')).toBe('*2345');
    });

    test('debe manejar casos edge', () => {
      expect(maskPhone('')).toBe('N/A');
      expect(maskPhone(null)).toBe('N/A');
      expect(maskPhone(undefined)).toBe('N/A');
      expect(maskPhone('123')).toBe('***');
    });
  });

  describe('sanitizeLogData', () => {
    test('debe sanitizar datos con DNI', () => {
      const data = {
        dni: '12345678',
        name: 'Juan',
        other: 'data'
      };

      const sanitized = sanitizeLogData(data);
      
      expect(sanitized.dni).toBe('*****678');
      expect(sanitized.name).toBe('Juan');
      expect(sanitized.other).toBe('data');
    });

    test('debe sanitizar datos con teléfono', () => {
      const data = {
        phone: '5491123456789',
        message: 'test'
      };

      const sanitized = sanitizeLogData(data);
      
      expect(sanitized.phone).toBe('*********6789');
      expect(sanitized.message).toBe('test');
    });

    test('debe manejar datos no objeto', () => {
      expect(sanitizeLogData(null)).toBe(null);
      expect(sanitizeLogData('string')).toBe('string');
      expect(sanitizeLogData(123)).toBe(123);
    });

    test('debe preservar datos sin campos sensibles', () => {
      const data = { name: 'Juan', age: 30 };
      const sanitized = sanitizeLogData(data);
      
      expect(sanitized).toEqual(data);
    });
  });
});
