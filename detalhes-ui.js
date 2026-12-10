// Janela de detalhes do jogo (trailer, franquia, DLCs, imagens, sobre)
(function(){
const css=`
#modal{position:fixed;inset:0;z-index:100;background:rgba(6,8,11,.78);backdrop-filter:blur(6px);overflow:auto;padding:36px 16px;animation:fade .15s ease}
#modal[hidden]{display:none}
@keyframes fade{from{opacity:0}to{opacity:1}}
.mbox{max-width:1000px;margin:0 auto;background:var(--surface);border:1px solid var(--line);border-radius:20px;overflow:hidden;position:relative;box-shadow:0 30px 80px rgba(0,0,0,.5)}
.mhero{position:relative;padding:28px;display:grid;grid-template-columns:170px 1fr;gap:26px;background-size:cover;background-position:center 30%}
.mhero::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(21,26,33,.72),rgba(21,26,33,.97) 75%)}
.mhero::after{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:var(--c)}
.mhero>*{position:relative}
.mcover{width:170px;aspect-ratio:2/3;object-fit:cover;border-radius:12px;box-shadow:0 12px 34px rgba(0,0,0,.6)}
.mcat{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;color:var(--c);background:color-mix(in srgb,var(--c) 15%,transparent);border-radius:999px;padding:3px 11px;margin-bottom:10px}
.mcat::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--c)}
.mhero h2{font-size:30px;line-height:1.12;margin:0 0 12px;letter-spacing:-.015em}
.mhero .lead{font-size:15.5px;color:var(--soft);margin:14px 0 0;max-width:680px}
.mclose{position:absolute;top:14px;right:14px;z-index:3;background:rgba(0,0,0,.45);border:0;color:#fff;border-radius:50%;width:36px;height:36px;font-size:17px;cursor:pointer}
.mclose:hover{background:rgba(0,0,0,.7)}
.mactions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.mbtn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface2);color:var(--text);border-radius:999px;padding:6px 13px;font-size:13px;cursor:pointer;text-decoration:none}
.mbtn:hover{border-color:#3a4658}
.mbtn.prim{background:var(--c);border-color:var(--c);color:#0d1014;font-weight:600}
.mbtn.on[data-a="z"]{background:var(--good);border-color:var(--good);color:#06180e;font-weight:600}
.mbtn.on[data-a="w"]{background:var(--mid);border-color:var(--mid);color:#1c1503;font-weight:600}
.mbody{padding:4px 28px 32px}
.mbody h3{font-size:16px;margin:30px 0 12px;display:flex;align-items:center;gap:9px;letter-spacing:-.005em}
.mbody h3::before{content:"";width:3px;height:16px;border-radius:3px;background:var(--c)}
.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin-top:22px}
.stat{background:var(--surface2);border-radius:12px;padding:11px 14px}
.stat b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);font-weight:600;margin-bottom:3px}
.stat div{font-size:14px;color:var(--text)}
.stat.big{grid-column:1/-1}
.stat.big div{font-size:15px}
.note{background:color-mix(in srgb,var(--c) 9%,var(--surface2));border-radius:12px;padding:12px 16px;font-size:14.5px;color:var(--soft);margin-top:10px}
.note b{color:var(--text)}
.video{position:relative;aspect-ratio:16/9;background:#000;border-radius:14px;overflow:hidden}
.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.video .thumb{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.video .play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,transparent 50%,rgba(0,0,0,.55));cursor:pointer;border:0;width:100%;color:#fff}
.video .play span{width:74px;height:74px;border-radius:50%;background:rgba(255,255,255,.92);color:#111;display:flex;align-items:center;justify-content:center;font-size:28px;padding-left:5px;box-shadow:0 8px 30px rgba(0,0,0,.4);transition:transform .15s}
.video .play:hover span{transform:scale(1.07)}
.video .vt{position:absolute;left:16px;bottom:12px;right:16px;font-size:13.5px;font-weight:600;text-shadow:0 1px 6px #000;pointer-events:none}
.vlist{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.vlist button{background:transparent;border:1px solid var(--line);color:var(--muted);border-radius:999px;padding:3px 11px;cursor:pointer;font-size:12.5px;max-width:300px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vlist button.on{border-color:var(--c);color:var(--text)}
.vlist a{font-size:12.5px;color:var(--accent);align-self:center;margin-left:4px}
.novid{background:var(--surface2);border-radius:14px;padding:26px;text-align:center;color:var(--muted)}
.fr-ordem{background:color-mix(in srgb,var(--c) 10%,var(--surface2));border-radius:12px;padding:12px 16px;margin-bottom:10px;font-size:14.5px;color:var(--soft)}
.fr-ordem b{color:var(--text)}
.fr{list-style:none;padding:0;margin:0;counter-reset:n;display:grid;gap:6px}
.fr li{counter-increment:n;display:flex;gap:12px;align-items:center;padding:8px 12px 8px 10px;border-radius:12px;background:var(--surface2)}
.fr li::before{content:counter(n);flex:none;width:24px;height:24px;border-radius:50%;background:#2a313d;color:var(--muted);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px}
.fr li.tem::before{background:var(--c);color:#0d1014}
.fr li.atual{box-shadow:0 0 0 1.5px var(--c) inset}
.fr img{width:34px;height:51px;object-fit:cover;border-radius:5px;flex:none}
.fr .ft{flex:1;font-size:14px}.fr .ft small{color:var(--muted);display:block;font-size:12.5px}
.fr .st{font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:999px;white-space:nowrap}
.fr .st.s{background:#1d3a2c;color:#9fe5bd}.fr .st.n{background:#2a2f38;color:var(--muted)}.fr .st.z{background:var(--good);color:#06180e}.fr .st.a{background:var(--c);color:#0d1014}
.fr li.tem{cursor:pointer}.fr li.tem:hover{background:#222935}
.dlcs2{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.dlc2{background:var(--surface2);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.dlc2 img{width:100%;aspect-ratio:460/215;object-fit:cover;display:block}
.dlc2 .db{padding:12px 14px;font-size:14px;color:var(--soft);flex:1}
.dlc2 .dn{font-weight:700;font-size:15px;color:var(--text);margin-bottom:5px}
.dlc2 .dt{display:inline-block;margin-top:9px;font-size:12px;font-weight:600;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);border-radius:999px;padding:2px 9px}
.dlc2 a{font-size:12.5px;color:var(--accent);margin-left:8px}
details.more{margin-top:12px}
details.more summary{cursor:pointer;color:var(--muted);font-size:13.5px}
.dsub{color:var(--muted);font-size:13.5px;margin:14px 0 8px}
details.grp{background:var(--surface2);border-radius:12px;margin:8px 0;padding:0 12px}
details.grp summary{cursor:pointer;padding:11px 2px;font-weight:600;font-size:14.5px;color:var(--text)}
details.grp summary small{color:var(--muted);font-weight:500;margin-left:6px}
.dlcs3{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px;padding-bottom:12px}
.dlc3{display:flex;gap:10px;background:var(--surface);border-radius:10px;overflow:hidden}
.dlc3 .di{flex:none;width:128px}.dlc3 img{width:128px;height:100%;min-height:60px;object-fit:cover;display:block}
.dlc3 .db{padding:8px 10px 8px 0;font-size:13px;color:var(--soft);min-width:0;flex:1}
.dlc3 .dn{font-weight:600;color:var(--text);font-size:13.5px;margin-bottom:3px}
.dlc3 .dd{margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer}
.dlc3 .dd.aberto{-webkit-line-clamp:unset;display:block}
.dlc3 .dm{margin-top:5px;font-size:12px;display:flex;gap:10px;align-items:center}.dlc3 .dm span{color:var(--good);font-weight:600}
.dlc3 .dm a{color:var(--accent)}
.mais-dlc{margin:0 0 12px;background:var(--surface);color:var(--soft);border:0;border-radius:8px;padding:7px 12px;cursor:pointer}
@media(max-width:600px){.dlcs3{grid-template-columns:1fr}.dlc3 .di,.dlc3 img{width:96px}}
.ra-sub{color:var(--muted);font-weight:400;font-size:13px}
.ra-carr,.ra-aviso{color:var(--muted);font-size:14px;padding:10px 0}
.ra-topo{display:flex;gap:12px;align-items:center;background:var(--surface2);border-radius:12px;padding:12px}
.ra-topo img{width:64px;height:64px;border-radius:8px;flex:none}
.ra-topo>div{flex:1;min-width:0}.ra-topo small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}
.ra-topo .ra-site{font-size:12.5px;color:var(--accent);white-space:nowrap}
.ra-barra{height:8px;background:var(--surface);border-radius:99px;overflow:hidden;margin-top:7px}
.ra-barra i{display:block;height:100%;background:linear-gradient(90deg,#f5c542,#ffdd75)}
.ra-conta{font-size:13.5px;color:var(--soft);margin:10px 2px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.ra-link{background:none;border:0;color:var(--accent);cursor:pointer;font-size:13px;padding:0}
.ra-form{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0;font-size:13.5px;color:var(--soft)}
.ra-form span{flex-basis:100%}
.ra-form input{flex:1;min-width:180px;background:var(--surface2);border:1px solid #2c3440;border-radius:8px;color:var(--text);padding:8px 10px}
.ra-form button{background:var(--accent);color:#0d1014;border:0;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer}
.ra-filtro{display:flex;gap:6px;margin:6px 0 10px}
.ra-filtro button{background:var(--surface2);color:var(--soft);border:0;border-radius:99px;padding:5px 12px;cursor:pointer;font-size:13px}
.ra-filtro button.on{background:var(--accent);color:#0d1014;font-weight:700}
.ra-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px;max-height:520px;overflow:auto;padding-right:4px}
.ra-c{display:flex;gap:10px;background:var(--surface2);border-radius:10px;padding:8px;opacity:.75}
.ra-c.ok{opacity:1;box-shadow:inset 0 0 0 1px #f5c54255}
.ra-c img{width:52px;height:52px;border-radius:6px;flex:none}
.ra-c b{display:block;font-size:13.5px;color:var(--text)}.ra-c span{display:block;font-size:12.5px;color:var(--soft)}
.ra-c small{display:block;font-size:11.5px;color:var(--muted);margin-top:3px}.ra-c em{color:#f5c542;font-style:normal;font-weight:600}
.tag.t-plat{background:#26303d;color:#cfe0ff}
.mcover.nome-sem-capa{display:flex;align-items:center;justify-content:center;text-align:center;padding:10px}
.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
.shots img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;cursor:zoom-in;transition:opacity .15s}
.shots img:hover{opacity:.85}
.about{font-size:14.5px;color:var(--soft);line-height:1.6}
.about img{max-width:100%;height:auto;border-radius:8px}
.about h1,.about h2{font-size:16px;color:var(--text)}
.req{font-size:13.5px;color:var(--soft)}.req ul{padding-left:18px}
.steamq{color:var(--muted);font-style:italic;font-size:14px;margin-top:8px}
.hp{display:flex;flex-wrap:wrap;gap:6px 18px}.hp b{display:inline;font-size:14px;text-transform:none;letter-spacing:0;color:var(--text);margin:0}
.nt-media{font-weight:500;font-size:13px;color:var(--muted);margin-left:4px}
.nt-form{background:var(--surface2);border-radius:14px;padding:14px 16px;margin-bottom:12px}
.nt-lbl{font-size:13px;color:var(--muted);margin-bottom:8px}
.nt-esc{display:flex;gap:6px;flex-wrap:wrap}
.nt-esc button{width:38px;height:38px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--soft);font-weight:700;cursor:pointer}
.nt-esc button:hover{border-color:var(--c);color:var(--text)}
.nt-esc button.on{background:var(--c);border-color:var(--c);color:#0d1014}
.nt-form textarea{width:100%;margin-top:10px;background:var(--surface);border:1px solid var(--line);border-radius:10px;color:var(--text);padding:9px 12px;font:inherit;font-size:14px;resize:vertical}
.nt-bts{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
.nt-msg{font-size:13px;color:var(--muted)}
.nt-lista{list-style:none;padding:0;margin:0;display:grid;gap:8px}
.nt-lista li{display:flex;gap:12px;align-items:flex-start;background:var(--surface2);border-radius:12px;padding:10px 12px}
.nt-lista img{width:36px;height:36px;border-radius:50%;flex:none}
.nt-lista div{flex:1;min-width:0}.nt-lista b{font-size:14px}.nt-lista small{color:var(--muted);margin-left:8px;font-size:12px}
.nt-lista p{margin:3px 0 0;font-size:14px;color:var(--soft);overflow-wrap:anywhere}
.nt-n{flex:none;min-width:34px;text-align:center;border-radius:9px;padding:4px 6px;font-weight:800;color:#0d1014}
.nt-n.g{background:var(--good)}.nt-n.m{background:var(--mid)}.nt-n.b{background:var(--bad)}
.nt-vazio{color:var(--muted);font-size:14px}
#zoom{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;cursor:zoom-out}
#zoom img{max-width:95vw;max-height:92vh;border-radius:10px}
@media(max-width:700px){.mhero{grid-template-columns:1fr;padding:22px}.mcover{width:120px}.mhero h2{font-size:24px}.mbody{padding:4px 18px 26px}}
`;
document.head.insertAdjacentHTML('beforeend',`<style>${css}</style>`);
const M=document.getElementById('modal');
const DET={}, FRQ=window.FR||{};
// detalhes do jogo: caprichados vêm do banco do site, os outros vêm da Steam pelo servidor
async function detalhesDe(j){
  const k=j.id; if(DET[k]) return DET[k];
  const url=j.basico?`${(window.CONFIG||{}).api}/jogo/${k}`:`db/detalhes/${k}.json`;
  if(j.basico&&!(window.CONFIG||{}).api) return {};
  try{ const r=await fetch(url); DET[k]=r.ok?await r.json():{}; }catch{ DET[k]={}; }
  return DET[k];
}
const byId=Object.fromEntries(JOGOS.map(j=>[String(j.id),j]));
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
const byNome=Object.fromEntries(JOGOS.map(j=>[norm(j.nome),j]));
const capa=j=>j.cover||j.header;
const online=location.protocol.startsWith('http');
let atual=null;

function player(j,yt,i){
  const busca=`https://www.youtube.com/results?search_query=${encodeURIComponent((j.steam||j.nome)+' trailer')}`;
  if(!yt||!yt.length) return `<div class="novid">Não encontrei o trailer automaticamente.<br><a class="mbtn" style="margin-top:12px" href="${busca}" target="_blank">▶ Procurar no YouTube</a></div>`;
  const v=yt[i];
  return `<div class="video" id="vplayer"><img class="thumb" src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="">
    <button class="play" data-play="${v.id}" title="Assistir"><span>▶</span></button><div class="vt">${esc(v.t)}</div></div>`;
}
function tocar(id){
  if(!online){ window.open('https://www.youtube.com/watch?v='+id,'_blank'); return; }
  document.getElementById('vplayer').innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
}
function franquia(j){
  const f=FRQ[j.serie];
  const vistos=new Set(); const meus=[...JOGOS,...Object.values(window.CATALOGO||{})].filter(x=>{ if(!x.serie||x.serie!==j.serie||vistos.has(String(x.id))) return false; vistos.add(String(x.id)); return true; }).slice(0,60);
  if(!f && meus.length<2) return '';
  const lista=f?f.jogos.map(([t,ano,k,obs])=>({t,ano,obs,g:k?byNome[norm(k)]:null}))
    :meus.sort((a,b)=>a.ord-b.ord).map(g=>({t:g.nome,ano:(g.data.match(/\d{4}/)||[''])[0],obs:'',g}));
  return `<h3>Franquia ${esc(j.serie)} · ordem pra jogar</h3>${f?`<div class="fr-ordem"><b>Por onde começar:</b> ${esc(f.ordem)}</div>`:''}
  <ol class="fr">${lista.map(x=>{const g=x.g, z=g&&store[g.id]==='z', este=g&&g.id===j.id, tem=g&&JOGOS.some(y=>String(y.id)===String(g.id));
    return `<li class="${g?'tem':''} ${este?'atual':''}" ${g&&!este?`data-open="${g.id}"`:''}>${g?`<img src="${capa(g)}" alt="">`:''}<div class="ft">${esc(x.t)}${x.ano?` <span style="color:var(--muted)">· ${x.ano}</span>`:''}${x.obs?`<small>${esc(x.obs)}</small>`:''}</div>
    <span class="st ${este?'a':z?'z':tem?'s':'n'}">${este?'Você está aqui':z?'✓ Zerado':tem?'Você tem':g?'No catálogo':'Não tem'}</span></li>`;}).join('')}</ol>`;
}
const TIPOS_DLC=[
  ['som','🎵 Trilha sonora e extras',/soundtrack|trilha|\bost\b|artbook|art book|wallpaper|digital art|songs of|\bmusic|m[uú]sicas?\b|r[aá]dio|making of|livro de arte/i],
  ['cos','🎨 Visuais e cosméticos',/skin|cosmetic|cosm[eé]tic|paint|pintura|livery|outfit|roupa|costume|traje|\bhats?\b|chap[eé]u|emote|gestos?\b|\bposes?\b|decal|adesivo|sticker|\bflags?\b|bandeira|accessor|acess[oó]rio|tuning|\blook|\bstyle|estilo|theme|\btema|avatar|portrait|retrato|figurine|lights|luzes|horn|buzina|adorno|pingente|pendant|maquiagem|makeup|penteado|hairstyle|camadas|layered|\bvoz\b|voice|cabin|cabine|interior|wheel|\brodas?\b|plush|pel[uú]cia|personaliza/i],
  ['edi','⭐ Edições, upgrades e moedas',/upgrade|deluxe|edition|edi[cç][aã]o|premium|\bgold\b|supporter|apoiador|coins|moedas|currency|\bpoints|pontos|starter|iniciante|booster|\bboost|\bxp\b|bonus|b[oô]nus|pre-?order|pr[eé]-venda|boas-vindas|welcome|ajuda de|bundle|cole[cç][aã]o/i],
  ['exp','🗺️ Expansões e história',/expans|campaign|campanha|story|hist[oó]ria|episode|epis[oó]dio|chapter|cap[ií]tulo|season pass|passe de temporada|new (region|area|world)|nova (regi|[aá]rea)|\bact\b|saga|\bmap\b|\bmapa\b|road trip/i],
  ['cont','🚗 Veículos, personagens, armas e cargas',/vehicle|ve[ií]culo|\btrucks?\b|caminh|car pack|\bcarros?\b|trailer|reboque|chassis|character|personagem|fighter|lutador|\bweapons?\b|\barmas?\b|\bguns?\b|creature|\bdino|mission|miss[aã]o|\btracks?\b|pista|\blevels?\b|\bfases?\b|\bmodes?\b|\bmodo\b|scenario|cen[aá]rio|cargo|carga|machinery|m[aá]quina|monstro|monster|\bpets?\b|equipamento|equipment/i],
];
function tipoDLC(d){
  const nome=d.n.replace(/^.{3,}?(\s[-–—:]\s|:\s)/,'');
  for(const [k,,re] of TIPOS_DLC) if(re.test(nome)) return k;
  const txt=(d.d||'').slice(0,220);
  if(/expans[aã]o d[eo] mapa|novas? (regi|[aá]rea|cidade|pa[ií]s|estado)|explor|map expansion|new (region|area|cities)/i.test(txt)) return 'exp';
  for(const [k,,re] of TIPOS_DLC) if(re.test(txt)) return k;
  return 'out';
}
function cardDLC(s){
  const loja=`https://store.steampowered.com/app/${s.id}`;
  return `<div class="dlc3"><a href="${loja}" target="_blank" class="di"><img loading="lazy" src="${s.img}" alt="" onerror="this.style.visibility='hidden'"></a><div class="db"><div class="dn">${esc(s.n)}</div>${s.d?`<p class="dd" title="Clique pra ler tudo">${esc(s.d)}</p>`:''}<div class="dm">${s.preco?`<span>${esc(s.preco)}</span>`:''}<a href="${loja}" target="_blank">ver na loja ↗</a></div></div></div>`;
}
function dlcs(j,e){
  const steam=(e.dlcs||[]).slice();
  const usados=new Set();
  const cards=(j.dlc||[]).map(d=>{
    const chave=norm(d[0].split(/[\/(,]/)[0]);
    const m=chave.length>4?steam.find(s=>!usados.has(s.id)&&norm(s.n).includes(chave)):null;
    if(m) usados.add(m.id);
    return `<div class="dlc2">${m?`<img loading="lazy" src="${m.img}" alt="">`:''}<div class="db"><div class="dn">${esc(d[0])}</div>${esc(d[1])}<div><span class="dt">⏱ ${esc(d[2])}</span>${m?`<a href="https://store.steampowered.com/app/${m.id}" target="_blank">ver na loja</a>`:''}</div></div></div>`;}).join('');
  const resto=steam.filter(s=>!usados.has(s.id));
  if(!cards&&!resto.length) return '';
  const grupos={}; for(const s of resto)(grupos[tipoDLC(s)]??=[]).push(s);
  window._dlcGrupos=grupos;
  const nomes=Object.fromEntries(TIPOS_DLC.map(t=>[t[0],t[1]])); nomes.out='📦 Outros conteúdos'; const ordem=['exp','cont','cos','edi','out','som'].map(k=>[k,nomes[k]]);
  const blocos=ordem.filter(([k])=>grupos[k]).map(([k,t],i)=>{const l=grupos[k];
    const aberto=(!cards&&i===0)||(l.length<=4&&k!=='cos'&&k!=='som');
    return `<details class="grp"${aberto?' open':''}><summary>${t} <small>${l.length}</small></summary><div class="dlcs3">${l.slice(0,60).map(cardDLC).join('')}</div>${l.length>60?`<button class="mais-dlc" data-k="${k}">Mostrar mais ${l.length-60}</button>`:''}</details>`;}).join('');
  return `<h3>DLCs e expansões</h3>${cards?`<p class="dsub">As principais, explicadas:</p><div class="dlcs2">${cards}</div>`:''}
  ${resto.length?`<p class="dsub">${cards?'Todas as outras':'Todas as DLCs'} na Steam (${resto.length}), separadas por tipo. Clique pra abrir:</p>${blocos}`:''}`;
}
document.addEventListener('click',ev=>{
  const p=ev.target.closest('.dlc3 .dd'); if(p){p.classList.toggle('aberto');return;}
  const b=ev.target.closest('.mais-dlc'); if(!b)return;
  const l=(window._dlcGrupos||{})[b.dataset.k]||[];
  b.previousElementSibling.insertAdjacentHTML('beforeend',l.slice(60).map(cardDLC).join('')); b.remove();
});
function limpar(h){
  const d=document.createElement('div'); d.innerHTML=h||'';
  d.querySelectorAll('script,style,iframe,video,source,object').forEach(n=>n.remove());
  d.querySelectorAll('*').forEach(n=>{[...n.attributes].forEach(a=>{if(/^on/i.test(a.name)||a.name==='style')n.removeAttribute(a.name)}); if(n.tagName==='IMG')n.loading='lazy'; if(n.tagName==='A')n.target='_blank';});
  return d.innerHTML;
}
// Trailer da própria Steam (para jogos ainda sem capricho)
function playerSteam(j,tr,i){
  const busca=`https://www.youtube.com/results?search_query=${encodeURIComponent((j.steam||j.nome)+' trailer')}`;
  if(!tr||!tr.length) return `<div class="novid">A Steam não tem trailer desse jogo.<br><a class="mbtn" style="margin-top:12px" href="${busca}" target="_blank">▶ Procurar no YouTube</a></div>`;
  const v=tr[i];
  return `<div class="video" id="vplayer"><img class="thumb" src="${esc(v.thumb)}" alt="">
    <button class="play" data-steam="${i}" title="Assistir"><span>▶</span></button><div class="vt">${esc(v.t)}</div></div>`;
}
let hlsCarregando=null;
async function tocarSteam(v){
  const box=document.getElementById('vplayer'); if(!box) return;
  box.innerHTML='<video controls autoplay playsinline style="position:absolute;inset:0;width:100%;height:100%;background:#000"></video>';
  const vid=box.querySelector('video');
  if(v.mp4){ vid.src=v.mp4; return; }
  if(vid.canPlayType('application/vnd.apple.mpegurl')){ vid.src=v.hls; return; }
  hlsCarregando=hlsCarregando||new Promise((ok,falha)=>{ const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js'; s.onload=ok; s.onerror=falha; document.head.appendChild(s); });
  try{ await hlsCarregando; const h=new Hls(); h.loadSource(v.hls); h.attachMedia(vid); }
  catch{ box.innerHTML=`<div class="novid">Não consegui tocar o trailer aqui.<br><a class="mbtn" style="margin-top:12px" href="https://store.steampowered.com/app/${atual}" target="_blank">Ver na Steam</a></div>`; }
}
function abrirBasico(j,e){
  const c=CAT[j.cat], st=store[j.id];
  if(e.nome) j.nome=e.nome;
  const ctrl=e.controle==='full'?'Suporte completo':e.controle==='partial'?'Suporte parcial':'Teclado e mouse';
  return `<div class="mbox">
  <button class="mclose" title="Fechar (Esc)">✕</button>
  <div class="mhero" style="background-image:url('${esc((e.shots&&e.shots[0])||e.header||j.header)}')">
    <img class="mcover" src="${esc(j.cover)}" data-id="${j.id}" onerror="capaFalhou(this)" alt="${esc(j.nome)}">
    <div>
      <span class="mcat">${esc(c.nome)}</span>
      <h2>${esc(j.nome)}</h2>
      <div class="tags">${mcTag(e.mc,false)}${e.coop?'<span class="tag">Coop</span>':''}${e.multi?'<span class="tag">Multiplayer</span>':''}${e.ptbr?'<span class="tag">PT-BR</span>':''}${e.gratis?'<span class="tag">Grátis</span>':''}${j.jog!=null?`<span class="tag">🎮 ${jogadas(j.jog)}</span>`:''}</div>
      <p class="lead">${esc(e.desc||'Abrindo a descrição da Steam…')}</p>
      <div class="mactions">
        <a class="mbtn prim" href="steam://run/${j.id}">▶ Jogar na Steam</a>
        <button class="mbtn ${st==='z'?'on':''}" data-a="z" data-id="${j.id}">✓ ${st==='z'?'Zerado':'Marcar zerado'}</button>
        <button class="mbtn ${st==='w'?'on':''}" data-a="w" data-id="${j.id}">★ Quero jogar</button>
        ${j.plataforma&&(window.CONFIG||{}).api?`<button class="mbtn ${temNaColecao(j.id)?'on':''}" data-col="${esc(j.id)}">${temNaColecao(j.id)?'✓ Na minha coleção':'+ Adicionar à minha coleção'}</button>`:''}
        <a class="mbtn" href="https://store.steampowered.com/app/${j.id}" target="_blank">Loja</a>
        <a class="mbtn" href="https://howlongtobeat.com/?q=${encodeURIComponent(j.nome)}" target="_blank">HowLongToBeat</a>
      </div>
    </div>
  </div>
  <div class="mbody">
    <div class="note" style="margin-top:22px"><b>Ainda sem capricho:</b> este jogo já está na fila. Quando o Claude caprichar, aparece aqui o que é o jogo explicado, o estilo, o tempo pra zerar e o que cada DLC adiciona. Por enquanto, o tempo pra zerar dá pra ver no HowLongToBeat.</div>
    <div class="stats">
      <div class="stat"><b>Desenvolvedora</b><div>${esc((e.dev||[]).join(', ')||'—')}</div></div>
      <div class="stat"><b>Publicadora</b><div>${esc((e.pub||[]).join(', ')||'—')}</div></div>
      <div class="stat"><b>Lançamento</b><div>${esc(e.data||'—')}</div></div>
      <div class="stat"><b>Gêneros (Steam)</b><div>${esc((e.generos||[]).join(', ')||'—')}</div></div>
      ${e.achiev?`<div class="stat"><b>Conquistas</b><div>${esc(e.achiev)}</div></div>`:''}
      ${e.controle?`<div class="stat"><b>Controle</b><div>${ctrl}</div></div>`:''}
      ${e.dlcQtd?`<div class="stat"><b>DLCs na Steam</b><div>${esc(e.dlcQtd)}</div></div>`:''}
      ${blocoHorasPor(j)}
    </div>
    <div id="notasbox"></div>
    <h3>Trailer</h3>
    <div id="vbox">${playerSteam(j,e.trailers,0)}</div>
    ${e.trailers&&e.trailers.length>1?`<div class="vlist">${e.trailers.map((v,i)=>`<button data-sv="${i}" class="${i?'':'on'}" title="${esc(v.t)}">${esc(v.t)}</button>`).join('')}</div>`:''}
    ${franquia(j)}
    ${e.shots&&e.shots.length?`<h3>Imagens</h3><div class="shots">${e.shots.map(s=>`<img loading="lazy" src="${esc(s)}" data-zoom="${esc(s)}" alt="">`).join('')}</div>`:''}
    ${e.about?`<h3>Sobre o jogo <span style="color:var(--muted);font-weight:400;font-size:13px">(texto oficial da Steam)</span></h3><div class="about">${limpar(e.about)}</div>`:''}
    ${e.req?`<details class="more"><summary>💻 Requisitos mínimos (PC)</summary><div class="req">${limpar(e.req)}</div></details>`:''}
  </div></div>`;
}
// jogo da biblioteca ou do catálogo (o catálogo só é baixado quando alguém abre um jogo dele)
async function acharJogo(id){
  id=String(id); if(byId[id]) return byId[id];
  if(!/^[a-z0-9]+-/.test(id)) return null;
  const cat=await carregarCatalogo(); const b=cat[id]||(window.BANCO||{})[id]; if(!b) return null;
  byId[id]=prepararJogo({...b}); return byId[id];
}
async function abrir(id,push=true){
  const j=await acharJogo(id); if(!j) return; atual=j.id;
  const c=CAT[j.cat];
  M.style.setProperty('--c',c.cor);
  if(!DET[j.id]){ M.innerHTML=`<div class="mbox"><button class="mclose" title="Fechar (Esc)">✕</button><div class="empty">Carregando ${esc(j.nome)}…</div></div>`; M.hidden=false; document.body.style.overflow='hidden'; }
  if(push) history.pushState({j:j.id},'','#jogo-'+j.id);
  const e=await detalhesDe(j);
  if(atual!==j.id) return;
  if(j.basico){
    M.innerHTML=abrirBasico(j,e); M._tr=e.trailers; M._j=j;
    M.hidden=false; document.body.style.overflow='hidden'; M.scrollTop=0; montarNotas(j); return;
  }
  const st=store[j.id];
  const ctrl=e.controle==='full'?'Suporte completo':e.controle==='partial'?'Suporte parcial':'Teclado e mouse';
  M.style.setProperty('--c',c.cor);
  M.innerHTML=`<div class="mbox">
  <button class="mclose" title="Fechar (Esc)">✕</button>
  <div class="mhero" style="background-image:url('${esc((e.shots&&e.shots[0])||j.header||'')}')">
    ${capa(j)?`<img class="mcover" src="${esc(capa(j))}" alt="">`:`<div class="mcover nome-sem-capa">${esc(j.nome)}</div>`}
    <div>
      <span class="mcat">${esc(c.nome)}</span>
      <h2>${esc(j.nome)}</h2>
      <div class="tags">${j.plataforma?`<span class="tag t-plat">🎮 ${esc(PLAT[j.plataforma])}</span>`:''}<span class="tag t-${j.porte}">${j.porte}</span>${mcTag(j.mc,j.mcAprox)}${j.coop?'<span class="tag">Coop</span>':''}${j.multi?'<span class="tag">Multiplayer</span>':''}${j.ptbr?'<span class="tag">PT-BR</span>':''}${j.gratis?'<span class="tag">Grátis</span>':''}</div>
      <p class="lead">${esc(j.oque)}</p>
      <div class="mactions">
        ${j.plataforma?'':`<a class="mbtn prim" href="steam://run/${j.id}">▶ Jogar na Steam</a>`}
        <button class="mbtn ${st==='z'?'on':''}" data-a="z" data-id="${j.id}">✓ ${st==='z'?'Zerado':'Marcar zerado'}</button>
        <button class="mbtn ${st==='w'?'on':''}" data-a="w" data-id="${j.id}">★ Quero jogar</button>
        ${j.plataforma&&(window.CONFIG||{}).api?`<button class="mbtn ${temNaColecao(j.id)?'on':''}" data-col="${esc(j.id)}">${temNaColecao(j.id)?'✓ Na minha coleção':'+ Adicionar à minha coleção'}</button>`:''}
        ${j.plataforma?'':`<a class="mbtn" href="https://store.steampowered.com/app/${j.id}" target="_blank">Loja</a>`}
        <a class="mbtn" href="https://howlongtobeat.com/?q=${encodeURIComponent(j.steam||j.nome)}" target="_blank">HowLongToBeat</a>
      </div>
    </div>
  </div>
  <div class="mbody">
    <div class="stats">
      <div class="stat big"><b>⏱ Tempo pra zerar</b><div>${esc(j.horas)}</div></div>
      <div class="stat"><b>Desenvolvedora</b><div>${esc(j.dev.join(', ')||'—')}</div></div>
      <div class="stat"><b>Publicadora</b><div>${esc(j.pub.join(', ')||'—')}</div></div>
      <div class="stat"><b>Lançamento</b><div>${esc(j.data||'—')}</div></div>
      <div class="stat"><b>Gêneros${j.plataforma?'':' (Steam)'}</b><div>${esc(j.generos.join(', ')||'—')}</div></div>
      ${j.plataforma?`<div class="stat"><b>Plataforma</b><div>${esc(PLAT[j.plataforma])}</div></div>${e.jogadores?`<div class="stat"><b>Jogadores</b><div>${esc(e.jogadores==='1'?'1 (solo)':'até '+e.jogadores)}</div></div>`:''}`:''}
      ${e.achiev?`<div class="stat"><b>Conquistas</b><div>${e.achiev}</div></div>`:''}
      ${e.controle?`<div class="stat"><b>Controle</b><div>${ctrl}</div></div>`:''}
      ${blocoHorasPor(j)}
    </div>
    ${j.obs?`<div class="note"><b>Bom saber:</b> ${esc(j.obs)}</div>`:''}
    <div id="notasbox"></div>
    <h3>Trailer</h3>
    <div id="vbox">${e.yt&&e.yt.length||j.plataforma||!(window.CONFIG||{}).api?player(j,e.yt,0):'<div class="novid">Procurando o trailer…</div>'}</div>
    ${e.yt&&e.yt.length>1?`<div class="vlist">${e.yt.map((v,i)=>`<button data-v="${i}" class="${i?'':'on'}" title="${esc(v.t)}">${esc(v.t)}</button>`).join('')}<a href="https://www.youtube.com/results?search_query=${encodeURIComponent((j.steam||j.nome)+' trailer')}" target="_blank">mais no YouTube ↗</a></div>`:''}
    ${j.plataforma?'<div id="rabox"></div>':''}
    ${franquia(j)}
    ${dlcs(j,e)}
    ${e.shots&&e.shots.length?`<h3>Imagens</h3><div class="shots">${e.shots.map(s=>`<img loading="lazy" src="${esc(s)}" data-zoom="${esc(s)}" alt="">`).join('')}</div>`:''}
    ${e.about?`<h3>Sobre o jogo <span style="color:var(--muted);font-weight:400;font-size:13px">(${j.plataforma?(e.aboutFonte?'da '+esc(e.aboutFonte):'texto original, em inglês'):'texto oficial da Steam'})</span></h3><div class="about">${limpar(e.about)}</div>`:j.desc?`<h3>Sobre o jogo</h3><p class="steamq">“${esc(j.desc)}”</p>`:''}
    ${e.req?`<details class="more"><summary>💻 Requisitos mínimos (PC)</summary><div class="req">${limpar(e.req)}</div></details>`:''}
  </div></div>`;
  M._yt=e.yt; M._j=j;
  M.hidden=false; document.body.style.overflow='hidden'; M.scrollTop=0;
  montarNotas(j);
  if(j.plataforma) montarRA(j);
  // sem trailer do YouTube: usa o trailer da própria Steam
  if(!j.plataforma&&!(e.yt&&e.yt.length)&&(window.CONFIG||{}).api){
    try{ const r=await fetch(`${CONFIG.api}/jogo/${j.id}`); const d=r.ok?await r.json():{};
      if(atual!==j.id) return; M._tr=d.trailers; M._j=j; const vb=document.getElementById('vbox'); if(vb) vb.innerHTML=playerSteam(j,d.trailers,0);
    }catch{ const vb=document.getElementById('vbox'); if(vb) vb.innerHTML=player(j,[],0); }
  }
}
// ---------- Conquistas do RetroAchievements (jogos de console) ----------
const RA_LOCAL='biblioteca-ra', RA_CACHE={}; let raOutro=false, raFiltro='todas';
const raLocal=()=>{ try{ return localStorage.getItem(RA_LOCAL)||''; }catch{ return ''; } };
function raMeu(){ return (EU&&EU.ra)||raLocal()||''; }
function raAlvo(){ // de quem mostrar o progresso: do perfil que está aberto, ou o seu
  const meu=raMeu(), doPerfil=PERFIL&&PERFIL.ra&&!(EU&&EU.id===PERFIL.id)?PERFIL.ra:'';
  if(doPerfil&&!raOutro) return {u:doPerfil,de:PERFIL.nome,meu:false,temMeu:!!meu&&meu.toLowerCase()!==doPerfil.toLowerCase()};
  if(meu) return {u:meu,de:'você',meu:true,temOutro:!!doPerfil};
  return null;
}
async function montarRA(j){
  const box=document.getElementById('rabox'); if(!box) return;
  if(!CFG.api){ box.innerHTML=''; return; }
  const alvo=raAlvo();
  box.innerHTML=`<h3>🏆 Conquistas <span class="ra-sub">(RetroAchievements)</span></h3><div class="ra-carr">Buscando conquistas…</div>`;
  const q=new URLSearchParams({plat:j.plataforma,titulo:j.raTitulo||j.nome.replace(/\s*\([^)]*\)/g,'')});
  if(j.ra) q.set('id',j.ra); if(alvo) q.set('u',alvo.u);
  const k=q.toString(); let d=RA_CACHE[k];
  if(!d){ try{ d=await getJSON(`${CFG.api}/ra/jogo?${k}`); RA_CACHE[k]=d; }catch(e){ d={erro:e.dados?.msg||'Não consegui falar com o RetroAchievements agora.'}; } }
  if(atual!==j.id||!document.getElementById('rabox')) return;
  box.innerHTML=`<h3>🏆 Conquistas <span class="ra-sub">(RetroAchievements)</span></h3>${raCorpo(j,d,alvo)}`;
}
function raCorpo(j,d,alvo){
  if(d.erro) return `<div class="ra-aviso">${esc(d.erro)}</div>`;
  if(d.semConquistas) return `<div class="ra-aviso">${esc(d.motivo)}</div>`;
  const tem=d.usuario&&d.feitas!=null, pct=tem&&d.total?Math.round(d.feitas/d.total*100):0;
  const conta=alvo?`<div class="ra-conta">Progresso de <b>${esc(alvo.de==='você'?alvo.u+' (você)':alvo.de+' ('+alvo.u+')')}</b>
      ${alvo.temMeu?'<button class="ra-link" data-ra="meu">ver o meu</button>':''}${alvo.temOutro?`<button class="ra-link" data-ra="perfil">ver o de ${esc(PERFIL.nome)}</button>`:''}
      ${alvo.meu?'<button class="ra-link" data-ra="trocar">trocar usuário</button>':''}</div>`
    :`<form class="ra-form"><span>Conecte seu RetroAchievements pra ver quais você já fez:</span><input name="u" placeholder="seu usuário do RetroAchievements" maxlength="32" autocomplete="off" required><button>Conectar</button></form>`;
  const lista=d.conquistas.filter(a=>raFiltro==='todas'||(raFiltro==='feitas'?a.ganho:!a.ganho));
  return `<div class="ra-topo">${d.jogo.icone?`<img src="${esc(d.jogo.icone)}" alt="">`:''}<div><b>${esc(d.jogo.titulo)}</b><small>${esc(d.jogo.console||'')} · ${d.total} conquistas · ${d.pontos} pontos</small>
    ${tem?`<div class="ra-barra"><i style="width:${pct}%"></i></div><small><b>${d.feitas} de ${d.total}</b> feitas (${pct}%)${d.feitasHard?` · ${d.feitasHard} no modo hardcore`:''}</small>`:''}</div>
    <a class="ra-site" href="https://retroachievements.org/game/${d.jogo.id}" target="_blank">ver no site ↗</a></div>
  ${conta}
  ${tem?`<div class="ra-filtro">${[['todas','Todas'],['feitas','✓ Feitas'],['faltam','Faltam']].map(([v,t])=>`<button class="${raFiltro===v?'on':''}" data-raf="${v}">${t}</button>`).join('')}</div>`:''}
  <div class="ra-lista">${lista.map(a=>`<div class="ra-c ${a.ganho?'ok':''}"><img loading="lazy" src="https://media.retroachievements.org/Badge/${esc(a.b)}${a.ganho||!tem?'':'_lock'}.png" alt="">
    <div><b>${esc(a.t)}</b><span>${esc(a.d)}</span><small>${a.p} pts${a.raro!=null?` · ${a.raro}% dos jogadores têm`:''}${a.ganho?` · <em>✓ feita em ${esc(a.ganho.slice(0,10).split('-').reverse().join('/'))}${a.hard?' (hardcore)':''}</em>`:''}</small></div></div>`).join('')||'<div class="ra-aviso">Nada aqui.</div>'}</div>`;
}
M.addEventListener('click',async ev=>{
  const f=ev.target.closest('[data-raf]'); if(f){ raFiltro=f.dataset.raf; return montarRA(M._j); }
  const b=ev.target.closest('[data-ra]'); if(!b) return;
  if(b.dataset.ra==='meu'){ raOutro=true; return montarRA(M._j); }
  if(b.dataset.ra==='perfil'){ raOutro=false; return montarRA(M._j); }
  if(b.dataset.ra==='trocar'){ try{ localStorage.removeItem(RA_LOCAL); }catch{} if(EU&&EU.ra){ await getJSON(`${CFG.api}/ra/conta`,{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({usuario:''})}).catch(()=>{}); EU.ra=null; } raOutro=true; return montarRA(M._j); }
});
M.addEventListener('submit',async ev=>{
  const fm=ev.target.closest('.ra-form'); if(!fm) return; ev.preventDefault();
  const u=fm.u.value.trim(); if(!/^[A-Za-z0-9_]{2,32}$/.test(u)){ fm.u.setCustomValidity('Só letras, números e _'); fm.u.reportValidity(); fm.u.setCustomValidity(''); return; }
  fm.querySelector('button').disabled=true;
  if(EU){ // logado com a Steam: fica salvo na conta (os amigos veem seu progresso)
    try{ const r=await getJSON(`${CFG.api}/ra/conta`,{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({usuario:u})}); EU.ra=r.ra; if(PERFIL&&PERFIL.id===EU.id) PERFIL.ra=r.ra; }
    catch(e){ fm.querySelector('button').disabled=false; fm.insertAdjacentHTML('beforeend',`<div class="ra-aviso">${esc(e.dados?.msg||'Não deu certo. Tenta de novo.')}</div>`); return; }
  } else { try{ localStorage.setItem(RA_LOCAL,u); }catch{} }
  raOutro=true; montarRA(M._j);
});
function fechar(push=true){ atual=null; M.hidden=true; M.innerHTML=''; document.body.style.overflow=''; if(push&&location.hash.startsWith('#jogo-')) history.pushState({},'',location.pathname+location.search); }
window.reabrirJogo=async()=>{ if(atual&&!M.hidden){ const y=M.scrollTop; await abrir(atual,false); M.scrollTop=y; } };
M.addEventListener('click',ev=>{
  if(ev.target===M||ev.target.closest('.mclose')) return fechar();
  const p=ev.target.closest('[data-play]'); if(p) return tocar(p.dataset.play);
  const ps=ev.target.closest('[data-steam]'); if(ps) return tocarSteam(M._tr[+ps.dataset.steam]);
  const sv=ev.target.closest('[data-sv]'); if(sv){ document.getElementById('vbox').innerHTML=playerSteam(M._j,M._tr,+sv.dataset.sv); M.querySelectorAll('.vlist button').forEach(b=>b.classList.toggle('on',b===sv)); tocarSteam(M._tr[+sv.dataset.sv]); return; }
  const v=ev.target.closest('[data-v]'); if(v){ document.getElementById('vbox').innerHTML=player(M._j,M._yt,+v.dataset.v); M.querySelectorAll('.vlist button').forEach(b=>b.classList.toggle('on',b===v)); tocar(M._yt[+v.dataset.v].id); return; }
  const o=ev.target.closest('[data-open]'); if(o) return abrir(o.dataset.open);
  const z=ev.target.closest('[data-zoom]'); if(z){ document.body.insertAdjacentHTML('beforeend',`<div id="zoom"><img src="${z.dataset.zoom}"></div>`); document.getElementById('zoom').onclick=function(){this.remove()}; return; }
});
// botões zerado/quero jogar dentro da janela
M.addEventListener('click',ev=>{ const b=ev.target.closest('.mbtn[data-a]'); if(!b) return; if(marcar(b.dataset.id,b.dataset.a)){ render(); window.reabrirJogo(); } });
document.addEventListener('keydown',ev=>{ if(ev.key==='Escape'){ const z=document.getElementById('zoom'); if(z) z.remove(); else if(!M.hidden) fechar(); }});
document.getElementById('main').addEventListener('click',ev=>{
  if(ev.target.closest('a,button')) return;
  const c=ev.target.closest('.card'); if(c) abrir(c.id.slice(1));
});
window.addEventListener('popstate',()=>{ const m=location.hash.match(/^#jogo-([\w-]+)/); if(m) abrir(m[1],false); else fechar(false); });
const m0=location.hash.match(/^#jogo-([\w-]+)/); if(m0) abrir(m0[1],false);
})();
