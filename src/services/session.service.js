/**
 * Servicio de gestión de sesiones con soporte para Redis y fallback en memoria
 */

const { logger } = require('../utils/logger');

/**
 * Store en memoria como fallback
 */
class MemorySessionStore {
  constructor() {
    this.sessions = new Map();
    this.cleanupInterval = null;
    this.startCleanup();
  }

  /**
   * Obtiene una sesión
   * @param {string} waId - ID de WhatsApp
   * @returns {Promise<object|null>} Sesión o null
   */
  async getSession(waId) {
    const session = this.sessions.get(waId);
    
    if (!session) {
      return null;
    }

    // Verificar expiración
    const TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
    if (Date.now() - session.lastActivity > TTL_MS) {
      this.sessions.delete(waId);
      return null;
    }

    return session;
  }

  /**
   * Guarda una sesión
   * @param {object} session - Sesión a guardar
   * @returns {Promise<void>}
   */
  async setSession(session) {
    this.sessions.set(session.waId, {
      ...session,
      lastActivity: Date.now()
    });
  }

  /**
   * Elimina una sesión
   * @param {string} waId - ID de WhatsApp
   * @returns {Promise<void>}
   */
  async clearSession(waId) {
    this.sessions.delete(waId);
  }

  /**
   * Inicia limpieza automática de sesiones expiradas
   */
  startCleanup() {
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredSessions();
    }, 60 * 60 * 1000); // Cada hora
  }

  /**
   * Limpia sesiones expiradas
   */
  cleanupExpiredSessions() {
    const TTL_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();
    
    for (const [waId, session] of this.sessions.entries()) {
      if (now - session.lastActivity > TTL_MS) {
        this.sessions.delete(waId);
        logger.debug('Sesión expirada eliminada', { waId });
      }
    }
  }

  /**
   * Detiene la limpieza automática
   */
  stopCleanup() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

/**
 * Store con Redis usando Upstash
 */
class RedisSessionStore {
  constructor() {
    this.redis = null;
    this.initRedis();
  }

  /**
   * Inicializa conexión a Redis
   */
  async initRedis() {
    try {
      const { Redis } = require('@upstash/redis');
      
      this.redis = new Redis({
        url: process.env.REDIS_URL,
        token: process.env.REDIS_TOKEN,
      });

      // Test de conexión
      await this.redis.ping();
      logger.info('Conexión a Redis establecida');
      
    } catch (error) {
      logger.error('Error conectando a Redis', error);
      this.redis = null;
    }
  }

  /**
   * Obtiene una sesión
   * @param {string} waId - ID de WhatsApp
   * @returns {Promise<object|null>} Sesión o null
   */
  async getSession(waId) {
    if (!this.redis) {
      return null;
    }

    try {
      const sessionData = await this.redis.get(`session:${waId}`);
      return sessionData ? JSON.parse(sessionData) : null;
    } catch (error) {
      logger.error('Error obteniendo sesión de Redis', error, { waId });
      return null;
    }
  }

  /**
   * Guarda una sesión
   * @param {object} session - Sesión a guardar
   * @returns {Promise<void>}
   */
  async setSession(session) {
    if (!this.redis) {
      return;
    }

    try {
      const sessionWithActivity = {
        ...session,
        lastActivity: Date.now()
      };

      await this.redis.setex(
        `session:${session.waId}`,
        24 * 60 * 60, // TTL de 24 horas
        JSON.stringify(sessionWithActivity)
      );
    } catch (error) {
      logger.error('Error guardando sesión en Redis', error, { waId: session.waId });
    }
  }

  /**
   * Elimina una sesión
   * @param {string} waId - ID de WhatsApp
   * @returns {Promise<void>}
   */
  async clearSession(waId) {
    if (!this.redis) {
      return;
    }

    try {
      await this.redis.del(`session:${waId}`);
    } catch (error) {
      logger.error('Error eliminando sesión de Redis', error, { waId });
    }
  }
}

/**
 * Servicio principal de sesiones con fallback automático
 */
class SessionService {
  constructor() {
    this.redisStore = null;
    this.memoryStore = new MemorySessionStore();
    this.initStores();
  }

  /**
   * Inicializa los stores de sesiones
   */
  async initStores() {
    // Intentar usar Redis si está configurado
    if (process.env.REDIS_URL && process.env.REDIS_TOKEN) {
      try {
        this.redisStore = new RedisSessionStore();
        await this.redisStore.initRedis();
        logger.info('SessionService inicializado con Redis');
      } catch (error) {
        logger.warn('No se pudo inicializar Redis, usando memoria', error);
        this.redisStore = null;
      }
    } else {
      logger.info('SessionService inicializado solo con memoria (Redis no configurado)');
    }
  }

  /**
   * Obtiene el store activo (Redis o memoria)
   * @returns {object} Store activo
   */
  getActiveStore() {
    return this.redisStore && this.redisStore.redis ? this.redisStore : this.memoryStore;
  }

  /**
   * Obtiene una sesión
   * @param {string} waId - ID de WhatsApp
   * @returns {Promise<object|null>} Sesión o null
   */
  async getSession(waId) {
    const store = this.getActiveStore();
    return await store.getSession(waId);
  }

  /**
   * Guarda una sesión
   * @param {object} session - Sesión a guardar
   * @returns {Promise<void>}
   */
  async setSession(session) {
    const store = this.getActiveStore();
    await store.setSession(session);
  }

  /**
   * Elimina una sesión
   * @param {string} waId - ID de WhatsApp
   * @returns {Promise<void>}
   */
  async clearSession(waId) {
    const store = this.getActiveStore();
    await store.clearSession(waId);
  }

  /**
   * Cierra el servicio y limpia recursos
   */
  close() {
    if (this.memoryStore) {
      this.memoryStore.stopCleanup();
    }
  }
}

// Instancia singleton
const sessionService = new SessionService();

module.exports = sessionService;
