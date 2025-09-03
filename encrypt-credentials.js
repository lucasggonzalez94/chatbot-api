require('dotenv').config();
const { encrypt } = require('./src/utils/encryption');

const username = 'usuario_prueba';
const password = 'contraseña_prueba';

console.log('🔐 Credenciales cifradas:');
console.log('Username cifrado:', encrypt(username));
console.log('Password cifrado:', encrypt(password));
console.log('\n📋 Datos para insertar en Supabase:');
console.log(`user_id: test-user-123`);
console.log(`source: edemsa`);
console.log(`username: ${encrypt(username)}`);
console.log(`password: ${encrypt(password)}`);
