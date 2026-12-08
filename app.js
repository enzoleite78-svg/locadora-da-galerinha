// Biblioteca de jogos: carrega o banco de jogos caprichados e a biblioteca da Steam do perfil
const $=s=>document.querySelector(s);
const CFG=window.CONFIG||{};
const perfilPedido=new URLSearchParams(location.search).get('perfil');
let chaveMarcas='biblioteca-marcas', store={};
function lerMarcas(){ try{ store=JSON.parse(localStorage.getItem(chaveMarcas)||'{}')||{}; }catch{ store={}; } }
const save=()=>{ try{ localStorage.setItem(chaveMarcas,JSON.stringify(store)); }catch{} };

// Cor de cada estilo de jogo
const CORES={crime:'#f2705c',rpgaberto:'#b794f6',aventura:'#f5a54a',tiro:'#ff8a4c',souls:'#a8b3c4',horror:'#e5484d',narrativa:'#e58fd6',puzzle:'#3dd6e0',indie:'#f78fb3',metroid:'#8f9cff',plataforma:'#5fb0ff',rogue:'#ff6f91',arpg:'#d9a441',surv3d:'#8fd14f',sandbox2d:'#b6e05a',fazenda:'#4fd18b',rpgindie:'#d6a4ff',estrategia:'#f2c94c',simtrab:'#4cc3f0',simcorrida:'#2fa8e0',arcade:'#4f8df7',drift:'#7b7ff2',coopterror:'#d94a6a',party:'#ffd166',online:'#ff5d73',luta:'#ff4d4d',mmo:'#9b7bff',lego:'#f7d23e',casual:'#3fd1b0',software:'#7d8796',novo:'#8b95a5'};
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
  if(img.src.includes('library_600x900')&&!img.dataset.tentou){ img.dataset.tentou=1; img.classList.add('wide'); img.src=`${CDN(id)}/header.jpg`; return; }
  img.replaceWith(Object.assign(document.createElement('div'),{className:'nome-sem-capa',textContent:img.alt||'Sem capa'}));
}

async function getJSON(u){
  const r=await fetch(u);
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
  $('#titulo').textContent=DONO?'Minha Biblioteca':`Biblioteca de ${perfil.nome}`;
  if(perfil?.avatar){ $('#avatar').src=perfil.avatar; $('#avatar').hidden=false; }
  if(!DONO) document.title=`Biblioteca de ${perfil.nome}`;
  $('#minha').hidden=!perfilPedido;

  const vistos=new Set();
  for(const g of lista){
    const id=+(apelidos[g.id]||g.id); if(vistos.has(id)) continue; vistos.add(id);
    const b=banco[id]; const j=b?{...b}:basico(g);
    if(AO_VIVO){ j.jog=g.h||0; j.ult=g.u||0; }
    JOGOS.push(j);
  }
  const semCap=JOGOS.filter(j=>j.basico).length;
  if(semCap) avisos.push({t:`${semCap} ${semCap>1?'jogos ainda estão':'jogo ainda está'} sem capricho. Já dá pra abrir e ver trailer, imagens e a descrição da Steam. O texto explicando o jogo, o tempo pra zerar e as DLCs chegam quando o Claude caprichar.`});
  window._avisos=avisos;

  const _n=s=>(s||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,''); const FRPOS={};
  Object.values(fr||{}).forEach(f=>f.jogos.forEach((g,i)=>{ if(g[2]) FRPOS[_n(g[2])]=i; }));
  JOGOS.forEach(j=>{ j.fr=FRPOS[_n(j.nome)]??(1000+(j.ord||0)/1e8); j.hn=horasNum(j.horas);
    j.busca=semAcento([j.nome,j.steam,j.serie,j.dev.join(' '),j.pub.join(' '),CAT[j.cat].nome,j.generos.join(' '),j.pasta,j.oque].join(' ')); });

  F=[
   ['Porte','AAA',j=>j.porte==='AAA','porte'],['Porte','AA',j=>j.porte==='AA','porte'],['Porte','Indie',j=>j.porte==='Indie','porte'],
   ['Duração','Até 10h',j=>j.hn!=null&&j.hn<=10,'dur'],['Duração','10–30h',j=>j.hn>10&&j.hn<=30,'dur'],['Duração','30h+',j=>j.hn>30&&j.hn!==Infinity,'dur'],['Duração','Sem fim',j=>j.hn===Infinity,'dur'],
   ['Tipo','Coop',j=>j.coop,'x2'],['Tipo','Multiplayer',j=>j.multi,'x3'],['Tipo','Tem DLC',j=>j.dlc.length>0,'x1'],['Tipo','PT-BR',j=>j.ptbr,'x4'],['Tipo','Nota 85+',j=>j.mc>=85,'x5'],
   ['Meu progresso','✓ Zerados',j=>store[j.id]==='z','m'],['Meu progresso','★ Quero jogar',j=>store[j.id]==='w','m'],['Meu progresso','Não zerados',j=>store[j.id]!=='z','m2']
  ];
  if(AO_VIVO){
    F.push(['Meu progresso','Nunca joguei',j=>!j.jog,'m3']);
    $('#sort').insertAdjacentHTML('beforeend','<option value="jogados">Mais jogados</option><option value="recentes">Jogados recentemente</option>');
  }
  let html='',grupo=''; F.forEach((f,i)=>{ if(f[0]!==grupo){ if(grupo) html+='</div>'; grupo=f[0]; html+=`<div class="fgroup"><span>${grupo}</span>`; } html+=`<button class="chip" data-i="${i}">${f[1]}</button>`; });
  $('#filters').innerHTML=html+'</div>';

  render();
  const s=document.createElement('script'); s.src='detalhes-ui.js'; document.body.appendChild(s);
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
  if(mostrarCat) pills.push(`<span class="pill cat">${esc(c.nome.split(/[(:&]/)[0].trim())}</span>`);
  if(j.basico) pills.push('<span class="pill novo" title="Ainda sem o texto detalhado">sem capricho</span>');
  else pills.push(`<span class="pill h" title="${esc(j.horas)}">⏱ ${esc(horasCurto(j.horas))}</span>`);
  pills.push(mcPill(j.mc,j.mcAprox));
  if(AO_VIVO) pills.push(`<span class="pill play" title="Seu tempo de jogo na Steam">🎮 ${jogadas(j.jog).replace(' jogados','').replace(' jogadas','')}</span>`);
  return `<article class="card" id="j${j.id}" style="--c:${c.cor}" tabindex="0">
  <div class="poster">
    <img class="${/-wide|header\.jpg/.test(img)?'wide':''}" loading="lazy" src="${esc(img)}" alt="${esc(j.nome)}" data-id="${j.id}" onerror="capaFalhou(this)">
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
    longo:(a,b)=>((b.hn===Infinity?-1:b.hn??-1)-(a.hn===Infinity?-1:a.hn??-1)),jogados:(a,b)=>(b.jog||0)-(a.jog||0),recentes:(a,b)=>(b.ult||0)-(a.ult||0)};
  const zer=JOGOS.filter(j=>store[j.id]==='z').length;
  $('#count').textContent=`${list.length} de ${JOGOS.length} jogos · ${zer} zerados`;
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
