// Biblioteca de jogos: carrega o banco de jogos caprichados e a biblioteca da Steam do perfil
const $=s=>document.querySelector(s);
const CFG=window.CONFIG||{};
const _qs=new URLSearchParams(location.search);
const perfilPedido=_qs.get('perfil'), comumPedido=_qs.get('comum');
// Plataformas dos jogos de console (os da Steam não têm 'plataforma')
const PLAT={psx:'PS1',ps2:'PS2',ps3:'PS3',psp:'PSP',vita:'PS Vita',n64:'Nintendo 64',gc:'GameCube',wii:'Wii',wiiu:'Wii U',nds:'Nintendo DS',n3ds:'Nintendo 3DS',gba:'Game Boy Advance',x360:'Xbox 360'};
const PLAT_ORD=['ps2','ps3','psp','vita','psx','wii','wiiu','gc','n64','nds','n3ds','gba','x360'];
let SUB='Minha biblioteca', MEDIAS={}, NOTAS_PERFIL={}, PERFIL=null, COMUM=null, EU=null;
// Sessão do "Entrar com a Steam": o servidor devolve um token no endereço (#entrou=...)
const SESS='biblioteca-sessao'; let sessao=null; const loginFalhou=location.hash==='#login-falhou';
{ const m=location.hash.match(/^#entrou=([\w-]+\.[\w-]+)$/);
  try{ if(m) localStorage.setItem(SESS,m[1]); sessao=localStorage.getItem(SESS); }catch{ sessao=m?m[1]:null; }
  if(m||loginFalhou) history.replaceState(null,'',location.pathname+location.search); }
const auth=()=>sessao?{Authorization:'Bearer '+sessao}:{};
async function carregarEu(){
  if(!sessao) return;
  try{ EU=await getJSON(CFG.api+'/eu',{headers:auth()}); }
  catch(e){ EU=null; sessao=null; try{ localStorage.removeItem(SESS); }catch{} }
}
function sair(){ sessao=null; EU=null; try{ localStorage.removeItem(SESS); }catch{} mostrarConta(); if(window.reabrirJogo) window.reabrirJogo(); }
const linkLogin=()=>`${CFG.api}/login?de=${encodeURIComponent(location.href.split('#')[0])}`;
function mostrarConta(){
  const c=$('#conta'); if(!CFG.api){ c.hidden=true; return; } c.hidden=false;
  c.innerHTML=EU?`<img src="${esc(EU.avatar)}" alt=""><span>${esc(EU.nome)}</span><button type="button" id="sair" title="Sair">Sair</button>`
    :`<a href="${esc(linkLogin())}">Entrar com a Steam</a>`;
  const b=$('#sair'); if(b) b.onclick=sair;
}
let chaveMarcas='biblioteca-marcas', store={};
function lerMarcas(){ try{ store=JSON.parse(localStorage.getItem(chaveMarcas)||'{}')||{}; }catch{ store={}; } }
const save=()=>{ try{ localStorage.setItem(chaveMarcas,JSON.stringify(store)); }catch{} };

// Cor de cada estilo de jogo
const CORES={crime:'#f2705c',rpgaberto:'#b794f6',aventura:'#f5a54a',tiro:'#ff8a4c',souls:'#a8b3c4',horror:'#e5484d',narrativa:'#e58fd6',puzzle:'#3dd6e0',indie:'#f78fb3',metroid:'#8f9cff',plataforma:'#5fb0ff',rogue:'#ff6f91',arpg:'#d9a441',surv3d:'#8fd14f',sandbox2d:'#b6e05a',fazenda:'#4fd18b',rpgindie:'#d6a4ff',estrategia:'#f2c94c',simtrab:'#4cc3f0',simcorrida:'#2fa8e0',arcade:'#4f8df7',drift:'#7b7ff2',coopterror:'#d94a6a',party:'#ffd166',online:'#ff5d73',luta:'#ff4d4d',mmo:'#9b7bff',lego:'#f7d23e',casual:'#3fd1b0',software:'#7d8796',rpgturno:'#e7a6ff',novo:'#8b95a5'};
let CATS=[], CAT={}, JOGOS=[], AO_VIVO=false, F=[], DONO=true;
const on=new Set(); let catSel=null;

const semAcento=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function horasNum(h){ if(!h) return null; if(/^sem fim|^—/i.test(h.trim())) return Infinity; const m=h.match(/(\d+(?:[.,]\d+)?)/); return m?parseFloat(m[1].replace(',','.')):null; }
function horasCurto(h){ if(!h) return '—'; if(/^sem fim/i.test(h.trim())) return '∞ Sem fim'; const m=h.match(/~?\d+(?:[–-]\d+)?h\+?/); return m?m[0]:(h.includes('?')?'?':'—'); }
const jogadas=min=>!min?'nunca jogado':min<60?`${min} min jogados`:`${Math.round(min/60)}h jogadas`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CDN=id=>`https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${id}`;
function capaFalhou(img){
  const id=img.dataset.id;
  if(/^\d+$/.test(id)&&img.src.includes('library_600x900')&&!img.dataset.tentou){ img.dataset.tentou=1; img.classList.add('wide'); img.src=`${CDN(id)}/header.jpg`; return; }
  img.replaceWith(Object.assign(document.createElement('div'),{className:'nome-sem-capa',textContent:img.alt||'Sem capa'}));
}

async function getJSON(u,opt){
  const r=await fetch(u,opt);
  if(!r.ok){ const e=new Error('HTTP '+r.status); e.dados=await r.json().catch(()=>null); throw e; }
  return r.json();
}

function basico(g){
  return {id:g.id,nome:g.n||`Jogo ${g.id}`,steam:g.n||'',pasta:'',cat:'novo',porte:'',oque:'',horas:'',obs:'',dlc:[],serie:'',mc:null,mcAprox:false,
    dev:[],pub:[],data:'',ord:0,desc:'',generos:[],coop:false,multi:false,ptbr:false,gratis:false,
    cover:`${CDN(g.id)}/library_600x900.jpg`,header:`${CDN(g.id)}/header.jpg`,basico:true};
}

async function carregar(){
  $('#main').innerHTML='<div class="empty">Carregando biblioteca…</div>';
  const [cats,banco,fr,apelidos]=await Promise.all([
    getJSON('db/categorias.json'),getJSON('db/jogos.json'),getJSON('db/franquias.json'),getJSON('db/apelidos.json').catch(()=>({}))]);
  window.FR=fr;
  CATS=[...cats,['novo','Ainda sem capricho','Jogos que entraram agora. Já têm trailer, imagens e a descrição da Steam; o texto explicando o jogo chega quando o Claude caprichar.']];
  CAT=Object.fromEntries(CATS.map((c,i)=>[c[0],{nome:c[1],desc:c[2],ord:i,cor:CORES[c[0]]||'#888'}]));

  let lista=null, perfil=null; const avisos=[];
  if(loginFalhou) avisos.push({erro:true,t:'Não deu pra entrar com a Steam. Tenta de novo.'});
  if(CFG.api){
    const [, medias]=await Promise.all([carregarEu(), getJSON(`${CFG.api}/notas/medias`).catch(()=>({}))]);
    MEDIAS=medias||{};
  }
  if(comumPedido){
    if(await carregarComum(banco,apelidos,avisos)){ return montar(fr,avisos); }
  }
  if(CFG.api && (perfilPedido||CFG.dono)){
    try{
      const d=await getJSON(`${CFG.api}/biblioteca?perfil=${encodeURIComponent(perfilPedido||CFG.dono)}`);
      lista=d.jogos; perfil=d.perfil; AO_VIVO=true;
    }catch(e){
      const msg=e.dados?.msg||'Não consegui falar com a Steam agora.';
      avisos.push({erro:true,t:perfilPedido?`${msg} Mostrando a biblioteca principal.`:`${msg} Mostrando a lista salva.`});
      if(perfilPedido) $('#perfilbox').hidden=false;
    }
  } else if(perfilPedido){
    avisos.push({erro:true,t:'Ver a biblioteca de outros perfis ainda não está ligado neste site. Mostrando a biblioteca principal.'});
  }
  if(!lista){ lista=(await getJSON('db/minha-biblioteca.json')).map(id=>({id})); perfil=null; }

  DONO=!perfil || perfil.id===CFG.dono;
  if(!DONO) chaveMarcas='biblioteca-marcas-'+perfil.id;
  lerMarcas();
  SUB=DONO?'Minha biblioteca':`Biblioteca de ${perfil.nome}`;
  if(perfil?.avatar){ $('#avatar').src=perfil.avatar; $('#avatar').hidden=false; }
  if(!DONO) document.title=`Biblioteca de ${perfil.nome} · Locadora da Galerinha`;
  $('#minha').hidden=!perfilPedido;

  const vistos=new Set();
  for(const g of lista){
    const id=+(apelidos[g.id]||g.id); if(vistos.has(id)) continue; vistos.add(id);
    const b=banco[id]; const j=b?{...b}:basico(g);
    if(AO_VIVO){ j.jog=g.h||0; j.ult=g.u||0; }
    JOGOS.push(j);
  }
  // Dono: soma os jogos da lista salva que a Steam não entrega (compartilhamento familiar, outra conta)
  if(DONO && AO_VIVO){
    const salvos=await getJSON('db/minha-biblioteca.json').catch(()=>[]);
    for(const id of salvos){ if(vistos.has(+id)||!banco[id]) continue; vistos.add(+id); JOGOS.push({...banco[id],jog:null,ult:0,familia:true}); }
  }
  await somarConsoles(perfil?perfil.id:CFG.dono,banco,vistos);
  if(perfil && CFG.api){
    PERFIL=perfil;
    NOTAS_PERFIL=await getJSON(`${CFG.api}/notas/perfil?steamid=${perfil.id}`).catch(()=>({}));
  }
  return montar(fr,avisos);
}

// Jogos de console de um perfil (lista em db/consoles/<steamid>.json)
async function consolesDe(id){ return id?(await getJSON(`db/consoles/${id}.json`).catch(()=>null))?.jogos||[]:[]; }
async function somarConsoles(id,banco,vistos){
  for(const cid of await consolesDe(id)){ if(vistos.has(cid)||!banco[cid]) continue; vistos.add(cid); JOGOS.push({...banco[cid],jog:null,ult:0}); }
}
// Junta várias bibliotecas e deixa só os jogos que todo mundo tem
async function carregarComum(banco,apelidos,avisos){
  const pedidos=comumPedido.split(',').map(s=>s.trim()).filter(Boolean).slice(0,5);
  if(!CFG.api){ avisos.push({erro:true,t:'"Jogos em comum" ainda não está ligado neste site.'}); return false; }
  if(pedidos.length<2){ avisos.push({erro:true,t:'Coloque pelo menos dois perfis pra ver os jogos em comum.'}); return false; }
  const res=await Promise.all(pedidos.map(p=>getJSON(`${CFG.api}/biblioteca?perfil=${encodeURIComponent(p)}`).then(d=>({d}),e=>({p,msg:e.dados?.msg||'Não consegui abrir esse perfil.'}))));
  const falhas=res.filter(r=>!r.d);
  falhas.forEach(f=>avisos.push({erro:true,t:`"${f.p}": ${f.msg}`}));
  const ok=res.filter(r=>r.d).map(r=>r.d);
  if(ok.length<2){ $('#comumbox').hidden=false; return false; }
  const mapas=ok.map(d=>{ const m=new Map(); d.jogos.forEach(g=>m.set(+(apelidos[g.id]||g.id),g)); return m; });
  for(const [id,g] of mapas[0]){
    if(!mapas.every(m=>m.has(id))) continue;
    const b=banco[id]; const j=b?{...b}:basico(g);
    j.horasPor=ok.map((d,i)=>({nome:d.perfil.nome,h:mapas[i].get(id).h||0}));
    j.jog=j.horasPor.reduce((s,x)=>s+x.h,0); j.ult=Math.max(...ok.map((d,i)=>mapas[i].get(id).u||0));
    JOGOS.push(j);
  }
  const cons=await Promise.all(ok.map(d=>consolesDe(d.perfil.id)));
  for(const cid of cons[0]) if(banco[cid]&&cons.every(l=>l.includes(cid))) JOGOS.push({...banco[cid],jog:null,ult:0,horasPor:null});
  AO_VIVO=true; COMUM=ok.map(d=>d.perfil);
  const nomes=COMUM.map(p=>p.nome); const lista=nomes.slice(0,-1).join(', ')+' e '+nomes.at(-1);
  SUB=`Em comum: ${lista}`; document.title=`Em comum · Locadora da Galerinha`;
  $('#minha').hidden=false;
  const coop=JOGOS.filter(j=>j.coop||j.multi).length;
  avisos.unshift({t:`${JOGOS.length} jogos que ${lista} têm. ${coop} deles têm coop ou multiplayer. Use os filtros "Coop" e "Multiplayer" pra achar o que jogar junto. Em "Mais jogados", a soma das horas de todo mundo conta.`});
  chaveMarcas='biblioteca-marcas'; lerMarcas();
  return true;
}

function montar(fr,avisos){
  const semCap=JOGOS.filter(j=>j.basico).length;
  if(semCap) avisos.push({t:`${semCap} ${semCap>1?'jogos ainda estão':'jogo ainda está'} sem capricho. Já dá pra abrir e ver trailer, imagens e a descrição da Steam. O texto explicando o jogo, o tempo pra zerar e as DLCs chegam quando o Claude caprichar.`});
  window._avisos=avisos;
  mostrarConta();

  const _n=s=>(s||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,''); const FRPOS={};
  Object.values(fr||{}).forEach(f=>f.jogos.forEach((g,i)=>{ if(g[2]) FRPOS[_n(g[2])]=i; }));
  JOGOS.forEach(j=>{ j.fr=FRPOS[_n(j.nome)]??(1000+(j.ord||0)/1e8); j.hn=horasNum(j.horas);
    j.busca=semAcento([PLAT[j.plataforma]||'pc steam',j.nome,j.steam,j.serie,j.dev.join(' '),j.pub.join(' '),CAT[j.cat].nome,j.generos.join(' '),j.pasta,j.oque].join(' ')); });

  F=[
   ['Porte','AAA',j=>j.porte==='AAA','porte'],['Porte','AA',j=>j.porte==='AA','porte'],['Porte','Indie',j=>j.porte==='Indie','porte'],
   ['Duração','Até 10h',j=>j.hn!=null&&j.hn<=10,'dur'],['Duração','10–30h',j=>j.hn>10&&j.hn<=30,'dur'],['Duração','30h+',j=>j.hn>30&&j.hn!==Infinity,'dur'],['Duração','Sem fim',j=>j.hn===Infinity,'dur'],
   ['Tipo','Coop',j=>j.coop,'x2'],['Tipo','Multiplayer',j=>j.multi,'x3'],['Tipo','Tem DLC',j=>j.dlc.length>0,'x1'],['Tipo','PT-BR',j=>j.ptbr,'x4'],['Tipo','Nota 85+',j=>j.mc>=85,'x5'],
   ['Meu progresso','✓ Zerados',j=>store[j.id]==='z','m'],['Meu progresso','★ Quero jogar',j=>store[j.id]==='w','m'],['Meu progresso','Não zerados',j=>store[j.id]!=='z','m2']
  ];
  const plats=PLAT_ORD.filter(p=>JOGOS.some(j=>j.plataforma===p));
  if(plats.length){ F.push(['Plataforma','PC (Steam)',j=>!j.plataforma,'pl']); plats.forEach(p=>F.push(['Plataforma',PLAT[p],j=>j.plataforma===p,'pl'])); }
  if(AO_VIVO){
    F.push(['Meu progresso','Nunca joguei',j=>j.jog===0,'m3']);
    $('#sort').insertAdjacentHTML('beforeend','<option value="jogados">Mais jogados</option><option value="recentes">Jogados recentemente</option>');
  }
  if(Object.keys(NOTAS_PERFIL).length) $('#sort').insertAdjacentHTML('beforeend',`<option value="nota">Notas de ${esc(PERFIL.nome)}</option>`);
  if(Object.keys(MEDIAS).length) $('#sort').insertAdjacentHTML('beforeend','<option value="galera">Nota da galerinha</option>');
  let html='',grupo=''; F.forEach((f,i)=>{ if(f[0]!==grupo){ if(grupo) html+='</div>'; grupo=f[0]; html+=`<div class="fgroup"><span>${grupo}</span>`; } html+=`<button class="chip" data-i="${i}">${f[1]}</button>`; });
  $('#filters').innerHTML=html+'</div>';

  render();
  const s=document.createElement('script'); s.src='detalhes-ui.js?v=7'; document.body.appendChild(s);
}

function pass(j){
  const q=semAcento($('#q').value.trim());
  if(q && !q.split(/\s+/).every(w=>j.busca.includes(w))) return false;
  if(catSel && j.cat!==catSel) return false;
  const groups={}; for(const i of on){ (groups[F[i][3]]=groups[F[i][3]]||[]).push(F[i][2]); }
  return Object.values(groups).every(fs=>fs.some(f=>f(j)));
}
function mcTag(v,a){ if(v==null) return '<span class="tag" title="Sem nota no Metacritic">Metacritic: —</span>'; const k=v>=75?'g':v>=50?'m':'b'; return `<span class="tag mc ${k}" title="Nota no Metacritic${a?' (aproximada)':''}">Metacritic ${a?'≈':''}${v}</span>`; }
function mcPill(v,a){ if(v==null) return ''; const k=v>=75?'g':v>=50?'m':'b'; return `<span class="pill mc ${k}" title="Metacritic${a?' (aproximada)':''}">${a?'≈':''}${v}</span>`; }
function card(j,mostrarCat){
  const img=j.cover||j.header; const st=store[j.id]; const c=CAT[j.cat];
  const pills=[];
  if(j.plataforma) pills.push(`<span class="pill plat" title="Jogo de ${esc(PLAT[j.plataforma])}">${esc(PLAT[j.plataforma])}</span>`);
  if(mostrarCat) pills.push(`<span class="pill cat">${esc(c.nome.split(/[(:&]/)[0].trim())}</span>`);
  if(j.basico) pills.push('<span class="pill novo" title="Ainda sem o texto detalhado">sem capricho</span>');
  else pills.push(`<span class="pill h" title="${esc(j.horas)}">⏱ ${esc(horasCurto(j.horas))}</span>`);
  pills.push(mcPill(j.mc,j.mcAprox));
  if(NOTAS_PERFIL[j.id]) pills.push(`<span class="pill nota" title="Nota de ${esc(PERFIL.nome)}">★ ${NOTAS_PERFIL[j.id]}</span>`);
  else if(MEDIAS[j.id]) pills.push(`<span class="pill galera" title="Média da galerinha (${MEDIAS[j.id][1]} ${MEDIAS[j.id][1]>1?'notas':'nota'})">👥 ${MEDIAS[j.id][0]}</span>`);
  if(AO_VIVO&&j.jog!=null) pills.push(`<span class="pill play" title="${COMUM?'Soma das horas de todo mundo':'Tempo de jogo na Steam'}">🎮 ${jogadas(j.jog).replace(' jogados','').replace(' jogadas','')}</span>`);
  return `<article class="card" id="j${j.id}" style="--c:${c.cor}" tabindex="0">
  <div class="poster">
    ${img?`<img class="${/-wide|header\.jpg/.test(img)?'wide':''}" loading="lazy" src="${esc(img)}" alt="${esc(j.nome)}" data-id="${j.id}" onerror="capaFalhou(this)">`:`<div class="nome-sem-capa">${esc(j.nome)}</div>`}
    ${st==='z'?'<span class="badge-z">✓ Zerado</span>':st==='w'?'<span class="badge-w">★ Quero jogar</span>':''}
    <div class="acts"><button class="${st==='z'?'on':''}" data-a="z" data-id="${j.id}" title="Marcar como zerado">✓</button><button class="${st==='w'?'on':''}" data-a="w" data-id="${j.id}" title="Quero jogar">★</button></div>
  </div>
  <div class="cname" title="${esc(j.nome)}">${esc(j.nome)}</div>
  <div class="meta">${pills.join('')}</div>
  </article>`;
}
function render(){
  const list=JOGOS.filter(pass); const sort=$('#sort').value;
  const by={nome:(a,b)=>a.nome.localeCompare(b.nome),mc:(a,b)=>(b.mc??-1)-(a.mc??-1),curto:(a,b)=>(a.hn??9e9)-(b.hn??9e9),
    longo:(a,b)=>((b.hn===Infinity?-1:b.hn??-1)-(a.hn===Infinity?-1:a.hn??-1)),jogados:(a,b)=>(b.jog||0)-(a.jog||0),nota:(a,b)=>(NOTAS_PERFIL[b.id]||0)-(NOTAS_PERFIL[a.id]||0),galera:(a,b)=>((MEDIAS[b.id]||[0])[0])-((MEDIAS[a.id]||[0])[0]),recentes:(a,b)=>(b.ult||0)-(a.ult||0)};
  const zer=JOGOS.filter(j=>store[j.id]==='z').length;
  $('#count').textContent=`${SUB} · ${list.length} de ${JOGOS.length} jogos · ${zer} zerados`;
  const all=JOGOS.filter(j=>{const c=catSel;catSel=null;const r=pass(j);catSel=c;return r;});
  const cnt={}; all.forEach(j=>cnt[j.cat]=(cnt[j.cat]||0)+1);
  $('#nav').innerHTML=`<a href="#" data-c="" class="${!catSel?'on':''}"><i style="--c:var(--text)"></i>Todos os estilos<span>${all.length}</span></a>`+CATS.filter(c=>cnt[c[0]]).map(c=>`<a href="#" data-c="${c[0]}" class="${catSel===c[0]?'on':''}" style="--c:${CAT[c[0]].cor}"><i></i>${esc(c[1])}<span>${cnt[c[0]]}</span></a>`).join('');
  const avisos=(window._avisos||[]).map(a=>`<div class="aviso ${a.erro?'erro':''}">${esc(a.t)}</div>`).join('');
  if(!list.length){ $('#main').innerHTML=avisos+'<div class="empty">Nenhum jogo com esses filtros.</div>'; return; }
  if(sort==='cat'){
    const groups={}; list.forEach(j=>(groups[j.cat]=groups[j.cat]||[]).push(j));
    $('#main').innerHTML=avisos+Object.keys(groups).sort((a,b)=>CAT[a].ord-CAT[b].ord).map(k=>{
      const g=groups[k].sort((a,b)=>(a.serie||a.nome).localeCompare(b.serie||b.nome)||a.fr-b.fr);
      return `<section id="c-${k}" style="--c:${CAT[k].cor}"><div class="shead"><h2>${esc(CAT[k].nome)}</h2><small>${g.length} jogos</small></div><p class="sub">${esc(CAT[k].desc)}</p><div class="grid">${g.map(j=>card(j,false)).join('')}</div></section>`;}).join('');
  } else $('#main').innerHTML=avisos+`<div class="grid" style="margin-top:24px">${list.sort(by[sort]).map(j=>card(j,true)).join('')}</div>`;
}

$('#filters').onclick=e=>{const c=e.target.closest('.chip'); if(!c) return; const i=+c.dataset.i; on.has(i)?on.delete(i):on.add(i); c.classList.toggle('on'); render();};
$('#q').oninput=()=>render(); $('#sort').onchange=()=>render();
$('#nav').onclick=e=>{const a=e.target.closest('a'); if(!a) return; e.preventDefault(); catSel=a.dataset.c||null; render(); window.scrollTo(0,0);};
$('#trocar').onclick=()=>{ const b=$('#perfilbox'); b.hidden=!b.hidden; if(!b.hidden) $('#perfil').focus(); };
$('#perfilbox').onsubmit=e=>{ e.preventDefault(); const v=$('#perfil').value.trim(); if(v) location.href='?perfil='+encodeURIComponent(v); };
document.addEventListener('click',e=>{const b=e.target.closest('.acts button,.btns button'); if(!b) return; e.stopPropagation(); const id=b.dataset.id,a=b.dataset.a; store[id]=store[id]===a?undefined:a; if(!store[id]) delete store[id]; save(); render();},true);
document.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.classList.contains('card')) e.target.click(); });
carregar().catch(e=>{ console.error(e); $('#main').innerHTML='<div class="aviso erro">Não consegui carregar a biblioteca. Recarregue a página.</div>'; });

// ---------- Notas da galera (dentro da janela do jogo) ----------
const corNota=n=>n>=8?'g':n>=5?'m':'b';
function blocoHorasPor(j){
  if(!j.horasPor) return '';
  return `<div class="stat big"><b>🎮 Tempo de cada um</b><div class="hp">${j.horasPor.map(x=>`<span><b>${esc(x.nome)}</b> ${jogadas(x.h)}</span>`).join('')}</div></div>`;
}
async function montarNotas(j){
  const box=document.getElementById('notasbox'); if(!box||!CFG.api) return;
  box.innerHTML='<h3>Nota da galerinha</h3><p class="nt-vazio">Carregando notas…</p>';
  let d={media:null,total:0,notas:[]};
  try{ d=await getJSON(`${CFG.api}/notas?appid=${j.id}`); }catch{}
  if(document.getElementById('notasbox')!==box) return;
  const minha=EU&&d.notas.find(n=>n.id===EU.id);
  const lista=d.notas.map(n=>`<li><img src="${esc(n.avatar)}" alt="" onerror="this.style.visibility='hidden'"><div><b>${esc(n.nome||'Jogador')}</b><small>${esc(n.data)}</small>${n.texto?`<p>${esc(n.texto)}</p>`:''}</div><span class="nt-n ${corNota(n.nota)}">${n.nota}</span></li>`).join('');
  const form=EU
    ?`<div class="nt-form"><div class="nt-lbl">${minha?'Sua nota (dá pra mudar)':'Dê sua nota'}</div>
      <div class="nt-esc">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button type="button" data-n="${n}" class="${minha?.nota===n?'on':''}">${n}</button>`).join('')}</div>
      <textarea maxlength="280" rows="2" placeholder="Comentário curto (opcional): vale a pena? jogou com quem?">${esc(minha?.texto||'')}</textarea>
      <div class="nt-bts"><button type="button" class="mbtn prim" data-salvar>Salvar nota</button>${minha?'<button type="button" class="mbtn" data-tirar>Tirar minha nota</button>':''}<span class="nt-msg"></span></div></div>`
    :`<a class="mbtn" href="${esc(linkLogin())}">Entrar com a Steam pra dar nota</a>`;
  box.innerHTML=`<h3>Nota da galerinha ${d.media!=null?`<span class="nt-media">média ${d.media} · ${d.total} ${d.total>1?'notas':'nota'}</span>`:''}</h3>${form}
    ${lista?`<ul class="nt-lista">${lista}</ul>`:'<p class="nt-vazio">Ninguém deu nota ainda.</p>'}`;
  let escolhida=minha?.nota||0;
  box.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{ escolhida=+b.dataset.n; box.querySelectorAll('[data-n]').forEach(x=>x.classList.toggle('on',+x.dataset.n===escolhida)); });
  const enviar=async nota=>{
    const msg=box.querySelector('.nt-msg');
    if(nota&&!escolhida){ msg.textContent='Escolha uma nota de 1 a 10.'; return; }
    msg.textContent='Salvando…';
    try{
      await getJSON(`${CFG.api}/nota`,{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({appid:j.id,nota,texto:box.querySelector('textarea').value})});
      if(PERFIL&&EU&&PERFIL.id===EU.id){ if(nota) NOTAS_PERFIL[j.id]=nota; else delete NOTAS_PERFIL[j.id]; }
      MEDIAS=await getJSON(`${CFG.api}/notas/medias?t=${Date.now()}`).catch(()=>MEDIAS);
      render(); montarNotas(j);
    }catch(e){ msg.textContent=e.dados?.msg||'Não consegui salvar. Tenta de novo.'; }
  };
  const s=box.querySelector('[data-salvar]'); if(s) s.onclick=()=>enviar(escolhida);
  const t=box.querySelector('[data-tirar]'); if(t) t.onclick=()=>enviar(0);
}

// ---------- Formulário de "Jogos em comum" ----------
$('#bcomum').onclick=()=>{
  const b=$('#comumbox'); b.hidden=!b.hidden; $('#perfilbox').hidden=true;
  if(!b.hidden){ const i=b.querySelectorAll('input'); if(!i[0].value) i[0].value=(EU?.id||PERFIL?.id||CFG.dono||''); i[1].focus(); }
};
$('#comumbox').onsubmit=e=>{
  e.preventDefault();
  const v=[...$('#comumbox').querySelectorAll('input')].map(i=>i.value.trim().replace(/,/g,'')).filter(Boolean);
  if(v.length<2){ $('#comumbox small').textContent='Coloque pelo menos dois perfis.'; return; }
  location.href='?comum='+v.map(encodeURIComponent).join(',');
};
