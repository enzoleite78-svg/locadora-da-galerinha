CREATE TABLE IF NOT EXISTS fila (appid INTEGER PRIMARY KEY, nome TEXT, pessoas INTEGER NOT NULL DEFAULT 1, entrou TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS perfis (hash TEXT PRIMARY KEY, visto TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS usuarios (steamid TEXT PRIMARY KEY, nome TEXT, avatar TEXT, atualizado TEXT, ra TEXT);
CREATE TABLE IF NOT EXISTS notas (steamid TEXT NOT NULL, appid INTEGER NOT NULL, nota INTEGER NOT NULL, texto TEXT, data TEXT NOT NULL, PRIMARY KEY (steamid, appid));
CREATE INDEX IF NOT EXISTS notas_appid ON notas (appid);
-- usuário do RetroAchievements ligado à conta (opcional)
-- ALTER TABLE usuarios ADD COLUMN ra TEXT;
-- contas do site (usuário e senha), coleção de jogos de console e marcas de cada conta
CREATE TABLE IF NOT EXISTS senhas (id TEXT PRIMARY KEY, hash TEXT NOT NULL, sal TEXT NOT NULL, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tentativas (chave TEXT PRIMARY KEY, n INTEGER NOT NULL, desde TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS colecao (conta TEXT NOT NULL, jogo TEXT NOT NULL, quando TEXT NOT NULL, PRIMARY KEY (conta, jogo));
CREATE TABLE IF NOT EXISTS marcas (conta TEXT NOT NULL, jogo TEXT NOT NULL, marca TEXT NOT NULL, PRIMARY KEY (conta, jogo));
