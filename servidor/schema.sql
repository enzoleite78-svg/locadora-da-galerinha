CREATE TABLE IF NOT EXISTS fila (appid INTEGER PRIMARY KEY, nome TEXT, pessoas INTEGER NOT NULL DEFAULT 1, entrou TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS perfis (hash TEXT PRIMARY KEY, visto TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usuarios (steamid TEXT PRIMARY KEY, nome TEXT, avatar TEXT, atualizado TEXT, ra TEXT);
CREATE TABLE IF NOT EXISTS notas (steamid TEXT NOT NULL, appid INTEGER NOT NULL, nota INTEGER NOT NULL, texto TEXT, data TEXT NOT NULL, PRIMARY KEY (steamid, appid));
CREATE INDEX IF NOT EXISTS notas_appid ON notas (appid);
-- usuário do RetroAchievements ligado à conta (opcional)
-- ALTER TABLE usuarios ADD COLUMN ra TEXT;
