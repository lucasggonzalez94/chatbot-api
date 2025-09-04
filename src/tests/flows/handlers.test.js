/**
 * Tests para los manejadores del FSM conversacional
 */

const { processMessage } = require('../../flows/handlers');
const sessionService = require('../../services/session.service');
const whatsAppService = require('../../services/wa.service');
const calendarAdapter = require('../../services/calendar.adapter');

// Mocks
jest.mock('../../services/session.service');
jest.mock('../../services/wa.service');
jest.mock('../../services/calendar.adapter');

describe('Flow Handlers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('processMessage', () => {
    test('debe iniciar conversación con mensaje trigger', async () => {
      const messageData = {
        waId: '5492615551111',
        type: 'text',
        text: 'Cuándo cobro?'
      };

      sessionService.getSession.mockResolvedValue(null);
      sessionService.setSession.mockResolvedValue();
      whatsAppService.sendText.mockResolvedValue();

      await processMessage(messageData);

      expect(sessionService.setSession).toHaveBeenCalledWith(
        expect.objectContaining({
          waId: '5492615551111',
          state: 'ASK_DNI',
          dni: null,
          superaMinimo: null
        })
      );

      expect(whatsAppService.sendText).toHaveBeenCalledWith(
        '5492615551111',
        expect.stringContaining('DNI')
      );
    });

    test('debe manejar entrada de DNI válido', async () => {
      const messageData = {
        waId: '5492615551111',
        type: 'text',
        text: '12345678'
      };

      const existingSession = {
        waId: '5492615551111',
        state: 'ASK_DNI',
        dni: null,
        superaMinimo: null,
        lastActivity: Date.now()
      };

      sessionService.getSession.mockResolvedValue(existingSession);
      sessionService.setSession.mockResolvedValue();
      whatsAppService.sendYesNo.mockResolvedValue();

      await processMessage(messageData);

      expect(sessionService.setSession).toHaveBeenCalledWith(
        expect.objectContaining({
          dni: '12345678',
          state: 'ASK_MINIMO'
        })
      );

      expect(whatsAppService.sendYesNo).toHaveBeenCalledWith(
        '5492615551111',
        expect.stringContaining('haber mínimo')
      );
    });

    test('debe manejar DNI inválido', async () => {
      const messageData = {
        waId: '5492615551111',
        type: 'text',
        text: '123' // DNI muy corto
      };

      const existingSession = {
        waId: '5492615551111',
        state: 'ASK_DNI',
        dni: null,
        superaMinimo: null,
        lastActivity: Date.now()
      };

      sessionService.getSession.mockResolvedValue(existingSession);
      whatsAppService.sendText.mockResolvedValue();

      await processMessage(messageData);

      expect(whatsAppService.sendText).toHaveBeenCalledWith(
        '5492615551111',
        expect.stringContaining('entre 7 y 9 dígitos')
      );

      expect(sessionService.setSession).not.toHaveBeenCalled();
    });

    test('debe manejar respuesta de botón "Sí"', async () => {
      const messageData = {
        waId: '5492615551111',
        type: 'interactive',
        buttonId: 'YES'
      };

      const existingSession = {
        waId: '5492615551111',
        state: 'ASK_MINIMO',
        dni: '12345678',
        superaMinimo: null,
        lastActivity: Date.now()
      };

      sessionService.getSession.mockResolvedValue(existingSession);
      sessionService.setSession.mockResolvedValue();
      sessionService.clearSession.mockResolvedValue();
      whatsAppService.sendText.mockResolvedValue();
      calendarAdapter.getPayDateFromApi.mockResolvedValue({
        date: '15/09/2024',
        monthLabel: 'septiembre de 2024'
      });

      await processMessage(messageData);

      expect(calendarAdapter.getPayDateFromApi).toHaveBeenCalledWith('12345678', true);
      
      expect(whatsAppService.sendText).toHaveBeenCalledWith(
        '5492615551111',
        expect.stringContaining('15/09/2024')
      );

      expect(sessionService.clearSession).toHaveBeenCalledWith('5492615551111');
    });

    test('debe manejar respuesta de botón "No"', async () => {
      const messageData = {
        waId: '5492615551111',
        type: 'interactive',
        buttonId: 'NO'
      };

      const existingSession = {
        waId: '5492615551111',
        state: 'ASK_MINIMO',
        dni: '12345678',
        superaMinimo: null,
        lastActivity: Date.now()
      };

      sessionService.getSession.mockResolvedValue(existingSession);
      sessionService.setSession.mockResolvedValue();
      sessionService.clearSession.mockResolvedValue();
      whatsAppService.sendText.mockResolvedValue();
      calendarAdapter.getPayDateFromApi.mockResolvedValue({
        date: '10/09/2024',
        monthLabel: 'septiembre de 2024'
      });

      await processMessage(messageData);

      expect(calendarAdapter.getPayDateFromApi).toHaveBeenCalledWith('12345678', false);
    });

    test('debe manejar error de API de calendario', async () => {
      const messageData = {
        waId: '5492615551111',
        type: 'interactive',
        buttonId: 'YES'
      };

      const existingSession = {
        waId: '5492615551111',
        state: 'ASK_MINIMO',
        dni: '12345678',
        superaMinimo: null,
        lastActivity: Date.now()
      };

      sessionService.getSession.mockResolvedValue(existingSession);
      sessionService.setSession.mockResolvedValue();
      sessionService.clearSession.mockResolvedValue();
      whatsAppService.sendText.mockResolvedValue();
      calendarAdapter.getPayDateFromApi.mockResolvedValue({
        date: null,
        monthLabel: 'septiembre de 2024'
      });

      await processMessage(messageData);

      expect(whatsAppService.sendText).toHaveBeenCalledWith(
        '5492615551111',
        expect.stringContaining('No encontré información')
      );
    });

    test('debe ignorar mensaje fuera de contexto sin sesión', async () => {
      const messageData = {
        waId: '5492615551111',
        type: 'text',
        text: 'Hola'
      };

      sessionService.getSession.mockResolvedValue(null);

      await processMessage(messageData);

      expect(sessionService.setSession).not.toHaveBeenCalled();
      expect(whatsAppService.sendText).not.toHaveBeenCalled();
    });
  });
});
