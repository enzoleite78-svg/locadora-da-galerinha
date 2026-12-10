// Biblioteca de jogos: carrega o banco de jogos caprichados e a biblioteca da Steam do perfil
const $=s=>document.querySelector(s);
const CFG=window.CONFIG||{};
const _qs=new URLSearchParams(location.search);
const perfilPedido=_qs.get('perfil'), comumPedido=_qs.get('comum');
// Plataformas dos jogos de console (os da Steam não têm 'plataforma')
const PLAT={nes:'NES',snes:'Super Nintendo',gb:'Game Boy',gbc:'Game Boy Color',nsw:'Nintendo Switch',nsw2:'Nintendo Switch 2',psx:'PS1',ps2:'PS2',ps3:'PS3',psp:'PSP',vita:'PS Vita',n64:'Nintendo 64',gc:'GameCube',wii:'Wii',wiiu:'Wii U',nds:'Nintendo DS',n3ds:'Nintendo 3DS',gba:'Game Boy Advance',x360:'Xbox 360'};
const PLAT_ORD=['nsw2','nsw','wiiu','wii','gc','n64','snes','nes','n3ds','nds','gba','gbc','gb','ps3','ps2','psx','vita','psp','x360'];
const PLAT_ANO={nes:1983,snes:1990,n64:1996,gc:2001,gb:1989,gbc:1998,gba:2001,nds:2004,n3ds:2011,wii:2006,wiiu:2012,nsw:2017,nsw2:2025,psx:1994,ps2:2000,ps3:2006,psp:2004,vita:2011,x360:2005};
const PLAT_FAB={nes:'Nintendo',snes:'Nintendo',n64:'Nintendo',gc:'Nintendo',gb:'Nintendo',gbc:'Nintendo',gba:'Nintendo',nds:'Nintendo',n3ds:'Nintendo',wii:'Nintendo',wiiu:'Nintendo',nsw:'Nintendo',nsw2:'Nintendo',psx:'PlayStation',ps2:'PlayStation',ps3:'PlayStation',psp:'PlayStation',vita:'PlayStation',x360:'Xbox'};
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
function sair(){ sessao=null; EU=null; try{ localStorage.removeItem(SESS); }catch{} location.href=location.pathname; }
const linkLogin=()=>`${CFG.api}/login?de=${encodeURIComponent(location.href.split('#')[0])}`;
const avatarDe=u=>u.avatar?`<img src="${esc(u.avatar)}" alt="">`:`<i class="ini">${esc((u.nome||'?').trim().charAt(0).toUpperCase())}</i>`;
function mostrarConta(){
  const c=$('#conta'); if(!CFG.api){ c.hidden=true; return; } c.hidden=false;
  c.innerHTML=EU?`<a class="eu" href="?perfil=${encodeURIComponent(EU.id)}" title="Abrir minha biblioteca">${avatarDe(EU)}<span>${esc(EU.nome)}</span></a><button type="button" id="sair" title="Sair">Sair</button>`
    :'<button type="button" class="entrar" id="bentrar">Entrar</button>';
  const b=$('#sair'); if(b) b.onclick=sair;
  const e=$('#bentrar'); if(e) e.onclick=()=>abrirLogin();
}
// Caixa de login: usuário e senha (conta do site) ou Steam
function abrirLogin(aba='entrar',motivo=''){
  const box=$('#loginbox'); box.hidden=false;
  const criar=aba==='criar';
  box.innerHTML=`<div class="lg-card" role="dialog" aria-label="Entrar">
    <button type="button" class="lg-x" title="Fechar">✕</button>
    <h3>${criar?'Criar conta':'Entrar'}</h3>
    ${motivo?`<p class="lg-motivo">${esc(motivo)}</p>`:''}
    <div class="lg-abas"><button type="button" data-aba="entrar" class="${criar?'':'on'}">Já tenho conta</button><button type="button" data-aba="criar" class="${criar?'on':''}">Criar conta</button></div>
    <form class="lg-form">
      ${criar?'<label>Seu nome (aparece pra galera)<input name="nome" maxlength="30" autocomplete="nickname" placeholder="Ex.: Enzo"></label>':''}
      <label>Usuário<input name="login" required minlength="3" maxlength="20" autocomplete="username" placeholder="letras, números, ponto ou _" autocapitalize="none" spellcheck="false"></label>
      <label>Senha<input name="senha" type="password" required minlength="6" maxlength="128" autocomplete="${criar?'new-password':'current-password'}"></label>
      ${criar?'<label>Repita a senha<input name="senha2" type="password" required minlength="6" maxlength="128" autocomplete="new-password"></label>':''}
      <button class="lg-ok">${criar?'Criar conta e entrar':'Entrar'}</button>
      <small class="lg-msg"></small>
    </form>
    <div class="lg-ou"><span>ou</span></div>
    <a class="lg-steam" href="${esc(linkLogin())}">Entrar com a Steam</a>
    <small class="lg-nota">É grátis. Com conta você guarda sua coleção de consoles, o que zerou, o que quer jogar e suas notas, e acessa de qualquer aparelho. A senha fica guardada só como código embaralhado.</small>
  </div>`;
  box.querySelector('.lg-x').onclick=fecharLogin;
  box.onclick=e=>{ if(e.target===box) fecharLogin(); };
  box.querySelectorAll('[data-aba]').forEach(b=>b.onclick=()=>abrirLogin(b.dataset.aba,motivo));
  const form=box.querySelector('form'); setTimeout(()=>form.querySelector('input').focus(),30);
  form.onsubmit=async e=>{
    e.preventDefault(); const d=Object.fromEntries(new FormData(form)); const msg=form.querySelector('.lg-msg');
    if(criar&&d.senha!==d.senha2){ msg.textContent='As duas senhas não estão iguais.'; return; }
    d.login=(d.login||'').trim().toLowerCase();
    msg.textContent=criar?'Criando sua conta…':'Entrando…'; form.querySelector('.lg-ok').disabled=true;
    try{
      const r=await getJSON(`${CFG.api}/conta/${criar?'criar':'entrar'}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});
      sessao=r.sessao; try{ localStorage.setItem(SESS,sessao); }catch{}
      location.href='?perfil='+encodeURIComponent('u_'+d.login);
    }catch(x){ msg.textContent=x.dados?.msg||'Não consegui falar com o servidor. Tenta de novo.'; form.querySelector('.lg-ok').disabled=false; }
  };
}
function fecharLogin(){ const b=$('#loginbox'); b.hidden=true; b.innerHTML=''; }
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('#loginbox').hidden) fecharLogin(); });
let chaveMarcas='biblioteca-marcas', store={};
function lerMarcas(){ try{ store=JSON.parse(localStorage.getItem(chaveMarcas)||'{}')||{}; }catch{ store={}; } }
const save=()=>{ try{ localStorage.setItem(chaveMarcas,JSON.stringify(store)); }catch{} };

// Cor de cada estilo de jogo
const CORES={crime:'#f2705c',rpgaberto:'#b794f6',aventura:'#f5a54a',tiro:'#ff8a4c',souls:'#a8b3c4',horror:'#e5484d',narrativa:'#e58fd6',puzzle:'#3dd6e0',indie:'#f78fb3',metroid:'#8f9cff',plataforma:'#5fb0ff',rogue:'#ff6f91',arpg:'#d9a441',surv3d:'#8fd14f',sandbox2d:'#b6e05a',fazenda:'#4fd18b',rpgindie:'#d6a4ff',estrategia:'#f2c94c',simtrab:'#4cc3f0',simcorrida:'#2fa8e0',arcade:'#4f8df7',drift:'#7b7ff2',coopterror:'#d94a6a',party:'#ffd166',online:'#ff5d73',luta:'#ff4d4d',mmo:'#9b7bff',lego:'#f7d23e',casual:'#3fd1b0',software:'#7d8796',rpgturno:'#e7a6ff',esporte:'#5bd47a',ritmo:'#ff9de2',novo:'#8b95a5'};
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
  const alvo=perfilPedido||EU?.id||CFG.dono;
  if(CFG.api && alvo){
    try{
      const d=await getJSON(`${CFG.api}/biblioteca?perfil=${encodeURIComponent(alvo)}`);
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
  MEU=!!(EU&&perfil&&EU.id===perfil.id);
  if(!DONO) chaveMarcas='biblioteca-marcas-'+perfil.id;
  lerMarcas();
  window.BANCO=banco;
  const col=await colecaoDe(perfil?perfil.id:CFG.dono);
  await prepararMarcas(col);
  SUB=MEU?'Minha biblioteca':perfil?`Biblioteca de ${perfil.nome}`:'Biblioteca do Enzo';
  if(perfil?.avatar){ $('#avatar').src=perfil.avatar; $('#avatar').hidden=false; }
  if(!DONO) document.title=`Biblioteca de ${perfil.nome} · Locadora da Galerinha`;
  $('#minha').hidden=!perfilPedido;
  if(perfil?.semSteam&&!lista.length&&!(col?.jogos||[]).length&&MEU) avisos.push({t:'Sua conta ainda não tem jogos. Abra o Catálogo de consoles e adicione os jogos que você tem ou já jogou.'});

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
  await somarConsoles(col.jogos,banco,vistos);
  if(perfil && CFG.api){
    PERFIL=perfil;
    NOTAS_PERFIL=await getJSON(`${CFG.api}/notas/perfil?steamid=${encodeURIComponent(perfil.id)}`).catch(()=>({}));
  }
  return montar(fr,avisos);
}

// Coleção de console e marcas de um perfil: vêm do servidor (a lista em db/consoles/<id>.json fica só de reserva)
async function colecaoDe(id){
  if(!id) return {jogos:[],marcas:{}};
  if(CFG.api){ try{ return await getJSON(`${CFG.api}/colecao?perfil=${encodeURIComponent(id)}&t=${Date.now()}`); }catch{} }
  return {jogos:(await getJSON(`db/consoles/${id}.json`).catch(()=>null))?.jogos||[],marcas:{},reserva:true};
}
async function consolesDe(id){ return (await colecaoDe(id)).jogos; }
// jogos que não estão no banco principal ficam no catálogo (db/catalogo.json), carregado só quando precisa
let CATALOGO=null;
async function carregarCatalogo(){ if(!CATALOGO){ CATALOGO=await getJSON('db/catalogo.json?v=2').catch(()=>({})); window.CATALOGO=CATALOGO; } return CATALOGO; }
async function somarConsoles(ids,banco,vistos){
  if(ids.some(id=>!banco[id])) await carregarCatalogo();
  for(const cid of ids){ const b=banco[cid]||CATALOGO?.[cid]; if(vistos.has(cid)||!b) continue; vistos.add(cid); JOGOS.push({...b,jog:null,ult:0}); }
  MINHA_COLECAO=MEU?new Set(ids):MINHA_COLECAO;
}
// Marcas (zerado / quero jogar): na sua biblioteca ficam na sua conta; na de outra pessoa você vê as dela
let MEU=false, MARCAS_DELE=false, MINHA_COLECAO=new Set();
async function prepararMarcas(col){
  if(MEU){
    const locais={...store}; store={...(col.marcas||{})};
    const novas=Object.fromEntries(Object.entries(locais).filter(([k,v])=>!store[k]&&(v==='z'||v==='w')));
    if(Object.keys(novas).length){ Object.assign(store,novas); getJSON(`${CFG.api}/marca`,{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({marcas:novas})}).catch(()=>{}); }
  } else if(Object.keys(col.marcas||{}).length){ store={...col.marcas}; MARCAS_DELE=true; }
  if(EU&&!MEU){ const m=await getJSON(`${CFG.api}/meus`,{headers:auth()}).catch(()=>null); if(m) MINHA_COLECAO=new Set(m.jogos); }
}
function marcar(id,a){
  if(MARCAS_DELE){ aviso(EU?'Essas são as marcas dessa pessoa. Marque os seus na sua biblioteca.':'Essas são as marcas dessa pessoa. Entre na sua conta pra marcar os seus.'); return false; }
  store[id]=store[id]===a?undefined:a; if(!store[id]) delete store[id];
  if(MEU) getJSON(`${CFG.api}/marca`,{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({jogo:id,marca:store[id]||''})}).catch(()=>aviso('Não consegui salvar a marca. Confira a internet.'));
  else save();
  return true;
}
window.marcar=marcar;
function aviso(t){ let a=$('#toast'); if(!a){ a=document.createElement('div'); a.id='toast'; document.body.appendChild(a); } a.textContent=t; a.classList.add('on'); clearTimeout(a._t); a._t=setTimeout(()=>a.classList.remove('on'),3200); }
// Adicionar ou tirar um jogo da sua coleção
async function mexerColecao(id,tem){
  if(!EU){ abrirLogin('entrar','Entre ou crie uma conta (grátis) pra montar sua coleção.'); return false; }
  try{ await getJSON(`${CFG.api}/colecao`,{method:'POST',headers:{...auth(),'Content-Type':'application/json'},body:JSON.stringify({jogo:id,tem})}); }
  catch(e){ aviso(e.dados?.msg||'Não consegui salvar. Tenta de novo.'); return false; }
  if(tem) MINHA_COLECAO.add(id); else MINHA_COLECAO.delete(id);
  if(MEU){ const i=JOGOS.findIndex(j=>String(j.id)===id);
    if(tem&&i<0){ const b=window.BANCO[id]||CATALOGO?.[id]; if(b){ const j={...b,jog:null,ult:0}; prepararJogo(j); JOGOS.push(j); } }
    if(!tem&&i>=0&&JOGOS[i].plataforma) JOGOS.splice(i,1); }
  aviso(tem?'Adicionado à sua coleção.':'Tirado da sua coleção.');
  return true;
}
window.mexerColecao=mexerColecao; window.temNaColecao=id=>MINHA_COLECAO.has(String(id)); window.logado=()=>!!EU;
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
  const juntos=cons[0].filter(cid=>cons.every(l=>l.includes(cid)));
  if(juntos.some(id=>!banco[id])) await carregarCatalogo();
  for(const cid of juntos){ const b=banco[cid]||CATALOGO?.[cid]; if(b) JOGOS.push({...b,jog:null,ult:0,horasPor:null}); }
  AO_VIVO=true; COMUM=ok.map(d=>d.perfil);
  const nomes=COMUM.map(p=>p.nome); const lista=nomes.slice(0,-1).join(', ')+' e '+nomes.at(-1);
  SUB=`Em comum: ${lista}`; document.title=`Em comum · Locadora da Galerinha`;
  $('#minha').hidden=false;
  const coop=JOGOS.filter(j=>j.coop||j.multi).length;
  avisos.unshift({t:`${JOGOS.length} jogos que ${lista} têm. ${coop} deles têm coop ou multiplayer. Use os filtros "Coop" e "Multiplayer" pra achar o que jogar junto. Em "Mais jogados", a soma das horas de todo mundo conta.`});
  chaveMarcas='biblioteca-marcas'; lerMarcas();
  return true;
}

const _n=s=>(s||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,''); const FRPOS={};
function prepararJogo(j){ if(!CAT[j.cat]) j.cat='novo'; j.fr=FRPOS[_n(j.nome)]??(1000+(j.ord||0)/1e8); j.hn=horasNum(j.horas);
  j.busca=semAcento([PLAT[j.plataforma]||'pc steam',j.nome,j.steam,j.serie,j.dev.join(' '),j.pub.join(' '),CAT[j.cat].nome,j.generos.join(' '),j.pasta,j.oque].join(' ')); return j; }
window.prepararJogo=prepararJogo;
function montar(fr,avisos){
  const semCap=JOGOS.filter(j=>j.basico).length;
  if(semCap) avisos.push({t:`${semCap} ${semCap>1?'jogos ainda estão':'jogo ainda está'} sem capricho. Já dá pra abrir e ver trailer, imagens e a descrição da Steam. O texto explicando o jogo, o tempo pra zerar e as DLCs chegam quando o Claude caprichar.`});
  window._avisos=avisos;
  mostrarConta();

  Object.values(fr||{}).forEach(f=>f.jogos.forEach((g,i)=>{ if(g[2]) FRPOS[_n(g[2])]=i; }));
  JOGOS.forEach(prepararJogo);

  F=[
   ['Porte','AAA',j=>j.porte==='AAA','porte'],['Porte','AA',j=>j.porte==='AA','porte'],['Porte','Indie',j=>j.porte==='Indie','porte'],
   ['Duração','Até 10h',j=>j.hn!=null&&j.hn<=10,'dur'],['Duração','10–30h',j=>j.hn>10&&j.hn<=30,'dur'],['Duração','30h+',j=>j.hn>30&&j.hn!==Infinity,'dur'],['Duração','Sem fim',j=>j.hn===Infinity,'dur'],
   ['Tipo','Coop',j=>j.coop,'x2'],['Tipo','Multiplayer',j=>j.multi,'x3'],['Tipo','Tem DLC',j=>j.dlc.length>0,'x1'],['Tipo','PT-BR',j=>j.ptbr,'x4'],['Tipo','Nota 85+',j=>j.mc>=85,'x5'],
   ['Meu progresso','✓ Zerados',j=>store[j.id]==='z','m'],['Meu progresso','★ Quero jogar',j=>store[j.id]==='w','m'],['Meu progresso','Não zerados',j=>store[j.id]!=='z','m2']
  ];
  if(AO_VIVO){
    F.push(['Meu progresso','Nunca joguei',j=>j.jog===0,'m3']);
    $('#sort').insertAdjacentHTML('beforeend','<option value="jogados">Mais jogados</option><option value="recentes">Jogados recentemente</option>');
    if(JOGOS.some(j=>j.plataforma)) $('#sort').insertAdjacentHTML('beforeend','<option value="plat">Por console</option>');
  }
  if(Object.keys(NOTAS_PERFIL).length) $('#sort').insertAdjacentHTML('beforeend',`<option value="nota">Notas de ${esc(PERFIL.nome)}</option>`);
  if(Object.keys(MEDIAS).length) $('#sort').insertAdjacentHTML('beforeend','<option value="galera">Nota da galerinha</option>');
  let html='',grupo=''; F.forEach((f,i)=>{ if(f[0]!==grupo){ if(grupo) html+='</div>'; grupo=f[0]; html+=`<div class="fgroup"><span>${grupo}</span>`; } html+=`<button class="chip" data-i="${i}">${f[1]}</button>`; });
  $('#filters').innerHTML=html+'</div>';

  if(!AO_VIVO&&JOGOS.some(j=>j.plataforma)) $('#sort').insertAdjacentHTML('beforeend','<option value="plat">Por console</option>');
  render();
  const s=document.createElement('script'); s.src='detalhes-ui.js?v=9'; document.body.appendChild(s);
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
// ---------- Lista da biblioteca: abas por plataforma e poucos jogos de cada vez ----------
let PLAT_SEL='', LIMITE=60; const ABERTOS=new Set(); const POR_SECAO=12;
function platDe(j){ return j.plataforma||'pc'; }
function abasPlat(base){
  const cnt={}; base.forEach(j=>cnt[platDe(j)]=(cnt[platDe(j)]||0)+1);
  const ps=['pc',...PLAT_ORD].filter(p=>cnt[p]);
  if(ps.length<2&&!PLAT_SEL) return '';
  const nome=p=>p==='pc'?'PC (Steam)':PLAT[p];
  return `<div class="abas-plat"><button data-plat="" class="${PLAT_SEL?'':'on'}">Tudo <span>${base.length}</span></button>${ps.map(p=>`<button data-plat="${p}" class="${PLAT_SEL===p?'on':''}">${esc(nome(p))} <span>${cnt[p]}</span></button>`).join('')}</div>`;
}
function secao(chave,titulo,cor,sub,jogos,mostrarCat){
  const aberto=ABERTOS.has(chave)||jogos.length<=POR_SECAO+2;
  const vis=aberto?jogos:jogos.slice(0,POR_SECAO);
  return `<section id="c-${esc(chave)}" style="--c:${cor}"><div class="shead"><h2>${esc(titulo)}</h2><small>${jogos.length} jogos</small></div>${sub?`<p class="sub">${esc(sub)}</p>`:''}<div class="grid">${vis.map(j=>card(j,mostrarCat)).join('')}</div>
    ${aberto?(jogos.length>POR_SECAO+2?`<button class="ver-todos" data-fechar="${esc(chave)}">Mostrar menos</button>`:''):`<button class="ver-todos" data-abrir="${esc(chave)}">Ver todos os ${jogos.length} →</button>`}</section>`;
}
function render(){
  if(CAT_ABERTO) return renderCatalogo();
  const base=JOGOS.filter(pass); const sort=$('#sort').value;
  const list=PLAT_SEL?base.filter(j=>platDe(j)===PLAT_SEL):base;
  const by={nome:(a,b)=>a.nome.localeCompare(b.nome),mc:(a,b)=>(b.mc??-1)-(a.mc??-1),curto:(a,b)=>(a.hn??9e9)-(b.hn??9e9),
    longo:(a,b)=>((b.hn===Infinity?-1:b.hn??-1)-(a.hn===Infinity?-1:a.hn??-1)),jogados:(a,b)=>(b.jog||0)-(a.jog||0),nota:(a,b)=>(NOTAS_PERFIL[b.id]||0)-(NOTAS_PERFIL[a.id]||0),galera:(a,b)=>((MEDIAS[b.id]||[0])[0])-((MEDIAS[a.id]||[0])[0]),recentes:(a,b)=>(b.ult||0)-(a.ult||0)};
  const zer=JOGOS.filter(j=>store[j.id]==='z').length;
  $('#count').textContent=`${SUB} · ${list.length} de ${JOGOS.length} jogos · ${zer} zerados`;
  const all=JOGOS.filter(j=>{const c=catSel;catSel=null;const r=pass(j);catSel=c;return r&&(!PLAT_SEL||platDe(j)===PLAT_SEL);});
  const cnt={}; all.forEach(j=>cnt[j.cat]=(cnt[j.cat]||0)+1);
  $('#nav').innerHTML=`<a href="#" data-c="" class="${!catSel?'on':''}"><i style="--c:var(--text)"></i>Todos os estilos<span>${all.length}</span></a>`+CATS.filter(c=>cnt[c[0]]).map(c=>`<a href="#" data-c="${c[0]}" class="${catSel===c[0]?'on':''}" style="--c:${CAT[c[0]].cor}"><i></i>${esc(c[1])}<span>${cnt[c[0]]}</span></a>`).join('');
  const avisos=(window._avisos||[]).map(a=>`<div class="aviso ${a.erro?'erro':''}">${esc(a.t)}</div>`).join('')+abasPlat(base);
  if(!list.length){ $('#main').innerHTML=avisos+'<div class="empty">Nenhum jogo com esses filtros.</div>'; return; }
  const ordSerie=(a,b)=>(a.serie||a.nome).localeCompare(b.serie||b.nome)||a.fr-b.fr;
  if(sort==='cat'){
    const groups={}; list.forEach(j=>(groups[j.cat]=groups[j.cat]||[]).push(j));
    $('#main').innerHTML=avisos+Object.keys(groups).sort((a,b)=>CAT[a].ord-CAT[b].ord).map(k=>secao(k,CAT[k].nome,CAT[k].cor,CAT[k].desc,groups[k].sort(ordSerie),false)).join('');
  } else if(sort==='plat'){
    const groups={}; list.forEach(j=>(groups[platDe(j)]=groups[platDe(j)]||[]).push(j));
    $('#main').innerHTML=avisos+['pc',...PLAT_ORD].filter(p=>groups[p]).map(p=>secao('p-'+p,p==='pc'?'PC (Steam)':PLAT[p],'var(--accent)',p==='pc'?'':`${PLAT_FAB[p]||''} · ${PLAT_ANO[p]||''}`,groups[p].sort((a,b)=>a.nome.localeCompare(b.nome)),true)).join('');
  } else {
    const ord=list.sort(by[sort]);
    $('#main').innerHTML=avisos+`<div class="grid" style="margin-top:24px">${ord.slice(0,LIMITE).map(j=>card(j,true)).join('')}</div>${ord.length>LIMITE?`<button class="ver-todos" data-mais>Mostrar mais (${ord.length-LIMITE} restantes)</button>`:''}`;
  }
}
$('#main').addEventListener('click',e=>{
  const p=e.target.closest('[data-plat]'); if(p&&!CAT_ABERTO){ PLAT_SEL=p.dataset.plat; LIMITE=60; render(); return; }
  const a=e.target.closest('[data-abrir]'); if(a){ ABERTOS.add(a.dataset.abrir); render(); return; }
  const fe=e.target.closest('[data-fechar]'); if(fe){ ABERTOS.delete(fe.dataset.fechar); render(); document.getElementById('c-'+fe.dataset.fechar)?.scrollIntoView(); return; }
  const m=e.target.closest('[data-mais]'); if(m){ LIMITE+=60; render(); return; }
});

$('#filters').onclick=e=>{const c=e.target.closest('.chip'); if(!c) return; const i=+c.dataset.i; on.has(i)?on.delete(i):on.add(i); c.classList.toggle('on'); LIMITE=60; render();};
$('#q').oninput=()=>{ LIMITE=60; if(CAT_ABERTO){ CAT_ABERTO=false; } render(); }; $('#sort').onchange=()=>{ LIMITE=60; render(); };
$('#nav').onclick=e=>{const a=e.target.closest('a'); if(!a) return; e.preventDefault(); catSel=a.dataset.c||null; LIMITE=60; render(); window.scrollTo(0,0);};
$('#trocar').onclick=()=>{ const b=$('#perfilbox'); b.hidden=!b.hidden; if(!b.hidden) $('#perfil').focus(); };
$('#perfilbox').onsubmit=e=>{ e.preventDefault(); const v=$('#perfil').value.trim(); if(v) location.href='?perfil='+encodeURIComponent(v); };
document.addEventListener('click',e=>{const b=e.target.closest('.acts button,.btns button'); if(!b) return; e.stopPropagation(); if(marcar(b.dataset.id,b.dataset.a)) render();},true);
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
    :`<button type="button" class="mbtn" data-entrar>Entrar pra dar nota</button>`;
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
  const en=box.querySelector('[data-entrar]'); if(en) en.onclick=()=>abrirLogin('entrar','Entre ou crie uma conta (grátis) pra dar sua nota.');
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

// ---------- Catálogo de jogos de videogame (pra adicionar na sua coleção) ----------
let CAT_ABERTO=false, CAT_PLAT='', CAT_Q='', CAT_ORD='nome', CAT_LIM=48, CAT_EST='';
async function abrirCatalogo(plat=''){
  CAT_ABERTO=true; CAT_PLAT=plat; CAT_LIM=48; CAT_Q=''; CAT_EST='';
  $('#main').innerHTML='<div class="empty">Abrindo o catálogo…</div>';
  await carregarCatalogo(); renderCatalogo(); window.scrollTo(0,0);
}
function fecharCatalogo(){ CAT_ABERTO=false; render(); window.scrollTo(0,0); }
function jogosCatalogo(){
  const m={}; for(const j of Object.values(window.BANCO||{})) if(j.plataforma) m[j.id]=j;
  for(const j of Object.values(CATALOGO||{})) m[j.id]=j;
  return Object.values(m);
}
function cardCatalogo(j){
  const tem=MINHA_COLECAO.has(String(j.id));
  return card(j,true).replace('</article>',`<button type="button" class="addcol ${tem?'on':''}" data-col="${esc(j.id)}">${tem?'✓ Na minha coleção':'+ Adicionar à coleção'}</button></article>`);
}
function renderCatalogo(){
  const todos=jogosCatalogo(); const cnt={}; todos.forEach(j=>cnt[j.plataforma]=(cnt[j.plataforma]||0)+1);
  $('#count').textContent=`Catálogo · ${todos.length} jogos de videogame`;
  $('#nav').innerHTML='<a href="#" data-sair-cat><i style="--c:var(--text)"></i>← Voltar pra biblioteca</a>'+PLAT_ORD.filter(p=>cnt[p]).map(p=>`<a href="#" data-cat-plat="${p}" class="${CAT_PLAT===p?'on':''}" style="--c:var(--accent)"><i></i>${esc(PLAT[p])}<span>${cnt[p]}</span></a>`).join('');
  const topo=`<div class="cat-topo"><button type="button" class="ver-todos" data-sair-cat>← Voltar pra biblioteca</button>${EU?`<span>Você tem <b>${MINHA_COLECAO.size}</b> ${MINHA_COLECAO.size===1?'jogo':'jogos'} de console na coleção</span>`:'<span><button type="button" class="link" data-entrar-cat>Entre ou crie uma conta</button> pra montar sua coleção</span>'}</div>`;
  if(!CAT_PLAT){
    const fab={}; PLAT_ORD.filter(p=>cnt[p]).forEach(p=>(fab[PLAT_FAB[p]||'Outros']=fab[PLAT_FAB[p]||'Outros']||[]).push(p));
    $('#main').innerHTML=topo+`<h1 class="cat-h1">Catálogo de jogos de videogame</h1><p class="sub" style="margin-left:0">Escolha um console. Abra qualquer jogo pra ver o que é, quanto tempo leva, trailer e conquistas, e adicione os que você tem ou já jogou na sua coleção.</p>`+
      Object.entries(fab).map(([f,ps])=>`<h2 class="cat-fab">${esc(f)}</h2><div class="consoles">${ps.sort((a,b)=>(PLAT_ANO[a]||0)-(PLAT_ANO[b]||0)).map(p=>{
        const meus=[...MINHA_COLECAO].filter(id=>todos.find(j=>String(j.id)===id&&j.plataforma===p)).length;
        const capas=todos.filter(j=>j.plataforma===p&&j.cover).sort((a,b)=>(b.mc||0)-(a.mc||0)).slice(0,3);
        return `<button type="button" class="console" data-cat-plat="${p}"><div class="c-capas">${capas.map(j=>`<img loading="lazy" src="${esc(j.cover)}" alt="">`).join('')}</div><b>${esc(PLAT[p])}</b><small>${PLAT_ANO[p]||''} · ${cnt[p]} jogos${meus?` · <em>${meus} na coleção</em>`:''}</small></button>`;}).join('')}</div>`).join('');
    return;
  }
  const q=semAcento(CAT_Q.trim());
  let lst=todos.filter(j=>j.plataforma===CAT_PLAT);
  const ests={}; lst.forEach(j=>ests[j.cat]=(ests[j.cat]||0)+1);
  if(CAT_EST) lst=lst.filter(j=>j.cat===CAT_EST);
  if(q) lst=lst.filter(j=>{ if(!j.busca) prepararJogo(j); return q.split(/\s+/).every(w=>j.busca.includes(w)); });
  const ord={nome:(a,b)=>a.nome.localeCompare(b.nome),ano:(a,b)=>(a.ord||9e9)-(b.ord||9e9),nota:(a,b)=>(b.mc??-1)-(a.mc??-1),meus:(a,b)=>(MINHA_COLECAO.has(String(b.id))-MINHA_COLECAO.has(String(a.id)))||a.nome.localeCompare(b.nome)}[CAT_ORD];
  lst.sort(ord);
  $('#main').innerHTML=topo+`<div class="cat-cab"><button type="button" class="ver-todos" data-cat-plat="">← Todos os consoles</button><h1 class="cat-h1">${esc(PLAT[CAT_PLAT])} <small>${PLAT_FAB[CAT_PLAT]||''} · ${PLAT_ANO[CAT_PLAT]||''}</small></h1></div>
    <div class="cat-ferr"><input type="search" id="catq" placeholder="Buscar neste console…" value="${esc(CAT_Q)}"><select id="catord"><option value="nome">Nome (A–Z)</option><option value="ano">Lançamento</option><option value="nota">Maior nota</option><option value="meus">Os meus primeiro</option></select></div>
    <div class="cat-est"><button data-cat-est="" class="chip ${CAT_EST?'':'on'}">Todos</button>${CATS.filter(c=>ests[c[0]]).map(c=>`<button data-cat-est="${c[0]}" class="chip ${CAT_EST===c[0]?'on':''}">${esc(c[1].split(/[(:&]/)[0].trim())} <span>${ests[c[0]]}</span></button>`).join('')}</div>
    ${lst.length?`<div class="grid">${lst.slice(0,CAT_LIM).map(cardCatalogo).join('')}</div>`:'<div class="empty">Nenhum jogo com essa busca.</div>'}
    ${lst.length>CAT_LIM?`<button class="ver-todos" data-cat-mais>Mostrar mais (${lst.length-CAT_LIM} restantes)</button>`:''}`;
  $('#catord').value=CAT_ORD;
  const qi=$('#catq'); qi.oninput=()=>{ CAT_Q=qi.value; CAT_LIM=48; const pos=qi.selectionStart; renderCatalogo(); const n=$('#catq'); n.focus(); n.setSelectionRange(pos,pos); };
  $('#catord').onchange=e=>{ CAT_ORD=e.target.value; renderCatalogo(); };
}
$('#bcatalogo').onclick=()=>CAT_ABERTO?fecharCatalogo():abrirCatalogo();
document.addEventListener('click',async e=>{
  const s=e.target.closest('[data-sair-cat]'); if(s){ e.preventDefault(); fecharCatalogo(); return; }
  const en=e.target.closest('[data-entrar-cat]'); if(en){ abrirLogin('criar','Crie sua conta grátis pra montar sua coleção de jogos.'); return; }
  const cp=e.target.closest('[data-cat-plat]'); if(cp&&CAT_ABERTO){ e.preventDefault(); CAT_PLAT=cp.dataset.catPlat; CAT_LIM=48; CAT_Q=''; CAT_EST=''; renderCatalogo(); window.scrollTo(0,0); return; }
  const ce=e.target.closest('[data-cat-est]'); if(ce){ CAT_EST=ce.dataset.catEst; CAT_LIM=48; renderCatalogo(); return; }
  const cm=e.target.closest('[data-cat-mais]'); if(cm){ CAT_LIM+=48; renderCatalogo(); return; }
  const c=e.target.closest('[data-col]'); if(c){ e.stopPropagation(); const id=c.dataset.col; const tem=!MINHA_COLECAO.has(id);
    c.disabled=true; if(await mexerColecao(id,tem)){ if(CAT_ABERTO) renderCatalogo(); else render(); if(window.reabrirJogo) window.reabrirJogo(); } else c.disabled=false; }
});
