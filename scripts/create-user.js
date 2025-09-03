/**
 * Script para crear usuarios de prueba con credenciales cifradas
 * Uso: node scripts/create-user.js
 */

require('dotenv').config();
const { saveUserCredentials } = require('../src/utils/supabase');
const { generateEncryptionKey } = require('../src/utils/encryption');

/**
 * Crea un usuario de prueba con credenciales para EDEMSA
 */
async function createTestUser() {
  try {
    console.log('🔧 Creando usuario de prueba para EDEMSA...');

    // Datos del usuario de prueba
    const userId = 'test-user-edemsa';
    const source = 'edemsa';
    
    // Credenciales de prueba (reemplazar con credenciales reales para testing)
    const credentials = {
      username: 'usuario_prueba',
      password: 'contraseña_prueba',
      additionalData: {
        numeroCliente: '123456789',
        tipoServicio: 'residencial'
      }
    };

    // Guardar credenciales cifradas en Supabase
    const result = await saveUserCredentials(userId, source, credentials);
    
    if (result) {
      console.log('✅ Usuario creado exitosamente!');
      console.log(`📋 UserID: ${userId}`);
      console.log(`🏢 Source: ${source}`);
      console.log(`👤 Username: ${credentials.username}`);
      console.log('\n🧪 Ahora puedes probar con este curl:');
      console.log(`curl -X POST http://localhost:3000/consulta \\`);
      console.log(`  -H "Content-Type: application/json" \\`);
      console.log(`  -d '{"source": "edemsa", "userId": "${userId}"}'`);
    }

  } catch (error) {
    console.error('❌ Error al crear usuario:', error.message);
    
    if (error.message.includes('SUPABASE_URL')) {
      console.log('\n💡 Asegúrate de que las variables de entorno estén configuradas:');
      console.log('- SUPABASE_URL');
      console.log('- SUPABASE_ANON_KEY');
      console.log('- ENCRYPTION_KEY');
    }
  }
}

/**
 * Crea múltiples usuarios de prueba
 */
async function createMultipleTestUsers() {
  const users = [
    {
      userId: 'user-edemsa-001',
      source: 'edemsa',
      credentials: {
        username: 'cliente001',
        password: 'pass123',
        additionalData: { numeroCliente: '001234567' }
      }
    },
    {
      userId: 'user-edemsa-002', 
      source: 'edemsa',
      credentials: {
        username: 'cliente002',
        password: 'pass456',
        additionalData: { numeroCliente: '002345678' }
      }
    }
  ];

  console.log('🔧 Creando múltiples usuarios de prueba...\n');

  for (const user of users) {
    try {
      await saveUserCredentials(user.userId, user.source, user.credentials);
      console.log(`✅ Usuario ${user.userId} creado para ${user.source.toUpperCase()}`);
    } catch (error) {
      console.error(`❌ Error creando ${user.userId}:`, error.message);
    }
  }

  console.log('\n🧪 Comandos curl para probar:');
  users.forEach(user => {
    console.log(`curl -X POST http://localhost:3000/consulta -H "Content-Type: application/json" -d '{"source": "${user.source}", "userId": "${user.userId}"}'`);
  });
}

/**
 * Función para generar nueva clave de cifrado
 */
function generateNewEncryptionKey() {
  console.log('🔐 Nueva clave de cifrado generada:');
  console.log(generateEncryptionKey());
  console.log('\n💡 Copia esta clave a tu archivo .env como ENCRYPTION_KEY');
}

// Ejecutar según argumentos de línea de comandos
const args = process.argv.slice(2);

if (args.includes('--multiple')) {
  createMultipleTestUsers();
} else if (args.includes('--generate-key')) {
  generateNewEncryptionKey();
} else {
  createTestUser();
}

module.exports = {
  createTestUser,
  createMultipleTestUsers,
  generateNewEncryptionKey
};
