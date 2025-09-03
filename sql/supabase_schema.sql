-- Schema para Supabase: tabla de credenciales de usuarios
-- Ejecutar este script en el editor SQL de Supabase

-- Crear tabla para almacenar credenciales cifradas
CREATE TABLE IF NOT EXISTS user_credentials (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL,
    source VARCHAR(50) NOT NULL,
    username TEXT NOT NULL,
    password TEXT NOT NULL,
    additional_data TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraint para evitar duplicados por usuario y servicio
    UNIQUE(user_id, source)
);

-- Crear índices para mejorar performance
CREATE INDEX IF NOT EXISTS idx_user_credentials_user_id ON user_credentials(user_id);
CREATE INDEX IF NOT EXISTS idx_user_credentials_source ON user_credentials(source);
CREATE INDEX IF NOT EXISTS idx_user_credentials_user_source ON user_credentials(user_id, source);

-- Habilitar Row Level Security (RLS)
ALTER TABLE user_credentials ENABLE ROW LEVEL SECURITY;

-- Política de seguridad: los usuarios solo pueden acceder a sus propias credenciales
-- Nota: Ajustar según el sistema de autenticación implementado
CREATE POLICY "Users can only access their own credentials" ON user_credentials
    FOR ALL USING (auth.uid()::text = user_id);

-- Función para actualizar automáticamente updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger para actualizar updated_at automáticamente
CREATE TRIGGER update_user_credentials_updated_at 
    BEFORE UPDATE ON user_credentials 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Comentarios para documentación
COMMENT ON TABLE user_credentials IS 'Almacena credenciales cifradas de usuarios para diferentes servicios';
COMMENT ON COLUMN user_credentials.user_id IS 'Identificador único del usuario';
COMMENT ON COLUMN user_credentials.source IS 'Nombre del servicio (edemsa, aysam, atm, etc.)';
COMMENT ON COLUMN user_credentials.username IS 'Nombre de usuario cifrado';
COMMENT ON COLUMN user_credentials.password IS 'Contraseña cifrada';
COMMENT ON COLUMN user_credentials.additional_data IS 'Datos adicionales cifrados en formato JSON';
