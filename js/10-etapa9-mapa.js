/* As Chaves de Cinza — ETAPA 9 (Mapa) + fechamento da ETAPA 8.
   Script clássico, carregado depois de 09 e antes do boot (08).

   PARTE 1 (pendências da Etapa 8):
   - MUNIÇÃO: arco/besta/funda consomem 1 munição por ataque
     (flecha/virote/bala de funda, itens do inventário). Sem
     munição, o ataque é BLOQUEADO com o motivo (performAttack
     chama ammoBlockForAttack/consumeAttackAmmo). NPC/monstro sem
     nenhum item de munição no inventário fica com o mestre
     (não bloqueia); personagem de jogador sempre precisa ter.
     Metade da munição gasta é recuperável após o combate, a
     critério do mestre (botão na barra da Etapa 9 / ficha).
   - LOJA E DISTRIBUIÇÃO: S.shop={stock:[...]} — o mestre monta
     a vitrine (item do catálogo ou livre, preço em moedas,
     pacote e estoque) e distribui itens/moedas direto da ficha
     (seção de itens) ou da loja; o jogador COMPRA com as próprias
     moedas (shopBuy) e o mestre REVALIDA saldo/preço/estoque
     quando o pedido chega pelo multiplayer (kind 'shopBuy').

   PARTE 2 (Etapa 9 — Mapa, referência Foundry sem copiar nada):
   - LUZES FIXAS na cena (sc.lights): posição, raio pleno +
     penumbra, cor, ligar/desligar. Entram nas MESMAS contas das
     luzes de token (computeVisionPolys/illuminationAt), que já
     respeitam paredes/portas pela linha de visão.
   - NOTAS DO MAPA (sc.mapNotes): pino clicável ligado ao
     DIÁRIO — salvar a nota escreve/atualiza o bloco dela em
     S.journal (marcador [mapa:<id>]). Nota secreta (padrão) só
     existe na mesa do mestre: NÃO entra no estado do jogador;
     nota pública viaja com título e texto.
   - PEÇAS SOLTAS (sc.props): imagem ou emoji (móvel, armadilha),
     com mover, GIRAR, REDIMENSIONAR e OCULTAR. Peça oculta não
     vai para o jogador; o campo nota da peça (ex.: CD da
     armadilha) é segredo do mestre e também não viaja.
   - MODELOS DE ÁREA AVULSOS (sc.templates): círculo, cone,
     linha e cubo colocados pelo mestre, que DESTACAM os tokens
     dentro (anel vermelho no desenho + lista na barra).
   - SONS POSICIONADOS (sc.sounds): fonte de áudio no mapa com
     raio e volume; o volume que cada aparelho toca cai com a
     distância até o token do personagem (positionalVolumeFor).
     O mestre liga/desliga; sem URL, nada toca (fica o marcador).
*/

// ============================================================
// PARTE 1A — MUNIÇÃO
// ============================================================
const AMMO_DEFS=[
 {key:'municao-flecha',name:'Flecha',icon:'🏹',kind:'ammo',
  ammoType:'flecha',pricePc:5,weight:0.05,stack:true,
  desc:'Munição de arco (curto/longo). Cada disparo consome 1.'},
 {key:'municao-virote',name:'Virote de besta',icon:'🎯',kind:'ammo',
  ammoType:'virote',pricePc:5,weight:0.05,stack:true,
  desc:'Munição de besta (leve, de mão ou pesada). Cada disparo consome 1.'},
 {key:'municao-bala',name:'Bala de funda',icon:'🪨',kind:'ammo',
  ammoType:'bala',pricePc:1,weight:0.05,stack:true,
  desc:'Munição de funda. Cada disparo consome 1.'}];
AMMO_DEFS.forEach(d=>{if(!MAGIC_ITEM_BY_KEY[d.key]){
  MAGIC_ITEMS.push(d);MAGIC_ITEM_BY_KEY[d.key]=d}});
const AMMO_LABEL={flecha:'flecha(s)',virote:'virote(s)',
  bala:'bala(s) de funda'};
// Tipo de munição que o ataque consome (ou '' se não usa). Vale
// pela propriedade "munição" OU pelo nome da arma (a arma mágica
// de item guarda props próprias, sem a palavra munição).
function attackAmmoType(atk){
  if(!atk)return'';
  const nm=normFxName(atk.weaponRef||atk.name||'');
  const props=normFxName(atk.props||'');
  const isAmmo=/municao/.test(props)
    ||/arco|besta|funda/.test(nm);
  if(!isAmmo)return'';
  if(/besta/.test(nm))return'virote';
  if(/funda/.test(nm))return'bala';
  if(/arco/.test(nm))return'flecha';
  return''}
function ammoItemOf(c,type){
  if(!c||!Array.isArray(c.items))return null;
  return c.items.find(i=>{const d=itemDef(i);
    return d&&d.kind==='ammo'&&d.ammoType===type})||null}
function ammoCount(c,type){
  const it=ammoItemOf(c,type);
  return it?Math.max(0,+it.qty||0):0}
// A cobrança vale p/ jogador sempre; p/ NPC/monstro, só quando
// ele CARREGA munição daquele tipo (senão o mestre conduz e o
// motor não inventa inventário de monstro).
function ammoEnforcedFor(c,type){
  if(!c||!type)return false;
  if(c.kind==='player')return true;
  return !!ammoItemOf(c,type)}
function ammoBlockForAttack(c,atk){
  const type=attackAmmoType(atk);
  if(!type||!ammoEnforcedFor(c,type))return null;
  if(ammoCount(c,type)>0)return null;
  return{code:'ammo',reason:'🏹 <b>'+esc(c.name)+'</b> está '
    +'<b>sem '+esc(AMMO_LABEL[type]||type)+'</b> p/ disparar '
    +'<b>'+esc(atk.name)+'</b> — compre na 🛒 Loja, peça ao '
    +'mestre ou troque de arma.'}}
// Consome 1 (chamado pelo performAttack DEPOIS de todos os
// bloqueios). Devolve a nota p/ o chat do ataque.
function consumeAttackAmmo(c,atk,opts){
  const type=attackAmmoType(atk);
  if(!type||!ammoEnforcedFor(c,type))return null;
  const it=ammoItemOf(c,type);
  if(!it||!(it.qty>0))return null;
  it.qty=Math.max(0,(+it.qty||0)-1);
  if(!c._ammoSpent||typeof c._ammoSpent!=='object')c._ammoSpent={};
  c._ammoSpent[type]=(+c._ammoSpent[type]||0)+1;
  const left=it.qty;
  if(left<=0)c.items=c.items.filter(x=>x.id!==it.id);
  return{type,left,note:'<br><span class="small">🏹 Munição: '
    +'gastou 1 '+esc((AMMO_LABEL[type]||type).replace('(s)',''))
    +' — restam <b>'+left+'</b>.</span>'}}
// Metade da munição GASTA volta após o combate — decisão do
// mestre (botão), nunca automática.
function recoverSpentAmmo(c,opts){
  opts=opts||{};
  if(!c)return{ok:false};
  const spent=(c._ammoSpent&&typeof c._ammoSpent==='object')
    ?c._ammoSpent:{};
  let total=0;const parts=[];
  Object.keys(spent).forEach(type=>{
    const back=Math.floor((+spent[type]||0)/2);
    if(back>0){
      const def=AMMO_DEFS.find(d=>d.ammoType===type);
      if(def){addItemToChar(c,def.key,back,{});total+=back;
        parts.push(back+' '+AMMO_LABEL[type])}}
    spent[type]=0});
  c._ammoSpent=spent;
  if(total>0){
    actionChat('Sistema','🏹 <b>'+esc(c.name)+'</b> recolhe '
      +'munição do campo de batalha (metade do gasto, pelo '
      +'mestre): <b>'+parts.join(', ')+'</b>.',opts);
    save();renderChars();renderEditor()}
  else if(!opts.quiet)showToast('🏹 '+c.name+' não tem munição '
    +'gasta p/ recolher (ou já recolheu).');
  return{ok:true,recovered:total}}

// CORREÇÃO FINAL 1 (29/12/2026): quem nasce com arma de munição
// (ou ficha SALVA que já tinha a arma e ZERO daquela munição)
// recebe a aljava inicial de 20 — sem isso o arqueiro novo não
// conseguia atacar (a cobrança da Etapa 9 bloqueava o disparo).
// O marcador c._starterAmmo[type] é gravado p/ cada tipo de arma
// que a ficha tem, TENHA recebido ou não: é ele que impede a
// migração de "completar" a munição de novo depois que o
// personagem gastar tudo ou comprar por conta própria.
const AMMO_STARTER_QTY=20;
function grantStartingAmmo(c,weaponNames){
  if(!c||typeof c!=='object')return[];
  if(!c._starterAmmo||typeof c._starterAmmo!=='object')
    c._starterAmmo={};
  const granted=[];
  const seen=new Set();
  (Array.isArray(weaponNames)?weaponNames:[]).forEach(name=>{
    if(!name)return;
    const type=attackAmmoType({name,weaponRef:name,
      props:(typeof WEAPONS!=='undefined'&&WEAPONS[name])
        ?WEAPONS[name][4]:''});
    if(!type||seen.has(type))return;
    seen.add(type);
    if(c._starterAmmo[type])return; // já resolvido nesta ficha
    c._starterAmmo[type]=true;
    if(ammoCount(c,type)>0)return; // já tem: não duplica
    const def=AMMO_DEFS.find(d=>d.ammoType===type);
    if(def){addItemToChar(c,def.key,AMMO_STARTER_QTY,{});
      granted.push(type)}});
  return granted}

// ============================================================
// PARTE 1B — MOEDAS, LOJA E DISTRIBUIÇÃO
// ============================================================
// Moedas da ficha: c.coins={po,pp,pc}. 1 po = 10 pp = 100 pc.
function coinsTotalPc(c){
  const k=(c&&c.coins)||{};
  return Math.max(0,Math.round((+k.po||0)*100+(+k.pp||0)*10
    +(+k.pc||0)))}
function setCoinsFromPc(c,totalPc){
  let t=Math.max(0,Math.round(+totalPc||0));
  const po=Math.floor(t/100);t-=po*100;
  const pp=Math.floor(t/10);const pc=t-pp*10;
  if(!c.coins||typeof c.coins!=='object')c.coins={};
  c.coins.po=po;c.coins.pp=pp;c.coins.pc=pc;
  return c.coins}
function payCoins(c,pricePc){
  const total=coinsTotalPc(c);
  const price=Math.max(0,Math.round(+pricePc||0));
  if(total<price)return false;
  setCoinsFromPc(c,total-price);return true}
function addCoinsPc(c,amountPc){
  setCoinsFromPc(c,coinsTotalPc(c)
    +Math.max(0,Math.round(+amountPc||0)))}
function formatPc(pc){
  let t=Math.max(0,Math.round(+pc||0));
  const po=Math.floor(t/100);t-=po*100;
  const pp=Math.floor(t/10);const c=t-pp*10;
  const parts=[];
  if(po)parts.push(po+' po');if(pp)parts.push(pp+' pp');
  if(c||!parts.length)parts.push(c+' pc');
  return parts.join(' ')}
function ensureShopState(){
  if(!S.shop||typeof S.shop!=='object'||Array.isArray(S.shop))
    S.shop={stock:[]};
  if(!Array.isArray(S.shop.stock))S.shop.stock=[];
  S.shop.stock=sanitizeShopStock(S.shop.stock);
  if(!S.shop.stock.length&&!S.shop.seeded
     &&(typeof SESSION==='undefined'||!SESSION
       ||SESSION.role==='gm')){
    S.shop.seeded=true;
    S.shop.stock=sanitizeShopStock([
      {itemKey:'pocao-cura',qty:-1,pricePc:5000,packQty:1},
      {itemKey:'municao-flecha',qty:-1,pricePc:100,packQty:20},
      {itemKey:'municao-virote',qty:-1,pricePc:100,packQty:20},
      {itemKey:'municao-bala',qty:-1,pricePc:20,packQty:20},
      {itemKey:'pocao-cura-maior',qty:3,pricePc:15000,packQty:1},
      {itemKey:'pergaminho-curar',qty:2,pricePc:7500,packQty:1}])}
  return S.shop}
function sanitizeShopStock(list){
  if(!Array.isArray(list))return[];
  return list.slice(0,60).map(raw=>{
    if(!raw||typeof raw!=='object')return null;
    const d=raw.itemKey?MAGIC_ITEM_BY_KEY[raw.itemKey]:null;
    const name=d?d.name:String(raw.name||'').slice(0,60).trim();
    if(!name)return null;
    return{id:typeof raw.id==='string'&&raw.id
        ?raw.id.slice(0,60):uid(),
      itemKey:d?d.key:'',name,
      qty:raw.qty===undefined||raw.qty===null||+raw.qty<0
        ?-1:Math.min(999,Math.round(+raw.qty||0)),
      pricePc:Math.max(0,Math.min(10000000,
        Math.round(+raw.pricePc||0))),
      packQty:Math.max(1,Math.min(99,
        Math.round(+raw.packQty||1)))}}).filter(Boolean)}
function shopStockEntry(stockId){
  ensureShopState();
  return S.shop.stock.find(s=>s.id===stockId)||null}
// Mestre entrega item direto na ficha (sem cobrar): usado pela
// loja (distribuição), pela ficha e pelos testes.
function gmGiveItemToChar(charId,keyOrName,qty,opts){
  opts=opts||{};
  const c=S.chars.find(x=>x.id===charId);
  if(!c)return{ok:false,reason:'personagem não encontrado'};
  const r=addItemToChar(c,keyOrName,
    Math.max(1,Math.min(99,Math.round(+qty||1))),{});
  if(!r.ok)return r;
  // 📜 ETAPA 12: item entregue entra na memória da sessão.
  if(typeof sessionEvent==='function')
    sessionEvent('item',{name:c.name,item:r.item.name,
      qty:Math.max(1,+qty||1)});
  if(!opts.quiet)actionChat('Sistema','🎁 O mestre entregou '
    +'<b>'+esc(r.item.name)+'</b> ×'+Math.max(1,+qty||1)
    +' a <b>'+esc(c.name)+'</b>.',opts);
  save();renderChars();renderEditor();
  if(typeof syncCharPatch==='function')
    syncCharPatch(c,{items:c.items,spells:c.spells});
  return{ok:true,item:r.item}}
function gmGiveCoins(charId,coins,opts){
  opts=opts||{};
  const c=S.chars.find(x=>x.id===charId);
  if(!c)return{ok:false,reason:'personagem não encontrado'};
  if(!c.coins||typeof c.coins!=='object')c.coins={po:0,pp:0,pc:0};
  const po=Math.max(0,Math.min(999999,Math.round(+coins.po||0)));
  const pp=Math.max(0,Math.min(999999,Math.round(+coins.pp||0)));
  const pc=Math.max(0,Math.min(999999,Math.round(+coins.pc||0)));
  if(!po&&!pp&&!pc)return{ok:false,reason:'nenhuma moeda'};
  c.coins.po+=po;c.coins.pp+=pp;c.coins.pc+=pc;
  // 📜 ETAPA 12: moedas entregues entram na memória da sessão.
  if(typeof sessionEvent==='function')
    sessionEvent('coins',{name:c.name,pc:po*100+pp*10+pc});
  if(!opts.quiet)actionChat('Sistema','💰 O mestre entregou '
    +'<b>'+formatPc(po*100+pp*10+pc)+'</b> a <b>'
    +esc(c.name)+'</b> (bolsa agora: '
    +formatPc(coinsTotalPc(c))+').',opts);
  save();renderChars();renderEditor();
  if(typeof syncCharPatch==='function')
    syncCharPatch(c,{coins:{...c.coins}});
  return{ok:true,coins:{...c.coins}}}
// Compra na loja: valida estoque e saldo, debita as moedas do
// PRÓPRIO personagem e entrega o item. O mestre revalida tudo
// quando o pedido vem do jogador (fromRemote) — saldo, preço e
// estoque são lidos da mesa do mestre, nunca do cliente.
function shopBuy(c,stockId,packs,opts){
  opts=opts||{};
  return optimisticWrap(()=>{
  const label='Loja';
  const fail=(reason,code)=>blockedAttempt(c?c.name:'Loja',label,
    reason,{...opts,code:code||'shop'});
  if(!c)return{ok:false,blocked:true,reason:'sem ficha'};
  if(!opts.fromRemote){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    if(!perm.edit&&actorRoleOf(opts)!=='gm')
      return fail('você não controla <b>'+esc(c.name)+'</b>',
        'permission')}
  ensureShopState();
  const entry=shopStockEntry(stockId);
  if(!entry)return fail('esse item <b>saiu da vitrine</b> '
    +'(o mestre mexeu na loja)','missing');
  const n=Math.max(1,Math.min(20,Math.round(+packs||1)));
  if(entry.qty>=0&&entry.qty<n)
    return fail('estoque insuficiente de <b>'+esc(entry.name)
      +'</b>: restam <b>'+entry.qty+'</b> pacote(s)','stock');
  const total=entry.pricePc*n;
  if(coinsTotalPc(c)<total)
    return fail('<b>'+esc(c.name)+'</b> tem <b>'
      +formatPc(coinsTotalPc(c))+'</b> e <b>'+esc(entry.name)
      +'</b> custa <b>'+formatPc(total)+'</b> — falta '
      +formatPc(total-coinsTotalPc(c))+'.','coins');
  payCoins(c,total);
  if(entry.qty>=0){entry.qty-=n;
    if(entry.qty<=0)S.shop.stock=S.shop.stock
      .filter(s=>s.id!==entry.id)}
  const give=addItemToChar(c,entry.itemKey||entry.name,
    entry.packQty*n,{});
  actionChat(c.name,'🛒 <b>'+esc(c.name)+'</b> comprou '
    +'<b>'+esc(entry.name)+'</b>'
    +(entry.packQty*n>1?' ×'+(entry.packQty*n):'')
    +(n>1?' ('+n+' pacotes)':'')
    +' por <b>'+formatPc(total)+'</b> — bolsa agora: <b>'
    +formatPc(coinsTotalPc(c))+'</b>.',opts);
  save();renderChars();renderEditor();
  if(typeof renderShop==='function')renderShop();
  if(!opts.fromRemote&&!isGM())
    sendCharAction({kind:'shopBuy',charId:c.id,
      stockId:entry.id,packs:n});
  return{ok:true,item:give.item,totalPc:total,
    coins:{...c.coins}}})}

// ============================================================
// PARTE 2 — ETAPA 9: DADOS DA CENA (luzes, notas, peças,
// modelos e sons posicionados)
// ============================================================
const STAGE9_LIMITS={lights:40,mapNotes:60,props:80,
  templates:30,sounds:20};
function s9str(v,max){return typeof v==='string'
  ?v.slice(0,max||80):''}
function s9num(v,min,max,def){
  const n=+v;if(!isFinite(n))return def;
  return Math.max(min,Math.min(max,n))}
function s9color(v,def){
  return /^#[0-9a-f]{6}$/i.test(v||'')?v:def}
function sanitizeSceneLight(l){
  if(!l||typeof l!=='object')return null;
  return{id:s9str(l.id,60)||uid(),
    name:s9str(l.name,40)||'Luz',
    x:s9num(l.x,-50,500,2.5),y:s9num(l.y,-50,500,2.5),
    brightM:s9num(l.brightM,0,60,6),dimM:s9num(l.dimM,0,60,6),
    color:s9color(l.color,'#fbbf24'),on:l.on!==false}}
function sanitizeMapNote(n){
  if(!n||typeof n!=='object')return null;
  return{id:s9str(n.id,60)||uid(),
    x:s9num(n.x,-50,500,2.5),y:s9num(n.y,-50,500,2.5),
    title:s9str(n.title,80)||'Nota',
    body:s9str(n.body,2000),icon:s9str(n.icon,8)||'📌',
    public:!!n.public}}
function sanitizeSceneProp(p){
  if(!p||typeof p!=='object')return null;
  const img=s9str(p.img,300000);
  return{id:s9str(p.id,60)||uid(),
    x:s9num(p.x,-50,500,2),y:s9num(p.y,-50,500,2),
    w:s9num(p.w,0.25,20,1),h:s9num(p.h,0.25,20,1),
    rotation:Math.round(s9num(p.rotation,-360,360,0))%360,
    img:(/^data:image\//.test(img)||/^https?:\/\//.test(img)
      ||/\.(webp|png|jpe?g|gif)$/i.test(img))?img:'',
    emoji:s9str(p.emoji,8)||'🪑',
    label:s9str(p.label,40),
    hidden:!!p.hidden,note:s9str(p.note,500)}}
const TEMPLATE_SHAPES=['circulo','cone','linha','cubo'];
function sanitizeSceneTemplate(t){
  if(!t||typeof t!=='object')return null;
  return{id:s9str(t.id,60)||uid(),
    shape:TEMPLATE_SHAPES.includes(t.shape)?t.shape:'circulo',
    x:s9num(t.x,-50,500,5),y:s9num(t.y,-50,500,5),
    sizeM:s9num(t.sizeM,1.5,60,6),
    widthM:s9num(t.widthM,1.5,15,1.5),
    angle:s9num(t.angle,-Math.PI*2,Math.PI*2,0),
    color:s9color(t.color,'#ef4444'),
    label:s9str(t.label,40)||'Molde'}}
function sanitizeSceneSound(s){
  if(!s||typeof s!=='object')return null;
  const url=s9str(s.url,300000);
  return{id:s9str(s.id,60)||uid(),
    x:s9num(s.x,-50,500,2.5),y:s9num(s.y,-50,500,2.5),
    title:s9str(s.title,60)||'Som',
    url:(/^https?:\/\//.test(url)||/^data:audio\//.test(url))
      ?url:'',
    radiusM:s9num(s.radiusM,1.5,90,9),
    volume:s9num(s.volume,0,1,0.8),
    on:!!s.on,loop:s.loop!==false}}
// Sanitiza preservando a IDENTIDADE dos objetos já limpos
// (ensureScene9 roda a cada draw via drawStage9 — trocar os
// objetos a cada quadro quebraria referências da UI/testes).
function s9CleanList(list,sanitize,limit){
  if(!Array.isArray(list))return[];
  const out=[];
  for(const raw of list){
    const clean=sanitize(raw);
    if(!clean)continue;
    out.push(JSON.stringify(clean)===JSON.stringify(raw)
      ?raw:clean);
    if(out.length>=limit)break}
  return out}
function ensureScene9(sc){
  if(!sc||typeof sc!=='object')return sc;
  sc.lights=s9CleanList(sc.lights,sanitizeSceneLight,
    STAGE9_LIMITS.lights);
  sc.mapNotes=s9CleanList(sc.mapNotes,sanitizeMapNote,
    STAGE9_LIMITS.mapNotes);
  sc.props=s9CleanList(sc.props,sanitizeSceneProp,
    STAGE9_LIMITS.props);
  sc.templates=s9CleanList(sc.templates,sanitizeSceneTemplate,
    STAGE9_LIMITS.templates);
  sc.sounds=s9CleanList(sc.sounds,sanitizeSceneSound,
    STAGE9_LIMITS.sounds);
  return sc}
// Fontes de luz FIXAS no formato que o motor de luz já entende
// (mesmos campos dos tokens): entram em lightSourcesInScene e,
// portanto, em computeVisionPolys/illuminationAt/drawLightGlow —
// sempre bloqueadas por paredes/portas pela linha de visão.
function sceneLightSources(sc){
  if(!sc)return[];
  ensureScene9(sc);
  return sc.lights.filter(l=>l.on&&(l.brightM+l.dimM)>0)
    .map(l=>({id:'luz-'+l.id,x:l.x-0.5,y:l.y-0.5,size:1,
      name:l.name,visible:true,fixedLight:true,
      lightBrightM:l.brightM,lightDimM:l.dimM,
      lightKind:'custom',lightOn:true}))}
function addSceneLight(sc,data){
  ensureScene9(sc);
  const l=sanitizeSceneLight({id:uid(),...(data||{})});
  sc.lights.push(l);invalidateVision();save();draw();
  return l}
function addMapNote(sc,data){
  ensureScene9(sc);
  const n=sanitizeMapNote({id:uid(),...(data||{})});
  sc.mapNotes.push(n);save();draw();
  return n}
function addSceneProp(sc,data){
  ensureScene9(sc);
  const p=sanitizeSceneProp({id:uid(),...(data||{})});
  sc.props.push(p);save();draw();
  return p}
function addSceneTemplate(sc,data){
  ensureScene9(sc);
  const t=sanitizeSceneTemplate({id:uid(),...(data||{})});
  sc.templates.push(t);save();draw();
  return t}
function addSceneSound(sc,data){
  ensureScene9(sc);
  const s=sanitizeSceneSound({id:uid(),...(data||{})});
  sc.sounds.push(s);save();draw();
  return s}
// ----- Nota <-> Diário -----
// O bloco da nota no diário é delimitado pelo marcador com o id
// dela: salvar de novo ATUALIZA o bloco (não duplica); apagar a
// nota apaga o bloco. Função pura sobre o texto (testável).
function journalNoteBlock(note,sceneName){
  return '📌 [mapa:'+note.id+'] '+note.title
    +' — '+(sceneName||'cena')+'\n'+(note.body||'')}
function upsertJournalNote(journal,note,sceneName){
  const text=String(journal||'');
  const marker='📌 [mapa:'+note.id+']';
  const block=journalNoteBlock(note,sceneName);
  const i=text.indexOf(marker);
  if(i<0)return (text?text.replace(/\s+$/,'')+'\n\n':'')+block+'\n';
  // Bloco vai até a próxima nota do mapa ou o fim do texto.
  const rest=text.slice(i);
  const next=rest.indexOf('\n📌 [mapa:',1);
  const end=next<0?text.length:i+next;
  return text.slice(0,i)+block+'\n'+text.slice(end)}
function removeJournalNote(journal,noteId){
  const text=String(journal||'');
  const marker='📌 [mapa:'+noteId+']';
  const i=text.indexOf(marker);
  if(i<0)return text;
  const rest=text.slice(i);
  const next=rest.indexOf('\n📌 [mapa:',1);
  const end=next<0?text.length:i+next;
  return (text.slice(0,i)+text.slice(end)).replace(/\n{3,}/g,'\n\n')}
// Salvar nota pelo mestre: atualiza o objeto, o bloco no diário
// e o textarea (se o mestre estiver com ele aberto).
function saveMapNote(sc,note){
  if(!isGM())return note;
  S.journal=upsertJournalNote(S.journal,note,sc?sc.name:'');
  const w=typeof activeWorld==='function'?activeWorld():null;
  if(w)w.journal=S.journal;
  const j=$('#journal');if(j&&document.activeElement!==j)
    j.value=S.journal;
  save();return note}
function deleteMapNote(sc,noteId){
  ensureScene9(sc);
  sc.mapNotes=sc.mapNotes.filter(n=>n.id!==noteId);
  if(isGM()){S.journal=removeJournalNote(S.journal,noteId);
    const w=typeof activeWorld==='function'?activeWorld():null;
    if(w)w.journal=S.journal;
    const j=$('#journal');if(j)j.value=S.journal}
  save();draw()}
// ----- Modelos de área avulsos: geometria e alvos -----
function pointInTemplate(x,y,tpl,metersPer){
  const mp=metersPer||1.5;
  if(!tpl)return false;
  if(tpl.shape==='cubo'){
    const half=(tpl.sizeM||0)/2;
    return Math.abs(x-tpl.x)*mp<=half+1e-9
      &&Math.abs(y-tpl.y)*mp<=half+1e-9}
  if(tpl.shape==='circulo')
    return Math.hypot(x-tpl.x,y-tpl.y)*mp<=(tpl.sizeM||0)+1e-9;
  // cone e linha partem da ORIGEM (x,y) na direção do ângulo.
  const dx=x-tpl.x,dy=y-tpl.y;
  const distM=Math.hypot(dx,dy)*mp;
  if(distM>(tpl.sizeM||0)+1e-9)return false;
  if(distM<1e-9)return true;
  let da=Math.atan2(dy,dx)-(tpl.angle||0);
  while(da>Math.PI)da-=Math.PI*2;
  while(da<-Math.PI)da+=Math.PI*2;
  if(tpl.shape==='cone')
    return Math.abs(da)<=Math.atan(0.5)+1e-9;
  // linha: distância perpendicular ao eixo <= metade da largura.
  const perp=Math.abs(Math.sin(da))*distM;
  const along=Math.cos(da)*distM;
  return along>=-1e-9&&perp<=(tpl.widthM||1.5)/2+1e-9}
function tokenInTemplate(t,tpl,sc){
  if(!t||!tpl)return false;
  const c=tokenCenterOf(t);
  return pointInTemplate(c.x,c.y,tpl,sc?sc.metersPer:1.5)}
function templateTargets(tpl,sc){
  sc=sc||scene();if(!sc||!tpl)return[];
  return (sc.tokens||[]).filter(t=>t.visible!==false
    &&tokenInTemplate(t,tpl,sc))}
// ----- Sons posicionados: volume pela distância -----
// 1 no centro, 0 na borda do raio (queda linear), 0 fora. O
// volume final é volume da fonte × este fator.
function positionalVolumeFor(snd,distM){
  if(!snd||!snd.on)return 0;
  const r=Math.max(0.1,+snd.radiusM||9);
  const d=Math.max(0,+distM||0);
  if(d>=r)return 0;
  return Math.max(0,Math.min(1,(+snd.volume||0)))*(1-d/r)}
const s9AudioEls=new Map(); // soundId -> <audio>
function s9ViewerToken(){
  const sc=scene();if(!sc)return null;
  if(typeof viewerToken==='function'){
    const vt=viewerToken();if(vt)return vt}
  if(selId){const t=sc.tokens.find(x=>x.id===selId);if(t)return t}
  if(SESSION&&SESSION.charId)
    return sc.tokens.find(t=>t.charId===SESSION.charId)||null;
  return sc.tokens.find(t=>{const c=charOfToken(t);
    return c&&c.kind==='player'})||null}
function updatePositionalAudio(){
  const sc=scene();if(!sc)return;
  ensureScene9(sc);
  const vt=s9ViewerToken();
  const vc=vt?tokenCenterOf(vt):null;
  const mp=sc.metersPer||1.5;
  const alive=new Set();
  (sc.sounds||[]).forEach(snd=>{
    if(!snd.on||!snd.url)return;
    alive.add(snd.id);
    let el=s9AudioEls.get(snd.id);
    if(!el){el=document.createElement('audio');
      el.preload='auto';s9AudioEls.set(snd.id,el)}
    if(el.dataset.s9src!==snd.url){el.src=snd.url;
      el.dataset.s9src=snd.url}
    el.loop=snd.loop!==false;
    const distM=vc?Math.hypot(vc.x-snd.x,vc.y-snd.y)*mp:9999;
    el.volume=Math.max(0,Math.min(1,
      positionalVolumeFor(snd,distM)));
    if(el.paused){try{const p=el.play();
      if(p&&p.catch)p.catch(()=>{})}catch(e){}}});
  for(const[id,el]of s9AudioEls){
    if(!alive.has(id)){try{el.pause()}catch(e){}
      s9AudioEls.delete(id)}}}

// ============================================================
// DESENHO (chamado de draw() em js/02, dentro do recorte da cena)
// ============================================================
function drawStage9(sc,g){
  if(!sc)return;
  ensureScene9(sc);
  const mp=sc.metersPer||1.5,gmView=!isPlayerView();
  // --- Peças soltas: sob os tokens, sobre o fundo ---
  (sc.props||[]).forEach(p=>{
    if(p.hidden&&!gmView)return; // jogador nem recebe a oculta
    const cx=p.x*g,cy=p.y*g,w=p.w*g,h=p.h*g;
    ctx.save();
    if(p.hidden)ctx.globalAlpha=.45;
    ctx.translate(cx,cy);ctx.rotate((p.rotation||0)*Math.PI/180);
    const im=p.img?getImg(p.img):null;
    if(im&&im.complete&&im.naturalWidth>0)
      ctx.drawImage(im,-w/2,-h/2,w,h);
    else{
      ctx.fillStyle='rgba(233,228,216,.20)';
      ctx.strokeStyle='rgba(122,46,31,.75)';
      ctx.lineWidth=1.5/cam.z;
      ctx.fillRect(-w/2,-h/2,w,h);ctx.strokeRect(-w/2,-h/2,w,h);
      ctx.font=Math.min(w,h)*0.62+'px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(p.emoji||'🪑',0,1)}
    if(p.hidden){ctx.font=Math.max(11,13/cam.z)+'px sans-serif';
      ctx.textAlign='center';ctx.fillText('🙈',w/2-8/cam.z,-h/2+8/cam.z)}
    ctx.restore();
    if(p.label&&(gmView||!p.hidden)){
      ctx.save();ctx.font=`bold ${Math.max(10,11/cam.z)}px sans-serif`;
      ctx.textAlign='center';ctx.fillStyle='#fff';
      ctx.shadowColor='#000';ctx.shadowBlur=4;
      ctx.fillText(p.label,cx,cy+p.h*g/2+Math.max(10,12/cam.z));
      ctx.restore()}});
  // --- Modelos avulsos (+ prévia em posicionamento) ---
  const tplList=[...(sc.templates||[])];
  if(s9TplPreview)tplList.push({...s9TplPreview,id:'__prev'});
  tplList.forEach(tpl=>{
    const cx=tpl.x*g,cy=tpl.y*g;
    ctx.save();
    ctx.fillStyle=(tpl.color||'#ef4444')+'3d';
    ctx.strokeStyle=tpl.color||'#ef4444';
    ctx.lineWidth=2.5/cam.z;
    ctx.setLineDash([9/cam.z,6/cam.z]);
    ctx.beginPath();
    if(tpl.shape==='circulo')
      ctx.arc(cx,cy,tpl.sizeM/mp*g,0,7);
    else if(tpl.shape==='cubo'){const half=tpl.sizeM/mp*g/2;
      ctx.rect(cx-half,cy-half,half*2,half*2)}
    else{const ux=Math.cos(tpl.angle||0),uy=Math.sin(tpl.angle||0);
      const len=tpl.sizeM/mp*g;
      if(tpl.shape==='linha'){const halfW=(tpl.widthM||1.5)/mp*g/2;
        const px2=-uy*halfW,py2=ux*halfW;
        ctx.moveTo(cx+px2,cy+py2);ctx.lineTo(cx+ux*len+px2,cy+uy*len+py2);
        ctx.lineTo(cx+ux*len-px2,cy+uy*len-py2);ctx.lineTo(cx-px2,cy-py2);
        ctx.closePath()}
      else{const halfA=Math.atan(0.5);
        ctx.moveTo(cx,cy);
        ctx.arc(cx,cy,len,(tpl.angle||0)-halfA,(tpl.angle||0)+halfA);
        ctx.closePath()}}
    ctx.fill();ctx.stroke();ctx.setLineDash([]);
    ctx.font=`bold ${Math.max(10,11/cam.z)}px sans-serif`;
    ctx.textAlign='center';ctx.fillStyle=tpl.color||'#ef4444';
    ctx.shadowColor='#000';ctx.shadowBlur=4;
    ctx.fillText('📐 '+tpl.label,cx,
      cy-(tpl.shape==='circulo'||tpl.shape==='cubo'
        ?tpl.sizeM/mp*g:0)-8/cam.z);
    ctx.restore();
    // Alvos destacados: anel vermelho pulsante nos tokens dentro.
    if(tpl.id!=='__prev')templateTargets(tpl,sc).forEach(t=>{
      if(!tokenVisibleToViewer(t))return;
      const tp=tokenPx(t);
      ctx.save();
      ctx.strokeStyle='#ef4444';ctx.lineWidth=3.5/cam.z;
      ctx.beginPath();
      ctx.arc(tp.x+tp.r,tp.y+tp.r,tp.r+6/cam.z,0,7);ctx.stroke();
      ctx.restore()})});
  // --- Luzes fixas: marcador + anéis dos raios ---
  (sc.lights||[]).forEach(l=>{
    const cx=l.x*g,cy=l.y*g;
    if(gmView||sc.dynamicLight){
      ctx.save();
      if(l.on&&(l.brightM+l.dimM)>0){
        ctx.strokeStyle=l.color;ctx.globalAlpha=.55;
        ctx.lineWidth=1.8/cam.z;ctx.setLineDash([6/cam.z,5/cam.z]);
        if(l.brightM>0){ctx.beginPath();
          ctx.arc(cx,cy,l.brightM/mp*g,0,7);ctx.stroke()}
        ctx.globalAlpha=.3;ctx.beginPath();
        ctx.arc(cx,cy,(l.brightM+l.dimM)/mp*g,0,7);ctx.stroke();
        ctx.setLineDash([])}
      ctx.globalAlpha=l.on?1:.4;
      ctx.font=Math.max(13,g*.34)+'px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.shadowColor='#000';ctx.shadowBlur=4;
      ctx.fillText('💡',cx,cy);ctx.restore()}
    if(gmView){ctx.save();
      ctx.font=`bold ${Math.max(9,10/cam.z)}px sans-serif`;
      ctx.textAlign='center';ctx.fillStyle=l.color;
      ctx.shadowColor='#000';ctx.shadowBlur=4;
      ctx.fillText(l.name+(l.on?'':' (apagada)'),cx,cy+g*.42);
      ctx.restore()}});
  // --- Sons posicionados: marcador (mestre) / fonte ligada ---
  (sc.sounds||[]).forEach(snd=>{
    if(!gmView&&!snd.on)return;
    const cx=snd.x*g,cy=snd.y*g;
    ctx.save();
    if(gmView){ctx.strokeStyle='rgba(34,211,238,.4)';
      ctx.lineWidth=1.5/cam.z;ctx.setLineDash([5/cam.z,5/cam.z]);
      ctx.beginPath();ctx.arc(cx,cy,snd.radiusM/mp*g,0,7);
      ctx.stroke();ctx.setLineDash([])}
    ctx.font=Math.max(12,g*.3)+'px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor='#000';ctx.shadowBlur=4;
    ctx.fillText(snd.on?'🔊':'🔈',cx,cy);ctx.restore()});
  // --- Notas do mapa: pinos clicáveis ---
  (sc.mapNotes||[]).forEach(n=>{
    if(!gmView&&!n.public)return; // secreta: nem o pino
    const cx=n.x*g,cy=n.y*g;
    ctx.save();
    ctx.beginPath();ctx.arc(cx,cy,Math.max(10,g*.26),0,7);
    ctx.fillStyle=n.public?'rgba(37,99,235,.92)'
      :'rgba(122,46,31,.92)';
    ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2/cam.z;
    ctx.stroke();
    ctx.font=Math.max(11,g*.3)+'px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(n.public?'📌':'🔒',cx,cy+1);
    ctx.font=`bold ${Math.max(9,10/cam.z)}px sans-serif`;
    ctx.fillStyle='#fff';ctx.shadowColor='#000';ctx.shadowBlur=4;
    ctx.fillText(n.title,cx,cy+Math.max(13,g*.34));
    ctx.restore()});
  if(typeof updatePositionalAudio==='function')
    updatePositionalAudio()}
// Acerto de clique nos objetos da etapa 9 (coordenadas do MUNDO
// em px, como o resto do canvas). Ordem: nota > som > luz >
// peça > molde.
function stage9HitAt(wx,wy,sc){
  sc=sc||scene();if(!sc)return null;
  ensureScene9(sc);
  const g=sc.grid,gmView=!isPlayerView();
  const ptHit=(o,pad)=>Math.hypot(wx-o.x*g,wy-o.y*g)
    <=Math.max(13/cam.z,g*.3)+(pad||0);
  for(let i=sc.mapNotes.length-1;i>=0;i--){const n=sc.mapNotes[i];
    if(!gmView&&!n.public)continue;
    if(ptHit(n))return{kind:'note',obj:n}}
  if(gmView){
    for(let i=sc.sounds.length-1;i>=0;i--){const s=sc.sounds[i];
      if(ptHit(s))return{kind:'sound',obj:s}}
    for(let i=sc.lights.length-1;i>=0;i--){const l=sc.lights[i];
      if(ptHit(l))return{kind:'light',obj:l}}}
  for(let i=sc.props.length-1;i>=0;i--){const p=sc.props[i];
    if(p.hidden&&!gmView)continue;
    // ponto no referencial girado da peça
    const dx=wx-p.x*g,dy=wy-p.y*g;
    const a=-(p.rotation||0)*Math.PI/180;
    const lx=dx*Math.cos(a)-dy*Math.sin(a);
    const ly=dx*Math.sin(a)+dy*Math.cos(a);
    if(Math.abs(lx)<=p.w*g/2&&Math.abs(ly)<=p.h*g/2)
      return{kind:'prop',obj:p}}
  if(gmView)for(let i=sc.templates.length-1;i>=0;i--){
    const t=sc.templates[i];
    if(pointInTemplate(wx/g,wy/g,t,sc.metersPer))
      return{kind:'template',obj:t}}
  return null}

// ============================================================
// INTERAÇÃO (ferramentas próprias + arrasto de objetos)
// Captura no #stage: roda ANTES dos handlers do canvas quando a
// ferramenta é da etapa 9 ou o clique acerta um objeto/pino —
// nos demais casos, não interfere em nada.
// ============================================================
let s9Sel=null; // {kind,id}
let s9Drag=null;
let s9TplPreview=null;
let s9TplShape='circulo';
const S9_TOOLS=['luz','nota','peca','molde','som','objetos'];
function s9WorldFromEvent(e){
  const r=cv.getBoundingClientRect();
  const sx=e.clientX-r.left,sy=e.clientY-r.top;
  return s2w(sx,sy)}
function s9Find(kind,id){
  const sc=scene();if(!sc)return null;
  ensureScene9(sc);
  const coll={light:sc.lights,note:sc.mapNotes,prop:sc.props,
    template:sc.templates,sound:sc.sounds}[kind];
  return coll?coll.find(o=>o.id===id)||null:null}
function s9Select(kind,id){s9Sel=kind&&id?{kind,id}:null;
  renderStage9Bar();draw()}
function s9RemoveSelected(){
  if(!s9Sel)return;
  const sc=scene(),{kind,id}=s9Sel;
  pushUndo('apagar objeto do mapa');
  if(kind==='note')deleteMapNote(sc,id);
  else{ensureScene9(sc);
    const key={light:'lights',prop:'props',
      template:'templates',sound:'sounds'}[kind];
    if(key)sc[key]=sc[key].filter(o=>o.id!==id);
    if(kind==='sound')updatePositionalAudio();
    if(kind==='light')invalidateVision();
    save()}
  s9Sel=null;renderStage9Bar();draw()}
(function bindStage9Pointer(){
  const stageEl=$('#stage');if(!stageEl)return;
  stageEl.addEventListener('pointerdown',e=>{
    if(e.button!==0||typeof scene!=='function'||!scene())return;
    const sc=scene(),g=sc.grid;
    const[wx,wy]=s9WorldFromEvent(e);
    const mine=S9_TOOLS.includes(tool);
    // Molde em posicionamento: clique confirma.
    if(s9TplPreview&&isGM()&&!viewAsPlayer){
      const tpl=addSceneTemplate(sc,{...s9TplPreview});
      s9TplPreview=null;s9Select('template',tpl.id);
      actionChat('Sistema','📐 Molde <b>'+esc(tpl.label)
        +'</b> colocado — dentro: <b>'
        +(templateTargets(tpl,sc).map(t=>esc(t.name)).join(', ')
          ||'ninguém')+'</b>.');
      e.stopPropagation();e.preventDefault();return}
    if(mine&&isGM()&&!viewAsPlayer){
      e.stopPropagation();e.preventDefault();
      const cellX=Math.floor(wx/g)+0.5,cellY=Math.floor(wy/g)+0.5;
      if(tool==='luz'){
        const l=addSceneLight(sc,{name:'Luz '+(sc.lights.length+1),
          x:cellX,y:cellY,brightM:6,dimM:6});
        s9Select('light',l.id);return}
      if(tool==='nota'){
        const title=prompt('📌 Título da nota do mapa:','Segredo');
        if(title===null)return;
        const body=prompt('Texto da nota (vai p/ o 📜 Diário, '
          +'ligado a este pino):','');
        const n=addMapNote(sc,{x:cellX,y:cellY,
          title:title.slice(0,80)||'Nota',body:body||'',
          public:false});
        saveMapNote(sc,n);s9Select('note',n.id);return}
      if(tool==='peca'){
        const selEl=$('#s9PropEmoji');
        const p=addSceneProp(sc,{x:cellX,y:cellY,
          emoji:selEl?selEl.value:'🪑',label:''});
        s9Select('prop',p.id);return}
      if(tool==='som'){
        const url=prompt('🔊 URL do áudio desta fonte '
          +'(vazio = só o marcador, sem tocar):','');
        if(url===null)return;
        const s=addSceneSound(sc,{x:cellX,y:cellY,
          title:'Som '+(sc.sounds.length+1),url:url.trim(),
          radiusM:9,volume:0.8,on:false});
        s9Select('sound',s.id);return}
      if(tool==='molde'){
        s9TplPreview=sanitizeSceneTemplate({shape:s9TplShape,
          x:wx/g,y:wy/g,sizeM:s9TplShape==='circulo'?6
            :s9TplShape==='cubo'?6:9,widthM:1.5,angle:0,
          label:'Molde de '+s9TplShape});
        draw();return}
      if(tool==='objetos'){
        const hit=stage9HitAt(wx,wy,sc);
        if(hit){s9Select(hit.kind,hit.obj.id);
          s9Drag={kind:hit.kind,id:hit.obj.id,mode:'move',
            dx:wx-hit.obj.x*g,dy:wy-hit.obj.y*g,moved:false};
          if(hit.kind==='note')openMapNote(hit.obj)}
        else s9Select(null);return}
      return}
    // Ferramentas comuns: clicar num PINO de nota abre a nota.
    if((tool==='select'||tool==='pick')&&!spaceDown){
      const hit=stage9HitAt(wx,wy,sc);
      if(hit&&hit.kind==='note'){
        e.stopPropagation();e.preventDefault();
        if(isGM()&&!viewAsPlayer)s9Select('note',hit.obj.id);
        openMapNote(hit.obj);return}
      // Mestre com a ferramenta Mover: arrastar peça/luz/som/
      // molde direto (sem precisar trocar de ferramenta).
      if(tool==='select'&&isGM()&&!viewAsPlayer&&hit
         &&hit.kind!=='note'){
        e.stopPropagation();e.preventDefault();
        s9Select(hit.kind,hit.obj.id);
        s9Drag={kind:hit.kind,id:hit.obj.id,
          mode:e.shiftKey?'rotate':(e.altKey?'resize':'move'),
          dx:wx-hit.obj.x*g,dy:wy-hit.obj.y*g,
          startX:wx,startY:wy,
          orig:{...hit.obj},moved:false};
        if(e.shiftKey)showToast('🔄 Girando '+hit.kind
          +' — arraste em volta do centro (Esc solta).');
        else if(e.altKey)showToast('↔️ Redimensionando — '
          +'arraste p/ longe/perto do centro.');return}}
  },true);
  addEventListener('pointermove',e=>{
    const sc=typeof scene==='function'?scene():null;
    if(!sc)return;
    const[wx,wy]=s9WorldFromEvent(e),g=sc.grid;
    if(s9TplPreview){
      const dx=wx/g-s9TplPreview.x,dy=wy/g-s9TplPreview.y;
      if(s9TplPreview.shape==='cone'||s9TplPreview.shape==='linha')
        s9TplPreview.angle=Math.atan2(dy,dx);
      else{s9TplPreview.x=wx/g;s9TplPreview.y=wy/g}
      draw();return}
    if(!s9Drag)return;
    const o=s9Find(s9Drag.kind,s9Drag.id);if(!o)return;
    const cx=o.x*g,cy=o.y*g;
    if(s9Drag.mode==='rotate'&&(o.rotation!==undefined
        ||s9Drag.kind==='template')){
      if(s9Drag.kind==='template')
        o.angle=Math.atan2(wy-cy,wx-cx);
      else o.rotation=Math.round(
        Math.atan2(wy-cy,wx-cx)*180/Math.PI+90);
      s9Drag.moved=true;draw();return}
    if(s9Drag.mode==='resize'&&s9Drag.kind==='prop'){
      const d=Math.max(0.25,Math.hypot(wx-cx,wy-cy)/g);
      const ow=Math.max(0.25,s9Drag.orig.w||1);
      const oh=Math.max(0.25,s9Drag.orig.h||1);
      const base=Math.max(ow,oh);
      const k=d/Math.max(0.25,base/2);
      o.w=Math.max(0.25,Math.min(20,ow*k));
      o.h=Math.max(0.25,Math.min(20,oh*k));
      s9Drag.moved=true;draw();return}
    if(s9Drag.mode==='move'){
      o.x=(wx-s9Drag.dx)/g;o.y=(wy-s9Drag.dy)/g;
      s9Drag.moved=true;
      if(s9Drag.kind==='light')invalidateVision();
      draw();return}
  },true);
  addEventListener('pointerup',()=>{
    if(s9Drag&&s9Drag.moved){save();renderStage9Bar();
      if(s9Drag.kind==='sound')updatePositionalAudio()}
    s9Drag=null},true);
  addEventListener('keydown',e=>{
    if(e.key==='Escape'&&s9TplPreview){s9TplPreview=null;draw()}
    if((e.key==='Delete'||e.key==='Backspace')&&s9Sel
       &&isGM()&&!viewAsPlayer
       &&!/INPUT|TEXTAREA|SELECT/.test(
         document.activeElement.tagName)){
      e.preventDefault();s9RemoveSelected()}});
})();
// Abrir a nota (pino): mestre edita; jogador só lê a pública.
function openMapNote(note){
  const ov=$('#mapNoteOverlay');if(!ov||!note)return;
  $('#mapNoteTitle').textContent=(note.public?'📌 ':'🔒 ')
    +note.title;
  const canEdit=isGM()&&!viewAsPlayer;
  const bodyEl=$('#mapNoteBody'),pubEl=$('#mapNotePublic'),
    saveBtn=$('#mapNoteSave'),delBtn=$('#mapNoteDelete');
  const titleInput=$('#mapNoteTitleInput');
  if(titleInput){titleInput.value=note.title||'';
    titleInput.readOnly=!canEdit}
  bodyEl.value=note.body||'';bodyEl.readOnly=!canEdit;
  pubEl.checked=!!note.public;
  pubEl.disabled=!canEdit;
  saveBtn.style.display=canEdit?'':'none';
  delBtn.style.display=canEdit?'':'none';
  ov.dataset.noteId=note.id;
  ov.classList.add('on')}
function closeMapNote(){$('#mapNoteOverlay').classList.remove('on')}

// ============================================================
// BARRA DA ETAPA 9 (ferramenta ativa / objeto selecionado)
// ============================================================
function renderStage9Bar(){
  const el=$('#stage9Bar');if(!el)return;
  const sc=scene();if(!sc){el.style.display='none';return}
  ensureScene9(sc);
  const gm=isGM()&&!viewAsPlayer;
  const active=gm&&(S9_TOOLS.includes(tool)||s9Sel);
  if(!active){el.style.display='none';el.innerHTML='';return}
  el.style.display='block';
  const o=s9Sel?s9Find(s9Sel.kind,s9Sel.id):null;
  if(s9Sel&&!o)s9Sel=null;
  let h='<h4>🗺️ Etapa 9 — Mapa</h4>';
  if(tool==='molde'){
    h+='<label>Molde</label><select id="s9TplShapeSel">'
      +TEMPLATE_SHAPES.map(s=>'<option value="'+s+'" '
        +(s9TplShape===s?'selected':'')+'>'
        +({circulo:'⭕ Círculo',cone:'🔺 Cone',linha:'📏 Linha',
          cubo:'⬜ Cubo'})[s]+'</option>').join('')+'</select>'
      +'<p class="small">Clique no mapa p/ posicionar (cone/'
      +'linha apontam p/ o mouse); clique de novo p/ fixar. '
      +'O molde DESTACA os tokens dentro dele.</p>'}
  if(tool==='peca'){
    h+='<label>Peça ao clicar</label><select id="s9PropEmoji">'
      +['🪑','🛏️','📦','🪵','🌳','🪦','🔥','⛲','🕳️','⚰️','🗿','🧱']
        .map(e2=>'<option value="'+e2+'">'+e2+'</option>').join('')
      +'</select><p class="small">🕳️ serve de armadilha: '
      +'escreva a CD/efeito na nota secreta da peça e oculte-a. '
      +'Arraste com Mover; <b>Shift+arrastar</b> gira; '
      +'<b>Alt+arrastar</b> redimensiona.</p>'}
  if(tool==='luz')h+='<p class="small">Clique no mapa p/ '
    +'plantar uma luz fixa. Ela ilumina respeitando paredes '
    +'(some na escuridão dinâmica dos jogadores).</p>';
  if(tool==='nota')h+='<p class="small">Clique no mapa p/ '
    +'criar uma nota: ela nasce secreta 🔒 e o texto vai p/ o '
    +'📜 Diário. Marque pública p/ os jogadores lerem no pino.</p>';
  if(tool==='som')h+='<p class="small">Clique no mapa p/ '
    +'plantar uma fonte de som: o volume cai com a distância '
    +'do token de cada jogador até a fonte.</p>';
  if(tool==='objetos')h+='<p class="small">Clique num objeto '
    +'(luz, nota, peça, molde ou som) p/ selecionar e arrastar. '
    +'Delete apaga o selecionado.</p>';
  if(o){
    const nm={light:'💡 Luz',note:'📌 Nota',prop:'🧩 Peça',
      template:'📐 Molde',sound:'🔊 Som'}[s9Sel.kind];
    h+='<div class="sep"></div><p><b>'+nm+':</b> '
      +esc(o.name||o.title||o.label||o.emoji||'')+'</p>';
    if(s9Sel.kind==='light'){
      h+='<div class="grid2">'
        +'<div><label>Luz plena (m)</label><input type="number" id="s9-bright" min="0" max="60" step="1.5" value="'+o.brightM+'"></div>'
        +'<div><label>Penumbra (m)</label><input type="number" id="s9-dim" min="0" max="60" step="1.5" value="'+o.dimM+'"></div>'
        +'<div><label>Cor</label><input type="color" id="s9-color" value="'+o.color+'"></div>'
        +'<div><label>Nome</label><input type="text" id="s9-name" value="'+esc(o.name)+'"></div></div>'
        +'<label><input type="checkbox" id="s9-on" '+(o.on?'checked':'')+'> Ligada</label>'}
    if(s9Sel.kind==='note'){
      h+='<p class="small">Título e texto: clique no pino p/ '
        +'editar (abre a nota ligada ao Diário).</p>'
        +'<label><input type="checkbox" id="s9-public" '
        +(o.public?'checked':'')+'> Pública (jogadores leem)</label>'}
    if(s9Sel.kind==='prop'){
      h+='<div class="grid2">'
        +'<div><label>Largura (quadrados)</label><input type="number" id="s9-w" min="0.25" max="20" step="0.25" value="'+o.w+'"></div>'
        +'<div><label>Altura (quadrados)</label><input type="number" id="s9-h" min="0.25" max="20" step="0.25" value="'+o.h+'"></div>'
        +'<div><label>Giro (graus)</label><input type="number" id="s9-rot" min="-360" max="360" step="15" value="'+o.rotation+'"></div>'
        +'<div><label>Emoji</label><input type="text" id="s9-emoji" value="'+esc(o.emoji)+'" maxlength="8"></div></div>'
        +'<label>Rótulo</label><input type="text" id="s9-label" value="'+esc(o.label||'')+'">'
        +'<label>Imagem (URL ou enviar)</label><input type="file" id="s9-imgfile" accept="image/*">'
        +'<label>Nota secreta (só mestre)</label><input type="text" id="s9-note" value="'+esc(o.note||'')+'" placeholder="Ex.: armadilha — CD 15 DES ou 2d6 perfurante">'
        +'<label><input type="checkbox" id="s9-hidden" '+(o.hidden?'checked':'')+'> Oculta p/ jogadores</label>'}
    if(s9Sel.kind==='template'){
      const tg=templateTargets(o,sc);
      h+='<div class="grid2">'
        +'<div><label>Tamanho (m)</label><input type="number" id="s9-size" min="1.5" max="60" step="1.5" value="'+o.sizeM+'"></div>'
        +'<div><label>Largura da linha (m)</label><input type="number" id="s9-width" min="1.5" max="15" step="1.5" value="'+o.widthM+'"></div>'
        +'<div><label>Cor</label><input type="color" id="s9-color" value="'+o.color+'"></div>'
        +'<div><label>Rótulo</label><input type="text" id="s9-label" value="'+esc(o.label)+'"></div></div>'
        +'<p class="small">🎯 Dentro agora: <b>'
        +(tg.map(t=>esc(t.name)).join(', ')||'ninguém')+'</b></p>'}
    if(s9Sel.kind==='sound'){
      h+='<div class="grid2">'
        +'<div><label>Raio (m)</label><input type="number" id="s9-radius" min="1.5" max="90" step="1.5" value="'+o.radiusM+'"></div>'
        +'<div><label>Volume (0–100)</label><input type="number" id="s9-vol" min="0" max="100" step="5" value="'+Math.round(o.volume*100)+'"></div></div>'
        +'<label>Título</label><input type="text" id="s9-name" value="'+esc(o.title)+'">'
        +'<label>URL do áudio</label><input type="text" id="s9-url" value="'+esc(o.url||'')+'" placeholder="https://.../som.mp3">'
        +'<label><input type="checkbox" id="s9-on" '+(o.on?'checked':'')+'> Tocando (volume cai com a distância)</label>'}
    h+='<div class="row"><button id="s9-del" style="color:var(--red)">🗑️ Apagar selecionado</button></div>'}
  el.innerHTML=h;
  const q=id=>el.querySelector(id);
  const upd=(fn,rerender)=>e=>{if(!o)return;fn(e);
    if(s9Sel&&(s9Sel.kind==='light'))invalidateVision();
    save();draw();if(rerender)renderStage9Bar();
    if(s9Sel&&s9Sel.kind==='sound')updatePositionalAudio()};
  if(q('#s9TplShapeSel'))q('#s9TplShapeSel').onchange=e=>{
    s9TplShape=e.target.value};
  if(q('#s9-del'))q('#s9-del').onclick=()=>s9RemoveSelected();
  if(q('#s9-bright'))q('#s9-bright').onchange=upd(e=>o.brightM=+e.target.value||0);
  if(q('#s9-dim'))q('#s9-dim').onchange=upd(e=>o.dimM=+e.target.value||0);
  if(q('#s9-color'))q('#s9-color').onchange=upd(e=>o.color=e.target.value);
  if(q('#s9-name'))q('#s9-name').onchange=upd(e=>{
    if(s9Sel.kind==='sound')o.title=e.target.value;
    else o.name=e.target.value});
  if(q('#s9-on'))q('#s9-on').onchange=upd(e=>o.on=e.target.checked);
  if(q('#s9-public'))q('#s9-public').onchange=upd(e=>{
    o.public=e.target.checked;saveMapNote(sc,o)});
  if(q('#s9-w'))q('#s9-w').onchange=upd(e=>o.w=Math.max(.25,+e.target.value||1));
  if(q('#s9-h'))q('#s9-h').onchange=upd(e=>o.h=Math.max(.25,+e.target.value||1));
  if(q('#s9-rot'))q('#s9-rot').onchange=upd(e=>o.rotation=Math.round(+e.target.value||0));
  if(q('#s9-emoji'))q('#s9-emoji').onchange=upd(e=>o.emoji=e.target.value||'🪑');
  if(q('#s9-label'))q('#s9-label').onchange=upd(e=>{
    if(s9Sel.kind==='template')o.label=e.target.value;
    else o.label=e.target.value});
  if(q('#s9-note'))q('#s9-note').onchange=upd(e=>o.note=e.target.value);
  if(q('#s9-hidden'))q('#s9-hidden').onchange=upd(e=>o.hidden=e.target.checked);
  if(q('#s9-size'))q('#s9-size').onchange=upd(e=>o.sizeM=Math.max(1.5,+e.target.value||6),true);
  if(q('#s9-width'))q('#s9-width').onchange=upd(e=>o.widthM=Math.max(1.5,+e.target.value||1.5),true);
  if(q('#s9-radius'))q('#s9-radius').onchange=upd(e=>o.radiusM=Math.max(1.5,+e.target.value||9));
  if(q('#s9-vol'))q('#s9-vol').onchange=upd(e=>o.volume=Math.max(0,Math.min(1,(+e.target.value||0)/100)));
  if(q('#s9-url'))q('#s9-url').onchange=upd(e=>o.url=e.target.value.trim());
  if(q('#s9-imgfile'))q('#s9-imgfile').onchange=e=>{
    const f=e.target.files[0];if(!f||!o)return;
    const rd=new FileReader();
    rd.onload=()=>{o.img=String(rd.result||'');save();draw()};
    rd.readAsDataURL(f)}
}
// Painel da Etapa 9 na aba Cena (contagens + atalhos).
function renderStage9Panel(){
  const el=$('#stage9Panel');if(!el)return;
  const sc=scene();if(!sc){el.innerHTML='';return}
  ensureScene9(sc);ensureShopState();
  el.innerHTML='<h3 style="font-size:14px;margin:14px 0 4px">'
    +'🗺️ Etapa 9 — Mapa vivo</h3>'
    +'<p class="small">💡 '+sc.lights.length+' luz(es) fixa(s) · '
    +'📌 '+sc.mapNotes.length+' nota(s) · 🧩 '+sc.props.length
    +' peça(s) · 📐 '+sc.templates.length+' molde(s) · 🔊 '
    +sc.sounds.length+' som(ns) posicionado(s) nesta cena. '
    +'Use as ferramentas novas na barra da esquerda (💡 Luz, '
    +'📌 Nota, 🧩 Peça, 📐 Molde, 🔊 Som, 🎯 Objetos).</p>'
    +'<div class="row" style="margin-top:6px">'
    +'<button id="s9OpenShop" title="Abrir a loja da mesa: vitrine, compras dos jogadores e distribuição de itens/moedas">🛒 Loja e distribuição</button>'
    +'<button id="s9ClearTpl" title="Apagar todos os modelos avulsos desta cena">🧹 Limpar moldes</button></div>'
    +'<p class="small" style="margin-top:6px">🏹 Munição: '
    +'personagens com arco/besta/funda gastam 1 por disparo. '
    +'Após o combate, o mestre devolve metade do gasto pela '
    +'ficha (seção de itens) ou pelo botão na barra da Etapa 9 '
    +'com um personagem selecionado.</p>';
  const open=el.querySelector('#s9OpenShop');
  if(open)open.onclick=()=>openShop();
  const clr=el.querySelector('#s9ClearTpl');
  if(clr)clr.onclick=()=>{pushUndo('limpar moldes');
    sc.templates=[];s9Sel=null;save();renderStage9Panel();
    renderStage9Bar();draw()}}
// ============================================================
// LOJA (overlay): vitrine p/ todos; gestão só do mestre
// ============================================================
function openShop(){
  const ov=$('#shopOverlay');if(!ov)return;
  renderShop();ov.classList.add('on')}
function closeShop(){$('#shopOverlay').classList.remove('on')}
function renderShop(){
  const body=$('#shopBody');if(!body)return;
  ensureShopState();
  const gm=isGM()&&!viewAsPlayer;
  const myC=!gm&&SESSION&&SESSION.charId
    ?S.chars.find(c=>c.id===SESSION.charId):null;
  const selC=gm?($('#shopCharSel')?$('#shopCharSel').value:'')
    :'';
  let h='';
  if(myC)h+='<p class="small">Sua bolsa: <b>'
    +formatPc(coinsTotalPc(myC))+'</b> ('+esc(myC.name)+')</p>';
  if(!S.shop.stock.length)
    h+='<p class="small">A vitrine está vazia'
      +(gm?' — monte a loja abaixo.':' — o mestre ainda não '
        +'montou a loja.')+'</p>';
  h+=S.shop.stock.map(s=>{
    const afford=!myC||coinsTotalPc(myC)>=s.pricePc;
    return '<div class="spellrow"><div class="head"><b>'
      +esc((MAGIC_ITEM_BY_KEY[s.itemKey]||{}).icon||'🎒')
      +' '+esc(s.name)+'</b>'
      +' <span class="small">'+(s.packQty>1
        ?'pacote com '+s.packQty+' · ':'')
      +(s.qty<0?'estoque ∞':'estoque: '+s.qty)
      +' · <b>'+formatPc(s.pricePc)+'</b></span>'
      +(myC?'<button class="mini" data-shop-buy="'+s.id+'" '
        +(afford?'':'disabled title="Moedas insuficientes"')
        +'>🛒 Comprar</button>':'')
      +(gm?'<button class="mini" data-shop-del="'+s.id+'" '
        +'title="Tirar da vitrine">✕</button>':'')
      +'</div></div>'}).join('');
  if(gm){
    const chars=S.chars.filter(c=>c.kind==='player');
    h+='<div class="sep"></div><h4>🎁 Distribuir (mestre)</h4>'
      +'<label>Personagem</label><select id="shopCharSel">'
      +chars.map(c=>'<option value="'+c.id+'" '
        +(selC===c.id?'selected':'')+'>'+esc(c.name)
        +' — bolsa '+formatPc(coinsTotalPc(c))+'</option>')
        .join('')+'</select>'
      +'<div class="row"><select id="shopGiveItem" style="flex:2">'
      +MAGIC_ITEMS.map(d=>'<option value="'+d.key+'">'
        +esc(d.icon+' '+d.name)+'</option>').join('')
      +'</select><input type="number" id="shopGiveQty" value="1" '
      +'min="1" max="99" style="flex:.5">'
      +'<button id="shopGiveBtn" style="flex:1">🎁 Entregar item</button></div>'
      +'<div class="row"><input type="number" id="shopGivePo" '
      +'value="0" min="0" title="Ouro (po)" style="flex:.6">'
      +'<input type="number" id="shopGivePp" value="0" min="0" '
      +'title="Prata (pp)" style="flex:.6">'
      +'<input type="number" id="shopGivePc" value="0" min="0" '
      +'title="Cobre (pc)" style="flex:.6">'
      +'<button id="shopGiveCoinsBtn" style="flex:1">💰 Entregar moedas</button></div>'
      +'<div class="sep"></div><h4>➕ Novo item na vitrine</h4>'
      +'<div class="row"><select id="shopAddItem" style="flex:2">'
      +MAGIC_ITEMS.map(d=>'<option value="'+d.key+'">'
        +esc(d.icon+' '+d.name)+'</option>').join('')
      +'<option value="">✏️ Item livre (nome abaixo)</option>'
      +'</select><input type="text" id="shopAddName" '
      +'placeholder="Nome do item livre" style="flex:1.4"></div>'
      +'<div class="row"><input type="number" id="shopAddPrice" '
      +'value="1" min="0" step="0.01" title="Preço em OURO (po) — 0,05 = 5 pc" style="flex:.8">'
      +'<input type="number" id="shopAddPack" value="1" min="1" '
      +'max="99" title="Quantos itens cada compra entrega" style="flex:.7">'
      +'<input type="number" id="shopAddQty" value="-1" min="-1" '
      +'title="Estoque de pacotes (-1 = infinito)" style="flex:.7">'
      +'<button id="shopAddBtn" style="flex:1">➕ Pôr na vitrine</button></div>'}
  body.innerHTML=h;
  body.querySelectorAll('[data-shop-buy]').forEach(b=>
    b.onclick=()=>{if(!myC)return;
      shopBuy(myC,b.dataset.shopBuy,1,{});renderShop()});
  body.querySelectorAll('[data-shop-del]').forEach(b=>
    b.onclick=()=>{S.shop.stock=S.shop.stock
      .filter(s=>s.id!==b.dataset.shopDel);
      save();renderShop()});
  if(gm){
    const charId=()=>{const s=body.querySelector('#shopCharSel');
      return s?s.value:null};
    const give=body.querySelector('#shopGiveBtn');
    if(give)give.onclick=()=>{
      const sel=body.querySelector('#shopGiveItem');
      const q=+body.querySelector('#shopGiveQty').value||1;
      if(charId())gmGiveItemToChar(charId(),sel.value,q,{});
      renderShop()};
    const giveC=body.querySelector('#shopGiveCoinsBtn');
    if(giveC)giveC.onclick=()=>{
      if(charId())gmGiveCoins(charId(),{
        po:+body.querySelector('#shopGivePo').value||0,
        pp:+body.querySelector('#shopGivePp').value||0,
        pc:+body.querySelector('#shopGivePc').value||0},{});
      renderShop()};
    const add=body.querySelector('#shopAddBtn');
    if(add)add.onclick=()=>{
      const key=body.querySelector('#shopAddItem').value;
      const name=body.querySelector('#shopAddName').value.trim();
      const pricePc=Math.round(
        (+body.querySelector('#shopAddPrice').value||0)*100);
      const entry=sanitizeShopStock([{itemKey:key,name,
        pricePc,packQty:+body.querySelector('#shopAddPack').value||1,
        qty:+body.querySelector('#shopAddQty').value}])[0];
      if(!entry){showToast('🛒 Dê um nome ao item livre.');return}
      S.shop.stock.push(entry);save();renderShop()}}}
// Ligações fixas da Etapa 9 (botões/overlays) — o DOM já existe
// quando este script roda (scripts ficam no fim do body).
(function bindStage9Ui(){
  const shopBtn=$('#btnShop');
  if(shopBtn)shopBtn.onclick=()=>openShop();
  const closeBtn=$('#shopClose');
  if(closeBtn)closeBtn.onclick=()=>closeShop();
  const noteSave=$('#mapNoteSave');
  if(noteSave)noteSave.onclick=()=>{
    const ov=$('#mapNoteOverlay'),sc=scene();
    const n=sc?sc.mapNotes.find(x=>x.id===ov.dataset.noteId):null;
    if(!n)return;
    n.title=$('#mapNoteTitleInput').value.slice(0,80)||n.title;
    n.body=$('#mapNoteBody').value.slice(0,2000);
    n.public=$('#mapNotePublic').checked;
    saveMapNote(sc,n);draw();renderStage9Bar();closeMapNote();
    showToast('📌 Nota salva e ligada ao 📜 Diário.')};
  const noteDel=$('#mapNoteDelete');
  if(noteDel)noteDel.onclick=()=>{
    const ov=$('#mapNoteOverlay'),sc=scene();
    if(sc&&ov.dataset.noteId){deleteMapNote(sc,ov.dataset.noteId);
      if(s9Sel&&s9Sel.id===ov.dataset.noteId)s9Sel=null;
      renderStage9Bar()}
    closeMapNote()};
  // Distribuição DIRETO da ficha (seção de itens, etapa8):
  // botões [data-give-*] injetados por itemsSectionHtml (js/09).
  document.addEventListener('click',e=>{
    const gi=e.target.closest&&e.target.closest('[data-give-item-btn]');
    if(gi){
      const card=gi.closest('.card,.sheetwin');
      const charId=gi.dataset.giveItemBtn;
      const sel=card?card.querySelector('.c-item-add-sel'):null;
      const qtyEl=card?card.querySelector('.c-item-add-qty'):null;
      if(charId&&sel)gmGiveItemToChar(charId,sel.value,
        Math.max(1,+((qtyEl&&qtyEl.value)||1)),{});
      return}
    const gc=e.target.closest&&e.target.closest('[data-give-coins-btn]');
    if(gc){
      const charId=gc.dataset.giveCoinsBtn;
      const card=gc.closest('.card,.sheetwin');
      const v=m=>{const el=card?card.querySelector(
        '[data-give-coin="'+m+'"]'):null;
        return el?+el.value||0:0};
      if(charId)gmGiveCoins(charId,
        {po:v('po'),pp:v('pp'),pc:v('pc')},{});
      return}
    const ra=e.target.closest&&e.target.closest('[data-recover-ammo-btn]');
    if(ra){
      const c=S.chars.find(x=>x.id===ra.dataset.recoverAmmoBtn);
      if(c)recoverSpentAmmo(c,{})}});
})();
