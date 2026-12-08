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

## Publicar o porteiro (uma vez)

Rodar dentro de `servidor/`:
`npx wrangler login`, `npx wrangler d1 create biblioteca-fila` (colocar o id no wrangler.toml),
`npx wrangler d1 execute biblioteca-fila --remote --file=schema.sql`,
`npx wrangler secret put STEAM_KEY`, `npx wrangler secret put ADMIN`, `npx wrangler secret put SESSAO` (texto aleatório longo, assina o login) e `npx wrangler deploy`.
Depois, colocar o endereço em `config.js` (`api`).

## Ao mudar app.js, detalhes-ui.js ou config.js

Aumente o número `?v=` em `index.html` (config.js e app.js) e em `app.js` (detalhes-ui.js). Assim o navegador das pessoas pega a versão nova na hora.
