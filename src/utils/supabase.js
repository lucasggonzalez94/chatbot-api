const { createClient } = require('@supabase/supabase-js');
const { decrypt } = require('./encryption');

/**
 * Cliente de Supabase para gestión de credenciales de usuarios
 * Maneja la conexión y operaciones CRUD con la base de datos
 */

let supabaseClient = null;

/**
 * Inicializa el cliente de Supabase
 * @returns {Object} Cliente de Supabase configurado
 */
function initSupabase() {
  if (!supabaseClient) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Variables de entorno de Supabase no configuradas correctamente');
    }

    supabaseClient = createClient(supabaseUrl, supabaseKey);
  }
  
  return supabaseClient;
}

/**
 * Obtiene las credenciales cifradas de un usuario para un servicio específico
 * @param {string} userId - ID del usuario
 * @param {string} source - Nombre del servicio (edemsa, aysam, atm, etc.)
 * @returns {Object} Credenciales descifradas del usuario
 */
async function getUserCredentials(userId, source) {
  try {
    const supabase = initSupabase();
    
    const { data, error } = await supabase
      .from('user_credentials')
      .select('username, password, additional_data')
      .eq('user_id', userId)
      .eq('source', source.toLowerCase())
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No se encontraron credenciales
        const customError = new Error(`No se encontraron credenciales para el usuario ${userId} en el servicio ${source}`);
        customError.code = 'ERROR_CREDENTIALS_NOT_FOUND';
        customError.statusCode = 404;
        throw customError;
      }
      throw error;
    }

    // Descifrar credenciales
    const credentials = {
      username: decrypt(data.username),
      password: decrypt(data.password)
    };

    // Descifrar datos adicionales si existen
    if (data.additional_data) {
      try {
        credentials.additionalData = JSON.parse(decrypt(data.additional_data));
      } catch (parseError) {
        console.warn('Error al parsear datos adicionales:', parseError.message);
        credentials.additionalData = {};
      }
    }

    return credentials;
  } catch (error) {
    if (error.code) {
      throw error; // Re-lanzar errores personalizados
    }
    
    const customError = new Error(`Error al obtener credenciales: ${error.message}`);
    customError.code = 'ERROR_DATABASE_CONNECTION';
    customError.statusCode = 500;
    throw customError;
  }
}

/**
 * Guarda o actualiza las credenciales cifradas de un usuario
 * @param {string} userId - ID del usuario
 * @param {string} source - Nombre del servicio
 * @param {Object} credentials - Credenciales a guardar
 * @param {string} credentials.username - Nombre de usuario
 * @param {string} credentials.password - Contraseña
 * @param {Object} [credentials.additionalData] - Datos adicionales opcionales
 * @returns {boolean} true si se guardaron correctamente
 */
async function saveUserCredentials(userId, source, credentials) {
  try {
    const supabase = initSupabase();
    const { encrypt } = require('./encryption');

    const encryptedData = {
      user_id: userId,
      source: source.toLowerCase(),
      username: encrypt(credentials.username),
      password: encrypt(credentials.password),
      updated_at: new Date().toISOString()
    };

    // Cifrar datos adicionales si existen
    if (credentials.additionalData) {
      encryptedData.additional_data = encrypt(JSON.stringify(credentials.additionalData));
    }

    const { error } = await supabase
      .from('user_credentials')
      .upsert(encryptedData, { 
        onConflict: 'user_id,source',
        returning: 'minimal'
      });

    if (error) {
      throw error;
    }

    return true;
  } catch (error) {
    const customError = new Error(`Error al guardar credenciales: ${error.message}`);
    customError.code = 'ERROR_SAVE_CREDENTIALS';
    customError.statusCode = 500;
    throw customError;
  }
}

/**
 * Verifica la conexión con Supabase
 * @returns {boolean} true si la conexión es exitosa
 */
async function testConnection() {
  try {
    const supabase = initSupabase();
    const { data, error } = await supabase
      .from('user_credentials')
      .select('count', { count: 'exact', head: true });

    if (error) {
      throw error;
    }

    return true;
  } catch (error) {
    console.error('Error de conexión con Supabase:', error.message);
    return false;
  }
}

module.exports = {
  getUserCredentials,
  saveUserCredentials,
  testConnection,
  initSupabase
};
