# Locadora da Galerinha (biblioteca de jogos)

Site: https://enzoleite78-svg.github.io/locadora-da-galerinha/
Mostra a biblioteca da Steam de qualquer perfil público (`?perfil=link-ou-nome`), organizada por estilo de jogo.

## Como funciona

- **Banco dos caprichados** (`db/`): jogos com texto escrito à mão (o que é o jogo, estilo, tempo pra zerar, DLCs).
  - `db/jogos.json`: dados de cada jogo, com o appid da Steam como chave.
  - `db/detalhes/<appid>.json`: sobre, imagens, trailers do YouTube, DLCs da Steam e requisitos.
  - `db/categorias.json`: os estilos. `db/franquias.json`: franquias e a ordem pra jogar.
  - `db/indice.json`: lista dos appids caprichados, usada pelo servidor.
  - `db/minha-biblioteca.json`: lista salva do dono, usada se a Steam não responder.
  - `db/apelidos.json`: `{ "appid que a Steam devolve": appid do banco }`, pra quando o mesmo jogo tem dois ids.
- **Porteiro** (`servidor/`, um Cloudflare Worker): guarda a chave da Steam, lê bibliotecas, entrega dados básicos
  (`/jogo/<appid>`) e mantém a **fila** dos jogos ainda sem capricho (banco D1). A fila guarda só o jogo e quantas pessoas o têm.
- **Entrar com a Steam e notas:** login pelo OpenID da Steam (`/login`), notas de 1 a 10 com comentário curto (`/nota`, `/notas`), média da galera (`/notas/medias`). Ficam no D1 nas tabelas `usuarios` e `notas`.
- **Contas com usuário e senha (grátis):** `POST /conta/criar` e `/conta/entrar` (`{login, senha, nome}`), `/conta/senha`, `/conta/nome`.
  O id fica `u_<usuario>` e o perfil abre com `?perfil=u_<usuario>` (ou `@usuario`). A senha vira PBKDF2 (100 mil voltas, sal próprio) na tabela `senhas`;
  limites contra abuso na tabela `tentativas` (5 contas por dia por IP, 8 senhas erradas a cada 15 min).
  Coleção de consoles de cada conta (Steam ou senha) na tabela `colecao` (`GET /colecao?perfil=`, `POST /colecao {jogo, tem}`),
  e as marcas zerado/quero jogar na tabela `marcas` (`POST /marca`). `GET /meus` devolve a coleção de quem está logado.
- **Jogos em comum:** `?comum=perfil1,perfil2,...` (até 5) mostra só os jogos que todos têm.
- Jogos fora do banco aparecem no estilo "Ainda sem capricho", com trailer, imagens e descrição da própria Steam.

## Caprichar nos jogos da fila (passo a passo pro Claude)

O pedido é algo como: "capricha nos jogos que não foram caprichados".

1. `node ferramentas/puxar-fila.mjs 40` puxa até 40 jogos da fila, mais pedidos primeiro.
   Gera `ferramentas/trabalho/resumo.md` pra ler e `pendentes.json` com os dados.
2. Ler o resumo e escrever `ferramentas/trabalho/caprichos.json`, em português do Brasil, explícito e no mesmo tom dos jogos que já existem:
   ```json
   {
     "1086940": {
       "cat": "rpgaberto",
       "porte": "AAA",
       "oque": "O que é o jogo, explicado pra quem nunca ouviu falar (1-2 frases).",
       "horas": "História ~75h · Com secundárias: ~120h · 100%: ~170h",
       "obs": "Dica útil: coop, se tem PT-BR, se vale a pena, de que jogo parece...",
       "dlc": [["Nome da DLC", "O que ela adiciona e como muda o jogo", "~10h"]],
       "serie": "Nome da franquia (igual ao usado em db/franquias.json) ou vazio"
     }
   }
   ```
   - `cat` é um id de `db/categorias.json`. `porte` é `AAA`, `AA` ou `Indie`.
   - Jogos sem fim: `"horas": "Sem fim (multiplayer). ..."`. Apps que não são jogos: `cat` = `software`.
   - Só DLCs que mudam o jogo (expansões, campanhas). Cosméticos e trilhas sonoras ficam de fora.
   - Se não tiver nota no Metacritic, dá pra pôr `"mc": 80` (aparece como aproximada).
   - Se o jogo for de uma franquia, atualizar também `db/franquias.json`, onde o 3º campo é o nome do jogo no banco.
3. `node ferramentas/gravar.mjs --teste` só confere. Depois, `node ferramentas/gravar.mjs` grava no banco,
   publica no GitHub e tira os jogos da fila.

Os segredos (endereço do porteiro e senha da fila) ficam fora do repositório, em `Documentos\BibliotecaJogos\segredos.json`.

O `puxar-fila` já baixa a descrição e o preço de cada DLC da Steam. No site elas aparecem separadas por tipo
(expansões, veículos/personagens, cosméticos, edições, trilhas). Pra completar jogos antigos: `node ferramentas/dlcs.mjs`
(pode parar e rodar de novo, continua de onde parou).

## Jogos de console (PS2, PSP, Wii, Wii U...)

Vêm da coleção do Boxshelf (frontend de emuladores). Ficam no mesmo banco, com id tipo `psp-god-of-war-ghost-of-sparta`
e o campo `plataforma` (`psx ps2 ps3 psp vita nes snes n64 gc wii wiiu nsw nsw2 gb gbc gba nds n3ds x360`). A coleção de cada pessoa fica no
porteiro (tabela `colecao`); `db/consoles/<steamid>.json` é só reserva pra quando o porteiro não responde.

1. `node ferramentas/importar-boxshelf.mjs "D:\...\Boxshelf\data\library-cache.json"` gera `ferramentas/trabalho/consoles.json`
   (capa, trailer, imagens e texto do LaunchBox de cada jogo).
2. Escrever o capricho em `ferramentas/trabalho/caprichos-consoles.json` (mesmos campos dos jogos da Steam; só os ids que
   estão ali entram, então é ali que se pula repetido e lixo). Pode sobrescrever `nome`, `data` (AAAA-MM-DD), `dev`, `pub`.
   Se o RetroAchievements achar o jogo errado, ponha `"ra": <id do jogo no RA>` direto no `db/jogos.json`.
3. `node ferramentas/gravar-consoles.mjs [steamid]` grava banco, detalhes, capas (600px) e a coleção. Depois é só commitar.

## Catálogo de consoles da Nintendo (907 jogos)

Jogos que qualquer pessoa pode adicionar na coleção, sem aparecer todos de uma vez: ficam em `db/catalogo.json`
(carregado só quando alguém abre "🎮 Catálogo de consoles"), com detalhes em `db/detalhes/<id>.json` e capas em `capas/`.
Plataformas novas: `nes snes gb gbc nsw nsw2`, além das que já existiam.

1. `node ferramentas/catalogo-lista.mjs` lê `ferramentas/trabalho/lista_jogos_nintendo.txt` e gera `catalogo-lista.json`.
2. `catalogo-libretro.mjs` (capas e imagens do libretro-thumbnails), `catalogo-wikidata.mjs` (acha a página de cada jogo),
   `catalogo-wiki.mjs` (resumo, empresa, data, gêneros) e `catalogo-raw.mjs` (nota do Metacritic e capa da Wikipedia). Todos retomam de onde pararam;
   a Wikipedia limita pedidos, então eles esperam sozinhos.
3. O capricho escrito à mão fica em `ferramentas/trabalho/cap-nin/<plataforma>.txt`
   (`slug|estilo|porte|horas|flags c/m|série|o que é|observação`). `aplicar-melhorias.mjs` troca textos usando `cap-melhor-*.txt`.
4. `node ferramentas/gravar-catalogo.mjs` grava catálogo, detalhes e capas (pula quem já está no banco com o mesmo nome e console).
5. `node ferramentas/catalogo-trailers.mjs` busca trailers no YouTube.

## RetroAchievements

O porteiro busca as conquistas (`/ra/jogo?plat=&titulo=&u=`) com a chave do RA, que fica só no servidor:
`npx wrangler secret put RA_KEY` (a chave fica em retroachievements.org → Settings → Keys, "Web API Key").
Quem entrou com a Steam salva o usuário do RA na conta (`POST /ra/conta`), aí os amigos veem o progresso dessa pessoa.
Sem login, o usuário fica só no navegador.

## Publicar o porteiro (uma vez)

Rodar dentro de `servidor/`:
`npx wrangler login`, `npx wrangler d1 create biblioteca-fila` (colocar o id no wrangler.toml),
`npx wrangler d1 execute biblioteca-fila --remote --file=schema.sql` (banco antigo: `ALTER TABLE usuarios ADD COLUMN ra TEXT`; o schema usa `CREATE TABLE IF NOT EXISTS`, então dá pra rodar de novo quando surgir tabela nova),
`npx wrangler secret put STEAM_KEY`, `npx wrangler secret put ADMIN`, `npx wrangler secret put SESSAO` (texto aleatório longo, assina o login) e `npx wrangler deploy`.
Depois, colocar o endereço em `config.js` (`api`).

## Ao mudar app.js, detalhes-ui.js ou config.js

Aumente o número `?v=` em `index.html` (config.js e app.js) e em `app.js` (detalhes-ui.js). Assim o navegador das pessoas pega a versão nova na hora.
