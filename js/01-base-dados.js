/* As Chaves de Cinza — Base, regras puras, compêndio de magias, estado e salvamento IndexedDB.
   Script clássico (sem módulos) p/ funcionar via file://; carregado
   na ordem pelo index.html. Não mude a ordem sem testar. */
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
// uid com contador + relógio + aleatório: só Math.random colidia
// (duas magias sem id viravam a MESMA magia no find por id).
let __uidSeq=0;
const uid=()=>Date.now().toString(36).slice(-4)
  +(++__uidSeq).toString(36)
  +Math.random().toString(36).slice(2,7);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// === PAREDES/VISÃO/LUZ: lógica pura (sem DOM; testável) ===
// Coordenadas em QUADRADOS da grade (token x,y = canto superior esquerdo).
const WALL_TYPES=['wall','door','window','invisible'];
const WALL_LABELS={wall:'Parede',door:'Porta',window:'Janela',invisible:'Parede invisível'};
function wallBlocksVision(w){return w.type==='wall'||(w.type==='door'&&!w.open)}
function wallBlocksMovement(w){return w.type!=='door'||!w.open}
function distPointSegment(px,py,x1,y1,x2,y2){
  const dx=x2-x1,dy=y2-y1,len2=dx*dx+dy*dy;
  let t=len2?((px-x1)*dx+(py-y1)*dy)/len2:0;t=Math.max(0,Math.min(1,t));
  return Math.hypot(px-(x1+t*dx),py-(y1+t*dy))}
function segmentsCross(ax,ay,bx,by,cx,cy,dx,dy){
  const d1x=bx-ax,d1y=by-ay,d2x=dx-cx,d2y=dy-cy;
  const den=d1x*d2y-d1y*d2x;if(Math.abs(den)<1e-12)return false;
  const t=((cx-ax)*d2y-(cy-ay)*d2x)/den,u=((cx-ax)*d1y-(cy-ay)*d1x)/den;
  const e=1e-9;return t>e&&t<1-e&&u>-e&&u<1+e}
function pointInPolygon(px,py,poly){
  if(!poly||poly.length<3)return false;let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];
    if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)inside=!inside}
  return inside}
// Polígono de visibilidade por raycasting: raios p/ vértices dos segmentos
// que bloqueiam visão (±epsilon) + círculo de alcance. radius em quadrados.
function visibilityPolygon(ox,oy,walls,radius,bounds){
  const segs=(walls||[]).filter(wallBlocksVision)
    .map(w=>[w.x1,w.y1,w.x2,w.y2]);
  const b=bounds||{x0:-50,y0:-50,x1:200,y1:200};
  segs.push([b.x0,b.y0,b.x1,b.y0],[b.x1,b.y0,b.x1,b.y1],
            [b.x1,b.y1,b.x0,b.y1],[b.x0,b.y1,b.x0,b.y0]);
  const R=(radius===Infinity||!isFinite(radius))
    ?Math.hypot(b.x1-b.x0,b.y1-b.y0)+10:Math.max(0.01,radius);
  const angles=[];
  for(const sg of segs)for(const[ex,ey]of[[sg[0],sg[1]],[sg[2],sg[3]]]){
    const a=Math.atan2(ey-oy,ex-ox);
    angles.push(a-0.0001,a,a+0.0001)}
  if(isFinite(radius))for(let i=0;i<72;i++)angles.push(i/72*Math.PI*2);
  const pts=[];
  for(const a of angles){
    const dx=Math.cos(a),dy=Math.sin(a);let best=R;
    for(const sg of segs){
      const ex=sg[2]-sg[0],ey=sg[3]-sg[1];
      const den=dx*ey-dy*ex;if(Math.abs(den)<1e-12)continue;
      const t=((sg[0]-ox)*ey-(sg[1]-oy)*ex)/den;
      const u=((sg[0]-ox)*dy-(sg[1]-oy)*dx)/den;
      if(t>1e-9&&t<best&&u>=-1e-9&&u<=1+1e-9)best=t}
    pts.push([a,ox+dx*best,oy+dy*best])}
  pts.sort((p,q)=>p[0]-q[0]);
  return pts.map(p=>[p[1],p[2]])}
// Alcance de visão em metros conforme escuridão/luz/visão no escuro.
function visionRadiusM(sc,tokLike,charLike){
  const bright=+(tokLike&&tokLike.lightBrightM)||0;
  const dimExtra=+(tokLike&&tokLike.lightDimM)||0;
  const dark=Math.max(+(tokLike&&tokLike.darkvisionM)||0,
                      +(charLike&&charLike.darkvisionM)||0);
  const light=bright+dimExtra,darkness=(sc&&sc.darkness)||'clear';
  if(darkness==='dark')return Math.max(light,dark);
  if(darkness==='dim')return Math.max(+(sc.dimRangeM)||18,2*light,dark);
  return Infinity}
// Movimento com colisão: devolve o centro alcançável (para antes da parede).
function resolveMovementCells(oldC,newC,radius,walls){
  const blockers=(walls||[]).filter(wallBlocksMovement);
  if(!blockers.length)return{x:newC.x,y:newC.y,blocked:false};
  const r=Math.max(0.05,radius||0.42);
  const oldCollides=blockers.some(w=>
    distPointSegment(oldC.x,oldC.y,w.x1,w.y1,w.x2,w.y2)<r-1e-6);
  const valid=(x,y)=>{
    for(const w of blockers){
      if(segmentsCross(oldC.x,oldC.y,x,y,w.x1,w.y1,w.x2,w.y2))return false;
      if(!oldCollides&&distPointSegment(x,y,w.x1,w.y1,w.x2,w.y2)<r-1e-6)
        return false}
    return true};
  if(valid(newC.x,newC.y))return{x:newC.x,y:newC.y,blocked:false};
  let lo=0,hi=1;
  for(let i=0;i<28;i++){const mid=(lo+hi)/2;
    const x=oldC.x+(newC.x-oldC.x)*mid,y=oldC.y+(newC.y-oldC.y)*mid;
    if(valid(x,y))lo=mid;else hi=mid}
  return{x:oldC.x+(newC.x-oldC.x)*lo,y:oldC.y+(newC.y-oldC.y)*lo,blocked:true}}
function doorAdjacentTo(cx,cy,door,maxDist){
  return distPointSegment(cx,cy,door.x1,door.y1,door.x2,door.y2)<=(maxDist||1.6)}
// Migração: estados antigos ganham padrões sem perder dados.
function applyWallDefaults(state){
  if(!state||typeof state!=='object')return state;
  if(!state.explored||typeof state.explored!=='object')state.explored={};
  (state.scenes||[]).forEach(sc=>{
    if(!Array.isArray(sc.walls))sc.walls=[];
    sc.walls=sc.walls.filter(w=>w&&isFinite(w.x1)&&isFinite(w.y1)&&isFinite(w.x2)&&isFinite(w.y2));
    sc.walls.forEach(w=>{if(!w.id)w.id=Math.random().toString(36).slice(2,9);
      if(!WALL_TYPES.includes(w.type))w.type='wall';
      w.open=!!w.open});
    if(sc.dynamicVision===undefined)sc.dynamicVision=false;
    if(sc.dynamicLight===undefined)sc.dynamicLight=false;
    if(!['clear','dim','dark'].includes(sc.darkness))sc.darkness='clear';
    if(!(sc.dimRangeM>0))sc.dimRangeM=18;
    if(sc.allowPlayerDoors===undefined)sc.allowPlayerDoors=true;
    if(sc.gmThroughWalls===undefined)sc.gmThroughWalls=false;
    // etapa4b: até a etapa4 o padrão era "mestre atravessa" LIGADO,
    // então um true salvo NÃO era escolha de ninguém — era o padrão
    // silencioso (e fazia o token do mestre atravessar parede sem
    // querer). Migração única: desliga e marca; quem quiser o modo
    // livre liga de novo na aba Cena (aí o marcador já existe e o
    // true é respeitado). Sem marcador (cena nova), ALT já resolve.
    if(sc.gmThroughWalls===true&&!sc.gmWallAltMigrated)
      sc.gmThroughWalls=false;
    sc.gmWallAltMigrated=true;
    if(sc.wallSnap===undefined)sc.wallSnap=true;
    (sc.tokens||[]).forEach(t=>{
      if(!(t.lightBrightM>=0))t.lightBrightM=0;
      if(!(t.lightDimM>=0))t.lightDimM=0;
      if(!(t.darkvisionM>=0))t.darkvisionM=0})});
  (state.chars||[]).forEach(c=>{if(!(c.darkvisionM>=0))c.darkvisionM=0});
  return state}
// === FIM lógica pura ===

// === FICHA D&D 5e: lógica pura (sem DOM; testável) ===
const ATTRS=['FOR','DES','CON','INT','SAB','CAR'];
const ATTR_LABELS={FOR:'Força',DES:'Destreza',CON:'Constituição',INT:'Inteligência',SAB:'Sabedoria',CAR:'Carisma'};
const SKILLS=[['acrobacia','Acrobacia','DES'],['adestrar-animais','Adestrar Animais','SAB'],
['arcanismo','Arcanismo','INT'],['atletismo','Atletismo','FOR'],['atuacao','Atuação','CAR'],
['enganacao','Enganação','CAR'],['furtividade','Furtividade','DES'],['historia','História','INT'],
['intimidacao','Intimidação','CAR'],['intuicao','Intuição','SAB'],['investigacao','Investigação','INT'],
['medicina','Medicina','SAB'],['natureza','Natureza','INT'],['percepcao','Percepção','SAB'],
['persuasao','Persuasão','CAR'],['prestidigitacao','Prestidigitação','DES'],['religiao','Religião','INT'],
['sobrevivencia','Sobrevivência','SAB']];
const skillByKey=k=>SKILLS.find(x=>x[0]===k)||null;

// ---------- Proficiências D&D 5e por classe/raça (lógica pura) ----------
// Perícias que cada classe permite escolher (quantidade + lista; 'any'=todas).
// Fica cedo no arquivo porque migrate()/sanitizeCharPatch() usam na carga.
const CLASS_SKILL_CHOICES={
 guerreiro:{count:2,list:['acrobacia','adestrar-animais','atletismo','historia','intuicao','intimidacao','percepcao','sobrevivencia']},
 barbaro:{count:2,list:['adestrar-animais','atletismo','intimidacao','natureza','percepcao','sobrevivencia']},
 paladino:{count:2,list:['atletismo','intuicao','intimidacao','medicina','persuasao','religiao']},
 patrulheiro:{count:3,list:['adestrar-animais','atletismo','intuicao','investigacao','natureza','percepcao','furtividade','sobrevivencia']},
 ladino:{count:4,list:['acrobacia','atletismo','atuacao','enganacao','furtividade','intuicao','intimidacao','investigacao','percepcao','persuasao','prestidigitacao']},
 monge:{count:2,list:['acrobacia','atletismo','historia','intuicao','religiao','furtividade']},
 mago:{count:2,list:['arcanismo','historia','intuicao','investigacao','medicina','religiao']},
 feiticeiro:{count:2,list:['arcanismo','enganacao','intuicao','intimidacao','persuasao','religiao']},
 bruxo:{count:2,list:['arcanismo','enganacao','historia','intimidacao','investigacao','natureza','religiao']},
 clerigo:{count:2,list:['historia','intuicao','medicina','persuasao','religiao']},
 druida:{count:2,list:['arcanismo','adestrar-animais','intuicao','medicina','natureza','percepcao','religiao','sobrevivencia']},
 bardo:{count:3,list:'any'}};
// Resistências/armas/armaduras/ferramentas de cada classe (SRD).
// weapons: simple/martial = categoria inteira; specific = só aquelas armas.
// armor: light/medium/heavy/shield; nonMetal = druida (nada de metal).
const CLASS_PROFICIENCIES={
 guerreiro:{saves:['FOR','CON'],armor:{light:1,medium:1,heavy:1,shield:1},
  armorLabel:'Todas as armaduras e escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',tools:'—'},
 barbaro:{saves:['FOR','CON'],armor:{light:1,medium:1,shield:1},
  armorLabel:'Armadura leve e média, escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',tools:'—'},
 paladino:{saves:['SAB','CAR'],armor:{light:1,medium:1,heavy:1,shield:1},
  armorLabel:'Todas as armaduras e escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',tools:'—'},
 patrulheiro:{saves:['FOR','DES'],armor:{light:1,medium:1,shield:1},
  armorLabel:'Armadura leve e média, escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',tools:'—'},
 ladino:{saves:['DES','INT'],armor:{light:1},armorLabel:'Armadura leve',
  weapons:{simple:1,specific:['Besta de mão','Espada longa','Rapieira','Espada curta']},
  weaponsLabel:'Armas simples, besta de mão, espada longa, rapieira e espada curta',
  tools:'Ferramentas de ladrão'},
 monge:{saves:['FOR','DES'],armor:{},armorLabel:'Nenhuma armadura nem escudo',
  weapons:{simple:1,specific:['Espada curta']},
  weaponsLabel:'Armas simples e espada curta',
  tools:'1 ferramenta de artesão ou instrumento musical'},
 mago:{saves:['INT','SAB'],armor:{},armorLabel:'Nenhuma armadura nem escudo',
  weapons:{specific:['Adaga','Dardo','Funda','Bordão','Cajado','Besta leve']},
  weaponsLabel:'Adaga, dardo, funda, bordão e besta leve',tools:'—'},
 feiticeiro:{saves:['CON','CAR'],armor:{},armorLabel:'Nenhuma armadura nem escudo',
  weapons:{specific:['Adaga','Dardo','Funda','Bordão','Cajado','Besta leve']},
  weaponsLabel:'Adaga, dardo, funda, bordão e besta leve',tools:'—'},
 bruxo:{saves:['SAB','CAR'],armor:{light:1},armorLabel:'Armadura leve',
  weapons:{simple:1},weaponsLabel:'Armas simples',tools:'—'},
 clerigo:{saves:['SAB','CAR'],armor:{light:1,medium:1,shield:1},
  armorLabel:'Armadura leve e média, escudos (domínio pode liberar pesada)',
  weapons:{simple:1},weaponsLabel:'Armas simples (domínio pode liberar marciais)',
  tools:'—'},
 druida:{saves:['INT','SAB'],armor:{light:1,medium:1,shield:1,nonMetal:1},
  armorLabel:'Armadura leve e média e escudos, nada de metal',
  weapons:{specific:['Clava','Adaga','Dardo','Azagaia','Maça','Bordão','Cajado','Cimitarra','Foice','Funda','Lança']},
  weaponsLabel:'Clava, adaga, dardo, azagaia, maça, bordão, cimitarra, foice, funda e lança',
  tools:'Kit de herbalismo'},
 bardo:{saves:['DES','CAR'],armor:{light:1},armorLabel:'Armadura leve',
  weapons:{simple:1,specific:['Besta de mão','Espada longa','Rapieira','Espada curta']},
  weaponsLabel:'Armas simples, besta de mão, espada longa, rapieira e espada curta',
  tools:'3 instrumentos musicais'}};
// Perícia fixa da raça (não consome escolha) + escolhas extras quaisquer.
const RACE_SKILL_BONUS={
 'alto-elfo':{skills:['percepcao'],extra:0},
 'elfo-floresta':{skills:['percepcao'],extra:0},
 'meio-orc':{skills:['intimidacao'],extra:0},
 'meio-elfo':{skills:[],extra:2},
 "humano-variante":{skills:[],extra:1},
 "drow":{skills:["percepcao"],extra:0},
 "elfo-mar":{skills:["percepcao"],extra:0},
 "golias":{skills:["atletismo"],extra:0},
 "kenku":{skills:[],extra:2},
 "tabaxi":{skills:["percepcao", "furtividade"],extra:0},
 "bugbear":{skills:["furtividade"],extra:0},
 "orc":{skills:["intimidacao"],extra:0},
 "vedalken":{skills:[],extra:1},
 "changeling":{skills:[],extra:2},
 "leonino":{skills:[],extra:1},
 "satiro":{skills:["atuacao", "persuasao"],extra:0},
 "harengon":{skills:["percepcao"],extra:0},
 "corujino":{skills:["furtividade"],extra:0},
 "githyanki":{skills:[],extra:1},
 "tortle":{skills:["sobrevivencia"],extra:0},
 "povo-lagarto":{skills:[],extra:2},
 "grung":{skills:["percepcao"],extra:0}};
const normProfName=x=>String(x||'').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const CLASS_NAME_TO_KEY={'guerreiro':'guerreiro','barbaro':'barbaro',
 'paladino':'paladino','patrulheiro':'patrulheiro','ranger':'patrulheiro',
 'ladino':'ladino','monge':'monge','mago':'mago','feiticeiro':'feiticeiro',
 'bruxo':'bruxo','clerigo':'clerigo','druida':'druida','bardo':'bardo'};
const RACE_NAME_TO_KEY={'humano':'humano','alto elfo':'alto-elfo',
 'elfo':'alto-elfo','elfo da floresta':'elfo-floresta',
 'anao da colina':'anao-colina','anao da montanha':'anao-montanha',
 'anao':'anao-colina','halfling pes-leves':'halfling-pes-leves',
 'halfling pes leves':'halfling-pes-leves','halfling robusto':'halfling-robusto',
 'halfling':'halfling-pes-leves','gnomo da floresta':'gnomo-floresta',
 'gnomo das rochas':'gnomo-rochas','gnomo':'gnomo-floresta',
 'meio-elfo':'meio-elfo','meio elfo':'meio-elfo','meio-orc':'meio-orc',
 'meio orc':'meio-orc','tiefling':'tiefling','draconato':'draconato',
 "humano variante":"humano-variante",
 "elfo drow":"drow",
 "drow":"drow",
 "elfo do mar":"elfo-mar",
 "elfo mar":"elfo-mar",
 "gnomo das profundezas (svirfneblin)":"gnomo-profundezas",
 "gnomo profundezas":"gnomo-profundezas",
 "tiefling abissal":"tiefling-abissal",
 "genasi da terra":"genasi-terra",
 "genasi terra":"genasi-terra",
 "genasi do ar":"genasi-ar",
 "genasi ar":"genasi-ar",
 "genasi do fogo":"genasi-fogo",
 "genasi fogo":"genasi-fogo",
 "genasi da água":"genasi-agua",
 "genasi agua":"genasi-agua",
 "aasimar protetor":"aasimar-protetor",
 "aasimar caído":"aasimar-caido",
 "aasimar caido":"aasimar-caido",
 "aasimar flagelador":"aasimar-flagelador",
 "golias":"golias",
 "firbolg":"firbolg",
 "kenku":"kenku",
 "tabaxi":"tabaxi",
 "tritão":"tritao",
 "tritao":"tritao",
 "bugbear":"bugbear",
 "goblin":"goblin",
 "hobgoblin":"hobgoblin",
 "kobold":"kobold",
 "orc":"orc",
 "yuan-ti sangue puro":"yuan-ti",
 "yuan ti":"yuan-ti",
 "minotauro":"minotauro",
 "centauro":"centauro",
 "loxodonte":"loxodonte",
 "vedalken":"vedalken",
 "híbrido simic":"hibrido-simic",
 "hibrido simic":"hibrido-simic",
 "metamorfo (shifter)":"metamorfo",
 "metamorfo":"metamorfo",
 "changeling":"changeling",
 "kalashtar":"kalashtar",
 "forjado bélico (warforged)":"forjado-belico",
 "forjado belico":"forjado-belico",
 "leonino":"leonino",
 "sátiro":"satiro",
 "satiro":"satiro",
 "fada":"fada",
 "harengon":"harengon",
 "corujino (owlin)":"corujino",
 "corujino":"corujino",
 "githyanki":"githyanki",
 "githzerai":"githzerai",
 "tortle":"tortle",
 "povo lagarto":"povo-lagarto",
 "grung":"grung"};
function classKeyOfChar(c){
  if(c&&CLASS_SKILL_CHOICES[c.clsKey])return c.clsKey;
  return (c&&CLASS_NAME_TO_KEY[normProfName(c.cls)])||''}
// ===== ETAPA 7: MULTICLASSE (PHB 2014, cap. 6) =====
// Fonte da verdade: c.classes = [{key, level, subclass}] (1+ classes).
// Ficha antiga (só clsKey/level/subclass) é lida como lista de 1 classe
// — leitura pura, sem mutar: a migração (migrateChar5e) materializa.
function charClassesRaw(c){
  if(c&&Array.isArray(c.classes)&&c.classes.length){
    const out=[],seen=new Set();
    c.classes.forEach(e=>{if(!e||typeof e!=='object')return;
      const key=e.key;
      if(!CLASS_SKILL_CHOICES[key]||seen.has(key))return;seen.add(key);
      out.push({key,level:Math.max(1,Math.min(20,
        Math.round(+e.level||1))),
        subclass:typeof e.subclass==='string'?e.subclass:''})});
    if(out.length)return out}
  const key=classKeyOfChar(c);
  if(!key)return[];
  return[{key,level:Math.max(1,Math.min(20,
    Math.round(+((c&&c.level)||1)))),
    subclass:(c&&typeof c.subclass==='string')?c.subclass:''}]}
function charClasses(c){
  const out=charClassesRaw(c);
  if(!out.length||!c||typeof c!=='object')return out;
  // Reconciliação com os ESPELHOS legados: quem mexe direto em
  // c.clsKey/c.subclass/c.level (ficha antiga, edição manual,
  // código das etapas anteriores) está mexendo na classe
  // PRIMÁRIA — a leitura acompanha. Quem ESCREVE a lista
  // (syncClassMirrors/migração) usa charClassesRaw p/ não lutar
  // com o espelho ainda não atualizado.
  const first=out[0];
  if(c.clsKey&&typeof CLASS_SKILL_CHOICES!=='undefined'
     &&CLASS_SKILL_CHOICES[c.clsKey]&&c.clsKey!==first.key
     &&!out.some(x=>x.key===c.clsKey)){
    first.key=c.clsKey;
    if(!(typeof subclassOf==='function'
      &&subclassOf(first.key,first.subclass)))first.subclass=''}
  if(typeof c.subclass==='string'&&c.subclass!==first.subclass
     &&(c.subclass===''||typeof subclassOf!=='function'
       ||subclassOf(first.key,c.subclass)))
    first.subclass=c.subclass;
  // Nível: só em classe ÚNICA (aí c.level É o nível da classe).
  // Em multiclasse, c.level é o total — derivado, nunca fonte
  // (senão a subida, que atualiza a lista antes do espelho,
  // seria "corrigida" p/ trás).
  if(out.length===1){
    const want=Math.round(+c.level||0);
    if(want>=1&&want<=20&&want!==first.level)first.level=want}
  return out}
function classLevelOf(c,key){
  const e=charClasses(c).find(x=>x.key===key);return e?e.level:0}
function totalLevelOf(c){
  const cs=charClasses(c);
  if(cs.length)return Math.min(20,cs.reduce((n,e)=>n+e.level,0));
  return Math.max(1,Math.min(20,Math.round(+((c&&c.level)||1))))}
function subclassKeyOfClass(c,key){
  const e=charClasses(c).find(x=>x.key===key);
  return e?(e.subclass||''):''}
function isMulticlass(c){return charClasses(c).length>1}
// Pacto é pool SEPARADO quando o bruxo convive com outra classe
// conjuradora (conjuração combinada); bruxo puro (ou só com classes
// sem magia) mantém o pacto dentro de spellSlots, como sempre foi.
function pactSeparate(c){
  const cs=charClasses(c);
  if(!cs.some(e=>e.key==='bruxo'))return false;
  if(typeof casterKindFor!=='function')return false;
  return cs.some(e=>e.key!=='bruxo'
    &&casterKindFor(e.key,e.subclass))}
// Texto dos dados de vida por classe: "4 de 5 dados (3d10 + 2d8)".
function hitDiceSummary(c){
  const pool=c&&Array.isArray(c.hitDicePool)?c.hitDicePool:[];
  if(!pool.length)return (c?c.hitDiceLeft||0:0)+'/'+(c?c.level||1:1);
  const tot=pool.map(x=>x.total+'d'+x.die).join(' + ');
  const left=pool.reduce((n,x)=>n+x.left,0);
  const all=pool.reduce((n,x)=>n+x.total,0);
  return left+' de '+all+' dados ('+tot+')'}
function sanitizeHitDicePool(c,pool){
  if(!Array.isArray(pool))return null;
  const out=[];
  charClasses(c).forEach(e=>{
    const p=pool.find(x=>x&&x.key===e.key);
    const t=(typeof CLASS_TEMPLATES!=='undefined')
      ?CLASS_TEMPLATES[e.key]:null;
    out.push({key:e.key,die:t?t.hitDie:(p&&[6,8,10,12].includes(+p.die)
      ?+p.die:8),total:e.level,
      left:p?Math.max(0,Math.min(e.level,Math.round(+p.left||0)))
        :e.level})});
  return out.length?out:null}
function raceKeyOfChar(c){
  if(c&&RACE_NAME_TO_KEY[normProfName(String(c.raceKey||'').replace(/-/g,' '))])
    return c.raceKey;
  return (c&&RACE_NAME_TO_KEY[normProfName(c.race)])||''}
// Especialização (proficiência ×2): Ladino nv 1 (2) e 6 (+2); Bardo nv 3 (2) e 10 (+2).
function expertiseAllowance(clsKey,level){
  const lv=Math.max(1,Math.min(20,Math.round(+level||1)));
  if(clsKey==='ladino')return lv>=6?4:2;
  if(clsKey==='bardo')return lv>=10?4:lv>=3?2:0;
  return 0}
function skillRulesFor(clsKey,raceKey){
  const choice=CLASS_SKILL_CHOICES[clsKey];if(!choice)return null;
  const rb=RACE_SKILL_BONUS[raceKey]||{skills:[],extra:0};
  return{clsKey,raceKey:raceKey||'',classCount:choice.count,
    classList:choice.list,raceFixed:[...(rb.skills||[])],
    raceExtra:rb.extra||0,
    expertise:0}} // expertise preenchido por quem sabe o nível
// Distribui as perícias escolhidas entre vagas da classe (só da lista) e
// vagas extras da raça (quaisquer). Perícia fixa da raça não consome vaga.
// Retorna {ok,classPicks,racePicks,fixed,invalid:[{key,reason}],missing}
function assignSkillPicks(clsKey,raceKey,picks,opts){
  opts=opts||{};const rules=skillRulesFor(clsKey,raceKey);
  const invalid=[],seen=new Set(),chosen=[];
  (Array.isArray(picks)?picks:[]).forEach(k=>{
    if(!skillByKey(k)){invalid.push({key:String(k),reason:'perícia desconhecida'});return}
    if(seen.has(k)){invalid.push({key:k,reason:'repetida'});return}
    seen.add(k);chosen.push(k)});
  if(!rules)return{ok:false,rules:null,classPicks:[],racePicks:[],
    fixed:[],invalid:[...invalid,...chosen.map(k=>
      ({key:k,reason:'classe desconhecida'}))],missing:0};
  const fixed=chosen.filter(k=>rules.raceFixed.includes(k));
  const rest=chosen.filter(k=>!rules.raceFixed.includes(k));
  const inList=k=>rules.classList==='any'||rules.classList.includes(k);
  // Quem não está na lista da classe só cabe em vaga extra da raça.
  const racePicks=[],classPicks=[];
  rest.filter(k=>!inList(k)).forEach(k=>{
    if(racePicks.length<rules.raceExtra)racePicks.push(k);
    else invalid.push({key:k,reason:'fora da lista da classe'})});
  rest.filter(k=>inList(k)).forEach(k=>{
    if(classPicks.length<rules.classCount)classPicks.push(k);
    else if(racePicks.length<rules.raceExtra)racePicks.push(k);
    else invalid.push({key:k,reason:'acima da quantidade da classe'})});
  const missing=Math.max(0,rules.classCount-classPicks.length)
    +Math.max(0,rules.raceExtra-racePicks.length);
  return{ok:!invalid.length&&(!opts.exact||missing===0),rules,
    classPicks,racePicks,fixed,invalid,missing}}
const skillNameOf=k=>{const sk=skillByKey(k);return sk?sk[1]:String(k)};
// ---------- Antecedente como fonte fixa de proficiência ----------
// A tabela BACKGROUNDS e resolveBackground moram no js/05 (carregado
// depois); aqui só se lê o que já está guardado na ficha, com guarda
// p/ não quebrar se este arquivo rodar sozinho. Perícia do antecedente
// não consome escolha da classe/raça (igual à fixa da raça). Só conta
// perícia plausível: fixa do antecedente ou substituta registrada —
// texto forjado em background.skills fora disso não vira proficiência.
function backgroundDefOf(key){
  try{return (typeof BACKGROUNDS!=='undefined'&&BACKGROUNDS[key])||null}
  catch(e){return null}}
function backgroundFixedSkills(c){
  const b=c&&c.background;
  if(!b||typeof b!=='object')return[];
  const def=backgroundDefOf(b.key);if(!def)return[];
  const allowed=new Set([...(def.skills||[]),
    ...(Array.isArray(b.substituteSkills)?b.substituteSkills:[])
      .filter(k=>skillByKey(k))]);
  const out=[];
  (Array.isArray(b.skills)?b.skills:[]).forEach(k=>{
    if(skillByKey(k)&&allowed.has(k)&&!out.includes(k)&&out.length<2)
      out.push(k)});
  return out}
// Auditoria da ficha: de onde veio cada proficiência e o que está fora do
// padrão da classe (aviso p/ o mestre; trava p/ o jogador).
function charSkillAudit(c){
  const clsKey=classKeyOfChar(c),raceKey=raceKeyOfChar(c);
  const rules=skillRulesFor(clsKey,raceKey);
  const profs=SKILLS.map(s=>s[0]).filter(k=>skillProfLevel(c,k)>=1);
  const expertise=SKILLS.map(s=>s[0]).filter(k=>skillProfLevel(c,k)>=2);
  const allow=expertiseAllowance(clsKey,c&&c.level);
  const backgroundPicks=backgroundFixedSkills(c)
    .filter(k=>profs.includes(k));
  if(!rules)return{clsKey,raceKey,rules:null,profs,expertise,
    expertiseAllowance:allow,classPicks:[],racePicks:[],fixed:[],
    background:backgroundPicks,backgroundPicks,
    other:profs.filter(k=>!backgroundPicks.includes(k)),
    invalid:[],missing:0,
    expertiseExcess:expertise.slice(allow),savesOk:null,warnings:[]};
  rules.expertise=allow;
  // Perícia do antecedente é fixa extra: sai da disputa pelas vagas
  // da classe/raça antes da auditoria (não vira "fora do padrão").
  const a=assignSkillPicks(clsKey,raceKey,
    profs.filter(k=>!backgroundPicks.includes(k)),{});
  const warnings=a.invalid.map(x=>skillNameOf(x.key)+' ('+x.reason+')');
  if(expertise.length>allow)warnings.push('especialização em '
    +expertise.map(skillNameOf).join(', ')+' sem direito (máx. '+allow
    +' p/ esta classe/nível)');
  const classSaves=CLASS_PROFICIENCIES[clsKey].saves;
  const mySaves=ATTRS.filter(x=>c.saves&&c.saves[x]);
  const savesOk=mySaves.length===classSaves.length
    &&classSaves.every(x=>mySaves.includes(x));
  if(!savesOk)warnings.push('resistências '+ (mySaves.join('/')||'nenhuma')
    +' fora do padrão da classe ('+classSaves.join('/')+')');
  return{clsKey,raceKey,rules,profs,expertise,expertiseAllowance:allow,
    classPicks:a.classPicks,racePicks:a.racePicks,
    background:backgroundPicks,backgroundPicks,
    fixed:profs.filter(k=>rules.raceFixed.includes(k)),
    other:a.invalid.map(x=>x.key),invalid:a.invalid,missing:a.missing,
    expertiseExcess:expertise.slice(allow),savesOk,warnings}}
// Arma conhecida -> categoria; null = não sei (não avisa).
const WEAPON_CATEGORIES={'adaga':'simples','azagaia':'simples',
 'bordao':'simples','cajado':'simples','besta leve':'simples',
 'clava':'simples','dardo':'simples','foice':'simples','funda':'simples',
 'lanca':'simples','maca':'simples','machadinha':'simples',
 'arco curto':'simples','arco longo':'marcial','besta de mao':'marcial',
 'besta pesada':'marcial','cimitarra':'marcial','espada curta':'marcial',
 'espada longa':'marcial','machado grande':'marcial','rapieira':'marcial',
 'machado de batalha':'marcial','martelo de guerra':'marcial'};
function weaponProficient(clsKey,weaponName){
  const prof=CLASS_PROFICIENCIES[clsKey];if(!prof)return null;
  const name=String(weaponName||'').trim();if(!name)return null;
  const specific=(prof.weapons.specific||[])
    .some(x=>normProfName(x)===normProfName(name));
  if(specific)return true;
  const cat=WEAPON_CATEGORIES[normProfName(name)];
  if(!cat)return null;
  return cat==='simples'?!!prof.weapons.simple:!!prof.weapons.martial}
const ARMOR_CATEGORIES={'couro':'light','couro batido':'light',
 'camisao de malha':'medium','brunea':'medium','peitoral':'medium',
 'meia-armadura':'medium','cota de malha':'heavy',
 'armadura completa':'heavy','cota de talas':'heavy'};
const METAL_ARMORS=['camisao de malha','brunea','peitoral','meia-armadura',
 'cota de malha','armadura completa','cota de talas'];
function armorProficient(clsKey,armorName){
  const prof=CLASS_PROFICIENCIES[clsKey];if(!prof)return null;
  const key=normProfName(armorName);
  if(key==='escudo')return !!prof.armor.shield;
  const cat=ARMOR_CATEGORIES[key];if(!cat)return null;
  if(prof.armor.nonMetal&&METAL_ARMORS.includes(key))return false;
  return !!prof.armor[cat]}
// Ajusta proficiências vindas de jogador (criação/patch): mantém o que cabe
// na regra, devolve lista de ajustes p/ avisar no chat. Não inventa escolha.
// bgSkills (opcional): perícias fixas do antecedente já validadas pelo
// mestre — entram sem consumir vaga da classe/raça, mesmo se não
// vierem marcadas, e ★ nelas conta na especialização permitida.
function sanitizeSkillProficiencies(clsKey,raceKey,skillsObj,level,bgSkills){
  const profs=SKILLS.map(s=>s[0])
    .filter(k=>skillsObj&&+skillsObj[k]>=1);
  const expertise=SKILLS.map(s=>s[0])
    .filter(k=>skillsObj&&+skillsObj[k]>=2);
  const bgFixed=[...new Set((Array.isArray(bgSkills)?bgSkills:[])
    .filter(k=>skillByKey(k)))].slice(0,2);
  const notes=[],out={};SKILLS.forEach(s=>out[s[0]]=0);
  const rules=skillRulesFor(clsKey,raceKey);
  if(!rules){ // sem classe conhecida: mantém proficiências, tira especialização
    profs.forEach(k=>out[k]=1);
    bgFixed.forEach(k=>{if(!out[k])out[k]=1});
    if(expertise.length)notes.push('especialização (★) removida de '
      +expertise.map(skillNameOf).join(', ')
      +' — só Ladino/Bardo têm especialização');
    return{skills:out,classPicks:[],racePicks:[],fixed:[],
      background:bgFixed,backgroundPicks:bgFixed,notes}}
  const a=assignSkillPicks(clsKey,raceKey,
    profs.filter(k=>!bgFixed.includes(k)),{});
  const keep=[...a.classPicks,...a.racePicks,
    ...rules.raceFixed.filter(k=>profs.includes(k)),...bgFixed];
  keep.forEach(k=>out[k]=1);
  a.invalid.forEach(x=>notes.push(skillNameOf(x.key)+' removida ('+x.reason
    +' — '+clsKey+' escolhe '+rules.classCount+' da lista'
    +(rules.raceExtra?' + '+rules.raceExtra+' quaisquer da raça':'')+')'));
  // Perícia fixa da raça entra mesmo se não veio marcada.
  rules.raceFixed.forEach(k=>{if(!out[k]){out[k]=1;
    notes.push(skillNameOf(k)+' marcada (proficiência da raça)')}});
  const allow=expertiseAllowance(clsKey,level);
  const expKeep=expertise.filter(k=>out[k]===1).slice(0,allow);
  expKeep.forEach(k=>out[k]=2);
  const expDrop=expertise.filter(k=>!expKeep.includes(k));
  if(expDrop.length)notes.push('especialização (★) removida de '
    +expDrop.map(skillNameOf).join(', ')+' (máx. '+allow
    +' p/ esta classe/nível)');
  if(a.missing>0)notes.push('faltam '+a.missing
    +' perícia(s) p/ completar as escolhas da classe/raça — dá p/ marcar na ficha');
  return{skills:out,classPicks:a.classPicks,racePicks:a.racePicks,
    fixed:rules.raceFixed,background:bgFixed,backgroundPicks:bgFixed,
    notes}}
// ---------- Condições D&D 5e completas + exaustão (lógica pura) ----------
// [chave, ícone, nome, efeito resumido (texto próprio)]
const CONDITION_DEFS=[
 ['agarrado','✊','Agarrado','Deslocamento 0. Termina se quem agarra ficar incapacitado ou o alvo sair do alcance.'],
 ['amedrontado','😱','Amedrontado','Desvantagem em testes e ataques enquanto a fonte do medo estiver visível; não se aproxima dela de propósito.'],
 ['atordoado','💫','Atordoado','Incapacitado, não se move, fala falhando; falha automática em resistência de FOR/DES; ataques contra ele têm vantagem.'],
 ['caido','⬇️','Caído','Desvantagem nos próprios ataques; ataques corpo a corpo contra ele têm vantagem, à distância têm desvantagem. Levantar custa metade do deslocamento.'],
 ['cego','🙈','Cego','Não vê: falha em testes que exigem visão; desvantagem nos próprios ataques; ataques contra ele têm vantagem.'],
 ['concentrando','🧠','Concentrando','Mantendo magia de concentração; dano pede teste de CON para não perder.'],
 ['contido','🕸️','Contido','Deslocamento 0; desvantagem nos próprios ataques e na resistência de DES; ataques contra ele têm vantagem.'],
 ['enfeiticado','💗','Enfeitiçado','Não pode atacar quem o enfeitiçou nem mirar nele com efeitos nocivos; quem enfeitiçou tem vantagem em testes sociais contra ele.'],
 ['envenenado','☠️','Envenenado','Desvantagem em jogadas de ataque e testes de atributo.'],
 ['esquivando','🛡️','Esquivando','Até o próximo turno: ataques contra ele têm desvantagem e ele tem vantagem em resistência de DES.'],
 ['incapacitado','⛔','Incapacitado','Não pode realizar ações nem reações.'],
 ['inconsciente','😴','Inconsciente','Incapacitado, não se move nem fala, cai e solta o que segura; falha automática em FOR/DES; ataques contra ele têm vantagem e acerto corpo a corpo é crítico.'],
 ['invisivel','👻','Invisível','Não pode ser visto sem magia/sentido especial; vantagem nos próprios ataques; ataques contra ele têm desvantagem.'],
 ['morto','💀','Morto','Morto. Só magia de ressurreição traz de volta.'],
 ['paralisado','🧊','Paralisado','Incapacitado, não se move nem fala; falha automática em resistência de FOR/DES; ataques contra ele têm vantagem e acerto corpo a corpo é crítico.'],
 ['petrificado','🗿','Petrificado','Transformado em pedra: incapacitado, não se move nem fala, sem consciência; resistência a todo dano; imune a veneno e doença; falha automática em FOR/DES; ataques contra ele têm vantagem.'],
 ['surdo','🔇','Surdo','Não ouve: falha em testes que exigem audição.'],
 ['surpreso','😲','Surpreso','Marcador de surpresa (mestre aplica no início do combate): não pode se mover, agir ou reagir no 1º turno; acerto de Assassino contra ele é crítico automático. Some no fim do 1º turno dele.'],
 ['bencao','🙏','Abençoado','Bênção: soma 1d4 em jogadas de ataque e testes de resistência enquanto durar (concentração do conjurador).'],
 ['perdicao','🕸️','Amaldiçoado','Perdição: subtrai 1d4 de jogadas de ataque e testes de resistência enquanto durar (concentração do conjurador).']];
const CONDITION_KEYS=CONDITION_DEFS.map(c=>c[0]);
const conditionDef=k=>CONDITION_DEFS.find(c=>c[0]===k)||null;
const SPEED_ZERO_CONDS=['agarrado','contido','paralisado','atordoado','inconsciente','petrificado'];
const INCAPACITATED_CONDS=['incapacitado','atordoado','inconsciente','paralisado','petrificado','morto'];
const EXHAUSTION_EFFECTS=['Sem exaustão.',
 'Nível 1: desvantagem em testes de atributo.',
 'Nível 2: deslocamento reduzido à metade (e desvantagem em testes de atributo).',
 'Nível 3: desvantagem em jogadas de ataque e testes de resistência (além dos níveis 1–2).',
 'Nível 4: PV máximo reduzido à metade (além dos níveis 1–3).',
 'Nível 5: deslocamento 0 (além dos níveis 1–4).',
 'Nível 6: morte.'];
function clampExhaustion(v){return Math.max(0,Math.min(6,Math.round(+v||0)))}
// PV máximo efetivo: exaustão 4+ corta o máximo base pela metade (base intacto).
function effectiveHpMax(c){
  const base=Math.max(1,Math.round(+(c&&c.hpMax)||1));
  const aid=(c&&Array.isArray(c.activeEffects)?c.activeEffects:[])
    .reduce((n,e)=>n+Math.max(0,+e.aidHp||0),0);
  const withAid=base+aid;
  return clampExhaustion(c&&c.exhaustion)>=4
    ?Math.max(1,Math.floor(withAid/2)):withAid}
// PV nunca abaixo de 0 nem acima do máximo efetivo.
function clampHpValue(c,v){
  return Math.max(0,Math.min(effectiveHpMax(c),Math.round(+v||0)))}
// Deslocamento efetivo (m): condição que zera, exaustão 5 zera, exaustão 2 metade.
function effectiveSpeedM(baseSpeedM,conds,exhaustion){
  const ex=clampExhaustion(exhaustion),list=conds||[];
  if(ex>=5||list.some(k=>SPEED_ZERO_CONDS.includes(k)))return 0;
  const base=Math.max(0,+baseSpeedM||0);
  return ex>=2?base/2:base}
function isIncapacitated(conds){
  return (conds||[]).some(k=>INCAPACITATED_CONDS.includes(k))}
// Vantagem/desvantagem automática de ataque pelas condições/exaustão.
// manual: 'adv'|'dis'|'normal' (Shift/Alt ou botão da ficha). Retorna modo
// final + notas para o chat. Vantagem e desvantagem se anulam (regra 5e).
function attackModeFromConditions(atkConds,tgtConds,distM,manual,atkExhaustion,extra){
  const a=atkConds||[],t=tgtConds||[],adv=[],dis=[];
  if(a.includes('cego'))dis.push('atacante cego');
  if(a.includes('envenenado'))dis.push('atacante envenenado');
  if(a.includes('contido'))dis.push('atacante contido');
  if(a.includes('amedrontado'))dis.push('atacante amedrontado');
  if(a.includes('caido'))dis.push('atacante caído');
  if(clampExhaustion(atkExhaustion)>=3)dis.push('exaustão 3+ do atacante');
  if(a.includes('invisivel'))adv.push('atacante invisível');
  if(t.includes('cego'))adv.push('alvo cego');
  if(t.includes('contido'))adv.push('alvo contido');
  if(t.includes('paralisado')||t.includes('atordoado')
     ||t.includes('inconsciente')||t.includes('petrificado'))
    adv.push('alvo incapacitado');
  if(t.includes('invisivel'))dis.push('alvo invisível');
  if(t.includes('esquivando'))dis.push('alvo esquivando');
  if(t.includes('caido')){
    if(distM!==null&&distM!==undefined&&distM<=1.5+1e-9)
      adv.push('alvo caído (corpo a corpo)');
    else dis.push('alvo caído (à distância)')}
  if(manual==='adv')adv.push('vantagem manual');
  if(manual==='dis')dis.push('desvantagem manual');
  if(extra){(extra.adv||[]).forEach(x=>adv.push(x));
    (extra.dis||[]).forEach(x=>dis.push(x))}
  const mode=adv.length&&dis.length?'normal'
    :adv.length?'adv':dis.length?'dis':'normal';
  return{mode,adv,dis,
    note:(adv.length||dis.length)
      ?'vantagem: '+(adv.join(', ')||'—')+' · desvantagem: '
        +(dis.join(', ')||'—')
        +(adv.length&&dis.length?' → se anulam':''):''}}
// Desvantagem em rolagem de ficha: teste de atributo/perícia (exaustão 1+,
// envenenado, amedrontado) e resistência (exaustão 3+; contido em DES).
function sheetRollDisadvantage(c,kind,key,conds){
  const list=conds||(c&&c.conditions)||[],ex=clampExhaustion(c&&c.exhaustion);
  const reasons=[];
  if(kind==='attr'||kind==='skill'){
    if(ex>=1)reasons.push('exaustão '+ex);
    if(list.includes('envenenado'))reasons.push('envenenado');
    if(list.includes('amedrontado'))reasons.push('amedrontado')}
  if(kind==='save'){
    if(ex>=3)reasons.push('exaustão '+ex);
    if(key==='DES'&&list.includes('contido'))reasons.push('contido')}
  return reasons}
// Falha automática em resistência de FOR/DES (paralisado/atordoado/
// inconsciente/petrificado).
function saveAutoFail(conds,attr){
  return (attr==='FOR'||attr==='DES')
    &&(conds||[]).some(k=>['paralisado','atordoado','inconsciente','petrificado'].includes(k))}
// Bênção/Perdição: +/-1d4 em ataques e resistências (dado via dieFn).
function blessRollBonus(conds,dieFn){
  const list=conds||[];let v=0;const notes=[];
  if(list.includes('bencao')){const d=dieFn(4);v+=d;notes.push('🙏 Bênção +'+d)}
  if(list.includes('perdicao')){const d=dieFn(4);v-=d;notes.push('🕸️ Perdição −'+d)}
  return{value:v,note:notes.join(' · ')}}
// ---------- Luz dinâmica: fontes e área iluminada (lógica pura) ----------
// Raios da regra: [luz plena m, penumbra extra m].
const LIGHT_PRESETS={
  '':{label:'Sem luz',bright:0,dim:0},
  tocha:{label:'🔥 Tocha (6 m + 6 m)',bright:6,dim:6},
  lamparina:{label:'🏮 Lamparina (4,5 m + 4,5 m)',bright:4.5,dim:4.5},
  vela:{label:'🕯️ Vela (1,5 m + 1,5 m)',bright:1.5,dim:1.5},
  luz:{label:'✨ Magia Luz (6 m + 6 m)',bright:6,dim:6},
  custom:{label:'💡 Personalizada (raios editáveis)',bright:6,dim:6}};
function tokenLightRadii(t){
  if(!t||t.lightOn===false)return{bright:0,dim:0};
  return{bright:Math.max(0,+t.lightBrightM||0),
         dim:Math.max(0,+t.lightDimM||0)}}
// Um ponto (em quadrados) está iluminado por alguma fonte? Luz é bloqueada
// por paredes/portas fechadas (linha de visão centro→ponto).
function illuminationAt(px,py,sources,walls,metersPer){
  const mp=metersPer||1.5;let result=null;
  for(const src of sources||[]){
    const r=tokenLightRadii(src);if(r.bright+r.dim<=0)continue;
    const c={x:src.x+(src.size||1)/2,y:src.y+(src.size||1)/2};
    const distM=Math.hypot(px-c.x,py-c.y)*mp;
    if(distM>r.bright+r.dim+1e-9)continue;
    if(!hasLineOfSight(c.x,c.y,px,py,walls||[]))continue;
    if(distM<=r.bright+1e-9)return'bright';
    result='dim'}
  return result}


// ---------- Efeitos persistentes de magia (motor) ----------
// Um efeito ativo mora na ficha (c.activeEffects) ou, p/ token sem ficha,
// no token (t.activeEffects). Áreas persistentes moram na cena
// (sc.spellAreas). Tudo entra no estado S: sincroniza no multiplayer e o
// mestre recalcula a conjuração do jogador (efeito nasce de novo lá).
function normFxName(x){return String(x||'').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()}
// Duração textual -> rodadas (1 rodada = 6 s; 1 minuto = 10 rodadas).
// Acima de 10 minutos vira controle manual (aviso na ficha), sem expirar
// sozinho no meio da sessão.
function parseSpellDuration(spell){
  const label=String((spell&&spell.duration)||'Instantânea');
  const d=normFxName(label);
  if(!d||d.startsWith('instant'))return{label,rounds:0,instant:true,manual:false};
  let m=d.match(/(\d+)\s*rodada/);
  if(m)return{label,rounds:+m[1],instant:false,manual:false};
  m=d.match(/(\d+)\s*minuto/);
  if(m){const r=+m[1]*10;
    return{label,rounds:r<=100?r:null,instant:false,manual:r>100}}
  return{label,rounds:null,instant:false,manual:true}}
function sanitizeActiveEffect(e){if(!e||typeof e!=='object')e={};
  const str=(v,max)=>typeof v==='string'?v.slice(0,max||80):'';
  const num=(v,min,max)=>isFinite(+v)?Math.max(min,Math.min(max,+v)):0;
  const strList=v=>Array.isArray(v)?v.filter(x=>typeof x==='string')
    .map(x=>x.slice(0,40)).slice(0,8):[];
  return{id:str(e.id,60)||uid(),key:str(e.key,60),name:str(e.name,60)||'Efeito',
    icon:str(e.icon,8)||'✨',sourceSpell:str(e.sourceSpell,60),
    casterCharId:str(e.casterCharId,60)||null,casterName:str(e.casterName,60),
    targetCharId:str(e.targetCharId,60)||null,
    targetTokenId:str(e.targetTokenId,60)||null,
    grapplerTokenId:str(e.grapplerTokenId,60)||null,
    sceneId:str(e.sceneId,60)||null,areaId:str(e.areaId,60)||null,
    concentration:!!e.concentration,slotLevel:Math.round(num(e.slotLevel,0,9)),
    durationLabel:str(e.durationLabel,40),
    durationRounds:(e.durationRounds===null||e.durationRounds===undefined)
      ?null:Math.round(num(e.durationRounds,0,100000)),
    manualDuration:!!e.manualDuration,
    expiresAtTurnCount:(e.expiresAtTurnCount===null
      ||e.expiresAtTurnCount===undefined)?null:Math.round(+e.expiresAtTurnCount),
    expiresPhase:['start','end'].includes(e.expiresPhase)?e.expiresPhase:null,
    expiryLabel:str(e.expiryLabel,80),
    condition:CONDITION_KEYS.includes(e.condition)?e.condition:'',
    conditions:strList(e.conditions).filter(k=>CONDITION_KEYS.includes(k)),
    conditionWasPresent:!!e.conditionWasPresent,
    repeatSaveAttr:ATTRS.includes(e.repeatSaveAttr)?e.repeatSaveAttr:'',
    repeatSaveDc:Math.round(num(e.repeatSaveDc,0,40)),
    repeatWhen:['endTurn','endTurnNoLos','damage'].includes(e.repeatWhen)
      ?e.repeatWhen:'',
    escapeAttr:ATTRS.includes(e.escapeAttr)?e.escapeAttr:'',
    escapeDc:Math.round(num(e.escapeDc,0,40)),
    acBonus:Math.round(num(e.acBonus,-10,10)),
    acBaseDex:Math.round(num(e.acBaseDex,0,20)),
    acMin:Math.round(num(e.acMin,0,30)),
    resistWeapon:!!e.resistWeapon,resistAll:!!e.resistAll,
    resistTypes:strList(e.resistTypes),
    immuneTypes:strList(e.immuneTypes),
    immuneConds:strList(e.immuneConds).filter(k=>CONDITION_KEYS.includes(k)),
    aidHp:Math.round(num(e.aidHp,0,100)),
    tempHpAmount:Math.round(num(e.tempHpAmount,0,200)),
    agathysAmount:Math.round(num(e.agathysAmount,0,200)),
    retaliationFormula:str(e.retaliationFormula,20),
    retaliationType:str(e.retaliationType,30),
    guidance:!!e.guidance,saveDie:!!e.saveDie,
    invisible:!!e.invisible,greaterInvisible:!!e.greaterInvisible,
    heroismMod:Math.round(num(e.heroismMod,-5,10)),
    speedBonusM:num(e.speedBonusM,-30,30),
    speedMult:(e.speedMult===null||e.speedMult===undefined)
      ?null:num(e.speedMult,0,4),
    speedZero:!!e.speedZero,darkvisionM:num(e.darkvisionM,0,60),
    flySpeedM:num(e.flySpeedM,0,60),
    attackersDisadvantage:!!e.attackersDisadvantage,
    attackAdvantage:!!e.attackAdvantage,
    saveAdvantageAttr:ATTRS.includes(e.saveAdvantageAttr)
      ?e.saveAdvantageAttr:'',
    endsOnDamage:!!e.endsOnDamage,endsOnAttackOrCast:!!e.endsOnAttackOrCast,
    atkDisadvantageNext:!!e.atkDisadvantageNext,noReaction:!!e.noReaction,
    noHeal:!!e.noHeal,halfWeaponDamage:!!e.halfWeaponDamage,
    resistAllButForce:!!e.resistAllButForce,
    extraDmgFormula:str(e.extraDmgFormula,20),
    extraDmgType:str(e.extraDmgType,30),extraDmgOnce:!!e.extraDmgOnce,
    formHp:Math.round(num(e.formHp,0,1000)),formName:str(e.formName,60),
    regenPerTurn:Math.round(num(e.regenPerTurn,0,100)),
    deathWard:!!e.deathWard,sanctuaryDc:Math.round(num(e.sanctuaryDc,0,40)),
    saveBonusAll:Math.round(num(e.saveBonusAll,-5,10)),
    atkBonusAll:Math.round(num(e.atkBonusAll,-5,10)),
    checkAdvAttr:ATTRS.includes(e.checkAdvAttr)?e.checkAdvAttr:'',
    checkDisAttr:ATTRS.includes(e.checkDisAttr)?e.checkDisAttr:'',
    chaFloor:Math.round(num(e.chaFloor,0,30)),
    // ETAPA 4 (subclasses): marca de alvo de característica
    // (Maldição da Lâmina, Finta, Provocado), Fúria Frenética do
    // Berserker e bônus guardados de manobra (Precisão do Líder).
    markCharId:str(e.markCharId,60),markTokenId:str(e.markTokenId,60),
    frenzy:!!e.frenzy,
    atkBonusNext:Math.round(num(e.atkBonusNext,-99,99)),
    markDie:Math.round(num(e.markDie,0,20)),
    ignoreDifficult:!!e.ignoreDifficult,
    vulnerableTypes:strList(e.vulnerableTypes),
    dotFormula:str(e.dotFormula,20),dotType:str(e.dotType,30),
    dotWhen:['start','end'].includes(e.dotWhen)?e.dotWhen:'',
    dotSaveAttr:ATTRS.includes(e.dotSaveAttr)?e.dotSaveAttr:'',
    dotDc:Math.round(num(e.dotDc,0,40)),dotHalf:!!e.dotHalf,
    // ETAPA 5 (Venenoso): veneno aplicado na arma — no próximo
    // acerto, o alvo resiste CON contra poisonDc ou sofre
    // poisonFormula de dano de veneno; o efeito se consome.
    poisonFormula:str(e.poisonFormula,20),
    poisonDc:Math.round(num(e.poisonDc,0,40)),
    note:str(e.note,220)}}
function sanitizeSpellArea(a){if(!a||typeof a!=='object')a={};
  const str=(v,max)=>typeof v==='string'?v.slice(0,max||80):'';
  const num=(v,min,max)=>isFinite(+v)?Math.max(min,Math.min(max,+v)):0;
  return{id:str(a.id,60)||uid(),
    kind:['darkness','fog','web','silence','spikes','grease','generic',
      'fire','blades','cloud','wall','aura','hazard','insects','storm']
      .includes(a.kind)?a.kind:'generic',
    name:str(a.name,60)||'Área de magia',icon:str(a.icon,8)||'✨',
    shape:['circulo','cubo'].includes(a.shape)?a.shape:'circulo',
    x:num(a.x,-100,500),y:num(a.y,-100,500),
    radiusM:num(a.radiusM,0,100),sizeM:num(a.sizeM,0,100),
    casterCharId:str(a.casterCharId,60)||null,casterName:str(a.casterName,60),
    sourceSpell:str(a.sourceSpell,60),concentration:!!a.concentration,
    durationLabel:str(a.durationLabel,40),
    expiresAtTurnCount:(a.expiresAtTurnCount===null
      ||a.expiresAtTurnCount===undefined)?null:Math.round(+a.expiresAtTurnCount),
    expiresPhase:['start','end'].includes(a.expiresPhase)?a.expiresPhase:null,
    difficult:!!a.difficult,
    obscure:['darkness','fog'].includes(a.obscure)?a.obscure:'',
    dc:Math.round(num(a.dc,0,40)),
    slotLevel:Math.round(num(a.slotLevel,0,9)),
    followTokenId:str(a.followTokenId,60)||null,
    excludeCaster:!!a.excludeCaster,
    startFormula:str(a.startFormula,20),startType:str(a.startType,30),
    startSaveAttr:ATTRS.includes(a.startSaveAttr)?a.startSaveAttr:'',
    startHalf:!!a.startHalf,
    endFormula:str(a.endFormula,20),endType:str(a.endType,30),
    endSaveAttr:ATTRS.includes(a.endSaveAttr)?a.endSaveAttr:'',
    endHalf:!!a.endHalf,
    enterFormula:str(a.enterFormula,20),enterType:str(a.enterType,30),
    enterSaveAttr:ATTRS.includes(a.enterSaveAttr)?a.enterSaveAttr:'',
    enterHalf:!!a.enterHalf,
    moveFormula:str(a.moveFormula,20),moveType:str(a.moveType,30),
    conditionOnFail:CONDITION_KEYS.includes(a.conditionOnFail)
      ?a.conditionOnFail:'',
    conditionWhen:['cast','start','enter'].includes(a.conditionWhen)
      ?a.conditionWhen:'',
    conditionSaveAttr:ATTRS.includes(a.conditionSaveAttr)
      ?a.conditionSaveAttr:'',
    entered:(a.entered&&typeof a.entered==='object'
      &&!Array.isArray(a.entered))?Object.fromEntries(
        Object.entries(a.entered).slice(0,60)
          .map(([k,v])=>[String(k).slice(0,60),Math.round(+v||0)])):{},
    note:str(a.note,220)}}
function effectsOfChar(c){return c&&Array.isArray(c.activeEffects)
  ?c.activeEffects:[]}
function effectsOfToken(t){
  if(!t)return[];
  const c=(typeof S!=='undefined'&&t.charId)
    ?S.chars.find(x=>x.id===t.charId):null;
  const list=[...(c?effectsOfChar(c):[]),
    ...(Array.isArray(t.activeEffects)?t.activeEffects:[])];
  const seen=new Set();
  return list.filter(e=>e&&!seen.has(e.id)&&seen.add(e.id))}
function wearingArmor(c){
  const inv=normFxName(c&&c.inventory);
  if(!inv)return false;
  return ['couro batido','camisao de malha','brunea','peitoral',
    'meia-armadura','meia armadura','cota de malha','cota de talas',
    'armadura completa','armadura de placas','couro'].some(a=>inv.includes(a))}
// CA efetiva: base da ficha, Armadura de Mago (13+DES, só sem armadura),
// Pele de Árvore (mín. 16), bônus (Escudo +5, Escudo da Fé +2, Aceleração
// +2, Lentidão −2...). c.ac continua sendo a base editável.
function effectiveAcForChar(c){
  if(!c)return 10;
  let ac=Math.round(+c.ac||10);
  const fx=effectsOfChar(c);
  fx.forEach(e=>{if(e.acBaseDex>0&&!wearingArmor(c))
    ac=Math.max(ac,e.acBaseDex+modOf(c.attrs.DES))});
  fx.forEach(e=>{if(e.acMin>0)ac=Math.max(ac,e.acMin)});
  fx.forEach(e=>{ac+=Math.round(+e.acBonus||0)});
  return ac}
function effectiveAcForToken(t){
  if(!t)return 10;
  const c=(typeof S!=='undefined'&&t.charId)
    ?S.chars.find(x=>x.id===t.charId):null;
  if(c)return effectiveAcForChar(c);
  let ac=Math.round(+t.ac||10);
  effectsOfToken(t).forEach(e=>{if(e.acMin>0)ac=Math.max(ac,e.acMin)});
  effectsOfToken(t).forEach(e=>{ac+=Math.round(+e.acBonus||0)});
  return ac}
function acEffectNotes(c){
  return effectsOfChar(c).filter(e=>e.acBonus||e.acBaseDex||e.acMin)
    .map(e=>e.name+(e.acBonus?' '+(e.acBonus>0?'+':'')+e.acBonus
      :e.acBaseDex?' CA base '+e.acBaseDex+'+DES'
      :' CA mín. '+e.acMin)).join(' · ')}
// Regras mecânicas por magia (resumos próprios). O que não está aqui cai
// no genérico: dano/resistência/cura já rolam; duração vira efeito ativo
// registrado (mestre conduz a parte complexa).
const SPELL_EFFECT_RULES={
 'protecao contra laminas':{icon:'🛡️',resistWeapon:true,
   expiry:'endNextTurnCaster',note:'Resistência a contundente, cortante e perfurante de armas (metade automática).'},
 'escudo arcano':{icon:'🛡️',acBonus:5,expiry:'startNextTurnCaster',
   note:'+5 na CA (inclusive contra o ataque que provocou) e bloqueia Míssil Mágico.'},
 'armadura de mago':{icon:'🧙',acBaseDex:13,
   note:'CA base 13 + DES enquanto não usar armadura (escudo pode).'},
 'armadura de agathys':{icon:'❄️',tempHp:'agathys',
   note:'PV temporário; quem acerta corpo a corpo sofre o mesmo valor em dano gélido enquanto o PV temporário durar.'},
 'bencao':{icon:'🙏',condition:'bencao',note:'+1d4 em ataques e resistências.'},
 'perdicao':{icon:'🕸️',condition:'perdicao',saveFirst:true,
   note:'−1d4 em ataques e resistências.'},
 'orientacao':{icon:'🧭',guidance:true,note:'+1d4 num teste de atributo (consome ao usar).'},
 'resistencia':{icon:'🛡️',saveDie:true,note:'+1d4 numa resistência (consome ao usar).'},
 'heroismo':{icon:'🦸',heroism:true,immuneConds:['amedrontado'],
   note:'Imune a amedrontado; PV temporário = mod. de conjuração no início de cada turno.'},
 'ajuda':{icon:'❤️',aid:true,note:'PV máximo e atual aumentam (5 por nível do espaço).'},
 'invisibilidade':{icon:'👻',condition:'invisivel',invisible:true,
   endsOnAttackOrCast:true,note:'Invisível até atacar ou conjurar uma magia.'},
 'invisibilidade maior':{icon:'👻',condition:'invisivel',invisible:true,
   greaterInvisible:true,note:'Invisível mesmo atacando e conjurando.'},
 'escuridao':{icon:'🌑',areaKind:'darkness',
   note:'Escuridão mágica: luz comum não ilumina e visão no escuro comum não atravessa.'},
 'nevoa obscurecente':{icon:'🌫️',areaKind:'fog',
   note:'Névoa densa: área fortemente obscurecida (ninguém enxerga através).'},
 'teia':{icon:'🕸️',areaKind:'web',condition:'contido',saveFirst:true,
   escapeAttr:'FOR',note:'Quem falhar fica contido; escapa com teste de FOR (ação) contra a CD.'},
 'sono':{icon:'😴',sleep:true,condition:'inconsciente',endsOnDamage:true,
   note:'Dorme até somar o total de PV rolado (menor PV primeiro); acorda ao sofrer dano ou alguém gastar a ação para acordar.'},
 'paralisar pessoa':{icon:'🧊',condition:'paralisado',saveFirst:true,
   repeatSave:'endTurn',note:'Paralisado; repete a resistência no fim de cada turno.'},
 'imobilizar monstro':{icon:'🧊',condition:'paralisado',saveFirst:true,
   repeatSave:'endTurn',note:'Paralisado; repete a resistência no fim de cada turno.'},
 'cegueira/surdez':{icon:'🙈',condition:'cego',saveFirst:true,
   repeatSave:'endTurn',blindDeaf:true,
   note:'Cego (ou surdo — troque no efeito da ficha); repete a resistência no fim de cada turno.'},
 'enfeiticar pessoa':{icon:'💗',condition:'enfeiticado',saveFirst:true,
   note:'Enfeitiçado pelo conjurador; termina se ele ou os aliados o ferirem.'},
 'medo':{icon:'😱',condition:'amedrontado',saveFirst:true,
   repeatSave:'endTurnNoLos',
   note:'Amedrontado, larga o que segura e foge; repete a resistência ao terminar o turno sem ver o conjurador.'},
 'enredar':{icon:'🌿',condition:'contido',saveFirst:true,escapeAttr:'FOR',
   areaKind:'generic',note:'Contido pelas plantas; escapa com teste de FOR (ação) contra a CD.'},
 'padrao hipnotico':{icon:'🌀',conditions:['enfeiticado','incapacitado'],
   speedZero:true,saveFirst:true,endsOnDamage:true,
   note:'Enfeitiçado e incapacitado, deslocamento 0; acorda ao sofrer dano ou ser sacudido (ação).'},
 'passo nebuloso':{icon:'🌫️',teleportRangeM:9,
   note:'Teleporta até 9 m para espaço visível desocupado.'},
 'porta dimensional':{icon:'🚪',teleportRangeM:150,
   note:'Teleporta até 150 m (pode levar um aliado voluntário adjacente).'},
 'passo de arvore':{icon:'🌳',teleportRangeM:150,
   note:'Entra numa árvore e sai de outra a até 150 m (mestre confirma as árvores).'},
 'escudo da fe':{icon:'🛡️',acBonus:2,note:'+2 na CA.'},
 'pele de arvore':{icon:'🌳',acMin:16,note:'A CA não fica abaixo de 16.'},
 'pele de pedra':{icon:'🪨',resistWeapon:true,
   note:'Resistência a dano não mágico de armas (metade automática).'},
 'protecao contra energia':{icon:'🔥',resistChoice:true,
   note:'Resistência a um tipo de dano elemental (padrão fogo; o mestre pode trocar encerrando e reconjurando com o tipo combinado).'},
 'absorver elementos':{icon:'🌀',resistChoice:true,
   expiry:'startNextTurnCaster',
   note:'Reação: resistência ao tipo que disparou (vale naquele dano) até o início do próximo turno; próximo ataque corpo a corpo causa 1d6 desse tipo por nível do espaço (consome o extra).'},
 'protecao contra veneno':{icon:'☠️',resistTypes:['veneno'],
   immuneConds:['envenenado'],note:'Vantagem e resistência a veneno; neutraliza um veneno.'},
 'vida falsa':{icon:'💜',tempHp:'falseLife',note:'PV temporário rolado (1d4+4).'},
 'santuario':{icon:'🕊️',note:'Quem quiser atacar o alvo testa SAB ou escolhe outro; termina se o alvo atacar/conjurar algo nocivo (mestre conduz).'},
 'borrar':{icon:'💨',attackersDisadvantage:true,
   note:'Ataques contra o alvo têm desvantagem (não vale contra quem não depende de visão).'},
 'imagem espelhada':{icon:'🪞',note:'Três duplicatas podem receber os ataques (mestre rola 6+/8+/11+ conforme restam).'},
 'aceleracao':{icon:'⚡',acBonus:2,speedMult:2,saveAdvantageAttr:'DES',
   note:'Deslocamento dobrado, +2 CA, vantagem em DES e uma ação extra limitada; ao acabar, fica letárgico 1 turno (mestre aplica).'},
 'lentidao':{icon:'🐌',acBonus:-2,speedMult:0.5,saveFirst:true,
   repeatSave:'endTurn',
   note:'Deslocamento pela metade, −2 CA e em DES, sem reações, uma ação só; repete a resistência no fim do turno.'},
 'voo':{icon:'🪽',flySpeedM:18,note:'Deslocamento de voo de 18 m.'},
 'passos longos':{icon:'👣',speedBonusM:3,note:'Deslocamento +3 m.'},
 'salto':{icon:'🦘',note:'Distância de salto triplicada.'},
 'recuo acelerado':{icon:'💨',note:'Ação bônus para Disparada em cada turno.'},
 'visao no escuro':{icon:'👁️',darkvisionM:18,note:'Visão no escuro de 18 m.'},
 'ver invisibilidade':{icon:'👁️',note:'Enxerga criaturas/objetos invisíveis e o plano Etéreo.'},
 'liberdade de movimento':{icon:'🕊️',immuneConds:['paralisado','contido'],
   note:'Ignora terreno difícil e não é paralisado/contido por magia.'},
 'favor divino':{icon:'✨',note:'+1d4 radiante nos ataques com arma (some manualmente ao rolar o dano; registrado aqui).'},
 'marca do cacador':{icon:'🎯',note:'+1d6 nos ataques contra a presa (some manualmente ao rolar o dano).'},
 'bruxaria':{icon:'🕸️',note:'+1d6 necrótico nos ataques contra o alvo; desvantagem num teste dele.'},
 'arma magica':{icon:'⚔️',note:'Arma vira +1 em ataque e dano (ajuste o bônus do ataque na ficha).'},
 'bordao mistico':{icon:'🪵',note:'Bordão/clava vira arma mágica com SAB, dano 1d8 (ajuste o ataque na ficha).'},
 'aprimorar atributo':{icon:'💪',note:'Vantagem em testes de um atributo e benefício extra (mestre conduz a escolha).'},
 'passos sem pegadas':{icon:'👣',note:'+10 em Furtividade do grupo e sem rastros.'},
 'silencio':{icon:'🤫',areaKind:'silence',
   note:'Sem som na área: imune a dano trovejante e sem conjurar com componente verbal.'},
 'crescimento de espinhos':{icon:'🌵',areaKind:'spikes',
   note:'Terreno difícil; mover-se nele causa 1d4 perfurante a cada 1,5 m (mestre aplica).'},
 'graxa':{icon:'🛢️',areaKind:'grease',condition:'caido',saveFirst:true,
   note:'Chão escorregadio: quem falhar cai; terreno difícil.'},
 'fome de hadar':{icon:'🌑',areaKind:'darkness',
   note:'Esfera de escuridão e tentáculos: cega quem está dentro e fere (dano da magia).'},
 'fogo das fadas':{icon:'✨',saveFirst:true,attackAdvantage:true,
   note:'Brilha: ataques contra ele têm vantagem e não fica invisível.'},
 'risada histerica de tasha':{icon:'😂',conditions:['incapacitado','caido'],
   saveFirst:true,repeatSave:'damage',
   note:'Cai rindo, incapacitado; repete a resistência ao sofrer dano e no fim do turno.'},
 'comando':{icon:'🗣️',saveFirst:true,expiry:'endNextTurnTarget',
   note:'Obedece à ordem de uma palavra no próximo turno.'},
 'ataque certeiro':{icon:'🎯',attackAdvantage:true,
   expiry:'endNextTurnCaster',note:'Vantagem no próximo ataque contra o alvo.'},
 'zombaria viciosa':{icon:'😏',saveFirst:true,note:'Desvantagem no próximo ataque do alvo (mestre aplica).'},
 'toque gelido':{icon:'🧊',note:'Não recupera PV até o próximo turno do conjurador.'},
 'raio de gelo':{icon:'🧊',speedBonusM:-3,expiry:'startNextTurnCaster',
   note:'Deslocamento reduzido em 3 m até o início do próximo turno do conjurador.'},
 'chicote de espinhos':{icon:'🌿',note:'Puxa criatura Grande ou menor até 3 m para perto (mestre move o token).'},
 'raio do enfraquecimento':{icon:'💀',saveFirst:true,repeatSave:'damage',
   note:'Causa metade do dano com armas de Força; repete a resistência ao sofrer dano.'},
 'ampliar/reduzir':{icon:'🔎',saveFirst:true,
   note:'Tamanho dobrado/metade, com bônus/penalidade de dano (mestre conduz).'},
 'levitacao':{icon:'🎈',saveFirst:true,note:'Flutua até 6 m; sobe/desce 6 m por turno.'},
 'sugestao':{icon:'💬',saveFirst:true,note:'Persegue o curso de ação sugerido.'},
 'sugestao em massa':{icon:'💬',saveFirst:true,note:'Perseguem o curso de ação sugerido.'},
 'dominar pessoa':{icon:'🧠',condition:'enfeiticado',saveFirst:true,
   repeatSave:'damage',note:'Controlado telepaticamente; repete a resistência ao sofrer dano.'},
 'dominar monstro':{icon:'🧠',condition:'enfeiticado',saveFirst:true,
   repeatSave:'damage',note:'Controlado telepaticamente; repete a resistência ao sofrer dano.'},
 'dominar fera':{icon:'🧠',condition:'enfeiticado',saveFirst:true,
   repeatSave:'damage',note:'Fera controlada telepaticamente.'},
 'confusao':{icon:'🌀',saveFirst:true,repeatSave:'endTurn',
   note:'Age ao acaso, sem reações; repete a resistência no fim do turno.'},
 'banimento':{icon:'🌀',saveFirst:true,note:'Some para outro plano enquanto concentrar.'},
 'polimorfia':{icon:'🐸',saveFirst:true,note:'Vira uma fera com PV e estatísticas dela (mestre troca a ficha).'},
 'forma gasosa':{icon:'🌫️',note:'Vira névoa voadora que passa por frestas.'},
 'alterar-se':{icon:'🎭',note:'Adapta o corpo (respirar na água, armas naturais ou aparência).'},
 'piscar':{icon:'👻',note:'Some e reaparece no Etéreo ao fim dos turnos (mestre conduz).'},
 'maldicao':{icon:'🕸️',saveFirst:true,note:'Amaldiçoado conforme a escolha (mestre conduz).'},
 'farol da esperanca':{icon:'🕯️',note:'Vantagem em SAB/morte e cura máxima recebida.'},
 'protecao contra o bem e o mal':{icon:'🛡️',
   immuneConds:['enfeiticado','amedrontado'],
   note:'Contra celestiais/corruptores/elementais/fadas/mortos-vivos: desvantagem para acertar o alvo, sem enfeitiçar/amedrontar/possuir.'},
 'protecao contra a morte':{icon:'❤️',note:'Cai a 1 PV em vez de 0 uma vez; crítico não causa dano extra.'},
 'escudo de fogo':{icon:'🔥',resistTypes:['fogo'],
   retaliationFormula:'2d8',retaliationType:'fogo',
   note:'Resistência a fogo (ou gélido); quem acerta corpo a corpo sofre 2d8.'},
 'luz':{icon:'🔦',note:'Objeto/token brilha: luz clara 6 m + penumbra 6 m.'},
 'chama continua':{icon:'🔥',note:'Chama eterna sem calor: luz 6 m + penumbra 6 m.'},
 'luz do dia':{icon:'☀️',note:'Luz do dia 18 m + penumbra 18 m; dissipa escuridão mágica menor.'},
 'queda suave':{icon:'🪂',featherFall:true,
   note:'Cai devagar e não sofre dano de queda enquanto durar.'},
 'amigo animal':{icon:'🐾',condition:'enfeiticado',saveFirst:true,
   note:'Animal enfeitiçado, não ataca o conjurador.'},
 'amizade animal':{icon:'🐾',condition:'enfeiticado',saveFirst:true,
   note:'Animal enfeitiçado, não ataca o conjurador.'},
 'leque cromatico':{icon:'🌈',sleep:true,condition:'cego',
   note:'Cega criaturas até somar 6d10 PV (menor PV primeiro).'},
 'escalar como aranha':{icon:'🕷️',note:'Escala paredes e tetos sem as mãos.'},
 'detectar magia':{icon:'🔮',narrative:true,note:'Percebe presença de magia a até 9 m e pode identificar a escola.'},
 'danca irresistivel de otto':{icon:'💃',conditions:['incapacitado'],
   speedZero:true,saveFirst:true,repeatSave:'endTurn',
   note:'Dançando sem parar: incapacitado, deslocamento 0, desvantagem em DES; repete a resistência no fim do turno (gasta a ação).'},
 'carne para pedra':{icon:'🗿',condition:'contido',saveFirst:true,
   repeatSave:'endTurn',
   note:'Contido e endurecendo: 3 falhas seguidas nas repetições viram petrificado (mestre acompanha a contagem); 3 sucessos encerram.'},
 'olho maligno':{icon:'👁️',condition:'amedrontado',saveFirst:true,
   repeatSave:'endTurn',
   note:'Efeito à escolha (sono/medo/doença — padrão amedrontado; troque a condição no efeito se escolher outro).'},
 'antipatia/simpatia':{icon:'🧲',condition:'amedrontado',saveFirst:true,
   repeatSave:'endTurn',
   note:'Antipatia: amedrontado e foge do alvo/objeto; simpatia: enfeitiçado (troque a condição).'},
 'aprisionamento':{icon:'⛓️',condition:'contido',saveFirst:true,
   note:'Preso (sono/jaula/correntes/esfera — mestre conduz o tipo); só sai com Dissipar Magia de nível 9 ou condição de libertação.'},
 'globo de invulnerabilidade':{icon:'🔮',
   note:'Magias de nível 5 ou menor não afetam quem está dentro (mestre barra a conjuração contra o alvo).'},
 'visao da verdade':{icon:'👁️',
   note:'Visão verdadeira 36 m: enxerga invisível, ilusões e o Etéreo (mestre revela).'},
 'mente em branco':{icon:'🧠',immuneTypes:['psíquico'],
   immuneConds:['enfeiticado'],
   note:'Imune a dano psíquico, leitura de mente, adivinhação e enfeitiçar.'},
 'labia':{icon:'🗣️',chaFloor:15,
   note:'Testes de Carisma: o d20 conta no mínimo 15.'},
 'aura sagrada':{icon:'😇',saveBonusAll:1,attackersDisadvantage:true,
   note:'Luz divina: vantagem em resistências (registrado como bônus; mestre rola vantagem) e inimigos que acertam corpo a corpo testam CON ou ficam cegos.'},
 'previsao':{icon:'🔮',atkBonusAll:1,saveBonusAll:1,
   attackersDisadvantage:true,
   note:'Vantagem em ataques, testes e resistências; ataques contra ele com desvantagem; não pode ser surpreendido.'},
 'forma eterea':{icon:'👻',invisible:true,flySpeedM:9,
   note:'No plano Etéreo: invisível, voa e atravessa objetos (mestre conduz).'},
 'andar no vento':{icon:'🌬️',flySpeedM:90,
   note:'Vira névoa voadora rápida (90 m); voltar à forma normal leva 1 minuto.'},
 'banquete dos herois':{icon:'🍖',immuneConds:['envenenado','amedrontado'],
   note:'Imune a veneno e amedrontado; PV máximo +2d10 (some no PV máximo da ficha) e vantagem em SAB.'},
 'regenerar':{icon:'💚',regenPerTurn:1,
   note:'Recupera 1 PV no início de cada turno; membros perdidos voltam em 2 minutos.'},
 'palavra de poder atordoar':{icon:'💫',condition:'atordoado',
   repeatSave:'endTurn',powerWord:'stun150',
   note:'Alvo com 150 PV ou menos fica atordoado; repete a resistência de CON no fim de cada turno.'},
 'palavra de poder matar':{icon:'💀',powerWord:'kill100',
   note:'Alvo com 100 PV ou menos morre na hora.'},
 'palavra de poder curar':{icon:'💚',powerWord:'healFull',
   note:'Recupera todos os PV e sai de enfeitiçado, amedrontado, paralisado e atordoado.'},
 'palavra divina':{icon:'📜',powerWord:'divineWord',
   note:'Por PV atual: 50 surdo, 40 cego+surdo, 30 cego+surdo+atordoado, 20 morre.'},
 'desintegrar':{icon:'☄️',powerWord:'disintegrate',
   note:'Se cair a 0 PV com este dano, vira pó (só Ressurreição Verdadeira/Desejo traz de volta).'},
 'dano':{icon:'💥',powerWord:'harm',
   note:'Não mata: deixa no mínimo 1 PV e reduz o PV máximo pelo dano (mestre ajusta o máximo).'},
 'curar':{icon:'💚',powerWord:'healCleanse',
   note:'Cura e encerra cego, surdo e doenças.'},
 'cura em massa':{icon:'💚',powerWord:'healCleanse',
   note:'700 PV divididos entre os alvos (ajuste a divisão no chat) e encerra cego, surdo e doenças.'},
 'mente fraca':{icon:'🧠',saveFirst:true,
   note:'INT e CAR caem para 1 (mestre ajusta os atributos); repete a resistência a cada 30 dias.'},
 'estranho':{icon:'👹',condition:'amedrontado',saveFirst:true,
   repeatSave:'endTurn',
   note:'Pesadelo: amedrontado e dano psíquico a cada turno na área.'},
 'explosao solar':{icon:'☀️',condition:'cego',saveFirst:true,
   note:'Quem falhar fica cego por 1 minuto; dissipa escuridão mágica na área.'},
 'raio solar':{icon:'☀️',condition:'cego',saveFirst:true,
   note:'Quem falhar fica cego até o próximo turno; ação para disparar de novo enquanto durar.'},
 'parar o tempo':{icon:'⏳',
   note:'Você ganha 1d4+1 turnos seguidos (mestre avança só o seu turno esse tanto).'},
 'labirinto':{icon:'🌀',condition:'contido',
   note:'Some num labirinto extradimensional; teste de INT CD 20 (ação) para escapar.'},
 'sequestrar':{icon:'🌀',condition:'inconsciente',
   note:'Invisível e suspenso no tempo até o gatilho de libertação.'},
 'prisao de forca':{icon:'🔲',condition:'contido',saveFirst:true,
   note:'Preso numa jaula/esfera de força; teleporte para fora pede resistência de CAR.'},
 'formas animais':{icon:'🐺',saveFirst:true,formHp:20,formName:'fera',
   note:'Vira uma fera (PV da forma registrados; mestre troca os ataques).'},
 'metamorfose':{icon:'🐉',formHp:100,formName:'criatura',
   note:'Vira outra criatura com as estatísticas dela (mestre troca a ficha).'},
 'polimorfia verdadeira':{icon:'🐉',saveFirst:true,formHp:100,
   formName:'criatura',
   note:'Transformação completa; 1 hora concentrando pode tornar permanente.'},
 'simulacro':{icon:'🪞',summon:{name:'Simulacro',hp:20,ac:12,
   desc:'Cópia do conjurador com metade dos PV (ajuste a ficha).'}},
 'convocar fada':{icon:'🧚',summon:{name:'Fada invocada',hp:30,ac:15,
   speedM:18,desc:'Espírito feérico que luta por você.',
   attacks:[{name:'Ataque feérico',bonus:6,dmgFormula:'2d6+3',
     dmgType:'psíquico',rangeM:18}]}},
 'convocar celestial':{icon:'😇',summon:{name:'Celestial invocado',
   hp:70,ac:16,speedM:18,desc:'Espírito celestial que luta por você.',
   attacks:[{name:'Arco radiante',bonus:8,dmgFormula:'2d8+4',
     dmgType:'radiante',rangeM:45}]}},
 'criar morto-vivo':{icon:'🧟',summon:{name:'Carniçal',hp:22,ac:12,
   speedM:9,desc:'Morto-vivo sob seu controle por 24 horas.',
   attacks:[{name:'Garras',bonus:4,dmgFormula:'2d4+2',
     dmgType:'cortante',rangeM:1.5}]}},
 'espada arcana de mordenkainen':{icon:'🗡️',
   summon:{name:'Espada Arcana',hp:1,ac:20,speedM:18,
   desc:'Espada de força flutuante; ação bônus para atacar de novo.',
   attacks:[{name:'Espada de força',bonus:8,dmgFormula:'3d10',
     dmgType:'força',rangeM:1.5}]}},
 'contingencia':{icon:'📖',narrative:true,
   note:'Magia guardada dispara no gatilho combinado.'},
 'convocacao instantanea de drawmij':{icon:'📖',narrative:true,
   note:'Objeto marcado aparece na sua mão ao falar a palavra.'},
 'encontrar o caminho':{icon:'📖',narrative:true,
   note:'Você sabe o caminho físico mais curto até o destino.'},
 'mover terra':{icon:'📖',narrative:true,
   note:'Remodela o terreno aos poucos (área marcada no mapa).'},
 'aliado planar':{icon:'📖',narrative:true,
   note:'Entidade extraplanar negocia a tarefa e o pagamento.'},
 'ilusao programada':{icon:'📖',narrative:true,
   note:'Ilusão completa dispara no gatilho combinado.'},
 'mansao magnifica de mordenkainen':{icon:'📖',narrative:true,
   note:'Mansão extradimensional segura para descansar.'},
 'miragem arcana':{icon:'📖',narrative:true,
   note:'Ilusão de terreno enorme com cheiro, som e tato.'},
 'projetar imagem':{icon:'📖',narrative:true,
   note:'Cópia ilusória sua que vê/ouve e conjura a partir dela.'},
 'clone':{icon:'📖',narrative:true,
   note:'Corpo reserva: sua alma passa para ele se você morrer.'},
 'controlar o clima':{icon:'📖',narrative:true,
   note:'Muda precipitação, temperatura e vento da região.'},
 'semiplano':{icon:'📖',narrative:true,
   note:'Porta para um semiplano vazio seu.'},
 'projecao astral':{icon:'📖',narrative:true,
   note:'Almas viajam pelo plano Astral; corpos ficam para trás.'},
 'portal':{icon:'📖',narrative:true,
   note:'Portal para outro plano; pode chamar uma criatura pelo nome.'},
 'desejo':{icon:'📖',narrative:true,
   note:'Replica magia de nível 8 ou menor, ou altera a realidade com risco.'},

 'maldicao':{icon:'🕸️',saveFirst:true,note:'Amaldiçoado conforme a escolha (mestre conduz).'},
 // --- Truques e niveis 1-2 ---
 'respingo acido':{icon:'🧪',note:'Ácido em 1 ou 2 criaturas adjacentes.'},
 'luzes dancantes':{icon:'✨',narrative:true,note:'Quatro luzes flutuantes que você move com ação bônus.'},
 'amizade':{icon:'💬',note:'Vantagem em testes de Carisma contra a criatura; depois ela percebe e fica hostil.'},
 'jato venenoso':{icon:'☠️',note:'Nuvem tóxica: dano de veneno se falhar na resistência de CON.'},
 'raio de gelo':{icon:'🧊',speedBonusM:-3,expiry:'startNextTurnCaster',note:'Deslocamento reduzido em 3 m até o início do próximo turno do conjurador.'},
 'bordao mistico':{icon:'🪵',extraDmgFormula:'',note:'Bordão/clava vira arma mágica com SAB, dano 1d8 (ajuste o ataque na ficha).'},
 'toque chocante':{icon:'⚡',noReaction:true,expiry:'startNextTurnCaster',note:'Alvo não usa reações até o início do próximo turno do conjurador; vantagem contra armadura de metal.'},
 'estabilizar':{icon:'💚',note:'Criatura com 0 PV fica estabilizada.'},
 'alarme':{icon:'🔔',narrative:true,note:'Alarma quando criatura entra na área vigiada.'},
 'bracos de hadar':{icon:'🐙',noReaction:true,saveFirst:true,expiry:'startNextTurnCaster',note:'Quem falhar não usa reações até o próximo turno do conjurador.'},
 'orbe cromatico':{icon:'🔮',note:'Orbe de um tipo de dano elemental à escolha.'},
 'criar ou destruir agua':{icon:'💧',narrative:true,note:'Cria 30 litros de água ou destrói névoa/água em cubo de 9 m.'},
 'detectar o bem e o mal':{icon:'🔮',narrative:true,note:'Sente celestiais, corruptores, mortos-vivos etc. a até 9 m.'},
 'detectar veneno e doenca':{icon:'🔮',narrative:true,note:'Sente venenos, criaturas venenosas e doenças a até 9 m.'},
 'sussurros dissonantes':{icon:'🎵',saveFirst:true,pushM:9,note:'Quem falhar foge com a reação (empurrado para longe no mapa).'},
 'favor divino':{icon:'✨',extraDmgFormula:'1d4',extraDmgType:'radiante',note:'+1d4 radiante nos ataques com arma (automático ao acertar).'},
 'encontrar familiar':{icon:'🐈',summon:{name:'Familiar',hp:2,ac:12,speedM:12,desc:'Familiar animal: compartilha sentidos, entrega magias de toque.',attacks:[{name:'—',bonus:0,dmgFormula:'0',dmgType:'',rangeM:1.5}]}},
 'raio guiador':{icon:'🌟',attackAdvantage:true,expiry:'endNextTurnCaster',note:'Próximo ataque contra o alvo tem vantagem.'},
 'chuva de espinhos':{icon:'🏹',note:'Próximo ataque à distância explode espinhos: 1d10 perfurante em quem falhar em DES ao redor do alvo (mestre aplica).'},
 'escrita ilusoria':{icon:'📖',narrative:true,note:'Texto que só quem você escolher consegue ler.'},
 'infligir ferimentos':{icon:'🖐️',note:'Toque que apodrece: dano necrótico pesado.'},
 'protecao contra o bem e o mal':{icon:'🛡️',immuneConds:['enfeiticado','amedrontado'],attackersDisadvantage:true,note:'Contra celestiais/corruptores/elementais/fadas/mortos-vivos: desvantagem para acertar, sem enfeitiçar/amedrontar/possuir.'},
 'purificar alimentos e bebidas':{icon:'📖',narrative:true,note:'Remove veneno e doença de comida e bebida.'},
 'raio da doenca':{icon:'☠️',condition:'envenenado',saveFirst:true,expiry:'endNextTurnTarget',note:'Quem falhar fica envenenado até o fim do próximo turno dele.'},
 'imagem silenciosa':{icon:'📖',narrative:true,note:'Imagem ilusória de até cubo de 4,5 m que você move.'},
 'disco flutuante de tenser':{icon:'🛸',summon:{name:'Disco Flutuante',hp:1,ac:10,speedM:9,desc:'Disco carrega até 250 kg e segue você.',attacks:[{name:'—',bonus:0,dmgFormula:'0',dmgType:'',rangeM:1.5}]}},
 'onda trovejante':{icon:'🌊',saveFirst:true,pushM:3,note:'Quem falhar é empurrado 3 m para longe.'},
 'servo invisivel':{icon:'👻',summon:{name:'Servo Invisível',hp:1,ac:10,speedM:9,desc:'Força invisível faz tarefas simples.',attacks:[{name:'—',bonus:0,dmgFormula:'0',dmgType:'',rangeM:1.5}]}},
 'raio bruxo':{icon:'⚡',note:'Feixe contínuo: ação para causar 1d12 de novo enquanto concentrar (conjure de novo sem gastar espaço — mestre conduz).'},
 'marca da punicão':{icon:'✨',extraDmgFormula:'2d6',extraDmgType:'radiante',extraDmgOnce:true,note:'Próximo acerto corpo a corpo +2d6 radiante e alvo brilha (automático, consumido no 1º acerto).'},
 'marca da punicao':{icon:'✨',extraDmgFormula:'2d6',extraDmgType:'radiante',extraDmgOnce:true,note:'Próximo acerto corpo a corpo +2d6 radiante (consumido no 1º acerto).'},
 'golpe trovejante':{icon:'🔨',extraDmgFormula:'2d6',extraDmgType:'trovão',extraDmgOnce:true,
   note:'Próximo acerto corpo a corpo: +2d6 trovão (automático, consumido no 1º acerto) e resistência de FOR ou empurrado 3 m e caído (mestre aplica o empurrão/queda). +1d6 por nível do espaço acima do 1º: some manualmente.'},
 'golpe colerico':{icon:'😱',extraDmgFormula:'1d6',extraDmgType:'psíquico',extraDmgOnce:true,
   note:'Próximo acerto corpo a corpo: +1d6 psíquico (automático, consumido no 1º acerto) e resistência de SAB ou fica amedrontado enquanto a magia durar (mestre aplica a condição).'},
 'golpe constritor':{icon:'🌿',extraDmgFormula:'1d6',extraDmgType:'perfurante',extraDmgOnce:true,
   note:'Próximo acerto com arma: +1d6 perfurante (automático, consumido no 1º acerto) e resistência de FOR ou contido pelas vinhas; enquanto contido, 1d6 perfurante no início de cada turno do alvo (mestre aplica a condição e o dano recorrente). +1d6 por nível do espaço acima do 1º.'},
 'golpe flamejante':{icon:'🔥',extraDmgFormula:'1d6',extraDmgType:'fogo',extraDmgOnce:true,
   note:'Próximo acerto corpo a corpo: +1d6 fogo (automático, consumido no 1º acerto) e o alvo pega fogo: 1d6 de fogo no início de cada turno dele até passar em CON (mestre aplica). +1d6 inicial por nível do espaço acima do 1º.'},
 'golpe cegante':{icon:'☀️',extraDmgFormula:'3d8',extraDmgType:'radiante',extraDmgOnce:true,
   note:'Próximo acerto corpo a corpo: +3d8 radiante (automático, consumido no 1º acerto) e resistência de CON ou cego enquanto a magia durar, repetindo no fim de cada turno dele (mestre aplica a condição).'},
 'golpe lancinante':{icon:'💫',extraDmgFormula:'4d6',extraDmgType:'psíquico',extraDmgOnce:true,
   note:'Próximo acerto corpo a corpo: +4d6 psíquico (automático, consumido no 1º acerto) e resistência de SAB ou sem reação, desvantagem em testes/resistências e vantagem nos ataques contra ele até o fim do próximo turno dele (mestre aplica).'},
 'flecha relampago':{icon:'📖',narrative:true,
   note:'Próximo ataque à distância do turno vira relâmpago: 4d8 elétrico no alvo em vez do dano da arma; criaturas a até 3 m do alvo fazem DES ou 2d8 elétrico (metade se passar). Mestre aplica: a troca do dano da arma não é automática.'},
 'arma elemental':{icon:'⚔️',
   note:'Arma tocada vira mágica: +1 em ataque e dano e +1d4 do elemento escolhido (ajuste o bônus do ataque na ficha e some o 1d4 ao rolar o dano). Espaço 5º–6º: +2 e 2d4; 7º+: +3 e 3d4.'},
 'acalmar emocoes':{icon:'🕊️',saveFirst:true,note:'Suprime enfeitiçado/amedrontado ou torna indiferente (mestre remove as condições de quem falhar).'},
 'cordao de flechas':{icon:'🏹',note:'Quatro munições encantadas disparam em quem se aproximar (mestre conduz).'},
 'coroa da loucura':{icon:'👑',condition:'enfeiticado',saveFirst:true,repeatSave:'endTurn',note:'Ataca criatura aleatória ao alcance a cada turno; repete a resistência no fim do turno.'},
 'cativar':{icon:'💬',saveFirst:true,checkDisAttr:'SAB',note:'Desvantagem em testes de Sabedoria (Percepção) contra outros.'},
 'encontrar montaria':{icon:'🐴',summon:{name:'Montaria invocada',hp:19,ac:11,speedM:18,desc:'Espírito em forma de montaria leal.',attacks:[{name:'Cascos',bonus:6,dmgFormula:'2d6+4',dmgType:'contundente',rangeM:1.5}]}},
 'encontrar armadilhas':{icon:'🔮',narrative:true,note:'Sente armadilhas a até 36 m na linha de visão.'},
 'lamina flamejante':{icon:'🔥',note:'Lâmina de fogo na mão: ataque corpo a corpo 3d6 fogo e ilumina 3 m + 3 m (acende a luz do token).'},
 'repouso tranquilo':{icon:'📖',narrative:true,note:'Cadáver não apodrece nem vira morto-vivo.'},
 'metal escaldante':{icon:'🔥',saveFirst:true,dot:{formula:'2d8',type:'fogo',when:'start'},note:'Metal esquenta: dano de fogo a cada turno; alvo larga o objeto ou sofre desvantagem.'},
 'abrir':{icon:'🔓',narrative:true,note:'Abre fechadura/tranca, inclusive Tranca Arcana (com barulho).'},
 'localizar animais ou plantas':{icon:'📖',narrative:true,note:'Direção e distância do animal/planta mais próximo em 7,5 km.'},
 'localizar objeto':{icon:'📖',narrative:true,note:'Sente a direção de um objeto conhecido a até 300 m.'},
 'boca magica':{icon:'📖',narrative:true,note:'Mensagem gravada num objeto dispara com um gatilho.'},
 'arma magica':{icon:'⚔️',atkBonusAll:1,note:'Arma vira +1 em ataque e dano (bônus registrado; some no ataque).'},
 'flecha acida de melf':{icon:'🧪',dot:{formula:'2d4',type:'ácido',when:'end'},note:'Ácido continua queimando no fim do próximo turno do alvo.'},
 'raio lunar':{icon:'🌙',note:'Feixe de luar: dano radiante e forma de fera desfeita (mestre conduz a área móvel).'},
 'aura magica de nystul':{icon:'📖',narrative:true,note:'Esconde ou falsifica a aura mágica do alvo.'},
 'forca fantasmagorica':{icon:'👻',condition:'amedrontado',saveFirst:true,repeatSave:'endTurn',note:'Ilusão que só o alvo vê; repete a resistência de INT no fim do turno.'},
 'oracao de cura':{icon:'💚',note:'Até 6 criaturas curam (10 minutos de conjuração).'},
 'truque da corda':{icon:'🪢',narrative:true,note:'Esconderijo extradimensional no topo da corda.'},
 'ver invisibilidade':{icon:'👁️',note:'Enxerga criaturas/objetos invisíveis e o plano Etéreo.'},
 'estilhacar':{icon:'💥',note:'Explosão sonora: dano trovejante em área.'},
 'escalar como aranha':{icon:'🕷️',note:'Escala paredes e tetos sem as mãos.'},
 'zona da verdade':{icon:'🗣️',saveFirst:true,note:'Quem falhar não consegue mentir enquanto estiver na área.'},
 'mensageiro animal':{icon:'📖',narrative:true,note:'Animal pequeno leva uma mensagem curta ao destino.'},
 'tranca arcana':{icon:'🔒',narrative:true,note:'Tranca mágica numa porta/baú; +10 na CD para abrir.'},
 'augurio':{icon:'📖',narrative:true,note:'Presságio sobre uma ação nos próximos 30 minutos.'},
 'arma espiritual':{icon:'⚔️',summon:{name:'Arma Espiritual',hp:1,ac:20,speedM:9,desc:'Arma espectral: ação bônus para mover e atacar de novo.',attacks:[{name:'Arma espectral',bonus:6,dmgFormula:'1d8+3',dmgType:'força',rangeM:1.5}]}},
 'detectar pensamentos':{icon:'🧠',narrative:true,note:'Lê pensamentos superficiais a até 9 m; aprofundar pede resistência de SAB.'},
 'lufada de vento':{icon:'🌬️',saveFirst:true,pushM:4.5,note:'Linha de vento: empurra 4,5 m quem falhar e dispersa névoa/gás.'},
 'revivificar':{icon:'💚',note:'Traz de volta quem morreu há no máximo 1 minuto, com 1 PV.'},
 'dissipar magia':{icon:'✨',note:'Encerra magias no alvo (nível 3 ou menor automático).'},
 'falar com mortos':{icon:'📖',narrative:true,note:'Até 5 perguntas a um cadáver com boca.'},
 'crescer plantas':{icon:'🌿',note:'Vegetação vira terreno difícil (área marcada) ou colheita dobrada.'},
 'muralha de vento':{icon:'🌬️',saveFirst:true,pushM:0,note:'Bloqueia projéteis e névoa; quem está nela testa FOR ou sofre dano.'},
 'contramagia':{icon:'🛑',note:'Reação: interrompe magia sendo conjurada (nível 3 ou menor automático; acima, teste de conjuração).'},
 'toque vampirico':{icon:'🧛',note:'Ataque corpo a corpo mágico; você recupera metade do dano em PV (mestre soma).'},
 // --- Nivel 3-5 ---
 'animar mortos':{icon:'🧟',summon:{name:'Esqueleto',hp:13,ac:13,speedM:9,desc:'Morto-vivo sob seu controle por 24 horas.',attacks:[{name:'Espada curta',bonus:4,dmgFormula:'1d6+2',dmgType:'perfurante',rangeM:1.5}]}},
 'farol da esperanca':{icon:'🕯️',saveBonusAll:1,note:'Vantagem em SAB e testes de morte; cura recebida é máxima.'},
 'piscar':{icon:'👻',note:'Some e reaparece no Etéreo ao fim dos turnos (mestre conduz).'},
 'chamar relampagos':{icon:'⛈️',note:'Nuvem de tempestade: ação para chamar um raio 3d10 a cada turno (conjure o raio na área).'},
 'clarividencia':{icon:'📖',narrative:true,note:'Sensor invisível vê e ouve um lugar conhecido.'},
 'convocar animais':{icon:'🐺',summon:{name:'Lobo invocado',hp:11,ac:13,speedM:12,desc:'Fera invocada que luta por você.',attacks:[{name:'Mordida',bonus:4,dmgFormula:'2d4+2',dmgType:'perfurante',rangeM:1.5}]}},
 'criar alimentos e agua':{icon:'📖',narrative:true,note:'Comida e água para 15 pessoas por um dia.'},
 'forma gasosa':{icon:'🌫️',flySpeedM:9,resistAll:true,note:'Névoa voadora: resistência a dano não mágico, passa por frestas, não ataca/conjura.'},
 'glifo de vigilancia':{icon:'💣',note:'Armadilha mágica com gatilho: explosão 5d8 ou magia guardada (mestre dispara).'},
 'circulo magico':{icon:'⭕',note:'Barra celestiais/corruptores/elementais/fadas/mortos-vivos de entrar (área marcada).'},
 'imagem maior':{icon:'📖',narrative:true,note:'Ilusão completa com som, cheiro e temperatura.'},
 'fundir-se a pedra':{icon:'🪨',narrative:true,note:'Você entra numa pedra e fica escondido.'},
 'indetectavel':{icon:'🫥',note:'Não pode ser detectado por adivinhação nem espionado.'},
 'corcel fantasmagorico':{icon:'🐴',summon:{name:'Corcel Fantasmagórico',hp:1,ac:11,speedM:30,desc:'Cavalo ilusório montável e rápido.',attacks:[{name:'—',bonus:0,dmgFormula:'0',dmgType:'',rangeM:1.5}]}},
 'enviar mensagem':{icon:'📖',narrative:true,note:'Mensagem curta a criatura conhecida em qualquer distância.'},
 'falar com plantas':{icon:'📖',narrative:true,note:'Plantas respondem e obedecem a comandos simples.'},
 'linguas':{icon:'📖',narrative:true,note:'Entende e é entendido em qualquer idioma falado.'},
 'respirar na agua':{icon:'🐠',note:'Respira debaixo dágua.'},
 'andar sobre as aguas':{icon:'🌊',note:'Anda sobre líquidos como se fossem chão.'},
 'olho arcano':{icon:'👁️',summon:{name:'Olho Arcano',hp:1,ac:20,speedM:9,desc:'Olho invisível flutuante que explora por você.',attacks:[{name:'—',bonus:0,dmgFormula:'0',dmgType:'',rangeM:1.5}]}},
 'compulsao':{icon:'🧲',saveFirst:true,repeatSave:'endTurn',note:'Anda na direção indicada a cada turno; repete a resistência.'},
 'convocar elementais menores':{icon:'🔥',summon:{name:'Elemental menor',hp:30,ac:14,speedM:12,desc:'Elemental menor que luta por você.',attacks:[{name:'Golpe elemental',bonus:5,dmgFormula:'1d8+3',dmgType:'fogo',rangeM:1.5}]}},
 'convocar seres da floresta':{icon:'🧚',summon:{name:'Ser da floresta',hp:20,ac:14,speedM:12,desc:'Fadas invocadas que lutam por você.',attacks:[{name:'Ataque feérico',bonus:5,dmgFormula:'1d8+3',dmgType:'psíquico',rangeM:9}]}},
 'controlar agua':{icon:'🌊',narrative:true,note:'Inunda, divide, redireciona ou cria redemoinho (área marcada).'},
 'adivinhacao':{icon:'📖',narrative:true,note:'Resposta verdadeira sobre um evento em até 7 dias.'},
 'fabricar':{icon:'📖',narrative:true,note:'Transforma matéria-prima em produto acabado.'},
 'cao fiel de mordenkainen':{icon:'🐕',summon:{name:'Cão Fiel',hp:40,ac:14,speedM:12,desc:'Cão fantasma guarda o local e morde invasores.',attacks:[{name:'Mordida',bonus:7,dmgFormula:'4d8',dmgType:'perfurante',rangeM:1.5}]}},
 'inseto gigante':{icon:'🕷️',summon:{name:'Aranha gigante',hp:26,ac:14,speedM:9,desc:'Inseto gigante sob seu comando.',attacks:[{name:'Mordida',bonus:5,dmgFormula:'1d8+3',dmgType:'perfurante',rangeM:1.5}]}},
 'vinha agarradora':{icon:'🌿',condition:'contido',saveFirst:true,escapeAttr:'FOR',note:'Vinha puxa e contem; escapa com teste de FOR.'},
 'guardiao da fe':{icon:'👼',note:'Guardião espectral: inimigos que começam o turno perto ou entram sofrem 20 radiante (mestre aplica; some após 60 de dano).'},
 'terreno alucinatorio':{icon:'📖',narrative:true,note:'Paisagem ilusória enorme sobre terreno real.'},
 'localizar criatura':{icon:'📖',narrative:true,note:'Sente a direção de uma criatura conhecida a até 300 m.'},
 'assassino fantasmagorico':{icon:'👹',saveFirst:true,dot:{formula:'4d10',type:'psíquico',when:'start',save:'SAB',half:true},note:'Medo ilusório: dano psíquico no início de cada turno; repete a resistência.'},
 'santuario particular de mordenkainen':{icon:'📖',narrative:true,note:'Área protegida contra som, visão, teleporte e adivinhação.'},
 'esfera resiliente de otiluke':{icon:'🔮',condition:'contido',saveFirst:true,note:'Esfera de força indestrutível prende o alvo (ou protege).'},
 'bau secreto de leomund':{icon:'📖',narrative:true,note:'Baú escondido no Etéreo, chamável com uma réplica.'},
 'moldar pedra':{icon:'📖',narrative:true,note:'Molda um bloco de pedra na forma que quiser.'},
 'animar objetos':{icon:'🪑',summon:{name:'Objeto animado',hp:20,ac:15,speedM:9,desc:'Objetos ganham vida e lutam por você.',attacks:[{name:'Pancada',bonus:5,dmgFormula:'1d8+3',dmgType:'contundente',rangeM:1.5}]}},
 'casca antivida':{icon:'🛡️',note:'Barreira que criaturas vivas não atravessam (área marcada).'},
 'mao arcana de bigby':{icon:'✋',summon:{name:'Mão Arcana',hp:40,ac:20,speedM:18,desc:'Mão de força: soca, empurra, agarra ou protege.',attacks:[{name:'Soco de força',bonus:7,dmgFormula:'4d8',dmgType:'força',rangeM:1.5}]}},
 'despertar':{icon:'📖',narrative:true,note:'Animal ou planta ganha inteligência e fala.'},
 'comunhao':{icon:'📖',narrative:true,note:'Três perguntas de sim/não à divindade.'},
 'comunhao com a natureza':{icon:'📖',narrative:true,note:'Conhece o terreno e criaturas num raio de 4,5 km.'},
 'convocar elemental':{icon:'🔥',summon:{name:'Elemental',hp:90,ac:15,speedM:12,size:2,desc:'Elemental grande que luta por você.',attacks:[{name:'Golpe elemental',bonus:7,dmgFormula:'2d8+4',dmgType:'fogo',rangeM:1.5}]}},
 'contatar outro plano':{icon:'📖',narrative:true,note:'Perguntas a uma entidade extraplanar; risco para a mente.'},
 'contagio':{icon:'☠️',saveFirst:true,dot:{formula:'0',type:'',when:'start'},note:'Doença mágica: 3 falhas = efeito da doença à escolha (mestre conduz); 3 sucessos encerram.'},
 'criacao':{icon:'📖',narrative:true,note:'Cria matéria vegetal ou mineral temporária.'},
 'dissipar o bem e o mal':{icon:'🛡️',immuneConds:['enfeiticado','amedrontado'],attackersDisadvantage:true,note:'Proteção e banimento contra celestiais/corruptores/etc.'},
 'sonho':{icon:'📖',narrative:true,note:'Visita os sonhos de alguém; pode impedir descanso.'},
 'geas':{icon:'🗣️',saveFirst:true,dot:{formula:'5d10',type:'psíquico',when:'start'},note:'Ordem mágica: desobedecer causa 5d10 psíquico por dia (mestre dispara).'},
 'consagrar':{icon:'⛪',note:'Área sagrada que barra mortos-vivos/corruptores (área marcada).'},
 'conhecimento lendario':{icon:'📖',narrative:true,note:'História e lendas sobre pessoa, lugar ou objeto famoso.'},
 'desorientar':{icon:'👻',invisible:true,note:'Você fica invisível e uma duplicata ilusória age no lugar.'},
 'modificar memoria':{icon:'🧠',saveFirst:true,note:'Reescreve até 10 minutos de memória do alvo.'},
 'atravessar parede':{icon:'🚪',narrative:true,note:'Abre uma passagem através de madeira/gesso/pedra.'},
 'vinculo planar':{icon:'⛓️',condition:'enfeiticado',saveFirst:true,note:'Prende um celestial/elemental/fada/corruptor a uma tarefa.'},
 'vinculo telepatico de rary':{icon:'📖',narrative:true,note:'Até 8 criaturas conversam por telepatia.'},
 'reencarnacao':{icon:'💚',note:'Alma volta num corpo novo de raça sorteada, com PV cheio.'},
 'videncia':{icon:'📖',narrative:true,note:'Sensor invisível espiona uma criatura em qualquer lugar.'},
 'aparencia':{icon:'🎭',narrative:true,note:'Muda a aparência de até 10 criaturas.'},
 'telecinese':{icon:'🧠',saveFirst:true,note:'Move criaturas e objetos com a mente (mestre move o token).'},
 'circulo de teleporte':{icon:'🌀',narrative:true,note:'Portal para um círculo de teleporte conhecido.'},
 'muralha de forca':{icon:'🧱',note:'Muralha invisível e indestrutível (área marcada; nada atravessa).'},
 'muralha de pedra':{icon:'🧱',note:'Muralha de pedra (área marcada; pode virar permanente).'},
 'polimorfia':{icon:'🐸',saveFirst:true,formHp:20,formName:'fera',note:'Vira uma fera com PV e estatísticas dela (PV da forma registrados; mestre troca os ataques).'},
 'ampliar/reduzir':{icon:'🔎',saveFirst:true,extraDmgFormula:'1d4',note:'Ampliado: +1d4 de dano com armas e vantagem em FOR; reduzido: −1d4 e desvantagem (mestre conduz a escolha).'},
 'levitacao':{icon:'🎈',saveFirst:true,flySpeedM:6,note:'Flutua até 6 m; sobe/desce 6 m por turno.'},
 'maldicao':{icon:'🕸️',saveFirst:true,extraDmgFormula:'1d8',extraDmgType:'necrótico',checkDisAttr:'SAB',note:'Amaldiçoado: +1d8 necrótico nos seus ataques contra ele e desvantagem num atributo (padrão SAB).'},
 'rogar maldicao':{icon:'🕸️',saveFirst:true,extraDmgFormula:'1d8',extraDmgType:'necrótico',note:'Amaldiçoado conforme a escolha.'},
 'protecao contra a morte':{icon:'❤️',deathWard:true,note:'Cai a 1 PV em vez de 0 uma vez; crítico não causa dano extra.'},
 'liberdade de movimento':{icon:'🕊️',immuneConds:['paralisado','contido'],ignoreDifficult:true,note:'Ignora terreno difícil e não é paralisado/contido por magia.'},
 'aceleracao':{icon:'⚡',acBonus:2,speedMult:2,saveAdvantageAttr:'DES',note:'Deslocamento dobrado, +2 CA, vantagem em DES e uma ação extra limitada; ao acabar, letárgico 1 turno.'},
 'lentidao':{icon:'🐌',acBonus:-2,speedMult:0.5,saveFirst:true,repeatSave:'endTurn',note:'Deslocamento pela metade, −2 CA e em DES, sem reações; repete a resistência no fim do turno.'},
 'voo':{icon:'🪽',flySpeedM:18,note:'Deslocamento de voo de 18 m.'},
 'santuario':{icon:'🕊️',sanctuary:true,note:'Quem quiser atacar o alvo testa SAB ou escolhe outro; termina se o alvo atacar/conjurar algo nocivo.'},
 'bruxaria':{icon:'🕸️',extraDmgFormula:'1d6',extraDmgType:'necrótico',checkDisAttr:'SAB',note:'+1d6 necrótico nos seus ataques contra o alvo; desvantagem num teste dele.'},
 'marca do cacador':{icon:'🎯',extraDmgFormula:'1d6',note:'+1d6 nos seus ataques contra a presa (automático).'},
 'zombaria viciosa':{icon:'😏',saveFirst:true,atkDisadvantageNext:true,note:'Desvantagem no próximo ataque do alvo.'},
 'toque gelido':{icon:'🧊',noHeal:true,expiry:'startNextTurnCaster',note:'Não recupera PV até o início do próximo turno do conjurador.'},
 'chicote de espinhos':{icon:'🌿',pushM:-3,note:'Puxa criatura Grande ou menor até 3 m para perto.'},
 'raio do enfraquecimento':{icon:'💀',saveFirst:true,repeatSave:'damage',halfWeaponDamage:true,note:'Causa metade do dano com armas de Força; repete a resistência ao sofrer dano.'},

 'maos magicas':{icon:'📖',narrative:true,note:'Mão espectral manipula objetos leves a distância.'},
 'taumaturgia':{icon:'📖',narrative:true,note:'Efeitos menores de voz, tremor, chamas e portas.'},
 'consertar':{icon:'📖',narrative:true,note:'Repara uma quebra ou rasgo pequeno num objeto.'},
 'prestidigitacao':{icon:'📖',narrative:true,note:'Truques menores: vela, limpar/sujar, esfriar/esquentar, bugiganga ilusória.'},
 'ilusao menor':{icon:'📖',narrative:true,note:'Som ou imagem pequena ilusória; investigação revela.'},
 'druidismo':{icon:'📖',narrative:true,note:'Efeitos menores da natureza e previsão do tempo.'},
 'mensagem':{icon:'📖',narrative:true,note:'Sussurra uma mensagem que só o alvo ouve, e ele pode responder.'},
 'falar com animais':{icon:'📖',narrative:true,note:'Compreende e fala com animais.'},
 'boas bagas':{icon:'🫐',note:'Até 10 bagas: cada uma cura 1 PV e alimenta por um dia (mestre distribui).'},
 'disfarce':{icon:'🎭',narrative:true,note:'Aparência ilusória diferente; investigação revela.'},
 'compreender idiomas':{icon:'📖',narrative:true,note:'Entende qualquer idioma falado e lê textos.'},
 'identificacao':{icon:'📖',narrative:true,note:'Descobre as propriedades mágicas de um item ou efeito.'},
 'restauracao menor':{icon:'💚',note:'Encerra uma doença ou condição: cego, surdo, paralisado ou envenenado.'},
 'remover maldicao':{icon:'💚',note:'Encerra maldições sobre criatura ou objeto.'},
 'restauracao maior':{icon:'💚',note:'Remove exaustão, enfeitiçado/petrificado, maldição ou redução de atributo/PV máximo.'},
 'jarro magico':{icon:'🧠',condition:'enfeiticado',saveFirst:true,repeatSave:'damage',note:'Possui o corpo do alvo (mestre controla); repete a resistência ao sofrer dano.'},
 'transporte por plantas':{icon:'🌳',teleportRangeM:150,note:'Entra numa planta e sai de outra a até 150 m (mestre confirma as plantas).'},
 'palavra de recordacao':{icon:'🌀',note:'Você e até 5 aliados voltam ao santuário marcado (mestre move os tokens).'},
 'viagem planar':{icon:'🌀',saveFirst:true,note:'Grupo viaja para outro plano, ou alvo relutante é banido para lá.'},
 'teleporte':{icon:'🌀',note:'Você e até 8 criaturas teleportam para um destino conhecido (mestre move os tokens; risco conforme familiaridade).'},
 'nuvem fetida':{icon:'🤢',note:'Nuvem nauseante: quem falhar perde a ação vomitando (área persistente).'},

};
function spellRuleFor(spell){
  const k=normFxName(spell&&spell.name);
  return SPELL_EFFECT_RULES[k]
    ||SPELL_EFFECT_RULES[k.replace(/:/g,'')]||null}
function isTeleportSpell(spell){
  const r=spellRuleFor(spell);return !!(r&&r.teleportRangeM)}
function teleportRangeM(spell){
  const r=spellRuleFor(spell);return r?r.teleportRangeM:0}

const fmtMod=v=>(v>=0?'+':'−')+Math.abs(v);
function modOf(v){return Math.floor(((+v||10)-10)/2)}
// XP necessário p/ cada nível 1-20 (tabela oficial). Fica cedo porque a
// migração da ficha usa na carga; a progressão completa fica mais abaixo.
const XP_THRESHOLDS=[0,300,900,2700,6500,14000,23000,34000,48000,64000,
85000,100000,120000,140000,165000,195000,225000,265000,305000,355000];
function profBonusForLevel(level){const l=Math.max(1,Math.min(20,+level||1));
  return 2+Math.floor((l-1)/4)}
function charProfBonus(c){return (c&&c.profBonusOverride!==null&&c.profBonusOverride!==undefined
  &&isFinite(c.profBonusOverride))?+c.profBonusOverride:profBonusForLevel(c&&c.level)}
function skillProfLevel(c,key){const v=c&&c.skills?+c.skills[key]:0;
  return isFinite(v)?Math.max(0,Math.min(2,Math.round(v))):0}
function skillBonus(c,key){const sk=skillByKey(key);if(!sk)return 0;
  // ETAPA 8: atributo EFETIVO (item que fixa atributo, ex.:
  // Cinturão de Força do Gigante, vale nas perícias também).
  const attrV=(typeof effAttr==='function')?effAttr(c,sk[2])
    :c.attrs[sk[2]];
  let b=modOf(attrV)+skillProfLevel(c,key)*charProfBonus(c);
  // 🎻 Pau para Toda Obra (etapa2): bardo nv 2+ soma METADE da
  // proficiência (arred. p/ baixo) em todo teste de atributo/perícia
  // SEM proficiência — perícia incluída, pois é teste de atributo.
  if(skillProfLevel(c,key)===0&&c&&classKeyOfChar(c)==='bardo'
     &&(+c.level||1)>=2)b+=Math.floor(charProfBonus(c)/2);
  // 🙈 Esconder-se à Vista (etapa2): patrulheiro nv 10+ preparou o
  // esconderijo — +10 em Furtividade enquanto o efeito durar.
  if(key==='furtividade'&&c&&Array.isArray(c.activeEffects)
     &&c.activeEffects.some(e=>e.key==='esconder-vista'))b+=10;
  return b}
function saveBonus(c,attr){let prof=(c.saves&&c.saves[attr])
  ?charProfBonus(c):0;
  // 💎 Alma de Diamante (etapa2): monge nv 14+ é proficiente em
  // TODAS as resistências.
  if(c&&classKeyOfChar(c)==='monge'&&(+c.level||1)>=14&&!prof)
    prof=charProfBonus(c);
  // 🧠 Mente Escorregadia (etapa2): ladino nv 15+ ganha proficiência
  // em resistência de SAB.
  if(c&&attr==='SAB'&&classKeyOfChar(c)==='ladino'
     &&(+c.level||1)>=15&&!prof)prof=charProfBonus(c);
  // ETAPA 8: atributo EFETIVO (Amuleto de Saúde muda a CON e a
  // resistência acompanha) + Anel/Capa de Proteção (+1 em TODAS
  // as resistências, somando entre itens diferentes).
  let bonus=modOf((typeof effAttr==='function')?effAttr(c,attr)
    :c.attrs[attr])+prof;
  if(c&&typeof itemSaveBonus==='function')bonus+=itemSaveBonus(c);
  // 🛡️ Mestre em Escudo (etapa5): o bônus de CA do escudo (+2) soma
  // nas resistências de DES de quem tem o talento e está de escudo
  // equipado. (A regra limita a magias/efeitos que só têm você como
  // alvo; o motor não separa a origem em toda rolagem de ficha —
  // vale nas resistências de DES roladas pela ficha/magia.)
  if(c&&attr==='DES'&&(c.feats||[]).includes('Mestre em Escudo')
     &&typeof equipmentOf==='function'&&equipmentOf(c).shield)
    bonus+=2;
  return bonus}
function passivePerception(c){return 10+skillBonus(c,'percepcao')
  +((c.feats||[]).includes('Observador')?5:0)}
// ETAPA 5: Investigação passiva (Observador soma +5, como na Percepção).
function passiveInvestigation(c){return 10+skillBonus(c,'investigacao')
  +((c&&c.feats||[]).includes('Observador')?5:0)}
function initiativeBonus(c){return modOf((typeof effAttr==='function')
  ?effAttr(c,'DES'):c.attrs.DES)+(+c.initOther||0)}
// Migração da ficha: campos novos ganham padrão, dados antigos preservados.
function migrateChar5e(c){if(!c||typeof c!=='object')return c;
  if(!c.attrs||typeof c.attrs!=='object')c.attrs={};
  ATTRS.forEach(a=>{if(!isFinite(c.attrs[a]))c.attrs[a]=10});
  if(!(c.level>=1))c.level=1;
  if(typeof c.cls!=='string')c.cls=c.cls==null?'':String(c.cls);
  if(typeof c.race!=='string')c.race='';
  if(typeof c.goal!=='string')c.goal=c.goal==null?'':String(c.goal);
  if(!isFinite(c.hp))c.hp=10;
  if(!(c.hpMax>=1))c.hpMax=Math.max(1,c.hp||10);
  c.exhaustion=clampExhaustion(c.exhaustion);
  c.conditions=Array.isArray(c.conditions)
    ?[...new Set(c.conditions.filter(k=>CONDITION_KEYS.includes(k)))]:[];
  if(typeof c.traits!=='string')c.traits='';
  if(typeof c.inventory!=='string')c.inventory='';
  c.hp=clampHpValue(c,c.hp);
  if(!(c.hpTemp>=0))c.hpTemp=0;
  if(!isFinite(c.ac))c.ac=10;
  if(!(c.speedM>=0))c.speedM=9;
  if(!(c.darkvisionM>=0))c.darkvisionM=0;
  if(c.profBonusOverride!==null&&c.profBonusOverride!==undefined
     &&!isFinite(c.profBonusOverride))c.profBonusOverride=null;
  if(c.profBonusOverride===undefined)c.profBonusOverride=null;
  if(!isFinite(c.initOther))c.initOther=0;
  if(!c.saves||typeof c.saves!=='object')c.saves={};
  ATTRS.forEach(a=>c.saves[a]=!!c.saves[a]);
  if(!c.skills||typeof c.skills!=='object')c.skills={};
  SKILLS.forEach(sk=>c.skills[sk[0]]=skillProfLevel(c,sk[0]));
  if(!CLASS_SKILL_CHOICES[c.clsKey])c.clsKey=classKeyOfChar(c);
  if(typeof c.raceKey!=='string'||!c.raceKey)c.raceKey=raceKeyOfChar(c);
  if(!c.skillChoices||typeof c.skillChoices!=='object')c.skillChoices=null;
  if(c.skillChoices){const clean=arr=>Array.isArray(arr)
      ?[...new Set(arr.filter(k=>skillByKey(k)))]:[];
    c.skillChoices={class:clean(c.skillChoices.class),
      race:clean(c.skillChoices.race),
      background:clean(c.skillChoices.background)}}
  if(![6,8,10,12].includes(+c.hitDiceType))c.hitDiceType=8;
  if(!isFinite(c.hitDiceLeft))c.hitDiceLeft=c.level;
  c.hitDiceLeft=Math.max(0,Math.min(c.level,Math.round(c.hitDiceLeft)));
  c.inspiration=!!c.inspiration;c.inspirationArmed=!!c.inspirationArmed;
  if(!c.coins||typeof c.coins!=='object')c.coins={};
  ['po','pp','pc'].forEach(m=>{if(!(c.coins[m]>=0))c.coins[m]=0});
  // CORREÇÃO (revisor, etapas 1–8) item 2: fichas SALVAS com
  // ataque de arma leve do catálogo sem a propriedade "leve"
  // (a Adaga era o caso: duas adagas não formavam par) ganham a
  // propriedade do WEAPONS — só ACRESCENTA "leve" onde o catálogo
  // tem e a ficha não; nada é removido nem reescrito.
  if(Array.isArray(c.attacks)&&typeof WEAPONS!=='undefined')
    c.attacks.forEach(a=>{if(!a||typeof a.name!=='string')return;
      const w=WEAPONS[a.name];
      if(!w||typeof w[4]!=='string')return;
      if(!/(^|,)\s*leve\b/.test(w[4]))return;
      const p=typeof a.props==='string'?a.props:'';
      if(!/(^|,)\s*leve\b/.test(p))a.props=p?('leve, '+p):'leve'});
  // CORREÇÃO FINAL 1: ficha de JOGADOR salva com arma de
  // munição e ZERO daquela munição recebe a aljava inicial de
  // 20 — UMA vez (o marcador _starterAmmo impede repetir e
  // impede duplicar quem já comprou/ganhou). Moeda NÃO é
  // retroativa: ficha antiga sem moedas continua sem (moeda
  // inicial é só de ficha nova). NPC/monstro fora (item 1d).
  if(c.kind==='player'&&Array.isArray(c.attacks)
     &&typeof grantStartingAmmo==='function')
    grantStartingAmmo(c,c.attacks.map(a=>a&&(a.weaponRef||a.name)));
  // ARMAS PADRONIZADAS (item 3): ataque livre SALVO cujo nome
  // casa com uma arma do catálogo ganha o weaponRef ligado —
  // SEM mudar nome nem dano exibido e SEM tocar em ataque
  // personalizado de propósito (customAtk). É o vínculo que
  // faz acuidade/munição/duas-armas valerem direto no campo
  // weaponRef (o recálculo já derivava pelo nome; agora o
  // vínculo fica gravado na ficha).
  if(Array.isArray(c.attacks)&&typeof WEAPONS!=='undefined')
    c.attacks.forEach(a=>{if(!a||typeof a.name!=='string')return;
      if(a.weaponRef||a.customAtk||a.itemId)return;
      if(WEAPONS[a.name]){a.weaponRef=a.name;return}
      if(typeof normFxName==='function'){
        const hit=Object.keys(WEAPONS).find(k=>
          normFxName(k)===normFxName(a.name));
        // Casamento só de grafia (caixa/acento): os números
        // foram escritos à mão e podem seguir OUTRA conta
        // (arma do pacto com CAR, bônus de casa...) — vincula
        // p/ munição/duas armas mas marca noRecalc p/ o
        // recalcWeaponAttacks não sobrescrever bônus/dano.
        if(hit){a.weaponRef=hit;a.noRecalc=true}}});
  // ARMAS PADRONIZADAS (item 3 refinado): ficha SALVA com
  // arma no inventário/equipamento e SEM o ataque dela ganha
  // o ataque automaticamente nesta passada — e ataque gerado
  // cuja arma já saiu é removido (ensureWeaponAttacks, js/05).
  if(typeof ensureWeaponAttacks==='function')
    ensureWeaponAttacks(c);
  // XP / subclasse / talentos / características / escolhas de progressão.
  // Ficha antiga: XP nasce no limiar do nível atual (sem "pronto" falso).
  c.level=Math.max(1,Math.min(20,Math.round(+c.level||1)));
  if(!isFinite(c.xp))c.xp=XP_THRESHOLDS[c.level-1]||0;
  c.xp=Math.max(0,Math.round(+c.xp||0));
  if(typeof c.subclass!=='string')c.subclass='';
  if(typeof c.subclassName!=='string')c.subclassName='';
  // ETAPA 7: materializa a lista de classes (multiclasse). Ficha
  // antiga vira lista de 1 classe preservando TUDO (a leitura de
  // charClasses deriva dos campos legados); espelhos legados são
  // sincronizados da lista: clsKey/cls/subclasse = 1ª classe,
  // level = nível TOTAL (proficiência/XP usam o total).
  {const derived=charClasses(c);
   c.classes=derived.map(e=>({key:e.key,level:e.level,
     subclass:e.subclass||''}));
   if(c.classes.length){
     c.level=Math.min(20,c.classes.reduce((n,e)=>n+e.level,0));
     const first=c.classes[0];
     if(CLASS_SKILL_CHOICES[first.key])c.clsKey=first.key;
     if(typeof CLASS_TEMPLATES!=='undefined'
        &&CLASS_TEMPLATES[first.key])
       c.cls=CLASS_TEMPLATES[first.key].name;
     c.subclass=first.subclass||''}}
  // ETAPA 7: dados de vida POR CLASSE (ex.: 3d10 + 2d8). Ficha
  // antiga: um pool só, com os restantes legados distribuídos na
  // ordem das classes. Espelhos: hitDiceType = dado da 1ª classe,
  // hitDiceLeft = soma dos restantes.
  {const prev=Array.isArray(c.hitDicePool)?c.hitDicePool:null;
   const pool=[];
   c.classes.forEach(e=>{
     const t=(typeof CLASS_TEMPLATES!=='undefined')
       ?CLASS_TEMPLATES[e.key]:null;
     const old=prev?prev.find(x=>x&&x.key===e.key):null;
     pool.push({key:e.key,
       die:old&&[6,8,10,12].includes(+old.die)?+old.die
         :(t?t.hitDie:8),
       total:e.level,
       left:old?Math.max(0,Math.min(e.level,
         Math.round(+old.left||0))):null})});
   if(pool.some(p=>p.left===null)){
     let left=Math.max(0,Math.round(+c.hitDiceLeft||0));
     pool.forEach(p=>{if(p.left===null){
       p.left=Math.min(p.total,left);left-=p.left}})}
   c.hitDicePool=pool;
   if(pool.length){
     c.hitDiceLeft=pool.reduce((n,p)=>n+p.left,0);
     c.hitDiceType=pool[0].die}}
  // ETAPA 7: espaços de pacto estruturados {level,total,used}.
  // Quem preenche/recálcula é refreshSpellSlots (js/05); aqui só
  // saneamos o formato quando ele já existe.
  if(c.pactSlots!==undefined&&c.pactSlots!==null){
    const p=(typeof c.pactSlots==='object')?c.pactSlots:null;
    if(!p||![1,2,3,4,5].includes(+p.level)||!(+p.total>=0))
      c.pactSlots=null;
    else c.pactSlots={level:+p.level,
      total:Math.max(0,Math.min(4,Math.round(+p.total))),
      used:Math.max(0,Math.min(Math.round(+p.total),
        Math.round(+p.used||0)))}}
  const strList=(v,max)=>Array.isArray(v)
    ?[...new Set(v.filter(x=>typeof x==='string'&&x).map(x=>x.slice(0,80)))]
      .slice(0,max):[];
  c.feats=strList(c.feats,20);
  c.features=strList(c.features,90);
  c.grantedSpells=strList(c.grantedSpells,60);
  c.levelUpReady=!!c.levelUpReady; // subida liberada pelo mestre (sem XP)
  c.resistTypes=strList(c.resistTypes,12);
  c.immuneTypes=strList(c.immuneTypes,12);
  c.vulnTypes=strList(c.vulnTypes,12);
  c.innateSpells=strList(c.innateSpells,12);
  if(typeof c.size!=='string'||!c.size)c.size='Médio';
  if(typeof c.emoji!=='string')c.emoji='';
  if(!c.choices||typeof c.choices!=='object'||Array.isArray(c.choices))
    c.choices={};
  {const clean={};
   Object.keys(c.choices).slice(0,24).forEach(k=>{
     const v=c.choices[k];
     if(typeof v==='string')clean[k]=v.slice(0,60);
     else if(Array.isArray(v))clean[k]=strList(v,12)});
   c.choices=clean}
  // CORREÇÃO FINAL 2: ficha de bruxo SALVA com pacto Corrente/
  // Lâmina/Talismã e o registro tomeCantrips gravado (o bug do
  // Livro das Sombras pedia os 3 truques do Tomo p/ qualquer
  // pacto, e quem completou a subida ficou com o registro
  // pendurado) — o pedido indevido some ao carregar. Só o
  // REGISTRO da escolha é removido: truque que já está em
  // c.spells por fonte legítima (truques da classe, Iniciado
  // em Magia, raça...) NÃO é apagado. Idem a forma do familiar,
  // que só existe com a Corrente.
  if(c.choices.pactBoon&&c.choices.pactBoon!=='tomo'
     &&c.choices.tomeCantrips)delete c.choices.tomeCantrips;
  if(c.choices.pactBoon&&c.choices.pactBoon!=='corrente'
     &&c.choices.familiarForm)delete c.choices.familiarForm;
  // 👑 Campeão Primordial (etapa2): bárbaro nv 20 ganha +4 em FOR e
  // CON (máx. 24), 1× só — o mod. de CON maior sobe PV máx./atual
  // retroativamente (regra do livro). Ajuste manual posterior do
  // mestre nos atributos NÃO desfaz (a marca fica na ficha).
  if(!c.primalChampion&&(+c.level||1)>=20
     &&classKeyOfChar(c)==='barbaro'){
    c.primalChampion=true;
    const conBefore=modOf(c.attrs.CON);
    c.attrs.FOR=Math.min(24,(+c.attrs.FOR||10)+4);
    c.attrs.CON=Math.min(24,(+c.attrs.CON||10)+4);
    const dCon=modOf(c.attrs.CON)-conBefore;
    if(dCon>0){const gain=dCon*Math.max(1,+c.level||1);
      c.hpMax=Math.max(1,(+c.hpMax||1)+gain);
      c.hp=Math.min(c.hpMax,(+c.hp||0)+gain)}}
  migrateCharStage3(c);
  return c}
// Dano consome PV temporário primeiro. pool = {hp,hpTemp,hpMax}
function applyDamageToPool(pool,amount){amount=Math.max(0,+amount||0);
  const absorbed=Math.min(Math.max(0,+pool.hpTemp||0),amount);
  pool.hpTemp=Math.max(0,(+pool.hpTemp||0)-absorbed);
  pool.hp=Math.max(0,(+pool.hp||0)-(amount-absorbed));
  return{absorbed,hpLost:amount-absorbed}}
function applyHealToPool(pool,amount){amount=Math.max(0,+amount||0);
  pool.hp=Math.min(effectiveHpMax(pool),
    Math.max(0,+pool.hp||0)+amount);return pool.hp}
function armInspiration(c){if(!c||!c.inspiration)return false;
  c.inspiration=false;c.inspirationArmed=true;return true}
// Inspiração armada vira vantagem na próxima rolagem (não gasta se já há vantagem).
function consumeArmedInspiration(c,mode){
  if(c&&c.inspirationArmed&&mode!=='adv'){c.inspirationArmed=false;
    return{mode:'adv',used:true}}
  return{mode,used:false}}
function rollD20Check(bonus,mode,rng){rng=rng||Math.random;
  const d=()=>1+Math.floor(rng()*20);let rolls,pick;
  if(mode==='adv'||mode==='dis'){rolls=[d(),d()];
    pick=mode==='adv'?Math.max(...rolls):Math.min(...rolls)}
  else{rolls=[d()];pick=rolls[0]}
  return{rolls,pick,bonus,total:pick+bonus,mode:mode||'normal',
    crit:pick===20,fail:pick===1}}
// Permissões da ficha: mestre tudo; jogador só a própria (sem nível/classe).
function charPermission(role,sessionCharId,charId){
  if(role==='gm')return{edit:true,editLevelClass:true,roll:true};
  const own=!!(sessionCharId&&charId&&sessionCharId===charId);
  return{edit:own,editLevelClass:false,roll:own}}
function sheetRollLabel(kind,key){
  if(kind==='skill'){const sk=skillByKey(key);return sk?sk[1]:'Perícia'}
  if(kind==='save')return 'Resistência de '+key;
  if(kind==='attr')return 'Teste de '+key;
  if(kind==='init')return 'Iniciativa';
  if(kind==='hitdie')return 'Dado de vida';
  return 'Rolagem'}
function expectedSheetBonus(c,kind,key){
  if(kind==='skill')return skillBonus(c,key);
  if(kind==='save')return saveBonus(c,key);
  // ETAPA 8: testes de atributo/iniciativa/dado de vida usam o
  // atributo EFETIVO (itens que fixam atributo) — o mestre valida
  // a rolagem do jogador com o MESMO valor da tela dele.
  if(kind==='attr')return modOf((typeof effAttr==='function')
    ?effAttr(c,key):c.attrs[key]);
  if(kind==='init')return initiativeBonus(c);
  if(kind==='hitdie')return modOf((typeof effAttr==='function')
    ?effAttr(c,'CON'):c.attrs.CON);
  return null}
function sheetBreakdown(c,kind,key){
  const EA=a=>(typeof effAttr==='function')?effAttr(c,a):c.attrs[a];
  if(kind==='skill'){const sk=skillByKey(key);if(!sk)return '';
    const p=skillProfLevel(c,key);
    return sk[2]+' '+fmtMod(modOf(EA(sk[2])))
      +(p?' · '+(p===2?'especialização ':'proficiência ')+fmtMod(p*charProfBonus(c)):'')}
  if(kind==='save')return key+' '+fmtMod(modOf(EA(key)))
    +((c.saves&&c.saves[key])?' · proficiência '+fmtMod(charProfBonus(c)):'');
  if(kind==='attr')return ATTR_LABELS[key]||key;
  if(kind==='init')return 'DES '+fmtMod(modOf(EA('DES')))
    +((+c.initOther||0)?' · outros '+fmtMod(+c.initOther):'');
  if(kind==='hitdie')return 'd'+c.hitDiceType+' · CON '+fmtMod(modOf(EA('CON')));
  return ''}
function sheetRollHtml(o){
  const sides=o.sides||20;
  let detail;
  if(sides===20&&(o.mode==='adv'||o.mode==='dis'))
    detail='d20 ('+(o.mode==='adv'?'vantagem':'desvantagem')+'): ['
      +o.rolls.join(', ')+'] → '+o.pick;
  else detail='d'+sides+': ['+o.rolls.join(', ')+']';
  detail+=' '+fmtMod(o.bonus).replace('+','+ ').replace('−','− ');
  const cls=sides===20?(o.pick===20?'crit':o.pick===1?'fail':''):'';
  const tag=cls==='crit'?' 🌟 CRÍTICO!':cls==='fail'?' 💀 FALHA CRÍTICA!':'';
  return (o.secret?'🤫 <span class="small">(rolagem secreta — só você vê)</span><br>':'')
    +'🎲 <b>'+o.label+'</b>'+(o.breakdown?' <span class="small">('+o.breakdown+')</span>':'')
    +(o.inspirationUsed?' ⭐ <span class="small">inspiração gasta</span>':'')
    +(o.note?'<br><span class="small">🎲 '+esc(o.note)+'</span>':'')
    +'<br>'+detail+'<br><span class="big '+cls+'">'+o.total+'</span>'
    +'<span class="'+cls+'">'+tag+'</span>'}
// Valida rolagem de ficha vinda de jogador (mestre recalcula o bônus).
function validateSheetRoll(c,a){
  if(!c||!a||!['skill','save','attr','init','hitdie'].includes(a.kind))return null;
  const key=a.key||null;
  if(a.kind==='skill'&&!skillByKey(key))return null;
  if((a.kind==='save'||a.kind==='attr')&&!ATTRS.includes(key))return null;
  const bonus=expectedSheetBonus(c,a.kind,key);
  if(+a.bonus!==bonus)return null;
  const rolls=Array.isArray(a.rolls)?a.rolls.map(Number):[];
  if(a.kind==='hitdie'){
    const sides=+c.hitDiceType;
    if(rolls.length!==1||!Number.isInteger(rolls[0])
       ||rolls[0]<1||rolls[0]>sides)return null;
    if(+a.total!==rolls[0]+bonus)return null;
    return{kind:a.kind,key,mode:'normal',rolls,pick:rolls[0],bonus,
      total:+a.total,sides,label:sheetRollLabel(a.kind,key),
      breakdown:sheetBreakdown(c,a.kind,key),
      inspirationUsed:false}}
  const mode=['adv','dis'].includes(a.mode)?a.mode:'normal';
  if(rolls.some(r=>!Number.isInteger(r)||r<1||r>20))return null;
  if(mode==='normal'&&rolls.length!==1)return null;
  if(mode!=='normal'&&rolls.length!==2)return null;
  const pick=mode==='adv'?Math.max(...rolls)
    :mode==='dis'?Math.min(...rolls):rolls[0];
  const extraDie=Math.round(+a.extraDie||0);
  if(extraDie<0||extraDie>4)return null;
  if(+a.pick!==pick||+a.total!==pick+bonus+extraDie)return null;
  let note='';
  if(extraDie>0){
    if(a.kind==='attr'||a.kind==='skill'){
      const e=effectsOfChar(c).find(x=>x.guidance);
      if(!e)return null;
      endActiveEffect(e,'usado no teste',{silent:true});
      note='🧭 Orientação +'+extraDie+' (consumido)'}
    else if(a.kind==='save'){
      const e=effectsOfChar(c).find(x=>x.saveDie);
      if(!e)return null;
      endActiveEffect(e,'usado na resistência',{silent:true});
      note='🛡️ Resistência +'+extraDie+' (consumido)'}
    else return null}
  return{kind:a.kind,key,mode,rolls,pick,bonus,total:+a.total,sides:20,
    label:sheetRollLabel(a.kind,key),breakdown:sheetBreakdown(c,a.kind,key),
    inspirationUsed:!!a.inspirationUsed,extraDie,note}}
// Limpa um patch de ficha vindo de jogador (whitelist; sem nível/classe).
function sanitizeCharPatch(c,patch,warnings){warnings=warnings||[];
  if(!patch||typeof patch!=='object')return{};
  const out={},num=(v,min,max)=>isFinite(+v)
    ?Math.max(min,Math.min(max,+v)):undefined;
  const str=(v,max)=>typeof v==='string'?v.slice(0,max):undefined;
  let v;
  // Antecedente trocado pelo jogador: whitelist validada no mestre.
  // validateBackgroundPatch (js/05) recalcula TUDO a partir da chave +
  // escolhas (perícias/ferramentas/idiomas/equipamento/moedas/textos)
  // sem confiar no objeto enviado; o derivado vence skills/traits/
  // inventory/coins do mesmo patch. Forjado/incompleto: mantém o
  // antecedente atual e avisa (nada do enviado é aproveitado).
  let bgDerived=null;
  if(Object.prototype.hasOwnProperty.call(patch,'background')){
    try{
      if(typeof validateBackgroundPatch==='function')
        bgDerived=validateBackgroundPatch(c,patch.background,warnings);
      else warnings.push('antecedente ignorado — validação indisponível');
    }catch(e){bgDerived=null;
      warnings.push('antecedente ignorado — não deu para validar')}}
  if((v=str(patch.name,60))!==undefined&&v.trim())out.name=v;
  // raça/classe/nível/XP/subclasse/talentos/características são do mestre:
  // patch de jogador não muda (nem clsKey, xp, subclass, feats, features,
  // grantedSpells, levelUpReady, choices) — subida é pelo assistente validado
  if((v=str(patch.goal,200))!==undefined)out.goal=v;
  if((v=num(patch.ac,0,40))!==undefined)out.ac=Math.round(v);
  if((v=num(patch.hp,0,999))!==undefined)out.hp=Math.round(v);
  if((v=num(patch.hpMax,1,999))!==undefined)out.hpMax=Math.round(v);
  if((v=num(patch.hpTemp,0,999))!==undefined)out.hpTemp=Math.round(v);
  if((v=num(patch.speedM,0,30))!==undefined)out.speedM=v;
  if((v=num(patch.darkvisionM,0,60))!==undefined)out.darkvisionM=v;
  if((v=num(patch.initOther,-10,20))!==undefined)out.initOther=Math.round(v);
  if(patch.profBonusOverride===null)out.profBonusOverride=null;
  else if((v=num(patch.profBonusOverride,0,10))!==undefined)
    out.profBonusOverride=Math.round(v);
  if([6,8,10,12].includes(+patch.hitDiceType))
    out.hitDiceType=+patch.hitDiceType;
  if((v=num(patch.hitDiceLeft,0,(c&&c.level)||20))!==undefined)
    out.hitDiceLeft=Math.round(v);
  if(typeof patch.inspiration==='boolean')out.inspiration=patch.inspiration;
  if(typeof patch.inspirationArmed==='boolean')
    out.inspirationArmed=patch.inspirationArmed;
  if(typeof patch.color==='string'&&/^#[0-9a-fA-F]{6}$/.test(patch.color))
    out.color=patch.color;
  if(patch.attrs&&typeof patch.attrs==='object'){out.attrs={};
    ATTRS.forEach(a=>{const n=num(patch.attrs[a],1,30);
      if(n!==undefined)out.attrs[a]=Math.round(n)});
    if(!Object.keys(out.attrs).length)delete out.attrs}
  if(patch.saves&&typeof patch.saves==='object'){out.saves={};
    const clsKeySaves=classKeyOfChar(c);
    const classSaves=clsKeySaves?CLASS_PROFICIENCIES[clsKeySaves].saves:null;
    ATTRS.forEach(a=>{if(typeof patch.saves[a]!=='boolean')return;
      const want=patch.saves[a],cur=!!(c&&c.saves&&c.saves[a]);
      if(want===cur)return;
      if(classSaves&&want!==cur){
        // Resistência é da classe: jogador não liga fora da classe nem
        // desliga a da classe. Exceção já concedida pelo mestre pode sair.
        if(want&&!classSaves.includes(a)){
          warnings.push('resistência de '+a+' recusada — não é da classe');
          return}
        if(!want&&classSaves.includes(a)){
          warnings.push('resistência de '+a+' mantida — é da classe');
          return}}
      out.saves[a]=want});
    if(!Object.keys(out.saves).length)delete out.saves}
  if(!bgDerived&&patch.skills&&typeof patch.skills==='object'){
    const wanted={};
    SKILLS.forEach(sk=>{const n=num(patch.skills[sk[0]],0,2);
      if(n!==undefined)wanted[sk[0]]=Math.round(n)});
    if(Object.keys(wanted).length){
      // Valida o RESULTADO contra a regra da classe/raça. Violação nova
      // (fora da lista, acima da quantidade, ★ sem direito) é recusada
      // só na perícia mexida; o que o mestre já concedeu fica (grandfather).
      const clsKey=classKeyOfChar(c),raceKey=raceKeyOfChar(c);
      const before={};SKILLS.forEach(sk=>before[sk[0]]=skillProfLevel(c,sk[0]));
      const candidate={...before,...wanted};
      const clean=sanitizeSkillProficiencies(clsKey,raceKey,candidate,
        c&&c.level,backgroundFixedSkills(c));
      const expAllow=expertiseAllowance(clsKey,c&&c.level);
      const expBefore=Object.values(before).filter(v=>v>=2).length;
      const expCandidate=Object.values(candidate).filter(v=>v>=2).length;
      out.skills={};
      const bgFixed=backgroundFixedSkills(c);
      Object.keys(wanted).forEach(k=>{
        const cur=before[k],want=wanted[k];
        let allowed=want;
        // Perícia do antecedente não sai pelo patch de perícias:
        // só trocando/removendo o antecedente (validado acima).
        if(bgFixed.includes(k)&&want<1&&cur>=1)allowed=cur;
        if(want>cur&&clean.skills[k]<want)allowed=Math.max(cur,clean.skills[k]);
        if(want>=2&&cur<2&&expCandidate>Math.max(expAllow,expBefore))
          allowed=Math.min(allowed,1);
        if(allowed!==want)warnings.push(skillNameOf(k)
          +' recusada/ajustada — fora das proficiências permitidas da classe/raça');
        if(allowed!==cur)out.skills[k]=allowed});
      if(!Object.keys(out.skills).length)delete out.skills}}
  if(!bgDerived&&patch.coins&&typeof patch.coins==='object'){out.coins={};
    ['po','pp','pc'].forEach(m=>{const n=num(patch.coins[m],0,999999);
      if(n!==undefined)out.coins[m]=Math.round(n)});
    if(!Object.keys(out.coins).length)delete out.coins}
  if(Array.isArray(patch.attacks))
    out.attacks=patch.attacks.slice(0,30).map(sanitizeAttack);
  if(Array.isArray(patch.spells))
    out.spells=patch.spells.slice(0,60).map(sanitizeSpell);
  if(Array.isArray(patch.resources))
    out.resources=patch.resources.slice(0,20).map(sanitizeResource);
  if(Array.isArray(patch.macroBar))
    out.macroBar=sanitizeMacroBar(patch.macroBar);
  if(Array.isArray(patch.pins)&&typeof sanitizePins==='function')
    out.pins=sanitizePins(patch.pins);
  if(patch.equipment&&typeof patch.equipment==='object'
     &&typeof sanitizeEquipment==='function')
    out.equipment=sanitizeEquipment(patch.equipment);
  // ETAPA 8: itens do dono sincronizam SANEADOS pelo catálogo —
  // nome/efeito/cargas vêm do catálogo (não do cliente), sintonizados
  // no máximo 3, quantidade 0–99. Forjar item mágico não passa.
  if(Array.isArray(patch.items)
     &&typeof sanitizeItemList==='function')
    out.items=sanitizeItemList(c,patch.items);
  if(patch.spellSlots&&typeof patch.spellSlots==='object')
    out.spellSlots=sanitizeSpellSlots(patch.spellSlots);
  // ETAPA 7: pools de dados de vida e de pacto do dono sincronizam
  // (gastar dado de vida/espaço de pacto é ação do dono); totais e
  // dados são recalculados das classes — patch não forja total.
  if(Array.isArray(patch.hitDicePool)){
    const p=sanitizeHitDicePool(c,patch.hitDicePool);
    if(p)out.hitDicePool=p}
  if(patch.pactSlots&&typeof patch.pactSlots==='object'&&c.pactSlots){
    const used=num(patch.pactSlots.used,0,c.pactSlots.total);
    if(used!==undefined)out.pactSlots={level:c.pactSlots.level,
      total:c.pactSlots.total,used:Math.round(used)}}
  if(patch.spellcasting&&typeof patch.spellcasting==='object')
    out.spellcasting=sanitizeSpellcasting(patch.spellcasting);
  if((v=str(patch.concentratingOn,60))!==undefined)out.concentratingOn=v;
  if((v=num(patch.attacksPerAction,1,4))!==undefined)
    out.attacksPerAction=Math.round(v);
  if((v=num(patch.exhaustion,0,6))!==undefined)
    out.exhaustion=Math.round(v);
  if(Array.isArray(patch.conditions))
    out.conditions=[...new Set(patch.conditions
      .filter(k=>CONDITION_KEYS.includes(k)))];
  if(!bgDerived&&(v=str(patch.traits,1200))!==undefined)out.traits=v;
  if(!bgDerived&&(v=str(patch.inventory,1200))!==undefined)
    out.inventory=v;
  if(typeof patch.img==='string'&&patch.img.length<250000
     &&(patch.img.startsWith('data:image/')
        ||/^tokens\/[a-z0-9-]+\.webp$/.test(patch.img)))out.img=patch.img;
  if(typeof patch.imgOff==='boolean')out.imgOff=patch.imgOff;
  if(bgDerived)Object.assign(out,bgDerived);
  return out}
// === ETAPA 3: ATAQUES/MAGIAS/ALCANCE/ÁREA/COMPÊNDIO/DESCANSOS/MORTE (lógica pura) ===
// Distância entre tokens: na GRADE, borda a borda entre os espaços
// ocupados (tokenGridDistanceCells × metrosPorQuadrado da cena) —
// adjacente, inclusive diagonal e encostado em criatura Grande,
// vale 1,5 m. É o valor usado na tela, no chat e no alcance.
const SPELL_EFFECTS=['ataque','resistencia','dano','cura','utilidade'];
const SPELL_EFFECT_LABELS={ataque:'Ataque mágico',resistencia:'Teste de resistência',
  dano:'Dano direto',cura:'Cura',utilidade:'Utilidade'};
const AREA_TYPES=['','circulo','cone','linha','cubo'];
const AREA_LABELS={'':'Sem área',circulo:'Círculo (raio)',cone:'Cone',linha:'Linha',cubo:'Cubo'};
function sanitizeAttack(a){if(!a||typeof a!=='object')a={};
  const num=(v,d,min,max)=>isFinite(+v)?Math.max(min,Math.min(max,+v)):d;
  return{id:typeof a.id==='string'&&a.id?a.id:uid(),
    name:String(a.name||'Ataque').slice(0,60),
    bonus:Math.round(num(a.bonus,0,-10,30)),
    dmgFormula:String(a.dmgFormula||'1d6').slice(0,30),
    dmgType:String(a.dmgType||'').slice(0,30),
    rangeM:num(a.rangeM,1.5,0,300),
    props:String(a.props||'').slice(0,80),
    // Arma do catálogo (anim12): bônus/dano são SEMPRE recalculados
    // dos atributos atuais — o valor salvo é ignorado. Editar
    // bônus/dano na mão na ficha desvincula (customAtk=true).
    weaponRef:typeof a.weaponRef==='string'?a.weaponRef.slice(0,40):'',
    customAtk:!!a.customAtk,
    // ARMAS PADRONIZADAS (item 3 refinado): ataque GERADO
    // automaticamente porque a arma está no personagem
    // (ensureWeaponAttacks). Se a arma sair e o ataque não foi
    // editado à mão, ele some junto; editado (customAtk) fica.
    autoWeapon:!!a.autoWeapon,
    // 3B: ícone desenhado do ataque (chave de ICON_SVGS, js/05);
    // vazio = ícone da arma (weaponRef) ou ⚔️.
    icon:typeof a.icon==='string'?a.icon.slice(0,24):'',
    // Item 3 (migração): ataque livre que ganhou weaponRef por
    // casamento de nome na migração, mas cujos números foram
    // escritos à mão (ex.: arma do pacto com CAR) — o vínculo
    // vale p/ munição/duas armas, mas o recalcWeaponAttacks NÃO
    // sobrescreve bônus/dano dele.
    noRecalc:!!a.noRecalc,
    // ETAPA 8: arma mágica de item (espada +1...): o bônus soma no
    // acerto E no dano em recalcWeaponAttacks; itemId liga o ataque
    // ao item equipado (desequipar remove o ataque).
    magicBonus:Math.round(num(a.magicBonus,0,0,3)),
    itemId:typeof a.itemId==='string'?a.itemId.slice(0,60):''}}
function sanitizeSpell(s){if(!s||typeof s!=='object')s={};
  const num=(v,d,min,max)=>isFinite(+v)?Math.max(min,Math.min(max,+v)):d;
  const effect=SPELL_EFFECTS.includes(s.effect)?s.effect:'utilidade';
  return{id:typeof s.id==='string'&&s.id?s.id:uid(),
    name:String(s.name||'Magia').slice(0,60),
    level:Math.round(num(s.level,0,0,9)),
    school:String(s.school||'').slice(0,30),
    rangeKind:['m','toque','pessoal'].includes(s.rangeKind)?s.rangeKind:'m',
    rangeM:num(s.rangeM,18,0,300),
    duration:String(s.duration||'Instantânea').slice(0,40),
    concentration:!!s.concentration,
    components:String(s.components||'V, S').slice(0,30),
    effect,
    saveAttr:ATTRS.includes(s.saveAttr)?s.saveAttr:'DES',
    dmgFormula:String(s.dmgFormula||'').slice(0,30),
    dmgType:String(s.dmgType||'').slice(0,30),
    addMod:!!s.addMod,
    areaType:AREA_TYPES.includes(s.areaType)?s.areaType:'',
    areaSizeM:num(s.areaSizeM,0,0,200),
    areaWidthM:num(s.areaWidthM,1.5,0.5,30),
    upcastFormula:String(s.upcastFormula||'').slice(0,30),
    halfOnSave:s.halfOnSave!==false,
    targetsMax:Math.round(num(s.targetsMax,1,1,12)),
    targetsUpcast:Math.round(num(s.targetsUpcast,0,0,4)),
    applyCondition:CONDITION_KEYS.includes(s.applyCondition)
      ?s.applyCondition:'',
    castTime:String(s.castTime||'1 ação').slice(0,30),
    // ETAPA 5: parte do compêndio marca o ritual só no texto
    // ("(ritual)" na descrição) — a marca vira campo de verdade
    // aqui. "(ritual não)" NÃO casa (exige o fecha-parêntese).
    ritual:!!s.ritual||/\(ritual\)/.test(String(s.desc||'')),
    classes:Array.isArray(s.classes)?s.classes.filter(x=>typeof x==='string').slice(0,8):[],
    desc:String(s.desc||'').slice(0,220),
    invocation:String(s.invocation||'').slice(0,40),
    invocationFree:!!s.invocationFree,
    invocationResource:String(s.invocationResource||'').slice(0,60),
    invocationWarlock:!!s.invocationWarlock,
    // ETAPA 5: origem em talento (Iniciado em Magia, Toque Feérico...)
    // e magias do livro de rituais, que SÓ podem ser conjuradas como
    // ritual (Conjurador de Rituais).
    featSource:String(s.featSource||'').slice(0,40),
    ritualOnly:!!s.ritualOnly,
    // ETAPA 8: magia vinda de ITEM (pergaminho/varinha): conjura
    // sem espaço (invocationFree) e consome o item/carga no gasto
    // (consumeItemCast). Pergaminho traz a CD/acerto dele.
    itemCast:['scroll','wand'].includes(s.itemCast)?s.itemCast:'',
    itemId:typeof s.itemId==='string'?s.itemId.slice(0,60):'',
    dcOverride:Math.round(num(s.dcOverride,0,0,30)),
    atkOverride:Math.round(num(s.atkOverride,0,-5,20))}}
function sanitizeResource(r){if(!r||typeof r!=='object')r={};
  const total=Math.max(0,Math.min(99,Math.round(+r.total||0)));
  return{id:typeof r.id==='string'&&r.id?r.id:uid(),
    name:String(r.name||'Recurso').slice(0,50),total,
    used:Math.max(0,Math.min(99,Math.round(+r.used||0))),
    recharge:r.recharge==='longo'?'longo':'curto'}}
// Barra de macros (hotbar estilo Foundry): 10 slots no personagem.
// null = nunca configurou (mostra os atalhos classicos como sugestao).
const MACRO_SLOT_COUNT=10;
const MACRO_KINDS=['attack','spell','skill','save','attr','init','action','resource','roll'];
function sanitizeMacroEntry(m){
  if(!m||typeof m!=='object'||!MACRO_KINDS.includes(m.kind))return null;
  const out={kind:m.kind,ref:String(m.ref||'').slice(0,60)};
  if(m.kind==='roll'){out.label=String(m.label||'Rolagem').slice(0,40);
    out.formula=String(m.formula||'1d20').slice(0,30);out.ref=''}
  if(m.kind==='spell'&&isFinite(+m.slotLevel))
    out.slotLevel=Math.max(0,Math.min(9,Math.round(+m.slotLevel)));
  if(m.kind!=='roll'&&!out.ref)return null;
  return out}
function sanitizeMacroBar(bar){
  if(!Array.isArray(bar))return null;
  const out=Array.from({length:MACRO_SLOT_COUNT},(_,i)=>
    sanitizeMacroEntry(bar[i]));
  return out}
function defaultMacroSlots(){
  const presets=[['🎲 d20','1d20'],['⚔️ Ataque','1d20+5'],
    ['🗡️ Dano','1d8+3'],['🏹 Dano arco','1d8+3'],
    ['✨ Cura','1d8+3'],['🎯 Vantagem','1d20adv']];
  return Array.from({length:MACRO_SLOT_COUNT},(_,i)=>presets[i]
    ?{kind:'roll',ref:'',label:presets[i][0],formula:presets[i][1]}:null)}
function sanitizeSpellSlots(slots){const out={};
  for(let lv=1;lv<=9;lv++){const s=(slots&&slots[lv])||(slots&&slots[String(lv)])||{};
    out[lv]={total:Math.max(0,Math.min(20,Math.round(+s.total||0))),
      used:Math.max(0,Math.min(30,Math.round(+s.used||0)))}}return out}
function sanitizeSpellcasting(sc){sc=sc&&typeof sc==='object'?sc:{};
  return{attr:['INT','SAB','CAR'].includes(sc.attr)?sc.attr:'INT',
    dcAdjust:Math.max(-10,Math.min(10,Math.round(+sc.dcAdjust||0))),
    atkAdjust:Math.max(-10,Math.min(10,Math.round(+sc.atkAdjust||0)))}}
// Migração etapa 3: ataques/magias/espaços/concentração/morte/recursos.
function migrateCharStage3(c){if(!c||typeof c!=='object')return c;
  c.attacks=Array.isArray(c.attacks)?c.attacks.map(sanitizeAttack):[];
  if(!(c.attacksPerAction>=1))c.attacksPerAction=1;
  c.attacksPerAction=Math.max(1,Math.min(4,Math.round(c.attacksPerAction)));
  {const forMod=modOf((typeof effAttr==='function')
     ?effAttr(c,'FOR'):((c.attrs||{}).FOR));
   // Monge (anim12): o desarmado É a Artes Marciais — dado por nível
   // (d4/d6/d8/d10) e pode usar DES em vez de FOR (usa o maior mod.).
   const isMonk=(typeof classKeyOfChar==='function'
     &&classKeyOfChar(c)==='monge');
   const lvU=Math.max(1,Math.min(20,+c.level||1));
   const maMod=isMonk?Math.max(forMod,modOf((typeof effAttr==='function')
     ?effAttr(c,'DES'):((c.attrs||{}).DES))):forMod;
   const maDie=lvU>=17?'1d10':lvU>=11?'1d8':lvU>=5?'1d6':'1d4';
   // 🥊 Brigão de Taverna (etapa5): desarmado dele causa 1d4 + FOR
   // (monge continua com o dado de Artes Marciais, que é maior).
   const isBrawler=!isMonk&&(c.feats||[]).includes('Brigão de Taverna');
   const unarmed=sanitizeAttack({id:'desarmado',name:'Ataque desarmado',
     bonus:charProfBonus(c)+(isMonk?maMod:forMod),
     dmgFormula:isMonk?maDie+(maMod>0?'+'+maMod:maMod<0?String(maMod):'')
       :isBrawler?'1d4'+(forMod>0?'+'+forMod:forMod<0?String(forMod):'')
       :(forMod>0?'1+'+forMod:forMod<0?'1'+forMod:'1'),
     dmgType:'contundente',rangeM:1.5,
     props:isMonk?'artes marciais do monge — sempre disponível'
       :isBrawler?'brigão de taverna (1d4) — sempre disponível'
       :'ataque básico — sempre disponível'});
   const ix=c.attacks.findIndex(a=>a.id==='desarmado');
   if(ix>=0)c.attacks[ix]=unarmed;else c.attacks.push(unarmed)}
  // 📌 Fixados na barra de ações (anim12): lista ordenada salva na
  // ficha. undefined = personagem antigo → nasce com os padrões da
  // classe; [] = o dono desafixou tudo (respeita, não re-semeia).
  if(!Array.isArray(c.pins)){
    c.pins=(typeof defaultPinsFor==='function')?defaultPinsFor(c):[]}
  else if(typeof sanitizePins==='function')c.pins=sanitizePins(c.pins);
  // ETAPA 8: itens estruturados saneados + derivados de item
  // (ataques de armas mágicas, voo das botas, PV da CON efetiva,
  // magias de pergaminho/varinha) ANTES dos recalcs de CA/ataque.
  if(!Array.isArray(c.items))c.items=[];
  else if(typeof sanitizeItemList==='function')
    c.items=sanitizeItemList(c,c.items);
  if(typeof ensureItemSpells==='function')ensureItemSpells(c);
  if(typeof recalcItemEffects==='function')recalcItemEffects(c);
  // CA e ataques derivados (anim12): CA recalcula de armadura/
  // escudo/atributos (Defesa sem Armadura inclusa) e ataques de
  // arma recalculam bônus/dano dos atributos — nunca valor fixo.
  if(typeof recalcDerivedAC==='function')recalcDerivedAC(c);
  if(typeof recalcWeaponAttacks==='function')recalcWeaponAttacks(c);
  c.spells=Array.isArray(c.spells)?c.spells.map(sanitizeSpell):[];
  // Ficha salva antes dos campos de alvo: completa do compêndio pelo nome
  // (era a causa da Bênção conjurar sem seleção em mesa antiga).
  if(typeof COMPENDIUM_SPELLS!=='undefined')c.spells.forEach(sp=>{
    const base=COMPENDIUM_SPELLS.find(x=>x.name===sp.name);if(!base)return;
    if((+base.targetsMax||1)>(+sp.targetsMax||1))sp.targetsMax=base.targetsMax;
    if((+base.targetsUpcast||0)>(+sp.targetsUpcast||0))
      sp.targetsUpcast=base.targetsUpcast;
    if(!sp.applyCondition&&base.applyCondition)
      sp.applyCondition=base.applyCondition});
  c.spellcasting=sanitizeSpellcasting(c.spellcasting);
  c.spellSlots=sanitizeSpellSlots(c.spellSlots);
  if(typeof c.concentratingOn!=='string')c.concentratingOn='';
  if(!c.deathSaves||typeof c.deathSaves!=='object')c.deathSaves={};
  c.deathSaves={success:Math.max(0,Math.min(3,Math.round(+c.deathSaves.success||0))),
    fail:Math.max(0,Math.min(3,Math.round(+c.deathSaves.fail||0))),
    stable:!!c.deathSaves.stable,dead:!!c.deathSaves.dead};
  c.resources=Array.isArray(c.resources)?c.resources.map(sanitizeResource):[];
  c.macroBar=sanitizeMacroBar(c.macroBar);
  c.activeEffects=Array.isArray(c.activeEffects)
    ?c.activeEffects.map(sanitizeActiveEffect).slice(0,40):[];
  return c}
function castingMod(c){const at=sanitizeSpellcasting(c.spellcasting).attr;
  // ETAPA 8: atributo de conjuração EFETIVO (Tiara do Intelecto
  // muda a CD/ataque mágico de quem conjura com INT etc.).
  return modOf((typeof effAttr==='function')?effAttr(c,at):c.attrs[at])}
function spellSaveDC(c){return 8+charProfBonus(c)+castingMod(c)
  +sanitizeSpellcasting(c.spellcasting).dcAdjust}
function spellAtkBonus(c){return charProfBonus(c)+castingMod(c)
  +sanitizeSpellcasting(c.spellcasting).atkAdjust}
// Fórmula de dados: termos NdM ou número, separados por +/− (ex.: 2d6+1d4+3).
function parseDiceFormula(formula){
  const f=String(formula||'').trim().toLowerCase().replace(/\s+/g,'');
  if(!f||f==='0')return{terms:[],modifier:0,valid:true,empty:true};
  const parts=f.match(/[+-]?[^+-]+/g);if(!parts)return{terms:[],modifier:0,valid:false};
  const terms=[];let modifier=0;
  for(const part of parts){const sign=part.startsWith('-')?-1:1;
    const body=part.replace(/^[+-]/,'');
    const m=body.match(/^(\d*)d(\d+)$/);
    if(m){const qty=Math.min(50,Math.max(1,+m[1]||1)),sides=+m[2];
      if(sides<2||sides>1000)return{terms:[],modifier:0,valid:false};
      terms.push({qty,sides,sign})}
    else if(/^\d+$/.test(body))modifier+=sign*(+body);
    else return{terms:[],modifier:0,valid:false}}
  return{terms,modifier,valid:true,empty:false}}
// Rola a fórmula. crit dobra os DADOS (não o modificador).
// times repete a fórmula (dano extra por nível de espaço acima).
function rollDiceFormula(formula,opts){opts=opts||{};
  const parsed=parseDiceFormula(formula);
  const die=opts.dieFn||(s=>1+Math.floor((opts.rng||Math.random)()*s));
  const times=Math.max(0,Math.round(opts.times==null?1:opts.times));
  if(!parsed.valid||times===0)
    return{valid:parsed.valid,rolls:[],modifier:0,total:0,text:String(formula||'')};
  const rolls=[];let total=parsed.modifier*times;
  for(const term of parsed.terms){
    const qty=term.qty*times*(opts.crit?2:1),values=[];
    for(let i=0;i<qty;i++){const v=die(term.sides);values.push(v);
      total+=term.sign*v}
    rolls.push({qty,sides:term.sides,sign:term.sign,values})}
  const text=rolls.map(r=>(r.sign<0?'− ':'')+r.qty+'d'+r.sides
      +' ['+r.values.join(', ')+']').join(' + ')
    +(parsed.modifier*times?((parsed.modifier*times>0?' + ':' − ')
      +Math.abs(parsed.modifier*times)):'');
  return{valid:true,rolls,modifier:parsed.modifier*times,total,text}}
function roundHalfM(m){return Math.round(m*2)/2}
function distanceCellsM(ax,ay,bx,by,metersPer){
  return roundHalfM(Math.hypot(bx-ax,by-ay)*(metersPer||1.5))}
function tokenCenterOf(t){return{x:t.x+(t.size||1)/2,y:t.y+(t.size||1)/2}}
// Espaço que o token OCUPA na grade: quadrados [x0..x1]×[y0..y1]
// a partir do canto (x,y) e do tamanho (size = quadrados por lado:
// Médio 1×1, Grande 2×2, Enorme 3×3).
function tokenCellsRect(t){const s=Math.max(1,Math.round(t.size||1));
  const x0=Math.round(t.x||0),y0=Math.round(t.y||0);
  return{x0,y0,x1:x0+s-1,y1:y0+s-1}}
// Distância na GRADE entre os espaços de dois tokens, em quadrados
// (regra 5e de grade, BORDA A BORDA): 0 = espaços sobrepostos;
// 1 = adjacentes — qualquer quadrado de um encosta (inclusive na
// diagonal) em qualquer quadrado do outro; 2 = um quadrado vazio
// entre eles, e assim por diante. Vale p/ qualquer tamanho: uma
// criatura Grande colada num Médio está a 1 quadrado (1,5 m),
// mesmo com o CENTRO dela longe — medir pelo centro fazia o
// Bugbear encostado na Mantícora parecer fora de alcance.
function tokenGridDistanceCells(a,b){const ra=tokenCellsRect(a),
  rb=tokenCellsRect(b);
  const gx=Math.max(0,ra.x0-rb.x1,rb.x0-ra.x1);
  const gy=Math.max(0,ra.y0-rb.y1,rb.y0-ra.y1);
  return Math.max(gx,gy)}
function tokenDistanceM(a,b,metersPer){const mp=metersPer||1.5;
  const flat=tokenGridDistanceCells(a,b)*mp;
  const dAlt=tokenAltitudeM(a)-tokenAltitudeM(b);
  // Com alguém voando, a distância vira 3D: corpo a corpo (1,5 m) não
  // alcança quem está a +9 m, mas flecha/magia de alcance longo sim.
  return dAlt?roundHalfM(Math.hypot(flat,dAlt)):flat}
function fmtM(m){return String(Math.round(m*10)/10).replace('.',',')+'m'}
// Linha de visão: segmento centro→centro cruzado por parede/porta fechada.
function hasLineOfSight(ax,ay,bx,by,walls){
  if(ax===bx&&ay===by)return true;
  return !(walls||[]).filter(wallBlocksVision)
    .some(w=>segmentsCross(ax,ay,bx,by,w.x1,w.y1,w.x2,w.y2))}
// Checagem de alcance. Toque = adjacente (até 1,5 m ou 1 quadrado).
function checkReach(o){const blocked=[];
  let eff=o.rangeM;
  if(o.rangeKind==='toque')eff=Math.max(1.5,o.metersPer||1.5);
  else if(o.rangeKind==='pessoal')eff=0;
  if(o.rangeKind!=='pessoal'&&o.distanceM>eff+1e-9)
    blocked.push('range');
  if(o.los===false)blocked.push('los');
  return{ok:!blocked.length,blocked,effectiveRangeM:eff,distanceM:o.distanceM}}
// Área: coordenadas em quadrados; tamanhos em metros.
// circulo: centro = mouse, tamanho = RAIO. cubo: lado, centrado no mouse
// (eixos da grade). cone: origem no conjurador, comprimento = tamanho,
// largura na ponta = comprimento. linha: origem no conjurador,
// comprimento = tamanho, largura configurável (padrão 1,5 m).
function pointInArea(px,py,area){const mp=area.metersPer||1.5;
  const size=area.sizeM||0;if(size<=0)return false;
  if(area.type==='circulo')
    return Math.hypot(px-area.center.x,py-area.center.y)*mp<=size+1e-9;
  if(area.type==='cubo')
    return Math.abs(px-area.center.x)*mp<=size/2+1e-9
      &&Math.abs(py-area.center.y)*mp<=size/2+1e-9;
  if(area.type==='cone'||area.type==='linha'){
    const dx=(px-area.origin.x)*mp,dy=(py-area.origin.y)*mp;
    const dist=Math.hypot(dx,dy);if(dist<1e-9)return false; // origem fora
    const ux=Math.cos(area.angle||0),uy=Math.sin(area.angle||0);
    const along=dx*ux+dy*uy,perp=Math.abs(-dx*uy+dy*ux);
    if(area.type==='linha')
      return along>0&&along<=size+1e-9&&perp<=(area.widthM||1.5)/2+1e-9;
    return dist<=size+1e-9&&along>0&&perp<=along*0.5+1e-9}
  return false}
function tokensInArea(tokens,area,excludeId){
  return (tokens||[]).filter(t=>t.id!==excludeId)
    .filter(t=>{const c=tokenCenterOf(t);return pointInArea(c.x,c.y,area)})}
// Testes de morte (personagem de jogador a 0 PV).
function resetDeathSaves(c){c.deathSaves={success:0,fail:0,stable:false,dead:false};
  return c.deathSaves}
function applyDeathSaveRoll(c,roll){migrateCharStage3(c);
  const ds=c.deathSaves;
  if(ds.dead)return{outcome:'dead',ds};
  if(ds.stable)return{outcome:'stable',ds};
  if(roll===20){c.hp=1;resetDeathSaves(c);return{outcome:'revived',ds:c.deathSaves}}
  if(roll===1)ds.fail=Math.min(3,ds.fail+2);
  else if(roll>=10)ds.success=Math.min(3,ds.success+1);
  else ds.fail=Math.min(3,ds.fail+1);
  if(ds.fail>=3){ds.dead=true;ds.stable=false;return{outcome:'dead',ds}}
  if(ds.success>=3){ds.stable=true;return{outcome:'stable',ds}}
  return{outcome:roll>=10?'success':'fail',ds}}
// Dano sofrido já a 0 PV: 1 falha (crítico = 2).
function recordDamageAtZero(c,amount,crit){migrateCharStage3(c);
  if(!(amount>0)||c.deathSaves.dead)return{outcome:'none',ds:c.deathSaves};
  c.deathSaves.stable=false;
  c.deathSaves.fail=Math.min(3,c.deathSaves.fail+(crit?2:1));
  if(c.deathSaves.fail>=3){c.deathSaves.dead=true;
    return{outcome:'dead',ds:c.deathSaves}}
  return{outcome:'fail',ds:c.deathSaves}}
function concentrationDC(amount){return Math.max(10,Math.floor((+amount||0)/2))}
// Descansos. Curto: recursos de descanso curto voltam (dados de vida são
// gastos pelo botão próprio). Longo: PV cheio, temporário zera, espaços
// voltam, metade dos dados de vida (mín. 1) volta, inspiração mantém,
// testes de morte zeram, concentração encerra.
function shortRestChar(c){migrateCharStage3(c);const restored=[];
  c.resources.forEach(r=>{if(r.recharge==='curto'&&r.used>0){
    r.used=0;restored.push(r.name)}});
  // ETAPA 7: Magia de Pacto volta TODA no descanso curto (PHB) —
  // pool separado (multiclasse) ou embutido em spellSlots (bruxo
  // puro). Antes da etapa 7 o embutido só voltava no descanso longo.
  if(classLevelOf(c,'bruxo')>0){
    if(pactSeparate(c)){
      if(c.pactSlots&&c.pactSlots.used>0){c.pactSlots.used=0;
        restored.push('Magia de Pacto')}}
    else if(typeof WARLOCK_PACT!=='undefined'){
      const blv=classLevelOf(c,'bruxo');
      const sl=WARLOCK_PACT[Math.min(20,blv)-1][1];
      const s2=c.spellSlots&&c.spellSlots[sl];
      if(s2&&s2.used>0){s2.used=0;restored.push('Magia de Pacto')}
      if(c.pactSlots)c.pactSlots.used=0}}
  // 🔥 Fúria Implacável (etapa2): a CD do teste zera a cada descanso.
  c.relentlessUses=0;c.songRestUsed=false;
  // 😈 Resistência Ínfera (etapa4): descansou = pode TROCAR o tipo.
  c.fiendResistLocked=false;
  // ETAPA 5: marcas de talento que voltam em qualquer descanso
  // (kit do Curandeiro 1×/descanso por alvo; PV temp do Líder
  // Inspirador pode ser renovado após descanso curto/longo).
  c.healerKitFed=false;c.inspiredByLeader=false;
  // 🌿 Recuperação Natural (ETAPA 4 RODADA 2 — Druida da Terra
  // nv 2+): 1×/dia, no descanso curto, recupera espaços de magia
  // cujos níveis somem até metade do nível de druida (arred. p/
  // cima), nenhum de 6º+. Recupera os MENORES níveis primeiro.
  // A flag zera no descanso longo (abaixo).
  let naturalRecovery=null;
  if(!c.naturalRecoveryUsed&&typeof classKeyOfChar==='function'
     &&classLevelOf(c,'druida')>=2
     &&subclassKeyOfClass(c,'druida')==='terra'&&c.spellSlots){
    let budget=Math.ceil(classLevelOf(c,'druida')/2);const got=[];
    for(let lv=1;lv<=5&&budget>=lv;lv++){
      const s=c.spellSlots[lv];
      while(s&&s.used>0&&budget>=lv){s.used--;budget-=lv;got.push(lv)}}
    if(got.length){c.naturalRecoveryUsed=true;
      naturalRecovery={slots:got};
      restored.push('Recuperação Natural (espaços de nível '
        +got.join(', ')+')')}}
  return{restored,naturalRecovery}}
function longRestChar(c){migrateCharStage3(c);
  c.naturalRecoveryUsed=false;
  c.relentlessUses=0;c.songRestUsed=false;c.lastSaveRoll=null;
  c.fiendResistLocked=false;
  // ETAPA 5: idem descanso curto + agrado do Chef (1×/descanso longo).
  c.healerKitFed=false;c.inspiredByLeader=false;c.chefTreatUsed=false;
  const diceBack=Math.max(1,Math.floor((c.level||1)/2));
  c.hp=effectiveHpMax(c);c.hpTemp=0;
  // ✨ Espaços temporários da Fonte de Magia somem no descanso
  // longo (anim12): o total volta ao da tabela antes de zerar usos.
  if(c.sorceryTempSlots&&c.spellSlots){
    Object.entries(c.sorceryTempSlots).forEach(([lv,n])=>{
      if(c.spellSlots[lv])
        c.spellSlots[lv].total=Math.max(0,c.spellSlots[lv].total-n)});
    c.sorceryTempSlots={}}
  Object.keys(c.spellSlots).forEach(lv=>c.spellSlots[lv].used=0);
  if(c.pactSlots)c.pactSlots.used=0;
  // ETAPA 7: os dados de vida voltam POR CLASSE (metade do total
  // de dados, mín. 1), distribuídos pelos pools na ordem das
  // classes; o espelho hitDiceLeft é a soma.
  if(Array.isArray(c.hitDicePool)&&c.hitDicePool.length){
    let back=diceBack;
    c.hitDicePool.forEach(p=>{const add=Math.min(back,
      p.total-p.left);if(add>0){p.left+=add;back-=add}});
    c.hitDiceLeft=c.hitDicePool.reduce((n,p)=>n+p.left,0)}
  else c.hitDiceLeft=Math.min(c.level||1,(c.hitDiceLeft||0)+diceBack);
  resetDeathSaves(c);c.concentratingOn='';
  const restored=[];
  c.resources.forEach(r=>{if(r.used>0){r.used=0;restored.push(r.name)}});
  // ETAPA 8: amanhecer — varinhas recuperam 1d6+1 cargas e a
  // Pérola do Poder volta (o descanso longo É o amanhecer aqui).
  if(typeof dawnItemReset==='function')dawnItemReset(c,restored);
  // 🔮 Presságio (ETAPA 4 RODADA 2 — Mago da Adivinhação nv 2+):
  // rola os dados de presságio no descanso longo (2; 3 no nv 14).
  // Os valores ficam guardados e o botão Presságio entrega um
  // deles a uma criatura visível; a próxima jogada de ataque,
  // resistência ou teste DELA usa o valor no lugar da rolagem.
  if(typeof classKeyOfChar==='function'&&classKeyOfChar(c)==='mago'
     &&c.subclass==='adivinhacao'&&(+c.level||1)>=2){
    const n=(+c.level||1)>=14?3:2;c.portentDice=[];
    for(let i=0;i<n;i++)c.portentDice.push(1+Math.floor(Math.random()*20));
    restored.push('Dados de Presságio: '+c.portentDice.join(', '))}
  return{diceBack,restored}}

// === COMPÊNDIO SRD embutido (dados mecânicos resumidos, texto próprio) ===
const COMPENDIUM_SPELLS=[
 {name:'Raio de Fogo',castTime:'1 ação',level:0,school:'Evocação',rangeKind:'m',rangeM:36,duration:'Instantânea',components:'V, S',effect:'ataque',dmgFormula:'1d10',dmgType:'fogo',desc:'Raio de fogo contra um alvo; incendeia objetos inflamáveis. Dano sobe nos níveis 5/11/17.'},
 {name:'Luz',castTime:'1 ação',level:0,school:'Evocação',rangeKind:'toque',duration:'1 hora',components:'V, M',effect:'utilidade',desc:'Objeto tocado brilha: luz clara 6 m + penumbra 6 m (acende a tocha do token).'},
 {name:'Mãos Mágicas',castTime:'1 ação',level:0,school:'Conjuração',rangeKind:'m',rangeM:9,duration:'1 minuto',components:'V, S',effect:'utilidade',desc:'Mão espectral manipula objetos leves a distância.'},
 {name:'Orientação',castTime:'1 ação',level:0,school:'Adivinhação',rangeKind:'toque',duration:'1 minuto',concentration:true,components:'V, S',effect:'utilidade',targetsMax:1,desc:'Alvo soma 1d4 a um teste de atributo à escolha.'},
 {name:'Chama Sagrada',castTime:'1 ação',level:0,school:'Evocação',rangeKind:'m',rangeM:18,duration:'Instantânea',components:'V, S',effect:'resistencia',saveAttr:'DES',dmgFormula:'1d8',dmgType:'radiante',halfOnSave:false,desc:'Chama radiante desce sobre o alvo; cobertura não ajuda. Dano sobe nos níveis 5/11/17.'},
 {name:'Rajada Mística',castTime:'1 ação',level:0,school:'Evocação',rangeKind:'m',rangeM:36,duration:'Instantânea',components:'V, S',effect:'ataque',dmgFormula:'1d10',dmgType:'força',desc:'Feixe de energia crepitante. Feixes extras nos níveis 5/11/17.'},
 {name:'Míssil Mágico',castTime:'1 ação',level:1,school:'Evocação',rangeKind:'m',rangeM:36,duration:'Instantânea',components:'V, S',effect:'dano',dmgFormula:'3d4+3',dmgType:'força',upcastFormula:'1d4+1',desc:'Três dardos de força que acertam automaticamente (some os alvos como quiser).'},
 {name:'Escudo Arcano',castTime:'1 reação',level:1,school:'Abjuração',rangeKind:'pessoal',duration:'1 rodada',components:'V, S',effect:'utilidade',desc:'Reação: +5 na CA até o início do próximo turno e bloqueia Míssil Mágico.'},
 {name:'Curar Ferimentos',castTime:'1 ação',level:1,school:'Evocação',rangeKind:'toque',duration:'Instantânea',components:'V, S',effect:'cura',dmgFormula:'1d8',addMod:true,upcastFormula:'1d8',desc:'Cura 1d8 + modificador de conjuração em criatura tocada.'},
 {name:'Palavra de Cura',castTime:'1 ação bônus',level:1,school:'Evocação',rangeKind:'m',rangeM:18,duration:'Instantânea',components:'V',effect:'cura',dmgFormula:'1d4',addMod:true,upcastFormula:'1d4',desc:'Ação bônus: cura 1d4 + modificador de conjuração a distância.'},
 {name:'Sono',castTime:'1 ação',level:1,school:'Encantamento',rangeKind:'m',rangeM:27,duration:'1 minuto',components:'V, S, M',effect:'utilidade',areaType:'circulo',areaSizeM:6,upcastFormula:'',desc:'Área de 6 m de raio: criaturas caem no sono até somar 5d8 PV (começando pelas de menos PV).'},
 {name:'Armadura de Mago',castTime:'1 ação',level:1,school:'Abjuração',rangeKind:'toque',duration:'8 horas',components:'V, S, M',effect:'utilidade',desc:'Alvo sem armadura fica com CA base 13 + modificador de DES.'},
 {name:'Detectar Magia',castTime:'1 ação',level:1,school:'Adivinhação',rangeKind:'pessoal',duration:'10 minutos',concentration:true,components:'V, S',effect:'utilidade',ritual:true,desc:'Percebe presença de magia a até 9 m e pode identificar a escola (ritual).'},
 {name:'Bênção',castTime:'1 ação',level:1,school:'Encantamento',rangeKind:'m',rangeM:9,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'utilidade',targetsMax:3,targetsUpcast:1,desc:'Até 3 aliados somam 1d4 em ataques e testes de resistência (+1 alvo por nível acima).'},
 {name:'Passo Nebuloso',castTime:'1 ação bônus',level:2,school:'Conjuração',rangeKind:'pessoal',duration:'Instantânea',components:'V',effect:'utilidade',desc:'Ação bônus: teleporta até 9 m para espaço visível desocupado.'},
 {name:'Invisibilidade',castTime:'1 ação',level:2,school:'Ilusão',rangeKind:'toque',duration:'1 hora',concentration:true,components:'V, S, M',effect:'utilidade',targetsMax:1,targetsUpcast:1,desc:'Alvo fica invisível até atacar, conjurar ou a concentração acabar.'},
 {name:'Teia',castTime:'1 ação',level:2,school:'Conjuração',rangeKind:'m',rangeM:18,duration:'1 hora',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'DES',dmgFormula:'0',areaType:'cubo',areaSizeM:6,halfOnSave:false,desc:'Cubo de 6 m de teias pegajosas: quem falhar na resistência de DES fica restringido.'},
 {name:'Esfera Flamejante',castTime:'1 ação',level:2,school:'Conjuração',rangeKind:'m',rangeM:18,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'DES',dmgFormula:'2d6',dmgType:'fogo',areaType:'circulo',areaSizeM:1.5,upcastFormula:'1d6',desc:'Esfera de fogo rolante; criaturas no caminho testam DES ou sofrem o dano.'},
 {name:'Bola de Fogo',castTime:'1 ação',level:3,school:'Evocação',rangeKind:'m',rangeM:45,duration:'Instantânea',components:'V, S, M',effect:'resistencia',saveAttr:'DES',dmgFormula:'8d6',dmgType:'fogo',areaType:'circulo',areaSizeM:6,upcastFormula:'1d6',desc:'Explosão de chamas em raio de 6 m; incendeia o que for inflamável.'},
 {name:'Relâmpago',castTime:'1 ação',level:3,school:'Evocação',rangeKind:'pessoal',duration:'Instantânea',components:'V, S, M',effect:'resistencia',saveAttr:'DES',dmgFormula:'8d6',dmgType:'elétrico',areaType:'linha',areaSizeM:30,areaWidthM:1.5,upcastFormula:'1d6',desc:'Linha de relâmpago de 30 m a partir do conjurador.'},
 // --- Expansão do compêndio (dados mecânicos resumidos, texto próprio) ---
 {name:'Taumaturgia',castTime:'1 ação',level:0,school:'Transmutação',rangeKind:'m',rangeM:9,duration:'Até 1 minuto',components:'V',effect:'utilidade',desc:'Efeitos menores de voz, tremor, chamas e portas — truque de clérigo/tiefling.'},
 {name:'Consertar',castTime:'1 minuto',level:0,school:'Transmutação',rangeKind:'toque',duration:'Instantânea',components:'V, S, M',effect:'utilidade',desc:'Repara uma quebra ou rasgo pequeno num objeto tocado.'},
 {name:'Prestidigitação',castTime:'1 ação',level:0,school:'Transmutação',rangeKind:'m',rangeM:3,duration:'Até 1 hora',components:'V, S',effect:'utilidade',desc:'Truques menores: acender/apagar vela, limpar/sujar, esfriar/esquentar, criar bugiganga ilusória.'},
 {name:'Ilusão Menor',castTime:'1 ação',level:0,school:'Ilusão',rangeKind:'m',rangeM:9,duration:'1 minuto',components:'S, M',effect:'utilidade',desc:'Cria um som ou imagem pequena ilusória; investigação revela a ilusão.'},
 {name:'Toque Gélido',castTime:'1 ação',level:0,school:'Necromancia',rangeKind:'m',rangeM:36,duration:'1 rodada',components:'V, S',effect:'ataque',dmgFormula:'1d8',dmgType:'necrótico',desc:'Mão esquelética gélida: o alvo não recupera PV até o seu próximo turno. Dano sobe nos níveis 5/11/17.'},
 {name:'Druidismo',castTime:'1 ação',level:0,school:'Transmutação',rangeKind:'m',rangeM:9,duration:'Instantânea',components:'V, S',effect:'utilidade',desc:'Efeitos menores da natureza e previsão do tempo do dia.'},
 {name:'Produzir Chama',castTime:'1 ação',level:0,school:'Conjuração',rangeKind:'pessoal',duration:'10 minutos',components:'V, S',effect:'ataque',dmgFormula:'1d8',dmgType:'fogo',desc:'Chama na mão ilumina 3 m + 3 m de penumbra; pode arremessar até 9 m. Dano sobe nos níveis 5/11/17.'},
 {name:'Chicote de Espinhos',castTime:'1 ação',level:0,school:'Transmutação',rangeKind:'m',rangeM:9,duration:'Instantânea',components:'V, S, M',effect:'ataque',dmgFormula:'1d6',dmgType:'perfurante',desc:'Chicote de vinhas puxa criatura Grande ou menor até 3 m para perto. Dano sobe nos níveis 5/11/17.'},
 {name:'Zombaria Viciosa',castTime:'1 ação',level:0,school:'Encantamento',rangeKind:'m',rangeM:18,duration:'Instantânea',components:'V',effect:'resistencia',saveAttr:'SAB',dmgFormula:'1d4',dmgType:'psíquico',halfOnSave:false,desc:'Insulto mágico: desvantagem no próximo ataque do alvo. Dano sobe nos níveis 5/11/17.'},
 {name:'Mensagem',castTime:'1 ação',level:0,school:'Transmutação',rangeKind:'m',rangeM:36,duration:'1 rodada',components:'V, S, M',effect:'utilidade',desc:'Sussurra uma mensagem que só o alvo ouve, e ele pode responder.'},
 {name:'Perdição',castTime:'1 ação',level:1,school:'Encantamento',rangeKind:'m',rangeM:9,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'CAR',dmgFormula:'0',halfOnSave:false,targetsMax:3,targetsUpcast:1,desc:'Até 3 criaturas subtraem 1d4 de ataques e resistências (+1 alvo por nível acima).'},
 {name:'Comando',castTime:'1 ação',level:1,school:'Encantamento',rangeKind:'m',rangeM:18,duration:'1 rodada',components:'V',effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',halfOnSave:false,targetsMax:1,targetsUpcast:1,desc:'Ordem de uma palavra (aproxime-se, largue, fuja, deite-se, pare). +1 alvo por nível acima.'},
 {name:'Escudo da Fé',castTime:'1 ação bônus',level:1,school:'Abjuração',rangeKind:'m',rangeM:18,duration:'10 minutos',concentration:true,components:'V, S, M',effect:'utilidade',targetsMax:1,desc:'Ação bônus: +2 na CA do alvo enquanto concentrar.'},
 {name:'Santuário',castTime:'1 ação bônus',level:1,school:'Abjuração',rangeKind:'m',rangeM:9,duration:'1 minuto',components:'V, S, M',effect:'utilidade',targetsMax:1,desc:'Ação bônus: quem quiser atacar o alvo precisa passar em resistência de SAB ou escolhe outro.'},
 {name:'Falar com Animais',castTime:'1 ação',level:1,school:'Adivinhação',rangeKind:'pessoal',duration:'10 minutos',components:'V, S',effect:'utilidade',desc:'Compreende e fala com animais (ritual).'},
 {name:'Enredar',castTime:'1 ação',level:1,school:'Conjuração',rangeKind:'m',rangeM:27,duration:'1 minuto',concentration:true,components:'V, S',effect:'resistencia',saveAttr:'FOR',dmgFormula:'0',halfOnSave:false,areaType:'cubo',areaSizeM:6,applyCondition:'contido',desc:'Plantas prendem quem falhar na resistência de FOR: contido até escapar (teste de FOR).'},
 {name:'Névoa Obscurecente',castTime:'1 ação',level:1,school:'Conjuração',rangeKind:'m',rangeM:36,duration:'1 hora',concentration:true,components:'V, S',effect:'utilidade',areaType:'circulo',areaSizeM:6,desc:'Esfera de névoa densa: área fortemente obscurecida.'},
 {name:'Boas Bagas',castTime:'1 ação',level:1,school:'Transmutação',rangeKind:'toque',duration:'24 horas',components:'V, S, M',effect:'utilidade',desc:'Até 10 bagas: cada uma cura 1 PV e alimenta por um dia.'},
 {name:'Fogo das Fadas',castTime:'1 ação',level:1,school:'Evocação',rangeKind:'m',rangeM:18,duration:'1 minuto',concentration:true,components:'V',effect:'resistencia',saveAttr:'DES',dmgFormula:'0',halfOnSave:false,areaType:'cubo',areaSizeM:6,desc:'Quem falhar brilha: ataques contra ele têm vantagem e ele não fica invisível.'},
 {name:'Enfeitiçar Pessoa',castTime:'1 ação',level:1,school:'Encantamento',rangeKind:'m',rangeM:9,duration:'1 hora',components:'V, S',effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',halfOnSave:false,targetsMax:1,targetsUpcast:1,applyCondition:'enfeiticado',desc:'Humanoide que falhar fica enfeitiçado por você (+1 alvo por nível acima).'},
 {name:'Disfarce',castTime:'1 ação',level:1,school:'Ilusão',rangeKind:'pessoal',duration:'1 hora',components:'V, S',effect:'utilidade',desc:'Aparência ilusória diferente (roupas, altura ±30 cm); investigação revela.'},
 {name:'Queda Suave',castTime:'1 reação',level:1,school:'Transmutação',rangeKind:'m',rangeM:18,duration:'1 minuto',components:'V, M',effect:'utilidade',targetsMax:5,desc:'Reação: até 5 criaturas caem devagar e não sofrem dano de queda.'},
 {name:'Mãos Flamejantes',castTime:'1 ação',level:1,school:'Evocação',rangeKind:'pessoal',duration:'Instantânea',components:'V, S',effect:'resistencia',saveAttr:'DES',dmgFormula:'3d6',dmgType:'fogo',areaType:'cone',areaSizeM:4.5,upcastFormula:'1d6',desc:'Cone de chamas de 4,5 m a partir das mãos.'},
 {name:'Armadura de Agathys',castTime:'1 ação',level:1,school:'Abjuração',rangeKind:'pessoal',duration:'1 hora',components:'V, S, M',effect:'utilidade',upcastFormula:'5',desc:'5 PV temporários; quem te acerta corpo a corpo sofre 5 de dano gélido enquanto durarem (+5 por nível acima).'},
 {name:'Repreensão Infernal',castTime:'1 reação',level:1,school:'Evocação',rangeKind:'m',rangeM:18,duration:'Instantânea',components:'V, S',effect:'resistencia',saveAttr:'DES',dmgFormula:'2d10',dmgType:'fogo',upcastFormula:'1d10',desc:'Reação: chamas envolvem quem te feriu.'},
 {name:'Compreender Idiomas',castTime:'1 ação',level:1,school:'Adivinhação',rangeKind:'pessoal',duration:'1 hora',components:'V, S, M',effect:'utilidade',desc:'Entende qualquer idioma falado e lê textos (ritual).'},
 {name:'Identificação',castTime:'1 minuto',level:1,school:'Adivinhação',rangeKind:'toque',duration:'Instantânea',components:'V, S, M',effect:'utilidade',desc:'Descobre as propriedades mágicas de um item ou efeito (ritual).'},
 {name:'Salto',castTime:'1 ação',level:1,school:'Transmutação',rangeKind:'toque',duration:'1 minuto',components:'V, S, M',effect:'utilidade',targetsMax:1,targetsUpcast:1,desc:'A distância de salto do alvo triplica.'},
 {name:'Recuo Acelerado',castTime:'1 ação bônus',level:1,school:'Transmutação',rangeKind:'pessoal',duration:'1 minuto',concentration:true,components:'V, S',effect:'utilidade',desc:'Ação bônus: Disparada toda rodada enquanto concentrar.'},
 {name:'Restauração Menor',castTime:'1 ação',level:2,school:'Abjuração',rangeKind:'toque',duration:'Instantânea',components:'V, S',effect:'utilidade',targetsMax:1,desc:'Encerra uma doença ou uma condição: cego, surdo, paralisado ou envenenado.'},
 {name:'Aprimorar Atributo',castTime:'1 ação',level:2,school:'Transmutação',rangeKind:'toque',duration:'1 hora',concentration:true,components:'V, S, M',effect:'utilidade',targetsMax:1,targetsUpcast:1,desc:'Vantagem em testes de um atributo e benefício extra conforme a escolha (+1 alvo por nível acima).'},
 {name:'Arma Espiritual',castTime:'1 ação bônus',level:2,school:'Evocação',rangeKind:'m',rangeM:18,duration:'1 minuto',components:'V, S',effect:'ataque',dmgFormula:'1d8',dmgType:'força',addMod:true,upcastFormula:'1d8',desc:'Ação bônus: arma espectral ataca; move e ataca de novo com ação bônus.'},
 {name:'Silêncio',castTime:'1 ação',level:2,school:'Ilusão',rangeKind:'m',rangeM:36,duration:'10 minutos',concentration:true,components:'V, S',effect:'utilidade',areaType:'circulo',areaSizeM:6,desc:'Esfera de silêncio: sem som, imune a dano trovejante, sem conjurar com componente verbal.'},
 {name:'Pele de Árvore',castTime:'1 ação',level:2,school:'Transmutação',rangeKind:'toque',duration:'1 hora',concentration:true,components:'V, S, M',effect:'utilidade',targetsMax:1,desc:'A CA do alvo não pode ficar abaixo de 16.'},
 {name:'Passos sem Pegadas',castTime:'1 ação',level:2,school:'Abjuração',rangeKind:'pessoal',duration:'1 hora',concentration:true,components:'V, S, M',effect:'utilidade',desc:'+10 em Furtividade do grupo e sem deixar rastros.'},
 {name:'Crescimento de Espinhos',castTime:'1 ação',level:2,school:'Transmutação',rangeKind:'m',rangeM:45,duration:'10 minutos',concentration:true,components:'V, S, M',effect:'utilidade',areaType:'circulo',areaSizeM:6,desc:'Terreno difícil; mover-se nele causa 1d4 perfurante a cada 1,5 m.'},
 {name:'Imagem Espelhada',castTime:'1 ação',level:2,school:'Ilusão',rangeKind:'pessoal',duration:'1 minuto',components:'V, S',effect:'utilidade',desc:'Três duplicatas ilusórias podem receber os ataques no seu lugar.'},
 {name:'Escuridão',castTime:'1 ação',level:2,school:'Evocação',rangeKind:'m',rangeM:18,duration:'10 minutos',concentration:true,components:'V, M',effect:'utilidade',areaType:'circulo',areaSizeM:4.5,desc:'Escuridão mágica que luz comum e visão no escuro não atravessam.'},
 {name:'Levitação',castTime:'1 ação',level:2,school:'Transmutação',rangeKind:'m',rangeM:18,duration:'10 minutos',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'CON',dmgFormula:'0',halfOnSave:false,desc:'O alvo flutua até 6 m; pode subir/descer 6 m por turno.'},
 {name:'Sugestão',castTime:'1 ação',level:2,school:'Encantamento',rangeKind:'m',rangeM:9,duration:'8 horas',concentration:true,components:'V, M',effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',halfOnSave:false,desc:'Sugere um curso de ação razoável que o alvo persegue.'},
 {name:'Raio Ardente',castTime:'1 ação',level:2,school:'Evocação',rangeKind:'m',rangeM:36,duration:'Instantânea',components:'V, S',effect:'ataque',dmgFormula:'2d6',dmgType:'fogo',upcastFormula:'1d6',desc:'Três raios de fogo, cada um com sua jogada de ataque (+1 raio por nível acima).'},
 {name:'Cegueira/Surdez',castTime:'1 ação',level:2,school:'Necromancia',rangeKind:'m',rangeM:9,duration:'1 minuto',components:'V',effect:'resistencia',saveAttr:'CON',dmgFormula:'0',halfOnSave:false,targetsMax:1,targetsUpcast:1,applyCondition:'cego',desc:'O alvo fica cego ou surdo (sua escolha); repete a resistência no fim de cada turno (+1 alvo por nível acima).'},
 {name:'Paralisar Pessoa',castTime:'1 ação',level:2,school:'Encantamento',rangeKind:'m',rangeM:18,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',halfOnSave:false,targetsMax:1,targetsUpcast:1,applyCondition:'paralisado',desc:'Humanoide paralisado; repete a resistência no fim de cada turno (+1 alvo por nível acima).'},
 {name:'Detectar Pensamentos',castTime:'1 ação',level:2,school:'Adivinhação',rangeKind:'pessoal',duration:'1 minuto',concentration:true,components:'V, S, M',effect:'utilidade',desc:'Lê pensamentos superficiais a até 9 m; aprofundar pede resistência de SAB.'},
 {name:'Lufada de Vento',castTime:'1 ação',level:2,school:'Evocação',rangeKind:'pessoal',duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'FOR',dmgFormula:'0',halfOnSave:false,areaType:'linha',areaSizeM:18,areaWidthM:3,desc:'Linha de vento forte: empurra 4,5 m quem falhar e dispersa névoa/gás.'},
 {name:'Revivificar',castTime:'1 ação',level:3,school:'Necromancia',rangeKind:'toque',duration:'Instantânea',components:'V, S, M',effect:'cura',dmgFormula:'1',desc:'Traz de volta quem morreu há no máximo 1 minuto, com 1 PV (componente: diamantes de 300 po).'},
 {name:'Dissipar Magia',castTime:'1 ação',level:3,school:'Abjuração',rangeKind:'m',rangeM:36,duration:'Instantânea',components:'V, S',effect:'utilidade',desc:'Encerra magias de nível 3 ou menor no alvo; maiores pedem teste de conjuração.'},
 {name:'Espíritos Guardiões',castTime:'1 ação',level:3,school:'Conjuração',rangeKind:'pessoal',duration:'10 minutos',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'SAB',dmgFormula:'3d8',dmgType:'radiante',areaType:'circulo',areaSizeM:4.5,upcastFormula:'1d8',desc:'Espíritos ao seu redor: inimigos lentos e feridos ao entrar/começar o turno na área.'},
 {name:'Falar com Mortos',castTime:'1 ação',level:3,school:'Necromancia',rangeKind:'m',rangeM:3,duration:'10 minutos',components:'V, S, M',effect:'utilidade',desc:'Até 5 perguntas a um cadáver com boca.'},
 {name:'Crescer Plantas',castTime:'1 ação',level:3,school:'Transmutação',rangeKind:'m',rangeM:45,duration:'Instantânea',components:'V, S',effect:'utilidade',areaType:'circulo',areaSizeM:30,desc:'Vegetação vira terreno difícil ou colheita dobrada por um ano.'},
 {name:'Muralha de Vento',castTime:'1 ação',level:3,school:'Evocação',rangeKind:'m',rangeM:36,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'FOR',dmgFormula:'3d8',dmgType:'concussão',halfOnSave:true,desc:'Muralha de vento que bloqueia projéteis e névoa; quem está nela testa FOR.'},
 {name:'Voo',castTime:'1 ação',level:3,school:'Transmutação',rangeKind:'toque',duration:'10 minutos',concentration:true,components:'V, S, M',effect:'utilidade',targetsMax:1,targetsUpcast:1,desc:'Deslocamento de voo de 18 m (+1 alvo por nível acima).'},
 {name:'Aceleração',castTime:'1 ação',level:3,school:'Transmutação',rangeKind:'m',rangeM:9,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'utilidade',desc:'Deslocamento dobrado, +2 CA, vantagem em DES e uma ação extra limitada.'},
 {name:'Lentidão',castTime:'1 ação',level:3,school:'Transmutação',rangeKind:'m',rangeM:36,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',halfOnSave:false,areaType:'cubo',areaSizeM:12,desc:'Até 6 criaturas: deslocamento pela metade, −2 CA/DES, sem reações, uma ação só.'},
 {name:'Contramagia',castTime:'1 reação',level:3,school:'Abjuração',rangeKind:'m',rangeM:18,duration:'Instantânea',components:'S',effect:'utilidade',desc:'Reação: interrompe uma magia sendo conjurada (nível 3 ou menor automático).'},
 {name:'Padrão Hipnótico',castTime:'1 ação',level:3,school:'Ilusão',rangeKind:'m',rangeM:36,duration:'1 minuto',concentration:true,components:'S, M',effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',halfOnSave:false,areaType:'cubo',areaSizeM:9,applyCondition:'enfeiticado',desc:'Padrão de cores: quem falhar fica enfeitiçado e incapacitado, deslocamento 0.'},
 {name:'Medo',castTime:'1 ação',level:3,school:'Ilusão',rangeKind:'pessoal',duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',halfOnSave:false,areaType:'cone',areaSizeM:9,applyCondition:'amedrontado',desc:'Cone de terror: quem falhar larga o que segura e foge amedrontado.'},
 {name:'Fome de Hadar',castTime:'1 ação',level:3,school:'Conjuração',rangeKind:'m',rangeM:45,duration:'1 minuto',concentration:true,components:'V, S, M',effect:'resistencia',saveAttr:'DES',dmgFormula:'2d6',dmgType:'ácido',areaType:'circulo',areaSizeM:6,desc:'Esfera de escuridão e tentáculos: cega, fere e dificulta sair.'},
 {name:'Toque Vampírico',castTime:'1 ação',level:3,school:'Necromancia',rangeKind:'pessoal',duration:'1 minuto',concentration:true,components:'V, S',effect:'ataque',dmgFormula:'3d6',dmgType:'necrótico',upcastFormula:'1d6',desc:'Ataque corpo a corpo mágico; você recupera metade do dano em PV.'},
 // --- SRD completo níveis 4-9 e demais (dados mecânicos resumidos, texto próprio) ---
 {name:"Respingo Ácido",level:0,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"1d6",dmgType:"ácido",halfOnSave:true,desc:"Bolha de ácido em 1 ou 2 criaturas adjacentes. Dano sobe nos níveis 5/11/17."},
 {name:"Proteção contra Lâminas",level:0,school:"Abjuração",rangeKind:'pessoal',duration:"1 rodada",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Resistência a dano de armas corpo a corpo até o fim do próximo turno."},
 {name:"Luzes Dançantes",level:0,school:"Evocação",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Quatro luzes flutuantes que você move; juntas formam uma silhueta vagamente humanoide."},
 {name:"Amizade",level:0,school:"Encantamento",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Vantagem em Carisma contra uma criatura; depois ela percebe e fica hostil."},
 {name:"Jato Venenoso",level:0,school:"Conjuração",rangeKind:'m',rangeM:3,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"1d12",dmgType:"veneno",halfOnSave:true,desc:"Nuvem tóxica num alvo próximo. Dano sobe nos níveis 5/11/17."},
 {name:"Raio de Gelo",level:0,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'ataque',dmgFormula:"1d8",dmgType:"gélido",desc:"Raio gelado reduz o deslocamento do alvo em 3 m. Dano sobe nos níveis 5/11/17."},
 {name:"Resistência",level:0,school:"Abjuração",rangeKind:'toque',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:1,desc:"Alvo soma 1d4 a uma resistência à escolha."},
 {name:"Bordão Místico",level:0,school:"Transmutação",rangeKind:'toque',duration:"1 minuto",castTime:"1 ação bônus",components:"V, S, M",effect:'utilidade',desc:"Bordão/clava vira arma mágica usando Sabedoria, dano 1d8."},
 {name:"Toque Chocante",level:0,school:"Evocação",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'ataque',dmgFormula:"1d8",dmgType:"elétrico",desc:"Toque elétrico; vantagem contra armadura de metal e o alvo não usa reações. Dano sobe nos níveis 5/11/17."},
 {name:"Estabilizar",level:0,school:"Necromancia",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Criatura com 0 PV fica estabilizada."},
 {name:"Ataque Certeiro",level:0,school:"Adivinhação",rangeKind:'m',rangeM:9,duration:"1 rodada",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Vantagem no próximo ataque contra o alvo no turno seguinte."},
 {name:"Alarme",level:1,school:"Abjuração",rangeKind:'m',rangeM:9,duration:"8 horas",ritual:true,castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Alarma mental ou sonoro quando criatura entra na área vigiada (ritual)."},
 {name:"Amizade Animal",level:1,school:"Encantamento",rangeKind:'m',rangeM:9,duration:"24 horas",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Animal que falhar fica enfeitiçado e não ataca você."},
 {name:"Braços de Hadar",level:1,school:"Conjuração",rangeKind:'pessoal',duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"2d6",dmgType:"necrótico",halfOnSave:true,desc:"Tentáculos ao redor: dano e o alvo não usa reações até o próximo turno."},
 {name:"Orbe Cromático",level:1,school:"Evocação",rangeKind:'m',rangeM:27,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'ataque',dmgFormula:"3d8",dmgType:"à escolha",desc:"Orbe de um tipo de dano elemental à sua escolha."},
 {name:"Leque Cromático",level:1,school:"Ilusão",rangeKind:'pessoal',duration:"1 rodada",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,areaType:'cone',areaSizeM:9,desc:"Cone de cores cega criaturas até somar 6d10 PV."},
 {name:"Criar ou Destruir Água",level:1,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Cria 30 litros de água ou destrói névoa/água em cubo de 9 m."},
 {name:"Detectar o Bem e o Mal",level:1,school:"Adivinhação",rangeKind:'pessoal',duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Sente celestiais, corruptores, mortos-vivos etc. a até 9 m."},
 {name:"Detectar Veneno e Doença",level:1,school:"Adivinhação",rangeKind:'pessoal',duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Sente venenos, criaturas venenosas e doenças a até 9 m (ritual)."},
 {name:"Sussurros Dissonantes",level:1,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V",effect:'resistencia',saveAttr:"SAB",dmgFormula:"3d6",dmgType:"psíquico",halfOnSave:true,desc:"Melodia terrível: dano e o alvo foge com a reação."},
 {name:"Favor Divino",level:1,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V, S",effect:'utilidade',desc:"Seus ataques com arma causam +1d4 radiante."},
 {name:"Vida Falsa",level:1,school:"Necromancia",rangeKind:'pessoal',duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"1d4+4 PV temporários."},
 {name:"Encontrar Familiar",level:1,school:"Conjuração",rangeKind:'m',rangeM:3,duration:"Instantânea",ritual:true,castTime:"1 hora",components:"V, S, M",effect:'utilidade',desc:"Invoca um familiar animal que obedece e compartilha sentidos (ritual)."},
 {name:"Graxa",level:1,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"1 minuto",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"0",halfOnSave:false,areaType:'cubo',areaSizeM:3,desc:"Chão escorregadio: quem falhar cai; terreno difícil."},
 {name:"Raio Guiador",level:1,school:"Evocação",rangeKind:'m',rangeM:36,duration:"1 rodada",castTime:"1 ação",components:"V, S",effect:'ataque',dmgFormula:"4d6",dmgType:"radiante",desc:"Raio de luz; o próximo ataque contra o alvo tem vantagem."},
 {name:"Chuva de Espinhos",level:1,school:"Transmutação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: próximo ataque à distância explode espinhos, 1d10 perfurante em quem falhar em DES."},
 {name:"Heroísmo",level:1,school:"Encantamento",rangeKind:'toque',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',targetsMax:1,targetsUpcast:1,desc:"Alvo imune a amedrontado e ganha PV temporários = seu modificador por turno."},
 {name:"Bruxaria",level:1,school:"Encantamento",rangeKind:'m',rangeM:27,duration:"1 hora",concentration:true,castTime:"1 ação bônus",components:"V, S, M",effect:'utilidade',desc:"Ação bônus: +1d6 necrótico nos seus ataques contra o alvo; desvantagem num teste dele."},
 {name:"Marca do Caçador",level:1,school:"Adivinhação",rangeKind:'m',rangeM:27,duration:"1 hora",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: +1d6 nos seus ataques contra a presa e vantagem para rastreá-la."},
 {name:"Escrita Ilusória",level:1,school:"Ilusão",rangeKind:'toque',duration:"10 dias",ritual:true,castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Texto que só quem você escolher consegue ler (ritual)."},
 {name:"Infligir Ferimentos",level:1,school:"Necromancia",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'ataque',dmgFormula:"3d10",dmgType:"necrótico",desc:"Toque que apodrece: dano necrótico pesado."},
 {name:"Passos Longos",level:1,school:"Transmutação",rangeKind:'toque',duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:1,targetsUpcast:1,desc:"Deslocamento do alvo +3 m."},
 {name:"Proteção contra o Bem e o Mal",level:1,school:"Abjuração",rangeKind:'toque',duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:1,desc:"Protege contra celestiais/corruptores/elementais/fadas/mortos-vivos: desvantagem para te acertar, sem enfeitiçar/amedrontar/possuir."},
 {name:"Purificar Alimentos e Bebidas",level:1,school:"Transmutação",rangeKind:'m',rangeM:3,duration:"Instantânea",ritual:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Remove veneno e doença de comida e bebida (ritual)."},
 {name:"Raio da Doença",level:1,school:"Necromancia",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'ataque',saveAttr:"CON",dmgFormula:"2d8",dmgType:"veneno",desc:"Raio venenoso; quem falhar fica envenenado até o fim do próximo turno."},
 {name:"Imagem Silenciosa",level:1,school:"Ilusão",rangeKind:'m',rangeM:18,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Imagem ilusória de até cubo de 4,5 m que você move."},
 {name:"Risada Histérica de Tasha",level:1,school:"Encantamento",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Alvo cai rindo, incapacitado e caído; repete a resistência ao sofrer dano."},
 {name:"Disco Flutuante de Tenser",level:1,school:"Conjuração",rangeKind:'m',rangeM:9,duration:"1 hora",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Disco flutuante carrega até 250 kg e segue você (ritual)."},
 {name:"Onda Trovejante",level:1,school:"Evocação",rangeKind:'pessoal',duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"2d8",dmgType:"trovejante",halfOnSave:true,areaType:'cubo',areaSizeM:4.5,desc:"Onda de som empurra 3 m quem falhar e quebra objetos soltos."},
 {name:"Servo Invisível",level:1,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"1 hora",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Força invisível faz tarefas simples (ritual)."},
 {name:"Raio Bruxo",level:1,school:"Evocação",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'ataque',dmgFormula:"1d12",dmgType:"elétrico",desc:"Feixe contínuo: ação para causar 1d12 de novo enquanto concentrar."},
 {name:"Ajuda",level:2,school:"Abjuração",rangeKind:'m',rangeM:9,duration:"8 horas",castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:3,targetsUpcast:0,desc:"Até 3 aliados ganham +5 de PV máximo e atual."},
 {name:"Alterar-se",level:2,school:"Transmutação",rangeKind:'pessoal',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Adapta corpo: respirar na água, armas naturais ou mudar aparência."},
 {name:"Mensageiro Animal",level:2,school:"Encantamento",rangeKind:'m',rangeM:9,duration:"24 horas",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Animal pequeno leva uma mensagem curta ao destino (ritual)."},
 {name:"Tranca Arcana",level:2,school:"Abjuração",rangeKind:'toque',duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Tranca mágica numa porta/baú; +10 na CD para abrir."},
 {name:"Augúrio",level:2,school:"Adivinhação",rangeKind:'pessoal',duration:"Instantânea",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Presságio sobre uma ação nos próximos 30 minutos (ritual)."},
 {name:"Borrar",level:2,school:"Ilusão",rangeKind:'pessoal',duration:"1 minuto",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Seu corpo fica borrado: ataques contra você com desvantagem."},
 {name:"Marca da Punição",level:2,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: próximo acerto corpo a corpo +2d6 radiante e alvo brilha."},
 {name:"Acalmar Emoções",level:2,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,areaType:'circulo',areaSizeM:6,desc:"Suprime enfeitiçado/amedrontado ou torna criaturas indiferentes."},
 {name:"Nuvem de Adagas",level:2,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"4d4",dmgType:"cortante",halfOnSave:true,areaType:'cubo',areaSizeM:1.5,desc:"Adagas giratórias ferem quem entra ou começa o turno na área."},
 {name:"Chama Contínua",level:2,school:"Evocação",rangeKind:'toque',duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Chama eterna sem calor num objeto: luz 6 m + penumbra 6 m."},
 {name:"Cordão de Flechas",level:2,school:"Transmutação",rangeKind:'m',rangeM:1.5,duration:"8 horas",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"1d6",dmgType:"perfurante",halfOnSave:true,desc:"Quatro munições encantadas disparam em quem se aproximar."},
 {name:"Coroa da Loucura",level:2,school:"Encantamento",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Alvo ataca criatura aleatória ao alcance a cada turno."},
 {name:"Visão no Escuro",level:2,school:"Transmutação",rangeKind:'toque',duration:"8 horas",castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:1,desc:"Alvo ganha visão no escuro de 18 m."},
 {name:"Ampliar/Reduzir",level:2,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"0",halfOnSave:false,targetsMax:1,targetsUpcast:1,desc:"Alvo dobra ou metade do tamanho, com bônus/penalidade de dano."},
 {name:"Cativar",level:2,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Criaturas escolhidas têm desvantagem em Sabedoria contra outros."},
 {name:"Encontrar Montaria",level:2,school:"Conjuração",rangeKind:'m',rangeM:9,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Invoca um espírito em forma de montaria leal."},
 {name:"Encontrar Armadilhas",level:2,school:"Adivinhação",rangeKind:'m',rangeM:36,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Sente armadilhas a até 36 m na linha de visão."},
 {name:"Lâmina Flamejante",level:2,school:"Evocação",rangeKind:'pessoal',duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'ataque',dmgFormula:"3d6",dmgType:"fogo",desc:"Lâmina de fogo na mão; ilumina 3 m + 3 m."},
 {name:"Repouso Tranquilo",level:2,school:"Necromancia",rangeKind:'toque',duration:"10 dias",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Cadáver não apodrece nem vira morto-vivo (ritual)."},
 {name:"Metal Escaldante",level:2,school:"Transmutação",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"2d8",dmgType:"fogo",halfOnSave:true,desc:"Metal do alvo esquenta: dano e ele larga o objeto se falhar."},
 {name:"Abrir",level:2,school:"Transmutação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Abre fechadura/tranca, inclusive Tranca Arcana (com barulho)."},
 {name:"Localizar Animais ou Plantas",level:2,school:"Adivinhação",rangeKind:'pessoal',duration:"Instantânea",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Direção e distância do animal/planta mais próximo em 7,5 km (ritual)."},
 {name:"Localizar Objeto",level:2,school:"Adivinhação",rangeKind:'pessoal',duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Sente a direção de um objeto conhecido a até 300 m."},
 {name:"Boca Mágica",level:2,school:"Ilusão",rangeKind:'m',rangeM:9,duration:"Até dissipar",ritual:true,castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Mensagem gravada num objeto dispara com um gatilho (ritual)."},
 {name:"Arma Mágica",level:2,school:"Transmutação",rangeKind:'toque',duration:"1 hora",concentration:true,castTime:"1 ação bônus",components:"V, S",effect:'utilidade',targetsMax:1,desc:"Arma não mágica vira +1 em ataque e dano."},
 {name:"Flecha Ácida de Melf",level:2,school:"Evocação",rangeKind:'m',rangeM:27,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'ataque',dmgFormula:"4d4",dmgType:"ácido",desc:"Flecha ácida; 2d4 a mais no fim do próximo turno, metade se errar."},
 {name:"Raio Lunar",level:2,school:"Evocação",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"2d10",dmgType:"radiante",halfOnSave:true,areaType:'circulo',areaSizeM:1.5,desc:"Coluna de luz prateada que você move com a ação."},
 {name:"Aura Mágica de Nystul",level:2,school:"Ilusão",rangeKind:'toque',duration:"24 horas",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Mascara a aura mágica de criatura ou objeto (ritual)."},
 {name:"Força Fantasmagórica",level:2,school:"Ilusão",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"INT",dmgFormula:"1d6",dmgType:"psíquico",halfOnSave:true,desc:"Ilusão que só o alvo vê e que pode feri-lo."},
 {name:"Oração de Cura",level:2,school:"Evocação",rangeKind:'m',rangeM:9,duration:"Instantânea",castTime:"10 minutos",components:"V",effect:'cura',dmgFormula:"2d8",addMod:true,targetsMax:6,desc:"Até 6 criaturas curam 2d8 + modificador (conjuração de 10 minutos)."},
 {name:"Proteção contra Veneno",level:2,school:"Abjuração",rangeKind:'toque',duration:"1 hora",castTime:"1 ação",components:"V, S",effect:'utilidade',targetsMax:1,desc:"Neutraliza um veneno e dá vantagem/resistência a veneno."},
 {name:"Raio do Enfraquecimento",level:2,school:"Necromancia",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"0",halfOnSave:false,desc:"Alvo causa metade do dano com armas de Força."},
 {name:"Truque da Corda",level:2,school:"Transmutação",rangeKind:'toque',duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Corda sobe para um espaço extradimensional escondido."},
 {name:"Ver Invisibilidade",level:2,school:"Adivinhação",rangeKind:'pessoal',duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Você vê criaturas e objetos invisíveis e o plano Etéreo."},
 {name:"Estilhaçar",level:2,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"3d8",dmgType:"trovejante",halfOnSave:true,areaType:'circulo',areaSizeM:3,desc:"Som estrondoso em esfera; objetos não mágicos sofrem dano."},
 {name:"Escalar como Aranha",level:2,school:"Transmutação",rangeKind:'toque',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Alvo escala paredes e tetos sem as mãos."},
 {name:"Zona da Verdade",level:2,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"10 minutos",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,areaType:'circulo',areaSizeM:4.5,desc:"Quem falhar não consegue mentir na área (e sabe disso)."},
 {name:"Animar Mortos",level:3,school:"Necromancia",rangeKind:'m',rangeM:3,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Cria um esqueleto ou zumbi sob seu controle por 24 horas."},
 {name:"Farol da Esperança",level:3,school:"Abjuração",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Aliados com vantagem em SAB/morte e cura máxima recebida."},
 {name:"Maldição",level:3,school:"Necromancia",rangeKind:'toque',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Amaldiçoa: desvantagem num atributo ou +1d8 necrótico nos seus ataques, entre outros efeitos."},
 {name:"Piscar",level:3,school:"Transmutação",rangeKind:'pessoal',duration:"1 minuto",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Você some e reaparece no plano Etéreo ao fim dos turnos."},
 {name:"Chamar Relâmpagos",level:3,school:"Conjuração",rangeKind:'m',rangeM:36,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"3d10",dmgType:"elétrico",halfOnSave:true,areaType:'circulo',areaSizeM:1.5,desc:"Nuvem de tempestade; ação para chamar um raio a cada turno."},
 {name:"Clarividência",level:3,school:"Adivinhação",rangeKind:'m',rangeM:1.5,duration:"10 minutos",concentration:true,castTime:"10 minutos",components:"V, S, M",effect:'utilidade',desc:"Sensor invisível vê e ouve um lugar conhecido (ritual não)."},
 {name:"Convocar Animais",level:3,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Invoca feras que lutam por você."},
 {name:"Criar Alimentos e Água",level:3,school:"Conjuração",rangeKind:'m',rangeM:9,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Comida e água para 15 pessoas por um dia."},
 {name:"Luz do Dia",level:3,school:"Evocação",rangeKind:'m',rangeM:18,duration:"1 hora",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Esfera de luz do dia: luz clara 18 m + penumbra 18 m; dissipa escuridão mágica menor."},
 {name:"Forma Gasosa",level:3,school:"Transmutação",rangeKind:'toque',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Alvo vira névoa voadora que passa por frestas."},
 {name:"Glifo de Vigilância",level:3,school:"Abjuração",rangeKind:'toque',duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Armadilha mágica com gatilho: explosão 5d8 ou magia guardada."},
 {name:"Cabana de Leomund",level:3,school:"Evocação",rangeKind:'pessoal',duration:"8 horas",ritual:true,castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Cúpula imóvel e segura para o grupo descansar (ritual)."},
 {name:"Círculo Mágico",level:3,school:"Abjuração",rangeKind:'m',rangeM:3,duration:"1 hora",castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Círculo que barra celestiais/corruptores/elementais/fadas/mortos-vivos."},
 {name:"Imagem Maior",level:3,school:"Ilusão",rangeKind:'m',rangeM:36,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Ilusão completa com som, cheiro e temperatura, tamanho de cubo de 6 m."},
 {name:"Palavra de Cura em Massa",level:3,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação bônus",components:"V",effect:'cura',dmgFormula:"1d4",addMod:true,targetsMax:6,desc:"Ação bônus: até 6 criaturas curam 1d4 + modificador."},
 {name:"Fundir-se à Pedra",level:3,school:"Transmutação",rangeKind:'toque',duration:"8 horas",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Você entra numa pedra e fica escondido (ritual)."},
 {name:"Indetectável",level:3,school:"Abjuração",rangeKind:'toque',duration:"8 horas",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Alvo não pode ser detectado por adivinhação nem espionado."},
 {name:"Corcel Fantasmagórico",level:3,school:"Ilusão",rangeKind:'m',rangeM:9,duration:"1 hora",ritual:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Cavalo ilusório montável e rápido (ritual)."},
 {name:"Proteção contra Energia",level:3,school:"Abjuração",rangeKind:'toque',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',targetsMax:1,desc:"Resistência a um tipo de dano elemental à escolha."},
 {name:"Remover Maldição",level:3,school:"Abjuração",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Encerra maldições sobre criatura ou objeto."},
 {name:"Enviar Mensagem",level:3,school:"Evocação",rangeKind:'pessoal',duration:"1 rodada",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Mensagem curta a criatura conhecida em qualquer distância; ela responde."},
 {name:"Tempestade de Granizo",level:3,school:"Conjuração",rangeKind:'m',rangeM:45,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"0",halfOnSave:false,areaType:'circulo',areaSizeM:6,desc:"Granizo e chuva: obscurece, apaga chamas e vira terreno difícil."},
 {name:"Falar com Plantas",level:3,school:"Transmutação",rangeKind:'pessoal',duration:"10 minutos",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Plantas respondem e obedecem a comandos simples."},
 {name:"Nuvem Fétida",level:3,school:"Conjuração",rangeKind:'m',rangeM:27,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"0",halfOnSave:false,areaType:'circulo',areaSizeM:6,desc:"Nuvem nauseante: quem falhar perde a ação vomitando."},
 {name:"Línguas",level:3,school:"Adivinhação",rangeKind:'toque',duration:"1 hora",castTime:"1 ação",components:"V, M",effect:'utilidade',desc:"Alvo entende e é entendido em qualquer idioma falado."},
 {name:"Respirar na Água",level:3,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"24 horas",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:10,desc:"Até 10 criaturas respiram debaixo d'água (ritual)."},
 {name:"Andar sobre as Águas",level:3,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"1 hora",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:10,desc:"Até 10 criaturas andam sobre líquidos (ritual)."},
 {name:"Olho Arcano",level:4,school:"Adivinhação",rangeKind:'m',rangeM:9,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Olho invisível flutuante explora por você."},
 {name:"Banimento",level:4,school:"Abjuração",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,desc:"Alvo some para outro plano; se for de lá, fica de vez."},
 {name:"Tentáculos Negros de Evard",level:4,school:"Conjuração",rangeKind:'m',rangeM:27,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"3d6",dmgType:"concussão",halfOnSave:true,areaType:'cubo',areaSizeM:6,desc:"Tentáculos prendem e esmagam; terreno difícil."},
 {name:"Praga",level:4,school:"Necromancia",rangeKind:'m',rangeM:9,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"8d8",dmgType:"necrótico",halfOnSave:true,desc:"Energia necrótica murcha uma criatura ou planta."},
 {name:"Compulsão",level:4,school:"Encantamento",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Criaturas andam na direção que você indicar a cada turno."},
 {name:"Confusão",level:4,school:"Encantamento",rangeKind:'m',rangeM:27,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,areaType:'circulo',areaSizeM:3,desc:"Criaturas agem ao acaso, sem reações."},
 {name:"Convocar Elementais Menores",level:4,school:"Conjuração",rangeKind:'m',rangeM:27,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Invoca elementais menores que lutam por você."},
 {name:"Convocar Seres da Floresta",level:4,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Invoca fadas que lutam por você."},
 {name:"Controlar Água",level:4,school:"Transmutação",rangeKind:'m',rangeM:90,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Inunda, divide, redireciona ou cria redemoinho num corpo d'água."},
 {name:"Proteção contra a Morte",level:4,school:"Abjuração",rangeKind:'toque',duration:"8 horas",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Alvo cai a 1 PV em vez de 0 uma vez; sem dano extra de crítico."},
 {name:"Porta Dimensional",level:4,school:"Conjuração",rangeKind:'m',rangeM:150,duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Teleporta você e um aliado até 150 m."},
 {name:"Adivinhação",level:4,school:"Adivinhação",rangeKind:'pessoal',duration:"Instantânea",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Resposta verdadeira sobre um evento em até 7 dias (ritual)."},
 {name:"Dominar Fera",level:4,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Controla uma fera telepaticamente; resistência de SAB nega."},
 {name:"Fabricar",level:4,school:"Transmutação",rangeKind:'m',rangeM:36,duration:"Instantânea",castTime:"10 minutos",components:"V, S",effect:'utilidade',desc:"Transforma matéria-prima em produto acabado."},
 {name:"Cão Fiel de Mordenkainen",level:4,school:"Conjuração",rangeKind:'m',rangeM:9,duration:"8 horas",castTime:"1 ação",components:"V, S, M",effect:'ataque',dmgFormula:"4d8",dmgType:"perfurante",desc:"Cão fantasma guarda o local e morde invasores."},
 {name:"Escudo de Fogo",level:4,school:"Evocação",rangeKind:'pessoal',duration:"10 minutos",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Chamas protegem e ferem quem te acerta corpo a corpo (2d8)."},
 {name:"Liberdade de Movimento",level:4,school:"Abjuração",rangeKind:'toque',duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:1,desc:"Alvo ignora terreno difícil e não pode ser paralisado/contido por magia."},
 {name:"Inseto Gigante",level:4,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Insetos viram versões gigantes sob seu comando."},
 {name:"Vinha Agarradora",level:4,school:"Conjuração",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"0",halfOnSave:false,desc:"Vinha puxa e contem uma criatura."},
 {name:"Invisibilidade Maior",level:4,school:"Ilusão",rangeKind:'toque',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',targetsMax:1,desc:"Invisível mesmo atacando e conjurando."},
 {name:"Guardião da Fé",level:4,school:"Conjuração",rangeKind:'m',rangeM:9,duration:"8 horas",castTime:"1 ação",components:"V",effect:'resistencia',saveAttr:"DES",dmgFormula:"20",dmgType:"radiante",halfOnSave:true,desc:"Guardião espectral fere inimigos que se aproximam."},
 {name:"Terreno Alucinatório",level:4,school:"Ilusão",rangeKind:'m',rangeM:90,duration:"24 horas",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Paisagem ilusória enorme sobre terreno real."},
 {name:"Tempestade de Gelo",level:4,school:"Evocação",rangeKind:'m',rangeM:90,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"2d8",dmgType:"concussão",halfOnSave:true,areaType:'circulo',areaSizeM:6,desc:"Granizo: dano concussão + gélido e terreno difícil."},
 {name:"Localizar Criatura",level:4,school:"Adivinhação",rangeKind:'pessoal',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Sente a direção de uma criatura conhecida a até 300 m."},
 {name:"Assassino Fantasmagórico",level:4,school:"Ilusão",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"4d10",dmgType:"psíquico",halfOnSave:true,desc:"Medo ilusório persegue o alvo causando dano psíquico."},
 {name:"Polimorfia",level:4,school:"Transmutação",rangeKind:'m',rangeM:18,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Alvo vira uma fera com PV e estatísticas dela."},
 {name:"Santuário Particular de Mordenkainen",level:4,school:"Abjuração",rangeKind:'m',rangeM:36,duration:"24 horas",castTime:"10 minutos",components:"V, S, M",effect:'utilidade',desc:"Área protegida contra som, visão, teleporte e adivinhação."},
 {name:"Esfera Resiliente de Otiluke",level:4,school:"Evocação",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"0",halfOnSave:false,desc:"Esfera de força indestrutível prende o alvo (ou protege)."},
 {name:"Baú Secreto de Leomund",level:4,school:"Conjuração",rangeKind:'pessoal',duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Baú escondido no Etéreo, chamável com uma réplica."},
 {name:"Moldar Pedra",level:4,school:"Transmutação",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Molda um bloco de pedra na forma que quiser."},
 {name:"Pele de Pedra",level:4,school:"Abjuração",rangeKind:'toque',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',targetsMax:1,desc:"Resistência a dano não mágico de armas."},
 {name:"Muralha de Fogo",level:4,school:"Evocação",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"5d8",dmgType:"fogo",halfOnSave:true,desc:"Muralha de chamas que fere quem está perto ou atravessa."},
 {name:"Animar Objetos",level:5,school:"Transmutação",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',dmgFormula:"0",halfOnSave:false,desc:"Até 10 objetos ganham vida e lutam por você."},
 {name:"Casca Antivida",level:5,school:"Abjuração",rangeKind:'pessoal',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Barreira que criaturas vivas não atravessam."},
 {name:"Mão Arcana de Bigby",level:5,school:"Evocação",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'ataque',dmgFormula:"4d8",dmgType:"força",desc:"Mão de força gigante: soca, empurra, agarra ou protege."},
 {name:"Despertar",level:5,school:"Transmutação",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Animal ou planta ganha inteligência e fala."},
 {name:"Névoa Mortal",level:5,school:"Conjuração",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"5d8",dmgType:"veneno",halfOnSave:true,areaType:'circulo',areaSizeM:6,desc:"Nuvem venenosa que se move e fere quem está dentro."},
 {name:"Comunhão",level:5,school:"Adivinhação",rangeKind:'pessoal',duration:"1 minuto",ritual:true,castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Três perguntas de sim/não à divindade (ritual)."},
 {name:"Comunhão com a Natureza",level:5,school:"Adivinhação",rangeKind:'pessoal',duration:"Instantânea",ritual:true,castTime:"1 minuto",components:"V, S",effect:'utilidade',desc:"Conhece o terreno e criaturas num raio de 4,5 km (ritual)."},
 {name:"Cone de Frio",level:5,school:"Evocação",rangeKind:'pessoal',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"8d8",dmgType:"gélido",halfOnSave:true,areaType:'cone',areaSizeM:18,desc:"Cone de ar congelante; mortos viram estátuas de gelo."},
 {name:"Convocar Elemental",level:5,school:"Conjuração",rangeKind:'m',rangeM:27,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Invoca um elemental grande que luta por você."},
 {name:"Contatar Outro Plano",level:5,school:"Adivinhação",rangeKind:'pessoal',duration:"1 minuto",ritual:true,castTime:"1 minuto",components:"V",effect:'utilidade',desc:"Perguntas a uma entidade extraplanar; risco para a mente (ritual)."},
 {name:"Contágio",level:5,school:"Necromancia",rangeKind:'toque',duration:"7 dias",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"0",halfOnSave:false,desc:"Doença mágica com efeito à escolha após resistências falhas."},
 {name:"Criação",level:5,school:"Ilusão",rangeKind:'m',rangeM:9,duration:"Especial",castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Cria matéria vegetal ou mineral temporária."},
 {name:"Dissipar o Bem e o Mal",level:5,school:"Abjuração",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Proteção e banimento contra celestiais/corruptores/etc."},
 {name:"Dominar Pessoa",level:5,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Controla um humanoide telepaticamente."},
 {name:"Sonho",level:5,school:"Ilusão",rangeKind:'pessoal',duration:"8 horas",castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Visita os sonhos de alguém; pode impedir descanso."},
 {name:"Coluna de Chamas",level:5,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"4d6",dmgType:"fogo",halfOnSave:true,areaType:'circulo',areaSizeM:3,desc:"Coluna de fogo sagrado: metade fogo, metade radiante."},
 {name:"Geas",level:5,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"30 dias",castTime:"1 ação",components:"V",effect:'resistencia',saveAttr:"SAB",dmgFormula:"5d10",dmgType:"psíquico",halfOnSave:true,desc:"Ordem mágica: desobedecer causa dano psíquico diário."},
 {name:"Restauração Maior",level:5,school:"Abjuração",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Remove nível de exaustão, enfeitiçado/petrificado, maldição ou redução de atributo/PV."},
 {name:"Consagrar",level:5,school:"Evocação",rangeKind:'toque',duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Área sagrada que barra mortos-vivos/corruptores e tem efeito extra."},
 {name:"Imobilizar Monstro",level:5,school:"Encantamento",rangeKind:'m',rangeM:27,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Qualquer criatura fica paralisada; repete a resistência por turno."},
 {name:"Praga de Insetos",level:5,school:"Conjuração",rangeKind:'m',rangeM:90,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"4d10",dmgType:"perfurante",halfOnSave:true,areaType:'circulo',areaSizeM:6,desc:"Enxame de gafanhotos obscurece e devora."},
 {name:"Conhecimento Lendário",level:5,school:"Adivinhação",rangeKind:'pessoal',duration:"Instantânea",castTime:"10 minutos",components:"V, S, M",effect:'utilidade',desc:"História e lendas sobre pessoa, lugar ou objeto famoso."},
 {name:"Curar Ferimentos em Massa",level:5,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'cura',dmgFormula:"3d8",addMod:true,targetsMax:6,desc:"Até 6 criaturas curam 3d8 + modificador."},
 {name:"Desorientar",level:5,school:"Ilusão",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Você fica invisível e uma duplicata ilusória age no lugar."},
 {name:"Modificar Memória",level:5,school:"Encantamento",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Reescreve até 10 minutos de memória do alvo."},
 {name:"Atravessar Parede",level:5,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Abre uma passagem através de madeira/gesso/pedra."},
 {name:"Vínculo Planar",level:5,school:"Abjuração",rangeKind:'m',rangeM:18,duration:"24 horas",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,desc:"Prende um celestial/elemental/fada/corruptor a uma tarefa."},
 {name:"Reviver os Mortos",level:5,school:"Necromancia",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'cura',dmgFormula:"1",desc:"Traz de volta quem morreu há até 10 dias, com 1 PV."},
 {name:"Vínculo Telepático de Rary",level:5,school:"Adivinhação",rangeKind:'m',rangeM:9,duration:"1 hora",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Até 8 criaturas conversam por telepatia (ritual)."},
 {name:"Reencarnação",level:5,school:"Transmutação",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Alma volta num corpo novo de raça sorteada."},
 {name:"Vidência",level:5,school:"Adivinhação",rangeKind:'pessoal',duration:"10 minutos",concentration:true,castTime:"10 minutos",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Sensor invisível espiona uma criatura em qualquer lugar."},
 {name:"Aparência",level:5,school:"Ilusão",rangeKind:'m',rangeM:9,duration:"8 horas",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Muda a aparência de até 10 criaturas."},
 {name:"Telecinese",level:5,school:"Transmutação",rangeKind:'m',rangeM:18,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"FOR",dmgFormula:"0",halfOnSave:false,desc:"Move criaturas e objetos com a mente."},
 {name:"Círculo de Teleporte",level:5,school:"Conjuração",rangeKind:'m',rangeM:3,duration:"1 rodada",castTime:"1 ação",components:"V, M",effect:'utilidade',desc:"Portal para um círculo de teleporte conhecido."},
 {name:"Passo de Árvore",level:5,school:"Conjuração",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Entra numa árvore e sai de outra a até 150 m."},
 {name:"Muralha de Força",level:5,school:"Evocação",rangeKind:'m',rangeM:36,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Muralha invisível e indestrutível de força."},
 {name:"Muralha de Pedra",level:5,school:"Evocação",rangeKind:'m',rangeM:36,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Muralha de pedra que pode virar permanente."},
 {name:"Barreira de Lâminas",level:6,school:"Evocação",rangeKind:'m',rangeM:27,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"6d10",dmgType:"cortante",halfOnSave:true,desc:"Muralha circular de lâminas giratórias."},
 {name:"Relâmpago em Cadeia",level:6,school:"Evocação",rangeKind:'m',rangeM:45,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"10d8",dmgType:"elétrico",halfOnSave:true,desc:"Raio salta para até 3 alvos próximos do primeiro."},
 {name:"Círculo da Morte",level:6,school:"Necromancia",rangeKind:'m',rangeM:45,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"8d6",dmgType:"necrótico",halfOnSave:true,areaType:'circulo',areaSizeM:18,desc:"Esfera de energia negativa enorme."},
 {name:"Convocar Fada",level:6,school:"Conjuração",rangeKind:'m',rangeM:27,duration:"1 hora",concentration:true,castTime:"1 minuto",components:"V, S",effect:'utilidade',desc:"Invoca uma fada poderosa que luta por você."},
 {name:"Contingência",level:6,school:"Evocação",rangeKind:'pessoal',duration:"10 dias",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Guarda uma magia que dispara num gatilho definido."},
 {name:"Criar Morto-Vivo",level:6,school:"Necromancia",rangeKind:'m',rangeM:3,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Cria carniçais sob seu controle por 24 horas."},
 {name:"Desintegrar",level:6,school:"Transmutação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"10d6+40",dmgType:"força",halfOnSave:true,desc:"Raio que reduz alvo a pó se zerar os PV."},
 {name:"Convocação Instantânea de Drawmij",level:6,school:"Conjuração",rangeKind:'pessoal',duration:"Até dissipar",ritual:true,castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Objeto marcado volta à sua mão ao quebrar a safira (ritual)."},
 {name:"Olho Maligno",level:6,school:"Necromancia",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Olhar que adormece, apavora ou adoece o alvo."},
 {name:"Encontrar o Caminho",level:6,school:"Adivinhação",rangeKind:'pessoal',duration:"1 dia",concentration:true,castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Você sabe o caminho físico mais curto até um lugar conhecido."},
 {name:"Carne para Pedra",level:6,school:"Transmutação",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"0",halfOnSave:false,desc:"Alvo vai petrificando até virar estátua."},
 {name:"Proibição",level:6,school:"Abjuração",rangeKind:'pessoal',duration:"1 dia",ritual:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Área que fere tipos de criatura escolhidos e barra teleporte (ritual)."},
 {name:"Globo de Invulnerabilidade",level:6,school:"Abjuração",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Barreira que bloqueia magias de nível 5 ou menor."},
 {name:"Guardas e Proteções",level:6,school:"Abjuração",rangeKind:'pessoal',duration:"24 horas",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Defesas mágicas variadas num local (névoa, trancas, ilusões)."},
 {name:"Dano",level:6,school:"Necromancia",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"14d6",dmgType:"necrótico",halfOnSave:true,desc:"Doença devastadora: dano alto e PV máximo reduzido."},
 {name:"Curar",level:6,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'cura',dmgFormula:"70",desc:"Restaura 70 PV e encerra cego/surdo/doenças."},
 {name:"Banquete dos Heróis",level:6,school:"Conjuração",rangeKind:'m',rangeM:9,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Banquete que cura, imuniza a veneno/medo e dá PV temporários."},
 {name:"Dança Irresistível de Otto",level:6,school:"Encantamento",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Alvo dança sem parar: desvantagem e deslocamento 0."},
 {name:"Jarro Mágico",level:6,school:"Necromancia",rangeKind:'pessoal',duration:"Até dissipar",castTime:"1 minuto",components:"V, S, M",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,desc:"Sua alma possui o corpo de outra criatura."},
 {name:"Sugestão em Massa",level:6,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"24 horas",castTime:"1 ação",components:"V, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Sugere um curso de ação a até 12 criaturas."},
 {name:"Mover Terra",level:6,school:"Transmutação",rangeKind:'m',rangeM:36,duration:"2 horas",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Remodela o terreno lentamente."},
 {name:"Aliado Planar",level:6,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Pede ajuda a um celestial/corruptor/elemental mediante pagamento."},
 {name:"Ilusão Programada",level:6,school:"Ilusão",rangeKind:'m',rangeM:36,duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Ilusão gravada dispara com um gatilho."},
 {name:"Raio Solar",level:6,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"6d8",dmgType:"radiante",halfOnSave:true,areaType:'linha',areaSizeM:18,areaWidthM:1.5,desc:"Linha de luz solar que cega; ação para repetir."},
 {name:"Transporte por Plantas",level:6,school:"Conjuração",rangeKind:'m',rangeM:3,duration:"1 rodada",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Portal entre duas plantas grandes em qualquer distância."},
 {name:"Visão da Verdade",level:6,school:"Adivinhação",rangeKind:'toque',duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Vê através de ilusões, escuridão mágica e o Etéreo."},
 {name:"Muralha de Gelo",level:6,school:"Evocação",rangeKind:'m',rangeM:36,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"10d6",dmgType:"gélido",halfOnSave:true,desc:"Muralha de gelo; atravessar causa dano gélido."},
 {name:"Muralha de Espinhos",level:6,school:"Conjuração",rangeKind:'m',rangeM:36,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"7d8",dmgType:"perfurante",halfOnSave:true,desc:"Muralha de espinhos que fere quem atravessa."},
 {name:"Andar no Vento",level:6,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"8 horas",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Grupo vira névoa voadora rápida."},
 {name:"Palavra de Recordação",level:6,school:"Evocação",rangeKind:'pessoal',duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Você e até 5 aliados voltam a um santuário marcado."},
 {name:"Espada Arcana de Mordenkainen",level:7,school:"Evocação",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'ataque',dmgFormula:"3d10",dmgType:"força",desc:"Espada de força flutuante ataca com ação bônus."},
 {name:"Convocar Celestial",level:7,school:"Conjuração",rangeKind:'m',rangeM:27,duration:"1 hora",concentration:true,castTime:"1 minuto",components:"V, S",effect:'utilidade',desc:"Invoca um celestial que luta por você."},
 {name:"Bola de Fogo Controlável",level:7,school:"Evocação",rangeKind:'m',rangeM:45,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"12d6",dmgType:"fogo",halfOnSave:true,areaType:'circulo',areaSizeM:6,desc:"Esfera de fogo que explode quando você mandar (cresce a cada rodada)."},
 {name:"Palavra Divina",level:7,school:"Evocação",rangeKind:'m',rangeM:9,duration:"Instantânea",castTime:"1 ação bônus",components:"V",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,desc:"Palavra de poder: surdez, cegueira, atordoamento ou morte conforme PV."},
 {name:"Forma Etérea",level:7,school:"Transmutação",rangeKind:'pessoal',duration:"8 horas",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Você entra no plano Etéreo e atravessa objetos."},
 {name:"Dedo da Morte",level:7,school:"Necromancia",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"CON",dmgFormula:"7d8+30",dmgType:"necrótico",halfOnSave:true,desc:"Energia negativa; humanoide morto vira zumbi seu."},
 {name:"Tempestade de Fogo",level:7,school:"Evocação",rangeKind:'m',rangeM:45,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"7d10",dmgType:"fogo",halfOnSave:true,areaType:'cubo',areaSizeM:10,desc:"Chamas caem em até dez cubos de 3 m."},
 {name:"Prisão de Força",level:7,school:"Evocação",rangeKind:'m',rangeM:30,duration:"1 hora",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Jaula ou caixa de força indestrutível prende criaturas."},
 {name:"Mansão Magnífica de Mordenkainen",level:7,school:"Conjuração",rangeKind:'m',rangeM:90,duration:"24 horas",castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Mansão extradimensional com servos e banquete."},
 {name:"Miragem Arcana",level:7,school:"Ilusão",rangeKind:'pessoal',duration:"10 dias",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Ilusão de terreno enorme com cheiro, som e tato."},
 {name:"Viagem Planar",level:7,school:"Conjuração",rangeKind:'m',rangeM:3,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,desc:"Viaja a outro plano ou bane uma criatura para lá."},
 {name:"Rajada Prismática",level:7,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"10d6",dmgType:"variado",halfOnSave:true,areaType:'cone',areaSizeM:18,desc:"Sete raios coloridos, cada um com efeito e dano próprios."},
 {name:"Projetar Imagem",level:7,school:"Ilusão",rangeKind:'pessoal',duration:"1 dia",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Cópia ilusória sua que vê, ouve e conjura por você."},
 {name:"Regenerar",level:7,school:"Transmutação",rangeKind:'toque',duration:"1 hora",castTime:"1 minuto",components:"V, S, M",effect:'cura',dmgFormula:"4d8+15",addMod:true,desc:"Cura alta, regenera 1 PV por rodada e recoloca membros."},
 {name:"Ressurreição",level:7,school:"Necromancia",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'cura',dmgFormula:"1",desc:"Traz de volta quem morreu há até 100 anos."},
 {name:"Gravidade Reversa",level:7,school:"Transmutação",rangeKind:'m',rangeM:30,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"0",halfOnSave:false,areaType:'circulo',areaSizeM:15,desc:"Gravidade inverte numa área: tudo cai para cima."},
 {name:"Sequestrar",level:7,school:"Transmutação",rangeKind:'toque',duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CAR",dmgFormula:"0",halfOnSave:false,desc:"Alvo some e fica suspenso, invisível e indetectável."},
 {name:"Simulacro",level:7,school:"Ilusão",rangeKind:'toque',duration:"Até dissipar",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Cópia de neve/gelo de uma criatura, com metade dos PV."},
 {name:"Símbolo",level:7,school:"Abjuração",rangeKind:'toque',duration:"Até dissipar",castTime:"1 minuto",components:"V, S, M",effect:'resistencia',saveAttr:"variado",dmgFormula:"0",halfOnSave:false,desc:"Runa armadilha: morte, discórdia, medo, dor, sono ou atordoamento."},
 {name:"Teleporte",level:7,school:"Conjuração",rangeKind:'m',rangeM:3,duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Teleporta grupo a lugar conhecido, com risco se for vago."},
 {name:"Formas Animais",level:8,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"1 dia",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Até 10 aliados viram feras à escolha."},
 {name:"Campo Antimagia",level:8,school:"Abjuração",rangeKind:'pessoal',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Esfera onde magia simplesmente não funciona."},
 {name:"Antipatia/Simpatia",level:8,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"10 dias",castTime:"1 hora",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Criaturas de um tipo fogem do alvo ou são atraídas a ele."},
 {name:"Clone",level:8,school:"Necromancia",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Corpo reserva que recebe sua alma se você morrer."},
 {name:"Controlar o Clima",level:8,school:"Transmutação",rangeKind:'pessoal',duration:"8 horas",concentration:true,castTime:"10 minutos",components:"V, S, M",effect:'utilidade',desc:"Muda chuva, vento e temperatura da região."},
 {name:"Semiplano",level:8,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"1 hora",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Porta para um semiplano vazio seu."},
 {name:"Dominar Monstro",level:8,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Controla qualquer criatura telepaticamente."},
 {name:"Terremoto",level:8,school:"Evocação",rangeKind:'m',rangeM:150,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"DES",dmgFormula:"0",halfOnSave:false,areaType:'circulo',areaSizeM:30,desc:"Terremoto derruba, abre fissuras e derruba estruturas."},
 {name:"Mente em Branco",level:8,school:"Abjuração",rangeKind:'toque',duration:"24 horas",castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Imune a dano psíquico, leitura de mente e adivinhação."},
 {name:"Mente Fraca",level:8,school:"Encantamento",rangeKind:'m',rangeM:45,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"INT",dmgFormula:"4d6",dmgType:"psíquico",halfOnSave:true,desc:"Esmaga o intelecto: INT e CAR viram 1."},
 {name:"Lábia",level:8,school:"Transmutação",rangeKind:'pessoal',duration:"1 hora",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Testes de Carisma viram no mínimo 15 no dado."},
 {name:"Aura Sagrada",level:8,school:"Abjuração",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Luz divina: vantagem em resistências e inimigos cegos ao acertar."},
 {name:"Nuvem Incendiária",level:8,school:"Conjuração",rangeKind:'m',rangeM:45,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"10d8",dmgType:"fogo",halfOnSave:true,areaType:'circulo',areaSizeM:6,desc:"Nuvem de fumaça e brasas que se move e queima."},
 {name:"Labirinto",level:8,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Alvo some num labirinto extradimensional."},
 {name:"Palavra de Poder: Atordoar",level:8,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Alvo com 150 PV ou menos fica atordoado."},
 {name:"Explosão Solar",level:8,school:"Evocação",rangeKind:'m',rangeM:45,duration:"Instantânea",castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"CON",dmgFormula:"12d6",dmgType:"radiante",halfOnSave:true,areaType:'circulo',areaSizeM:18,desc:"Explosão de luz solar que cega; dissipa escuridão mágica."},
 {name:"Tsunami",level:8,school:"Conjuração",rangeKind:'pessoal',duration:"6 rodadas",concentration:true,castTime:"1 minuto",components:"V, S",effect:'resistencia',saveAttr:"FOR",dmgFormula:"6d10",dmgType:"concussão",halfOnSave:true,desc:"Muralha de água gigante avança varrendo tudo."},
 {name:"Projeção Astral",level:9,school:"Necromancia",rangeKind:'m',rangeM:3,duration:"Especial",castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Almas viajam pelo plano Astral deixando os corpos."},
 {name:"Previsão",level:9,school:"Adivinhação",rangeKind:'toque',duration:"8 horas",castTime:"1 minuto",components:"V, S, M",effect:'utilidade',desc:"Alvo não pode ser surpreendido; vantagem em quase tudo."},
 {name:"Portal",level:9,school:"Conjuração",rangeKind:'m',rangeM:18,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Portal para outro plano; pode chamar uma criatura pelo nome."},
 {name:"Aprisionamento",level:9,school:"Abjuração",rangeKind:'m',rangeM:9,duration:"Até dissipar",castTime:"1 minuto",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Prende a criatura em sono, jaula, correntes ou esfera diminuta."},
 {name:"Cura em Massa",level:9,school:"Evocação",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'cura',dmgFormula:"700",desc:"700 PV divididos entre criaturas à escolha; encerra cego/surdo/doenças."},
 {name:"Chuva de Meteoros",level:9,school:"Evocação",rangeKind:'m',rangeM:300,duration:"Instantânea",castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"20d6",dmgType:"fogo",halfOnSave:true,areaType:'circulo',areaSizeM:12,desc:"Quatro meteoros explodem: fogo + concussão em áreas enormes."},
 {name:"Palavra de Poder: Curar",level:9,school:"Evocação",rangeKind:'toque',duration:"Instantânea",castTime:"1 ação",components:"V",effect:'cura',dmgFormula:"0",desc:"Alvo recupera todos os PV e sai de enfeitiçado/amedrontado/paralisado/atordoado."},
 {name:"Palavra de Poder: Matar",level:9,school:"Encantamento",rangeKind:'m',rangeM:18,duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Alvo com 100 PV ou menos morre na hora."},
 {name:"Muralha Prismática",level:9,school:"Abjuração",rangeKind:'m',rangeM:18,duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"10d6",dmgType:"variado",halfOnSave:true,desc:"Sete camadas coloridas, cada uma bloqueia e fere de um jeito."},
 {name:"Metamorfose",level:9,school:"Transmutação",rangeKind:'m',rangeM:18,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',desc:"Vira qualquer criatura de ND até seu nível, com as estatísticas dela."},
 {name:"Tempestade da Vingança",level:9,school:"Conjuração",rangeKind:'m',rangeM:150,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"DES",dmgFormula:"2d6",dmgType:"ácido",halfOnSave:true,areaType:'circulo',areaSizeM:108,desc:"Tempestade apocalíptica em fases: ácido, raios, granizo e ventania."},
 {name:"Parar o Tempo",level:9,school:"Transmutação",rangeKind:'pessoal',duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Você age por 1d4+1 turnos enquanto tudo congela."},
 {name:"Polimorfia Verdadeira",level:9,school:"Transmutação",rangeKind:'m',rangeM:9,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Transformação completa e possivelmente permanente."},
 {name:"Ressurreição Verdadeira",level:9,school:"Necromancia",rangeKind:'toque',duration:"Instantânea",castTime:"1 hora",components:"V, S, M",effect:'cura',dmgFormula:"1",desc:"Traz de volta quem morreu há até 200 anos, mesmo sem corpo."},
 {name:"Estranho",level:9,school:"Ilusão",rangeKind:'m',rangeM:36,duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'resistencia',saveAttr:"SAB",dmgFormula:"4d10",dmgType:"psíquico",halfOnSave:true,areaType:'circulo',areaSizeM:9,desc:"Pesadelo ilusório em massa que fere e assusta."},
 {name:"Desejo",level:9,school:"Conjuração",rangeKind:'pessoal',duration:"Instantânea",castTime:"1 ação",components:"V",effect:'utilidade',desc:"Replica qualquer magia de nível 8 ou menor, ou altera a realidade com risco."},
 {name:"Aura de Vitalidade",level:3,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V",effect:'utilidade',dmgFormula:"0",desc:"Aura de 9 m: ação bônus cura 2d6 em você ou aliado na aura."},
 {name:"Aura de Vida",level:4,school:"Abjuração",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V",effect:'utilidade',dmgFormula:"0",desc:"Aura de 9 m: resistência a necrótico e aliado que cai a 0 PV volta a 1 PV."},
 {name:"Círculo de Poder",level:5,school:"Abjuração",rangeKind:'pessoal',duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V",effect:'utilidade',dmgFormula:"0",desc:"Esfera de 9 m: aliados têm vantagem em resistências contra magias."},
 {name:"Aura de Pureza",level:4,school:"Abjuração",rangeKind:'pessoal',duration:"10 minutos",concentration:true,castTime:"1 ação",components:"V",effect:'utilidade',dmgFormula:"0",desc:"Aura de 9 m: imunidade a veneno/doença e vantagem contra condições."},
 {name:"Rogar Maldição",level:3,school:"Necromancia",rangeKind:'toque',duration:"1 minuto",concentration:true,castTime:"1 ação",components:"V, S",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Amaldiçoa criatura (resist. SAB): desvantagem num atributo ou nos ataques, ou perde a ação em alguns turnos."},
 {name:"Duelo Compelido",level:1,school:"Encantamento",rangeKind:'m',rangeM:9,duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'resistencia',saveAttr:"SAB",dmgFormula:"0",halfOnSave:false,desc:"Compelido a duelar com você (resist. SAB): desvantagem contra outros e não pode se afastar."},
 {name:"Invocar Aberração",level:4,school:"Conjuração",rangeKind:'m',rangeM:27,duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S, M",effect:'utilidade',dmgFormula:"0",desc:"Invoca espírito aberrante aliado (ficha conduzida pelo mestre)."},
 {name:"Golpe Trovejante",level:1,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: seu próximo acerto corpo a corpo causa +2d6 de trovão; o alvo faz resistência de FOR ou é empurrado 3 m e cai. +1d6 por nível do espaço acima do 1º."},
 {name:"Golpe Colérico",level:1,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: seu próximo acerto corpo a corpo causa +1d6 psíquico; o alvo faz resistência de SAB ou fica amedrontado até a magia acabar."},
 {name:"Golpe Constritor",level:1,school:"Conjuração",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: seu próximo acerto com arma prende o alvo em vinhas — resistência de FOR ou fica contido e sofre 1d6 perfurante no início de cada turno dele. +1d6 por nível do espaço acima do 1º."},
 {name:"Golpe Flamejante",level:1,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: seu próximo acerto corpo a corpo causa +1d6 de fogo e incendeia o alvo: 1d6 de fogo no início de cada turno dele até passar numa resistência de CON. +1d6 inicial por nível do espaço acima do 1º."},
 {name:"Golpe Cegante",level:3,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: seu próximo acerto corpo a corpo causa +3d8 radiante; o alvo faz resistência de CON ou fica cego até a magia acabar (repete no fim de cada turno dele)."},
 {name:"Golpe Lancinante",level:4,school:"Evocação",rangeKind:'pessoal',duration:"1 minuto",concentration:true,castTime:"1 ação bônus",components:"V",effect:'utilidade',desc:"Ação bônus: seu próximo acerto corpo a corpo causa +4d6 psíquico; o alvo faz resistência de SAB ou fica sem reação, com desvantagem em testes e resistências, e ataques contra ele têm vantagem, até o fim do próximo turno dele."},
 {name:"Flecha Relâmpago",level:3,school:"Transmutação",rangeKind:'pessoal',duration:"Instantânea",castTime:"1 ação bônus",components:"V, S",effect:'utilidade',desc:"Ação bônus: seu próximo ataque à distância neste turno vira um relâmpago: 4d8 elétrico no alvo (em vez do dano normal da arma) e 2d8 elétrico em quem estiver a até 3 m dele (resist. DES para metade). +1d8/+1d8 por nível do espaço acima do 3º."},
 {name:"Arma Elemental",level:3,school:"Transmutação",rangeKind:'toque',duration:"1 hora",concentration:true,castTime:"1 ação",components:"V, S",effect:'utilidade',desc:"Arma tocada vira mágica: +1 em ataque e dano e +1d4 de dano de ácido, frio, fogo, elétrico ou trovão (à sua escolha). Espaço de 5º–6º nível: +2 e 2d4; 7º+: +3 e 3d4."},
];
const SPELL_CLASSES={"Respingo Ácido": ["feiticeiro", "mago"], "Proteção contra Lâminas": ["bardo", "feiticeiro", "mago", "paladino", "bruxo"], "Luzes Dançantes": ["bardo", "feiticeiro", "mago"], "Amizade": ["bardo", "feiticeiro", "mago", "paladino", "bruxo"], "Jato Venenoso": ["druida", "feiticeiro", "mago", "bruxo"], "Raio de Gelo": ["feiticeiro", "mago"], "Resistência": ["clerigo", "druida"], "Bordão Místico": ["druida"], "Toque Chocante": ["feiticeiro", "mago", "bruxo"], "Estabilizar": ["clerigo"], "Ataque Certeiro": ["bardo", "feiticeiro", "mago", "paladino", "bruxo"], "Alarme": ["mago", "patrulheiro"], "Amizade Animal": ["bardo", "druida", "patrulheiro"], "Braços de Hadar": ["bruxo"], "Orbe Cromático": ["feiticeiro", "mago"], "Leque Cromático": ["bardo", "feiticeiro", "mago"], "Criar ou Destruir Água": ["clerigo", "druida"], "Detectar o Bem e o Mal": ["clerigo", "paladino"], "Detectar Veneno e Doença": ["clerigo", "druida", "paladino", "patrulheiro"], "Sussurros Dissonantes": ["bardo"], "Favor Divino": ["paladino"], "Vida Falsa": ["feiticeiro", "mago", "bruxo"], "Encontrar Familiar": ["mago"], "Graxa": ["mago"], "Raio Guiador": ["clerigo"], "Chuva de Espinhos": ["patrulheiro"], "Heroísmo": ["bardo", "paladino"], "Bruxaria": ["bruxo"], "Marca do Caçador": ["patrulheiro"], "Escrita Ilusória": ["bardo", "mago", "bruxo"], "Infligir Ferimentos": ["clerigo"], "Passos Longos": ["bardo", "druida", "patrulheiro"], "Proteção contra o Bem e o Mal": ["clerigo", "mago", "paladino", "bruxo"], "Purificar Alimentos e Bebidas": ["clerigo", "druida", "paladino"], "Raio da Doença": ["feiticeiro", "mago"], "Imagem Silenciosa": ["bardo", "feiticeiro", "mago"], "Risada Histérica de Tasha": ["bardo", "mago"], "Disco Flutuante de Tenser": ["mago"], "Onda Trovejante": ["bardo", "druida", "feiticeiro", "mago"], "Servo Invisível": ["bardo", "mago"], "Raio Bruxo": ["bruxo"], "Ajuda": ["clerigo", "paladino"], "Alterar-se": ["feiticeiro", "mago", "bruxo"], "Mensageiro Animal": ["bardo", "druida", "patrulheiro"], "Tranca Arcana": ["mago"], "Augúrio": ["clerigo"], "Borrar": ["feiticeiro", "mago"], "Marca da Punição": ["paladino"], "Acalmar Emoções": ["bardo", "clerigo"], "Nuvem de Adagas": ["bardo", "feiticeiro", "mago", "bruxo"], "Chama Contínua": ["clerigo", "mago"], "Cordão de Flechas": ["patrulheiro"], "Coroa da Loucura": ["bardo", "feiticeiro", "mago", "bruxo"], "Visão no Escuro": ["druida", "feiticeiro", "mago", "patrulheiro"], "Ampliar/Reduzir": ["druida", "feiticeiro", "mago", "bruxo"], "Cativar": ["bardo", "mago", "bruxo"], "Encontrar Montaria": ["paladino"], "Encontrar Armadilhas": ["clerigo", "druida", "patrulheiro"], "Lâmina Flamejante": ["druida"], "Repouso Tranquilo": ["clerigo", "mago"], "Metal Escaldante": ["bardo", "druida"], "Abrir": ["bardo", "mago"], "Localizar Animais ou Plantas": ["bardo", "druida", "patrulheiro"], "Localizar Objeto": ["bardo", "clerigo", "druida", "mago", "paladino", "patrulheiro"], "Boca Mágica": ["bardo", "mago"], "Arma Mágica": ["clerigo", "mago", "paladino"], "Flecha Ácida de Melf": ["mago"], "Raio Lunar": ["druida"], "Aura Mágica de Nystul": ["mago"], "Força Fantasmagórica": ["bardo", "feiticeiro", "mago", "bruxo"], "Oração de Cura": ["clerigo"], "Proteção contra Veneno": ["clerigo", "druida", "paladino", "patrulheiro"], "Raio do Enfraquecimento": ["mago", "bruxo"], "Truque da Corda": ["mago"], "Ver Invisibilidade": ["bardo", "feiticeiro", "mago"], "Estilhaçar": ["bardo", "feiticeiro", "mago", "paladino", "bruxo"], "Escalar como Aranha": ["druida", "feiticeiro", "mago", "bruxo"], "Zona da Verdade": ["bardo", "clerigo", "paladino"], "Animar Mortos": ["clerigo", "mago"], "Farol da Esperança": ["clerigo"], "Maldição": ["bardo", "clerigo", "bruxo"], "Piscar": ["feiticeiro", "mago"], "Chamar Relâmpagos": ["druida"], "Clarividência": ["bardo", "clerigo", "mago", "bruxo"], "Convocar Animais": ["druida", "patrulheiro"], "Criar Alimentos e Água": ["clerigo", "paladino"], "Luz do Dia": ["clerigo", "druida", "paladino", "patrulheiro"], "Forma Gasosa": ["feiticeiro", "mago", "bruxo"], "Glifo de Vigilância": ["bardo", "clerigo", "mago"], "Cabana de Leomund": ["bardo", "mago"], "Círculo Mágico": ["clerigo", "mago", "paladino", "bruxo"], "Imagem Maior": ["bardo", "feiticeiro", "mago", "bruxo"], "Palavra de Cura em Massa": ["bardo", "clerigo"], "Fundir-se à Pedra": ["clerigo", "druida"], "Indetectável": ["bardo", "mago", "patrulheiro"], "Corcel Fantasmagórico": ["mago"], "Proteção contra Energia": ["clerigo", "druida", "feiticeiro", "mago", "paladino", "patrulheiro"], "Remover Maldição": ["clerigo", "mago", "bruxo"], "Enviar Mensagem": ["bardo", "clerigo", "mago"], "Tempestade de Granizo": ["druida", "feiticeiro", "mago"], "Falar com Plantas": ["bardo", "druida", "patrulheiro"], "Nuvem Fétida": ["bardo", "feiticeiro", "mago", "bruxo"], "Línguas": ["bardo", "clerigo", "mago", "bruxo"], "Respirar na Água": ["druida", "feiticeiro", "mago", "patrulheiro"], "Andar sobre as Águas": ["clerigo", "druida", "patrulheiro"], "Olho Arcano": ["mago"], "Banimento": ["clerigo", "druida", "feiticeiro", "mago", "paladino", "bruxo"], "Tentáculos Negros de Evard": ["mago"], "Praga": ["druida", "feiticeiro", "mago", "bruxo"], "Compulsão": ["bardo"], "Confusão": ["bardo", "druida", "feiticeiro", "mago"], "Convocar Elementais Menores": ["druida", "feiticeiro", "mago"], "Convocar Seres da Floresta": ["bardo", "druida"], "Controlar Água": ["clerigo", "druida", "mago"], "Proteção contra a Morte": ["clerigo", "paladino"], "Porta Dimensional": ["bardo", "feiticeiro", "mago", "bruxo"], "Adivinhação": ["clerigo"], "Dominar Fera": ["druida", "feiticeiro"], "Fabricar": ["mago"], "Cão Fiel de Mordenkainen": ["mago"], "Escudo de Fogo": ["feiticeiro", "mago"], "Liberdade de Movimento": ["bardo", "clerigo", "patrulheiro"], "Inseto Gigante": ["druida"], "Vinha Agarradora": ["druida", "patrulheiro"], "Invisibilidade Maior": ["bardo", "feiticeiro", "mago"], "Guardião da Fé": ["clerigo"], "Terreno Alucinatório": ["bardo", "druida", "mago", "bruxo"], "Tempestade de Gelo": ["druida", "feiticeiro", "mago"], "Localizar Criatura": ["bardo", "clerigo", "mago", "paladino", "patrulheiro"], "Assassino Fantasmagórico": ["bardo", "mago"], "Polimorfia": ["bardo", "druida", "feiticeiro", "mago"], "Santuário Particular de Mordenkainen": ["mago"], "Esfera Resiliente de Otiluke": ["mago"], "Baú Secreto de Leomund": ["mago"], "Moldar Pedra": ["clerigo", "druida", "mago"], "Pele de Pedra": ["clerigo", "druida", "feiticeiro", "mago", "patrulheiro"], "Muralha de Fogo": ["druida", "feiticeiro", "mago", "bruxo"], "Animar Objetos": ["bardo", "feiticeiro", "mago"], "Casca Antivida": ["druida"], "Mão Arcana de Bigby": ["mago"], "Despertar": ["bardo", "druida"], "Névoa Mortal": ["druida", "feiticeiro", "mago", "bruxo"], "Comunhão": ["clerigo"], "Comunhão com a Natureza": ["druida", "patrulheiro"], "Cone de Frio": ["druida", "feiticeiro", "mago", "bruxo"], "Convocar Elemental": ["druida", "feiticeiro", "mago", "bruxo"], "Contatar Outro Plano": ["mago", "bruxo"], "Contágio": ["clerigo", "druida"], "Criação": ["feiticeiro", "mago"], "Dissipar o Bem e o Mal": ["clerigo", "paladino"], "Dominar Pessoa": ["bardo", "feiticeiro", "mago"], "Sonho": ["bardo", "mago", "bruxo"], "Coluna de Chamas": ["clerigo"], "Geas": ["bardo", "clerigo", "druida", "mago", "paladino"], "Restauração Maior": ["bardo", "clerigo"], "Consagrar": ["clerigo"], "Imobilizar Monstro": ["bardo", "feiticeiro", "mago", "bruxo"], "Praga de Insetos": ["clerigo", "druida", "feiticeiro"], "Conhecimento Lendário": ["bardo", "clerigo", "mago"], "Curar Ferimentos em Massa": ["bardo", "clerigo", "druida"], "Desorientar": ["bardo", "feiticeiro"], "Modificar Memória": ["bardo", "mago"], "Atravessar Parede": ["mago"], "Vínculo Planar": ["bardo", "clerigo", "druida", "mago", "bruxo"], "Reviver os Mortos": ["bardo", "clerigo", "paladino"], "Vínculo Telepático de Rary": ["bardo", "mago"], "Reencarnação": ["druida"], "Vidência": ["bardo", "clerigo", "druida", "mago", "bruxo"], "Aparência": ["bardo", "feiticeiro", "mago"], "Telecinese": ["feiticeiro", "mago"], "Círculo de Teleporte": ["bardo", "feiticeiro", "mago"], "Passo de Árvore": ["druida", "patrulheiro"], "Muralha de Força": ["mago"], "Muralha de Pedra": ["druida", "feiticeiro", "mago", "bruxo"], "Barreira de Lâminas": ["clerigo"], "Relâmpago em Cadeia": ["feiticeiro", "mago"], "Círculo da Morte": ["feiticeiro", "mago", "bruxo"], "Convocar Fada": ["druida", "mago", "bruxo"], "Contingência": ["mago"], "Criar Morto-Vivo": ["clerigo", "mago", "bruxo"], "Desintegrar": ["feiticeiro", "mago"], "Convocação Instantânea de Drawmij": ["mago"], "Olho Maligno": ["bardo", "mago", "bruxo"], "Encontrar o Caminho": ["bardo", "clerigo", "druida"], "Carne para Pedra": ["druida", "feiticeiro", "mago", "bruxo"], "Proibição": ["clerigo"], "Globo de Invulnerabilidade": ["feiticeiro", "mago"], "Guardas e Proteções": ["mago"], "Dano": ["clerigo"], "Curar": ["clerigo", "druida"], "Banquete dos Heróis": ["bardo", "clerigo", "druida"], "Dança Irresistível de Otto": ["bardo", "mago"], "Jarro Mágico": ["mago"], "Sugestão em Massa": ["bardo", "feiticeiro", "mago", "bruxo"], "Mover Terra": ["druida", "mago"], "Aliado Planar": ["clerigo"], "Ilusão Programada": ["bardo", "mago"], "Raio Solar": ["clerigo", "druida", "feiticeiro", "mago"], "Transporte por Plantas": ["druida"], "Visão da Verdade": ["bardo", "clerigo", "mago", "bruxo"], "Muralha de Gelo": ["mago"], "Muralha de Espinhos": ["druida"], "Andar no Vento": ["druida"], "Palavra de Recordação": ["clerigo"], "Espada Arcana de Mordenkainen": ["bardo", "mago"], "Convocar Celestial": ["clerigo"], "Bola de Fogo Controlável": ["feiticeiro", "mago"], "Palavra Divina": ["clerigo"], "Forma Etérea": ["bardo", "clerigo", "mago", "bruxo"], "Dedo da Morte": ["feiticeiro", "mago", "bruxo"], "Tempestade de Fogo": ["clerigo", "druida", "feiticeiro"], "Prisão de Força": ["mago"], "Mansão Magnífica de Mordenkainen": ["bardo", "mago"], "Miragem Arcana": ["bardo", "druida", "mago"], "Viagem Planar": ["clerigo", "druida", "feiticeiro", "mago", "paladino", "bruxo"], "Rajada Prismática": ["feiticeiro", "mago"], "Projetar Imagem": ["bardo", "mago"], "Regenerar": ["bardo", "clerigo", "druida"], "Ressurreição": ["bardo", "clerigo"], "Gravidade Reversa": ["druida", "feiticeiro", "mago", "bruxo"], "Sequestrar": ["mago"], "Simulacro": ["mago"], "Símbolo": ["bardo", "clerigo", "mago", "bruxo"], "Teleporte": ["bardo", "feiticeiro", "mago"], "Formas Animais": ["bardo", "druida"], "Campo Antimagia": ["clerigo", "mago"], "Antipatia/Simpatia": ["druida", "mago"], "Clone": ["mago"], "Controlar o Clima": ["clerigo", "druida", "mago"], "Semiplano": ["mago", "bruxo"], "Dominar Monstro": ["bardo", "feiticeiro", "mago", "bruxo"], "Terremoto": ["clerigo", "druida", "mago"], "Mente em Branco": ["bardo", "mago"], "Mente Fraca": ["bardo", "druida", "mago", "bruxo"], "Lábia": ["bardo"], "Aura Sagrada": ["clerigo"], "Nuvem Incendiária": ["feiticeiro", "mago"], "Labirinto": ["mago"], "Palavra de Poder: Atordoar": ["bardo", "feiticeiro", "mago", "bruxo"], "Explosão Solar": ["clerigo", "druida", "feiticeiro", "mago", "bruxo"], "Tsunami": ["druida"], "Projeção Astral": ["clerigo", "mago", "bruxo"], "Previsão": ["bardo", "druida", "mago", "bruxo"], "Portal": ["clerigo", "druida", "mago", "bruxo"], "Aprisionamento": ["mago", "bruxo"], "Cura em Massa": ["clerigo"], "Chuva de Meteoros": ["feiticeiro", "mago"], "Palavra de Poder: Curar": ["clerigo"], "Palavra de Poder: Matar": ["bardo", "feiticeiro", "mago", "bruxo"], "Muralha Prismática": ["mago"], "Metamorfose": ["bardo", "druida", "feiticeiro", "mago", "bruxo"], "Tempestade da Vingança": ["druida"], "Parar o Tempo": ["feiticeiro", "mago"], "Polimorfia Verdadeira": ["bardo", "feiticeiro", "mago", "bruxo"], "Ressurreição Verdadeira": ["clerigo", "druida"], "Estranho": ["bardo", "mago", "bruxo"], "Desejo": ["feiticeiro", "mago"], "Raio de Fogo": ["feiticeiro", "mago"], "Luz": ["bardo", "clerigo", "druida", "mago", "feiticeiro"], "Mãos Mágicas": ["bardo", "feiticeiro", "mago", "bruxo"], "Orientação": ["clerigo", "druida"], "Chama Sagrada": ["clerigo"], "Rajada Mística": ["bruxo"], "Míssil Mágico": ["feiticeiro", "mago"], "Escudo Arcano": ["feiticeiro", "mago"], "Curar Ferimentos": ["bardo", "clerigo", "druida", "paladino", "patrulheiro"], "Palavra de Cura": ["bardo", "clerigo"], "Sono": ["bardo", "feiticeiro", "mago"], "Armadura de Mago": ["feiticeiro", "mago"], "Detectar Magia": ["bardo", "clerigo", "druida", "mago", "paladino", "patrulheiro"], "Bênção": ["clerigo", "paladino"], "Passo Nebuloso": ["feiticeiro", "mago", "bruxo"], "Invisibilidade": ["bardo", "feiticeiro", "mago", "bruxo"], "Teia": ["feiticeiro", "mago", "bruxo"], "Esfera Flamejante": ["druida", "feiticeiro", "mago", "bruxo"], "Bola de Fogo": ["feiticeiro", "mago"], "Relâmpago": ["feiticeiro", "mago"], "Taumaturgia": ["clerigo"], "Consertar": ["bardo", "clerigo", "druida", "mago"], "Prestidigitação": ["bardo", "feiticeiro", "mago", "bruxo"], "Ilusão Menor": ["bardo", "feiticeiro", "mago", "bruxo"], "Toque Gélido": ["feiticeiro", "mago", "bruxo"], "Druidismo": ["druida"], "Produzir Chama": ["druida"], "Chicote de Espinhos": ["druida"], "Zombaria Viciosa": ["bardo"], "Mensagem": ["bardo", "feiticeiro", "mago"], "Perdição": ["bardo", "clerigo", "bruxo"], "Comando": ["clerigo", "paladino"], "Escudo da Fé": ["clerigo", "paladino"], "Santuário": ["clerigo"], "Falar com Animais": ["bardo", "druida", "patrulheiro"], "Enredar": ["druida", "patrulheiro"], "Névoa Obscurecente": ["druida", "feiticeiro", "mago", "patrulheiro"], "Boas Bagas": ["druida", "patrulheiro"], "Fogo das Fadas": ["bardo", "druida"], "Enfeitiçar Pessoa": ["bardo", "druida", "feiticeiro", "mago", "bruxo"], "Disfarce": ["bardo", "feiticeiro", "mago"], "Queda Suave": ["feiticeiro", "mago"], "Mãos Flamejantes": ["feiticeiro", "mago"], "Armadura de Agathys": ["bruxo"], "Repreensão Infernal": ["bruxo"], "Compreender Idiomas": ["bardo", "feiticeiro", "mago", "bruxo"], "Identificação": ["bardo", "mago"], "Salto": ["druida", "feiticeiro", "mago", "patrulheiro"], "Recuo Acelerado": ["druida", "feiticeiro", "mago", "bruxo"], "Restauração Menor": ["bardo", "clerigo", "druida", "paladino", "patrulheiro"], "Aprimorar Atributo": ["bardo", "clerigo", "druida", "mago", "patrulheiro"], "Arma Espiritual": ["clerigo"], "Silêncio": ["bardo", "clerigo", "patrulheiro"], "Pele de Árvore": ["druida", "patrulheiro"], "Passos sem Pegadas": ["druida", "patrulheiro"], "Crescimento de Espinhos": ["druida", "patrulheiro"], "Imagem Espelhada": ["feiticeiro", "mago", "bruxo"], "Escuridão": ["druida", "feiticeiro", "mago", "bruxo"], "Levitação": ["feiticeiro", "mago"], "Sugestão": ["bardo", "feiticeiro", "mago", "bruxo"], "Raio Ardente": ["feiticeiro", "mago"], "Cegueira/Surdez": ["bardo", "clerigo", "druida", "feiticeiro", "mago", "bruxo"], "Paralisar Pessoa": ["bardo", "clerigo", "mago", "feiticeiro", "bruxo"], "Detectar Pensamentos": ["bardo", "mago"], "Lufada de Vento": ["druida", "feiticeiro", "mago"], "Revivificar": ["clerigo", "paladino"], "Dissipar Magia": ["bardo", "clerigo", "druida", "mago", "feiticeiro", "bruxo"], "Espíritos Guardiões": ["clerigo"], "Falar com Mortos": ["bardo", "clerigo", "bruxo"], "Crescer Plantas": ["bardo", "druida", "patrulheiro"], "Muralha de Vento": ["druida", "patrulheiro"], "Voo": ["druida", "feiticeiro", "mago", "bruxo"], "Aceleração": ["feiticeiro", "mago"], "Lentidão": ["feiticeiro", "mago"], "Contramagia": ["feiticeiro", "mago", "bruxo"], "Padrão Hipnótico": ["bardo", "feiticeiro", "mago", "bruxo"], "Medo": ["bardo", "feiticeiro", "mago", "bruxo"], "Fome de Hadar": ["bruxo"], "Toque Vampírico": ["mago", "bruxo"], "Golpe Trovejante": ["paladino"], "Golpe Colérico": ["paladino"], "Golpe Constritor": ["patrulheiro"], "Golpe Flamejante": ["paladino"], "Golpe Cegante": ["paladino"], "Golpe Lancinante": ["paladino"], "Flecha Relâmpago": ["patrulheiro"], "Arma Elemental": ["paladino"]};
COMPENDIUM_SPELLS.forEach(sp=>{sp.classes=SPELL_CLASSES[sp.name]||[]});
// Correcoes de dados do compendio (auditoria de efeitos 26/12/2026):
// alvos multiplos, upcast, condicao aplicada, tempos/duracoes.
const SPELL_DATA_FIXES={
 'Sugestão em Massa':{targetsMax:12},
 'Banquete dos Heróis':{targetsMax:12,duration:'24 horas',castTime:'10 minutos'},
 'Andar no Vento':{targetsMax:10,targetsUpcast:1},
 'Formas Animais':{targetsMax:10,concentration:true},
 'Respirar na Água':{targetsMax:10},
 'Andar sobre as Águas':{targetsMax:10},
 'Passos sem Pegadas':{targetsMax:10},
 'Palavra de Cura em Massa':{targetsMax:6,addMod:true},
 'Curar Ferimentos em Massa':{targetsMax:6,addMod:true,upcastFormula:'1d8'},
 'Cura em Massa':{targetsMax:6},
 'Aceleração':{targetsUpcast:1},
 'Voo':{targetsUpcast:1},
 'Ampliar/Reduzir':{targetsUpcast:1},
 'Paralisar Pessoa':{targetsUpcast:1},
 'Imobilizar Monstro':{targetsUpcast:1},
 'Dominar Pessoa':{targetsUpcast:1},
 'Dominar Fera':{targetsUpcast:1},
 'Dominar Monstro':{targetsUpcast:1},
 'Banimento':{targetsUpcast:1},
 'Polimorfia':{targetsUpcast:1},
 'Cegueira/Surdez':{targetsUpcast:1},
 'Enfeitiçar Pessoa':{targetsUpcast:1},
 'Comando':{targetsUpcast:1},
 'Sono':{upcastFormula:'2d8'},
 'Círculo da Morte':{upcastFormula:'2d6'},
 'Desintegrar':{upcastFormula:'3d6',halfOnSave:false},
 'Dedo da Morte':{upcastFormula:'2d8'},
 'Curar':{upcastFormula:'10'},
 'Relâmpago em Cadeia':{targetsMax:4,targetsUpcast:1},
 'Palavra Divina':{areaType:'circulo',areaSizeM:9},
 'Estranho':{applyCondition:'amedrontado'},
 'Explosão Solar':{applyCondition:'cego'},
 'Raio Solar':{areaType:'linha',areaSizeM:18,areaWidthM:1.5,
   applyCondition:'cego'},
 'Terremoto':{applyCondition:'caido'},
 'Aura de Vitalidade':{narrative:true,note:'Ação bônus: cura 2d6 em você ou aliado a até 9 m, enquanto durar.'},
 'Aura de Vida':{narrative:true,note:'Aura de 9 m: resistência a necrótico; aliado que cai a 0 PV volta a 1 PV.'},
 'Círculo de Poder':{narrative:true,note:'Aliados na esfera têm vantagem em resistências contra magias.'},
 'Aura de Pureza':{narrative:true,note:'Aura de 9 m: imunidade a veneno/doença e vantagem contra condições.'},
 'Invocar Aberração':{narrative:true,note:'O espírito aberrante age com ficha própria conduzida pelo mestre.'},
 'Dança Irresistível de Otto':{applyCondition:'incapacitado'},
 'Carne para Pedra':{applyCondition:'contido'},
 'Olho Maligno':{applyCondition:'amedrontado'},
 'Antipatia/Simpatia':{applyCondition:'amedrontado'},
 'Aprisionamento':{applyCondition:'contido'},
 'Símbolo':{saveAttr:'SAB'},
 'Palavra de Poder: Atordoar':{saveAttr:'CON'},
 'Respingo Ácido':{halfOnSave:false,targetsMax:2},
 'Jato Venenoso':{halfOnSave:false},
 'Força Fantasmagórica':{halfOnSave:false},
 'Braços de Hadar':{areaType:'circulo',areaSizeM:3,halfOnSave:true},
 'Dominar Fera':{effect:'resistencia',saveAttr:'SAB',dmgFormula:'0',
   halfOnSave:false},
 'Animar Objetos':{effect:'utilidade',dmgFormula:''},
 'Geas':{dmgFormula:'0',halfOnSave:false},
 'Contágio':{halfOnSave:false},
 'Palavra de Cura em Massa':{upcastFormula:'1d4'},
 'Praga':{upcastFormula:'1d8'},
 'Cone de Frio':{upcastFormula:'1d8'},
 'Estilhaçar':{upcastFormula:'1d8'},
 'Orbe Cromático':{upcastFormula:'1d8'},
 'Infligir Ferimentos':{upcastFormula:'1d10'},
 'Oração de Cura':{upcastFormula:'1d8',targetsMax:6,addMod:true},
 'Metal Escaldante':{upcastFormula:'1d8'},
 'Sussurros Dissonantes':{upcastFormula:'1d6'},
 'Onda Trovejante':{upcastFormula:'1d8'},
 'Chamar Relâmpagos':{upcastFormula:'1d10'},
 'Raio Guiador':{upcastFormula:'1d6'},
 'Proteção contra Energia':{targetsUpcast:1},
 'Vínculo Telepático de Rary':{targetsMax:8},
 'Aparência':{targetsMax:10},
 'Farol da Esperança':{targetsMax:12},
 'Círculo de Teleporte':{castTime:'1 minuto'},
 'Tempestade de Gelo':{dmgFormula:'2d8+4d6'},
 'Regenerar':{addMod:false},
 'Metamorfose':{rangeKind:'pessoal'},
 'Jarro Mágico':{effect:'resistencia',saveAttr:'CAR',dmgFormula:'0',
   halfOnSave:false},
 'Tsunami':{areaType:'cubo',areaSizeM:15},
 'Tempestade da Vingança':{areaSizeM:108},
 'Ressurreição':{castTime:'1 hora'},
 'Simulacro':{castTime:'12 horas'},
 'Clone':{castTime:'1 hora'},
 'Criar Morto-Vivo':{castTime:'1 minuto'},
 'Aliado Planar':{castTime:'10 minutos'},
 'Guardas e Proteções':{castTime:'10 minutos'},
 'Contingência':{castTime:'10 minutos'},
 'Proibição':{castTime:'10 minutos'},
 'Miragem Arcana':{castTime:'10 minutos'},
 'Projeção Astral':{castTime:'1 hora'},
 'Animar Mortos':{castTime:'1 minuto'},
 'Glifo de Vigilância':{castTime:'1 hora'},
 'Consagrar':{castTime:'24 horas'},
 'Vínculo Planar':{castTime:'1 hora'},
 'Despertar':{castTime:'8 horas'},
 'Geas':{castTime:'1 minuto'},
 'Reencarnação':{castTime:'1 hora'},
 'Reviver os Mortos':{castTime:'1 hora'},
 'Banquete dos Heróis ':null,
};
COMPENDIUM_SPELLS.forEach(sp=>{
  const fix=SPELL_DATA_FIXES[sp.name];
  if(fix)Object.assign(sp,fix)});
// Absorver Elementos faltava no compêndio (magia de reação).
if(!COMPENDIUM_SPELLS.some(sp=>sp.name==='Absorver Elementos'))
  COMPENDIUM_SPELLS.push({name:'Absorver Elementos',level:1,
    school:'Abjuração',rangeKind:'pessoal',duration:'1 rodada',
    castTime:'1 reação',components:'V, S',effect:'utilidade',
    classes:['druida','feiticeiro','mago','patrulheiro'],
    desc:'Reação: resistência ao dano de ácido/frio/fogo/relâmpago/trovão que disparou e dano extra desse tipo no próximo ataque corpo a corpo.'});

const COMPENDIUM_MONSTERS=[
 {name:'Goblin',cr:'1/4',hp:7,ac:15,speedM:9,color:'#65a30d',attrs:{FOR:8,DES:14,CON:10,INT:10,SAB:8,CAR:8},desc:'Pequeno e traiçoeiro; foge ou se esconde com ação bônus.',attacks:[{name:'Cimitarra',bonus:4,dmgFormula:'1d6+2',dmgType:'cortante',rangeM:1.5},{name:'Arco curto',bonus:4,dmgFormula:'1d6+2',dmgType:'perfurante',rangeM:24,props:'munição'}]},
 {name:'Lobo',cr:'1/4',hp:11,ac:13,speedM:12,color:'#94a3b8',attrs:{FOR:12,DES:15,CON:12,INT:3,SAB:12,CAR:6},desc:'Vantagem atacando com aliado ao lado do alvo; faro aguçado.',attacks:[{name:'Mordida',bonus:4,dmgFormula:'2d4+2',dmgType:'perfurante',rangeM:1.5,props:'derruba se falhar em FOR CD 11'}]},
 {name:'Lobo Atroz',cr:'1',hp:37,ac:14,speedM:15,color:'#64748b',size:2,attrs:{FOR:17,DES:15,CON:15,INT:3,SAB:12,CAR:7},desc:'Grande e feroz; vantagem em bando, faro e audição aguçados.',attacks:[{name:'Mordida',bonus:5,dmgFormula:'2d6+3',dmgType:'perfurante',rangeM:1.5,props:'derruba se falhar em FOR CD 13'}]},
 {name:'Esqueleto',cr:'1/4',hp:13,ac:13,speedM:9,color:'#e2e8f0',attrs:{FOR:10,DES:14,CON:15,INT:6,SAB:8,CAR:5},desc:'Morto-vivo; vulnerável a dano contundente, imune a veneno.',attacks:[{name:'Espada curta',bonus:4,dmgFormula:'1d6+2',dmgType:'perfurante',rangeM:1.5},{name:'Arco curto',bonus:4,dmgFormula:'1d6+2',dmgType:'perfurante',rangeM:24,props:'munição'}]},
 {name:'Zumbi',cr:'1/4',hp:22,ac:8,speedM:6,color:'#84cc16',attrs:{FOR:13,DES:6,CON:16,INT:3,SAB:6,CAR:5},desc:'Morto-vivo lento; às vezes continua de pé com 1 PV.',attacks:[{name:'Pancada',bonus:3,dmgFormula:'1d6+1',dmgType:'contundente',rangeM:1.5}]},
 {name:'Orc',cr:'1/2',hp:15,ac:13,speedM:9,color:'#4d7c0f',attrs:{FOR:16,DES:12,CON:16,INT:7,SAB:11,CAR:10},desc:'Agressivo: avança rápido rumo ao inimigo visível.',attacks:[{name:'Machado grande',bonus:5,dmgFormula:'1d12+3',dmgType:'cortante',rangeM:1.5},{name:'Azagaia',bonus:5,dmgFormula:'1d6+3',dmgType:'perfurante',rangeM:9,props:'arremesso'}]},
 {name:'Aranha Gigante',cr:'1',hp:26,ac:14,speedM:9,color:'#57534e',size:2,attrs:{FOR:14,DES:16,CON:12,INT:2,SAB:11,CAR:4},desc:'Escala paredes e teias; percebe vibrações na teia.',attacks:[{name:'Mordida',bonus:5,dmgFormula:'1d8+3',dmgType:'perfurante',rangeM:1.5,props:'+ veneno (CON CD 11)'},{name:'Teia',bonus:5,dmgFormula:'0',dmgType:'',rangeM:9,props:'restringe (FOR CD 12 p/ escapar)'}]},
 {name:'Bandido',cr:'1/8',hp:11,ac:12,speedM:9,color:'#b45309',attrs:{FOR:11,DES:12,CON:12,INT:10,SAB:10,CAR:10},desc:'Salteador de estrada; prefere emboscada e número.',attacks:[{name:'Cimitarra',bonus:3,dmgFormula:'1d6+1',dmgType:'cortante',rangeM:1.5},{name:'Besta leve',bonus:3,dmgFormula:'1d8+1',dmgType:'perfurante',rangeM:24,props:'munição, recarga'}]},
 {name:'Guarda',cr:'1/8',hp:11,ac:16,speedM:9,color:'#38bdf8',attrs:{FOR:13,DES:12,CON:12,INT:10,SAB:11,CAR:10},desc:'Guarda de vila ou caravana, de lança e escudo.',attacks:[{name:'Lança',bonus:3,dmgFormula:'1d6+1',dmgType:'perfurante',rangeM:1.5,props:'arremesso 6m'}]},
 {name:'Cultista',cr:'1/8',hp:9,ac:12,speedM:9,color:'#7c3aed',attrs:{FOR:11,DES:12,CON:10,INT:10,SAB:11,CAR:10},desc:'Fanático de culto sombrio; vantagem contra medo.',attacks:[{name:'Cimitarra',bonus:3,dmgFormula:'1d6+1',dmgType:'cortante',rangeM:1.5}]},
 {name:'Ogro',cr:'2',hp:59,ac:11,speedM:12,color:'#a16207',size:2,attrs:{FOR:19,DES:8,CON:16,INT:5,SAB:7,CAR:7},desc:'Brutamontes enorme e pouco inteligente.',attacks:[{name:'Clava grande',bonus:6,dmgFormula:'2d8+4',dmgType:'contundente',rangeM:1.5},{name:'Azagaia',bonus:6,dmgFormula:'2d6+4',dmgType:'perfurante',rangeM:9,props:'arremesso'}]},
 {name:'Bugbear',cr:'1',hp:27,ac:16,speedM:9,color:'#92400e',attrs:{FOR:15,DES:14,CON:13,INT:8,SAB:11,CAR:9},desc:'Emboscador brutal: dano extra se pegar o alvo surpreso.',attacks:[{name:'Estrela da manhã',bonus:4,dmgFormula:'2d8+2',dmgType:'perfurante',rangeM:1.5},{name:'Azagaia',bonus:4,dmgFormula:'2d6+2',dmgType:'perfurante',rangeM:9,props:'arremesso'}]},
 {name:'Hobgoblin',cr:'1/2',hp:11,ac:18,speedM:9,color:'#dc2626',attrs:{FOR:13,DES:12,CON:12,INT:10,SAB:10,CAR:9},desc:'Soldado disciplinado; dano extra com aliado ao lado do alvo.',attacks:[{name:'Espada longa',bonus:3,dmgFormula:'1d8+1',dmgType:'cortante',rangeM:1.5},{name:'Arco longo',bonus:3,dmgFormula:'1d8+1',dmgType:'perfurante',rangeM:45,props:'munição'}]},
 {name:'Kobold',cr:'1/8',hp:5,ac:12,speedM:9,color:'#f97316',attrs:{FOR:7,DES:15,CON:9,INT:8,SAB:7,CAR:8},desc:'Pequeno e covarde; vantagem em bando, sensível à luz do sol.',attacks:[{name:'Adaga',bonus:4,dmgFormula:'1d4+2',dmgType:'perfurante',rangeM:1.5,props:'arremesso 6m'},{name:'Funda',bonus:4,dmgFormula:'1d4+2',dmgType:'contundente',rangeM:9,props:'munição'}]},
 {name:'Rato Gigante',cr:'1/8',hp:7,ac:12,speedM:9,color:'#78716c',attrs:{FOR:7,DES:15,CON:11,INT:2,SAB:10,CAR:4},desc:'Vantagem em bando; faro aguçado.',attacks:[{name:'Mordida',bonus:4,dmgFormula:'1d4+2',dmgType:'perfurante',rangeM:1.5}]}
];
function spellRangeLabel(s){return s.rangeKind==='toque'?'Toque'
  :s.rangeKind==='pessoal'?'Pessoal':fmtM(s.rangeM)}
const CLASS_LABELS={bardo:'Bardo',clerigo:'Clérigo',druida:'Druida',feiticeiro:'Feiticeiro',mago:'Mago',paladino:'Paladino',patrulheiro:'Patrulheiro',bruxo:'Bruxo',guerreiro:'Guerreiro',barbaro:'Bárbaro',ladino:'Ladino',monge:'Monge'};
function classLabel(k){return CLASS_LABELS[k]||k}
function spellMetaLabel(s){return (s.level===0?'Truque':'Nível '+s.level)
  +' · '+s.school+' · '+(s.castTime||'1 ação')+' · alcance '+spellRangeLabel(s)+' · '+s.duration
  +(s.concentration?' · concentração':'')+(s.ritual?' · ritual':'')+' · '+s.components
  +((s.classes&&s.classes.length)?' · '+s.classes.map(classLabel).join(', '):'')
  +(s.areaType?' · área: '+AREA_LABELS[s.areaType]+' '+fmtM(s.areaSizeM):'')}

// === FIM lógica pura da ficha ===

// === TOKENS COM RETRATO (pasta tokens/) ===
const TOKEN_ART={'jogador 1':'tokens/jogador-1.webp','jogador 2':'tokens/jogador-2.webp',
 'bram':'tokens/bram-taverneiro.webp','bram taverneiro':'tokens/bram-taverneiro.webp',
 'capita helena voss':'tokens/capita-helena-voss.webp','helena voss':'tokens/capita-helena-voss.webp','helena':'tokens/capita-helena-voss.webp',
 'brakk dente quebrado':'tokens/brakk-dente-quebrado.webp','brakk':'tokens/brakk-dente-quebrado.webp',
 'goblin':'tokens/goblin-do-cla.webp','goblin do cla':'tokens/goblin-do-cla.webp','goblin comum':'tokens/goblin-do-cla.webp',
 'durgan marteloferro':'tokens/durgan-marteloferro.webp','durgan':'tokens/durgan-marteloferro.webp',
 'irma lina':'tokens/irma-lina.webp','lina':'tokens/irma-lina.webp',
 'pip':'tokens/pip-mensageiro.webp','pip mensageiro':'tokens/pip-mensageiro.webp','pip o mensageiro':'tokens/pip-mensageiro.webp',
 'lobo atroz':'tokens/lobo-atroz.webp','lobo':'tokens/lobo-atroz.webp',
 'homem de capa preta':'tokens/homem-de-capa-preta.webp','capa preta':'tokens/homem-de-capa-preta.webp',
 'guarda':'tokens/guarda-da-vila.webp','guarda da vila':'tokens/guarda-da-vila.webp',
 // Retratos pintados por espécie de monstro (pasta tokens/monstros/,
 // lote 1): valem como retrato padrão da espécie — todo monstro
 // colocado com esse nome já nasce com a foto. Lotes seguintes só
 // acrescentam linhas aqui (ou o mestre define a foto da espécie
 // pelo Compêndio, que tem precedência).
 'manticora':'tokens/monstros/manticora.webp',
 'bugbear':'tokens/monstros/bugbear.webp',
 'ogro':'tokens/monstros/ogro.webp',
 'minotauro':'tokens/monstros/minotauro.webp',
 'minotauro monstro':'tokens/monstros/minotauro.webp',
 // Lotes 2-4 (ligados na anim12): humanoides, mortos-vivos e o
 // lobo atroz pintado passam a ser o retrato padrão da espécie
 // ('goblin do cla' continua com o token próprio dele, acima).
 'goblin':'tokens/monstros/goblin.webp',
 'hobgoblin':'tokens/monstros/hobgoblin.webp',
 'orc':'tokens/monstros/orc.webp',
 'kobold':'tokens/monstros/kobold.webp',
 'troll':'tokens/monstros/troll.webp',
 'esqueleto':'tokens/monstros/esqueleto.webp',
 'zumbi':'tokens/monstros/zumbi.webp',
 'aparicao':'tokens/monstros/aparicao.webp',
 'carnical':'tokens/monstros/carnical.webp',
 'espectro':'tokens/monstros/espectro.webp',
 'mumia':'tokens/monstros/mumia.webp',
 'lobo atroz':'tokens/monstros/lobo-atroz.webp',
 // Retratos de NPC por papel (tokens/npcs/, ligados na anim12).
 'cultista':'tokens/npcs/cultista.webp',
 'bandido':'tokens/npcs/bandido.webp',
 'assassino':'tokens/npcs/assassino.webp',
 'guarda real':'tokens/npcs/guarda-real.webp',
// === Retratos ligados na anim16 (maratona 28/12: 298 arquivos) ===
 'abolete':'tokens/monstros/abolete.webp',
 'aguia gigante':'tokens/monstros/aguia-gigante.webp',
 'anjo deva':'tokens/monstros/deva.webp',
 'ankheg':'tokens/monstros/ankheg.webp',
 'aparicao':'tokens/monstros/aparicao.webp',
 'aranha gigante':'tokens/monstros/aranha-gigante.webp',
 'aranha lobo gigante':'tokens/monstros/aranha-lobo.webp',
 'armadura animada':'tokens/monstros/armadura-animada.webp',
 'assassino':'tokens/npcs/assassino.webp',
 'balor':'tokens/monstros/balor.webp',
 'bandido':'tokens/npcs/bandido.webp',
 'barlgura':'tokens/monstros/barlgura.webp',
 'basilisco':'tokens/monstros/basilisco.webp',
 'bugbear':'tokens/monstros/bugbear.webp',
 'capitao bandido':'tokens/npcs/bandido.webp',
 'caranguejo gigante':'tokens/monstros/caranguejo-gigante.webp',
 'carnical':'tokens/monstros/carnical.webp',
 'cavalo de guerra':'tokens/monstros/cavalo-de-guerra.webp',
 'centauro monstro':'tokens/monstros/centauro.webp',
 'centopeia gigante':'tokens/monstros/centopeia-gigante.webp',
 'chasme':'tokens/monstros/chasme.webp',
 'chefe orc':'tokens/monstros/orc-chefe.webp',
 'chuul':'tokens/monstros/chuul.webp',
 'cobra constritora gigante':'tokens/monstros/serpente-constritora-gigante.webp',
 'cocatriz':'tokens/monstros/cocatrice.webp',
 'coruja gigante':'tokens/monstros/coruja-gigante.webp',
 'corujurso':'tokens/monstros/urso-coruja.webp',
 'urso coruja':'tokens/monstros/urso-coruja.webp',
 'lobisomem':'tokens/monstros/lobisomem.webp',
 'gargula':'tokens/monstros/gargula.webp',
 'cria vampirica':'tokens/monstros/vampiro-cria.webp',
 'crocodilo':'tokens/monstros/crocodilo.webp',
 'cubo gelatinoso':'tokens/monstros/cubo-gelatinoso.webp',
 'cultista':'tokens/npcs/cultista.webp',
 'devorador de mentes':'tokens/monstros/devorador-de-mentes.webp',
 'diabo barbado':'tokens/monstros/diabo-barbudo.webp',
 'diabo chifrudo':'tokens/monstros/diabo-chifres.webp',
 'diabo de correntes':'tokens/monstros/diabo-correntes.webp',
 'diabo de ossos':'tokens/monstros/diabo-osseo.webp',
 'diabo do fosso pit fiend':'tokens/monstros/diabo-do-abismo.webp',
 'diabo do gelo':'tokens/monstros/diabo-de-gelo.webp',
 'diabo espinhoso':'tokens/monstros/diabo-espinhoso.webp',
 'dragao azul adulto':'tokens/monstros/dragao-azul-jovem.webp',
 'dragao azul anciao':'tokens/monstros/dragao-azul-jovem.webp',
 'dragao azul filhote':'tokens/monstros/dragao-azul-jovem.webp',
 'dragao azul jovem':'tokens/monstros/dragao-azul-jovem.webp',
 'dragao branco adulto':'tokens/monstros/dragao-branco-jovem.webp',
 'dragao branco anciao':'tokens/monstros/dragao-branco-jovem.webp',
 'dragao branco filhote':'tokens/monstros/dragao-branco-jovem.webp',
 'dragao branco jovem':'tokens/monstros/dragao-branco-jovem.webp',
 'dragao bronze adulto':'tokens/monstros/dragao-bronze-jovem.webp',
 'dragao bronze anciao':'tokens/monstros/dragao-bronze-jovem.webp',
 'dragao bronze filhote':'tokens/monstros/dragao-bronze-jovem.webp',
 'dragao bronze jovem':'tokens/monstros/dragao-bronze-jovem.webp',
 'dragao cobre adulto':'tokens/monstros/dragao-cobre-jovem.webp',
 'dragao cobre anciao':'tokens/monstros/dragao-cobre-jovem.webp',
 'dragao cobre filhote':'tokens/monstros/dragao-cobre-jovem.webp',
 'dragao cobre jovem':'tokens/monstros/dragao-cobre-jovem.webp',
 'dragao latao adulto':'tokens/monstros/dragao-latao-jovem.webp',
 'dragao latao anciao':'tokens/monstros/dragao-latao-jovem.webp',
 'dragao latao filhote':'tokens/monstros/dragao-latao-jovem.webp',
 'dragao latao jovem':'tokens/monstros/dragao-latao-jovem.webp',
 'dragao ouro adulto':'tokens/monstros/dragao-dourado-jovem.webp',
 'dragao ouro anciao':'tokens/monstros/dragao-dourado-jovem.webp',
 'dragao ouro filhote':'tokens/monstros/dragao-dourado-jovem.webp',
 'dragao ouro jovem':'tokens/monstros/dragao-dourado-jovem.webp',
 'dragao prata adulto':'tokens/monstros/dragao-prateado-jovem.webp',
 'dragao prata anciao':'tokens/monstros/dragao-prateado-jovem.webp',
 'dragao prata filhote':'tokens/monstros/dragao-prateado-jovem.webp',
 'dragao prata jovem':'tokens/monstros/dragao-prateado-jovem.webp',
 'dragao preto adulto':'tokens/monstros/dragao-negro-jovem.webp',
 'dragao preto anciao':'tokens/monstros/dragao-negro-jovem.webp',
 'dragao preto filhote':'tokens/monstros/dragao-negro-jovem.webp',
 'dragao preto jovem':'tokens/monstros/dragao-negro-jovem.webp',
 'dragao verde adulto':'tokens/monstros/dragao-verde-jovem.webp',
 'dragao verde anciao':'tokens/monstros/dragao-verde-jovem.webp',
 'dragao verde filhote':'tokens/monstros/dragao-verde-jovem.webp',
 'dragao verde jovem':'tokens/monstros/dragao-verde-jovem.webp',
 'dragao vermelho adulto':'tokens/monstros/dragao-vermelho-jovem.webp',
 'dragao vermelho anciao':'tokens/monstros/dragao-vermelho-jovem.webp',
 'dragao vermelho filhote':'tokens/monstros/dragao-vermelho-jovem.webp',
 'dragao vermelho jovem':'tokens/monstros/dragao-vermelho-jovem.webp',
 'dretch':'tokens/monstros/dretch.webp',
 'driade':'tokens/monstros/driade.webp',
 'drider':'tokens/monstros/drider.webp',
 'efreeti':'tokens/monstros/efreeti.webp',
 'elefante':'tokens/monstros/elefante.webp',
 'elemental da agua':'tokens/monstros/elemental-agua.webp',
 'elemental da terra':'tokens/monstros/elemental-terra.webp',
 'elemental do ar':'tokens/monstros/elemental-ar.webp',
 'elemental do fogo':'tokens/monstros/elemental-fogo.webp',
 'ente treant':'tokens/monstros/treant.webp',
 'escorpiao gigante':'tokens/monstros/escorpiao-gigante.webp',
 'esfinge ginoesfinge':'tokens/monstros/esfinge-gino.webp',
 'espada voadora':'tokens/monstros/espada-voadora.webp',
 'espantalho':'tokens/monstros/espantalho.webp',
 'espectador':'tokens/monstros/espectador.webp',
 'espectro':'tokens/monstros/espectro.webp',
 'esqueleto':'tokens/monstros/esqueleto.webp',
 'ettercap':'tokens/monstros/ettercap.webp',
 'ettin':'tokens/monstros/ettin.webp',
 'fanatico cultista':'tokens/npcs/cultista.webp',
 'fantasma':'tokens/monstros/fantasma.webp',
 'fungo violeta':'tokens/monstros/fungo-violeta.webp',
 'gato':'tokens/monstros/gato.webp',
 'genio djinni':'tokens/monstros/djinni.webp',
 'gigante da colina':'tokens/monstros/gigante-colina.webp',
 'gigante da tempestade':'tokens/monstros/gigante-tempestade.webp',
 'gigante das nuvens':'tokens/monstros/gigante-nuvens.webp',
 'gigante de pedra':'tokens/monstros/gigante-pedra.webp',
 'gigante do fogo':'tokens/monstros/gigante-fogo.webp',
 'gigante do gelo':'tokens/monstros/gigante-gelo.webp',
 'glabrezu':'tokens/monstros/glabrezu.webp',
 'gnoll':'tokens/monstros/gnoll.webp',
 'goblin':'tokens/monstros/goblin.webp',
 'golem de carne':'tokens/monstros/golem-carne.webp',
 'golem de ferro':'tokens/monstros/golem-ferro.webp',
 'golem de pedra':'tokens/monstros/golem-pedra.webp',
 'gorgona':'tokens/monstros/gorgon.webp',
 'grell':'tokens/monstros/grel.webp',
 'grifo':'tokens/monstros/grifo.webp',
 'harpia':'tokens/monstros/harpia.webp',
 'hezrou':'tokens/monstros/hezrou.webp',
 'hidra':'tokens/monstros/hidra.webp',
 'hipogrifo':'tokens/monstros/hipogrifo.webp',
 'hobgoblin':'tokens/monstros/hobgoblin.webp',
 'hobgoblin capitao':'tokens/monstros/hobgoblin-capitao.webp',
 'imp':'tokens/monstros/imp.webp',
 'javali':'tokens/monstros/javali.webp',
 'javali atroz':'tokens/monstros/javali-gigante.webp',
 'kobold':'tokens/monstros/kobold.webp',
 'kobold alado':'tokens/monstros/kobold-alado.webp',
 'kuo toa':'tokens/monstros/kuo-toa.webp',
 'leao':'tokens/monstros/leao.webp',
 'lich':'tokens/monstros/lich.webp',
 'limo cinzento':'tokens/monstros/monte-de-limo.webp',
 'lobo':'tokens/monstros/lobo.webp',
 'lobo atroz':'tokens/monstros/lobo-atroz.webp',
 'mamute':'tokens/monstros/mamute.webp',
 'manes':'tokens/monstros/manes.webp',
 'manticora':'tokens/monstros/manticora.webp',
 'marilith':'tokens/monstros/marilith.webp',
 'medusa':'tokens/monstros/medusa.webp',
 'mephit de fumaca':'tokens/monstros/mephit-vapor.webp',
 'mephit de lama':'tokens/monstros/mephit-lama.webp',
 'mimico':'tokens/monstros/mimico.webp',
 'minotauro monstro':'tokens/monstros/minotauro.webp',
 'morcego gigante':'tokens/monstros/morcego-gigante.webp',
 'mumia':'tokens/monstros/mumia.webp',
 'nalfeshnee':'tokens/monstros/nalfeshnee.webp',
 'observador beholder':'tokens/monstros/observador.webp',
 'ocre gelatinoso':'tokens/monstros/geleia-ocre.webp',
 'ogro':'tokens/monstros/ogro.webp',
 'oni':'tokens/monstros/oni.webp',
 'orc':'tokens/monstros/orc.webp',
 'pantera':'tokens/monstros/pantera.webp',
 'pegaso':'tokens/monstros/pegaso.webp',
 'pixie':'tokens/monstros/pixie.webp',
 'planetar':'tokens/monstros/planetar.webp',
 'polvo gigante':'tokens/monstros/polvo-gigante.webp',
 'quasit':'tokens/monstros/quasit.webp',
 'quimera':'tokens/monstros/quimera.webp',
 'rato gigante':'tokens/monstros/rato-gigante.webp',
 'rinoceronte':'tokens/monstros/rinoceronte.webp',
 'sapo gigante':'tokens/monstros/sapo-gigante.webp',
 'satiro monstro':'tokens/monstros/satiro.webp',
 'sombra':'tokens/monstros/sombra.webp',
 'sprite':'tokens/monstros/sprite.webp',
 'tigre':'tokens/monstros/tigre.webp',
 'troll':'tokens/monstros/troll.webp',
 'tubarao cacador':'tokens/monstros/tubarao-gigante.webp',
 'unicornio':'tokens/monstros/unicornio.webp',
 'urso polar':'tokens/monstros/urso-polar.webp',
 'vampiro':'tokens/monstros/vampiro.webp',
 'vespa gigante':'tokens/monstros/vespa-gigante.webp',
 'vrock':'tokens/monstros/vrock.webp',
 'wyvern':'tokens/monstros/wyvern.webp',
 'xama goblin':'tokens/monstros/goblin-chefe.webp',
 'zumbi':'tokens/monstros/zumbi.webp',
 'bulette':'tokens/monstros/bulette.webp',
 'fera deslocadora':'tokens/monstros/fera-deslocadora.webp',
 'caveira flamejante':'tokens/monstros/caveira-flamejante.webp',
 'erinia':'tokens/monstros/erinia.webp',
 // Lote final da maratona (anim17): os que faltavam + papéis de NPC.
 'urso negro':'tokens/monstros/urso-negro.webp',
 'urso marrom':'tokens/monstros/urso-marrom.webp',
 'pudim negro':'tokens/monstros/pudim-negro.webp',
 'wight':'tokens/monstros/wight.webp',
 'tiranossauro':'tokens/monstros/tiranossauro.webp',
 'velociraptor':'tokens/monstros/velociraptor.webp',
 'lemure':'tokens/monstros/lemure.webp',
 'boca gibberante':'tokens/monstros/boca-gibberante.webp',
 'arvore despertada':'tokens/monstros/arvore-despertada.webp',
 'arbusto despertado':'tokens/monstros/arbusto-despertado.webp',
 'mastim':'tokens/monstros/mastim.webp',
 'corvo':'tokens/monstros/corvo.webp',
 'acolito':'tokens/npcs/acolito.webp',
 'arquimago':'tokens/npcs/arquimago.webp',
 'bardo npc':'tokens/npcs/bardo.webp',
 'berserker':'tokens/npcs/berserker.webp',
 'cavaleiro':'tokens/npcs/cavaleiro.webp',
 'druida npc':'tokens/npcs/druida.webp',
 'espiao':'tokens/npcs/espiao.webp',
 'gladiador':'tokens/npcs/gladiador.webp',
 'mago npc':'tokens/npcs/mago.webp',
 'marinheiro':'tokens/npcs/marinheiro.webp',
 'nobre':'tokens/npcs/nobre.webp',
 'pirata':'tokens/npcs/pirata.webp',
 'plebeu':'tokens/npcs/plebeu.webp',
 'sacerdote':'tokens/npcs/sacerdote.webp',
 'veterano':'tokens/npcs/veterano.webp'};
function tokenArtFor(name){const k=String(name||'').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  return TOKEN_ART[k]||TOKEN_ART[k.replace(/\s+\d+$/,'')]||''}
// === FOTO DA ESPÉCIE definida pelo mestre (anim6) ===
// S.monsterPhotos[chaveDaEspecie] = data URL enviada pelo mestre no
// Compêndio. Tem precedência sobre o retrato padrão (TOKEN_ART); sem
// foto do mestre, vale o TOKEN_ART; sem nenhum, o token gerado
// (ícone/iniciais). A foto mora no estado (S) como as outras imagens:
// o salvamento/sync troca o data URL por referência de mídia sozinho,
// e os jogadores recebem a foto já aplicada em token/ficha (o mapa de
// fotos em si NÃO vai no payload do jogador — é acervo do mestre).
function monsterSpeciesKey(name){return String(name||'').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()
  .replace(/\s+\d+$/,'')}
function monsterPhotoFor(name){
  if(typeof S==='undefined'||!S||!S.monsterPhotos)return '';
  const v=S.monsterPhotos[monsterSpeciesKey(name)];
  return typeof v==='string'?v:''}
function monsterArtFor(name){return monsterPhotoFor(name)||tokenArtFor(name)}
// Retrato EFETIVO de uma ficha (anim17): a ficha/janela/HUD usam ESTA
// resolução — a mesma do token no mapa. Antes o cabeçalho da ficha
// lia só c.img, que nasce vazio quando o monstro entra pelo compêndio
// (só a foto da espécie do mestre preenchia c.img; o retrato padrão
// TOKEN_ART ia só pro token) — resultado: quadrado da COR do monstro
// no lugar do retrato (ex.: Vespa Gigante verde). Ordem: retrato
// próprio da ficha (c.img) > foto da espécie do mestre > TOKEN_ART.
// c.imgOff (mestre removeu o retrato) continua respeitado.
function charArtFor(c){if(!c)return '';
  if(typeof c.img==='string'&&c.img)return c.img;
  if(c.imgOff)return '';
  return monsterArtFor(c.monsterSpecies||c.name)}
// Define (dataUrl) ou remove (null/'') a foto da espécie. Aplica na
// hora às instâncias já em cena QUE ESTAVAM usando a arte anterior
// da espécie (padrão ou foto anterior): retrato individual trocado à
// mão pelo mestre numa instância específica NÃO é sobrescrito.
function setMonsterPhoto(name,dataUrl){
  if(typeof S==='undefined'||!S)return false;
  if(!S.monsterPhotos||typeof S.monsterPhotos!=='object')
    S.monsterPhotos={};
  const key=monsterSpeciesKey(name);if(!key)return false;
  const oldArt=monsterArtFor(name);
  const art=(typeof dataUrl==='string'&&dataUrl)?dataUrl:'';
  if(art)S.monsterPhotos[key]=art;else delete S.monsterPhotos[key];
  const newArt=monsterArtFor(name);
  (S.chars||[]).forEach(c=>{
    if(!c||c.kind==='player')return;
    const species=c.monsterSpecies||c.name;
    if(monsterSpeciesKey(species)!==key)return;
    if(c.imgOff)return;
    if(!c.img||c.img===oldArt){c.img=newArt;c.imgOff=false}
    (S.scenes||[]).forEach(sc=>(sc.tokens||[]).forEach(t=>{
      if(t.charId===c.id&&!t.imgOff&&(!t.img||t.img===oldArt)){
        t.img=newArt;t.imgOff=false}}))});
  return true}
// Token visual GERADO (sem retrato): ícone+cor por classe do
// personagem — determinístico, sem arte externa. Monstros usam
// TYPE_COLOR/TYPE_EMOJI do compêndio; NPC rápido usa NPC_ROLE_STYLE.
const CLASS_TOKEN_STYLE={barbaro:{icon:'🪓',color:'#ef4444'},
 bardo:{icon:'🎵',color:'#ec4899'},bruxo:{icon:'🔮',color:'#a855f7'},
 clerigo:{icon:'✨',color:'#facc15'},druida:{icon:'🌿',color:'#22c55e'},
 feiticeiro:{icon:'🔥',color:'#f97316'},guerreiro:{icon:'⚔️',color:'#38bdf8'},
 ladino:{icon:'🗡️',color:'#94a3b8'},mago:{icon:'🧙',color:'#818cf8'},
 monge:{icon:'👊',color:'#2dd4bf'},paladino:{icon:'🛡️',color:'#fbbf24'},
 patrulheiro:{icon:'🏹',color:'#84cc16'}};
function classTokenStyle(c){if(!c)return null;
  const k=typeof classKeyOfChar==='function'?classKeyOfChar(c):'';
  return(k&&CLASS_TOKEN_STYLE[k])||null}
function tokenInitials(name){const words=String(name||'?').trim()
  .split(/\s+/).filter(Boolean);
  if(words.length>=2)return(words[0][0]+words[1][0]).toUpperCase();
  return(words[0]||'?').slice(0,2).toUpperCase()}
function tok(name,x,y,hp,ac,color,opts={}){return{id:uid(),name,x,y,hp,hpMax:hp,hpTemp:0,ac,color,size:opts.size||1,visible:opts.visible!==false,initMod:opts.initMod||0,img:opts.img||monsterArtFor(name),charId:opts.charId||null,conditions:opts.conditions||[],targets:[],lightBrightM:opts.lightBrightM||0,lightDimM:opts.lightDimM||0,darkvisionM:opts.darkvisionM||0,altitudeM:Math.max(0,+opts.altitudeM||0)}}
// Altitude (voo): metros acima do chão. 0 = chão (sem selo no token).
// >= 3 m: voando acima das paredes — movimento ignora parede/porta
// (voa por cima) e ataques corpo a corpo de quem está no chão não
// alcançam (e vice-versa) pela diferença de altura nas checagens.
// Detecção automática de paredes a partir dos pixels do mapa
// (função pura, testável): célula é SÓLIDA se a luminância média
// dela ficar abaixo do limiar (parede desenhada escura) — as bordas
// entre célula sólida e livre viram segmentos mesclados, no mesmo
// formato de procWalls. É uma SUGESTÃO editável: nada bloqueia até
// o mestre conferir e aplicar.
function detectWallsFromPixels(data,w,h,cols,rows,opts){opts=opts||{};
  const darkThr=opts.darkThreshold!==undefined?opts.darkThreshold:64;
  if(!data||!w||!h||!cols||!rows)return{walls:[],solidCount:0};
  const solid=[];
  for(let cy=0;cy<rows;cy++){solid.push([]);
    for(let cx=0;cx<cols;cx++){
      const x0=Math.floor(cx*w/cols),x1=Math.max(x0+1,Math.floor((cx+1)*w/cols));
      const y0=Math.floor(cy*h/rows),y1=Math.max(y0+1,Math.floor((cy+1)*h/rows));
      let sum=0,n=0;
      const stepX=Math.max(1,Math.floor((x1-x0)/6)),stepY=Math.max(1,Math.floor((y1-y0)/6));
      for(let y=y0;y<y1;y+=stepY)for(let x=x0;x<x1;x+=stepX){
        const i=(y*w+x)*4;
        sum+=0.2126*data[i]+0.7152*data[i+1]+0.0722*data[i+2];n++}
      solid[cy].push(n>0&&(sum/n)<=darkThr)}}
  const at=(x,y)=>(x<0||y<0||x>=cols||y>=rows)?true:solid[y][x];
  const hedges=new Map(),vedges=new Map();
  let solidCount=0;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    if(!at(x,y))continue;solidCount++;
    if(!at(x,y-1)){const k=y;if(!hedges.has(k))hedges.set(k,[]);
      hedges.get(k).push(x)}
    if(!at(x,y+1)){const k=y+1;if(!hedges.has(k))hedges.set(k,[]);
      hedges.get(k).push(x)}
    if(!at(x-1,y)){const k=x;if(!vedges.has(k))vedges.set(k,[]);
      vedges.get(k).push(y)}
    if(!at(x+1,y)){const k=x+1;if(!vedges.has(k))vedges.set(k,[]);
      vedges.get(k).push(y)}}
  const walls=[];
  const merge=(map,horiz)=>{map.forEach((list,line)=>{
    list.sort((a,b)=>a-b);let start=list[0],prev=list[0];
    const flush=()=>walls.push(horiz
      ?{id:uid(),type:'wall',x1:start,y1:line,x2:prev+1,y2:line,open:false}
      :{id:uid(),type:'wall',x1:line,y1:start,x2:line,y2:prev+1,open:false});
    for(let i=1;i<list.length;i++){if(list[i]===prev+1){prev=list[i];continue}
      flush();start=prev=list[i]}
    if(list.length)flush()})};
  merge(hedges,true);merge(vedges,false);
  return{walls,solidCount}}
function tokenAltitudeM(t){return t?Math.max(0,+t.altitudeM||0):0}
function setTokenAltitude(t,m){if(!t)return 0;
  t.altitudeM=Math.max(0,Math.min(300,Math.round(+m||0)));
  return t.altitudeM}
function defaultState(){
  const pj1=()=>tok('Jogador 1',4,6,38,15,'#22d3ee',{initMod:2});
  const pj2=()=>tok('Jogador 2',5,6,34,14,'#8b5cf6',{initMod:1});
  return {
    activeScene:0,
    scenes:[
      {id:uid(),name:'Taverna do Javali Dourado',img:'mapas/taverna.webp',grid:70,gridOn:true,snap:true,metersPer:1.5,fog:{},drawings:[],tokens:[pj1(),pj2(),
        tok('Bram Taverneiro',8,3,27,12,'#f59e0b'),tok('Capitã Helena Voss',11,5,58,16,'#eab308',{initMod:2}),
        tok('Irmã Lina',3,3,22,13,'#f9a8d4'),tok('Durgan Marteloferro',12,8,45,15,'#f97316'),tok('Pip mensageiro',6,9,14,13,'#4ade80',{initMod:3})]},
      {id:uid(),name:'Estrada das Lanternas',img:'mapas/estrada.webp',grid:70,gridOn:true,snap:true,metersPer:1.5,fog:{},drawings:[],tokens:[pj1(),pj2(),
        tok('Goblin do clã',9,4,33,14,'#65a30d',{initMod:2}),tok('Goblin do clã',10,6,33,14,'#65a30d',{initMod:2}),tok('Lobo atroz',12,5,37,14,'#94a3b8',{size:1,initMod:2})]},
      {id:uid(),name:'Caverna do Eco',img:'mapas/caverna.webp',grid:70,gridOn:true,snap:true,metersPer:1.5,fog:{},drawings:[],tokens:[pj1(),pj2(),
        tok('Brakk Dente Quebrado',11,5,75,16,'#ef4444',{initMod:2}),tok('Goblin do clã',9,4,33,14,'#65a30d',{initMod:2}),tok('Goblin do clã',9,7,33,14,'#65a30d',{initMod:2})]}
    ],
    chars:[
      {id:uid(),kind:'player',color:'#22d3ee',name:'Jogador 1',cls:'',level:5,hp:38,hpMax:38,ac:15,attrs:{FOR:14,DES:14,CON:14,INT:10,SAB:12,CAR:10},goal:'(objetivo do personagem)',
        attacks:[{name:'Espada longa',bonus:5,dmgFormula:'1d8+3',dmgType:'cortante',rangeM:1.5,props:''},{name:'Arco longo',bonus:5,dmgFormula:'1d8+3',dmgType:'perfurante',rangeM:45,props:'munição'}],
        spells:[{...COMPENDIUM_SPELLS.find(s=>s.name==='Curar Ferimentos')},{...COMPENDIUM_SPELLS.find(s=>s.name==='Bênção')}],
        spellcasting:{attr:'SAB',dcAdjust:0,atkAdjust:0},
        spellSlots:{1:{total:4,used:0},2:{total:2,used:0}}},
      {id:uid(),kind:'player',color:'#8b5cf6',name:'Jogador 2',cls:'',level:5,hp:34,hpMax:34,ac:14,attrs:{FOR:10,DES:16,CON:12,INT:14,SAB:12,CAR:12},goal:'(objetivo do personagem)',
        attacks:[{name:'Adaga',bonus:6,dmgFormula:'1d4+3',dmgType:'perfurante',rangeM:1.5,props:'arremesso 6m'}],
        spells:[{...COMPENDIUM_SPELLS.find(s=>s.name==='Raio de Fogo')},{...COMPENDIUM_SPELLS.find(s=>s.name==='Míssil Mágico')},{...COMPENDIUM_SPELLS.find(s=>s.name==='Bola de Fogo')}],
        spellcasting:{attr:'INT',dcAdjust:0,atkAdjust:0},
        spellSlots:{1:{total:4,used:0},2:{total:3,used:0},3:{total:2,used:0}}},
      {id:uid(),kind:'npc',color:'#f59e0b',name:'Bram Taverneiro',cls:'NPC — dono da taverna',level:3,hp:27,hpMax:27,ac:12,attrs:{FOR:14,DES:10,CON:14,INT:11,SAB:13,CAR:14},goal:'Manter a taverna cheia e ouvir rumores.'},
      {id:uid(),kind:'npc',color:'#eab308',name:'Capitã Helena Voss',cls:'NPC — guarda da vila (CR 3)',level:5,hp:58,hpMax:58,ac:16,attrs:{FOR:16,DES:14,CON:15,INT:12,SAB:13,CAR:14},goal:'Proteger Pedra do Riacho e as caravanas.'},
      {id:uid(),kind:'npc',color:'#ef4444',name:'Brakk Dente Quebrado',cls:'Chefe goblin (CR 3)',level:5,hp:75,hpMax:75,ac:16,attrs:{FOR:16,DES:15,CON:16,INT:10,SAB:11,CAR:12},goal:'Guardar a chave preta; negocia ou foge se perder.'},
      {id:uid(),kind:'npc',color:'#f9a8d4',name:'Irmã Lina',cls:'NPC — clériga',level:3,hp:22,hpMax:22,ac:13,attrs:{FOR:10,DES:12,CON:12,INT:13,SAB:16,CAR:14},goal:'Cuidar dos feridos da estrada.'},
      {id:uid(),kind:'npc',color:'#f97316',name:'Durgan Marteloferro',cls:'NPC — ferreiro anão',level:4,hp:45,hpMax:45,ac:15,attrs:{FOR:17,DES:10,CON:16,INT:11,SAB:12,CAR:10},goal:'Forjar e vender armas; odeia goblins.'},
      {id:uid(),kind:'npc',color:'#4ade80',name:'Pip mensageiro',cls:'NPC — mensageiro',level:2,hp:14,hpMax:14,ac:13,attrs:{FOR:8,DES:16,CON:10,INT:12,SAB:11,CAR:13},goal:'Entregar a mensagem e sair vivo.'},
      {id:uid(),kind:'npc',color:'#65a30d',name:'Goblin do clã',cls:'Goblin (CR 1)',level:2,hp:33,hpMax:33,ac:14,attrs:{FOR:10,DES:15,CON:12,INT:8,SAB:10,CAR:8},goal:'Obedecer Brakk; vantagem em bando.',
        attacks:[{name:'Cimitarra',bonus:4,dmgFormula:'1d6+2',dmgType:'cortante',rangeM:1.5,props:''},{name:'Arco curto',bonus:4,dmgFormula:'1d6+2',dmgType:'perfurante',rangeM:24,props:'munição'}]}
    ],
    chat:[{who:'Sistema',html:'Bem-vindo a <b>As Chaves de Cinza</b>! Role dados, monte o combate e explore com liberdade. 🗝️'}],
    combat:{list:[],turn:0,round:1,active:false},
    sessionLog:[],
    journal:`AS CHAVES DE CINZA — Reino de Valmora
Rainha Isolde III · Capital Aldermar

QUADRO DE MISSÕES — Sessão 01 (Taverna do Javali Dourado)
1. Escolta da carroça da Guilda — 150 po
2. Caça aos lobos atrozes — 100 po
3. Resgate do mensageiro Pip — 200 po + favor
4. Investigar caravanas sumidas — 250 po
5. Entrega de pacote lacrado — 80 po
6. Explorar a torre velha — 120 po + item
7. Limpar a Caverna do Eco — 300 po

Liberdade total: os jogadores escolhem o caminho.
Missões também nascem dos objetivos dos personagens.

Segredo do mestre (opcional): o Culto da Lua Negra procura
as Três Chaves de Cinza usando goblins como cortina.
Na Caverna do Eco: baú com 300 po + chave preta e porta selada.

Anotações da sessão:
- `
  };
}
let S;
// === ETAPA 1: SALVAMENTO NO IndexedDB ===
// Em memória a mesa continua igual (imagens como data URL, então canvas,
// fichas e multiplayer não mudam). No disco, o estado vai para a store
// "estado" com cada imagem trocada por uma referência "idb:<id>", e as
// imagens vão separadas para a store "imagens". Na abertura, as referências
// são hidratadas de volta para data URL antes de desenhar.
// Mesa antiga (localStorage "vtt-chaves-v1") é migrada na primeira abertura;
// depois de gravar no IndexedDB, a cópia antiga vira reserva
// ("vtt-chaves-v1-legado") e só é usada se o IndexedDB estiver vazio.
// Sem IndexedDB (navegador/contexto sem suporte), volta ao localStorage
// como antes, com aviso no selo de salvamento.
let storageReady=false,storageMode='idb',saveQueued=false,saveTimer=null,
  saveInFlight=false,saveAgain=false,saveErrorStreak=0,persistPromise=null,
  migratedFromLocal=false,remoteAppliedBeforeReady=false,idbPromise=null;
const knownImages=new Map();   // id -> data URL já gravada/conhecida
const storedImageIds=new Set(); // ids que sabidamente JÁ estão na store
  // "imagens" (mesmo sem a data URL em knownImages): extractImages usa
  // p/ não regravar imagem guardada quando o boot sob demanda não a
  // carregou p/ RAM. A poda (idbPruneOrphans) remove o id daqui ao
  // apagar da store, p/ uma referência futura regravar a imagem.
const imageIdCache=new Map();  // data URL -> id (evita re-hashear mapa grande)
let storagePersisted=false;    // resultado de navigator.storage.persist()
let lastSaveStatus={kind:'busy',msg:'💾 Carregando mesa…'};
function isMobileLayout(){return window.matchMedia('(max-width:820px),(max-height:500px) and (max-width:1024px)').matches}
function setSaveStatus(kind,msg){
  const el=$('#saveStatus');if(!el)return;
  const full=msg||(kind==='salvo'
    ?'💾 Salvo '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})
      +(storageMode==='ls'?' (localStorage)':'')
    :kind==='erro'?'⚠️ NÃO SALVOU — exporte um backup!'
    :'💾 Salvando…');
  lastSaveStatus={kind,msg:full};
  el.className=kind==='salvo'?'ok':kind==='erro'?'err':'busy';
  el.textContent=isMobileLayout()
    ?(kind==='erro'?'⚠️ Não salvou':kind==='salvo'?'💾':'💾…')
    :full;
  el.setAttribute('aria-label',full);
  el.title=kind==='erro'
    ?'O salvamento local falhou. A mesa continua na tela, mas pode sumir ao recarregar: clique em Exportar e guarde o backup JSON.'
    :'Salvamento local da mesa (IndexedDB): imagens grandes ficam guardadas separadas, referenciadas por ID. Exportar baixa backup com as imagens.'}
function cyrb53(str,seed){let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;
  for(let i=0;i<str.length;i++){const ch=str.charCodeAt(i);
    h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return 4294967296*(2097151&h2)+(h1>>>0)}
function imageIdFor(data,batch){
  let id=imageIdCache.get(data);
  if(!id){id='img-'+data.length.toString(36)+'-'
      +cyrb53(data,0).toString(36)+'-'+cyrb53(data,97).toString(36);
    if(imageIdCache.size>500)imageIdCache.clear();
    imageIdCache.set(data,id)}
  // Colisão de hash (praticamente impossível): nunca sobrescreve outra imagem.
  const clash=(batch&&batch.has(id)&&batch.get(id)!==data)
    ||(knownImages.has(id)&&knownImages.get(id)!==data);
  if(clash)id=id+'-'+uid()+uid();
  return id}
// Cópia do estado p/ gravar: data URL de imagem vira "idb:<id>" e a imagem
// nova entra em `batch` (só o que ainda não está no IndexedDB é gravado).
function extractImages(value,batch,seen){
  seen=seen||new WeakMap();
  if(typeof value==='string'){
    if(value.startsWith('data:image/')){
      const id=imageIdFor(value,batch);
      if(knownImages.get(id)!==value&&!storedImageIds.has(id)
         &&!batch.has(id))batch.set(id,value);
      return 'idb:'+id}
    return value}
  if(!value||typeof value!=='object')return value;
  if(seen.has(value))return seen.get(value);
  if(Array.isArray(value)){const out=[];seen.set(value,out);
    value.forEach(v=>out.push(extractImages(v,batch,seen)));return out}
  const out={};seen.set(value,out);
  Object.keys(value).forEach(k=>{const v=value[k];
    if(typeof v==='function'||typeof v==='symbol'||v===undefined)return;
    out[k]=extractImages(v,batch,seen)});
  return out}
// Inverso: "idb:<id>" volta a ser data URL (no próprio objeto carregado).
// Referência sem imagem guardada vira '' e entra em `missing` p/ avisar.
function hydrateImages(value,images,missing,seen){
  seen=seen||new WeakSet();
  if(!value||typeof value!=='object'||seen.has(value))return value;
  seen.add(value);
  Object.keys(value).forEach(k=>{const v=value[k];
    if(typeof v==='string'&&v.startsWith('idb:')){
      const data=images.get(v.slice(4));
      if(data)value[k]=data;else{missing.add(v.slice(4));value[k]=''} }
    else hydrateImages(v,images,missing,seen)});
  return value}
function idbOpen(){
  if(idbPromise)return idbPromise;
  idbPromise=new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined'||!indexedDB)
      return reject(new Error('IndexedDB indisponível neste navegador/contexto'));
    const req=indexedDB.open('vtt-chaves-de-cinza',1);
    req.onupgradeneeded=()=>{const db=req.result;
      if(!db.objectStoreNames.contains('estado'))db.createObjectStore('estado');
      if(!db.objectStoreNames.contains('imagens'))db.createObjectStore('imagens')};
    req.onsuccess=()=>{const db=req.result;
      db.onversionchange=()=>{try{db.close()}catch(e){} idbPromise=null};
      resolve(db)};
    req.onerror=()=>reject(req.error||new Error('erro ao abrir o IndexedDB'));
    req.onblocked=()=>reject(new Error('IndexedDB bloqueado por outra aba'))});
  return idbPromise}
function idbRequest(req){return new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error('erro no IndexedDB'))})}
async function idbLoadAll(){
  const db=await idbOpen();
  const tx=db.transaction(['estado','imagens'],'readonly');
  const estado=tx.objectStore('estado'),imagens=tx.objectStore('imagens');
  const [state,keys,vals]=await Promise.all([
    idbRequest(estado.get('mesa')),
    idbRequest(imagens.getAllKeys()),
    idbRequest(imagens.getAll())]);
  const images=new Map();
  (keys||[]).forEach((k,i)=>{if(typeof vals[i]==='string')images.set(String(k),vals[i])});
  return {state:state||null,images}}
// Boot sob demanda (auditoria D10): em vez de idbLoadAll (que trazia
// TODAS as imagens p/ RAM), o boot carrega só o estado, coleta os ids
// "idb:" referenciados e busca só essas imagens. idbLoadAll continua
// existindo p/ compatibilidade (testes/uso pontual), só não é o boot.
async function idbLoadStateOnly(){
  const db=await idbOpen();
  const tx=db.transaction(['estado'],'readonly');
  const state=await idbRequest(tx.objectStore('estado').get('mesa'));
  return state||null}
function collectImageIds(value,out,seen){
  out=out||new Set();seen=seen||new WeakSet();
  if(typeof value==='string'){
    if(value.startsWith('idb:'))out.add(value.slice(4));
    return out}
  if(!value||typeof value!=='object'||seen.has(value))return out;
  seen.add(value);
  Object.keys(value).forEach(k=>collectImageIds(value[k],out,seen));
  return out}
function currentReferencedImageIds(){
  try{return collectImageIds(extractImages(S,new Map()))}
  catch(e){return new Set()}}
async function idbLoadImagesByIds(ids){
  const images=new Map();
  if(!ids||!ids.size)return images;
  const db=await idbOpen();
  const tx=db.transaction(['imagens'],'readonly');
  const store=tx.objectStore('imagens');
  await Promise.all([...ids].map(async id=>{
    try{const data=await idbRequest(store.get(id));
      if(typeof data==='string')images.set(id,data)}catch(e){}}));
  return images}
async function idbStoredImageIds(){
  const db=await idbOpen();
  const tx=db.transaction(['imagens'],'readonly');
  const keys=await idbRequest(tx.objectStore('imagens').getAllKeys());
  return (keys||[]).map(String)}
// Poda de imagens órfãs (D10): apaga da store "imagens" os ids que o
// estado atual NÃO referencia (mapa/token/carta substituídos não
// ficam p/ sempre no banco). Nunca bloqueia o salvamento: roda em
// segundo plano, com try/catch próprio, e tira o id de
// storedImageIds/knownImages ANTES de apagar — se a imagem voltar a
// ser referenciada, extractImages regravará normalmente.
async function idbPruneOrphans(referencedIds){
  try{
    if(storageMode!=='idb')return;
    const keep=referencedIds instanceof Set
      ?referencedIds:new Set(referencedIds||[]);
    const db=await idbOpen();
    const keys=await new Promise((resolve,reject)=>{
      const req=db.transaction(['imagens'],'readonly')
        .objectStore('imagens').getAllKeys();
      req.onsuccess=()=>resolve(req.result||[]);
      req.onerror=()=>reject(req.error
        ||new Error('erro lendo ids de imagens'))});
    const orphans=keys.map(String).filter(id=>!keep.has(id));
    if(!orphans.length)return;
    orphans.forEach(id=>{storedImageIds.delete(id);knownImages.delete(id)});
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(['imagens'],'readwrite');
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error||new Error('erro podando imagens'));
      tx.onabort=()=>reject(tx.error||new Error('poda de imagens abortada'));
      const store=tx.objectStore('imagens');
      orphans.forEach(id=>store.delete(id))});
  }catch(e){console.warn('Poda de imagens órfãs falhou (segue o jogo)',e)}}
async function idbPersist(persistedState,newImages){
  const db=await idbOpen();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction(['estado','imagens'],'readwrite');
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error||new Error('erro ao gravar no IndexedDB'));
    tx.onabort=()=>reject(tx.error||new Error('gravação no IndexedDB abortada'));
    tx.objectStore('estado').put(persistedState,'mesa');
    const store=tx.objectStore('imagens');
    newImages.forEach((data,id)=>store.put(data,id))})}
function archiveLegacyLocal(){
  if(!migratedFromLocal)return;
  try{const old=localStorage.getItem('vtt-chaves-v1');
    if(old){localStorage.setItem('vtt-chaves-v1-legado',old);
      localStorage.removeItem('vtt-chaves-v1')}
    migratedFromLocal=false}catch(e){}}
function persistNow(){
  if(!storageReady||storageMode!=='idb')return Promise.resolve(false);
  if(saveInFlight){saveAgain=true;return persistPromise}
  saveInFlight=true;
  persistPromise=(async()=>{let ok=false;
  try{
    do{saveAgain=false;setSaveStatus('salvando');
      const batch=new Map();
      const persisted=extractImages(S,batch);
      await idbPersist(persisted,batch);
      batch.forEach((data,id)=>{knownImages.set(id,data);
        storedImageIds.add(id)});
      ok=true;saveErrorStreak=0;setSaveStatus('salvo');
      archiveLegacyLocal();
    }while(saveAgain);
    // Poda de órfãs ao fim do salvamento (sem bloquear quem salvou):
    // imagens que o estado atual não referencia mais saem da store.
    idbPruneOrphans(currentReferencedImageIds());
  }catch(e){
    ok=false;saveErrorStreak++;
    console.warn('Falha ao salvar no IndexedDB',e);
    setSaveStatus('erro');
    if(saveErrorStreak===1&&typeof showToast==='function')
      showToast('⚠️ Não consegui salvar a mesa neste navegador ('
        +((e&&e.message)||'erro desconhecido')
        +'). Exporte um backup agora para não perder nada.')}
  finally{saveInFlight=false}
  return ok})();
  return persistPromise}
function save(){
  if(typeof syncOnSave==='function')syncOnSave();
  if(!storageReady){saveQueued=true;setSaveStatus('salvando','💾 Carregando mesa…');return}
  if(storageMode==='ls'){
    try{localStorage.setItem('vtt-chaves-v1',JSON.stringify(S));
      saveErrorStreak=0;setSaveStatus('salvo')}
    catch(e){saveErrorStreak++;console.warn('Falha ao salvar no localStorage',e);
      setSaveStatus('erro');
      if(saveErrorStreak===1&&typeof showToast==='function')
        showToast('⚠️ Não consegui salvar (limite do navegador). '
          +'Exporte um backup agora para não perder a mesa.')}
    return}
  setSaveStatus('salvando');
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{persistNow()},120)}
function flushSave(){clearTimeout(saveTimer);return persistNow()}
addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden')flushSave()});
addEventListener('beforeunload',()=>{flushSave()});
function refreshAfterStateReplace(){
  selId=null;selWallId=null;wallDraft=null;fittedFor=null;
  invalidateVision();renderAll();applyPermissions();
  const j=$('#journal');if(j)j.value=S.journal;
  resize();fitIfNeeded();draw()}
async function bootStorage(){
  setSaveStatus('salvando','💾 Carregando mesa…');
  // Persistência durável (D10): pede ao navegador p/ NÃO despejar o
  // IndexedDB automaticamente (troca de aparelho/limpeza continuam
  // por conta do backup). Falhar aqui não quebra nada.
  try{
    if(typeof navigator!=='undefined'&&navigator.storage
       &&typeof navigator.storage.persist==='function')
      storagePersisted=!!(await navigator.storage.persist());
  }catch(e){storagePersisted=false}
  try{
    const stored=await Promise.race([idbLoadStateOnly(),
      new Promise((_,reject)=>setTimeout(
        ()=>reject(new Error('IndexedDB demorou demais para abrir')),8000))]);
    const storedState=stored&&(stored.state||stored);
    // O que já está na store entra em storedImageIds (sem trazer a
    // data URL p/ RAM): extractImages não regrava o que já está lá.
    try{(await idbStoredImageIds()).forEach(id=>storedImageIds.add(id))}
    catch(e){}
    if(storedState&&Array.isArray(storedState.scenes)
        &&!remoteAppliedBeforeReady){
      // Carga sob demanda: busca SÓ as imagens referenciadas pelo
      // estado carregado — o resto fica no banco, fora da RAM.
      const refs=collectImageIds(storedState);
      let images=new Map();
      try{images=await idbLoadImagesByIds(refs)}catch(e){}
      images.forEach((data,id)=>knownImages.set(id,data));
      S=storedState;
      const missing=new Set();
      hydrateImages(S,knownImages,missing);
      migrate();refreshAfterStateReplace();
      if(missing.size){
        setSaveStatus('erro','⚠️ '+missing.size+' imagem(ns) não encontrada(s)');
        if(typeof showToast==='function')
          showToast('⚠️ '+missing.size+' imagem(ns) da mesa não estava(m) '
            +'guardada(s) neste navegador e foi(ram) removida(s) da cena. '
            +'Restaure um backup se tiver.')}
    }
    // Sem estado no IndexedDB: S já veio do localStorage (migração) ou é
    // mesa nova; persistir agora grava estado + imagens separados.
    storageMode='idb';storageReady=true;
    const wasMigration=migratedFromLocal&&stored==null;
    const ok=await persistNow();
    if(ok&&wasMigration
        &&typeof showToast==='function')
      showToast('💾 Mesa migrada para o IndexedDB: mapas grandes agora ficam salvos.');
    if(saveQueued){saveQueued=false;save()}
    // Conectou antes de carregar: agora sim publica a mesa carregada.
    if(typeof fbPushState==='function')fbPushState();
  }catch(e){
    console.warn('IndexedDB indisponível; salvando no localStorage',e);
    storageMode='ls';storageReady=true;
    setSaveStatus('salvo','⚠️ Sem IndexedDB: salvando no localStorage');
    if(typeof showToast==='function')
      showToast('⚠️ IndexedDB indisponível aqui: a mesa salva no '
        +'localStorage (limite menor p/ mapas grandes). Exporte backup.');
    if(saveQueued){saveQueued=false;save()}
  }finally{
    const ov=$('#storageLoading');if(ov)ov.style.display='none'}}
// Leitura inicial síncrona (primeira pintura + fonte da migração).
try{const raw=localStorage.getItem('vtt-chaves-v1');
  if(raw){S=JSON.parse(raw);migratedFromLocal=true}
  else{const legado=localStorage.getItem('vtt-chaves-v1-legado');
    if(legado){S=JSON.parse(legado);migratedFromLocal=true}}
  if(!S||typeof S!=='object')S=defaultState();
}catch(e){S=defaultState()}
// --- Backup: exportar inclui as imagens; importar aceita backup antigo ---
function exportBackup(){
  if(!isGM())return;
  const nome='mesa-chaves-de-cinza-'
    +new Date().toISOString().slice(0,10)+'.json';
  const copiaBackup={...S};delete copiaBackup.loginBindings;
  delete copiaBackup.playerView;
  const blob=new Blob([JSON.stringify(copiaBackup)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=nome;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  showToast('💾 Backup exportado com as imagens ('+nome+'). '
    +'Guarde bem: ele contém os hashes das senhas.')}
async function importBackupFile(file){
  if(!isGM()||!file)return;
  let parsed;
  try{parsed=JSON.parse(await file.text())}
  catch(e){alert('❌ Arquivo inválido: não é um backup JSON da mesa. '
    +'A mesa atual não foi alterada.');return}
  // Formatos aceitos: estado puro (backup antigo e o atual, imagens dentro)
  // ou envelope {estado, imagens:{id:dataUrl}} com referências "idb:<id>".
  let state=parsed,extraImages=null;
  if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed.scenes)){
    state=parsed.estado||parsed.state||null;
    extraImages=parsed.imagens||parsed.images||null}
  if(!state||typeof state!=='object'||!Array.isArray(state.scenes)
      ||!state.scenes.length){
    alert('❌ Arquivo inválido: não encontrei as cenas da mesa nesse backup. '
      +'A mesa atual não foi alterada.');return}
  const nCenas=state.scenes.length,
    nFichas=Array.isArray(state.chars)?state.chars.length:0;
  if(!confirm('Importar este backup e SUBSTITUIR a mesa atual?\n\n'
      +'Backup: '+nCenas+' cena(s), '+nFichas+' ficha(s), com as imagens.\n'
      +'A mesa atual sai da tela (exporte antes se quiser guardar).'))return;
  const previous=S;
  try{
    const images=new Map(knownImages);
    if(extraImages&&typeof extraImages==='object')
      Object.keys(extraImages).forEach(id=>{
        if(typeof extraImages[id]==='string')images.set(id,extraImages[id])});
    const missing=new Set();
    hydrateImages(state,images,missing);
    delete state.loginBindings;delete state.playerView;
    S=state;migrate();refreshAfterStateReplace();save();
    showToast('💾 Backup importado: '+nCenas+' cena(s), '+nFichas+' ficha(s)'
      +(missing.size?'. ⚠️ '+missing.size+' imagem(ns) referenciada(s) '
        +'não veio(ram) no arquivo.':', imagens incluídas.'));
  }catch(e){
    S=previous;migrate();refreshAfterStateReplace();
    console.warn('Falha ao importar backup',e);
    alert('❌ Não consegui importar esse backup ('+((e&&e.message)||e)
      +'). A mesa anterior foi mantida.')}}
$('#btnExport').onclick=()=>exportBackup();
$('#btnImport').onclick=e=>{e.preventDefault();
  const input=$('#importFile');if(input)input.click()};
$('#importFile').onchange=e=>{const f=e.target.files[0];
  e.target.value='';importBackupFile(f)};
// --- Envio de mapa: reduz lado maior p/ 4096 px, WebP quando possível ---
function fileToDataUrl(file){return new Promise((resolve,reject)=>{
  const r=new FileReader();
  r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  r.readAsDataURL(file)})}
function blobToDataUrl(blob){return fileToDataUrl(blob)}
function decodeImageFile(file){return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>resolve({im,url});
  im.onerror=()=>{URL.revokeObjectURL(url);
    reject(new Error('não consegui ler essa imagem'))};
  im.src=url})}
async function processMapImageFile(file){
  const MAX=4096;
  // GIF animado e SVG ficam como estão (reduzir achataria/quebraria).
  if(file.type==='image/gif'||file.type==='image/svg+xml'){
    const {im,url}=await decodeImageFile(file);
    const w=im.naturalWidth||1400,h=im.naturalHeight||900;
    URL.revokeObjectURL(url);
    return {dataUrl:await fileToDataUrl(file),w,h,scale:1,
      origW:w,origH:h,reduced:false}}
  const {im,url}=await decodeImageFile(file);
  const origW=im.naturalWidth,origH=im.naturalHeight;
  if(!origW||!origH){URL.revokeObjectURL(url);
    throw new Error('imagem sem dimensões legíveis')}
  const scale=Math.min(1,MAX/Math.max(origW,origH));
  const w=Math.max(1,Math.round(origW*scale)),
    h=Math.max(1,Math.round(origH*scale));
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const cx=canvas.getContext('2d');
  cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';
  cx.drawImage(im,0,0,w,h);
  URL.revokeObjectURL(url);
  let blob=await new Promise(res=>canvas.toBlob(res,'image/webp',0.85));
  if(!blob||blob.type!=='image/webp'){
    // Sem WebP neste navegador: JPEG sobre fundo escuro (transparência vira fundo).
    const flat=document.createElement('canvas');
    flat.width=w;flat.height=h;
    const fx=flat.getContext('2d');
    fx.fillStyle='#16162a';fx.fillRect(0,0,w,h);fx.drawImage(canvas,0,0);
    blob=await new Promise(res=>flat.toBlob(res,'image/jpeg',0.87))}
  if(!blob)throw new Error('não consegui converter a imagem');
  const dataUrl=await blobToDataUrl(blob);
  // Sem redução de tamanho e re-codificado maior que o original: fica o original.
  if(scale===1&&dataUrl.length>file.size*4/3+64)
    return {dataUrl:await fileToDataUrl(file),w,h,scale:1,
      origW,origH,reduced:false};
  return {dataUrl,w,h,scale,origW,origH,reduced:scale<1}}
function charOfTokenSafe(t){return t&&t.charId?S.chars.find(c=>c.id===t.charId):null}
function migrate(){ // aceita estado bem antigo (pré-login/paredes/ficha/magias)
  if(!S||typeof S!=='object')S=defaultState();
  if(!Array.isArray(S.scenes)||!S.scenes.length)S.scenes=defaultState().scenes;
  if(!Array.isArray(S.chars))S.chars=[];
  if(!Array.isArray(S.chat))S.chat=[];
  if(!Array.isArray(S.sessionLog))S.sessionLog=[];
  if(typeof S.journal!=='string')S.journal='';
  if(!Array.isArray(S.worlds))S.worlds=[];
  normalizeWorlds();
  S.activeScene=Math.max(0,Math.min(S.scenes.length-1,Math.round(+S.activeScene)||0));
  S.scenes.forEach((sc,i)=>{if(!sc||typeof sc!=='object')sc=S.scenes[i]={};
    if(!sc.id)sc.id=uid();if(typeof sc.name!=='string'||!sc.name)sc.name='Cena '+(i+1);
    if(typeof sc.img!=='string')sc.img='mapas/taverna.webp'; // img vazia = cena em branco/proc
    if(!(sc.grid>=5))sc.grid=70;if(sc.gridOn===undefined)sc.gridOn=true;
    if(sc.snap===undefined)sc.snap=true;if(!(sc.metersPer>0))sc.metersPer=1.5;
    if(!Array.isArray(sc.tokens))sc.tokens=[];
    sc.tokens=sc.tokens.filter(t=>t&&typeof t==='object');
    sc.tokens.forEach(t=>{if(!t.id)t.id=uid();
      if(typeof t.name!=='string'||!t.name)t.name='Token';
      if(!isFinite(t.x))t.x=2;if(!isFinite(t.y))t.y=2;
      if(!(t.size>=1))t.size=1;if(!isFinite(t.hp))t.hp=10;
      if(!(t.hpMax>=1))t.hpMax=Math.max(1,t.hp);
      t.hp=Math.max(0,Math.min(t.hpMax,Math.round(t.hp)));
      if(typeof t.lightKind!=='string')t.lightKind='';
      if(t.lightOn===undefined)t.lightOn=true;
      if(!isFinite(t.ac))t.ac=10;if(!t.color)t.color='#8b5cf6';
      if(t.visible===undefined)t.visible=true})});
  S.chars=S.chars.filter(c=>c&&typeof c==='object');
  S.chars.forEach(c=>{if(!c.id)c.id=uid();
    if(typeof c.name!=='string'||!c.name)c.name='Personagem'});
  applyWallDefaults(S);
  if(!S.combat||typeof S.combat!=='object')S.combat={list:[],turn:0,round:1,active:false};
  if(!Array.isArray(S.combat.list))S.combat.list=[];
  if(!isFinite(S.combat.turn))S.combat.turn=0;
  if(!isFinite(S.combat.round))S.combat.round=1;
  S.chars.forEach(c=>{if(!c.kind)c.kind=/^jogador/i.test(c.name||'')?'player':'npc';if(!c.color)c.color='#8b5cf6';migrateChar5e(c)});
  S.chars.forEach(c=>{const fromTokens=new Set(c.conditions||[]);
    S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
      if(t.charId===c.id)(t.conditions||[]).forEach(k=>fromTokens.add(k))}));
    c.conditions=[...fromTokens].filter(k=>CONDITION_KEYS.includes(k));
    S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
      if(t.charId===c.id)t.conditions=[...c.conditions]}))});
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>{if(!(t.hpTemp>=0))t.hpTemp=0;if(t.charId===undefined)t.charId=null;
    if(!t.charId){const c=S.chars.find(x=>x.name===t.name);if(c)t.charId=c.id}}));
  S.chars.forEach(c=>{if(typeof c.img!=='string')c.img='';
    if(!c.img&&!c.imgOff)c.img=monsterArtFor(c.name)});
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>{if(typeof t.img!=='string')t.img='';
    if(!t.img&&!t.imgOff){const c=charOfTokenSafe(t);
      t.img=(c&&c.img)||monsterArtFor(t.name)}}));
  S.chat=S.chat.filter(m=>m&&typeof m==='object');
  S.chat.forEach(m=>{if(!m.id)m.id=uid();if(typeof m.who!=='string')m.who='Sistema';
    if(typeof m.html!=='string')m.html=String(m.html==null?'':m.html)});
  if(!S.settings||typeof S.settings!=='object')S.settings={showBars:true,showNames:true};
  if(!['gm','auto'].includes(S.settings.damageApproval))
    S.settings.damageApproval='gm';
  if(S.settings.limitMoveOutCombat===undefined)
    S.settings.limitMoveOutCombat=false;
  if(S.settings.gmLimitedMove===undefined)
    S.settings.gmLimitedMove=false;
  if(!Array.isArray(S.pendingDamage))S.pendingDamage=[];
  if(!S.monsterPhotos||typeof S.monsterPhotos!=='object'
    ||Array.isArray(S.monsterPhotos))S.monsterPhotos={};
  if(!Array.isArray(S.pendingForce))S.pendingForce=[];
  if(!Array.isArray(S.pendingConc))S.pendingConc=[];
  if(!Array.isArray(S.pendingLevelUp))S.pendingLevelUp=[];
  if(!isFinite(S.combat.turnCount))S.combat.turnCount=0;
  S.scenes.forEach(sc=>{
    sc.spellAreas=Array.isArray(sc.spellAreas)
      ?sc.spellAreas.map(sanitizeSpellArea).slice(0,40):[];
    // ETAPA 9: luzes fixas, notas, peças, moldes e sons da cena.
    if(typeof ensureScene9==='function')ensureScene9(sc);
    sc.tokens.forEach(t=>{t.activeEffects=Array.isArray(t.activeEffects)
      ?t.activeEffects.map(sanitizeActiveEffect).slice(0,40):[]})});
  if(S.paused===undefined)S.paused=false;
  if(!S.handout||typeof S.handout!=='object')S.handout={id:'',title:'',text:'',img:'',visible:false,ts:0};
  // ETAPA 8/9: loja da mesa (vitrine do mestre) com a vitrine inicial.
  if(typeof ensureShopState==='function')ensureShopState();
  else if(!S.shop||typeof S.shop!=='object')S.shop={stock:[]};
  if(!S.audio||typeof S.audio!=='object')S.audio={id:'',title:'',url:'',playing:false,volume:.7,loop:true,startedAt:0,positionSec:0,updatedAt:0};
  if(!S.loginBindings||typeof S.loginBindings!=='object'
     ||Array.isArray(S.loginBindings))S.loginBindings={};
  S.scenes.forEach(sc=>{if(!sc.fog)sc.fog={};if(!sc.drawings)sc.drawings=[];
    sc.tokens.forEach(t=>{if(!Array.isArray(t.conditions))t.conditions=[];
      if(!Array.isArray(t.targets))t.targets=[]})});
  ensureUsers()}
// migrate() roda no boot (08-boot.js), depois de todos os arquivos.
// save() fica no módulo de salvamento (IndexedDB), acima de migrate().
const scene=()=>S.scenes[S.activeScene];

