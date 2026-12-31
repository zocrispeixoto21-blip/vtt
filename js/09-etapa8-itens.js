// ===== ETAPA 8 — EQUIPAMENTO E ITENS =====
// Catálogo de itens mágicos clássicos (Livro do Mestre) com efeito
// REAL no motor: poções cobram a economia de ação em combate (ação;
// regra da mesa opcional: ação bônus p/ beber a própria), armas
// +1/+2/+3 entram no acerto/dano, armadura/escudo mágicos entram
// na CA, itens que FIXAM atributo (Amuleto de Saúde, Cinturão de
// Força do Gigante...) valem em atributos derivados/PV/resistências,
// varinhas têm cargas (voltam ao amanhecer = descanso longo) e
// pergaminhos conjuram SEM espaço, com a CD/acerto do pergaminho.
// SINTONIZAÇÃO: máx. 3 por personagem; sintonizar/desintonizar
// acontece DURANTE um descanso curto (o botão faz o descanso).
// Item que exige sintonização só faz efeito sintonizado; arma/
// armadura/escudo/botas/varinha só fazem efeito EQUIPADOS.
// O inventário em texto (c.inventory) continua existindo; os itens
// estruturados vivem em c.items=[{id,key,name,qty,equipped,
// attuned,charges,usedDawn,custom}]. Peso total é só EXIBIDO
// (sem penalidade de carga, como combinado no plano da etapa).

// ---------- Catálogo ----------
// kind: potion{heal} · weapon{weaponRef,magic} · armor{armorName,
// bonus} · shield{bonus} · attr{attr,value} · bonus{acBonus,
// saveBonus} · wand{spell,chargesMax,perCast} · scroll{spell,
// level} · boots{boots:'fly'|'stealth'|'speed'} · pearl{}
// attune: exige sintonização (Livro do Mestre). stack: poções e
// pergaminhos somam quantidade no mesmo registro.
const MAGIC_ITEMS=[
 // Poções de cura (fórmulas oficiais).
 {key:'pocao-cura',name:'Poção de Cura',icon:'🧪',kind:'potion',
  heal:'2d4+2',weight:0.25,stack:true,
  desc:'Beber (ou dar a um aliado caído) cura 2d4+2 PV. Em combate gasta a ação (ou ação bônus p/ a própria, se a regra da mesa estiver ligada).'},
 {key:'pocao-cura-maior',name:'Poção de Cura Maior',icon:'🧪',kind:'potion',
  heal:'4d4+4',weight:0.25,stack:true,
  desc:'Cura 4d4+4 PV. Em combate gasta a ação (ou ação bônus p/ a própria, se a regra da mesa estiver ligada).'},
 {key:'pocao-cura-superior',name:'Poção de Cura Superior',icon:'🧪',kind:'potion',
  heal:'8d4+8',weight:0.25,stack:true,
  desc:'Cura 8d4+8 PV. Em combate gasta a ação (ou ação bônus p/ a própria, se a regra da mesa estiver ligada).'},
 {key:'pocao-cura-suprema',name:'Poção de Cura Suprema',icon:'🧪',kind:'potion',
  heal:'10d4+20',weight:0.25,stack:true,
  desc:'Cura 10d4+20 PV. Em combate gasta a ação (ou ação bônus p/ a própria, se a regra da mesa estiver ligada).'},
 // Armas mágicas +1/+2/+3 (acerto E dano, via recalcWeaponAttacks).
 {key:'espada-longa-1',name:'Espada Longa +1',icon:'🗡️',kind:'weapon',weaponRef:'Espada longa',magic:1,weight:1.5,desc:'Arma mágica: +1 no acerto e no dano. Equipe para criar o ataque na ficha.'},
 {key:'espada-longa-2',name:'Espada Longa +2',icon:'🗡️',kind:'weapon',weaponRef:'Espada longa',magic:2,weight:1.5,desc:'Arma mágica: +2 no acerto e no dano. Equipe para criar o ataque na ficha.'},
 {key:'espada-longa-3',name:'Espada Longa +3',icon:'🗡️',kind:'weapon',weaponRef:'Espada longa',magic:3,weight:1.5,desc:'Arma mágica: +3 no acerto e no dano. Equipe para criar o ataque na ficha.'},
 {key:'espada-curta-1',name:'Espada Curta +1',icon:'🗡️',kind:'weapon',weaponRef:'Espada curta',magic:1,weight:1,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'rapieira-1',name:'Rapieira +1',icon:'🗡️',kind:'weapon',weaponRef:'Rapieira',magic:1,weight:1,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'adaga-1',name:'Adaga +1',icon:'🗡️',kind:'weapon',weaponRef:'Adaga',magic:1,weight:0.5,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'adaga-2',name:'Adaga +2',icon:'🗡️',kind:'weapon',weaponRef:'Adaga',magic:2,weight:0.5,desc:'Arma mágica: +2 no acerto e no dano.'},
 {key:'arco-longo-1',name:'Arco Longo +1',icon:'🏹',kind:'weapon',weaponRef:'Arco longo',magic:1,weight:1,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'arco-longo-2',name:'Arco Longo +2',icon:'🏹',kind:'weapon',weaponRef:'Arco longo',magic:2,weight:1,desc:'Arma mágica: +2 no acerto e no dano.'},
 {key:'machado-grande-1',name:'Machado Grande +1',icon:'🪓',kind:'weapon',weaponRef:'Machado grande',magic:1,weight:3.5,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'maca-1',name:'Maça +1',icon:'🔨',kind:'weapon',weaponRef:'Maça',magic:1,weight:2,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'besta-leve-1',name:'Besta Leve +1',icon:'🏹',kind:'weapon',weaponRef:'Besta leve',magic:1,weight:2.5,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'lanca-1',name:'Lança +1',icon:'🗡️',kind:'weapon',weaponRef:'Lança',magic:1,weight:1.5,desc:'Arma mágica: +1 no acerto e no dano.'},
 {key:'glaive-1',name:'Glaive +1',icon:'🗡️',kind:'weapon',weaponRef:'Glaive',magic:1,weight:3,desc:'Arma mágica: +1 no acerto e no dano.'},
 // Armaduras mágicas (bônus soma na CA da armadura vestida).
 {key:'couro-1',name:'Armadura de Couro +1',icon:'🛡️',kind:'armor',armorName:'Couro',bonus:1,weight:5,desc:'Equipar veste a armadura base e soma +1 na CA.'},
 {key:'couro-batido-1',name:'Couro Batido +1',icon:'🛡️',kind:'armor',armorName:'Couro batido',bonus:1,weight:6.5,desc:'Equipar veste a armadura base e soma +1 na CA.'},
 {key:'peitoral-1',name:'Peitoral +1',icon:'🛡️',kind:'armor',armorName:'Peitoral',bonus:1,weight:10,desc:'Equipar veste a armadura base e soma +1 na CA.'},
 {key:'cota-malha-1',name:'Cota de Malha +1',icon:'🛡️',kind:'armor',armorName:'Cota de malha',bonus:1,weight:25,desc:'Equipar veste a armadura base e soma +1 na CA.'},
 {key:'cota-malha-2',name:'Cota de Malha +2',icon:'🛡️',kind:'armor',armorName:'Cota de malha',bonus:2,weight:25,desc:'Equipar veste a armadura base e soma +2 na CA.'},
 {key:'armadura-completa-1',name:'Armadura Completa +1',icon:'🛡️',kind:'armor',armorName:'Armadura completa',bonus:1,weight:32.5,desc:'Equipar veste a armadura base e soma +1 na CA.'},
 {key:'armadura-completa-2',name:'Armadura Completa +2',icon:'🛡️',kind:'armor',armorName:'Armadura completa',bonus:2,weight:32.5,desc:'Equipar veste a armadura base e soma +2 na CA.'},
 // Escudos mágicos (bônus além dos +2 do escudo).
 {key:'escudo-1',name:'Escudo +1',icon:'🛡️',kind:'shield',bonus:1,weight:3,desc:'Equipar empunha o escudo: +2 da base +1 mágico na CA.'},
 {key:'escudo-2',name:'Escudo +2',icon:'🛡️',kind:'shield',bonus:2,weight:3,desc:'Equipar empunha o escudo: +2 da base +2 mágicos na CA.'},
 {key:'escudo-3',name:'Escudo +3',icon:'🛡️',kind:'shield',bonus:3,weight:3,desc:'Equipar empunha o escudo: +2 da base +3 mágicos na CA.'},
 // Atributo fixo (sintonização; vale o MAIOR entre o natural e o do item).
 {key:'amuleto-saude',name:'Amuleto de Saúde',icon:'📿',kind:'attr',attr:'CON',value:19,attune:true,weight:0.5,desc:'Sintonizado: sua Constituição vira 19 (se já não for maior) — PV máximo e resistências acompanham.'},
 {key:'manoplas-ogro',name:'Manoplas de Força do Ogro',icon:'🧤',kind:'attr',attr:'FOR',value:19,attune:true,weight:1,desc:'Sintonizadas: sua Força vira 19 (se já não for maior).'},
 {key:'tiara-intelecto',name:'Tiara do Intelecto',icon:'👑',kind:'attr',attr:'INT',value:19,attune:true,weight:0.5,desc:'Sintonizada: sua Inteligência vira 19 (se já não for maior).'},
 {key:'cinturao-colina',name:'Cinturão de Força do Gigante (Colina)',icon:'🥋',kind:'attr',attr:'FOR',value:21,attune:true,weight:1,desc:'Sintonizado: sua Força vira 21 (se já não for maior).'},
 {key:'cinturao-pedra',name:'Cinturão de Força do Gigante (Pedra)',icon:'🥋',kind:'attr',attr:'FOR',value:23,attune:true,weight:1,desc:'Sintonizado: sua Força vira 23 (se já não for maior).'},
 {key:'cinturao-gelo',name:'Cinturão de Força do Gigante (Gelo)',icon:'🥋',kind:'attr',attr:'FOR',value:25,attune:true,weight:1,desc:'Sintonizado: sua Força vira 25 (se já não for maior).'},
 {key:'cinturao-fogo',name:'Cinturão de Força do Gigante (Fogo)',icon:'🥋',kind:'attr',attr:'FOR',value:25,attune:true,weight:1,desc:'Sintonizado: sua Força vira 25 (se já não for maior).'},
 {key:'cinturao-nuvem',name:'Cinturão de Força do Gigante (Nuvem)',icon:'🥋',kind:'attr',attr:'FOR',value:27,attune:true,weight:1,desc:'Sintonizado: sua Força vira 27 (se já não for maior).'},
 {key:'cinturao-tempestade',name:'Cinturão de Força do Gigante (Tempestade)',icon:'🥋',kind:'attr',attr:'FOR',value:29,attune:true,weight:1,desc:'Sintonizado: sua Força vira 29 (se já não for maior).'},
 // Bônus passivos (sintonização).
 {key:'anel-protecao',name:'Anel de Proteção',icon:'💍',kind:'bonus',acBonus:1,saveBonus:1,attune:true,weight:0,desc:'Sintonizado e equipado: +1 na CA e em TODAS as resistências.'},
 {key:'capa-protecao',name:'Capa de Proteção',icon:'🧣',kind:'bonus',acBonus:1,saveBonus:1,attune:true,weight:0.5,desc:'Sintonizada e equipada: +1 na CA e em TODAS as resistências.'},
 {key:'pedra-ionica-protecao',name:'Pedra Iônica de Proteção',icon:'🔮',kind:'bonus',acBonus:1,saveBonus:0,attune:true,weight:0,desc:'Sintonizada e equipada (orbitando a cabeça): +1 na CA.'},
 // Varinhas (cargas; voltam 1d6+1 no descanso longo/amanhecer).
 {key:'varinha-misseis',name:'Varinha de Mísseis Mágicos',icon:'🪄',kind:'wand',spell:'Míssil Mágico',chargesMax:7,perCast:1,attune:false,weight:0.5,desc:'7 cargas: conjura Míssil Mágico (1 carga) SEM gastar espaço. Recupera 1d6+1 cargas no descanso longo. Se gastar a última carga, rola d20: no 1, a varinha se desfaz.'},
 {key:'varinha-bolas-fogo',name:'Varinha de Bolas de Fogo',icon:'🪄',kind:'wand',spell:'Bola de Fogo',chargesMax:7,perCast:1,attune:true,weight:0.5,desc:'7 cargas: conjura Bola de Fogo (1 carga) SEM gastar espaço, com a SUA CD de conjuração. Recupera 1d6+1 cargas no descanso longo. Se gastar a última carga, rola d20: no 1, a varinha se desfaz.'},
 {key:'varinha-teia',name:'Varinha de Teia',icon:'🪄',kind:'wand',spell:'Teia',chargesMax:7,perCast:1,attune:true,weight:0.5,desc:'7 cargas: conjura Teia (1 carga) SEM gastar espaço, com a SUA CD de conjuração. Recupera 1d6+1 cargas no descanso longo. Se gastar a última carga, rola d20: no 1, a varinha se desfaz.'},
 // Pergaminhos (conjura sem espaço, CD/acerto DO PERGAMINHO).
 {key:'pergaminho-curar',name:'Pergaminho de Curar Ferimentos',icon:'📜',kind:'scroll',spell:'Curar Ferimentos',level:1,weight:0,stack:true,desc:'Ler conjura Curar Ferimentos SEM espaço, com CD 13 / ataque mágico +5 do pergaminho. O pergaminho se consome.'},
 {key:'pergaminho-invisibilidade',name:'Pergaminho de Invisibilidade',icon:'📜',kind:'scroll',spell:'Invisibilidade',level:2,weight:0,stack:true,desc:'Ler conjura Invisibilidade SEM espaço (CD/acerto do pergaminho: 13/+5). O pergaminho se consome.'},
 {key:'pergaminho-passo',name:'Pergaminho de Passo Nebuloso',icon:'📜',kind:'scroll',spell:'Passo Nebuloso',level:2,weight:0,stack:true,desc:'Ler conjura Passo Nebuloso SEM espaço. O pergaminho se consome.'},
 {key:'pergaminho-bola-fogo',name:'Pergaminho de Bola de Fogo',icon:'📜',kind:'scroll',spell:'Bola de Fogo',level:3,weight:0,stack:true,desc:'Ler conjura Bola de Fogo SEM espaço, com CD 15 do pergaminho. O pergaminho se consome.'},
 {key:'pergaminho-relampago',name:'Pergaminho de Relâmpago',icon:'📜',kind:'scroll',spell:'Relâmpago',level:3,weight:0,stack:true,desc:'Ler conjura Relâmpago SEM espaço, com CD 15 do pergaminho. O pergaminho se consome.'},
 {key:'pergaminho-revivificar',name:'Pergaminho de Revivificar',icon:'📜',kind:'scroll',spell:'Revivificar',level:3,weight:0,stack:true,desc:'Ler conjura Revivificar SEM espaço. O pergaminho se consome.'},
 // Botas (sintonização).
 {key:'botas-aladas',name:'Botas Aladas',icon:'🥾',kind:'boots',boots:'fly',attune:true,weight:1,desc:'Sintonizadas e equipadas: deslocamento de voo igual ao seu deslocamento (o token sobe p/ +9 m; ajuste a altitude no token).'},
 {key:'botas-elficas',name:'Botas Élficas',icon:'🥾',kind:'boots',boots:'stealth',attune:true,weight:0.5,desc:'Sintonizadas e equipadas: seus passos não fazem barulho — vantagem nos testes de Furtividade.'},
 {key:'botas-velocidade',name:'Botas de Velocidade',icon:'🥾',kind:'boots',boots:'speed',attune:true,weight:0.5,desc:'Sintonizadas e equipadas: use o botão Usar p/ ativar/desativar — enquanto ativas, seu deslocamento DOBRA.'},
 // Utilidade.
 {key:'perola-poder',name:'Pérola do Poder',icon:'⚪',kind:'pearl',attune:true,weight:0,desc:'Sintonizada: Usar recupera UM espaço de magia gasto de nível 1–3 (o menor gasto). 1× por amanhecer (volta no descanso longo).'},
];
const MAGIC_ITEM_BY_KEY={};
MAGIC_ITEMS.forEach(d=>MAGIC_ITEM_BY_KEY[d.key]=d);
// CD/acerto do pergaminho por nível da magia (tabela do LdM).
const SCROLL_DC_ATK={0:[13,5],1:[13,5],2:[13,5],3:[15,7],4:[15,7],
  5:[17,9],6:[17,9],7:[18,10],8:[18,10],9:[19,11]};
// Tipos que só fazem efeito EQUIPADOS (na mão/no corpo).
const ITEM_EQUIP_KINDS=['weapon','armor','shield','attr','bonus',
  'wand','boots','pearl'];

function itemDef(item){return item&&item.key
  ?(MAGIC_ITEM_BY_KEY[item.key]||null):null}
function findItem(c,itemId){return (c&&Array.isArray(c.items))
  ?c.items.find(i=>i.id===itemId)||null:null}
function itemActive(c,item){
  if(!c||!item||!(item.qty>0))return false;
  const d=itemDef(item);if(!d)return false;
  if(ITEM_EQUIP_KINDS.includes(d.kind)&&!item.equipped)return false;
  if(d.attune&&!item.attuned)return false;
  return true}
function attunedItems(c){return (c&&Array.isArray(c.items)?c.items:[])
  .filter(i=>i.attuned&&itemDef(i)&&itemDef(i).attune&&i.qty>0)}
function hasActiveItemKey(c,key){return (c&&Array.isArray(c.items)
  ?c.items:[]).some(i=>i.key===key&&itemActive(c,i))}
// Atributo EFETIVO: o natural ou o valor fixo do item sintonizado
// (vale o maior). Forma Selvagem usa os atributos da fera (sem item).
function effAttr(c,attr){
  let v=(c&&c.attrs&&isFinite(c.attrs[attr]))?+c.attrs[attr]:10;
  if(!c||c.wildShape||!Array.isArray(c.items))return v;
  c.items.forEach(it=>{if(!itemActive(c,it))return;
    const d=itemDef(it);
    if(d&&d.kind==='attr'&&d.attr===attr&&d.value>v)v=d.value});
  return v}
function itemAcBonus(c){let b=0;if(!c||!Array.isArray(c.items))return 0;
  c.items.forEach(it=>{if(!itemActive(c,it))return;
    const d=itemDef(it);if(d&&d.kind==='bonus')b+=(+d.acBonus||0)});
  return b}
function itemSaveBonus(c){let b=0;if(!c||!Array.isArray(c.items))return 0;
  c.items.forEach(it=>{if(!itemActive(c,it))return;
    const d=itemDef(it);if(d&&d.kind==='bonus')b+=(+d.saveBonus||0)});
  return b}
// Assinatura dos itens que mexem em CA/atributos (p/ o recalc da CA
// perceber equipar/sintonizar sem varrer a ficha inteira).
function itemAcSig(c){if(!c||!Array.isArray(c.items))return'';
  return c.items.filter(i=>i.qty>0&&(i.equipped||i.attuned))
    .map(i=>i.key+':'+(i.equipped?1:0)+(i.attuned?1:0)).join(',')}
function itemsWeightKg(c){if(!c||!Array.isArray(c.items))return 0;
  return c.items.reduce((n,i)=>{const d=itemDef(i);
    return n+(d?(+d.weight||0):0)*Math.max(0,+i.qty||0)},0)}

// ---------- Sanitização (mestre valida o que o jogador manda) ----
function sanitizeItem(raw){
  if(!raw||typeof raw!=='object')return null;
  const d=raw.key?MAGIC_ITEM_BY_KEY[raw.key]:null;
  const qty=Math.max(0,Math.min(99,Math.round(+raw.qty||0)));
  if(d){
    return{id:typeof raw.id==='string'&&raw.id?raw.id.slice(0,60):uid(),
      key:d.key,name:d.name,qty,
      equipped:!!raw.equipped,
      attuned:!!(d.attune&&raw.attuned),
      charges:d.kind==='wand'
        ?Math.max(0,Math.min(d.chargesMax,
          Math.round(isFinite(+raw.charges)?+raw.charges:d.chargesMax)))
        :0,
      usedDawn:!!raw.usedDawn,custom:false}}
  // Item livre (mundano/personalizado do mestre): sem efeito de
  // motor — fica como registro com quantidade e peso 0.
  const name=String(raw.name||'').slice(0,60).trim();
  if(!name)return null;
  return{id:typeof raw.id==='string'&&raw.id?raw.id.slice(0,60):uid(),
    key:'',name,qty,equipped:!!raw.equipped,attuned:false,charges:0,
    usedDawn:false,custom:true}}
function sanitizeItemList(c,list){
  if(!Array.isArray(list))return[];
  const out=[];let att=0;
  list.slice(0,60).forEach(raw=>{
    const it=sanitizeItem(raw);if(!it||it.qty<=0)return;
    if(it.attuned){if(att>=3)it.attuned=false;else att++}
    out.push(it)});
  return out}

// ---------- Derivados que os itens alimentam ----------
// Chamado de migrateCharStage3 (js/01) a cada passada: mantém
// ataques de armas mágicas, o efeito das Botas Aladas e o PV
// máximo quando a CON efetiva muda (Amuleto de Saúde etc.).
function recalcItemEffects(c){
  if(!c||typeof c!=='object')return;
  if(!Array.isArray(c.items))c.items=[];
  if(c.kind==='player')syncItemAttacks(c);
  syncBootsEffect(c);
  // CON efetiva mudou → PV máximo acompanha (diferença do mod. ×
  // nível total), como quando a CON muda por ASI. A 1ª passada só
  // registra a base (ficha antiga já nasceu com a CON natural).
  const conMod=modOf(effAttr(c,'CON'));
  if(c._itemConMod===undefined){c._itemConMod=conMod}
  else if(conMod!==c._itemConMod){
    const lv=Math.max(1,+c.level||1);
    const delta=(conMod-c._itemConMod)*lv;
    c._itemConMod=conMod;
    if(delta!==0&&!c.wildShape){
      c.hpMax=Math.max(1,(+c.hpMax||1)+delta);
      c.hp=clampHpValue(c,c.hp);
      if(typeof syncTokenHp==='function')syncTokenHp(c)}}}
// Arma mágica equipada = ataque na ficha (itemId); desequipar ou
// perder o item remove o ataque. O bônus/dano quem calcula é o
// recalcWeaponAttacks (js/05), somando a.magicBonus.
function syncItemAttacks(c){
  if(!Array.isArray(c.attacks))c.attacks=[];
  const live=new Set();
  (c.items||[]).forEach(it=>{
    const d=itemDef(it);
    if(!d||d.kind!=='weapon'||!it.equipped||!(it.qty>0))return;
    live.add(it.id);
    if(!c.attacks.some(a=>a.itemId===it.id)){
      const wp=(typeof WEAPONS!=='undefined')?WEAPONS[d.weaponRef]:null;
      c.attacks.push(sanitizeAttack({id:'atk-'+it.id,
        name:d.name,weaponRef:d.weaponRef,
        icon:(typeof weaponIconKey==='function')
          ?weaponIconKey(d.weaponRef):'',
        magicBonus:d.magic,itemId:it.id,bonus:0,dmgFormula:'1d6',
        dmgType:wp?wp[2]:'',rangeM:wp?wp[3]:1.5,
        props:'arma mágica +'+d.magic}))}});
  for(let i=c.attacks.length-1;i>=0;i--){
    const a=c.attacks[i];
    if(a.itemId&&!live.has(a.itemId))c.attacks.splice(i,1)}}
// Botas Aladas: efeito de voo real no motor (flySpeedM entra no
// deslocamento do token e na altitude). Nasce some junto do item.
function syncBootsEffect(c){
  if(!c||!Array.isArray(c.activeEffects))return;
  const on=hasActiveItemKey(c,'botas-aladas');
  const cur=c.activeEffects.find(e=>e.key==='botas-aladas');
  if(on&&!cur){
    c.activeEffects.push(sanitizeActiveEffect({
      id:uid(),key:'botas-aladas',name:'Botas Aladas',icon:'🪽',
      casterCharId:c.id,casterName:c.name,targetCharId:c.id,
      flySpeedM:Math.max(1,+c.speedM||9),
      durationLabel:'enquanto equipadas e sintonizadas',
      note:'Deslocamento de voo das Botas Aladas (etapa8).'}))}
  else if(!on&&cur){
    c.activeEffects=c.activeEffects.filter(e=>e.id!==cur.id);
    // Sem outro voo, a altitude volta a 0 (mesma regra do fim do
    // efeito de voo das magias).
    if(typeof findCharToken==='function'
       &&typeof setTokenAltitude==='function'){
      const t=findCharToken(c);
      if(t&&tokenAltitudeM(t)>0
         &&!effectsOfToken(t).some(e=>e.flySpeedM>0))
        setTokenAltitude(t,0)}}}
// Magias de item (pergaminho/varinha): entrada na ficha marcada
// com itemCast — conjura SEM espaço (invocationFree) e o consumo
// acontece no gasto do performCast (consumeItemCast). Pergaminho
// usa a CD/acerto DELE (dcOverride/atkOverride); varinha usa a
// CD/acerto do próprio conjurador (regra do LdM p/ varinhas).
function ensureItemSpells(c){
  if(!c||!Array.isArray(c.items)||!Array.isArray(c.spells))return;
  const live=new Set();
  c.items.forEach(it=>{
    const d=itemDef(it);if(!d)return;
    if(!['scroll','wand'].includes(d.kind)||!(it.qty>0))return;
    const base=(typeof COMPENDIUM_SPELLS!=='undefined')
      ?COMPENDIUM_SPELLS.find(s=>s.name===d.spell):null;
    if(!base)return;
    live.add(it.id);
    const sid='itemspell-'+it.id;
    if(!c.spells.some(s=>s.id===sid)){
      const dcAtk=d.kind==='scroll'
        ?(SCROLL_DC_ATK[d.level]||[13,5]):null;
      const sp=sanitizeSpell({...base,id:sid,
        invocationFree:true,invocationResource:'',
        itemCast:d.kind,itemId:it.id,
        dcOverride:dcAtk?dcAtk[0]:0,atkOverride:dcAtk?dcAtk[1]:0,
        desc:(d.kind==='scroll'?'📜 Pergaminho: ':'🪄 Varinha: ')
          +(base.desc||'')});
      c.spells.push(sp)}});
  for(let i=c.spells.length-1;i>=0;i--){
    const s=c.spells[i];
    if(s.itemCast&&s.itemId&&!live.has(s.itemId))c.spells.splice(i,1)}}
// Bloqueio de conjuração por item (castBlockReason chama): varinha
// sem cargas não conjura; pergaminho que acabou não existe mais.
function itemCastBlock(c,spell){
  const it=spell&&spell.itemId?findItem(c,spell.itemId):null;
  if(!it||!(it.qty>0))
    return{code:'item',reason:'o item de <b>'+esc(spell.name)
      +'</b> não está mais no inventário de <b>'+esc(c.name)+'</b>'};
  const d=itemDef(it);
  if(d&&d.kind==='wand'&&(+it.charges||0)<(d.perCast||1))
    return{code:'item-charges',reason:'🪄 <b>'+esc(d.name)
      +'</b> está <b>sem cargas</b> ('+(+it.charges||0)+'/'
      +d.chargesMax+') — voltam no descanso longo (amanhecer)'};
  return null}
// Consumo no gasto da conjuração (performCast chama DEPOIS das
// janelas de reação decidirem — contramagicada NÃO consome).
function consumeItemCast(c,spell,opts){
  const it=spell&&spell.itemId?findItem(c,spell.itemId):null;
  if(!it)return;const d=itemDef(it);if(!d)return;
  if(d.kind==='scroll'){
    it.qty=Math.max(0,(+it.qty||0)-1);
    actionChat('Sistema','📜 O pergaminho de <b>'+esc(spell.name)
      +'</b> se consumiu na conjuração de <b>'+esc(c.name)
      +'</b>'+(it.qty>0?' ('+it.qty+' restante(s))':'')+'.',opts||{});
    ensureItemSpells(c)}
  else if(d.kind==='wand'){
    it.charges=Math.max(0,(+it.charges||0)-(d.perCast||1));
    let note='🪄 <b>'+esc(d.name)+'</b>: '+it.charges+'/'
      +d.chargesMax+' cargas restantes.';
    if(it.charges<=0){
      // Última carga gasta: d20 no 1 desfaz a varinha (LdM).
      const dice=makeDice(opts||{});
      if(dice.die(20)===1){
        c.items=c.items.filter(x=>x.id!==it.id);
        ensureItemSpells(c);
        note+=' 💥 Rolou <b>1</b> ao gastar a última carga — a '
          +'varinha <b>se desfez</b> em faíscas!'}
      else note+=' (d20 da última carga: não quebrou)'}
    actionChat('Sistema',note,opts||{})}}
// Amanhecer (= descanso longo neste VTT): varinhas recuperam
// 1d6+1 cargas e a Pérola do Poder volta a funcionar.
function dawnItemReset(c,restored){
  if(!c||!Array.isArray(c.items))return;
  c.items.forEach(it=>{
    const d=itemDef(it);if(!d)return;
    if(d.kind==='wand'&&(+it.charges||0)<d.chargesMax){
      const back=Math.min(d.chargesMax-(+it.charges||0),
        2+Math.floor(Math.random()*6)); // 1d6+1
      it.charges=(+it.charges||0)+back;
      if(restored)restored.push(d.name+' (+'+back+' cargas)')}
    if(it.usedDawn){it.usedDawn=false;
      if(d.kind==='pearl'&&restored)restored.push(d.name)}})}
// Regra da mesa (aba Cena): poções como ação bônus ao BEBER a
// própria. Dar a poção a outra criatura continua sendo AÇÃO.
function potionBonusHouseRule(){
  return !!(typeof S!=='undefined'&&S.settings
    &&S.settings.potionBonusAction)}

// ---------- Adicionar / equipar / remover ----------
function addItemToChar(c,keyOrName,qty,opts){
  opts=opts||{};
  if(!c)return{ok:false,reason:'sem ficha'};
  if(!Array.isArray(c.items))c.items=[];
  const d=MAGIC_ITEM_BY_KEY[keyOrName]||null;
  const n=Math.max(1,Math.min(99,Math.round(+qty||1)));
  if(d){
    if(d.stack){
      const ex=c.items.find(i=>i.key===d.key);
      if(ex){ex.qty=Math.min(99,(+ex.qty||0)+n);
        return{ok:true,item:ex,stacked:true}}}
    const it=sanitizeItem({id:uid(),key:d.key,qty:n,
      charges:d.kind==='wand'?d.chargesMax:0});
    c.items.push(it);ensureItemSpells(c);
    return{ok:true,item:it}}
  const it=sanitizeItem({id:uid(),key:'',name:String(keyOrName||'Item')
    .slice(0,60),qty:n});
  if(!it)return{ok:false,reason:'nome de item vazio'};
  c.items.push(it);
  // ARMAS PADRONIZADAS: se o que entrou é uma ARMA, o ataque
  // dela nasce junto (ensureWeaponAttacks, js/05).
  if(typeof ensureWeaponAttacks==='function')ensureWeaponAttacks(c);
  return{ok:true,item:it}}
// Equipar/desequipar: aplica os efeitos colaterais (armadura/
// escudo viram equipment; arma cria/remove o ataque; botas
// ligam/desligam o voo) e devolve o que mudou p/ sincronizar.
function toggleItemEquip(c,itemId,opts){
  opts=opts||{};
  const it=findItem(c,itemId);
  if(!it)return{ok:false,reason:'item não está mais no inventário'};
  const d=itemDef(it);
  it.equipped=!it.equipped;
  if(d&&it.equipped&&d.kind==='armor'){
    c.equipment={...(typeof equipmentOf==='function'
      ?equipmentOf(c):(c.equipment||{})),armor:d.armorName,
      magicArmor:d.bonus}}
  if(d&&!it.equipped&&d.kind==='armor'
     &&c.equipment&&(+c.equipment.magicArmor||0)===d.bonus
     &&equipmentOf(c).armor===d.armorName){
    c.equipment={...equipmentOf(c),magicArmor:0}}
  if(d&&it.equipped&&d.kind==='shield'){
    c.equipment={...(typeof equipmentOf==='function'
      ?equipmentOf(c):(c.equipment||{})),shield:true,
      magicShield:d.bonus}}
  if(d&&!it.equipped&&d.kind==='shield'
     &&c.equipment&&(+c.equipment.magicShield||0)===d.bonus){
    c.equipment={...equipmentOf(c),magicShield:0,shield:false}}
  if(typeof recalcItemEffects==='function')recalcItemEffects(c);
  if(c._acSig!==undefined)c._acSig='';
  if(typeof recalcDerivedAC==='function')recalcDerivedAC(c);
  if(typeof recalcWeaponAttacks==='function')recalcWeaponAttacks(c);
  if(typeof syncTokenHp==='function')syncTokenHp(c);
  return{ok:true,item:it,equipped:it.equipped}}
function removeItemFromChar(c,itemId){
  const it=findItem(c,itemId);if(!it)return{ok:false};
  if(it.equipped)toggleItemEquip(c,itemId,{});
  c.items=c.items.filter(i=>i.id!==itemId);
  if(Array.isArray(c.attacks))
    c.attacks=c.attacks.filter(a=>a.itemId!==itemId);
  // ARMAS PADRONIZADAS: arma que SAI leva junto o ataque
  // gerado dela (o editado à mão fica — ensureWeaponAttacks).
  if(typeof ensureWeaponAttacks==='function')ensureWeaponAttacks(c);
  ensureItemSpells(c);
  if(typeof recalcItemEffects==='function')recalcItemEffects(c);
  if(c._acSig!==undefined)c._acSig='';
  if(typeof recalcDerivedAC==='function')recalcDerivedAC(c);
  return{ok:true}}

// ---------- Usar item (poção / pergaminho / varinha / botas / pérola) ----------
function useItem(c,itemId,opts){
  opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  const label='Item';
  const fail=(reason,code)=>blockedAttempt(c.name,label,reason,
    {...opts,code:code||'item'});
  const it=findItem(c,itemId);
  if(!it||!(it.qty>0))
    return fail('<b>'+esc(c.name)+'</b> não tem mais esse item','missing');
  const d=itemDef(it);
  if(!d)
    return fail('<b>'+esc(it.name)+'</b> é um item comum, sem efeito '
      +'de motor — o mestre conduz o uso na narrativa','custom');
  if(!opts.fromRemote){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    if(!perm.edit&&actorRoleOf(opts)!=='gm')
      return fail('você não controla <b>'+esc(c.name)+'</b>','permission')}
  const done=(extra,sendPayload)=>{
    save();renderChars();renderEditor();renderActionBar();
    if(typeof renderCombat==='function')renderCombat();draw();
    if(!opts.fromRemote)
      sendCharAction({kind:'useItem',charId:c.id,itemId,
        ...(sendPayload||{})});
    return{ok:true,item:it,...(extra||{})}};
  // ----- Poção: beber ou dar a um aliado -----
  if(d.kind==='potion'){
    let target=c,targetTok=findCharToken(c,opts.attackerTokenId);
    if(opts.targetCharId&&opts.targetCharId!==c.id){
      target=S.chars.find(x=>x.id===opts.targetCharId)||null;
      if(!target)return fail('o aliado que receberia a poção não '
        +'está mais na mesa','target');
      targetTok=findCharToken(target)}
    else{
      // Sem alvo explícito: vale o alvo 🎯 marcado do personagem
      // (mesma convenção das características de classe).
      const tt=opts.targetTokenId
        ?tokenByIdAnyScene(opts.targetTokenId)
        :(typeof currentTargetToken==='function'
          ?currentTargetToken(opts):null);
      const tc=tt?charOfToken(tt):null;
      if(tc&&tc.id!==c.id){target=tc;targetTok=tt}}
    const self=target===c;
    const myTok=findCharToken(c,opts.attackerTokenId);
    if(!self){
      if(!myTok||!targetTok)
        return fail('p/ dar a poção, <b>'+esc(c.name)+'</b> e '
          +'<b>'+esc(target.name)+'</b> precisam de token na cena','target');
      const dist=tokenDistanceM(myTok,targetTok,scene().metersPer||1.5);
      if(dist>1.5+1e-9)
        return fail('<b>'+esc(target.name)+'</b> está a '+fmtM(dist)
          +' — p/ dar a poção precisa estar <b>adjacente</b> (1,5 m)','range')}
    if(target.deathSaves&&target.deathSaves.dead)
      return fail('<b>'+esc(target.name)+'</b> já morreu — poção '
        +'não traz de volta','dead');
    if(target.hp>0&&target.hp>=effectiveHpMax(target))
      return fail('<b>'+esc(target.name)+'</b> já está com os PV '
        +'cheios — a poção seria desperdiçada','full');
    // Economia: em combate cobra AÇÃO; regra da mesa ligada e
    // bebendo a PRÓPRIA poção cobra AÇÃO BÔNUS. Dar a outra
    // criatura é sempre ação. Fora de combate: livre.
    const kind=(self&&potionBonusHouseRule())?'bonus':'action';
    const ec=featureEcon(c,kind,opts);
    if(!ec.ok)return fail(ec.reason,ec.code);
    featureMarkEcon(ec.econ,kind);
    const dice=makeDice(opts);
    const roll=rollDiceFormula(d.heal,{dieFn:dice.die});
    it.qty=Math.max(0,(+it.qty||0)-1);
    if(it.qty<=0)c.items=c.items.filter(x=>x.id!==it.id);
    let healed;
    if(target.kind==='player'||target.attacks){
      healed=healChar(target,roll.total,{source:d.name})}
    else{healed=roll.total;
      if(targetTok)healToken(targetTok,roll.total,opts)}
    actionChat(c.name,'🧪 <b>'+esc(c.name)+'</b> '
      +(self?'bebe':'dá')+' <b>'+esc(d.name)+'</b>'
      +(self?'':' a <b>'+esc(target.name)+'</b>')
      +': cura <b>'+roll.total+' PV</b> ('+esc(d.heal)+': '
      +esc(roll.text)+')'
      +(S.combat&&S.combat.active
        ?' · gastou a <b>'+(kind==='bonus'?'ação bônus':'ação')
          +'</b> do turno':'')
      +(it.qty>0?' · restam '+it.qty:' · era a última')+'.',opts);
    return done({healed:roll.total,targetId:target.id},
      {targetCharId:target.id,rolls:dice.recorded})}
  // ----- Pergaminho / varinha: conjura a magia do item -----
  if(d.kind==='scroll'||d.kind==='wand'){
    if(d.kind==='wand'&&(+it.charges||0)<(d.perCast||1))
      return fail('🪄 <b>'+esc(d.name)+'</b> está <b>sem cargas</b> '
        +'('+(+it.charges||0)+'/'+d.chargesMax+') — voltam no '
        +'descanso longo','charges');
    ensureItemSpells(c);
    const sp=(c.spells||[]).find(s=>s.id==='itemspell-'+it.id);
    if(!sp)return fail('a magia de <b>'+esc(d.name)+'</b> não está '
      +'disponível (fora do compêndio)','missing');
    const r=performCast(c,sp.id,null,{...opts,
      targetTokenId:opts.targetTokenId||null});
    if(r&&(r.blocked||r.blockedReasons))
      return{ok:false,blocked:true,reason:r.reason||'conjuração bloqueada'};
    // O consumo (pergaminho some / carga gasta) acontece dentro do
    // performCast, em consumeItemCast — aqui é só o retorno.
    save();renderChars();renderEditor();draw();
    return{ok:true,cast:r}}
  // ----- Botas de Velocidade: ligar/desligar o dobro -----
  if(d.kind==='boots'&&d.boots==='speed'){
    if(!itemActive(c,it))
      return fail('<b>'+esc(d.name)+'</b> precisam estar '
        +'<b>equipadas e sintonizadas</b> p/ funcionar','inactive');
    const cur=(c.activeEffects||[])
      .find(e=>e.key==='botas-velocidade');
    if(cur){endActiveEffect(cur,'botas de velocidade desativadas',opts);
      actionChat(c.name,'🥾 <b>'+esc(c.name)+'</b> desativa as '
        +'<b>Botas de Velocidade</b> — deslocamento normal.',opts)}
    else{applyActiveEffect(c,null,{key:'botas-velocidade',
        name:'Botas de Velocidade',icon:'🥾',casterCharId:c.id,
        casterName:c.name,speedMult:2,
        durationLabel:'até desativar (botas)',
        note:'Deslocamento dobrado (Botas de Velocidade, etapa8).'},
        opts);
      actionChat(c.name,'🥾 <b>'+esc(c.name)+'</b> bate os calcanhares '
        +'das <b>Botas de Velocidade</b>: deslocamento <b>dobrado</b> '
        +'enquanto estiverem ativas.',opts)}
    return done({toggled:!cur})}
  // ----- Pérola do Poder: recupera espaço gasto (1–3) -----
  if(d.kind==='pearl'){
    if(!itemActive(c,it))
      return fail('a <b>'+esc(d.name)+'</b> precisa estar '
        +'<b>equipada e sintonizada</b> p/ funcionar','inactive');
    if(it.usedDawn)
      return fail('a <b>'+esc(d.name)+'</b> já foi usada hoje — '
        +'volta no descanso longo (amanhecer)','used');
    let lv=0;
    for(let l=1;l<=3;l++){const s=c.spellSlots&&c.spellSlots[l];
      if(s&&s.used>0){lv=l;break}}
    if(!lv)return fail('<b>'+esc(c.name)+'</b> não tem espaço de '
      +'magia de nível 1–3 gasto p/ a pérola recuperar','slots');
    c.spellSlots[lv].used--;
    it.usedDawn=true;
    actionChat(c.name,'⚪ <b>'+esc(c.name)+'</b> usa a <b>Pérola '
      +'do Poder</b>: recupera um espaço de magia de <b>nível '
      +lv+'</b>. (Volta no próximo amanhecer.)',opts);
    return done({slotLevel:lv})}
  return fail('<b>'+esc(d.name)+'</b> não se "usa" assim — '
    +'equipe/sintonize na ficha p/ o efeito valer','use')})}

// ---------- Sintonizar (durante um descanso curto) ----------
// Sintonizar OU desintonizar ocupa um descanso curto inteiro
// com o item (regra do LdM): o botão FAZ o descanso curto da
// ficha (recursos de descanso curto voltam junto) e troca a
// sintonização. Teto de 3 itens sintonizados por personagem.
function attuneItem(c,itemId,opts){
  opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  const label='Sintonização';
  const fail=(reason,code)=>blockedAttempt(c.name,label,reason,
    {...opts,code:code||'attune'});
  if(!opts.fromRemote){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    if(!perm.edit&&actorRoleOf(opts)!=='gm')
      return fail('você não controla <b>'+esc(c.name)+'</b>','permission')}
  const it=findItem(c,itemId);
  if(!it||!(it.qty>0))
    return fail('o item não está mais no inventário','missing');
  const d=itemDef(it);
  if(!d||!d.attune)
    return fail('<b>'+esc(it.name)+'</b> <b>não exige '
      +'sintonização</b> — o efeito dele vale equipado (ou ao usar)',
      'no-attune');
  const un=!!it.attuned;
  if(!un&&attunedItems(c).length>=3)
    return fail('<b>'+esc(c.name)+'</b> já tem <b>3 itens '
      +'sintonizados</b> ('+attunedItems(c).map(i=>esc(i.name))
      .join(', ')+') — desintonize um antes (também leva um '
      +'descanso curto)','full');
  // CORREÇÃO 5 (revisor, etapas 1–8): o LdM NÃO permite sintonizar
  // duas cópias do mesmo item (dois Amuletos de Saúde, etc.) —
  // bloqueia aqui, que é também a validação do mestre p/ o pedido
  // remoto (fromRemote passa por esta mesma função).
  if(!un){
    const dupe=attunedItems(c).find(i=>{
      if(i.id===it.id)return false;
      const di=itemDef(i);
      return di?((di.key||di.name)===(d.key||d.name))
        :i.name===it.name});
    if(dupe)return fail('<b>'+esc(c.name)+'</b> já tem <b>'
      +esc(dupe.name)+'</b> sintonizado — o livro <b>não permite '
      +'sintonizar duas cópias do mesmo item</b>. Desintonize a '
      +'outra cópia antes','dupe')}
  // CORREÇÃO 1 (revisor, etapas 1–8): sintonizar/desintonizar
  // ocupa um descanso curto INTEIRO — com o combate ATIVO, jogador
  // (local ou remoto, revalidado aqui no mestre) NÃO consegue: era
  // descanso curto de graça no meio da luta. O MESTRE pode forçar
  // na mesa dele, mas aí a troca acontece SEM o descanso curto
  // (nenhum recurso volta).
  const inCombat=!!(typeof S!=='undefined'&&S&&S.combat
    &&S.combat.active);
  const gmActor=!opts.fromRemote
    &&((typeof actorRoleOf==='function'
      &&actorRoleOf(opts)==='gm')
     ||(typeof isGM==='function'&&isGM()
      &&!(typeof viewAsPlayer!=='undefined'&&viewAsPlayer)));
  let forcedNoRest=false;
  if(inCombat){
    if(!gmActor)
      return fail('sintonizar/desintonizar ocupa um <b>descanso '
        +'curto inteiro</b> com o item — <b>não dá no meio do '
        +'combate</b>. Espere o combate acabar','combat');
    forcedNoRest=true}
  it.attuned=!un;
  // O descanso curto acontece junto (recursos/pacto voltam) —
  // EXCETO quando o mestre forçou em combate (forcedNoRest).
  const r=forcedNoRest?{restored:[]}:shortRestChar(c);
  syncTokenHp(c);
  if(typeof recalcItemEffects==='function')recalcItemEffects(c);
  if(c._acSig!==undefined)c._acSig='';
  if(typeof recalcDerivedAC==='function')recalcDerivedAC(c);
  if(typeof recalcWeaponAttacks==='function')recalcWeaponAttacks(c);
  actionChat(c.name,'🔗 <b>'+esc(c.name)+'</b> '
    +(forcedNoRest
      ?'<b>sintonização forçada pelo mestre EM COMBATE</b>: '
        +(un?'desintonizou':'sintonizou')
        +' <b>'+esc(d.name)+'</b> <b>SEM o descanso curto</b> '
        +'(nenhum recurso voltou) — sintonizados agora: <b>'
      :'passa um '
    +'<b>descanso curto</b> '+(un?'desintonizando':'sintonizando')
    +' <b>'+esc(d.name)+'</b> — sintonizados agora: <b>')
    +attunedItems(c).length+'/3</b>'
    +(attunedItems(c).length?' ('+attunedItems(c)
      .map(i=>esc(i.name)).join(', ')+')':'')
    +(r.restored&&r.restored.length?'. Recursos de descanso curto '
      +'de volta: '+r.restored.map(esc).join(', '):'')+'.',opts);
  save();renderChars();renderEditor();draw();
  if(!opts.fromRemote)
    sendCharAction({kind:'attune',charId:c.id,itemId});
  return{ok:true,attuned:it.attuned}})}

// ---------- UI da ficha (aba Inventário) ----------
function itemRowHtml(c,it,edit){
  const d=itemDef(it);
  const dis=edit?'':'disabled';
  const chips=[];
  if(d&&ITEM_EQUIP_KINDS.includes(d.kind))
    chips.push(it.equipped?'✅ equipado':'na mochila');
  if(d&&d.attune)
    chips.push(it.attuned?'🔗 sintonizado':'🔗 sem sintonizar');
  if(d&&d.kind==='wand')
    chips.push('🪄 '+Math.max(0,+it.charges||0)+'/'+d.chargesMax+' cargas');
  if(d&&d.kind==='pearl'&&it.usedDawn)chips.push('usada hoje');
  const active=d?itemActive(c,it):false;
  const canUse=d&&['potion','scroll','wand','pearl'].includes(d.kind)
    ||(d&&d.kind==='boots'&&d.boots==='speed');
  return `<div class="spellrow"><div class="head"><b>${esc((d&&d.icon)||'🎒')} ${esc(it.name)}</b>
    <span class="small">× ${Math.max(0,+it.qty||0)}${chips.length?' · '+chips.join(' · '):''}${d?(active?' · <b>efeito ativo</b>':' · efeito inativo'):''}</span>
    ${canUse?`<button class="mini" data-item-act="use" data-item-id="${it.id}" ${dis} title="Usar ${esc(it.name)} (poção mira o alvo 🎯 marcado, se houver)">${d.kind==='potion'?'🧪 Usar':d.kind==='scroll'?'📜 Ler e conjurar':d.kind==='wand'?'🪄 Conjurar':'✨ Usar'}</button>`:''}
    ${d&&ITEM_EQUIP_KINDS.includes(d.kind)?`<button class="mini" data-item-act="equip" data-item-id="${it.id}" ${dis} title="Equipar: arma vira ataque na ficha; armadura/escudo entram na CA; o resto passa a fazer efeito">${it.equipped?'🎒 Guardar':'⚔️ Equipar'}</button>`:''}
    ${d&&d.attune?`<button class="mini" data-item-act="attune" data-item-id="${it.id}" ${dis} title="Sintonizar/desintonizar leva um DESCANSO CURTO inteiro com o item (o botão faz o descanso). Máximo de 3 sintonizados.">${it.attuned?'🔓 Desintonizar (desc. curto)':'🔗 Sintonizar (desc. curto)'}</button>`:''}
    <button class="mini" data-item-act="minus" data-item-id="${it.id}" ${dis} title="Diminuir a quantidade em 1">−1</button>
    <button class="mini" data-item-act="remove" data-item-id="${it.id}" ${dis} title="Remover o item do inventário">✕</button>
  </div>${d&&d.desc?`<p class="small">${esc(d.desc)}</p>`:''}</div>`}
function itemsSectionHtml(c,edit){
  if(typeof classKeyOfChar!=='function')return'';
  const items=Array.isArray(c.items)?c.items:[];
  const att=attunedItems(c).length;
  const w=itemsWeightKg(c);
  return `<div class="sheet-sec sp-inventario"><h4>✨ Itens — poções, itens mágicos e sintonização</h4>
  <p class="small" style="margin-bottom:6px">Sintonizados: <b>${att}/3</b> · Peso dos itens: <b>${w.toFixed(1).replace('.',',')} kg</b> (só exibição, sem penalidade de carga). Poção em combate gasta a <b>${potionBonusHouseRule()?'ação bônus ao beber a própria (regra da mesa ligada)':'ação'}</b>; dar a um aliado é sempre ação e pede adjacência (marque o alvo com 🎯).</p>
  ${items.length?items.map(it=>itemRowHtml(c,it,edit)).join(''):'<p class="small">Nenhum item estruturado ainda. Adicione abaixo — o inventário em texto, mais abaixo, continua valendo p/ o resto.</p>'}
  <div class="row" style="margin-top:6px">
    <select class="c-item-add-sel" style="flex:2" ${edit?'':'disabled'} title="Catálogo de itens (poções e clássicos do Livro do Mestre)">
      ${MAGIC_ITEMS.map(d=>`<option value="${d.key}">${esc(d.icon+' '+d.name)}</option>`).join('')}
    </select>
    <input type="number" class="c-item-add-qty" value="1" min="1" max="99" style="flex:.5" ${edit?'':'disabled'} title="Quantidade">
    <button class="c-item-add" style="flex:1" ${edit?'':'disabled'} title="Adicionar o item do catálogo ao inventário">➕ Adicionar</button>
  </div>
  <div class="row" style="margin-top:4px">
    <input type="text" class="c-item-custom" placeholder="Item livre (mundano/personalizado, sem efeito de motor)" style="flex:2" ${edit?'':'disabled'}>
    <button class="c-item-add-custom" style="flex:1" ${edit?'':'disabled'} title="Adicionar item livre: fica no inventário com quantidade, sem efeito automático">➕ Item livre</button>
  </div>
  ${(typeof isGM==='function'&&isGM()&&!(typeof viewAsPlayer!=='undefined'&&viewAsPlayer))?`<div class="row" style="margin-top:6px">
    <button data-give-item-btn="${c.id}" style="flex:1" title="Distribuição do mestre (etapa 8/9): entrega o item do catálogo acima, na quantidade acima, DIRETO nesta ficha, sem cobrar moedas">🎁 Dar item do catálogo a este personagem</button>
    <button data-recover-ammo-btn="${c.id}" style="flex:1" title="Após o combate (etapa 8/9): devolve METADE da munição que este personagem gastou (flechas, virotes, balas) — decisão do mestre">🏹 Recolher metade da munição gasta</button>
  </div>
  <div class="row" style="margin-top:4px">
    <input type="number" data-give-coin="po" value="0" min="0" title="Ouro (po) p/ entregar" style="flex:.6" ${edit?'':'disabled'}>
    <input type="number" data-give-coin="pp" value="0" min="0" title="Prata (pp) p/ entregar" style="flex:.6" ${edit?'':'disabled'}>
    <input type="number" data-give-coin="pc" value="0" min="0" title="Cobre (pc) p/ entregar" style="flex:.6" ${edit?'':'disabled'}>
    <button data-give-coins-btn="${c.id}" style="flex:1" title="Distribuição do mestre (etapa 8/9): entrega estas moedas direto na bolsa deste personagem">💰 Dar moedas</button>
  </div>`:''}
  </div>`}
// Cliques da seção de itens (bindCharCard chama com o refresh).
function handleItemAction(c,btn,refresh){
  const act=btn.dataset.itemAct,id=btn.dataset.itemId;
  const after=()=>{save();renderChars();renderEditor();
    if(typeof refresh==='function')refresh();
    syncCharPatch(c,{items:c.items,equipment:c.equipment,
      attacks:c.attacks,spells:c.spells,ac:c.ac,hpMax:c.hpMax,
      hp:c.hp})};
  if(act==='use'){useItem(c,id,{});return}
  if(act==='equip'){const r=toggleItemEquip(c,id,{});
    if(r.ok)after();return}
  if(act==='attune'){attuneItem(c,id,{});return}
  if(act==='minus'){const it=findItem(c,id);if(!it)return;
    it.qty=Math.max(0,(+it.qty||0)-1);
    if(it.qty<=0)removeItemFromChar(c,id);
    ensureItemSpells(c);after();return}
  if(act==='remove'){removeItemFromChar(c,id);after();return}}
function handleItemAdd(c,card,refresh){
  const sel=card.querySelector('.c-item-add-sel');
  const qtyEl=card.querySelector('.c-item-add-qty');
  if(!sel)return;
  const r=addItemToChar(c,sel.value,Math.max(1,+qtyEl.value||1),{});
  if(r.ok){save();renderChars();renderEditor();
    if(typeof refresh==='function')refresh();
    syncCharPatch(c,{items:c.items,spells:c.spells})}}
function handleItemAddCustom(c,card,refresh){
  const inp=card.querySelector('.c-item-custom');
  if(!inp||!inp.value.trim())return;
  const r=addItemToChar(c,inp.value.trim(),1,{});
  if(r.ok){save();renderChars();renderEditor();
    if(typeof refresh==='function')refresh();
    syncCharPatch(c,{items:c.items})}}
