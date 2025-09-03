const crypto = require('crypto');

/**
 * Utilidad para cifrado y descifrado de datos sensibles usando AES-256-GCM
 * Proporciona autenticación e integridad de los datos cifrados
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16; // Para GCM, se recomienda 96 bits (12 bytes), pero usamos 16 para compatibilidad
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Deriva una clave de cifrado a partir de la clave maestra y un salt
 * @param {string} masterKey - Clave maestra desde variables de entorno
 * @param {Buffer} salt - Salt para derivación de clave
 * @returns {Buffer} Clave derivada
 */
function deriveKey(masterKey, salt) {
  return crypto.pbkdf2Sync(masterKey, salt, 100000, KEY_LENGTH, 'sha512');
}

/**
 * Cifra un texto plano usando AES-256-GCM
 * @param {string} text - Texto a cifrar
 * @returns {string} Texto cifrado en formato base64 con salt, IV y tag incluidos
 */
function encrypt(text) {
  try {
    if (!process.env.ENCRYPTION_KEY) {
      throw new Error('ENCRYPTION_KEY no está configurada en las variables de entorno');
    }

    if (!text || typeof text !== 'string') {
      throw new Error('El texto a cifrar debe ser una cadena no vacía');
    }

    // Generar salt e IV aleatorios
    const salt = crypto.randomBytes(SALT_LENGTH);
    const iv = crypto.randomBytes(IV_LENGTH);
    
    // Derivar clave de cifrado
    const key = deriveKey(process.env.ENCRYPTION_KEY, salt);
    
    // Crear cipher
    const cipher = crypto.createCipher(ALGORITHM, key);
    cipher.setAAD(salt); // Usar salt como datos adicionales autenticados
    
    // Cifrar
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Obtener tag de autenticación
    const tag = cipher.getAuthTag();
    
    // Combinar salt + iv + tag + datos cifrados
    const combined = Buffer.concat([
      salt,
      iv,
      tag,
      Buffer.from(encrypted, 'hex')
    ]);
    
    return combined.toString('base64');
  } catch (error) {
    throw new Error(`Error al cifrar: ${error.message}`);
  }
}

/**
 * Descifra un texto cifrado usando AES-256-GCM
 * @param {string} encryptedData - Datos cifrados en formato base64
 * @returns {string} Texto descifrado
 */
function decrypt(encryptedData) {
  try {
    if (!process.env.ENCRYPTION_KEY) {
      throw new Error('ENCRYPTION_KEY no está configurada en las variables de entorno');
    }

    if (!encryptedData || typeof encryptedData !== 'string') {
      throw new Error('Los datos cifrados deben ser una cadena no vacía');
    }

    // Convertir de base64 a buffer
    const combined = Buffer.from(encryptedData, 'base64');
    
    // Extraer componentes
    const salt = combined.subarray(0, SALT_LENGTH);
    const iv = combined.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const tag = combined.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + TAG_LENGTH);
    const encrypted = combined.subarray(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);
    
    // Derivar clave de descifrado
    const key = deriveKey(process.env.ENCRYPTION_KEY, salt);
    
    // Crear decipher
    const decipher = crypto.createDecipher(ALGORITHM, key);
    decipher.setAuthTag(tag);
    decipher.setAAD(salt);
    
    // Descifrar
    let decrypted = decipher.update(encrypted, null, 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    throw new Error(`Error al descifrar: ${error.message}`);
  }
}

/**
 * Genera una clave de cifrado segura para usar como ENCRYPTION_KEY
 * @returns {string} Clave de 32 caracteres en hexadecimal
 */
function generateEncryptionKey() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  encrypt,
  decrypt,
  generateEncryptionKey
};
