/**
 * Tests para el adapter del calendario de ANSES
 */

const calendarAdapter = require('../../services/calendar.adapter');

// Mock de undici
jest.mock('undici', () => ({
  request: jest.fn()
}));

const { request } = require('undici');

describe('CalendarAdapter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CALENDAR_API_URL = 'http://localhost:3000';
  });

  describe('getPayDateFromApi', () => {
    test('debe obtener fecha correctamente con respuesta exitosa', async () => {
      const mockResponse = {
        data: {
          paymentDate: '15/09/2024',
          month: 'septiembre de 2024'
        }
      };

      request.mockResolvedValue({
        statusCode: 200,
        body: {
          json: jest.fn().mockResolvedValue(mockResponse)
        }
      });

      const result = await calendarAdapter.getPayDateFromApi('12345678', true);

      expect(result).toEqual({
        date: '15/09/2024',
        monthLabel: 'septiembre de 2024'
      });

      expect(request).toHaveBeenCalledWith('http://localhost:3000/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          source: 'anses',
          dni: '12345678',
          benefitType: 'supera_minimo'
        }),
        timeout: 10000
      });
    });

    test('debe manejar respuesta con benefitType minimo', async () => {
      const mockResponse = {
        data: {
          fecha: '10/09/2024'
        }
      };

      request.mockResolvedValue({
        statusCode: 200,
        body: {
          json: jest.fn().mockResolvedValue(mockResponse)
        }
      });

      const result = await calendarAdapter.getPayDateFromApi('12345678', false);

      expect(request).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({
            source: 'anses',
            dni: '12345678',
            benefitType: 'minimo'
          })
        })
      );
    });

    test('debe manejar error de API', async () => {
      request.mockResolvedValue({
        statusCode: 500,
        body: {
          json: jest.fn().mockResolvedValue({ error: 'Internal server error' })
        }
      });

      const result = await calendarAdapter.getPayDateFromApi('12345678', true);

      expect(result).toEqual({
        date: null,
        monthLabel: 'mes actual'
      });
    });

    test('debe manejar timeout/error de red', async () => {
      request.mockRejectedValue(new Error('Network timeout'));

      const result = await calendarAdapter.getPayDateFromApi('12345678', true);

      expect(result).toEqual({
        date: null,
        monthLabel: 'mes actual'
      });
    });

    test('debe extraer fecha de diferentes estructuras de respuesta', async () => {
      const testCases = [
        {
          response: { paymentDate: '20/09/2024' },
          expected: '20/09/2024'
        },
        {
          response: { fecha: '25/09/2024' },
          expected: '25/09/2024'
        },
        {
          response: { data: { paymentDate: '30/09/2024' } },
          expected: '30/09/2024'
        }
      ];

      for (const testCase of testCases) {
        request.mockResolvedValue({
          statusCode: 200,
          body: {
            json: jest.fn().mockResolvedValue(testCase.response)
          }
        });

        const result = await calendarAdapter.getPayDateFromApi('12345678', true);
        expect(result.date).toBe(testCase.expected);
      }
    });
  });

  describe('extractPayDate', () => {
    test('debe extraer fecha de diferentes formatos', () => {
      const testCases = [
        { input: { data: { paymentDate: '15/09/2024' } }, expected: '15/09/2024' },
        { input: { fecha: '20/09/2024' }, expected: '20/09/2024' },
        { input: { paymentDate: '25/09/2024' }, expected: '25/09/2024' },
        { input: {}, expected: null }
      ];

      testCases.forEach(testCase => {
        const result = calendarAdapter.extractPayDate(testCase.input);
        expect(result).toBe(testCase.expected);
      });
    });
  });

  describe('formatDate', () => {
    test('debe formatear fechas correctamente', () => {
      expect(calendarAdapter.formatDate('15/09/2024')).toBe('15/09/2024');
      expect(calendarAdapter.formatDate('2024-09-15')).toBe('15/09/2024');
      expect(calendarAdapter.formatDate(new Date('2024-09-15'))).toBe('15/09/2024');
      expect(calendarAdapter.formatDate(null)).toBe(null);
      expect(calendarAdapter.formatDate('invalid')).toBe(null);
    });
  });

  describe('getConfigStatus', () => {
    test('debe retornar estado de configuración', () => {
      const status = calendarAdapter.getConfigStatus();
      
      expect(status).toEqual({
        baseUrl: 'http://localhost:3000',
        timeout: 10000,
        isConfigured: true
      });
    });
  });
});
