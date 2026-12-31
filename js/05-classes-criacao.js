/* As Chaves de Cinza — Classes/subclasses, progressão, criação guiada, fichas e login (helpers).
   Script clássico (sem módulos) p/ funcionar via file://; carregado
   na ordem pelo index.html. Não mude a ordem sem testar. */
// === MODELOS DE CLASSE D&D 5e (lógica pura; ponto de partida editável) ===
// Espaços de conjurador completo por nível de personagem (níveis de magia 1..9).
const FULL_CASTER_SLOTS=[[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],
[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],
[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],
[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
// Meio-conjurador (Paladino/Patrulheiro): espaços a partir do nível 2.
const HALF_CASTER_SLOTS=[[],[2],[3],[3],[4,2],[4,2],[4,3],[4,3],[4,3,2],[4,3,2],
[4,3,3],[4,3,3],[4,3,3,1],[4,3,3,1],[4,3,3,2],[4,3,3,2],[4,3,3,3,1],
[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2]];
// Bruxo: [quantidade de pactos, nível do espaço] por nível de personagem.
const WARLOCK_PACT=[[1,1],[2,1],[2,2],[2,2],[2,3],[2,3],[2,4],[2,4],[2,5],[2,5],
[3,5],[3,5],[3,5],[3,5],[3,5],[3,5],[4,5],[4,5],[4,5],[4,5]];
const THIRD_CASTER_SLOTS=[[],[],[2],[3],[3],[3],[4,2],[4,2],[4,2],
[4,3],[4,3],[4,3,2],[4,3,2],[4,3,2],[4,3,3],[4,3,3],[4,3,3],[4,3,3,1],[4,3,3,1]];
function casterKindFor(clsKey,subKey){
  const t=CLASS_TEMPLATES[clsKey];if(!t)return null;
  if(t.caster)return t.caster;
  if((clsKey==='guerreiro'&&subKey==='cavaleiro-arcano')
     ||(clsKey==='ladino'&&subKey==='trapaceiro-arcano'))return 'third';
  return null}
function castAttrFor(clsKey,subKey){
  if(clsKey==='guerreiro'||clsKey==='ladino')return 'INT';
  const t=CLASS_TEMPLATES[clsKey];return t?t.castAttr:'INT'}
function classSpellSlots(kind,level){
  const lv=Math.max(1,Math.min(20,Math.round(+level||1))),out={};
  for(let i=1;i<=9;i++)out[i]={total:0,used:0};
  if(kind==='full'||kind==='half'||kind==='third'){
    const row=(kind==='full'?FULL_CASTER_SLOTS:kind==='half'?HALF_CASTER_SLOTS:THIRD_CASTER_SLOTS)[lv-1]||[];
    row.forEach((n,i)=>out[i+1]={total:n,used:0})}
  else if(kind==='pact'){const[q,sl]=WARLOCK_PACT[lv-1];out[sl]={total:q,used:0}}
  return out}
function classAttacksPerAction(clsKey,level){
  const lv=Math.max(1,Math.min(20,Math.round(+level||1)));
  if(clsKey==='guerreiro')return lv>=20?4:lv>=11?3:lv>=5?2:1;
  if(['barbaro','paladino','patrulheiro','monge'].includes(clsKey))
    return lv>=5?2:1;
  return 1}
function classHp(hitDie,level,conMod){
  const lv=Math.max(1,Math.min(20,Math.round(+level||1)));
  return Math.max(1,hitDie+conMod+(lv-1)*(hitDie/2+1+conMod))}
// attrs: valores já pensando no nível 5 (primário alto); abaixo do nível 4 o
// primário perde 2 (sem o aumento de atributo do nível 4).
const CLASS_TEMPLATES={
 guerreiro:{name:'Guerreiro',hitDie:10,primary:'FOR',attrs:{FOR:18,DES:14,CON:14,INT:10,SAB:12,CAR:10},
  saves:['FOR','CON'],skills:['atletismo','percepcao'],ac:18,acNote:'cota de malha + escudo',
  caster:null,castAttr:'INT',
  attacks:[['Espada longa','FOR','1d8','cortante',1.5,''],['Arco longo','DES','1d8','perfurante',45,'munição']],
  spells:[],resources:lv=>[['Retomar o Fôlego',1,'curto']].concat(lv>=2?[['Surto de Ação',1,'curto']]:[]),
  desc:'Combatente versátil de armas e armadura. Ataque Extra no nível 5.'},
 barbaro:{name:'Bárbaro',hitDie:12,primary:'FOR',attrs:{FOR:18,DES:14,CON:16,INT:8,SAB:12,CAR:10},
  saves:['FOR','CON'],skills:['atletismo','sobrevivencia'],ac:15,acNote:'sem armadura: 10 + DES + CON',
  caster:null,castAttr:'INT',speed:lv=>lv>=5?12:9,
  attacks:[['Machado grande','FOR','1d12','cortante',1.5,'pesada, duas mãos'],['Machadinha','FOR','1d6','cortante',6,'arremesso']],
  spells:[],resources:lv=>[['Fúria',lv>=17?6:lv>=12?5:lv>=6?4:lv>=3?3:2,'longo']],
  desc:'Fúria e força bruta, o maior PV do jogo. Ataque Extra e movimento rápido no nível 5.'},
 paladino:{name:'Paladino',hitDie:10,primary:'FOR',attrs:{FOR:18,DES:10,CON:14,INT:8,SAB:12,CAR:16},
  saves:['SAB','CAR'],skills:['atletismo','persuasao'],ac:18,acNote:'cota de malha + escudo',
  caster:'half',castAttr:'CAR',
  attacks:[['Espada longa','FOR','1d8','cortante',1.5,''],['Azagaia','FOR','1d6','perfurante',9,'arremesso']],
  spells:['Curar Ferimentos','Bênção','Detectar Magia'],
  resources:lv=>[['Imposição de Mãos (PV)',5*lv,'longo'],['Destruição Divina (espaços)',0,'longo']].filter(r=>r[1]>0),
  desc:'Cavaleiro sagrado: cura, protege e pune com Destruição Divina. Magia a partir do nível 2.'},
 patrulheiro:{name:'Patrulheiro',hitDie:10,primary:'DES',attrs:{FOR:12,DES:18,CON:14,INT:10,SAB:14,CAR:8},
  saves:['FOR','DES'],skills:['sobrevivencia','percepcao','furtividade'],ac:15,acNote:'armadura de couro batido + DES',
  caster:'half',castAttr:'SAB',
  attacks:[['Arco longo','DES','1d8','perfurante',45,'munição'],['Espada curta','DES','1d6','perfurante',1.5,'leve']],
  spells:['Curar Ferimentos','Detectar Magia'],
  resources:lv=>[],
  desc:'Caçador e rastreador dos ermos. Ataque Extra no nível 5; magia a partir do nível 2.'},
 ladino:{name:'Ladino',hitDie:8,primary:'DES',attrs:{FOR:8,DES:18,CON:14,INT:12,SAB:12,CAR:14},
  saves:['DES','INT'],skills:['furtividade','prestidigitacao','percepcao','enganacao'],ac:15,acNote:'armadura de couro + DES',
  caster:null,castAttr:'INT',
  attacks:[['Adaga','DES','1d4','perfurante',6,'leve, acuidade, arremesso'],['Arco curto','DES','1d6','perfurante',24,'munição']],
  spells:[],resources:lv=>[['Ataque Furtivo (dados)',Math.ceil(lv/2),'curto']],
  desc:'Furtivo e preciso: Ataque Furtivo cresce com o nível (anotado nos recursos).'},
 monge:{name:'Monge',hitDie:8,primary:'DES',attrs:{FOR:10,DES:18,CON:14,INT:10,SAB:16,CAR:8},
  saves:['FOR','DES'],skills:['acrobacia','furtividade'],ac:17,acNote:'sem armadura: 10 + DES + SAB',
  caster:null,castAttr:'SAB',speed:lv=>9+(lv>=18?9:lv>=14?7.5:lv>=10?6:lv>=6?4.5:lv>=2?3:0),
  attacks:[['Artes marciais (punho)','DES','1d6','contundente',1.5,'ataque desarmado do monge'],['Bordão','DES','1d8','contundente',1.5,'versátil']],
  spells:[],resources:lv=>lv>=2?[['Ki',lv,'curto']]:[],
  desc:'Artes marciais e Ki. Ataque Extra no nível 5 e deslocamento maior que o normal.'},
 mago:{name:'Mago',hitDie:6,primary:'INT',attrs:{FOR:8,DES:14,CON:14,INT:18,SAB:12,CAR:10},
  saves:['INT','SAB'],skills:['arcanismo','historia'],ac:12,acNote:'sem armadura: 10 + DES (Armadura de Mago sobe p/ 15)',
  caster:'full',castAttr:'INT',
  attacks:[['Cajado','DES','1d6','contundente',1.5,'versátil']],
  spells:['Raio de Fogo','Luz','Mãos Mágicas','Míssil Mágico','Escudo Arcano','Armadura de Mago','Detectar Magia','Passo Nebuloso','Invisibilidade','Bola de Fogo','Relâmpago'],
  resources:lv=>[['Recuperação Arcana',1,'longo']],
  desc:'O maior grimório do jogo: truques, Míssil Mágico e, no nível 5, Bola de Fogo.'},
 feiticeiro:{name:'Feiticeiro',hitDie:6,primary:'CAR',attrs:{FOR:8,DES:14,CON:14,INT:10,SAB:12,CAR:18},
  saves:['CON','CAR'],skills:['arcanismo','persuasao'],ac:12,acNote:'sem armadura: 10 + DES',
  caster:'full',castAttr:'CAR',
  attacks:[['Adaga','DES','1d4','perfurante',6,'leve, acuidade, arremesso']],
  spells:['Raio de Fogo','Luz','Mãos Mágicas','Míssil Mágico','Escudo Arcano','Sono','Passo Nebuloso','Esfera Flamejante','Bola de Fogo'],
  resources:lv=>lv>=2?[['Pontos de Feitiçaria',lv,'longo']]:[],
  desc:'Magia no sangue e metamagic: poucos truques, muito impacto.'},
 bruxo:{name:'Bruxo',hitDie:8,primary:'CAR',attrs:{FOR:8,DES:14,CON:14,INT:12,SAB:10,CAR:18},
  saves:['SAB','CAR'],skills:['arcanismo','enganacao'],ac:13,acNote:'armadura de couro + DES',
  caster:'pact',castAttr:'CAR',
  attacks:[['Adaga','DES','1d4','perfurante',6,'leve, acuidade, arremesso']],
  spells:['Rajada Mística','Mãos Mágicas','Passo Nebuloso','Invisibilidade'],
  resources:lv=>[],
  desc:'Pacto com um patrono: poucos espaços, mas todos do nível máximo e voltam no descanso curto.'},
 clerigo:{name:'Clérigo',hitDie:8,primary:'SAB',attrs:{FOR:14,DES:10,CON:14,INT:10,SAB:18,CAR:12},
  saves:['SAB','CAR'],skills:['medicina','religiao'],ac:18,acNote:'cota de malha + escudo',
  caster:'full',castAttr:'SAB',
  attacks:[['Maça','FOR','1d6','contundente',1.5,'']],
  spells:['Chama Sagrada','Luz','Orientação','Curar Ferimentos','Palavra de Cura','Bênção','Detectar Magia'],
  resources:lv=>lv>=2?[['Canalizar Divindade',lv>=18?3:lv>=6?2:1,'curto']]:[],
  desc:'Cura, bênçãos e poder divino com armadura pesada.'},
 druida:{name:'Druida',hitDie:8,primary:'SAB',attrs:{FOR:10,DES:14,CON:14,INT:12,SAB:18,CAR:10},
  saves:['INT','SAB'],skills:['natureza','sobrevivencia'],ac:14,acNote:'armadura de couro + escudo de madeira',
  caster:'full',castAttr:'SAB',
  attacks:[['Bordão','FOR','1d6','contundente',1.5,'versátil'],['Cimitarra','DES','1d6','cortante',1.5,'acuidade']],
  spells:['Orientação','Curar Ferimentos','Detectar Magia','Esfera Flamejante'],
  resources:lv=>lv>=2?[['Forma Selvagem',2,'curto']]:[],
  desc:'Guardião da natureza: cura, magias de área e Forma Selvagem.'},
 bardo:{name:'Bardo',hitDie:8,primary:'CAR',attrs:{FOR:8,DES:16,CON:14,INT:12,SAB:10,CAR:18},
  saves:['DES','CAR'],skills:['atuacao','persuasao','enganacao'],ac:13,acNote:'armadura de couro + DES',
  caster:'full',castAttr:'CAR',
  attacks:[['Rapieira','DES','1d8','perfurante',1.5,'acuidade'],['Besta leve','DES','1d8','perfurante',24,'munição, recarga']],
  spells:['Luz','Mãos Mágicas','Curar Ferimentos','Sono','Detectar Magia','Invisibilidade'],
  resources:lv=>[['Inspiração de Bardo',3,'longo']],
  desc:'Música, lábia e magia de apoio: inspira os aliados e confunde os inimigos.'}
};
const CLASS_ORDER=['guerreiro','barbaro','paladino','patrulheiro','ladino','monge',
'mago','feiticeiro','bruxo','clerigo','druida','bardo'];
// Monta os campos de um personagem a partir do modelo (sem id/cor/nome).
function buildClassChar(clsKey,level){
  const t=CLASS_TEMPLATES[clsKey];if(!t)return null;
  const lv=Math.max(1,Math.min(20,Math.round(+level||5)));
  const attrs={...t.attrs};
  if(lv<4)attrs[t.primary]=Math.max(8,attrs[t.primary]-2);
  const conMod=modOf(attrs.CON),prof=profBonusForLevel(lv);
  const hp=classHp(t.hitDie,lv,conMod);
  const saves={};ATTRS.forEach(a=>saves[a]=t.saves.includes(a));
  const skills={};SKILLS.forEach(sk=>skills[sk[0]]=t.skills.includes(sk[0])?1:0);
  const attacks=t.attacks.map(a=>{const mod=modOf(attrs[a[1]]);
    return sanitizeAttack({name:a[0],bonus:prof+mod,
      dmgFormula:a[2]+(mod>0?'+'+mod:mod<0?String(mod):''),
      dmgType:a[3],rangeM:a[4],props:a[5]||'',
      weaponRef:(typeof WEAPONS!=='undefined'&&WEAPONS[a[0]])
        ?a[0]:''})});
  // Equipamento do modelo (anim12): a CA nasce dele e recalcula.
  const TEMPLATE_EQUIP={guerreiro:{armor:'Cota de malha',shield:true},
    barbaro:{armor:'Sem armadura',shield:false},
    paladino:{armor:'Cota de malha',shield:true},
    patrulheiro:{armor:'Couro batido',shield:false},
    ladino:{armor:'Couro',shield:false},
    monge:{armor:'Sem armadura',shield:false},
    mago:{armor:'Sem armadura',shield:false},
    feiticeiro:{armor:'Sem armadura',shield:false},
    bruxo:{armor:'Couro',shield:false},
    clerigo:{armor:'Cota de malha',shield:true},
    druida:{armor:'Couro',shield:true},
    bardo:{armor:'Couro',shield:false}};
  // anim12: NUNCA assumir subclasse — sem escolha explícita, fica
  // '' e a ficha convida a escolher (era daqui que vinha caminho
  // "escolhido" sem o jogador ter escolhido).
  const subKey0='';
  const slots=classSpellSlots(casterKindFor(clsKey,subKey0),lv);
  const maxSpellLv=t.caster==='pact'?WARLOCK_PACT[lv-1][1]
    :Math.max(0,...Object.keys(slots).filter(k=>slots[k].total>0).map(Number));
  const spells=(t.spells||[]).map(n=>
      (typeof COMPENDIUM_SPELLS!=='undefined'
        ?COMPENDIUM_SPELLS.find(sp=>sp.name===n):null))
    .filter(sp=>sp&&(sp.level===0||sp.level<=maxSpellLv))
    .map(sp=>sanitizeSpell({...sp,id:undefined}));
  const subKey=subKey0;
  const resources=classResourcesFor(clsKey,lv,attrs,subKey)
    .map(r=>sanitizeResource({name:r[0],total:r[1],used:0,recharge:r[2]}));
  const hpTotal=hp+(subKey==='draconica'?lv:0);
  const built={cls:t.name,clsKey,level:lv,hp:hpTotal,hpMax:hpTotal,ac:t.ac,
    equipment:TEMPLATE_EQUIP[clsKey]||{armor:'Sem armadura',shield:false},
    attrs,saves,skills,
    skillChoices:{class:t.skills.filter(k=>
      CLASS_SKILL_CHOICES[clsKey].list==='any'
      ||CLASS_SKILL_CHOICES[clsKey].list.includes(k)),race:[]},
    speedM:t.speed?t.speed(lv):9,hitDiceType:t.hitDie,hitDiceLeft:lv,
    attacks,attacksPerAction:classAttacksPerAction(clsKey,lv),
    spells,spellSlots:slots,
    spellcasting:{attr:castAttrFor(clsKey,subKey),dcAdjust:0,atkAdjust:0},resources,
    subclass:subKey,subclassName:subKey?subclassOf(clsKey,subKey).name:'',
    xp:XP_THRESHOLDS[lv-1],feats:[],features:[],grantedSpells:[],
    choices:clsKey==='druida'&&subKey==='terra'?{terrain:'floresta'}:{},
    levelUpReady:false,initOther:0};
  built.features=featuresForChar(built).map(f=>f.name);
  ensureGrantedSpells(built);
  ensureInnateSpells(built);
  ensureInvocationSpells(built);ensurePactEffects(built);
  // ETAPA 7: nasce com a lista de classes (1) e o pool de dados.
  built.classes=[{key:clsKey,level:lv,subclass:subKey}];
  built.hitDicePool=[{key:clsKey,die:t.hitDie,total:lv,left:lv}];
  refreshSpellSlots(built);
  normalizeChannelDivinity(built);
  // CORREÇÃO FINAL 1: modelo de classe também nasce com as
  // moedas iniciais da classe e a aljava de 20 das armas de
  // munição do modelo (ex.: patrulheiro de arco longo).
  built.coins={po:classStartingGoldPo(clsKey),pp:0,pc:0};
  if(typeof grantStartingAmmo==='function')
    grantStartingAmmo(built,(t.attacks||[]).map(a=>a[0]));
  return built}


// === SUBCLASSES, PROGRESSÃO 1-20 E XP (lógica pura; resumos próprios) ===
// Uma subclasse SRD por classe. Características resumidas com as nossas
// palavras; efeito mecânico automático onde há gancho fácil (ver
// critThresholdFor, healBonusFor, Bênção do Ínfero em applyPendingRecord,
// Resiliência Dracônica na criação/subida, Conjurador de Guerra na
// concentração, Observador na percepção passiva, Alerta na iniciativa).
const SUBCLASS_LEVEL={clerigo:1,feiticeiro:1,bruxo:1,druida:2,mago:2,
 guerreiro:3,barbaro:3,bardo:3,ladino:3,monge:3,paladino:3,patrulheiro:3};
function subclassLevelFor(clsKey){return SUBCLASS_LEVEL[clsKey]||3}
// ASI: 4/8/12/16/19 p/ todos; Guerreiro +6/14; Ladino +10.
function asiLevelsFor(clsKey){
  const base=[4,8,12,16,19];
  if(clsKey==='guerreiro')base.push(6,14);
  if(clsKey==='ladino')base.push(10);
  return base.sort((a,b)=>a-b)}
const ASI_FEATURE=['Aumento de Atributo ou Talento',
 'Sobe +2 num atributo, +1 em dois, ou pega um talento (máx. 20 no atributo).'];
// ===== ETAPA 7: MULTICLASSE (PHB 2014, cap. 6) =====
// Pré-requisitos (atributo 13) p/ ENTRAR na classe E p/ SAIR da
// atual: os dois lados precisam valer ao mesmo tempo.
const MC_PREREQS={
 barbaro:{all:['FOR']},bardo:{all:['CAR']},bruxo:{all:['CAR']},
 clerigo:{all:['SAB']},druida:{all:['SAB']},feiticeiro:{all:['CAR']},
 guerreiro:{any:['FOR','DES']},ladino:{all:['DES']},mago:{all:['INT']},
 monge:{all:['DES','SAB']},paladino:{all:['FOR','CAR']},
 patrulheiro:{all:['DES','SAB']}};
function mcPrereqText(key){
  const r=MC_PREREQS[key];if(!r)return'';
  if(r.any)return r.any.map(a=>a+' 13').join(' ou ');
  return (r.all||[]).map(a=>a+' 13').join(' e ')}
function mcPrereqMet(c,key){
  const r=MC_PREREQS[key];if(!r||!c||!c.attrs)return true;
  const ok=a=>(+c.attrs[a]||0)>=13;
  if(r.any)return r.any.some(ok);
  return (r.all||[]).every(ok)}
// {ok, problems[]}: confere a SAÍDA de cada classe atual e a
// ENTRADA na classe nova (regra do cap. 6).
function mcPrereqCheck(c,targetKey){
  const problems=[];
  charClasses(c).forEach(e=>{
    if(!mcPrereqMet(c,e.key))problems.push('sair de '
      +(CLASS_TEMPLATES[e.key]?CLASS_TEMPLATES[e.key].name:e.key)
      +' pede '+mcPrereqText(e.key)+' (você tem '
      +(MC_PREREQS[e.key].any?MC_PREREQS[e.key].any
        :MC_PREREQS[e.key].all).map(a=>a+' '+(+c.attrs[a]||0))
        .join('/')+')')});
  if(!mcPrereqMet(c,targetKey))problems.push('entrar em '
    +(CLASS_TEMPLATES[targetKey]?CLASS_TEMPLATES[targetKey].name
      :targetKey)+' pede '+mcPrereqText(targetKey)+' (você tem '
    +(MC_PREREQS[targetKey].any?MC_PREREQS[targetKey].any
      :MC_PREREQS[targetKey].all).map(a=>a+' '+(+c.attrs[a]||0))
      .join('/')+')');
  return{ok:!problems.length,problems}}
// Proficiências concedidas ao ENTRAR numa classe nova (tabela do
// cap. 6) — NUNCA resistência nova. skillChoice: perícia concedida
// (da lista da classe ou qualquer uma, no bardo).
const MC_PROFS={
 barbaro:{armor:{shield:1},armorLabel:'Escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',
  tools:'—',skillChoice:null},
 bardo:{armor:{light:1},armorLabel:'Armadura leve',
  weapons:{},weaponsLabel:'—',tools:'1 instrumento musical',
  skillChoice:{count:1,list:'any'}},
 bruxo:{armor:{light:1},armorLabel:'Armadura leve',
  weapons:{simple:1},weaponsLabel:'Armas simples',tools:'—',
  skillChoice:null},
 clerigo:{armor:{light:1,medium:1,shield:1},
  armorLabel:'Armadura leve e média, escudos',weapons:{},
  weaponsLabel:'—',tools:'—',skillChoice:null},
 druida:{armor:{light:1,medium:1,shield:1,nonMetal:1},
  armorLabel:'Armadura leve e média e escudos (nada de metal)',
  weapons:{},weaponsLabel:'—',tools:'—',skillChoice:null},
 feiticeiro:{armor:{},armorLabel:'—',weapons:{},weaponsLabel:'—',
  tools:'—',skillChoice:null},
 guerreiro:{armor:{light:1,medium:1,shield:1},
  armorLabel:'Armadura leve e média, escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',
  tools:'—',skillChoice:null},
 ladino:{armor:{light:1},armorLabel:'Armadura leve',weapons:{},
  weaponsLabel:'—',tools:'Ferramentas de ladrão',
  skillChoice:{count:1,list:'class'}},
 mago:{armor:{},armorLabel:'—',weapons:{},weaponsLabel:'—',
  tools:'—',skillChoice:null},
 monge:{armor:{},armorLabel:'—',
  weapons:{simple:1,specific:['Espada curta']},
  weaponsLabel:'Armas simples e espada curta',
  tools:'1 ferramenta de artesão ou instrumento musical',
  skillChoice:null},
 paladino:{armor:{light:1,medium:1,shield:1},
  armorLabel:'Armadura leve e média, escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',
  tools:'—',skillChoice:null},
 patrulheiro:{armor:{light:1,medium:1,shield:1},
  armorLabel:'Armadura leve e média, escudos',
  weapons:{simple:1,martial:1},weaponsLabel:'Armas simples e marciais',
  tools:'—',skillChoice:{count:1,list:'class'}}};
// Texto curto das proficiências da multiclasse (assistente).
function mcProfsLabel(key){
  const mp=MC_PROFS[key];if(!mp)return'';
  const parts=[];
  if(mp.armorLabel&&mp.armorLabel!=='—')
    parts.push('armaduras: '+mp.armorLabel);
  if(mp.weaponsLabel&&mp.weaponsLabel!=='—')
    parts.push('armas: '+mp.weaponsLabel);
  if(mp.tools&&mp.tools!=='—')parts.push('ferramentas: '+mp.tools);
  if(mp.skillChoice)parts.push('1 perícia '+(mp.skillChoice.list==='any'
    ?'qualquer':'da lista da classe'));
  return parts.length?parts.join(' · '):'nenhuma proficiência nova'}
// Proficiência de ARMA do personagem inteiro: classe inicial usa a
// tabela completa; classes seguintes, SÓ a da multiclasse.
function charWeaponProficient(c,weaponName){
  const cs=charClasses(c);if(!cs.length)return null;
  let unknown=false;
  for(let i=0;i<cs.length;i++){
    const prof=i===0?CLASS_PROFICIENCIES[cs[i].key]
      :MC_PROFS[cs[i].key];
    if(!prof)continue;
    const name=String(weaponName||'').trim();if(!name)return null;
    const specific=((prof.weapons||{}).specific||[])
      .some(x=>normProfName(x)===normProfName(name));
    if(specific)return true;
    const cat=WEAPON_CATEGORIES[normProfName(name)];
    if(!cat){unknown=true;continue}
    if(cat==='simples'?!!(prof.weapons||{}).simple
      :!!(prof.weapons||{}).martial)return true}
  return unknown?null:false}
function charArmorProficient(c,armorName){
  const cs=charClasses(c);if(!cs.length)return null;
  for(let i=0;i<cs.length;i++){
    const prof=i===0?CLASS_PROFICIENCIES[cs[i].key]
      :MC_PROFS[cs[i].key];
    if(!prof||!prof.armor)continue;
    const key=normProfName(armorName);
    if(key==='escudo'){if(prof.armor.shield)return true;continue}
    const cat=ARMOR_CATEGORIES[key];if(!cat)continue;
    if(prof.armor.nonMetal&&METAL_ARMORS.includes(key))continue;
    if(prof.armor[cat])return true}
  return false}
// Ataque Extra NÃO acumula: vale o MAIOR número de ataques entre
// as classes (nunca a soma).
function attacksPerActionFor(c){
  let n=1;
  charClasses(c).forEach(e=>{
    n=Math.max(n,classAttacksPerAction(e.key,e.level))});
  return n}
// --- Espaços de magia: conjuração combinada + pacto separado ---
function nonPactCasters(c){
  return charClasses(c)
    .map(e=>({key:e.key,level:e.level,
      kind:casterKindFor(e.key,e.subclass)}))
    .filter(x=>x.kind&&x.kind!=='pact')}
// Nível de conjurador combinado: completas ×1, meio ÷2 (p/ baixo),
// terço ÷3 (p/ baixo). Pacto NÃO entra.
function combinedCasterLevel(c){
  let n=0;
  nonPactCasters(c).forEach(x=>{
    n+=x.kind==='full'?x.level:x.kind==='half'
      ?Math.floor(x.level/2):Math.floor(x.level/3)});
  return n}
function slotsForChar(c,prevSlots){
  const casts=nonPactCasters(c);
  let base;
  if(!casts.length){
    // Sem conjurador comum: ou é bruxo puro (pacto em spellSlots,
    // como sempre foi) ou não conjura.
    if(classLevelOf(c,'bruxo')>0)
      base=classSpellSlots('pact',classLevelOf(c,'bruxo'));
    else base=classSpellSlots(null,1)}
  else if(casts.length===1)
    base=classSpellSlots(casts[0].kind,casts[0].level);
  else{
    const cl=combinedCasterLevel(c);
    base=cl>0?classSpellSlots('full',Math.min(20,cl))
      :classSpellSlots(null,1)}
  if(prevSlots)Object.keys(base).forEach(l=>{
    base[l].used=Math.min((prevSlots[l]||{}).used||0,base[l].total)});
  // Bruxo puro: o nível do espaço de pacto MUDA ao subir (1→2→3);
  // os gastos viajam p/ o nível novo (não somem).
  if(prevSlots&&!casts.length&&classLevelOf(c,'bruxo')>0){
    const tot=Object.values(prevSlots)
      .reduce((n,x)=>n+((x&&x.used)||0),0);
    const lvKey=Object.keys(base).find(l=>base[l].total>0);
    if(lvKey)base[lvKey].used=Math.min(tot,base[lvKey].total)}
  return base}
function pactPoolFor(c,prev){
  const lv=classLevelOf(c,'bruxo');if(!lv)return null;
  const[q,sl]=WARLOCK_PACT[Math.min(20,lv)-1];
  return{level:sl,total:q,
    used:prev?Math.max(0,Math.min(q,Math.round(+prev.used||0))):0}}
// Recalcula espaços (combinados) e o pool de pacto preservando os
// já gastos. Pacto separado SÓ em multiclasse com outro conjurador;
// bruxo puro mantém o pacto em spellSlots (espelho em pactSlots).
function refreshSpellSlots(c){
  if(!c||typeof c!=='object')return c;
  const prev=c.spellSlots,prevPact=c.pactSlots;
  c.spellSlots=slotsForChar(c,prev);
  if(pactSeparate(c))c.pactSlots=pactPoolFor(c,prevPact);
  else if(classLevelOf(c,'bruxo')>0){
    const p=pactPoolFor(c,null);
    const sl=p&&c.spellSlots[p.level];
    if(p)p.used=sl?Math.min(p.total,sl.used||0):0;
    c.pactSlots=p}
  else c.pactSlots=null;
  return c}
// Espelhos legados a partir de c.classes (1ª classe + total).
function syncClassMirrors(c){
  // Quem escreve os espelhos lê a lista CRUA (sem reconciliação):
  // o espelho é justamente o que está sendo atualizado.
  const cs=(typeof charClassesRaw==='function')
    ?charClassesRaw(c):charClasses(c);
  if(!cs.length)return c;
  c.classes=cs.map(e=>({key:e.key,level:e.level,
    subclass:e.subclass||''}));
  c.level=Math.min(20,cs.reduce((n,e)=>n+e.level,0));
  const first=cs[0],t=CLASS_TEMPLATES[first.key];
  if(t){c.clsKey=first.key;c.cls=t.name}
  c.subclass=first.subclass||'';
  c.subclassName=c.subclass&&subclassOf(first.key,c.subclass)
    ?subclassOf(first.key,c.subclass).name:'';
  if(Array.isArray(c.hitDicePool)&&c.hitDicePool.length){
    c.hitDiceLeft=c.hitDicePool.reduce((n,p)=>n+p.left,0);
    c.hitDiceType=c.hitDicePool[0].die}
  return c}
// Rótulo das classes da ficha: "Guerreiro 3 (Campeão) · Ladino 2".
function classesLabel(c){
  return charClasses(c).map(e=>{
    const t=CLASS_TEMPLATES[e.key];
    const sub=e.subclass&&subclassOf(e.key,e.subclass)
      ?' ('+subclassOf(e.key,e.subclass).name+')':'';
    return (t?t.name:e.key)+' '+e.level+sub}).join(' · ')}
// Concede as proficiências da tabela de multiclasse ao entrar numa
// classe nova: registra em c.mcProfs (exibição/auditoria) e anota
// nas traits. Resistências NUNCA são tocadas. A perícia concedida
// entra pela escolha validada (grupo mcSkill da subida).
function grantMcProfs(c,targetKey){
  const mp=MC_PROFS[targetKey];if(!mp)return'';
  c.mcProfs=c.mcProfs||{armor:[],weapons:[],tools:[]};
  const got=[];
  if(mp.armorLabel&&mp.armorLabel!=='—'
     &&!c.mcProfs.armor.includes(mp.armorLabel)){
    c.mcProfs.armor.push(mp.armorLabel);got.push('armaduras: '+mp.armorLabel)}
  if(mp.weaponsLabel&&mp.weaponsLabel!=='—'
     &&!c.mcProfs.weapons.includes(mp.weaponsLabel)){
    c.mcProfs.weapons.push(mp.weaponsLabel);
    got.push('armas: '+mp.weaponsLabel)}
  if(mp.tools&&mp.tools!=='—'&&!c.mcProfs.tools.includes(mp.tools)){
    c.mcProfs.tools.push(mp.tools);got.push('ferramentas: '+mp.tools)}
  if(got.length){
    const line='Multiclasse ('+(CLASS_TEMPLATES[targetKey]
      ?CLASS_TEMPLATES[targetKey].name:targetKey)+'): '+got.join(' · ')+'.';
    if(!(c.traits||'').includes(line))
      c.traits=(c.traits?c.traits+'\n':'')+line}
  return got.join(' · ')}
// Canalizar Divindade de Clérigo e Paladino NÃO soma: com as duas
// fontes, viram DOIS recursos separados por classe de origem; com
// uma fonte só, o recurso único de sempre. Usos já gastos são
// preservados (o do recurso genérico vai p/ o pool do clérigo).
function channelDivinityUses(clericLv){
  return clericLv>=18?3:clericLv>=6?2:1}
function normalizeChannelDivinity(c){
  if(!c||!Array.isArray(c.resources))return c;
  const clLv=classLevelOf(c,'clerigo'),paLv=classLevelOf(c,'paladino');
  const sources=[];
  if(clLv>=2)sources.push({suffix:'Clérigo',
    total:channelDivinityUses(clLv)});
  if(paLv>=3)sources.push({suffix:'Paladino',total:1});
  const plainIx=c.resources.findIndex(r=>r.name==='Canalizar Divindade');
  if(sources.length<2){
    // Uma fonte (ou nenhuma): desfaz sufixos, volta ao nome único.
    let used=plainIx>=0?c.resources[plainIx].used:0;
    c.resources=c.resources.filter(r=>{
      if(/^Canalizar Divindade \(/.test(r.name)){
        used=Math.max(used,r.used);return false}return true});
    if(sources.length===1){
      const want=sources[0].suffix==='Clérigo'
        ?channelDivinityUses(clLv):1;
      if(plainIx>=0){const r=c.resources.find(
        x=>x.name==='Canalizar Divindade');
        r.total=want;r.used=Math.min(r.used,want)}
      else c.resources.push(sanitizeResource(
        {name:'Canalizar Divindade',total:want,
         used:Math.min(used,want),recharge:'curto'}))}
    return c}
  // Duas fontes: pools separados, sem somar.
  let carry=plainIx>=0?c.resources[plainIx].used:0;
  c.resources=c.resources.filter(r=>r.name!=='Canalizar Divindade');
  sources.forEach((src,i)=>{
    const name='Canalizar Divindade ('+src.suffix+')';
    let r=c.resources.find(x=>x.name===name);
    if(!r){r=sanitizeResource({name,total:src.total,used:0,
      recharge:'curto'});c.resources.push(r)}
    r.total=src.total;r.recharge='curto';
    if(i===0&&carry>0){r.used=Math.min(src.total,
      Math.max(r.used,carry));carry=0}
    r.used=Math.min(r.used,r.total)});
  return c}

// Características de classe por nível: {classe:{nível:[[nome,resumo],...]}}
const CLASS_FEATURES={
barbaro:{1:[['Fúria','Ação bônus: vantagem em testes/resistências de FOR, dano corpo a corpo de FOR extra (+2; +3 no 9, +4 no 16) e resistência a dano contundente/cortante/perfurante. Usos por descanso longo: 2 (3 no 3, 4 no 6, 5 no 12, 6 no 17, ilimitada no 20).'],
 ['Defesa sem Armadura','Sem armadura, CA = 10 + DES + CON (escudo pode somar).']],
2:[['Ataque Descuidado','Vantagem nos ataques corpo a corpo de FOR do turno; ataques contra você têm vantagem até seu próximo turno.'],
 ['Sentido de Perigo','Vantagem em resistência de DES contra efeito que você vê (armadilha, magia).']],
3:[['Caminho Primordial','Escolhe a subclasse (aqui: Caminho do Berserker).']],
4:[ASI_FEATURE],
5:[['Ataque Extra','Ataca 2 vezes com a ação Atacar.'],
 ['Movimento Rápido','+3 m de deslocamento sem armadura pesada.']],
6:[['Característica do Caminho','Nova característica da subclasse.']],
7:[['Instinto Selvagem','Vantagem na iniciativa; surpreso, pode agir no 1º turno se entrar em fúria.']],
8:[ASI_FEATURE],
9:[['Crítico Brutal','Crítico corpo a corpo soma 1 dado de dano da arma extra (2 dados no 13, 3 no 17).']],
10:[['Característica do Caminho','Nova característica da subclasse.']],
11:[['Fúria Implacável','Em fúria, ao cair a 0 PV, resistência de CON CD 10 (sobe +5 a cada uso) p/ ficar com 1 PV.']],
12:[ASI_FEATURE],
13:[['Crítico Brutal (2 dados)','O dado extra do crítico vira 2 dados.']],
14:[['Característica do Caminho','Nova característica da subclasse.']],
15:[['Fúria Persistente','A fúria só acaba se você cair inconsciente ou decidir encerrar.']],
16:[ASI_FEATURE],
17:[['Crítico Brutal (3 dados)','O dado extra do crítico vira 3 dados.']],
18:[['Força Indomável','Teste de FOR abaixo do seu valor de FOR usa o valor de FOR como total.']],
19:[ASI_FEATURE],
20:[['Campeão Primordial','FOR e CON +4 (máx. 24) e fúria sem limite de usos.']]},
bardo:{1:[['Conjuração','Magia de CAR; truques e magias conhecidas crescem com o nível.'],
 ['Inspiração de Bardo','Ação bônus: aliado ganha dado de inspiração (d6; d8 no 5, d10 no 10, d12 no 15) p/ somar num teste/ataque/resistência em 10 min. Usos = mod. CAR (mín. 1).']],
2:[['Pau para Toda Obra','Soma metade da proficiência em teste de atributo sem proficiência.'],
 ['Canção de Descanso','No descanso curto, aliados que gastam dado de vida curam extra (d6; d8 no 9, d10 no 13, d12 no 17).']],
3:[['Colégio Bárdico','Escolhe a subclasse (aqui: Colégio do Conhecimento).'],
 ['Especialização','Proficiência dobrada em 2 perícias (mais 2 no 10).']],
4:[ASI_FEATURE],
5:[['Fonte de Inspiração','Inspiração volta também no descanso curto e o dado vira d8.']],
6:[['Contra-encantamento','Ação: aliados a 9 m têm vantagem contra amedrontado/enfeitiçado enquanto você toca/canta.'],
 ['Característica do Colégio','Nova característica da subclasse.']],
8:[ASI_FEATURE],
9:[['Canção de Descanso (d8)','A cura extra do descanso curto vira d8.']],
10:[['Especialização (mais 2)','Proficiência dobrada em mais 2 perícias.'],
 ['Segredos Mágicos','Aprende 2 magias de qualquer classe (de novo no 14 e 18).'],
 ['Inspiração (d10)','O dado de inspiração vira d10.']],
12:[ASI_FEATURE],
13:[['Canção de Descanso (d10)','A cura extra do descanso curto vira d10.']],
14:[['Segredos Mágicos','Aprende mais 2 magias de qualquer classe.'],
 ['Característica do Colégio','Nova característica da subclasse.']],
15:[['Inspiração (d12)','O dado de inspiração vira d12.']],
16:[ASI_FEATURE],
17:[['Canção de Descanso (d12)','A cura extra do descanso curto vira d12.']],
18:[['Segredos Mágicos','Aprende mais 2 magias de qualquer classe.']],
19:[ASI_FEATURE],
20:[['Inspiração Superior','Ao rolar iniciativa sem usos de inspiração, recupera 1 uso.']]},
bruxo:{1:[['Patrono Sobrenatural','Escolhe o patrono/subclasse (aqui: O Ínfero) e ganha as magias dele na ficha.'],
 ['Magia de Pacto','Poucos espaços, todos do maior nível disponível, de volta no descanso curto.']],
2:[['Invocações Místicas','Escolhe 2 invocações (mais nos níveis 5, 7, 9, 12, 15 e 18).']],
3:[['Dádiva do Pacto','Escolhe Corrente, Lâmina ou Tomo.']],
4:[ASI_FEATURE],
5:[['Invocação Mística (3ª)','Escolhe mais 1 invocação.']],
6:[['Característica do Patrono','Nova característica da subclasse.']],
7:[['Invocação Mística (4ª)','Escolhe mais 1 invocação.']],
8:[ASI_FEATURE],
9:[['Invocação Mística (5ª)','Escolhe mais 1 invocação.']],
10:[['Característica do Patrono','Nova característica da subclasse.']],
11:[['Arcano Místico (6º)','1 magia de 6º nível, 1×/descanso longo, sem gastar espaço de pacto.']],
12:[ASI_FEATURE,['Invocação Mística (6ª)','Escolhe mais 1 invocação.']],
13:[['Arcano Místico (7º)','1 magia de 7º nível, 1×/descanso longo.']],
14:[['Característica do Patrono','Nova característica da subclasse.']],
15:[['Arcano Místico (8º)','1 magia de 8º nível, 1×/descanso longo.'],
 ['Invocação Mística (7ª)','Escolhe mais 1 invocação.']],
16:[ASI_FEATURE],
17:[['Arcano Místico (9º)','1 magia de 9º nível, 1×/descanso longo.']],
18:[['Invocação Mística (8ª)','Escolhe mais 1 invocação.']],
19:[ASI_FEATURE],
20:[['Mestre Místico','1 min de súplica recupera todos os espaços de pacto (1×/descanso longo).']]},
clerigo:{1:[['Conjuração','Magia de SAB; prepara nível + mod. SAB magias por dia.'],
 ['Domínio Divino','Escolhe o domínio/subclasse (aqui: Vida); magias de domínio entram na ficha e não contam no limite de preparadas.']],
2:[['Canalizar Divindade','1 uso por descanso curto (2 no 6, 3 no 18): Expulsar Mortos-Vivos e o efeito do domínio.'],
 ['Característica de Domínio','Nova característica da subclasse.']],
4:[ASI_FEATURE],
5:[['Destruir Mortos-Vivos','Expulsar destrói morto-vivo de ND 1/2 ou menor (ND 1 no 8, 2 no 11, 3 no 14, 4 no 17).']],
6:[['Canalizar Divindade (2 usos)','Agora 2 usos por descanso curto.'],
 ['Característica de Domínio','Nova característica da subclasse.']],
8:[ASI_FEATURE,['Característica de Domínio','Nova característica da subclasse (golpe divino ou conjuração potente, conforme o domínio).']],
10:[['Intervenção Divina','Pede ajuda à divindade: chance = nível em d100 (automática no 20), 1×/7 dias se funcionar.']],
11:[['Destruir Mortos-Vivos (ND 2)','Expulsar destrói morto-vivo de ND 2 ou menor.']],
12:[ASI_FEATURE],
14:[['Destruir Mortos-Vivos (ND 3)','Expulsar destrói morto-vivo de ND 3 ou menor.']],
16:[ASI_FEATURE],
17:[['Destruir Mortos-Vivos (ND 4)','Expulsar destrói morto-vivo de ND 4 ou menor.'],
 ['Característica de Domínio','Nova característica da subclasse.']],
18:[['Canalizar Divindade (3 usos)','Agora 3 usos por descanso curto.']],
19:[ASI_FEATURE],
20:[['Intervenção Divina Aprimorada','O pedido à divindade sempre funciona.']]},
druida:{1:[['Druídico','Idioma secreto dos druidas.'],
 ['Conjuração','Magia de SAB; prepara nível + mod. SAB magias por dia.']],
2:[['Forma Selvagem','2 usos por descanso curto: vira fera de ND 1/4 (sem voo/natação); ND 1/2 no 4 (sem voo) e ND 1 no 8.'],
 ['Círculo Druídico','Escolhe a subclasse (aqui: Círculo da Terra, com terreno).']],
4:[ASI_FEATURE,['Forma Selvagem (ND 1/2)','Formas de até ND 1/2, ainda sem voo.']],
6:[['Característica do Círculo','Nova característica da subclasse.']],
8:[ASI_FEATURE,['Forma Selvagem (ND 1)','Formas de até ND 1, inclusive com voo.']],
10:[['Característica do Círculo','Nova característica da subclasse.']],
12:[ASI_FEATURE],
14:[['Característica do Círculo','Nova característica da subclasse.']],
16:[ASI_FEATURE],
18:[['Corpo Atemporal','Envelhece devagar e não sofre os efeitos da velhice.'],
 ['Magias da Fera','Conjura em Forma Selvagem (componentes verbais/somáticos).']],
19:[ASI_FEATURE],
20:[['Arquidruida','Forma Selvagem sem limite de usos; ignora componentes verbais/somáticos e materiais sem custo.']]},
feiticeiro:{1:[['Conjuração','Magia de CAR; poucas magias conhecidas, muita flexibilidade.'],
 ['Origem Feiticeira','Escolhe a origem/subclasse (aqui: Linhagem Dracônica).']],
2:[['Fonte de Magia','Pontos de feitiçaria = nível; converte pontos ⇄ espaços.']],
3:[['Metamagia','Escolhe 2 opções (mais 1 no 10 e no 17) p/ moldar magias gastando pontos.']],
4:[ASI_FEATURE],
6:[['Característica da Origem','Nova característica da subclasse.']],
8:[ASI_FEATURE],
10:[['Metamagia (3ª opção)','Escolhe mais 1 opção de metamagia.']],
12:[ASI_FEATURE],
14:[['Característica da Origem','Nova característica da subclasse.']],
16:[ASI_FEATURE],
17:[['Metamagia (4ª opção)','Escolhe mais 1 opção de metamagia.']],
18:[['Característica da Origem','Nova característica da subclasse.']],
19:[ASI_FEATURE],
20:[['Restauração Feiticeira','Recupera 4 pontos de feitiçaria no descanso curto.']]},
guerreiro:{1:[['Estilo de Luta','Escolhe um estilo (Defesa, Duelo, Arquearia etc.).'],
 ['Retomar o Fôlego','Ação bônus: cura 1d10 + nível, 1×/descanso curto.']],
2:[['Surto de Ação','1 ação extra no turno, 1×/descanso curto (2 usos no 17).']],
3:[['Arquétipo Marcial','Escolhe a subclasse (aqui: Campeão).']],
4:[ASI_FEATURE],
5:[['Ataque Extra','Ataca 2 vezes com a ação Atacar (3 no 11, 4 no 20).']],
6:[ASI_FEATURE],
7:[['Característica do Arquétipo','Nova característica da subclasse.']],
8:[ASI_FEATURE],
9:[['Indomável','Rerola uma resistência que falhou, 1×/descanso longo (2 no 13, 3 no 17).']],
10:[['Característica do Arquétipo','Nova característica da subclasse.']],
11:[['Ataque Extra (3 ataques)','Ataca 3 vezes com a ação Atacar.']],
12:[ASI_FEATURE],
13:[['Indomável (2 usos)','Agora 2 usos por descanso longo.']],
14:[ASI_FEATURE],
15:[['Característica do Arquétipo','Nova característica da subclasse.']],
16:[ASI_FEATURE],
17:[['Surto de Ação (2 usos)','Agora 2 usos por descanso curto (1 por turno).'],
 ['Indomável (3 usos)','Agora 3 usos por descanso longo.']],
18:[['Característica do Arquétipo','Nova característica da subclasse.']],
19:[ASI_FEATURE],
20:[['Ataque Extra (4 ataques)','Ataca 4 vezes com a ação Atacar.']]},
ladino:{1:[['Especialização','Proficiência dobrada em 2 perícias (mais 2 no 6).'],
 ['Ataque Furtivo','1×/turno, dano extra com vantagem ou aliado adjacente ao alvo: 1d6, +1d6 a cada 2 níveis.'],
 ['Gíria de Ladrão','Código secreto de recados entre ladrões.']],
2:[['Ação Ardilosa','Ação bônus p/ Disparada, Desengajar ou Esconder.']],
3:[['Arquétipo Ladino','Escolhe a subclasse (aqui: Ladrão).'],
 ['Ataque Furtivo (2d6)','O dano furtivo vira 2d6.']],
4:[ASI_FEATURE],
5:[['Esquiva Sobrenatural','Reação: metade do dano de um ataque que você vê.'],
 ['Ataque Furtivo (3d6)','O dano furtivo vira 3d6.']],
6:[['Especialização (mais 2)','Proficiência dobrada em mais 2 perícias.']],
7:[['Evasão','Efeito de DES p/ metade do dano: sucesso = nada, falha = metade.'],
 ['Ataque Furtivo (4d6)','O dano furtivo vira 4d6.']],
8:[ASI_FEATURE],
9:[['Característica do Arquétipo','Nova característica da subclasse.'],
 ['Ataque Furtivo (5d6)','O dano furtivo vira 5d6.']],
10:[ASI_FEATURE],
11:[['Talento Confiável','Teste com proficiência: d20 abaixo de 10 conta como 10.'],
 ['Ataque Furtivo (6d6)','O dano furtivo vira 6d6.']],
12:[ASI_FEATURE],
13:[['Característica do Arquétipo','Nova característica da subclasse.'],
 ['Ataque Furtivo (7d6)','O dano furtivo vira 7d6.']],
14:[['Sentido Cego','Percebe criatura oculta/invisível a até 3 m se não estiver cego/surdo.']],
15:[['Mente Escorregadia','Proficiência em resistência de SAB.'],
 ['Ataque Furtivo (8d6)','O dano furtivo vira 8d6.']],
16:[ASI_FEATURE],
17:[['Característica do Arquétipo','Nova característica da subclasse.'],
 ['Ataque Furtivo (9d6)','O dano furtivo vira 9d6.']],
18:[['Elusivo','Ataque contra você não tem vantagem se você não estiver incapacitado.']],
19:[ASI_FEATURE,['Ataque Furtivo (10d6)','O dano furtivo vira 10d6.']],
20:[['Golpe de Sorte','1×/descanso curto: erro vira acerto ou teste falho vira 20.']]},
mago:{1:[['Conjuração','Magia de INT; grimório com 6 magias de 1º nível, +2 por nível; prepara nível + mod. INT.'],
 ['Recuperação Arcana','1×/dia no descanso curto, recupera espaços somando até metade do nível (arred. p/ cima).']],
2:[['Tradição Arcana','Escolhe a subclasse (aqui: Escola de Evocação).']],
4:[ASI_FEATURE],
6:[['Característica da Tradição','Nova característica da subclasse.']],
8:[ASI_FEATURE],
10:[['Característica da Tradição','Nova característica da subclasse.']],
12:[ASI_FEATURE],
14:[['Característica da Tradição','Nova característica da subclasse.']],
16:[ASI_FEATURE],
18:[['Maestria de Magias','1 magia de 1º e 1 de 2º nível conjuráveis sem espaço, no menor nível.']],
19:[ASI_FEATURE],
20:[['Magias Assinatura','2 magias de 3º nível sempre preparadas, 1× cada sem espaço por descanso curto.']]},
monge:{1:[['Defesa sem Armadura','Sem armadura/escudo, CA = 10 + DES + SAB.'],
 ['Artes Marciais','Ataque desarmado/armas de monge com DES; dado d4 (d6 no 5, d8 no 11, d10 no 17); ação bônus p/ golpe desarmado extra.']],
2:[['Ki','Pontos = nível, voltam no descanso curto: Rajada de Golpes, Defesa Paciente, Passo do Vento.'],
 ['Movimento sem Armadura','+3 m sem armadura/escudo (+1,5 m nos níveis 6, 10, 14 e 18).']],
3:[['Tradição Monástica','Escolhe a subclasse (aqui: Caminho da Mão Aberta).'],
 ['Defletir Projéteis','Reação: reduz dano de projétil em 1d10 + DES + nível; se zerar, pode devolver gastando 1 ki.']],
4:[ASI_FEATURE,['Queda Lenta','Reação: reduz dano de queda em 5× o nível.']],
5:[['Ataque Extra','Ataca 2 vezes com a ação Atacar.'],
 ['Golpe Atordoante','1 ki ao acertar corpo a corpo: resistência de CON ou fica atordoado até o fim do seu próximo turno.'],
 ['Artes Marciais (d6)','O dado de artes marciais vira d6.']],
6:[['Golpes de Ki Aprimorados','Ataques desarmados contam como mágicos p/ resistência/imunidade.'],
 ['Característica da Tradição','Nova característica da subclasse.']],
7:[['Evasão','Efeito de DES p/ metade do dano: sucesso = nada, falha = metade.'],
 ['Mente Tranquila','Ação: encerra um efeito de enfeitiçado/amedrontado em você.']],
8:[ASI_FEATURE],
9:[['Movimento sem Armadura Aprimorado','Anda por parede vertical e sobre líquido sem cair durante o movimento.']],
10:[['Pureza Corporal','Imune a doença e veneno.']],
11:[['Característica da Tradição','Nova característica da subclasse.'],
 ['Artes Marciais (d8)','O dado de artes marciais vira d8.']],
12:[ASI_FEATURE],
13:[['Língua do Sol e da Lua','Entende e é entendido por qualquer criatura que fale um idioma.']],
14:[['Alma de Diamante','Proficiência em todas as resistências; 1 ki p/ rerolar resistência falha.']],
15:[['Corpo Atemporal','Não sofre efeitos de velhice, não precisa de comida/água.']],
16:[ASI_FEATURE],
17:[['Característica da Tradição','Nova característica da subclasse.'],
 ['Artes Marciais (d10)','O dado de artes marciais vira d10.']],
18:[['Corpo Vazio','4 ki: invisível e resistente a tudo (menos força) por 1 min; 8 ki: conjura Forma Etérea.']],
19:[ASI_FEATURE],
20:[['Eu Perfeito','Ao rolar iniciativa sem ki, recupera 4 pontos de ki.']]},
paladino:{1:[['Sentido Divino','Ação: sente celestiais, ínferos e mortos-vivos a 18 m (usos = 1 + mod. CAR/dia).'],
 ['Imposição de Mãos','Reserva de cura = 5× nível por descanso longo; 5 PV da reserva curam doença ou veneno.']],
2:[['Estilo de Luta','Escolhe um estilo (Defesa, Duelo, Proteção etc.).'],
 ['Conjuração','Magia de CAR a partir do 2; prepara metade do nível (arred. p/ baixo) + mod. CAR.'],
 ['Destruição Divina','Ao acertar corpo a corpo, gasta espaço p/ dano radiante extra (2d8 com espaço de 1º, +1d8/nível acima, +1d8 contra morto-vivo/ínfero).']],
3:[['Saúde Divina','Imune a doença.'],
 ['Juramento Sagrado','Escolhe a subclasse (aqui: Juramento de Devoção); magias do juramento entram na ficha.']],
4:[ASI_FEATURE],
5:[['Ataque Extra','Ataca 2 vezes com a ação Atacar.']],
6:[['Aura de Proteção','Você e aliados a 3 m somam seu mod. CAR nas resistências (9 m no 18).']],
7:[['Característica do Juramento','Nova característica da subclasse.']],
8:[ASI_FEATURE],
10:[['Aura de Coragem','Você e aliados a 3 m não podem ficar amedrontados (9 m no 18).']],
11:[['Destruição Divina Aprimorada','+1d8 radiante em todo acerto corpo a corpo.']],
12:[ASI_FEATURE],
14:[['Toque Purificador','Ação: encerra uma magia em você ou criatura tocada (usos = mod. CAR/dia).']],
15:[['Característica do Juramento','Nova característica da subclasse.']],
16:[ASI_FEATURE],
18:[['Auras Ampliadas','Aura de Proteção e de Coragem passam a 9 m.']],
19:[ASI_FEATURE],
20:[['Característica do Juramento','Nova característica da subclasse.']]},
patrulheiro:{1:[['Inimigo Favorito','Vantagem p/ rastrear/lembrar sobre o tipo escolhido; aprende um idioma dele (mais tipos no 6 e 14).'],
 ['Explorador Natural','No terreno favorito: viagem sem se perder, forrageio dobrado, furtividade em grupo etc. (mais terrenos no 6 e 10).']],
2:[['Estilo de Luta','Escolhe um estilo (Arquearia, Defesa, Duelo etc.).'],
 ['Conjuração','Magia de SAB a partir do 2; magias conhecidas crescem com o nível.']],
3:[['Arquétipo de Patrulheiro','Escolhe a subclasse (aqui: Caçador).'],
 ['Consciência Primitiva','Gasta espaço p/ sentir tipos de criatura a 1,5 km (9 km no terreno favorito) por 1 min/nível do espaço.']],
4:[ASI_FEATURE],
5:[['Ataque Extra','Ataca 2 vezes com a ação Atacar.']],
6:[['Inimigo e Terreno Aprimorados','Escolhe mais um inimigo favorito e um terreno favorito.']],
7:[['Característica do Arquétipo','Nova característica da subclasse.']],
8:[ASI_FEATURE,['Passo da Terra','Terreno difícil não-mágico não atrasa; vantagem contra plantas que prendem.']],
10:[['Esconder-se à Vista','1 min de camuflagem: +10 em Furtividade até se mover/agir.'],
 ['Explorador Natural Aprimorado','Escolhe mais um terreno favorito.']],
11:[['Característica do Arquétipo','Nova característica da subclasse.']],
12:[ASI_FEATURE],
14:[['Desaparecer','Esconder como ação bônus; não pode ser rastreado por meios não-mágicos.'],
 ['Inimigo Favorito Aprimorado','Escolhe mais um inimigo favorito.']],
15:[['Característica do Arquétipo','Nova característica da subclasse.']],
16:[ASI_FEATURE],
18:[['Sentidos Selvagens','Sem desvantagem contra invisível que você ouve; sabe a posição de invisível a 9 m.']],
19:[ASI_FEATURE],
20:[['Matador de Inimigos','1×/turno, soma mod. SAB num ataque ou dano contra inimigo favorito.']]}
};
// Subclasses SRD (uma por classe): características por nível + magias
// concedidas por nível de personagem (domínio/patrono/círculo/juramento).
const SUBCLASSES={
guerreiro:{campeao:{name:'Campeão',desc:'Atleta marcial: crítico mais fácil e corpo treinado.',
 features:{3:[['Crítico Aprimorado','Ataques com arma critam no 19–20 (automático no VTT).']],
 7:[['Atleta Notável','Metade da proficiência em teste de FOR/DES/CON sem proficiência; salto correndo +0,9 m.']],
 10:[['Estilo de Luta Adicional','Escolhe um segundo estilo de luta.']],
 15:[['Crítico Superior','Ataques com arma critam no 18–20 (automático no VTT).']],
 18:[['Sobrevivente','No início do turno, com metade dos PV ou menos, recupera 5 + mod. CON PV.']]}}},
mago:{evocacao:{name:'Escola de Evocação',desc:'Especialista em magias de energia e explosão.',
 features:{2:[['Evocador Aprendiz','Copiar magia de evocação p/ o grimório custa metade.'],
  ['Esculpir Magias','Magia de evocação em área: protege 1 + nível da magia aliados (sucesso automático e sem dano).']],
 6:[['Truque Potente','Truque de dano que o alvo resiste ainda causa metade do dano.']],
 10:[['Evocação Potente','Soma mod. INT ao dano de uma rolagem de magia de evocação.']],
 14:[['Sobrecarga','Dano máximo numa magia de 1º–5º nível; usos extras no dia causam dano necrótico crescente em você.']]}}},
clerigo:{vida:{name:'Domínio da Vida',desc:'Cura reforçada e armadura pesada.',
 features:{1:[['Discípulo da Vida','Magia de cura restaura +2 + nível da magia PV extras (automático no VTT).'],
  ['Proficiência Bônus','Proficiência com armadura pesada.']],
 2:[['Canalizar: Preservar a Vida','Ação: distribui 5× nível PV de cura entre criaturas a 9 m (até metade do máximo de cada uma).']],
 6:[['Curandeiro Abençoado','Ao curar outro com magia, você também recupera 2 + nível da magia PV.']],
 8:[['Golpe Divino','1×/turno, acerto com arma soma 1d8 radiante (2d8 no 14).']],
 17:[['Cura Suprema','Dados de cura de magia contam como máximo, sem rolar.']]},
 grantedSpells:{1:['Bênção','Curar Ferimentos'],3:['Restauração Menor','Arma Espiritual'],
  5:['Farol da Esperança','Revivificar'],7:['Guardião da Fé','Proteção contra a Morte'],
  9:['Curar Ferimentos em Massa','Reviver os Mortos']}}},
ladino:{ladrao:{name:'Ladrão',desc:'Mãos rápidas, escalada e itens mágicos.',
 features:{3:[['Mãos Rápidas','Ação ardilosa também p/ Prestidigitação, ferramentas de ladrão e Usar Objeto.'],
  ['Andarilho de Telhados','Escala sem custo extra; salto correndo usa DES.']],
 9:[['Furtividade Suprema','Vantagem em Furtividade andando no máximo metade do deslocamento.']],
 13:[['Usar Item Mágico','Ignora requisitos de classe/raça/nível de itens mágicos.']],
 17:[['Reflexos de Ladrão','Dois turnos na 1ª rodada de combate (o segundo na iniciativa −10).']]}}},
barbaro:{berserker:{name:'Caminho do Berserker',desc:'Fúria violenta e sem freio.',
 features:{3:[['Frenesi','Ao entrar em fúria, pode frenetizar: ação bônus p/ ataque corpo a corpo extra a cada turno; ao acabar, 1 nível de exaustão.']],
 6:[['Fúria Irracional','Em fúria, não pode ficar enfeitiçado nem amedrontado (efeito suspenso).']],
 10:[['Presença Intimidante','Ação: criatura a 9 m resiste (SAB, CD 8 + prof. + CAR) ou fica amedrontada até o fim do seu próximo turno.']],
 14:[['Retaliação','Reação ao sofrer dano de criatura a 1,5 m: ataque corpo a corpo contra ela.']]}}},
bardo:{conhecimento:{name:'Colégio do Conhecimento',desc:'Saber de tudo um pouco e palavras que cortam.',
 features:{3:[['Proficiências Bônus','Proficiência em 3 perícias à escolha (marque na ficha).'],
  ['Palavras Cortantes','Reação + uso de inspiração: subtrai o dado de inspiração do ataque/teste/dano de criatura a 18 m.']],
 6:[['Segredos Mágicos Adicionais','Aprende 2 magias de qualquer classe.']],
 14:[['Perícia Incomparável','Gasta uso de inspiração p/ somar o dado num teste de atributo seu.']]}}},
druida:{terra:{name:'Círculo da Terra',desc:'Guardião de um terreno, com magias do círculo.',
 features:{2:[['Truque Bônus','Aprende 1 truque de druida extra.'],
  ['Recuperação Natural','1×/dia no descanso curto, recupera espaços somando até metade do nível (arred. p/ cima).'],
  ['Magias do Círculo','Magias do terreno escolhido entram na ficha e não contam no limite de preparadas.']],
 6:[['Passo da Terra','Terreno difícil não-mágico não atrasa; vantagem contra plantas que prendem.']],
 10:[['Véu da Natureza','Imune a enfeitiçado/amedrontado de elementais e fadas; veneno/doença não afetam.']],
 14:[['Santuário da Natureza','Fera/planta que ataca você resiste (SAB) ou perde o ataque.']]},
 terrainSpells:{
  artico:{name:'Ártico',spells:{3:['Paralisar Pessoa','Crescimento de Espinhos'],5:['Tempestade de Granizo','Lentidão'],7:['Liberdade de Movimento','Tempestade de Gelo'],9:['Comunhão com a Natureza','Cone de Frio']}},
  costa:{name:'Costa',spells:{3:['Imagem Espelhada','Passo Nebuloso'],5:['Respirar na Água','Andar sobre as Águas'],7:['Controlar Água','Liberdade de Movimento'],9:['Convocar Elemental','Vidência']}},
  deserto:{name:'Deserto',spells:{3:['Borrar','Silêncio'],5:['Criar Alimentos e Água','Proteção contra Energia'],7:['Praga','Terreno Alucinatório'],9:['Praga de Insetos','Muralha de Pedra']}},
  floresta:{name:'Floresta',spells:{3:['Pele de Árvore','Escalar como Aranha'],5:['Chamar Relâmpagos','Crescer Plantas'],7:['Adivinhação','Liberdade de Movimento'],9:['Comunhão com a Natureza','Passo de Árvore']}},
  pastagem:{name:'Pastagem',spells:{3:['Invisibilidade','Passos sem Pegadas'],5:['Luz do Dia','Aceleração'],7:['Adivinhação','Liberdade de Movimento'],9:['Sonho','Praga de Insetos']}},
  montanha:{name:'Montanha',spells:{3:['Escalar como Aranha','Crescimento de Espinhos'],5:['Relâmpago','Fundir-se à Pedra'],7:['Moldar Pedra','Pele de Pedra'],9:['Atravessar Parede','Muralha de Pedra']}},
  pantano:{name:'Pântano',spells:{3:['Escuridão','Flecha Ácida de Melf'],5:['Andar sobre as Águas','Nuvem Fétida'],7:['Liberdade de Movimento','Localizar Criatura'],9:['Praga de Insetos','Vidência']}},
  subterraneo:{name:'Subterrâneo',spells:{3:['Escalar como Aranha','Teia'],5:['Forma Gasosa','Nuvem Fétida'],7:['Invisibilidade Maior','Moldar Pedra'],9:['Névoa Mortal','Praga de Insetos']}}}}},
monge:{'mao-aberta':{name:'Caminho da Mão Aberta',desc:'Golpes que derrubam, empurram e calam.',
 features:{3:[['Técnica da Mão Aberta','Ao acertar na Rajada de Golpes: derruba (resist. DES), empurra 4,5 m (resist. FOR) ou tira a reação do alvo.']],
 6:[['Integridade Corporal','Ação: cura 3× nível PV, 1×/descanso longo.']],
 11:[['Tranquilidade','No fim do descanso longo, ganha efeito de Santuário até atacar/conjurar (CD 8 + prof. + SAB).']],
 17:[['Palma Vibrante','3 ki ao acertar desarmado: vibração que pode derrubar a 0 PV (resist. CON p/ 10d10 necrótico).']]}}},
paladino:{devocao:{name:'Juramento de Devoção',desc:'Cavaleiro da luz, honra e proteção.',
 features:{3:[['Magias do Juramento','Magias do juramento entram na ficha e não contam no limite de preparadas.'],
  ['Canalizar: Arma Sagrada','Ação: por 1 min, soma mod. CAR nos ataques com a arma e ela brilha.'],
  ['Canalizar: Expulsar o Ímpio','Ação: ínfero/morto-vivo a 9 m resiste (SAB) ou fica amedrontado e afastado por 1 min.']],
 7:[['Aura de Devoção','Você e aliados a 3 m não podem ficar enfeitiçados (9 m no 18).']],
 15:[['Pureza de Espírito','Sempre sob efeito de Proteção contra o Bem e o Mal.']],
 20:[['Halo Sagrado','Ação: por 1 min, luz solar a 9 m; ínfero/morto-vivo que começa o turno nela sofre 10 radiante e tem desvantagem contra você.']]},
 grantedSpells:{3:['Proteção contra o Bem e o Mal','Santuário'],5:['Restauração Menor','Zona da Verdade'],
  9:['Farol da Esperança','Dissipar Magia'],13:['Liberdade de Movimento','Guardião da Fé'],
  17:['Comunhão','Coluna de Chamas']}}},
patrulheiro:{cacador:{name:'Caçador',desc:'Especialista em derrubar a presa certa.',
 features:{3:[['Presa do Caçador','Escolhe: Matador de Colossos (+1d8 em alvo ferido), Matador de Gigantes (reação contra criatura Grande+) ou Quebrador de Hordas (ataque extra em outra criatura a 1,5 m da primeira).']],
 7:[['Táticas Defensivas','Escolhe: Fuga da Horda, Defesa contra Múltiplos Ataques ou Vontade de Aço.']],
 11:[['Ataque Múltiplo','Escolhe: Saraivada (tiros numa área de 3 m) ou Ataque Giratório (corpo a corpo em todos a 1,5 m).']],
 15:[['Defesa do Caçador Superior','Escolhe: Evasão, Resistência contra a Maré ou Esquiva Sobrenatural.']]}}},
feiticeiro:{draconica:{name:'Linhagem Dracônica',desc:'Sangue de dragão: escamas, PV extra e afinidade elemental.',
 features:{1:[['Ancestral Dracônico','Escolhe o tipo de dragão (dano associado); dobra proficiência em testes sociais com dragões e fala Dracônico.'],
  ['Resiliência Dracônica','PV máximo +1 por nível (automático) e, sem armadura, CA = 13 + DES.']],
 6:[['Afinidade Elemental','Soma mod. CAR a uma rolagem de dano do tipo do dragão; 1 ponto p/ resistência a esse dano por 1 hora.']],
 14:[['Asas de Dragão','Ação bônus: asas espectrais e voo igual ao deslocamento (sem armadura que impeça).']],
 18:[['Presença Dracônica','5 pontos: aura de 18 m de admiração ou medo por 1 min (resist. SAB).']]}}},
bruxo:{infero:{name:'O Ínfero',desc:'Pacto com um senhor dos Nove Infernos.',
 features:{1:[['Bênção do Ínfero','Ao derrubar criatura hostil a 0 PV, ganha PV temporário = mod. CAR + nível (automático no VTT).'],
  ['Magias do Patrono','Magias do patrono entram na ficha conforme o nível.']],
 6:[['Sorte do Próprio Ínfero','1×/descanso curto: soma 1d10 num teste ou resistência.']],
 10:[['Resistência Ínfera','Após descanso, escolhe um tipo de dano p/ ter resistência até o próximo descanso.']],
 14:[['Lançar no Inferno','1×/descanso longo, ao acertar: alvo some p/ os Infernos e volta sofrendo 10d10 psíquico.']]},
 grantedSpells:{1:['Mãos Flamejantes','Comando'],3:['Cegueira/Surdez','Raio Ardente'],
  5:['Bola de Fogo','Nuvem Fétida'],7:['Escudo de Fogo','Muralha de Fogo'],
  9:['Coluna de Chamas','Consagrar']}}}
};
// Subclasses expandidas: todas do Livro do Jogador + extras por livro.
Object.assign(SUBCLASSES.barbaro,{"totem":{"name": "Caminho do Totem do Guerreiro", "desc": "Espírito animal guia: urso, águia ou lobo.", "book": "Livro do Jogador", "features": {"3": [["Buscador Espiritual", "Falar com Animais e Sentido da Besta como rituais."], ["Totem Espiritual", "Escolha urso (resistência a tudo menos psíquico em fúria), águia (inimigos têm desvantagem em oportunidade contra você e Disparada como ação bônus em fúria) ou lobo (aliados têm vantagem corpo a corpo contra inimigos a 1,5 m de você)."]], "6": [["Aspecto da Besta", "Urso: carrega o dobro e vantagem p/ empurrar/puxar/quebrar. Águia: enxerga a 1,5 km e sem desvantagem de penumbra. Lobo: rastreia em passo rápido e furtivo em passo normal."]], "10": [["Andarilho Espiritual", "Comunhão com a Natureza como ritual, pedindo conselho ao espírito."]], "14": [["Sintonia Totêmica", "Urso: inimigos a 1,5 m têm desvantagem contra outros que não você. Águia: voo igual ao deslocamento em fúria. Lobo: ação bônus p/ derrubar criatura Grande ou menor ao acertar."]]}},"ancestral":{"name": "Caminho do Guardião Ancestral", "desc": "Ancestrais protegem você e os aliados.", "book": "Xanathar", "features": {"3": [["Protetores Ancestrais", "Em fúria, o primeiro que você acerta tem desvantagem contra outros e causa metade do dano neles até seu próximo turno."]], "6": [["Escudo Espiritual", "Reação em fúria: reduz dano em aliado a 9 m em 2d6 (3d6 no 10, 4d6 no 14)."]], "10": [["Consultar os Espíritos", "Augúrio ou Clarividência 1×/descanso, sem componentes materiais."]], "14": [["Ancestrais Vingativos", "Dano reduzido pelo Escudo Espiritual volta ao atacante como dano de força."]]}}});
Object.assign(SUBCLASSES.bardo,{"bravura":{"name": "Colégio da Bravura", "desc": "Bardo de guerra: inspira no meio da luta.", "book": "Livro do Jogador", "features": {"3": [["Proficiências Bônus", "Armadura média, escudos e armas marciais."], ["Inspiração em Combate", "Quem tem seu dado de inspiração soma na CA contra um ataque ou no dano de um acerto."]], "6": [["Ataque Extra", "Ataca 2 vezes com a ação Atacar."]], "14": [["Magia de Batalha", "Ao conjurar magia de bardo com a ação, ataque com arma como ação bônus."]]}}});
Object.assign(SUBCLASSES.bruxo,{"arquifada":{"name": "A Arquifada", "desc": "Patrono feérico: charme e ilusão.", "book": "Livro do Jogador", "features": {"1": [["Presença Feérica", "Ação: criaturas a 3 m resistem (SAB) ou ficam enfeitiçadas/amedrontadas até o fim do seu próximo turno, 1×/descanso (recurso)."], ["Magias do Patrono", "Magias do patrono entram na ficha conforme o nível."]], "6": [["Névoa de Fuga", "Reação ao sofrer dano: invisível e teleporta até 18 m, 1×/descanso."]], "10": [["Defesas Sedutoras", "Imune a enfeitiçado; reação devolve a tentativa de charme."]], "14": [["Delírio Sombrio", "Ação: criatura a 18 m resiste (SAB) ou fica enfeitiçada/amedrontada num labirinto ilusório por 1 min, 1×/descanso."]]}, "grantedSpells": {"1": ["Fogo das Fadas", "Sono"], "3": ["Acalmar Emoções", "Força Fantasmagórica"], "5": ["Piscar", "Crescer Plantas"], "7": ["Dominar Fera", "Invisibilidade Maior"], "9": ["Dominar Pessoa", "Aparência"]}},"grande-antigo":{"name": "O Grande Antigo", "desc": "Patrono cósmico: mente e segredos.", "book": "Livro do Jogador", "features": {"1": [["Mente Desperta", "Telepatia a 9 m com criatura que você vê."], ["Magias do Patrono", "Magias do patrono entram na ficha conforme o nível."]], "6": [["Proteção Entrópica", "Reação: desvantagem num ataque contra você; se errar, seu próximo ataque contra ele tem vantagem, 1×/descanso."]], "10": [["Escudo Mental", "Pensamentos ilegíveis; resistência a dano psíquico e quem causa esse dano em você sofre o mesmo."]], "14": [["Criar Servo", "Ação: incapacitado vira servo enfeitiçado seu até você usar de novo."]]}, "grantedSpells": {"1": ["Sussurros Dissonantes", "Risada Histérica de Tasha"], "3": ["Detectar Pensamentos", "Força Fantasmagórica"], "5": ["Clarividência", "Enviar Mensagem"], "7": ["Dominar Fera", "Tentáculos Negros de Evard"], "9": ["Dominar Pessoa", "Telecinese"]}},"hexblade":{"name": "A Lâmina Maldita (Hexblade)", "desc": "Patrono da arma sombria: duelo e maldição.", "book": "Xanathar", "features": {"1": [["Maldição da Lâmina Maldita", "Ação bônus: amaldiçoa criatura a 9 m por 1 min — +proficiência no dano contra ela, crítico no 19–20 e cura ao derrubá-la, 1×/descanso (recurso)."], ["Guerreiro Hexblade", "Armadura média, escudos e armas marciais; ataca com CAR usando arma de uma mão (ou a do pacto)."], ["Magias do Patrono", "Magias do patrono entram na ficha conforme o nível."]], "6": [["Espectro Amaldiçoado", "Ao derrubar humanoide amaldiçoado, o espírito dele luta por você até o descanso longo."]], "10": [["Armadura de Maldições", "Alvo amaldiçoado tem 50% de chance de errar você (d6: 4+ erra)."]], "14": [["Mestre das Maldições", "Ao derrubar o amaldiçoado, transfere a maldição a outra criatura a 9 m sem gastar uso."]]}, "grantedSpells": {"1": ["Escudo Arcano", "Marca da Punição"], "3": ["Borrar", "Arma Mágica"], "5": ["Piscar", "Proteção contra Energia"], "7": ["Assassino Fantasmagórico", "Escudo de Fogo"], "9": ["Cone de Frio", "Banimento"]}}});
Object.assign(SUBCLASSES.clerigo,{"luz":{"name": "Domínio da Luz", "desc": "Fogo e clarão contra a escuridão.", "book": "Livro do Jogador", "features": {"1": [["Truque Bônus", "Aprende o truque Luz (entra na ficha)."], ["Clarão Protetor", "Reação: desvantagem num ataque contra você ou aliado a 9 m, usos = mod. SAB/dia."]], "2": [["Canalizar: Radiança do Amanhecer", "Ação: dissipa escuridão mágica a 9 m e causa 2d10 + nível radiante em hostis (resist. CON p/ metade)."]], "6": [["Clarão Aprimorado", "O Clarão Protetor também protege aliados."]], "8": [["Conjuração Potente", "Soma mod. SAB ao dano de truques de clérigo."]], "17": [["Coroa de Luz", "Ação: aura de luz solar a 18 m por 1 min; inimigos nela têm desvantagem contra fogo/radiante."]]}, "grantedSpells": {"1": ["Fogo das Fadas", "Mãos Flamejantes"], "3": ["Esfera Flamejante", "Raio Ardente"], "5": ["Luz do Dia", "Bola de Fogo"], "7": ["Guardião da Fé", "Muralha de Fogo"], "9": ["Coluna de Chamas", "Vidência"]}},"tempestade":{"name": "Domínio da Tempestade", "desc": "Raio, trovão e mar revolto.", "book": "Livro do Jogador", "features": {"1": [["Proficiências Bônus", "Armas marciais e armadura pesada."], ["Ira da Tempestade", "Reação ao ser acertado corpo a corpo: 2d8 elétrico ou trovejante no atacante, usos = mod. SAB/dia."]], "2": [["Canalizar: Ira Destrutiva", "Ao rolar dano elétrico/trovejante, pode usar o dano máximo em vez de rolar."]], "6": [["Golpe Relâmpago", "Dano elétrico seu empurra criatura Grande ou menor 3 m."]], "8": [["Golpe Divino", "1×/turno, acerto com arma soma 1d8 trovejante (2d8 no 14)."]], "17": [["Filho da Tempestade", "Voo igual ao deslocamento ao ar livre."]]}, "grantedSpells": {"1": ["Névoa Obscurecente", "Onda Trovejante"], "3": ["Lufada de Vento", "Estilhaçar"], "5": ["Chamar Relâmpagos", "Tempestade de Granizo"], "7": ["Controlar Água", "Tempestade de Gelo"], "9": ["Praga de Insetos", "Tempestade de Fogo"]}},"natureza":{"name": "Domínio da Natureza", "desc": "Guardião do mundo selvagem.", "book": "Livro do Jogador", "features": {"1": [["Acólito da Natureza", "1 truque de druida e proficiência numa perícia da natureza (Adestrar Animais, Natureza ou Sobrevivência)."], ["Proficiência Bônus", "Armadura pesada."]], "2": [["Canalizar: Enfeitiçar Animais e Plantas", "Ação: feras/plantas a 9 m resistem (SAB) ou ficam enfeitiçadas por 1 min."]], "6": [["Amortecer Elementos", "Reação: resistência a um dano elemental sofrido por você ou aliado a 9 m."]], "8": [["Golpe Divino", "1×/turno, acerto com arma soma 1d8 de frio, fogo ou elétrico (2d8 no 14)."]], "17": [["Mestre da Natureza", "Comanda criaturas enfeitiçadas pelo seu Canalizar."]]}, "grantedSpells": {"1": ["Amizade Animal", "Falar com Animais"], "3": ["Pele de Árvore", "Crescimento de Espinhos"], "5": ["Crescer Plantas", "Muralha de Vento"], "7": ["Dominar Fera", "Vinha Agarradora"], "9": ["Praga de Insetos", "Passo de Árvore"]}},"conhecimento":{"name": "Domínio do Conhecimento", "desc": "Segredos, línguas e leitura de mentes.", "book": "Livro do Jogador", "features": {"1": [["Bênçãos do Conhecimento", "2 idiomas e proficiência dobrada em 2 perícias de conhecimento (Arcanismo, História, Natureza ou Religião)."]], "2": [["Canalizar: Conhecimento das Eras", "Ação: proficiência numa perícia/ferramenta por 10 min."]], "6": [["Canalizar: Ler Pensamentos", "Ação: lê a mente de criatura a 18 m e pode conjurar Sugestão nela."]], "8": [["Conjuração Potente", "Soma mod. SAB ao dano de truques de clérigo."]], "17": [["Visões do Passado", "Meditação revela eventos/objetos do passado recente do lugar."]]}, "grantedSpells": {"1": ["Comando", "Identificação"], "3": ["Augúrio", "Sugestão"], "5": ["Indetectável", "Falar com Mortos"], "7": ["Olho Arcano", "Confusão"], "9": ["Conhecimento Lendário", "Vidência"]}},"trapaca":{"name": "Domínio da Trapaça", "desc": "Ilusão, disfarce e veneno.", "book": "Livro do Jogador", "features": {"1": [["Bênção do Trapaceiro", "Ação: aliado tocado tem vantagem em Furtividade por 1 hora."]], "2": [["Canalizar: Invocar Duplicata", "Ação: ilusão perfeita sua a 9 m por 1 min; conjura a partir dela e ganha vantagem corpo a corpo com ela ao lado do alvo."]], "6": [["Canalizar: Manto de Sombras", "Ação: invisível até o fim do próximo turno (ou atacar/conjurar)."]], "8": [["Golpe Divino", "1×/turno, acerto com arma soma 1d8 de veneno (2d8 no 14)."]], "17": [["Duplicata Aprimorada", "Invoca até 4 duplicatas de uma vez."]]}, "grantedSpells": {"1": ["Enfeitiçar Pessoa", "Disfarce"], "3": ["Imagem Espelhada", "Passos sem Pegadas"], "5": ["Piscar", "Dissipar Magia"], "7": ["Porta Dimensional", "Polimorfia"], "9": ["Dominar Pessoa", "Modificar Memória"]}},"guerra":{"name": "Domínio da Guerra", "desc": "Sacerdote de batalha.", "book": "Livro do Jogador", "features": {"1": [["Proficiências Bônus", "Armas marciais e armadura pesada."], ["Sacerdote da Guerra", "Ação bônus p/ ataque com arma extra, usos = mod. SAB/dia."]], "2": [["Canalizar: Ataque Guiado", "+10 numa jogada de ataque sua, depois de ver a rolagem."]], "6": [["Canalizar: Bênção do Deus da Guerra", "Reação: +10 num ataque de aliado a 9 m."]], "8": [["Golpe Divino", "1×/turno, acerto com arma soma 1d8 do tipo da arma (2d8 no 14)."]], "17": [["Avatar da Batalha", "Resistência a dano contundente/cortante/perfurante não mágico."]]}, "grantedSpells": {"1": ["Favor Divino", "Escudo da Fé"], "3": ["Arma Mágica", "Arma Espiritual"], "5": ["Espíritos Guardiões", "Proteção contra Energia"], "7": ["Liberdade de Movimento", "Pele de Pedra"], "9": ["Coluna de Chamas", "Imobilizar Monstro"]}},"forja":{"name": "Domínio da Forja", "desc": "Fogo da forja e aço abençoado.", "book": "Xanathar", "features": {"1": [["Proficiências Bônus", "Armadura pesada e ferramentas de ferreiro."], ["Bênção da Forja", "Descanso longo: uma arma/armadura vira +1 mágica até o próximo descanso."]], "2": [["Canalizar: Bênção do Artesão", "Ritual de 1 hora cria item de metal de até 100 po."]], "6": [["Alma da Forja", "Resistência a fogo; +1 na CA usando armadura pesada."]], "8": [["Golpe Divino", "1×/turno, acerto com arma soma 1d8 de fogo (2d8 no 14)."]], "17": [["Santo da Forja e do Fogo", "Imune a fogo; resistência a dano físico não mágico de armadura pesada."]]}, "grantedSpells": {"1": ["Identificação", "Marca da Punição"], "3": ["Metal Escaldante", "Arma Mágica"], "5": ["Proteção contra Energia", "Farol da Esperança"], "7": ["Fabricar", "Muralha de Fogo"], "9": ["Animar Objetos", "Criação"]}},"tumulo":{"name": "Domínio do Túmulo", "desc": "Guardião da fronteira entre vida e morte.", "book": "Xanathar", "features": {"1": [["Círculo da Mortalidade", "Truques de dano em alvo com 0 PV causam dano máximo; Estabilizar como ação bônus a 9 m."], ["Olhos do Túmulo", "Sente mortos-vivos a 18 m, usos = mod. SAB/dia."]], "2": [["Canalizar: Caminho para o Túmulo", "Ação: criatura a 9 m fica vulnerável ao próximo dano que sofrer."]], "6": [["Sentinela da Porta da Morte", "Reação: crítico contra você ou aliado a 9 m vira acerto normal, usos = mod. SAB/dia."]], "8": [["Conjuração Potente", "Soma mod. SAB ao dano de truques de clérigo."]], "17": [["Guardião das Almas", "Ao morrer criatura a 18 m, você ou aliado recupera PV = nível."]]}, "grantedSpells": {"1": ["Vida Falsa", "Raio da Doença"], "3": ["Repouso Tranquilo", "Raio do Enfraquecimento"], "5": ["Revivificar", "Falar com Mortos"], "7": ["Praga", "Proteção contra a Morte"], "9": ["Reviver os Mortos", "Consagrar"]}}});
Object.assign(SUBCLASSES.druida,{"lua":{"name": "Círculo da Lua", "desc": "Forma Selvagem de combate.", "book": "Livro do Jogador", "features": {"2": [["Forma Selvagem de Combate", "Transforma como ação bônus; formas de ND 1 e, do nível 6, ND = nível/3. Gasta espaço p/ curar 1d8/nível na forma."]], "6": [["Ataques Primordiais", "Ataques da forma contam como mágicos."]], "10": [["Forma Elemental", "Gasta 2 usos p/ virar elemental do ar, terra, fogo ou água."]], "14": [["Mil Formas", "Alterar-se à vontade."]]}}});
Object.assign(SUBCLASSES.feiticeiro,{"selvagem":{"name": "Magia Selvagem", "desc": "Magia instável e sorte caótica.", "book": "Livro do Jogador", "features": {"1": [["Surto de Magia Selvagem", "Ao conjurar, o mestre pode pedir d20: no 1, rola na tabela de surto."], ["Marés do Caos", "Vantagem num ataque/teste/resistência, 1×/descanso longo (recarrega com surto)."]], "6": [["Dobrar a Sorte", "Reação + 2 pontos: soma/subtrai 1d4 de rolagem de criatura visível."]], "14": [["Caos Controlado", "No surto, rola 2 vezes na tabela e escolhe."]], "18": [["Bombardeio de Magia", "Dano máximo num dado de magia pode rolar dado extra, 1×/turno."]]}},"alma-divina":{"name": "Alma Divina", "desc": "Sangue celestial: cura e luz.", "book": "Xanathar", "features": {"1": [["Magia Divina", "Aprende magias da lista de clérigo; ganha Curar Ferimentos (ou outra se já tiver)."], ["Favorecido pelos Deuses", "+2d4 num ataque/resistência falho, 1×/descanso."]], "6": [["Cura Empoderada", "1 ponto: rerola dados de cura de aliado a 1,5 m."]], "14": [["Asas de Outro Mundo", "Ação bônus: voo de 9 m (15 m se aasimar)."]], "18": [["Recuperação Sobrenatural", "Ação bônus com metade dos PV ou menos: cura metade do máximo, 1×/descanso longo."]]}, "grantedSpells": {"1": ["Curar Ferimentos"]}}});
Object.assign(SUBCLASSES.guerreiro,{"mestre-batalha":{"name": "Mestre de Batalha", "desc": "Manobras e dados de superioridade.", "book": "Livro do Jogador", "features": {"3": [["Superioridade em Combate", "4 dados de superioridade d8 (5 no 7, 6 no 15; d10 no 10, d12 no 18) e 3 manobras à escolha (recurso na ficha)."], ["Estudante da Guerra", "Proficiência numa ferramenta de artesão."]], "7": [["Conheça seu Inimigo", "1 min observando revela se o alvo é superior/igual/inferior em atributos e PV."]], "10": [["Superioridade Aprimorada", "Dados de superioridade viram d10; +2 manobras."]], "15": [["Implacável", "Ao rolar iniciativa sem dados, recupera 1 dado; +2 manobras."]], "18": [["Dados d12", "Dados de superioridade viram d12."]]}},"cavaleiro-arcano":{"name": "Cavaleiro Arcano", "desc": "Espada e magia de mago (abjuração/evocação).", "book": "Livro do Jogador", "features": {"3": [["Conjuração", "Magia de INT da lista de mago, foco em abjuração/evocação; espaços de conjurador de um terço."], ["Vínculo com Arma", "Ritual liga até 2 armas: não pode ser desarmado delas e invoca como ação bônus."]], "7": [["Magia de Guerra", "Truque com a ação libera ataque com arma como ação bônus."]], "10": [["Golpe Místico", "Acerto com arma dá desvantagem na próxima resistência contra sua magia."]], "15": [["Investida Arcana", "Ao usar Surto de Ação, teleporta até 9 m."]], "18": [["Magia de Guerra Aprimorada", "Magia com a ação libera ataque com arma como ação bônus."]]}},"samurai":{"name": "Samurai", "desc": "Espírito lutador e presença nobre.", "book": "Xanathar", "features": {"3": [["Espírito Lutador", "Ação bônus: PV temporário e vantagem nos ataques do turno, 3×/descanso longo (recurso)."]], "7": [["Cortesão Elegante", "Proficiência em SAB nas resistências (ou INT/CAR se já tiver) e Persuasão reforçada."]], "10": [["Espírito Incansável", "Ao rolar iniciativa sem Espírito Lutador, recupera 1 uso."]], "15": [["Golpe Rápido", "Com vantagem e sem usar, troca por ataque extra no mesmo alvo."]], "18": [["Força Antes da Morte", "Ao cair a 0 PV, ganha um turno extra antes de cair, 1×/descanso longo."]]}}});
Object.assign(SUBCLASSES.ladino,{"assassino":{"name": "Assassino", "desc": "Morte no primeiro golpe.", "book": "Livro do Jogador", "features": {"3": [["Proficiências Bônus", "Kit de disfarce e kit de venenos."], ["Assassinar", "Vantagem contra quem não agiu no combate; acerto em alvo surpreso é crítico."]], "9": [["Especialista em Infiltração", "Cria identidade falsa convincente com 7 dias e 25 po."]], "13": [["Impostor", "Imita fala, escrita e comportamento após 3 horas observando."]], "17": [["Golpe Mortal", "Acerto em alvo surpreso: resistência de CON ou dano dobrado."]]}},"trapaceiro-arcano":{"name": "Trapaceiro Arcano", "desc": "Magia de mago (encantamento/ilusão) e mãos mágicas.", "book": "Livro do Jogador", "features": {"3": [["Conjuração", "Magia de INT da lista de mago, foco em encantamento/ilusão; espaços de um terço. Mãos Mágicas invisível e ladina."]], "9": [["Emboscada Mágica", "Escondido do alvo, ele tem desvantagem na resistência contra sua magia."]], "13": [["Trapaceiro Versátil", "Ação bônus com Mãos Mágicas dá vantagem em ataques contra criatura perto dela."]], "17": [["Ladrão de Magias", "Reação: aprende a magia que tentaram conjurar em você, 1×/descanso longo."]]}},"batedor":{"name": "Batedor (Scout)", "desc": "Explorador ágil e preciso.", "book": "Xanathar", "features": {"3": [["Escaramuçador", "Reação: move metade do deslocamento quando inimigo termina o turno a 1,5 m."], ["Sobrevivente", "Especialização em Natureza e Sobrevivência."]], "9": [["Movimento Superior", "+3 m de deslocamento (e natação/escalada se já tiver)."]], "13": [["Emboscador", "Vantagem na iniciativa; primeiro alvo que você acerta vira alvo fácil p/ aliados."]], "17": [["Golpe Súbito", "Ação bônus p/ ataque extra; Ataque Furtivo pode aplicar de novo em outro alvo."]]}}});
Object.assign(SUBCLASSES.mago,{"abjuracao":{"name": "Escola de Abjuração", "desc": "Proteção e negação de magia.", "book": "Livro do Jogador", "features": {"2": [["Abjurador Aprendiz", "Copiar magia de abjuração custa metade."], ["Proteção Arcana", "Ao conjurar abjuração, escudo com PV = 2× nível + INT absorve dano (recurso)."]], "6": [["Proteção Projetada", "Reação: seu escudo absorve dano de aliado a 9 m."]], "10": [["Abjuração Aprimorada", "Soma proficiência em testes p/ dissipar/contramágica."]], "14": [["Resistência a Magia", "Vantagem em resistências contra magias e resistência ao dano delas."]]}},"adivinhacao":{"name": "Escola de Adivinhação", "desc": "Presságios e visão do futuro.", "book": "Livro do Jogador", "features": {"2": [["Adivinhador Aprendiz", "Copiar magia de adivinhação custa metade."], ["Presságio", "Após descanso longo, rola 2d20 (3 no 14) e substitui rolagens por eles (recurso)."]], "6": [["Adivinhação Especializada", "Conjurar adivinhação devolve um espaço menor."]], "10": [["Terceiro Olho", "Ação: visão no escuro 18 m, ver etéreo, ler idiomas ou ver invisível até descanso."]], "14": [["Presságio Maior", "Rola 3 dados de presságio."]]}},"conjuracao":{"name": "Escola de Conjuração", "desc": "Invocar e teleportar.", "book": "Livro do Jogador", "features": {"2": [["Conjurador Aprendiz", "Copiar magia de conjuração custa metade."], ["Conjuração Menor", "Ação: cria objeto inanimado simples por 1 hora."]], "6": [["Transposição Benigna", "Ação: teleporta até 9 m ou troca de lugar com aliado, 1×/descanso."]], "10": [["Conjuração Concentrada", "Dano não quebra concentração em magia de conjuração."]], "14": [["Invocações Duráveis", "Criaturas invocadas ganham 30 PV temporários."]]}},"encantamento":{"name": "Escola de Encantamento", "desc": "Charme e controle mental.", "book": "Livro do Jogador", "features": {"2": [["Encantador Aprendiz", "Copiar magia de encantamento custa metade."], ["Olhar Hipnótico", "Ação: criatura a 1,5 m resiste (SAB) ou fica incapacitada e sem deslocamento enquanto você mantém."]], "6": [["Encanto Instintivo", "Reação: desvia ataque para outra criatura, 1×/descanso."]], "10": [["Encantamento Dividido", "Magia de encantamento de alvo único atinge 2 alvos."]], "14": [["Memórias Alteradas", "Alvo enfeitiçado esquece o encanto; pode apagar horas de memória."]]}},"ilusao":{"name": "Escola de Ilusão", "desc": "Enganar os sentidos.", "book": "Livro do Jogador", "features": {"2": [["Ilusionista Aprendiz", "Copiar magia de ilusão custa metade."], ["Ilusão Menor Aprimorada", "Ilusão Menor com som e imagem juntos."]], "6": [["Ilusões Moldáveis", "Ação: muda a natureza de ilusão sua ainda ativa."]], "10": [["Eu Ilusório", "Reação: ilusão sua recebe um ataque no seu lugar, 1×/descanso."]], "14": [["Realidade Ilusória", "Ação bônus: um objeto de ilusão vira real por 1 min."]]}},"necromancia":{"name": "Escola de Necromancia", "desc": "Morte, mortos-vivos e dreno.", "book": "Livro do Jogador", "features": {"2": [["Necromante Aprendiz", "Copiar magia de necromancia custa metade."], ["Colheita Sombria", "Ao matar com magia, recupera PV = 2× nível da magia (3× se necromancia), 1×/turno."]], "6": [["Servos Mortos-Vivos", "Animar Mortos cria um zumbi/esqueleto extra, mais fortes."]], "10": [["Acostumado à Morte", "Resistência a dano necrótico; PV máximo não reduz."]], "14": [["Comandar Mortos-Vivos", "Ação: morto-vivo a 18 m resiste (CAR) ou obedece você."]]}},"transmutacao":{"name": "Escola de Transmutação", "desc": "Mudar matéria e forma.", "book": "Livro do Jogador", "features": {"2": [["Transmutador Aprendiz", "Copiar magia de transmutação custa metade."], ["Alquimia Menor", "Muda material comum em outro por 1 hora."]], "6": [["Pedra do Transmutador", "Pedra que dá visão no escuro, +3 m, proficiência em CON ou resistência elemental a quem carrega."]], "10": [["Metamorfo", "Polimorfia em si mesmo 1×/descanso, sem espaço, só fera ND 1 ou menor."]], "14": [["Mestre Transmutador", "Gasta a pedra p/ transmutação maior: reviver, juventude ou Pedra Filosofal."]]}}});
Object.assign(SUBCLASSES.monge,{"sombra":{"name": "Caminho da Sombra", "desc": "Ninja: trevas, silêncio e teleporte.", "book": "Livro do Jogador", "features": {"3": [["Artes das Sombras", "2 ki: Escuridão, Visão no Escuro, Passos sem Pegadas ou Silêncio; Prestidigitação menor grátis."]], "6": [["Passo das Sombras", "Ação bônus: teleporta até 18 m entre sombras/escuridão e ganha vantagem no próximo ataque."]], "11": [["Manto de Sombras", "Ação: invisível na penumbra/escuridão até atacar/conjurar."]], "17": [["Oportunista", "Reação: ataque corpo a corpo em criatura acertada por aliado a 1,5 m."]]}},"quatro-elementos":{"name": "Caminho dos Quatro Elementos", "desc": "Disciplinas elementais com ki.", "book": "Livro do Jogador", "features": {"3": [["Discípulo dos Elementos", "Aprende Sintonia Elemental e 1 disciplina (ex.: Punho de Fogo, Chicote de Água, Garra do Vento); mais nos níveis 6, 11 e 17. Magias elementais gastam ki = nível + 1."]], "6": [["Disciplina Elemental", "Aprende mais 1 disciplina."]], "11": [["Disciplina Elemental", "Aprende mais 1 disciplina."]], "17": [["Disciplina Elemental", "Aprende mais 1 disciplina."]]}}});
Object.assign(SUBCLASSES.paladino,{"ancioes":{"name": "Juramento dos Anciões", "desc": "Guardião da luz e da natureza.", "book": "Livro do Jogador", "features": {"3": [["Magias do Juramento", "Magias do juramento entram na ficha."], ["Canalizar: Ira da Natureza", "Ação: vinhas prendem criatura a 3 m (resist. FOR/DES) por 1 min."], ["Canalizar: Expulsar os Infiéis", "Ação: fadas/ínferos a 9 m resistem (SAB) ou fogem amedrontados."]], "7": [["Aura de Proteção", "Você e aliados a 3 m têm resistência a dano de magias (9 m no 18)."]], "15": [["Sentinela Imortal", "Ao cair a 0 PV, fica com 1 e recupera PV = 3× nível, 1×/descanso longo; sem penalidade de idade."]], "20": [["Campeão Ancestral", "Ação: por 1 min, regenera 10 PV/turno, magias de paladino como ação bônus e desvantagem inimiga nas suas magias."]]}, "grantedSpells": {"3": ["Enredar", "Falar com Animais"], "5": ["Raio Lunar", "Passo Nebuloso"], "9": ["Crescer Plantas", "Proteção contra Energia"], "13": ["Tempestade de Gelo", "Pele de Pedra"], "17": ["Comunhão com a Natureza", "Passo de Árvore"]}},"vinganca":{"name": "Juramento de Vingança", "desc": "Caçador implacável do mal maior.", "book": "Livro do Jogador", "features": {"3": [["Magias do Juramento", "Magias do juramento entram na ficha."], ["Canalizar: Abjurar Inimigo", "Ação: criatura a 18 m resiste (SAB) ou fica amedrontada e sem deslocamento por 1 min."], ["Canalizar: Voto de Inimizade", "Ação bônus: vantagem nos ataques contra uma criatura a 3 m por 1 min."]], "7": [["Vingador Implacável", "Ao acertar ataque de oportunidade, move metade do deslocamento sem provocar."]], "15": [["Alma de Vingança", "Reação: ataque corpo a corpo no alvo do Voto quando ele ataca."]], "20": [["Anjo Vingador", "Ação: por 1 hora, voo 18 m e aura de medo a 9 m."]]}, "grantedSpells": {"3": ["Perdição", "Marca do Caçador"], "5": ["Paralisar Pessoa", "Passo Nebuloso"], "9": ["Aceleração", "Proteção contra Energia"], "13": ["Banimento", "Porta Dimensional"], "17": ["Imobilizar Monstro", "Vidência"]}}});
Object.assign(SUBCLASSES.patrulheiro,{"mestre-feras":{"name": "Mestre das Feras", "desc": "Companheiro animal que luta ao seu lado.", "book": "Livro do Jogador", "features": {"3": [["Companheiro do Patrulheiro", "Fera ND 1/4 ou menor (escolha na subida/criação: entra token + ficha). Soma sua proficiência em CA, ataques, dano, resistências e perícias dela; PV dela = 4× seu nível se maior. Age no seu turno com sua ação/comando."]], "7": [["Treinamento Excepcional", "Companheiro usa ação bônus p/ Disparada, Desengajar, Ajudar ou Esquiva; ataques dele contam como mágicos."]], "11": [["Fúria da Besta", "Companheiro ataca 2 vezes quando você manda atacar."]], "15": [["Compartilhar Magias", "Magia em você também afeta o companheiro a 9 m."]]}}});
// Subclasses que faltavam (Xanathar/Tasha/SCAG/Fizban/Bigby) —
// cada uma com características por nível; magias concedidas entram
// na ficha (grantedSpells); o resto segue o selo 📖/✅ da ficha.
Object.assign(SUBCLASSES.barbaro,{"zelote":{"name":"Caminho do Zelote","desc":"Guerreiro divino: fúria sagrada.","book":"Xanathar","features":{"3":[["Fúria Divina","Em fúria, o primeiro acerto corpo a corpo do turno soma 1d6 + metade do nível de dano radiante ou necrótico (escolhe ao pegar o caminho)."],["Guerreiro dos Deuses","Se uma magia te reviver sem custo material, ela funciona em você mesmo assim (mestre conduz)."]],"6":[["Foco Fanático","1×/fúria: rerrola uma resistência falha."]],"10":[["Presença Zelosa","Grito de guerra: aliados a 18 m têm vantagem em ataques/resistências por 1 min, 1×/descanso longo."]],"14":[["Fúria Além da Morte","Em fúria, cair a 0 PV não te deixa inconsciente; morre só se a fúria acabar com 0 PV (após 3 falhas)."]]}},"arauto-tempestade":{"name":"Caminho do Arauto da Tempestade","desc":"Aura de tempestade: deserto, mar ou tundra.","book":"Xanathar","features":{"3":[["Aura da Tempestade","Em fúria, aura de 3 m com efeito do ambiente escolhido (fogo, relâmpago ou frio) em quem estiver nela. Troca de ambiente a cada nível."]],"6":[["Alma da Tempestade","Resistência ao dano do seu ambiente e efeito extra (ex.: nadar/respirar no mar, imune a frio extremo na tundra)."]],"10":[["Fúria Blindada","Sua aura concede a resistência do ambiente aos aliados dentro dela."]],"14":[["Tempestade Retaliadora","Reação ao ser acertado corpo a corpo: o atacante sofre o dano da sua aura (resistência de DES p/ metade)."]]}},"fera":{"name":"Caminho da Fera","desc":"Sangue bestial: garras, presas e cauda.","book":"Tasha","features":{"3":[["Forma da Fera","Ao entrar em fúria, manifesta arma natural: mordida (1d8), garras (1d6, ataque extra) ou cauda (1d8, alcance, reação defensiva)."],["Instinto Bestial","Proficiência numa perícia de sobrevivência/atletismo etc. (escolha com o mestre)."]],"6":[["Alma Bestial","Armas naturais mágicas; escolha bônus: escalada, salto ou natação reforçados."]],"10":[["Fúria Infecciosa","Reação ao acertar com arma natural: aliado próximo ganha fúria menor por 1 rodada."]],"14":[["Chamado da Caçada","Em fúria, aliados a 3 m ganham dano extra e deslocamento; você ganha PV temporário por aliado."]]}}});
Object.assign(SUBCLASSES.bardo,{"eloquencia":{"name":"Colégio da Eloquência","desc":"Palavra que nunca falha.","book":"Tasha","features":{"3":[["Língua de Prata","Em Persuasão/Enganação, d20 menor que 10 conta como 10."],["Palavras Calmantes","Inspiração gasta em aliado pode manter o dado se o teste falhar (uso especial)."]],"6":[["Inspiração Inabalável","Quando um aliado usa sua Inspiração e falha, o dado não se perde."],["Discurso Universal","Quem te ouve por 1 min entende você (e vice-versa em parte), 1×/descanso."]],"14":[["Inspiração Contagiante","Quando um aliado usa sua Inspiração com sucesso, outro aliado ganha um dado, 1×/rodada."]]}},"criacao":{"name":"Colégio da Criação","desc":"A Canção da Criação anima objetos.","book":"Tasha","features":{"3":[["Mote de Potencial","Quem recebe sua Inspiração ganha efeito extra conforme o uso (nota trovejante)."],["Performance da Criação","Ritual de 10 min cria um objeto não mágico temporário."]],"6":[["Item Animado","Anima um objeto Grande ou menor que dança e ataca por você."]],"14":[["Crescendo Criativo","Sua Performance da Criação cria até 5 objetos / tamanho maior."]]}},"espadas":{"name":"Colégio das Espadas","desc":"Duelista acrobata de lâminas.","book":"Xanathar","features":{"3":[["Proficiências Bônus","Armadura média e cimitarras."],["Estilo de Luta","Duelo ou Combate com Duas Armas."],["Floreios de Lâmina","Ao atacar, usa Inspiração p/ floreio (defensivo, cortante ou móvel) somando o dado no dano/efeito."]],"6":[["Ataque Extra","Ataca 2 vezes com a ação Atacar."]],"14":[["Floreio do Mestre","Floreio usa um d6 grátis em vez do dado de Inspiração."]]}},"sussurros":{"name":"Colégio dos Sussurros","desc":"Segredos e medo como armas.","book":"Xanathar","features":{"3":[["Lâminas Psíquicas","Gasta Inspiração ao acertar p/ dano psíquico extra (2d6, cresce com o nível)."],["Palavras de Terror","Conversando 1 min a sós, a criatura fica amedrontada de alguém por 1 hora (resist. SAB)."]],"6":[["Manto de Sussurros","Ao derrubar humanoide, captura a sombra dele: disfarce perfeito por 1 hora."]],"14":[["Conhecimento Sombrio","Lê segredos de criatura enfeitiçada por você."]]}},"glamour":{"name":"Colégio do Glamour","desc":"Beleza feérica que comanda plateias.","book":"Xanathar","features":{"3":[["Manto de Inspiração","Ação bônus gastando Inspiração: aliados ganham PV temporário e se movem sem provocar."],["Presença Cativante","Performance de 1 min enfeitiça quem assiste (resist. SAB)."]],"6":[["Manto de Majestade","Comando como ação bônus por 1 min (concentração)."]],"14":[["Majestade Inabalável","Aparência sobrenatural: ataques contra você têm desvantagem até te acertarem."]]}}});
Object.assign(SUBCLASSES.bruxo,{"genio":{"name":"O Gênio","desc":"Patrono gênio: desejos e o receptáculo.","book":"Tasha","features":{"1":[["Receptáculo do Gênio","Objeto minúsculo vira sua morada extraplanar (descanso dentro dela); dano extra do elemento do seu tipo de gênio 1×/turno."],["Magias do Patrono","Magias do patrono entram na ficha conforme o nível (lista do Djinni/ar abaixo; Efreeti, Dao e Marid trocam com o mestre)."]],"6":[["Dádiva Elemental","Resistência ao dano do seu elemento e voo de 9 m por 10 min ao usar o receptáculo."]],"10":[["Santuário do Receptáculo","Até 5 aliados descansam dentro do receptáculo com você."]],"14":[["Desejo Limitado","Pede um efeito de magia de até 8º nível ao seu patrono, 1× a cada 1d4 descansos longos."]]}, "grantedSpells": {"1": ["Detectar o Bem e o Mal", "Onda Trovejante"], "3": ["Borrar", "Lufada de Vento"], "5": ["Voo", "Línguas"], "7": ["Invisibilidade Maior", "Assassino Fantasmagórico"], "9": ["Criação", "Restauração Maior"]}},"celestial":{"name":"O Celestial","desc":"Patrono de luz: cura e fogo sagrado.","book":"Xanathar","features":{"1":[["Luz Curativa","Reserva de dados de cura (d6 = 1 + nível) p/ curar a até 18 m como ação bônus."],["Truques Bônus","Luz e Chama Sagrada entram na ficha."],["Magias do Patrono","Magias do patrono entram na ficha conforme o nível."]],"6":[["Alma Radiante","Resistência a radiante; soma CAR num dano de fogo/radiante de magia sua."]],"10":[["Resiliência Celestial","Ao recuperar PV com magia/recurso, você e aliados ganham PV temporário."]],"14":[["Luz Queimante","Reação ao ser acertado: explosão radiante cega e fere inimigos a 3 m, 1×/descanso."]]}, "grantedSpells": {"1": ["Curar Ferimentos", "Raio Guiador"], "3": ["Restauração Menor", "Esfera Flamejante"], "5": ["Luz do Dia", "Revivificar"], "7": ["Guardião da Fé", "Muralha de Fogo"], "9": ["Coluna de Chamas", "Restauração Maior"]}},"insondavel":{"name":"O Insondável","desc":"Patrono das profundezas: tentáculo e mar.","book":"Tasha","features":{"1":[["Tentáculo das Profundezas","Ação bônus: tentáculo espectral ataca/derruba a 3 m, usos = proficiência/descanso."],["Dom do Mar","Natação 12 m e respiração anfíbia."],["Magias do Patrono","Magias do patrono entram na ficha conforme o nível."]],"6":[["Bobina Guardiã","Reação: tentáculo reduz dano em você ou aliado."]],"10":[["Garras Agarradoras","Tentáculo agarra e causa dano gélido extra."]],"14":[["Mergulho Abissal","Teleporte aquático em massa a 18 m com explosão gélida, 1×/descanso."]]}, "grantedSpells": {"1": ["Criar ou Destruir Água", "Onda Trovejante"], "3": ["Lufada de Vento", "Silêncio"], "5": ["Tempestade de Granizo", "Respirar na Água"], "7": ["Tentáculos Negros de Evard", "Controlar Água"], "9": ["Olho Maligno", "Cone de Frio"]}}});
Object.assign(SUBCLASSES.clerigo,{"crepusculo":{"name":"Domínio do Crepúsculo","desc":"Proteção na penumbra.","book":"Tasha","features":{"1":[["Olhos da Noite","Visão no escuro de 90 m (compartilhável por 1 hora)."],["Vigília Abençoada","Vantagem na iniciativa p/ você ou aliado tocado."]],"2":[["Canalizar: Santuário do Crepúsculo","Aura de 9 m que dá PV temporário ou encerra medo/charme a cada turno."]],"6":[["Passos da Noite","Voo igual ao deslocamento em penumbra/escuridão como ação bônus."]],"8":[["Golpe Divino","1×/turno, acerto com arma soma 1d8 radiante (2d8 no 14)."]],"17":[["Manto do Crepúsculo","A aura do Santuário dá meia cobertura aos aliados."]]}, "grantedSpells": {"1": ["Queda Suave", "Sono"], "3": ["Invisibilidade", "Raio Lunar"], "5": ["Aura de Vitalidade", "Cabana de Leomund"], "7": ["Aura de Vida", "Invisibilidade Maior"], "9": ["Círculo de Poder", "Desorientar"]}},"paz":{"name":"Domínio da Paz","desc":"Laços que protegem o grupo.","book":"Tasha","features":{"1":[["Implemento da Paz","Proficiência em Atuação, Persuasão ou Intimidação."],["Vínculo Fortalecedor","Liga aliados: 1d4 em ataques/testes/resistências enquanto estiverem a 9 m uns dos outros."]],"2":[["Canalizar: Bálsamo da Paz","Move-se curando aliados pelo caminho (2d6 + SAB)."]],"6":[["Vínculo Protetor","Reação: aliado ligado teleporte-troca com quem sofreu o dano."]],"8":[["Conjuração Potente","Soma mod. SAB ao dano de truques de clérigo."]],"17":[["Vínculo Expedito","O dano coberto pelo Vínculo Protetor é reduzido e a reação cobre mais casos."]]}, "grantedSpells": {"1": ["Heroísmo", "Santuário"], "3": ["Ajuda", "Arma Espiritual"], "5": ["Farol da Esperança", "Proteção contra Energia"], "7": ["Aura de Pureza", "Esfera Resiliente de Otiluke"], "9": ["Restauração Maior", "Vínculo Telepático de Rary"]}},"ordem":{"name":"Domínio da Ordem","desc":"Lei, hierarquia e voz de comando.","book":"Tasha","features":{"1":[["Proficiências Bônus","Armadura pesada e Intimidação ou Persuasão."],["Voz da Autoridade","Aliado alvo da sua magia pode atacar com a reação."]],"2":[["Canalizar: Exigir Lei","Ação: criaturas a 9 m largam as armas ou ficam enfeitiçadas (resist. SAB)."]],"6":[["Golpe da Ordem","1×/turno, acerto com arma soma dano psíquico e pode derrubar (resist. SAB)."]],"8":[["Golpe Divino","1×/turno, acerto com arma soma 1d8 psíquico (2d8 no 14)."]],"17":[["Emanação da Ordem","Aliados com vantagem contra enfeitiçado por você; seu Golpe Divino fere em área."]]}, "grantedSpells": {"1": ["Comando", "Heroísmo"], "3": ["Paralisar Pessoa", "Zona da Verdade"], "5": ["Palavra de Cura em Massa", "Lentidão"], "7": ["Liberdade de Movimento", "Localizar Criatura"], "9": ["Comunhão", "Dominar Pessoa"]}}});
Object.assign(SUBCLASSES.druida,{"esporos":{"name":"Círculo dos Esporos","desc":"Morte e renascimento fúngico.","book":"Tasha","features":{"2":[["Auréola da Morte","Reação: esporos causam dano necrótico em criatura a 3 m."],["Entidade Simbiótica","Ação: gasta Forma Selvagem p/ PV temporário e dano necrótico extra nos ataques."]],"6":[["Infestação Fúngica","Reação: fera/humanoide morto a 3 m vira zumbi por 1 hora."]],"10":[["Esporos Espalhados","A Auréola da Morte atinge em área e pode ser lançada como nuvem."]],"14":[["Corpo Fúngico","Imune a cegueira/surdez/medo/veneno e críticos não te acertam."]]}},"fogo-selvagem":{"name":"Círculo do Fogo Selvagem","desc":"Chama que destrói e renova.","book":"Tasha","features":{"2":[["Invocar Espírito do Fogo Selvagem","Gasta Forma Selvagem p/ invocar espírito flamejante aliado (teleporta aliados e queima)."]],"6":[["Vínculo Aprimorado","Suas magias de fogo/cura ganham +1d8 quando o espírito está invocado."]],"10":[["Renascimento Flamejante","O espírito explode ao morrer, curando ou queimando."]],"14":[["Chamas Vivificantes","Ao cair a 0 PV, o espírito te devolve com metade dos PV, 1×/descanso."]]}},"sonhos":{"name":"Círculo dos Sonhos","desc":"Cura feérica e caminhos de sonho.","book":"Xanathar","features":{"2":[["Bálsamo da Corte Feérica","Reserva de dados (d6 = nível) p/ curar a até 36 m como ação bônus."]],"6":[["Refúgio da Floresta","Descanso protegido por magia feérica (invisível/seguro)."]],"10":[["Caminhos Ocultos","Teleporte seu ou de aliado até 18 m como ação bônus, usos = SAB/descanso."]],"14":[["Andarilho dos Sonhos","Entra em transe e visita sonhos; teleporte longo 1×/descanso."]]}},"pastor":{"name":"Círculo do Pastor","desc":"Guardião de feras e espíritos.","book":"Xanathar","features":{"2":[["Língua dos Espíritos","Falar com Animais sempre preparado e vantagem com feras."],["Totem Espiritual","Ação bônus: aura de totem (urso/unicórnio/falcão) que ajuda aliados."]],"6":[["Invocador Poderoso","Criaturas invocadas ganham PV extra e ataques mágicos."]],"10":[["Totem Guardião","Reação: totem protege aliado que sofre dano."]],"14":[["Invocador Fiel","Ao cair a 0 PV, invoca feras que lutam por você."]]}},"estrelas":{"name":"Círculo das Estrelas","desc":"Constelações e presságios.","book":"Tasha","features":{"2":[["Mapa Estelar","Foco com constelações; Orientação e Raio Guiador preparados."],["Forma Estelar","Gasta Forma Selvagem: forma de Arqueiro, Cálice ou Dragão com efeitos próprios."]],"6":[["Presságio Cósmico","Após descanso, presságio de Ventura ou Infortúnio: reação soma/subtrai 1d6."]],"10":[["Formas Cintilantes","Forma Estelar ganha voo (Dragão) e efeitos maiores."]],"14":[["Cheio de Estrelas","Resistência a dano físico enquanto estiver na Forma Estelar."]]}}});
Object.assign(SUBCLASSES.feiticeiro,{"mente-aberrante":{"name":"Mente Aberrante","desc":"Poder psiónico de origem alienígena.","book":"Tasha","features":{"1":[["Magias Psiónicas","Magias psiónicas entram na ficha conforme o nível."],["Fala Telepática","Comunicação telepática a distância por minutos = nível."]],"6":[["Feitiçaria Psiónica","Conjura magia psiónica gastando pontos de feitiçaria em vez de espaço."],["Defesas Psíquicas","Resistência a dano psíquico e vantagem contra charme/medo."]],"14":[["Revelação em Carne","Gasta pontos p/ forma aberrante: voo, tentáculos, corpo líquido por 10 min."]],"18":[["Implosão Deformante","Teleporte em explosão psiónica a 9 m, 1×/descanso longo."]]}, "grantedSpells": {"1": ["Braços de Hadar", "Sussurros Dissonantes"], "3": ["Acalmar Emoções", "Detectar Pensamentos"], "5": ["Fome de Hadar", "Enviar Mensagem"], "7": ["Tentáculos Negros de Evard", "Invocar Aberração"], "9": ["Telecinese", "Vínculo Telepático de Rary"]}},"alma-mecanica":{"name":"Alma Mecânica","desc":"Ordem de Mechanus no sangue.","book":"Tasha","features":{"1":[["Magias da Ordem","Magias da ordem entram na ficha conforme o nível."],["Restaurar Equilíbrio","Reação: anula vantagem/desvantagem de criatura a 18 m, usos = proficiência/descanso."]],"6":[["Bastião da Lei","Gasta pontos p/ transformar dados de dano em dano de força ordenado."]],"14":[["Transe da Ordem","Aura de ordem: aliados não têm desvantagem e tratam d20 baixo como 8 em testes."]],"18":[["Cavalaria Mecânica","Invoca modrons aliados por 1 hora, 1×/descanso longo."]]}, "grantedSpells": {"1": ["Alarme", "Proteção contra o Bem e o Mal"], "3": ["Ajuda", "Restauração Menor"], "5": ["Dissipar Magia", "Proteção contra Energia"], "7": ["Banimento", "Cão Fiel de Mordenkainen"], "9": ["Dissipar o Bem e o Mal", "Restauração Maior"]}},"sombra":{"name":"Magia das Sombras","desc":"Poder do Pendor das Sombras.","book":"Xanathar","features":{"1":[["Olhos do Escuro","Visão no escuro de 36 m; aprende Escuridão (gasta pontos em vez de espaço)."],["Força do Túmulo","Ao cair a 0 PV, resistência de CAR p/ ficar com 1 PV, 1×/descanso longo."]],"6":[["Cão das Presságios","Ação bônus com pontos: cão sombrio persegue um alvo e atrapalha resistências dele."]],"14":[["Andar nas Sombras","Teleporte entre sombras/escuridão até 36 m como ação bônus."]],"18":[["Forma Umbral","Gasta 6 pontos: resistência a quase tudo e atravessa objetos por 1 min."]]}},"tempestade":{"name":"Feitiçaria da Tempestade","desc":"Vento e raio na alma.","book":"Xanathar","features":{"1":[["Falante do Vento","Fala Primordial (Auran)."],["Magia Tempestuosa","Ao conjurar magia de nível 1+, voo de 3 m sem provocar como ação bônus."]],"6":[["Coração da Tempestade","Resistência a elétrico/trovejante; aura que fere quem te acerta corpo a corpo."],["Guia da Tempestade","Controla chuva/vento ao redor em pequena escala."]],"14":[["Golpe da Tempestade","Reação ao ser acertado corpo a corpo: dano elétrico e empurrão no atacante."]],"18":[["Alma do Vento","Imunidade a elétrico/trovejante e voo de 18 m (compartilhável)."]]}}});
Object.assign(SUBCLASSES.guerreiro,{"cavaleiro-runico":{"name":"Cavaleiro Rúnico","desc":"Runas de gigantes gravadas no equipamento.","book":"Tasha","features":{"3":[["Gravador de Runas","Aprende 2 runas (fogo, nuvem, pedra, gelo, tempestade, colina) aplicadas em itens; proficiência com ferramentas de ferreiro e idioma Gigante."],["Poder dos Gigantes","Ação bônus: vira tamanho Grande com vantagem em FOR por 1 min, usos = proficiência/descanso."]],"7":[["Escudo Rúnico","Reação: força rerrolagem de ataque contra aliado a 9 m, usos = proficiência/descanso."],["Runas","Aprende +1 runa."]],"10":[["Grande Estatura","Dano extra corpo a corpo 1d6 1×/turno enquanto gigante; +1 runa no 15."]],"15":[["Mestre das Runas","Cada runa pode ser usada 2× por descanso."],["Runas","Aprende +1 runa."]],"18":[["Arauto Rúnico","Vira Enorme; dano gigante vira 1d10 e alcance da runa de escudo aumenta."]]}},"guerreiro-psiquico":{"name":"Guerreiro Psíquico","desc":"Mente afiada como lâmina.","book":"Tasha","features":{"3":[["Poder Psiônico","Dados psiônicos (d6, crescem com o nível): Golpe Psiônico (dano extra), Campo de Proteção (reduz dano) e Propulsão Telecinética."]],"7":[["Adepto Telecinético","Mão Mágica invisível psiônica; empurrão telecinético mais forte."]],"10":[["Mente Guardada","Resistência a dano psíquico e vantagem contra charme/medo."]],"15":[["Baluarte de Força","Campo de meia cobertura p/ você e aliados com reação."]],"18":[["Mestre Telecinético","Telecinese 1×/descanso sem componentes; dados psiônicos d12."]]}},"arqueiro-arcano":{"name":"Arqueiro Arcano","desc":"Flechas mágicas de efeito variado.","book":"Xanathar","features":{"3":[["Conhecimento Arcano","Proficiência em Arcanismo ou Natureza e truque de mago."],["Tiro Arcano","2 usos/descanso (recupera no curto): flecha mágica com efeito (banidora, explosiva, perseguidora etc.)."]],"7":[["Flecha Mágica","Toda flecha sua conta como mágica."],["Tiro Curvo","Ao errar, redireciona a flecha p/ outro alvo a 18 m."]],"10":[["Tiro Arcano","Aprende +1 opção de flecha."]],"15":[["Tiro Pronto","Ação bônus p/ ataque à distância se você gastou a ação sem atacar."],["Tiro Arcano","Aprende +1 opção de flecha."]],"18":[["Tiro Arcano Aprimorado","Dano das flechas arcanas aumenta."]]}}});
Object.assign(SUBCLASSES.ladino,{"espadachim":{"name":"Espadachim (Swashbuckler)","desc":"Duelista audacioso e carismático.","book":"Xanathar","features":{"3":[["Trabalho de Pés Elegante","Quem você ataca corpo a corpo não te dá oportunidade neste turno."],["Audácia Rakish","Ataque Furtivo também quando só você e o alvo estão no corpo a corpo."]],"9":[["Panache","Provoca duelo (resist. SAB) ou encanta fora de combate."]],"13":[["Manobra Elegante","Ação bônus: vantagem em Acrobacia/Atletismo por 1 min."]],"17":[["Mestre Duelista","1×/descanso: rerrola ataque errado; com vantagem, vira crítico."]]}},"inquisitivo":{"name":"Inquisitivo","desc":"Detetive de segredos e mentiras.","book":"Xanathar","features":{"3":[["Ouvido p/ Enganos","Intuição mínima 8 em testes p/ detectar mentira."],["Olho p/ Detalhes","Ação bônus: Percepção/Investigação/Intuição rápidos."],["Luta Perspicaz","Teste de Intuição contra Enganação do alvo libera Ataque Furtivo nele por 1 min."]],"9":[["Olho Firme","Vantagem em Percepção/Investigação com movimento reduzido."]],"13":[["Olho Infalível","Sente ilusões e metamorfos a 9 m."]],"17":[["Olho de Vingança","Estuda o alvo e ganha vantagem e crítico ampliado contra ele."]]}},"mentor":{"name":"Mentor (Mastermind)","desc":"Estrategista e manipulador.","book":"Xanathar","features":{"3":[["Manipulador Mestre","Imita sotaques e maneirismos; proficiências sociais extras."],["Mestre das Táticas","Ajudar como ação bônus a até 9 m."]],"9":[["Inspiração Enganosa","Informações falsas plantadas resistem a detecção mágica."]],"13":[["Desviar","Reação: ataque contra você atinge criatura adjacente que sirva de cobertura."]],"17":[["Alma do Engano","Mente ilegível e imune a charme."]]}},"fantasma":{"name":"Fantasma (Phantom)","desc":"Ladino tocado pela morte.","book":"Tasha","features":{"3":[["Sussurros dos Mortos","Proficiência temporária de perícia/ferramenta a cada descanso."],["Lamentos do Túmulo","Ataque Furtivo também fere outro alvo com dano necrótico (metade dos dados)."]],"9":[["Fichas do Falecido","Ao morrer criatura a 9 m, ganha ficha espectral p/ vantagem em CON/morte."]],"13":[["Caminhante Espectral","Forma espectral: atravessa objetos e voo por 10 min."]],"17":[["Amigo da Morte","Lamentos do Túmulo com dados completos e fichas mais fortes."]]}},"lamina-alma":{"name":"Lâmina da Alma (Soulknife)","desc":"Lâminas psiônicas da mente.","book":"Tasha","features":{"3":[["Poder Psiônico","Dados psiônicos: comunicação telepática e reforço em testes."],["Lâminas Psíquicas","Invoca lâminas de energia (1d6/1d4) que somem após o ataque."]],"9":[["Lâminas Buscadoras de Alma","Dano psiônico extra e marca que facilita o próximo ataque."]],"13":[["Véu Psiônico","Invisibilidade psiônica por 1 hora, 1×/descanso."]],"17":[["Despedaçar Mente","Lâmina psíquica pode atordoar (resist. INT)."]]}}});
Object.assign(SUBCLASSES.mago,{"canto-lamina":{"name":"Canto da Lâmina (Bladesinging)","desc":"Tradição élfica de espada e magia.","book":"Tasha","features":{"2":[["Treinamento de Guerra e Canção","Armadura leve e espadas; Atuação."],["Canto da Lâmina","Ação bônus: dança de guerra — +INT na CA, +3 m, vantagem em Acrobacia, +INT em concentração."]],"6":[["Ataque Extra","Ataca 2 vezes; um dos ataques pode ser um truque."]],"10":[["Canção de Defesa","Reação gastando espaço: reduz dano pelo nível do espaço ×5."]],"14":[["Canção de Vitória","Soma INT no dano corpo a corpo enquanto canta."]]}},"guerra":{"name":"Magia de Guerra","desc":"Mago de campo de batalha.","book":"Xanathar","features":{"2":[["Desvio Arcano","Reação ao sofrer dano ou falhar numa resistência: +2 na CA ou +4 na resistência, mas limita a próxima magia a truque."],["Iniciativa Tática","Soma INT na iniciativa."]],"6":[["Surto de Poder","Reserva de energia (até INT) p/ somar dano em magias."]],"10":[["Proteção Durável","Concentração com CA mínima e resistências reforçadas."]],"14":[["Desvio Refletido","Desvio Arcano vira +4 na CA/+4 na resistência e devolve energia."]]}},"escribas":{"name":"Ordem dos Escribas","desc":"Grimório desperto e tinta viva.","book":"Tasha","features":{"2":[["Pena Mágica","Copia magias rápido e barato; pena cria tinta/pena grátis."],["Grimório Desperto","Seu grimório é foco; troca o tipo de dano de magia pelo de outra do mesmo nível no grimório."]],"6":[["Mente Manifesta","Conjura a partir do grimório a até 9 m, usos = proficiência/descanso."]],"10":[["Mestre Escriba","Cria pergaminho de magia conhecida em descanso curto."]],"14":[["Um com a Palavra","Dano de magia sua em você é anulado 1×/descanso trocando páginas do grimório."]]}}});
Object.assign(SUBCLASSES.monge,{"kensei":{"name":"Caminho do Kensei","desc":"Armas como extensão do corpo.","book":"Xanathar","features":{"3":[["Caminho do Kensei","Escolhe armas de kensei (viram armas de monge); pintura/caligrafia."],["Golpe Ágil","Ataque desarmado no turno dá +2 na CA com arma de kensei."],["Tiro de Kensei","Ação bônus com ki: dano extra à distância."]],"6":[["Armas Mágicas","Armas de kensei contam como mágicas."],["Golpe Preciso","1 ki: soma no ataque que errou p/ acertar."]],"11":[["Afiar a Lâmina","Ki p/ bônus de ataque/dano na arma de kensei."]],"17":[["Precisão Inabalável","1×/turno rerrola um ataque errado."]]}},"misericordia":{"name":"Caminho da Misericórdia","desc":"Mãos que curam e ferem.","book":"Tasha","features":{"3":[["Implementos da Misericórdia","Máscara e kit de herbalismo; Medicina e Intuição."],["Mão Curadora","Gasta ki p/ curar com toque (dado de artes marciais + SAB)."],["Mão Danosa","Gasta ki ao acertar p/ dano necrótico extra."]],"6":[["Toque do Médico","Mão Curadora também encerra condição; Mão Danosa envenena."]],"11":[["Rajada de Cura","Rajadas de Golpes podem virar curas em aliados."]],"17":[["Mão da Misericórdia Suprema","Toque que revive e restaura por completo, 1×/descanso longo."]]}},"eu-astral":{"name":"Caminho do Eu Astral","desc":"Projeta o eu astral em combate.","book":"Tasha","features":{"3":[["Braços do Eu Astral","3 ki: braços astrais por 10 min — ataques de FOR a 3 m com SAB."]],"6":[["Visor do Eu Astral","Desperta o visor: visão no escuro mágica e voz projetada."]],"11":[["Corpo do Eu Astral","Eu astral completo: desvia ataques e reforça o corpo."]],"17":[["Eu Astral Desperto","Forma completa com ataques extras e aura, 5 ki."]]}},"sol-radiante":{"name":"Caminho do Sol Radiante","desc":"Raios de luz sagrada.","book":"Xanathar","features":{"3":[["Explosão Solar Radiante","Ataque à distância radiante (alcance 9 m) usando DES, no lugar de ataque desarmado."]],"6":[["Golpe Queimante","Após acertar a Explosão, ação bônus com ki p/ Mãos Flamejantes elevado."]],"11":[["Escudo Solar","Reação: clarão cega atacante corpo a corpo."]],"17":[["Corona Solar","Aura de luz que fere inimigos e protege você."]]}},"mestre-bebado":{"name":"Caminho do Mestre Bêbado","desc":"Movimento imprevisível e sorte.","book":"Xanathar","features":{"3":[["Dicas de Performance","Atuação e ferramentas de cervejeiro."],["Técnica do Bêbado","Rajada de Golpes também dá Desengajar e +3 m no turno."]],"6":[["Equilíbrio Cambaleante","Levanta de caído gastando só 1,5 m; desvia ataque que erra p/ outra criatura."]],"11":[["Sorte do Bêbado","2 ki: rerrola teste/resistência/ataque falho."]],"17":[["Rajada Embriagada","Rajada de Golpes atinge até 5 criaturas diferentes."]]}}});
Object.assign(SUBCLASSES.paladino,{"conquista":{"name":"Juramento de Conquista","desc":"Domínio pelo medo e pela força.","book":"Xanathar","features":{"3":[["Magias do Juramento","Magias do juramento entram na ficha."],["Canalizar: Presença Conquistadora","Ação: criaturas a 9 m resistem (SAB) ou ficam amedrontadas por 1 min."],["Canalizar: Golpe Guiado","Ação bônus: +10 num ataque corpo a corpo."]],"7":[["Aura de Conquista","Inimigos amedrontados por você a 3 m têm deslocamento 0 e sofrem dano psíquico."]],"15":[["Desprezo Avassalador","Resistência a dano de quem está amedrontado por você."]],"20":[["Conquistador Invencível","Ação: resistência a todo dano, ataques extras críticos e aura maior por 1 min."]]}, "grantedSpells": {"3": ["Armadura de Agathys", "Comando"], "5": ["Paralisar Pessoa", "Arma Espiritual"], "9": ["Rogar Maldição", "Medo"], "13": ["Dominar Fera", "Pele de Pedra"], "17": ["Dominar Pessoa", "Névoa Mortal"]}},"redencao":{"name":"Juramento de Redenção","desc":"Paz, paciência e segunda chance.","book":"Xanathar","features":{"3":[["Magias do Juramento","Magias do juramento entram na ficha."],["Canalizar: Emissário da Paz","Ação: +5 em Persuasão por 10 min."],["Canalizar: Repreender o Violento","Reação: quem fere aliado sofre dano radiante = dano causado (resist. SAB p/ metade)."]],"7":[["Aura do Guardião","Reação: recebe o dano no lugar de aliado a 3 m."]],"15":[["Espírito Protetor","Regenera PV no início do turno se estiver abaixo da metade."]],"20":[["Emissário da Redenção","Resistência a dano de magias, ataques contra você têm desvantagem e dano volta ao atacante."]]}, "grantedSpells": {"3": ["Santuário", "Sono"], "5": ["Acalmar Emoções", "Paralisar Pessoa"], "9": ["Contramagia", "Esfera Resiliente de Otiluke"], "13": ["Esfera Resiliente de Otiluke", "Pele de Pedra"], "17": ["Imobilizar Monstro", "Muralha de Força"]}},"gloria":{"name":"Juramento de Glória","desc":"Heroísmo lendário em pessoa.","book":"Tasha","features":{"3":[["Magias do Juramento","Magias do juramento entram na ficha."],["Canalizar: Atleta Exemplar","Ação bônus: vantagem em Atletismo/Acrobacia e salto dobrado por 10 min."],["Canalizar: Golpe Inspirador","Ação: distribui PV temporário a aliados a 9 m."]],"7":[["Aura de Alacridade","Você e aliados ganham +3 m de deslocamento."]],"15":[["Defesa Gloriosa","Reação: soma na CA (ou de aliado) e contra-ataca se o ataque errar."]],"20":[["Lenda Viva","Ação: testes de CAR com vantagem e recupera Canalizar, 1×/descanso longo."]]}, "grantedSpells": {"3": ["Raio Guiador", "Heroísmo"], "5": ["Aprimorar Atributo", "Proteção contra Energia"], "9": ["Aceleração", "Proteção contra Energia"], "13": ["Liberdade de Movimento", "Comunhão"], "17": ["Coluna de Chamas", "Conhecimento Lendário"]}},"coroa":{"name":"Juramento da Coroa","desc":"Lealdade à soberania e à ordem.","book":"SCAG","features":{"3":[["Magias do Juramento","Magias do juramento entram na ficha."],["Canalizar: Desafio Campeão","Ação: criaturas a 9 m resistem (SAB) ou não podem se afastar de você."],["Canalizar: Virar a Maré","Ação bônus: cura aliados feridos a 9 m."]],"7":[["Lealdade Divina","Reação: recebe o golpe no lugar de aliado adjacente."]],"15":[["Vigilância Inabalável","Vantagem contra paralisado/atordoado e aliados compartilham."]],"20":[["Campeão Exaltado","Resistência a dano físico não mágico e aliados têm vantagem em resistências."]]}, "grantedSpells": {"3": ["Comando", "Duelo Compelido"], "5": ["Zona da Verdade", "Guardião da Fé"], "9": ["Aura de Vitalidade", "Espíritos Guardiões"], "13": ["Banimento", "Guardião da Fé"], "17": ["Círculo de Poder", "Geas"]}}});
Object.assign(SUBCLASSES.patrulheiro,{"perseguidor-sombrio":{"name":"Perseguidor Sombrio (Gloom Stalker)","desc":"Emboscada na escuridão total.","book":"Xanathar","features":{"3":[["Magia do Perseguidor","Magias extras entram na ficha."],["Emboscada Aterrorizante","No 1º turno: +SAB na iniciativa, +3 m e ataque extra com +1d8."],["Visão Umbral","Visão no escuro 18 m e invisível p/ quem depende dela no escuro."]],"7":[["Mente de Ferro","Proficiência em SAB nas resistências (ou INT/CAR)."]],"11":[["Rajada do Perseguidor","1×/turno: ao errar um ataque, ataque de novo."]],"15":[["Esquiva Sombria","Reação: desvantagem num ataque de quem você não vê."]]}},"andarilho-feerico":{"name":"Andarilho Feérico (Fey Wanderer)","desc":"Encanto e névoa das fadas.","book":"Tasha","features":{"3":[["Magia Feérica","Magias extras entram na ficha."],["Golpes Aterrorizantes","1×/turno: +1d4 psíquico num acerto (1d6 no 11)."],["Presença de Outro Mundo","Proficiência social e CAR somado em testes sociais."]],"7":[["Charme Torcido","Reação: redireciona charme/medo p/ outra criatura."]],"11":[["Invocações Feéricas","Convocar Fada sem concentração 1×/descanso."]],"15":[["Andarilho Nebuloso","Passo Nebuloso grátis proficiência ×/descanso e após conjurar."]]}},"enxame":{"name":"Guardião do Enxame (Swarmkeeper)","desc":"Enxame de criaturas aliado.","book":"Tasha","features":{"3":[["Magia do Enxame","Magias extras entram na ficha."],["Enxame Reunido","Ao acertar: enxame empurra, move você ou soma dano (1×/turno)."]],"7":[["Fúria Alada","Voo de 3 m ao mover e planar ao cair."]],"11":[["Enxame Poderoso","Efeitos do enxame mais fortes e dano maior."]],"15":[["Dispersão Enxameante","Reação: some no enxame e teleporte até 9 m com resistência."]]}},"caminhante-horizonte":{"name":"Caminhante do Horizonte","desc":"Guardião dos portais planares.","book":"Xanathar","features":{"3":[["Magia Planar","Magias extras entram na ficha."],["Detectar Portal","Sente portais planares a 1,5 km, usos = proficiência/descanso."],["Guerreiro Planar","Ação bônus: seus ataques do turno viram dano de força e um acerto soma +1d8 (2d8 no 11)."]],"7":[["Passo Etéreo","Passo Etéreo como ação bônus com espaço menor, 1×/descanso curto."]],"11":[["Golpe Distante","Teleporte entre ataques da ação Atacar."]],"15":[["Defesa Espectral","Reação ao sofrer dano: resistência a todo dano até seu próximo turno."]]}},"matador-monstros":{"name":"Matador de Monstros","desc":"Especialista em presas sobrenaturais.","book":"Xanathar","features":{"3":[["Magia do Matador","Magias extras entram na ficha."],["Percepção do Caçador","Ação: revela imunidades/resistências/vulnerabilidades de uma criatura."],["Prece do Matador","Ação bônus: marca alvo p/ dano extra e resistências melhores contra ele."]],"7":[["Defesa Sobrenatural","Vantagem contra efeitos do alvo marcado."]],"11":[["Caçador de Magos","Reação: ataque contra alvo que conjura/concentra."]],"15":[["Contra-ataque do Matador","Reação: ataque corpo a corpo em quem te erra."]]}},"dragoeiro":{"name":"Dragoeiro (Drakewarden)","desc":"Companheiro dracônico.","book":"Fizban","features":{"3":[["Companheiro Draco","Invoca um draco aliado que luta ao seu lado (essência elemental escolhida)."],["Dom do Draco","Idioma dracônico e truque elemental menor."]],"7":[["Vínculo de Escamas e Fúria","Draco cresce, voa e sua mordida soma seu dano elemental."]],"11":[["Sopro do Draco","Seu draco usa sopro em cone (ou você, gastando espaço)."]],"15":[["Vínculo Aperfeiçoado","Draco Grande, resistências compartilhadas e reação coordenada."]]}}});
function subclassOf(clsKey,key){
  return (SUBCLASSES[clsKey]&&SUBCLASSES[clsKey][key])||null}
function defaultSubclassKey(clsKey){
  const keys=Object.keys(SUBCLASSES[clsKey]||{});
  return keys.length?keys[0]:''}
function subclassNameOf(c){
  const sub=subclassOf(classKeyOfChar(c),c&&c.subclass);
  return sub?sub.name:((c&&c.subclassName)||'')}
function classFeaturesAt(clsKey,level){
  return (CLASS_FEATURES[clsKey]&&CLASS_FEATURES[clsKey][level])||[]}
function subclassFeaturesAt(clsKey,subKey,level){
  const sub=subclassOf(clsKey,subKey);
  return (sub&&sub.features&&sub.features[level])||[]}
// Todas as características ganhas até o nível (classe + subclasse), p/ ficha.
// Selo de características: ✅ = efeito mecânico automático no VTT
// (espaços de magia, Ataque Extra, ASI, especialização aplicada nas
// perícias, magias concedidas na ficha, CA sem armadura);
// 📖 = mestre conduz (o genuinamente narrativo).
// anim12: Fúria, Surto de Ação, Retomar o Fôlego, Ação Ardilosa,
// Ataque Furtivo, Artes Marciais, Ki, Inspiração de Bardo,
// Canalizar Divindade, Forma Selvagem, Fonte de Magia, Recuperação
// Arcana, Imposição de Mãos, Ataque Descuidado e Crítico Brutal
// ganharam botões que APLICAM o efeito — selo ✅ neles.
const FEATURE_AUTO_RE=/^(Conjura[cç][aã]o|Magia de Pacto|Ataque Extra|Aumento de Atributo ou Talento|Especializa[cç][aã]o|Magias do Patrono|Magias de Dom[ií]nio|Magias do C[ií]rculo|Magias do Juramento|Defesa sem Armadura|F[úu]ria|Surto de A[çc][ãa]o|Retomar o F[ôo]lego|A[çc][ãa]o Ardilosa|Ataque Furtivo|Artes Marciais|Ki|Inspira[çc][ãa]o de Bardo|Canalizar Divindade|Forma Selvagem|Fonte de Magia|Recupera[çc][ãa]o Arcana|Imposi[çc][ãa]o de M[ãa]os|Ataque Descuidado|Cr[íi]tico Brutal|Destrui[cç][ãa]o Divina|Castigo Divino|Sentido Divino|Aura de Prote[cç][ãa]o|Aura de Coragem|Toque Purificador|Esquiva Sobrenatural|Evas[ãa]o|Talento Confi[áa]vel|Sentido Cego|Mente Escorregadia|Elusivo|Golpe Atordoante|Ataque Atordoante|Defletir Proj[ée]teis|Mente Tranquila|Pureza Corporal|Queda Lenta|Alma de Diamante|Corpo Vazio|Eu Perfeito|Sentido de Perigo|Instinto Selvagem|For[çc]a Indom[áa]vel|Campe[ãa]o Primordial|Indom[áa]vel|Estilo de Luta|Pau para Toda Obra|Can[çc][ãa]o de Descanso|Contra-encantamento|Interven[çc][ãa]o Divina|Mestre M[íi]stico|Restaura[çc][ãa]o Feiticeira|Inimigo Favorito|Inimigo e Terreno Aprimorados|Inimigo Favorito Aprimorado|Explorador Natural|Consci[êe]ncia Primitiva|Desaparecer|Esconder-se [àa] Vista|Arquidruida|Movimento sem Armadura|Superioridade em Combate|Frenesi|F[úu]ria Irracional|Presen[çc]a Intimidante|Retalia[çc][ãa]o|Totem Espiritual|Aspecto da Besta|Sintonia Tot[êe]mica|Assassinar|M[ãa]os R[áa]pidas|Emboscada M[áa]gica|Presen[çc]a Fe[ée]rica|N[ée]voa de Fuga|Defesas Sedutoras|Del[íi]rio Sombrio|Sorte do Pr[óo]prio [ÍI]nfero|Resist[êe]ncia [ÍI]nfera|Lan[çc]ar no Inferno|Prote[çc][ãa]o Entr[óo]pica|Escudo Mental|Criar Servo|Maldi[çc][ãa]o da L[âa]mina Maldita|V[íi]nculo com Arma|Magia de Guerra|Golpe M[íi]stico|Investida Arcana|Atleta Not[áa]vel|Sobrevivente|Golpe Mortal|Cr[íi]tico Aprimorado|Cr[íi]tico Superior|F[úu]ria Implac[áa]vel|B[êe]n[çc][ãa]o do [ÍI]nfero|Canalizar: Arma Sagrada|Canalizar: Expulsar o [ÍI]mpio|Canalizar: Ira da Natureza|Canalizar: Expulsar os Infi[ée]is|Canalizar: Voto de Inimizade|Canalizar: Abjurar Inimigo|Alma de Vingan[çc]a|Sentinela Imortal|Canalizar: Preservar a Vida|Canalizar: Radi[âa]ncia do Amanhecer|Clar[ãa]o Protetor|Clar[ãa]o Aprimorado|Canalizar: Ataque Guiado|Canalizar: B[êe]n[çc][ãa]o do Deus da Guerra|Sacerdote da Guerra|Canalizar: Enfeiti[çc]ar Animais e Plantas|Amortecer Elementos|Golpe Divino|Canalizar: Ira Destrutiva|Golpe Rel[âa]mpago|Disc[íi]pulo da Vida|Cura Suprema|Curandeiro Aben[çc]oado|Avatar da Batalha|Canalizar: Conhecimento das Eras|Canalizar: Manto de Sombras|Prote[çc][ãa]o Arcana|Prote[çc][ãa]o Projetada|Adivinha[çc][ãa]o Especializada|Press[áa]gio|Transposi[çc][ãa]o Benigna|Olhar Hipn[óo]tico|Esculpir Magias|Truque Potente|Evoca[çc][ãa]o Potente|Sobrecarga|Colheita Sombria|Acostumado [àa] Morte|Pedra do Transmutador|Eu Ilus[óo]rio|Afinidade Elemental|Asas de Drag[ãa]o|Surto de Magia Selvagem|Mar[ée]s do Caos|Recupera[çc][ãa]o Natural|V[ée]u da Natureza|Forma Elemental|Palavras Cortantes|Per[íi]cia Incompar[áa]vel|Magia de Batalha|Presa do Ca[çc]ador|Companheiro do Patrulheiro|Treinamento Excepcional|F[úu]ria da Besta|Ataque M[úu]ltiplo|T[ée]cnica da M[ãa]o Aberta|Integridade Corporal|Palma Vibrante|Artes das Sombras|Passo das Sombras|Manto de Sombras|Oportunista|Tranquilidade|Filho da Tempestade)/;
function featureSeal(name){
  return FEATURE_AUTO_RE.test(name||'')?'✅ mecânica ativa':'📖 mestre conduz'}
function featuresForChar(c){
  const out=[];
  // Característica do antecedente (se houver) entra na lista da ficha.
  const bgStored=(typeof storedBackground==='function')
    ?storedBackground(c):null;
  if(bgStored)out.push({level:1,name:bgStored.feature[0],
    desc:bgStored.feature[1]+' (antecedente: '+bgStored.name+')',
    source:'antecedente'});
  // ETAPA 7: características de CADA classe, pelo nível DELA.
  charClasses(c).forEach(entry=>{
   const clsKey=entry.key,lv=entry.level,subKey=entry.subclass||'';
   const sub=subclassOf(clsKey,subKey);
   for(let l=1;l<=lv;l++){
    classFeaturesAt(clsKey,l).forEach(f=>{
      let name=f[0],desc=f[1];
      // (3) anim12: o texto de "escolher a subclasse" NUNCA nomeia
      // uma subclasse que não é a da ficha. Com subclasse salva,
      // mostra a ESCOLHIDA (nome + descrição dela); sem nenhuma,
      // convite genérico, sem nomear caminho algum.
      if(/Escolhe a subclasse|Escolhe o (patrono|dom[ií]nio|col[ée]gio|c[íi]rculo|juramento|arqu[ée]tipo|tradi[çc][ãa]o|origem)/
          .test(desc)){
        desc=sub?('Subclasse escolhida: '+sub.name+' — '
            +sub.desc)
          :'Escolha sua subclasse na ficha (seção ⬆️ Progressão) — '
            +'é ela que define as características deste caminho. '
            +'Nenhuma foi escolhida ainda.'}
      // Genérico "Característica do Caminho/Colégio/..." some
      // quando a subclasse tem a característica REAL neste nível
      // (ela entra logo abaixo, com nome e texto próprios).
      if(sub&&/^Característica /.test(name)
         &&subclassFeaturesAt(clsKey,subKey,l).length)return;
      out.push({level:l,name,desc,source:'classe',classKey:clsKey,
        seal:featureSeal(name)})});
    subclassFeaturesAt(clsKey,subKey,l).forEach(f=>
      out.push({level:l,name:f[0],desc:f[1],source:'subclasse',
        classKey:clsKey,seal:featureSeal(f[0])}))}
  });
  return out}
// Magias concedidas (domínio/patrono/círculo/juramento) até o nível.
function grantedSpellsFor(clsKey,subKey,level,terrain){
  const sub=subclassOf(clsKey,subKey);if(!sub)return[];
  const lv=Math.max(1,Math.min(20,+level||1)),out=[];
  const table=(clsKey==='druida'&&subKey==='terra')
    ?((sub.terrainSpells[terrain]||{}).spells||{})
    :(sub.grantedSpells||{});
  Object.keys(table).forEach(l=>{if(+l<=lv)
    table[l].forEach(n=>{if(!out.includes(n))out.push(n)})});
  return out}
// Talentos (resumos próprios). Meio-talentos têm featAbility
// {choices, amount:1}: SÓ eles somam +1 num atributo das choices;
// talento comum não tem o campo e nunca altera atributo (etapa2b).
// attrChoice espelha as choices (compat).
// Lista completa: Livro do Jogador + Tasha. Cada talento tem efeito
// mecânico real (FEAT_AUTO) ou selo narrativo visível (📖 mestre
// conduz) — talento listado sem fazer nada NÃO existe: o selo aparece
// na escolha do ASI e na ficha.
const FEATS=[
 {name:'Alerta',desc:'+5 na iniciativa; não pode ser surpreendido consciente; atacante invisível não ganha vantagem só por estar invisível.'},
 {name:'Sortudo',desc:'3 pontos de sorte por descanso longo (recurso na ficha): gaste p/ rerrolar um d20 seu ou de ataque contra você e escolher o resultado.'},
 {name:'Resiliente',desc:'+1 num atributo e proficiência na resistência desse atributo.',attrChoice:ATTRS,featAbility:{choices:ATTRS,amount:1}},
 {name:'Atleta',desc:'+1 em FOR ou DES; levanta gastando 1,5 m, escala sem custo extra e salta após 1,5 m de corrida.',attrChoice:['FOR','DES'],featAbility:{choices:['FOR','DES'],amount:1}},
 {name:'Observador',desc:'+1 em INT ou SAB; +5 em Percepção e Investigação passivas; lê lábios.',attrChoice:['INT','SAB'],featAbility:{choices:['INT','SAB'],amount:1}},
 {name:'Mestre em Armas Pesadas',desc:'Com arma pesada corpo a corpo marcada ⚔️ −5/+10 nos ataques da ficha: −5 na jogada p/ +10 no dano; crítico ou derrubar criatura libera ataque corpo a corpo como ação bônus (bônus o mestre confere).'},
 {name:'Conjurador de Guerra',desc:'Vantagem na resistência de CON p/ manter concentração; conjura com arma/escudo nas mãos; magia de 1 ação como ataque de oportunidade.'},
 {name:'Robusto',desc:'PV máximo +2 por nível (retroativo e nos próximos níveis).'},
 {name:'Agarrador',desc:'Vantagem em ataques contra criatura agarrada por você; pode imobilizar quem agarrou. Requer FOR 13.'},
 {name:'Atirador de Elite',desc:'Ataque à distância marcado ⚔️ −5/+10 nos ataques da ficha: −5 na jogada p/ +10 no dano; alcance longo sem desvantagem e ignora meia/três quartos de cobertura (cobertura o mestre conduz).'},
 {name:'Sentinela',desc:'Ataque de oportunidade acerta mesmo alvo que Desengajou; acerto de oportunidade zera o deslocamento do alvo no turno; reação p/ atacar quem ataca aliado adjacente (esta parte o mestre oferece na mesa).'},
 {name:'Móvel',desc:'+3 m de deslocamento; terreno difícil não custa extra ao usar Disparada; sair do alcance de quem você atacou corpo a corpo no turno não provoca oportunidade dele.'},
 {name:'Durável',desc:'+1 em CON; ao gastar dado de vida no descanso curto, o mínimo por dado é 2× seu mod. de CON.',attrChoice:['CON'],featAbility:{choices:['CON'],amount:1}},
 {name:'Adepto Metamágico',desc:'Aprende 2 metamagias e ganha 2 pontos de feitiçaria (feiticeiro soma no recurso; as metamagias escolhidas o mestre registra na ficha).'},
 {name:'Ator',desc:'+1 em CAR; vantagem em Enganação/Atuação p/ se passar por outra pessoa; imita fala de criatura após 1 min ouvindo.',attrChoice:['CAR'],featAbility:{choices:['CAR'],amount:1}},
 {name:'Adepto Elemental',desc:'Suas magias ignoram resistência de um tipo de dano à escolha e 1 nos dados desse tipo conta como 2 (o tipo é escolhido na ficha ao pegar o talento e vale sozinho).'},
 {name:'Adepto Marcial',desc:'Aprende 2 manobras do Mestre de Batalha e 1 dado de superioridade (d6) — a escolha abre na ficha ao pegar o talento e as manobras funcionam com o dado d6.'},
 {name:'Ambidextro',desc:'+1 de CA lutando com arma em cada mão; usa armas de uma mão não-leves na segunda mão e saca/guarda duas armas de uma vez.'},
 {name:'Atacante Selvagem',desc:'1×/turno, ao acertar com arma corpo a corpo, rola o dano duas vezes e usa o maior.'},
 {name:'Brigão de Taverna',desc:'+1 em FOR ou CON; proficiência com armas improvisadas e ataque desarmado (1d4); agarrar como ação bônus após acertar desarmado/improvisado.',attrChoice:['FOR','CON'],featAbility:{choices:['FOR','CON'],amount:1}},
 {name:'Combate Montado',desc:'Vantagem corpo a corpo contra criatura desmontada menor que sua montaria; protege a montaria (ataques nela podem ser redirecionados p/ você; resistência de DES dela vira sucesso total/parcial).'},
 {name:'Conjurador de Rituais',desc:'Livro de rituais: aprende 2 magias de ritual de uma classe e copia outras que encontrar (a escolha abre na ficha ao pegar o talento; as magias entram SÓ como ritual, pelo botão 🕯️).'},
 {name:'Curandeiro',desc:'Com kit de curandeiro, estabilizar devolve 1 PV; ação gastando 1 uso do kit cura 1d6 + 4 + nível do alvo, 1×/descanso por criatura.'},
 {name:'Duelista Defensivo',desc:'Reação com arma de acuidade: soma a proficiência na CA contra um ataque corpo a corpo. Requer DES 13.'},
 {name:'Especialista em Besta',desc:'Ignora recarga de bestas; sem desvantagem à distância colada; ação bônus p/ atacar com besta de mão após atacar com arma de uma mão.'},
 {name:'Explorador de Masmorras',desc:'Vantagem em Percepção/Investigação p/ portas secretas e em resistências contra armadilhas; resistência ao dano de armadilhas; busca armadilhas andando normal.'},
 {name:'Franco-atirador Arcano',desc:'Magias de ataque à distância com o dobro do alcance, ignoram meia/três quartos de cobertura e você aprende um truque de ataque à distância (escolhido na ficha ao pegar o talento).'},
 {name:'Furtivo',desc:'Pode se esconder com cobertura leve de criatura maior; estar escondido não se revela ao atacar à distância que erra; penumbra não atrapalha sua Percepção.'},
 {name:'Iniciado em Magia',desc:'Aprende 2 truques e 1 magia de 1º nível de uma classe (1×/descanso longo sem espaço) — a escolha abre na ficha ao pegar o talento e as magias entram de verdade.'},
 {name:'Investida',desc:'Após Disparada, ação bônus p/ um ataque corpo a corpo ou empurrão; se moveu 3 m+ em linha reta, +5 no dano ou empurra 3 m.'},
 {name:'Líder Inspirador',desc:'Discurso de 10 min: até 6 aliados ganham PV temporário = nível + mod. CAR. Requer CAR 13.'},
 {name:'Linguista',desc:'+1 em INT; aprende 3 idiomas e cria cifras escritas.',attrChoice:['INT'],featAbility:{choices:['INT'],amount:1}},
 {name:'Matador de Magos',desc:'Reação p/ atacar quem conjura adjacente; vantagem em resistências contra magias de adjacentes; quem perde concentração por seu dano tem desvantagem no teste.'},
 {name:'Mente Aguçada',desc:'+1 em INT; sabe sempre onde é o norte e quantas horas faltam p/ nascer/pôr do sol; lembra tudo do último mês com precisão.',attrChoice:['INT'],featAbility:{choices:['INT'],amount:1}},
 {name:'Mestre em Armas',desc:'+1 em FOR ou DES e proficiência com 4 armas à escolha.',attrChoice:['FOR','DES'],featAbility:{choices:['FOR','DES'],amount:1}},
 {name:'Mestre em Armadura Pesada',desc:'+1 em FOR; com armadura pesada, dano contundente/cortante/perfurante não mágico contra você é reduzido em 3 (o mestre desconta ao aplicar, pois depende da armadura vestida).',attrChoice:['FOR'],featAbility:{choices:['FOR'],amount:1}},
 {name:'Mestre em Armadura Média',desc:'Armadura média soma até +3 de DES na CA e sem desvantagem em Furtividade.'},
 {name:'Mestre em Armas de Haste',desc:'Ação bônus p/ atacar com a outra ponta (1d4) usando arma de haste; oportunidade quando criatura entra no seu alcance com ela.'},
 {name:'Mestre em Escudo',desc:'Ação bônus p/ empurrar com escudo após Atacar; escudo soma na resistência de DES; reação p/ zerar dano de efeito de DES que seria metade.'},
 {name:'Armadura Leve',desc:'+1 em FOR ou DES e proficiência com armadura leve.',attrChoice:['FOR','DES'],featAbility:{choices:['FOR','DES'],amount:1}},
 {name:'Armadura Moderada',desc:'+1 em FOR ou DES e proficiência com armadura média e escudos.',attrChoice:['FOR','DES'],featAbility:{choices:['FOR','DES'],amount:1}},
 {name:'Armadura Pesada',desc:'+1 em FOR e proficiência com armadura pesada.',attrChoice:['FOR'],featAbility:{choices:['FOR'],amount:1}},
 {name:'Perito',desc:'Proficiência em 3 perícias ou ferramentas à escolha (a escolha abre na ficha ao pegar o talento).'},
 {name:'Artilheiro',desc:'+1 em DES; ignora recarga de armas de fogo, proficiência nelas e besta de mão conta como arma de uma mão p/ você.',attrChoice:['DES'],featAbility:{choices:['DES'],amount:1}},
 {name:'Chef',desc:'+1 em CON ou SAB; proficiência com utensílios de cozinheiro; comidas do descanso curam +1 por dado gasto e agrados dão PV temporário.',attrChoice:['CON','SAB'],featAbility:{choices:['CON','SAB'],amount:1}},
 {name:'Esmagador',desc:'+1 em FOR ou CON; 1×/turno ao causar dano contundente, move o alvo 1,5 m; crítico contundente dá vantagem contra o alvo até seu próximo turno.',attrChoice:['FOR','CON'],featAbility:{choices:['FOR','CON'],amount:1}},
 {name:'Perfurante',desc:'+1 em FOR ou DES; 1×/turno rerrola um dado de dano perfurante; crítico perfurante soma um dado extra.',attrChoice:['FOR','DES'],featAbility:{choices:['FOR','DES'],amount:1}},
 {name:'Cortante',desc:'+1 em FOR ou DES; 1×/turno ao causar dano cortante, −3 m no deslocamento do alvo; crítico cortante deixa o alvo com desvantagem.',attrChoice:['FOR','DES'],featAbility:{choices:['FOR','DES'],amount:1}},
 {name:'Iniciado de Artífice',desc:'Aprende 1 truque e 1 magia de 1º nível de artífice (1×/descanso) e proficiência com uma ferramenta (a ferramenta fica com o mestre). A escolha de magias abre na ficha.'},
 {name:'Iniciado em Luta',desc:'Aprende um Estilo de Luta de guerreiro (a escolha abre na ficha ao pegar o talento e o estilo passa a valer).'},
 {name:'Perito em Perícia',desc:'+1 num atributo, proficiência numa perícia e especialização (dobro) em outra que você já tenha — atributo soma na hora; a perícia e a especialização são escolhidas na ficha ao pegar o talento.',attrChoice:ATTRS,featAbility:{choices:ATTRS,amount:1}},
 {name:'Telecinético',desc:'+1 em INT, SAB ou CAR; aprende Mão Mágica invisível e com alcance dobrado; ação bônus p/ empurrar criatura 1,5 m (resist. FOR).',attrChoice:['INT','SAB','CAR'],featAbility:{choices:['INT','SAB','CAR'],amount:1}},
 {name:'Telefata',desc:'+1 em INT, SAB ou CAR; telepatia a 18 m e Detectar Pensamentos 1×/descanso.',attrChoice:['INT','SAB','CAR'],featAbility:{choices:['INT','SAB','CAR'],amount:1}},
 {name:'Toque Feérico',desc:'+1 em INT, SAB ou CAR; aprende Passo Nebuloso e uma magia de 1º nível de adivinhação/encantamento (1×/descanso cada) — a magia de 1º nível é escolhida na ficha ao pegar o talento.',attrChoice:['INT','SAB','CAR'],featAbility:{choices:['INT','SAB','CAR'],amount:1}},
 {name:'Toque Sombrio',desc:'+1 em INT, SAB ou CAR; aprende Invisibilidade e uma magia de 1º nível de ilusão/necromancia (1×/descanso cada) — a magia de 1º nível é escolhida na ficha ao pegar o talento.',attrChoice:['INT','SAB','CAR'],featAbility:{choices:['INT','SAB','CAR'],amount:1}},
 {name:'Venenoso',desc:'Proficiência com kit de venenos; produz doses de veneno e aplica numa arma como ação bônus (2d8, resist. CON).'},
 {name:'Adepto Místico',desc:'Aprende uma Invocação Mística de bruxo (sem pré-requisito de magia/nível; com pré-requisito de pacto, só tendo o pacto) — a escolha abre na ficha ao pegar o talento.'}];
const featByName=n=>FEATS.find(f=>f.name===n)||null;
// Meio-talento: talento que concede +amount num atributo das choices.
// Talento comum NÃO tem featAbility e NUNCA soma atributo — nem com
// featAttr perdido/forjado na escolha (etapa2b: era o bug do +1 em FOR
// com qualquer talento). Fonte única: featAbility da definição
// (attrChoice antigo espelha as mesmas choices).
function featAbilityOf(f){
  if(!f)return null;
  if(f.featAbility&&Array.isArray(f.featAbility.choices)
     &&f.featAbility.choices.length)
    return{choices:f.featAbility.choices,
      amount:f.featAbility.amount||1};
  if(f.attrChoice&&f.attrChoice.length)
    return{choices:f.attrChoice,amount:1};
  return null}
// Talentos com efeito mecânico automático no VTT. Todo o resto tem
// selo 📖 (mestre conduz) exibido na escolha e na ficha — nunca some.
const FEAT_AUTO=new Set(['Alerta','Sortudo','Resiliente','Observador',
 'Conjurador de Guerra','Robusto','Móvel','Durável',
 'Mestre em Armas Pesadas','Atirador de Elite','Sentinela',
 'Adepto Metamágico',
 // ETAPA 5: os 11 prioritários do plano.
 'Mestre em Armas de Haste','Especialista em Besta','Mestre em Escudo',
 'Matador de Magos','Atacante Selvagem','Duelista Defensivo',
 'Conjurador de Rituais','Curandeiro','Líder Inspirador',
 'Iniciado em Magia','Investida',
 // ETAPA 5: restante automatizado (mecânica no motor).
 'Ambidextro','Agarrador','Brigão de Taverna','Adepto Elemental',
 'Esmagador','Perfurante','Cortante','Chef','Venenoso','Telecinético',
 'Iniciado em Luta','Perito','Perito em Perícia','Adepto Marcial',
 'Adepto Místico','Franco-atirador Arcano','Iniciado de Artífice',
 'Toque Feérico','Toque Sombrio','Telefata','Mestre em Armadura Média',
 'Mestre em Armadura Pesada','Furtivo']);
function featSeal(name){return FEAT_AUTO.has(name)
  ?'✅ mecânica ativa':'📖 mestre conduz'}
function featOptionLabel(f){return f.name+' ('+featSeal(f.name)+')'}
// Recursos que escalam com o nível: [[nome,total,volta],...]
function classResourcesFor(clsKey,level,attrs,subKey){
  const lv=Math.max(1,Math.min(20,Math.round(+level||1)));
  const carMod=modOf((attrs||{}).CAR||10);
  switch(clsKey){
   case 'bardo':return[['Inspiração de Bardo',Math.max(1,carMod),lv>=5?'curto':'longo']];
   case 'clerigo':{const r=lv>=2?[['Canalizar Divindade',lv>=18?3:lv>=6?2:1,'curto']]:[];
     if(lv>=10)r.push(['Intervenção Divina',1,'longo']);
     // ETAPA 4 RODADA 2: Sacerdote da Guerra (ataque bônus).
     if(subKey==='guerra'&&lv>=1)r.push(['Sacerdote da Guerra',Math.max(1,modOf((attrs||{}).SAB||10)),'longo']);
     // ETAPA 4 RODADA 2: recursos por domínio (PHB).
     const sabMod4=modOf((attrs||{}).SAB||10);
     if(subKey==='luz'&&lv>=1)r.push(['Clarão Protetor',Math.max(1,sabMod4),'longo']);
     if(subKey==='tempestade'&&lv>=1)r.push(['Ira da Tempestade',Math.max(1,sabMod4),'longo']);
     return r}
   case 'druida':return lv>=2?[['Forma Selvagem',lv>=20?99:2,'curto']]:[];
   case 'ladino':return[['Ataque Furtivo (dados)',Math.ceil(lv/2),'curto']];
   case 'monge':{const r=lv>=2?[['Ki',lv,'curto']]:[];
     // ETAPA 4 RODADA 2: Integridade Corporal (Mão Aberta nv 6).
     if(subKey==='mao-aberta'&&lv>=6)r.push(['Integridade Corporal',1,'longo']);
     return r}
   case 'paladino':{const r=[['Imposição de Mãos (PV)',5*lv,'longo'],
     ['Sentido Divino',1+Math.max(0,carMod),'longo']];
     if(lv>=3)r.push(['Canalizar Divindade',1,'curto']);
     if(lv>=14)r.push(['Toque Purificador',Math.max(1,carMod),'longo']);
     // ETAPA 4 RODADA 2: Sentinela Imortal (Anciões nv 15).
     if(subKey==='ancioes'&&lv>=15)r.push(['Sentinela Imortal',1,'longo']);
     if(subKey==='ancioes'&&lv>=20)r.push(['Campeão Ancestral',1,'longo']);
     if(subKey==='vinganca'&&lv>=20)r.push(['Anjo Vingador',1,'longo']);
     return r}
   case 'bruxo':{const r=lv>=11?[['Arcano Místico',1,'longo']]:[];
     if(lv>=20)r.push(['Mestre Místico',1,'longo']);
     if(subKey==='hexblade'&&lv>=1)r.push(['Maldição da Lâmina Maldita',1,'curto']);
     if(subKey==='arquifada')r.push(['Presença Feérica',1,'curto']);
     // ETAPA 4: recursos das subclasses do bruxo.
     if(subKey==='arquifada'&&lv>=6)r.push(['Névoa de Fuga',1,'curto']);
     if(subKey==='arquifada'&&lv>=14)r.push(['Delírio Sombrio',1,'curto']);
     if(subKey==='infero'&&lv>=6)r.push(['Sorte do Próprio Ínfero',1,'curto']);
     if(subKey==='infero'&&lv>=14)r.push(['Lançar no Inferno',1,'longo']);
     if(subKey==='grande-antigo'&&lv>=6)r.push(['Proteção Entrópica',1,'curto']);
     return r}
   case 'guerreiro':{const r=[['Retomar o Fôlego',1,'curto']];
     if(lv>=2)r.push(['Surto de Ação',lv>=17?2:1,'curto']);
     if(lv>=9)r.push(['Indomável',lv>=17?3:lv>=13?2:1,'longo']);
     if(subKey==='mestre-batalha'&&lv>=3)
       r.push(['Dados de Superioridade',lv>=15?6:lv>=7?5:4,'curto']);
     if(subKey==='samurai'&&lv>=3)r.push(['Espírito Lutador',3,'longo']);
     return r}
   case 'mago':{const r=[['Recuperação Arcana',1,'longo']];
     if(subKey==='abjuracao'&&lv>=2)r.push(['Proteção Arcana (PV do escudo)',2*lv+modOf((attrs||{}).INT||10),'longo']);
     if(subKey==='adivinhacao'&&lv>=2)r.push(['Dados de Presságio',lv>=14?3:2,'longo']);
     // ETAPA 4 RODADA 2: Transposição Benigna (Conjuração nv 6).
     if(subKey==='conjuracao'&&lv>=6)r.push(['Transposição Benigna',1,'longo']);
     if(subKey==='evocacao'&&lv>=14)r.push(['Sobrecarga',1,'longo']);
     if(subKey==='ilusao'&&lv>=10)r.push(['Eu Ilusório',1,'curto']);
     return r}
   case 'feiticeiro':{const r=lv>=2?[['Pontos de Feitiçaria',lv,'longo']]:[];
     if(subKey==='selvagem')r.push(['Marés do Caos',1,'longo']);
     if(subKey==='alma-divina')r.push(['Favorecido pelos Deuses',1,'longo']);
     return r}
   case 'barbaro':{const r=[['Fúria',lv>=20?99:lv>=17?6:lv>=12?5:lv>=6?4:lv>=3?3:2,'longo']];
     return r}
   default:{const base=(()=>{switch(clsKey){
     case 'bardo':return[['Inspiração de Bardo',Math.max(1,carMod),lv>=5?'curto':'longo']];
     case 'clerigo':return lv>=2?[['Canalizar Divindade',lv>=18?3:lv>=6?2:1,'curto']]:[];
     case 'druida':return lv>=2?[['Forma Selvagem',2,'curto']]:[];
     case 'ladino':return[['Ataque Furtivo (dados)',Math.ceil(lv/2),'curto']];
     case 'monge':return lv>=2?[['Ki',lv,'curto']]:[];
     case 'paladino':{const r=[['Imposição de Mãos (PV)',5*lv,'longo'],
       ['Sentido Divino',1+Math.max(0,carMod),'longo']];
       if(lv>=3)r.push(['Canalizar Divindade',1,'curto']);return r}
     default:return[]}})();
     return base}}}
// Crítico aprimorado do Campeão (só ataques com arma).
function critThresholdFor(c){
  if(!c||subclassKeyOfClass(c,'guerreiro')!=='campeao')return 20;
  const lv=classLevelOf(c,'guerreiro');
  return lv>=15?18:lv>=3?19:20}
// Discípulo da Vida: bônus na cura de magia (2 + nível do espaço).
function healBonusFor(c,spell,slotLevel){
  if(c&&classKeyOfChar(c)==='clerigo'&&c.subclass==='vida'
     &&spell&&spell.effect==='cura'&&spell.level>0)
    return 2+Math.max(spell.level,slotLevel||spell.level);
  return 0}


// ----- XP -----
function xpThresholdForLevel(level){
  return XP_THRESHOLDS[Math.max(1,Math.min(20,Math.round(+level||1)))-1]}
function readyToLevelUp(c){
  return !!c&&c.level<20&&(+c.xp||0)>=XP_THRESHOLDS[c.level]}
function xpProgress(c){
  const lv=Math.max(1,Math.min(20,+c.level||1)),xp=Math.max(0,+c.xp||0);
  const floor=XP_THRESHOLDS[lv-1];
  const next=lv<20?XP_THRESHOLDS[lv]:null;
  const pct=next===null?100:Math.max(0,Math.min(100,
    (xp-floor)/(next-floor)*100));
  return{level:lv,xp,floor,next,pct,ready:readyToLevelUp(c),
    remaining:next===null?0:Math.max(0,next-xp)}}
// Quem pode confirmar a subida: mestre sempre; jogador só a própria ficha
// e só pronto por XP ou liberado pelo mestre (levelUpReady).
function levelUpGate(c,role,sessionCharId){
  if(!c||!classKeyOfChar(c))
    return{ok:false,reason:'personagem sem classe conhecida — o mestre define a classe na ficha antes de subir de nível'};
  if(c.level>=20)return{ok:false,reason:'nível máximo (20) já alcançado'};
  if(role==='gm')return{ok:true,via:'mestre'};
  if(!sessionCharId||sessionCharId!==c.id)
    return{ok:false,reason:'só o dono da ficha (ou o mestre) sobe este personagem'};
  if(readyToLevelUp(c))return{ok:true,via:'xp'};
  if(c.levelUpReady)return{ok:true,via:'liberado pelo mestre'};
  const prog=xpProgress(c);
  return{ok:false,reason:'faltam '+prog.remaining+' XP p/ o nível '
    +(c.level+1)+' — ou peça ao mestre p/ liberar a subida na ficha'}}
// Concede XP (não sobe sozinho: só marca "pronto"). amount pode ser
// negativo p/ correção do mestre; XP nunca fica abaixo de 0.
function grantXp(c,amount){
  migrateChar5e(c);
  const before=c.xp,readyBefore=readyToLevelUp(c);
  c.xp=Math.max(0,Math.round(c.xp+(+amount||0)));
  // 📜 ETAPA 12: XP concedido entra na memória da sessão
  // (só ganho positivo; correção negativa do mestre não é
  // "XP da sessão").
  if(c.xp-before>0&&typeof sessionEvent==='function')
    sessionEvent('xp',{name:c.name,amount:c.xp-before});
  return{char:c,before,after:c.xp,gained:c.xp-before,
    ready:readyToLevelUp(c),becameReady:!readyBefore&&readyToLevelUp(c)}}
// XP p/ o grupo: 'each' = valor igual p/ cada um; 'split' = total dividido
// igualmente (sobra da divisão não é distribuída e vem no retorno).
function grantXpGroup(amount,mode){
  const players=S.chars.filter(c=>c.kind==='player');
  const total=Math.max(0,Math.round(+amount||0));
  if(!players.length)return{per:0,remainder:total,results:[]};
  const per=mode==='split'?Math.floor(total/players.length):total;
  const remainder=mode==='split'?total-per*players.length:0;
  return{per,remainder,results:players.map(c=>grantXp(c,per))}}
// ----- Escolhas de progressão (estilo, invocações, metamagia...) -----
const FIGHTING_STYLES=[['defesa','Defesa (+1 na CA usando armadura) ✅'],
 ['duelo','Duelo (+2 no dano com arma corpo a corpo de uma mão) ✅'],
 ['arquearia','Arquearia (+2 nos ataques com arma à distância) ✅'],
 ['armas-grandes','Armas Grandes (rerola 1–2 no dano com arma de duas mãos/versátil) ✅'],
 ['duas-armas','Combate com Duas Armas (soma o atributo no dano da 2ª arma) ✅'],
 ['protecao','Proteção (reação: desvantagem em ataque contra aliado adjacente; requer escudo) 📖 mestre conduz']];
// Invocações Místicas — lista COMPLETA (Livro do Jogador +
// Xanathar + Tasha). Selo no rótulo: ✅ = efeito mecânico real no
// VTT (magia entra na ficha utilizável, dano/empurrão/deslocamento
// automáticos); 📖 = mestre conduz (efeito passivo/narrativo, nunca
// silencioso). Pré-requisitos em INVOCATION_DEFS, aplicados na
// escolha (nível filtra a lista; pacto/magia validados na subida).
const INVOCATIONS=[['visao-diabolica','Visão do Diabo (enxerga em escuridão mágica e mundana até 36 m) 📖'],
 ['rajada-agonizante','Rajada Agonizante (soma CAR no dano de CADA feixe da Rajada Mística) ✅'],
 ['rajada-repulsora','Rajada Repulsora (cada feixe que acerta empurra o alvo 3 m) ✅'],
 ['armadura-sombras','Armadura das Sombras (Armadura de Mago em si à vontade, sem espaço) ✅'],
 ['mascara-muitas-faces','Máscara de Muitas Faces (Disfarce à vontade, sem espaço) ✅'],
 ['visao-mistica','Visão Mística (Detectar Magia à vontade, sem espaço) ✅'],
 ['sussurros-tumulo','Sussurros do Túmulo (Falar com Mortos sem gastar espaço) ✅'],
 ['salto-outromundo','Passo Ascendente (Levitação em si à vontade, sem espaço; requer nível 9) ✅'],
 ['ladrao-cinco-destinos','Ladrão dos Cinco Destinos (Perdição 1×/descanso longo, sem espaço; requer nível 5) ✅'],
 ['sinal-mau-pressagio','Sinal de Mau Presságio (Maldição com espaço de bruxo 1×/descanso longo; requer nível 5) ✅'],
 ['livro-segredos','Livro dos Segredos Antigos (requer Tomo: rituais de qualquer classe no Livro das Sombras) 📖'],
 ['lamina-sede','Lâmina Sedenta (requer Lâmina e nível 12: Ataque Extra com a arma do pacto) ✅'],
 ['fala-bestias','Fala com Bestas (Falar com Animais à vontade, sem espaço) ✅'],
 ['influencia-seducao','Influência Sedutora (proficiência em Enganação e Persuasão) 📖'],
 ['sussurros-confusos','Sussurros Confusos (Compulsão com espaço de bruxo 1×/descanso longo; requer nível 7) ✅'],
 ['palavra-pavorosa','Palavra Pavorosa (Confusão com espaço de bruxo 1×/descanso longo; requer nível 7) ✅'],
 ['correntes-carceri','Correntes de Carceri (requer Corrente e nível 15: Imobilizar Monstro em celestial/demônio/elemental 1×/min, sem espaço) ✅'],
 ['olhos-runas','Olhos do Guardião das Runas (lê qualquer escrita) 📖'],
 ['vigor-diabolico','Vigor Diabólico (Vida Falsa em si à vontade, sem espaço) ✅'],
 ['olhar-duas-mentes','Olhar de Duas Mentes (ação: vê/ouve pelos sentidos de criatura disposta tocada) 📖'],
 ['devorador-vidas','Devorador de Vidas (requer Lâmina e nível 12: +CAR de dano necrótico com a arma do pacto, 1×/turno) ✅'],
 ['mestre-formas','Mestre de Muitas Formas (Alterar-se com espaço de bruxo 1×/descanso longo; requer nível 15) ✅'],
 ['lama-mente','Lama na Mente (Lentidão com espaço de bruxo 1×/descanso longo; requer nível 5) ✅'],
 ['visoes-nebulosas','Visões Nebulosas (Imagem Silenciosa à vontade, sem espaço) ✅'],
 ['uno-com-sombras','Uno com as Sombras (em penumbra, ação p/ ficar invisível até mover/atacar/conjurar; requer nível 5) 📖'],
 ['escultor-carne','Escultor de Carne (Polimorfia com espaço de bruxo 1×/descanso longo; requer nível 7) ✅'],
 ['visoes-distantes','Visões de Reinos Distantes (Olho Arcano à vontade, sem espaço; requer nível 15) ✅'],
 ['voz-corrente','Voz do Mestre da Corrente (requer Corrente: fala com o familiar a qualquer distância e conjura com alcance toque por ele) 📖'],
 ['garra-hadar','Garra de Hadar (feixe da Rajada Mística que acerta puxa o alvo 3 m, 1×/turno) ✅'],
 ['lanca-letargia','Lança da Letargia (feixe que acerta: −3 m no deslocamento do alvo até seu próximo turno) ✅'],
 ['lanca-sobrenatural','Lança Sobrenatural (alcance da Rajada Mística vira 90 m) ✅'],
 ['arma-pacto-aprimorada','Arma do Pacto Aprimorada (requer Lâmina: arma do pacto +1 se não for mágica; conta como foco) ✅'],
 ['manto-moscas','Manto de Moscas (ação bônus: aura de moscas por 1 min, dano de veneno = CAR em quem começa o turno nela; requer nível 5) 📖'],
 ['punicao-mistica','Punição Mística (requer Lâmina e nível 5: ao acertar com a arma do pacto, gaste espaço de bruxo p/ +1d8 de energia por nível do espaço e derrubar Grande ou menor) 📖'],
 ['olhar-espectral','Olhar Espectral (vê através de objetos sólidos até 9 m por 1 rodada, 1×/turno; requer nível 7) 📖'],
 ['dom-profundezas','Dom das Profundezas (Respirar na Água à vontade + natação 9 m; requer nível 5) ✅'],
 ['maldicao-enlouquecedora','Maldição Enlouquecedora (requer Bruxaria e nível 5: reação, dano psíquico = CAR em quem você amaldiçoou) 📖'],
 ['maldicao-implacavel','Maldição Implacável (requer Bruxaria e nível 5: ação bônus p/ teleportar até 9 m de quem você amaldiçoou) 📖'],
 ['tumba-levistus','Tumba de Levistus (reação ao sofrer dano: casca de gelo com 10 PV temp. × nível, vulnerável a fogo, até seu próximo turno) 📖'],
 ['fuga-trapaceiro','Fuga do Trapaceiro (Liberdade de Movimento em si 1×/descanso curto, sem espaço; requer nível 9) ✅'],
 ['aspecto-lua','Aspecto da Lua (requer Tomo: não precisa dormir; pode ler qualquer escrita no descanso) 📖'],
 ['mente-mistica','Mente Mística (vantagem em testes de concentração) ✅'],
 ['escriba-distante','Escriba Distante (requer Tomo e nível 5: mensagens escritas no Livro das Sombras a aliado distante) 📖'],
 ['dom-protetores','Dom dos Protetores (requer Tomo e nível 9: reação de aliado com nome no Livro cai a 1 PV em vez de 0, 1×/descanso) 📖'],
 ['investimento-corrente','Investimento do Mestre da Corrente (requer Corrente: familiar mais forte — resistência, ataques mágicos, reação extra) 📖'],
 ['servidao-imortal','Servidão Imortal (Animar Mortos sem espaço 1×/descanso longo; requer nível 5) ✅'],
 ['vinculo-talisma','Vínculo do Talismã (requer Talismã: você e o portador teleportam um até o outro, proficiência ×/descanso) 📖'],
 ['protecao-talisma','Proteção do Talismã (requer Talismã: reação soma 1d4 em resistência falha do portador, proficiência ×/descanso) 📖'],
 ['repreensao-talisma','Repreensão do Talismã (requer Talismã: reação, dano psíquico em quem acerta o portador e empurra) 📖']];
// Pré-requisitos e efeitos: level (nível de bruxo), pact (dádiva),
// spellKnown (magia que precisa conhecer), spell/use: magia que
// entra na ficha — use 'free' (à vontade), 'long'/'short' (1× por
// descanso, recurso próprio), 'warlock' (gasta espaço de bruxo,
// limitado pelo recurso 1×/descanso).
const INVOCATION_DEFS={
 'armadura-sombras':{spell:'Armadura de Mago',use:'free'},
 'mascara-muitas-faces':{spell:'Disfarce',use:'free'},
 'visao-mistica':{spell:'Detectar Magia',use:'free'},
 'sussurros-tumulo':{spell:'Falar com Mortos',use:'free'},
 'salto-outromundo':{spell:'Levitação',use:'free',level:9},
 'ladrao-cinco-destinos':{spell:'Perdição',use:'long',level:5},
 'sinal-mau-pressagio':{spell:'Maldição',use:'warlock',level:5},
 'fala-bestias':{spell:'Falar com Animais',use:'free'},
 'sussurros-confusos':{spell:'Compulsão',use:'warlock',level:7},
 'palavra-pavorosa':{spell:'Confusão',use:'warlock',level:7},
 'correntes-carceri':{spell:'Imobilizar Monstro',use:'free',level:15,pact:'corrente'},
 'vigor-diabolico':{spell:'Vida Falsa',use:'free'},
 'mestre-formas':{spell:'Alterar-se',use:'warlock',level:15},
 'lama-mente':{spell:'Lentidão',use:'warlock',level:5},
 'visoes-nebulosas':{spell:'Imagem Silenciosa',use:'free'},
 'escultor-carne':{spell:'Polimorfia',use:'warlock',level:7},
 'visoes-distantes':{spell:'Olho Arcano',use:'free',level:15},
 'dom-profundezas':{spell:'Respirar na Água',use:'free',level:5},
 'fuga-trapaceiro':{spell:'Liberdade de Movimento',use:'short',level:9},
 'servidao-imortal':{spell:'Animar Mortos',use:'long',level:5},
 'livro-segredos':{pact:'tomo'},
 'lamina-sede':{pact:'lamina',level:12},
 'devorador-vidas':{pact:'lamina',level:12},
 'arma-pacto-aprimorada':{pact:'lamina'},
 'punicao-mistica':{pact:'lamina',level:5},
 'voz-corrente':{pact:'corrente'},
 'investimento-corrente':{pact:'corrente'},
 'uno-com-sombras':{level:5},
 'manto-moscas':{level:5},
 'olhar-espectral':{level:7},
 'maldicao-enlouquecedora':{level:5,spellKnown:'Bruxaria'},
 'maldicao-implacavel':{level:5,spellKnown:'Bruxaria'},
 'aspecto-lua':{pact:'tomo'},
 'escriba-distante':{pact:'tomo',level:5},
 'dom-protetores':{pact:'tomo',level:9},
 'vinculo-talisma':{pact:'talisma'},
 'protecao-talisma':{pact:'talisma'},
 'repreensao-talisma':{pact:'talisma'}};
function invocationDef(key){return INVOCATION_DEFS[key]||{}}
function pairLabel(pairs,key){
  const o=(pairs||[]).find(x=>x[0]===key);return o?o[1]:key}
// ok=true ou o motivo do bloqueio (pré-requisito não atendido).
function invocationPrereq(invKey,ctx){
  const d=invocationDef(invKey);
  if(d.level&&ctx.level<d.level)
    return 'requer bruxo nível '+d.level;
  if(d.pact&&ctx.pactBoon&&ctx.pactBoon!==d.pact)
    return 'requer a Dádiva do Pacto: '
      +(pairLabel(PACT_BOONS,d.pact)||d.pact);
  if(d.spellKnown&&ctx.spellsKnown
     &&!ctx.spellsKnown.includes(d.spellKnown))
    return 'requer conhecer a magia '+d.spellKnown;
  return null}
function invocationAuto(key){
  const d=invocationDef(key);
  if(d.spell)return true;
  return['rajada-agonizante','rajada-repulsora','garra-hadar',
   'lanca-letargia','lanca-sobrenatural','lamina-sede',
   'devorador-vidas','arma-pacto-aprimorada','mente-mistica']
   .includes(key)}
// Magias de invocação entram na ficha: à vontade sem gastar espaço
// (invocationFree) ou limitadas por recurso próprio (invocationResource).
function ensureInvocationSpells(c){
  // ETAPA 5: Adepto Místico (talento) também aprende invocação sem
  // ser bruxo — as magias de invocação entram igual na ficha dele.
  if(!c||(classKeyOfChar(c)!=='bruxo'
     &&!(c.feats||[]).includes('Adepto Místico')))return[];
  const invs=(c.choices&&c.choices.invocations)||[];
  const added=[];
  invs.forEach(key=>{
    const d=invocationDef(key);if(!d.spell)return;
    const label=pairLabel(INVOCATIONS,key)||key;
    let sp=c.spells.find(x=>x.name===d.spell);
    if(!sp){const entry=COMPENDIUM_SPELLS.find(x=>x.name===d.spell);
      if(!entry)return;
      sp=sanitizeSpell({...entry,id:uid()});c.spells.push(sp);
      added.push(d.spell)}
    sp.invocation=key;
    if(d.use==='free'){sp.invocationFree=true;sp.invocationResource=''}
    else{const rName='Invocação: '+label.replace(/\s*[✅📖]\s*$/,'')
        .split(' (')[0];
      sp.invocationResource=rName;sp.invocationFree=false;
      sp.invocationWarlock=d.use==='warlock';
      if(!c.resources.some(r=>r.name===rName))
        c.resources.push(sanitizeResource({name:rName,total:1,used:0,
          recharge:d.use==='short'?'curto':'longo'}))}});
  return added}
// ----- Dádivas do Pacto: efeitos reais -----
// Corrente: Encontrar Familiar entra na ficha. Tomo: os 3 truques
// escolhidos entram como magias do bruxo. Lâmina: ver arma do pacto
// abaixo. Talismã: selo narrativo nas invocações dele.
function ensurePactEffects(c){
  if(!c||classKeyOfChar(c)!=='bruxo')return;
  const pact=(c.choices&&c.choices.pactBoon)||'';
  if(pact==='corrente'
     &&!c.spells.some(x=>x.name==='Encontrar Familiar')){
    const e=COMPENDIUM_SPELLS.find(x=>x.name==='Encontrar Familiar');
    if(e)c.spells.push(sanitizeSpell({...e,id:uid()}))}
  if(pact==='tomo'){
    const picks=(c.choices&&c.choices.tomeCantrips)||[];
    picks.forEach(n=>{if(!c.spells.some(x=>x.name===n)){
      const e=COMPENDIUM_SPELLS.find(x=>x.name===n&&x.level===0);
      if(e)c.spells.push(sanitizeSpell({...e,id:uid()}))}})}
  // Lâmina Sedenta: Ataque Extra COM A ARMA DO PACTO (a ficha
  // libera o 2º ataque; a arma certa é a marcada "arma do pacto").
  const invs=(c.choices&&c.choices.invocations)||[];
  if(pact==='lamina'&&invs.includes('lamina-sede')&&c.level>=12)
    c.attacksPerAction=Math.max(c.attacksPerAction||1,2);
  syncPactWeaponAttacks(c)}
// ----- Arma do pacto (Pacto da Lâmina, estilo BG3) -----
// (a) Conjurar: escolhe a forma (arma corpo a corpo), entra nos
// ataques com proficiência e CAR no ataque/dano (regra da Dádiva
// neste VTT, como no BG3). (b) Vincular: arma que ele já tem vira
// a arma do pacto (mágica, foco, CAR no ataque/dano) via ritual.
// Arma Aprimorada: +1 se a arma não for mágica (conjurada nunca é).
function pactWeaponForms(){
  return Object.keys(WEAPONS).filter(n=>WEAPONS[n][3]<=3)}
function isPactFormAttack(a){
  return !!a&&/\(pacto\)$/.test(a.name||'')}
function syncPactWeaponAttacks(c){
  if(!c||classKeyOfChar(c)!=='bruxo')return;
  const pw=c.pactWeapon;
  c.attacks=(c.attacks||[]).filter(a=>!isPactFormAttack(a));
  // Desvincula restaura os números originais da arma (backup fica
  // em c.pactWeapon.boundBackup, fora do ataque, p/ sobreviver à
  // sanitização dos ataques).
  const bk=pw&&pw.boundBackup;
  (c.attacks||[]).forEach(a=>{
    if(bk&&bk.attackId===a.id&&(!pw||pw.boundAttackId!==a.id)){
      a.bonus=bk.bonus;a.dmgFormula=bk.dmgFormula;a.props=bk.props}});
  if(!pw)return;
  const prof=profBonusForLevel(c.level);
  const cha=modOf(c.attrs.CAR||10);
  const improved=(c.choices&&c.choices.invocations||[])
    .includes('arma-pacto-aprimorada');
  if(pw.form&&WEAPONS[pw.form]){
    const wp=WEAPONS[pw.form];
    const imp=improved?1:0;
    const bonus=prof+cha+imp;
    const dmgMod=cha+imp;
    c.attacks.push(sanitizeAttack({name:pw.form+' (pacto)',
      bonus,dmgFormula:wp[1]+(dmgMod>0?'+'+dmgMod:dmgMod<0?String(dmgMod):''),
      dmgType:wp[2],rangeM:wp[3],
      props:((wp[4]||'')+' · arma do pacto').trim()}))}
  if(pw.boundAttackId){
    const a=c.attacks.find(x=>x.id===pw.boundAttackId);
    if(a){if(!pw.boundBackup||pw.boundBackup.attackId!==a.id)
        pw.boundBackup={attackId:a.id,bonus:a.bonus,
          dmgFormula:a.dmgFormula,props:a.props};
      const wp=WEAPONS[Object.keys(WEAPONS)
        .find(n=>normName(n)===normName(a.name))];
      const dice=wp?wp[1]:(String(a.dmgFormula).match(/^\d*d\d+/)||['1d6'])[0];
      const imp=improved&&!/\+\d/.test(a.name)?1:0;
      a.bonus=prof+cha+imp;
      const dmgMod=cha+imp;
      a.dmgFormula=dice+(dmgMod>0?'+'+dmgMod:dmgMod<0?String(dmgMod):'');
      if(!/arma do pacto/.test(a.props||''))
        a.props=((a.props||'')+' · arma do pacto').trim()}}}
function setPactWeaponForm(c,form){
  if(!c||classKeyOfChar(c)!=='bruxo')return{ok:false};
  if(form&&!pactWeaponForms().includes(form))return{ok:false};
  c.pactWeapon=c.pactWeapon||{};
  c.pactWeapon.form=form||'';
  if(form)c.pactWeapon.boundAttackId='';
  syncPactWeaponAttacks(c);return{ok:true}}
function bindPactWeapon(c,attackId){
  if(!c||classKeyOfChar(c)!=='bruxo')return{ok:false};
  const a=(c.attacks||[]).find(x=>x.id===attackId);
  if(!a||isPactFormAttack(a))return{ok:false};
  c.pactWeapon=c.pactWeapon||{};
  c.pactWeapon.boundAttackId=attackId;c.pactWeapon.form='';
  syncPactWeaponAttacks(c);return{ok:true}}
function unbindPactWeapon(c){
  if(!c)return{ok:false};
  const bk=c.pactWeapon&&c.pactWeapon.boundBackup;
  c.pactWeapon={form:'',boundAttackId:'',boundBackup:bk||null};
  syncPactWeaponAttacks(c);
  c.pactWeapon={form:'',boundAttackId:''};
  return{ok:true}}
const METAMAGICS=[['cuidadosa','Cuidadosa (protege aliados da magia)'],
 ['distante','Distante (dobra o alcance; toque vira 9 m)'],
 ['potencializada','Potencializada (rerola dados de dano)'],
 ['estendida','Estendida (dobra a duração)'],
 ['elevada','Elevada (desvantagem numa resistência da magia)'],
 ['sutil','Sutil (sem componentes verbais/somáticos)'],
 ['gemea','Gêmea (magia de alvo único atinge 2 alvos)'],
 ['acelerada','Acelerada (magia de 1 ação vira ação bônus)']];
const PACT_BOONS=[['corrente','Corrente (familiar especial)'],
 ['lamina','Lâmina (arma do pacto)'],['tomo','Tomo (3 truques de qualquer classe)'],
 ['talisma','Talismã (amuleto que um aliado carrega; Tasha)']];
// CORREÇÃO FINAL 2: formas do familiar do Pacto da Corrente —
// as 4 últimas são as formas ESPECIAIS que só a Corrente libera.
const FAMILIAR_FORMS=[['morcego','Morcego'],['gato','Gato'],
 ['coruja','Coruja'],['corvo','Corvo'],['sapo','Sapo'],
 ['aranha','Aranha'],['doninha','Doninha'],['lagarto','Lagarto'],
 ['rato','Rato'],['cavalo-marinho','Cavalo-marinho'],
 ['pseudodragao','Pseudodragão ⭐ (só Corrente)'],
 ['diabrete','Diabrete ⭐ (só Corrente)'],
 ['quasit','Quasit ⭐ (só Corrente)'],
 ['sprite','Sprite ⭐ (só Corrente)']];
function familiarFormLabel(key){
  const f=FAMILIAR_FORMS.find(x=>x[0]===key);
  return f?f[1].replace(/\s*⭐.*$/,''):''}
const DRAGON_ANCESTRIES=[['preto-acido','Dragão preto (ácido)'],
 ['azul-relampago','Dragão azul (relâmpago)'],['latao-fogo','Dragão de latão (fogo)'],
 ['bronze-relampago','Dragão de bronze (relâmpago)'],['cobre-acido','Dragão de cobre (ácido)'],
 ['ouro-fogo','Dragão de ouro (fogo)'],['verde-veneno','Dragão verde (veneno)'],
 ['vermelho-fogo','Dragão vermelho (fogo)'],['prata-gelido','Dragão de prata (gélido)'],
 ['branco-gelido','Dragão branco (gélido)']];
const MANEUVERS=[['ataque-preciso','Ataque Preciso (+dado no ataque)'],
 ['derrubar','Derrubar (resist. FOR ou cai)'],['desarmar','Desarmar (resist. FOR)'],
 ['empurrar','Empurrar 4,5 m (resist. FOR)'],['finta','Finta (vantagem + dano)'],
 ['golpe-ameacador','Golpe Ameaçador (amedrontado)'],['golpe-provocador','Golpe Provocador (desvantagem contra outros)'],
 ['golpe-distracao','Golpe de Distração (aliado tem vantagem)'],['aparar','Aparar (reduz dano corpo a corpo)'],
 ['riposte','Riposte (reação ao errarem você)'],['comando','Comando do Comandante (aliado ataca)'],
 ['manobra-aliado','Manobra do Aliado (aliado se move)'],['ataque-varredura','Ataque de Varredura (segundo alvo)'],
 ['golpe-pes','Golpe nos Pés (aliado se move sem provocar)'],['evasiva','Ação Evasiva (+dado na CA ao mover)'],
 ['precisao-lider','Precisão do Líder (dado p/ aliado)'],
 // ETAPA 4: as duas manobras do PHB que faltavam na lista.
 ['estocada','Ataque de Estocada (alcance +1,5 m; +dado no dano)'],
 ['reagrupar','Reagrupar (ação bônus: aliado ganha PV temp. = dado + CAR)']];
const COMPANION_OPTIONS=[['lobo','Lobo'],['pantera','Pantera'],['urso-negro','Urso Negro'],
 ['javali','Javali'],['falcão','Falcão'],['cobra-venenosa','Cobra Venenosa'],
 ['cão','Cão de Guarda'],['texugo','Texugo']];
const ELEMENTAL_DISCIPLINES=[['sintonia','Sintonia Elemental (truques menores)'],
 ['punho-fogo','Punho de Fogo (Mãos Flamejantes)'],['chicote-agua','Chicote de Água (derruba/puxa)'],
 ['garra-vento','Garra do Vento (ataques à distância)'],['punho-ar','Punho de Ar (empurrar)'],
 ['defesa-pedra','Defesa de Pedra (Pele de Pedra)'],['chamas-fenix','Chamas da Fênix (Bola de Fogo)'],
 ['rio-gelo','Rio de Gelo (Muralha de Gelo)'],['onda','Onda (Muralha de Vento/água)']];
const FAVORED_ENEMIES=['Aberrações','Bestas','Celestiais','Constructos',
 'Dragões','Elementais','Fadas','Ínferos','Gigantes','Monstruosidades',
 'Limos','Plantas','Mortos-vivos','Humanoides (um tipo)'];
const FAVORED_TERRAINS=['Ártico','Costa','Deserto','Floresta','Pastagem',
 'Montanha','Pântano','Subterrâneo'];
function invocationsKnown(level){
  const lv=+level||0;
  return lv<2?0:lv<5?2:lv<7?3:lv<9?4:lv<12?5:lv<15?6:lv<18?7:8}
function metamagicKnown(level){
  const lv=+level||0;return lv<3?0:lv<10?2:lv<17?3:4}
// Grupos de escolha ao ir de fromLevel p/ toLevel (criação: from=0).
// existing = c.choices atual; skills = perícias atuais (p/ especialização).
// pactHint (CORREÇÃO FINAL 2): o pacto que o jogador está escolhendo
// NESTE fluxo (assistente/criação), quando ele ainda não está salvo
// em existing.pactBoon. Sem ele, o grupo do Livro das Sombras era
// gerado com "pacto ainda não escolhido" = tratado como Tomo — e o
// bruxo de Corrente/Lâmina era cobrado pelos 3 truques do Tomo.
function choiceGroupsFor(clsKey,subKey,fromLevel,toLevel,existing,skills,
    pactHint){
  existing=existing||{};const groups=[];
  const hits=l=>fromLevel<l&&toLevel>=l;
  const styleAt=(clsKey==='guerreiro'&&hits(1))
    ||((clsKey==='paladino'||clsKey==='patrulheiro')&&hits(2));
  if(styleAt&&!existing.fightingStyle)
    groups.push({key:'fightingStyle',label:'Estilo de Luta',count:1,
      options:FIGHTING_STYLES});
  if(clsKey==='guerreiro'&&subKey==='campeao'&&hits(10)
     &&!existing.fightingStyle2)
    groups.push({key:'fightingStyle2',label:'Segundo Estilo de Luta (Campeão)',
      count:1,options:FIGHTING_STYLES});
  if(clsKey==='bruxo'){
    const n=invocationsKnown(toLevel)-invocationsKnown(fromLevel);
    if(n>0)groups.push({key:'invocations',label:'Invocações Místicas',
      count:n,multi:true,
      options:INVOCATIONS.filter(([k])=>
        !invocationDef(k).level||invocationDef(k).level<=toLevel)});
    if(hits(3)&&!existing.pactBoon)
      groups.push({key:'pactBoon',label:'Dádiva do Pacto',count:1,
        options:PACT_BOONS});
    // CORREÇÃO FINAL 2: os grupos de CADA pacto só existem com o
    // pacto CERTO — o salvo na ficha ou o que está sendo escolhido
    // agora neste fluxo (pactHint). Corrente/Lâmina/Talismã NUNCA
    // veem o Livro das Sombras; Tomo recebe os 3 truques (também
    // em subida posterior, se ficou p/ depois); Corrente escolhe
    // a forma do familiar.
    const pactEff=pactHint!=null?pactHint:(existing.pactBoon||'');
    if(pactEff==='tomo'&&toLevel>=3&&!existing.tomeCantrips)
      groups.push({key:'tomeCantrips',
        label:'Livro das Sombras (Tomo): 3 truques de qualquer classe',
        count:3,multi:true,
        options:COMPENDIUM_SPELLS.filter(x=>x.level===0)
          .map(x=>[x.name,x.name])});
    if(pactEff==='corrente'&&toLevel>=3&&!existing.familiarForm)
      groups.push({key:'familiarForm',
        label:'Forma do familiar (Pacto da Corrente)',count:1,
        options:FAMILIAR_FORMS})}
  if(clsKey==='feiticeiro'){
    const n=metamagicKnown(toLevel)-metamagicKnown(fromLevel);
    if(n>0)groups.push({key:'metamagic',label:'Metamagia',count:n,
      multi:true,options:METAMAGICS});
    if(subKey==='draconica'&&toLevel>=1&&!existing.ancestry)
      groups.push({key:'ancestry',label:'Ancestral Dracônico',count:1,
        options:DRAGON_ANCESTRIES})}
  if(clsKey==='druida'&&subKey==='terra'&&toLevel>=2&&!existing.terrain)
    groups.push({key:'terrain',label:'Terreno do Círculo',count:1,
      options:Object.keys(SUBCLASSES.druida.terra.terrainSpells)
        .map(k=>[k,SUBCLASSES.druida.terra.terrainSpells[k].name])});
  if(clsKey==='barbaro'&&subKey==='totem'){
    [['totem3',3],['totem6',6],['totem14',14]].forEach(([k,l])=>{
      if(hits(l)&&!existing[k])groups.push({key:k,
        label:'Espírito Totêmico (nível '+l+')',count:1,
        options:[['urso','Urso'],['aguia','Águia'],['lobo','Lobo']]})})}
  if(clsKey==='guerreiro'&&subKey==='mestre-batalha'){
    const n=[3,3,3,7,7,10,10,15,15].filter(hits).length;
    if(n>0)groups.push({key:'manobras',label:'Manobras do Mestre de Batalha',
      count:n,multi:true,options:MANEUVERS})}
  if(clsKey==='patrulheiro'&&subKey==='mestre-feras'&&hits(3)
     &&!existing.companion)
    groups.push({key:'companion',label:'Companheiro animal',count:1,
      options:COMPANION_OPTIONS});
  if(clsKey==='monge'&&subKey==='quatro-elementos'){
    const n=[3,3,6,11,17].filter(hits).length;
    if(n>0)groups.push({key:'disciplinas',label:'Disciplinas Elementais',
      count:n,multi:true,options:ELEMENTAL_DISCIPLINES})}
  if(clsKey==='bardo'&&subKey==='conhecimento'&&hits(3))
    groups.push({key:'loreSkills',
      label:'Proficiências Bônus do Conhecimento (3 perícias)',count:3,
      multi:true,options:SKILLS.map(sk=>[sk[0],sk[1]])});
  if(clsKey==='patrulheiro'&&subKey==='cacador'){
    if(hits(3))groups.push({key:'hunterPrey',label:'Presa do Caçador',
      count:1,options:[['colossos','Matador de Colossos (+1d8 em alvo ferido)'],
      ['gigantes','Matador de Gigantes (reação contra Grande+)'],
      ['hordas','Quebrador de Hordas (ataque extra em vizinho do alvo)']]});
    if(hits(7))groups.push({key:'hunterDefense',label:'Táticas Defensivas',
      count:1,options:[['fuga','Fuga da Horda'],['multiplos','Defesa contra Múltiplos Ataques'],
      ['vontade','Vontade de Aço']]});
    if(hits(11))groups.push({key:'hunterMulti',label:'Ataque Múltiplo',
      count:1,options:[['saraivada','Saraivada'],['giratorio','Ataque Giratório']]});
    if(hits(15))groups.push({key:'hunterSuperior',
      label:'Defesa do Caçador Superior',count:1,
      options:[['evasao','Evasão'],['mare','Resistência contra a Maré'],
      ['esquiva','Esquiva Sobrenatural']]})}
  if(clsKey==='patrulheiro'){
    const en=[1,6,14].filter(hits).length;
    if(en)groups.push({key:'favoredEnemies',label:'Inimigo Favorito',
      count:en,multi:true,options:FAVORED_ENEMIES.map(x=>[x,x])});
    const te=[1,6,10].filter(hits).length;
    if(te)groups.push({key:'favoredTerrains',label:'Terreno Favorito',
      count:te,multi:true,options:FAVORED_TERRAINS.map(x=>[x,x])})}
  const expGain=expertiseAllowance(clsKey,toLevel)
    -expertiseAllowance(clsKey,fromLevel);
  if(expGain>0&&skills){
    const opts=SKILLS.filter(sk=>skillProfLevel({skills},sk[0])===1)
      .map(sk=>[sk[0],sk[1]+' ('+sk[2]+')']);
    if(opts.length)groups.push({key:'expertise',
      label:'Especialização (proficiência ×2)',count:expGain,multi:true,
      options:opts,note:'Pode completar depois clicando na perícia da ficha.'})}
  return groups}
// ----- Contagem de truques/magias -----
function cantripsKnownFor(clsKey,level,subKey){
  let n=classCantripsKnown(clsKey,level);
  if(casterKindFor(clsKey,subKey)==='third')n=level>=10?3:2;
  if(clsKey==='druida'&&subKey==='terra'&&level>=2)n+=1; // truque bônus
  return n}
// Quantas magias escolher no total até o nível (conhecidas/preparadas/
// grimório). castMod entra nas preparadas.
function spellsToChooseFor(clsKey,level,castMod,subKey){
  const t=CLASS_TEMPLATES[clsKey];
  if(!t||!casterKindFor(clsKey,subKey))return 0;
  if(casterKindFor(clsKey,subKey)==='third')
    return level<3?0:[0,0,3,4,4,4,5,5,6,7,8,8,9,10,10,10,11,11,12,13][Math.min(20,level)-1];
  const lv=Math.max(1,Math.min(20,+level||1));
  if(clsKey==='mago')return 6+2*(lv-1); // grimório
  if(clsKey==='clerigo'||clsKey==='druida')
    return Math.max(1,lv+(castMod||0)); // preparadas
  if(clsKey==='paladino')
    return lv<2?0:Math.max(1,Math.floor(lv/2)+(castMod||0));
  let n=classSpellsToChoose(clsKey,lv,castMod);
  if(clsKey==='bardo'&&subKey==='conhecimento'&&lv>=6)n+=2;
  return n}
function spellChooseLabelFor(clsKey){
  if(clsKey==='mago')return 'magias no grimório';
  return spellChooseLabel(clsKey)}
// Segredos Mágicos: bardo escolhe de qualquer classe nesses níveis.
function spellPickAnyClass(clsKey,subKey,newLevel){
  return clsKey==='bardo'&&([10,14,18].includes(newLevel)
    ||(subKey==='conhecimento'&&newLevel===6))}
function spellPickOptions(clsKey,subKey,newLevel,kind){
  const maxLv=maxSpellLevelFor(clsKey,newLevel,subKey);
  let pool;
  if(kind==='spell'&&spellPickAnyClass(clsKey,subKey,newLevel))
    pool=COMPENDIUM_SPELLS.filter(sp=>sp.level>=1&&sp.level<=maxLv);
  else pool=(CLASS_SPELL_LISTS[casterKindFor(clsKey,subKey)==='third'?'mago':clsKey]||[])
    .map(n=>COMPENDIUM_SPELLS.find(sp=>sp.name===n)).filter(Boolean)
    .filter(sp=>kind==='cantrip'?sp.level===0
      :(sp.level>=1&&sp.level<=maxLv));
  return pool.sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name))}
// ----- ASI / talentos -----
function asiAttrBonus(choice){
  if(!choice)return{};
  if(choice.mode==='plus2'&&ATTRS.includes(choice.attr))
    return{[choice.attr]:2};
  if(choice.mode==='plus1plus1'&&Array.isArray(choice.attrs))
    {const out={};choice.attrs.slice(0,2).forEach(a=>{
      if(ATTRS.includes(a))out[a]=(out[a]||0)+1});return out}
  if(choice.mode==='feat'){
    // +1 SÓ em meio-talento e SÓ num atributo que ele concede.
    const fa=featAbilityOf(featByName(choice.feat));
    if(fa&&fa.choices.includes(choice.featAttr))
      return{[choice.featAttr]:fa.amount};
    return{}}
  return{}}
function asiChoiceText(choice){
  if(!choice)return'';
  if(choice.mode==='plus2')return '+2 em '+choice.attr;
  if(choice.mode==='plus1plus1')
    return '+1 em '+(choice.attrs||[]).join(' e +1 em ');
  if(choice.mode==='feat'){const fa=featAbilityOf(featByName(choice.feat));
    return 'talento '+choice.feat
      +(fa&&fa.choices.includes(choice.featAttr)
        ?' (+'+fa.amount+' em '+choice.featAttr+')':'')}
  return''}
function validateAsiChoice(c,choice){
  const errors=[];
  if(!choice||!['plus2','plus1plus1','feat'].includes(choice.mode))
    return['escolha o aumento de atributo ou talento'];
  const bonus=asiAttrBonus(choice);
  if(choice.mode==='plus2'&&!ATTRS.includes(choice.attr))
    errors.push('escolha o atributo do +2');
  if(choice.mode==='plus1plus1'){
    const a=choice.attrs||[];
    if(a.length!==2||a[0]===a[1]||!a.every(x=>ATTRS.includes(x)))
      errors.push('escolha dois atributos diferentes p/ +1/+1')}
  if(choice.mode==='feat'){
    const feat=featByName(choice.feat);
    if(!feat)errors.push('talento inválido: '+choice.feat);
    else{
      if((c.feats||[]).includes(feat.name))
        errors.push(c.name+' já tem o talento '+feat.name);
      const fa=featAbilityOf(feat);
      if(!fa){
        // Talento comum NÃO dá atributo: featAttr junto é escolha
        // inválida (estado velho ou forjado) — nunca vira +1.
        if(choice.featAttr)
          errors.push(feat.name+' é talento comum e não concede '
            +'aumento de atributo — o +1 em '+choice.featAttr
            +' não vale; escolha o talento sem atributo ou um '
            +'meio-talento')}
      else if(!fa.choices.includes(choice.featAttr))
        errors.push(feat.name+' pede +'+fa.amount+' em '
          +fa.choices.join(' ou '));
      if(feat.name==='Conjurador de Guerra'
         &&!casterKindFor(classKeyOfChar(c),c.subclass))
        errors.push('Conjurador de Guerra exige uma classe conjuradora');
      if(feat.name==='Agarrador'&&c.attrs.FOR<13)
        errors.push('Agarrador exige FOR 13');
      // ETAPA 5: pré-requisitos e escolhas dos talentos que ensinam
      // valem na prévia E na validação do mestre (anti-forja).
      if(feat.name==='Duelista Defensivo'&&c.attrs.DES<13)
        errors.push('Duelista Defensivo exige DES 13');
      if(feat.name==='Líder Inspirador'&&c.attrs.CAR<13)
        errors.push('Líder Inspirador exige CAR 13');
      if(FEAT_TEACH[feat.name])
        validateFeatTeaching(c,feat.name,choice.featChoices)
          .forEach(e=>errors.push(e))}}
  Object.keys(bonus).forEach(a=>{
    if(c.attrs[a]+bonus[a]>20)
      errors.push(a+' passaria de 20 ('+c.attrs[a]+' + '+bonus[a]
        +') — escolha outro atributo/talento')});
  return errors}
// Aplica talento (sem o PV do Robusto, que depende do nível: quem chama soma).
function applyFeatEffects(c,featName,featAttr,featChoices){
  if(!c.feats.includes(featName))c.feats.push(featName);
  if(featName==='Alerta')c.initOther=(+c.initOther||0)+5;
  if(featName==='Resiliente'&&ATTRS.includes(featAttr))
    c.saves[featAttr]=true;
  if(featName==='Sortudo'&&!c.resources.some(r=>r.name==='Pontos de Sorte'))
    c.resources.push(sanitizeResource({name:'Pontos de Sorte',total:3,
      used:0,recharge:'longo'}));
  if(featName==='Móvel')c.speedM=(Number(c.speedM)||9)+3;
  if(featName==='Adepto Metamágico'){
    const res=(c.resources||[]).find(r=>/feitiçaria/i.test(r.name||''));
    if(res)res.total=(Number(res.total)||0)+2;
    if(!res)c.resources.push(sanitizeResource(
      {name:'Pontos de Feitiçaria',total:2,used:0,recharge:'longo'}))}
  if(featName==='Venenoso'&&!c.resources.some(r=>r.name==='Doses de Veneno'))
    c.resources.push(sanitizeResource({name:'Doses de Veneno',
      total:Math.max(1,charProfBonus(c)),used:0,recharge:'longo'}));
  // ETAPA 5: talentos que ENSINAM (magia/manobra/perícia/estilo/
  // invocação/tipo de dano) gravam a escolha na ficha de verdade.
  if(FEAT_TEACH[featName])
    applyFeatTeaching(c,featName,featChoices||{});
  // O atributo do +1 fica guardado (Telecinético usa ele na CD do
  // empurrão; Adepto Elemental e outros podem precisar depois).
  if(featAttr&&ATTRS.includes(featAttr)){
    if(!c.featChoices||typeof c.featChoices!=='object')
      c.featChoices={};
    const cur=c.featChoices[featName];
    c.featChoices[featName]={...(cur&&typeof cur==='object'?cur:{}),
      attr:featAttr}}}
// ============================================================
// ETAPA 5 — TALENTOS QUE ENSINAM: a escolha abre na criação e na
// subida de nível (validateAsiChoice confere; o mestre valida a
// proposta com as MESMAS regras) e entra na ficha funcionando:
// magias viram entradas de c.spells (uso grátis 1×/descanso longo
// via invocationResource, igual às invocações), manobras entram em
// c.choices.manobras com dado de superioridade, perícias marcam
// c.skills, estilo entra em c.choices.fightingStyle(2).
// ============================================================
const FEAT_TEACH={
 'Iniciado em Magia':{kind:'spells',classChoice:true,cantrips:2,
   spells:1,spellLevel:1,freeCast:true},
 'Iniciado de Artífice':{kind:'spells',classFixed:'mago',cantrips:1,
   spells:1,spellLevel:1,freeCast:true},
 'Franco-atirador Arcano':{kind:'spells',classChoice:true,cantrips:1,
   cantripAttackOnly:true},
 'Conjurador de Rituais':{kind:'spells',classChoice:true,spells:2,
   spellLevel:1,ritualOnly:true},
 'Toque Feérico':{kind:'spells',fixedSpells:['Passo Nebuloso'],
   spells:1,spellLevel:1,spellSchools:['adivinhação','encantamento'],
   freeCast:true},
 'Toque Sombrio':{kind:'spells',fixedSpells:['Invisibilidade'],
   spells:1,spellLevel:1,spellSchools:['ilusão','necromancia'],
   freeCast:true},
 'Telefata':{kind:'spells',fixedSpells:['Detectar Pensamentos'],
   freeCast:true},
 'Telecinético':{kind:'spells',fixedSpells:['Mão Mágica']},
 'Adepto Marcial':{kind:'maneuvers',count:2},
 'Adepto Metamágico':{kind:'metamagic',count:2},
 'Perito':{kind:'skills',count:3},
 'Perito em Perícia':{kind:'skill-expertise',count:1},
 'Iniciado em Luta':{kind:'style',count:1},
 'Adepto Místico':{kind:'invocation',count:1},
 'Adepto Elemental':{kind:'dmgtype',count:1}};
const FEAT_DMG_TYPES=['ácido','fogo','frio','relâmpago','veneno'];
function featTeachSpec(name){return FEAT_TEACH[name]||null}
function featSpellPool(c,spec,clsKey,kind){
  const list=(CLASS_SPELL_LISTS[clsKey]||[])
    .map(n=>COMPENDIUM_SPELLS.find(sp=>sp.name===n)).filter(Boolean);
  return list.filter(sp=>{
    if(kind==='cantrip'){
      if(sp.level!==0)return false;
      if(spec.cantripAttackOnly
         &&!(sp.effect==='ataque'||sp.dmgFormula))return false;
      return true}
    if(sp.level<1||sp.level>(spec.spellLevel||1))return false;
    if(spec.ritualOnly&&!sp.ritual)return false;
    if(spec.spellSchools&&!spec.spellSchools
      .includes(normFxName(sp.school)))return false;
    return true})}
// Confere as escolhas de um talento que ensina. Devolve erros ([] =
// ok). Usada na prévia local E na validação do mestre — escolha
// forjada/incompleta não passa.
function validateFeatTeaching(c,featName,ch){
  const spec=FEAT_TEACH[featName];if(!spec)return[];
  ch=ch||{};const errs=[];
  const bad=m=>errs.push(featName+': '+m);
  if(spec.kind==='spells'){
    const clsKey=spec.classFixed||ch.classKey;
    if(spec.classChoice&&!CLASS_SPELL_LISTS[clsKey])
      bad('escolha a classe da lista de magias');
    if(clsKey&&CLASS_SPELL_LISTS[clsKey]){
      const cantrips=(Array.isArray(ch.cantrips)?ch.cantrips:[])
        .filter(Boolean);
      const spells=(Array.isArray(ch.spells)?ch.spells:[])
        .filter(Boolean);
      const poolC=featSpellPool(c,spec,clsKey,'cantrip')
        .map(s=>s.name),poolS=featSpellPool(c,spec,clsKey,'spell')
        .map(s=>s.name);
      if(cantrips.length!==(spec.cantrips||0))
        bad('escolha '+(spec.cantrips||0)+' truque(s) da lista');
      cantrips.forEach(n=>{if(!poolC.includes(n))
        bad('truque fora da lista: '+n)});
      if(new Set(cantrips).size!==cantrips.length)
        bad('truques repetidos');
      if(spells.length!==(spec.spells||0))
        bad('escolha '+(spec.spells||0)+' magia(s)');
      spells.forEach(n=>{if(!poolS.includes(n))
        bad('magia fora da lista/regras do talento: '+n)});
      if(new Set(spells).size!==spells.length)
        bad('magias repetidas')}}
  else if(spec.kind==='maneuvers'){
    const picks=(Array.isArray(ch.maneuvers)?ch.maneuvers:[])
      .filter(Boolean);
    if(picks.length!==spec.count)
      bad('escolha '+spec.count+' manobras');
    picks.forEach(k=>{if(!MANEUVERS.some(m=>m[0]===k))
      bad('manobra desconhecida: '+k)});
    if(new Set(picks).size!==picks.length)bad('manobras repetidas')}
  else if(spec.kind==='metamagic'){
    const picks=(Array.isArray(ch.metamagics)?ch.metamagics:[])
      .filter(Boolean);
    if(picks.length!==spec.count)
      bad('escolha '+spec.count+' metamagias');
    picks.forEach(k=>{if(typeof METAMAGIC_DEFS==='undefined'
      ||!METAMAGIC_DEFS[k])bad('metamagia desconhecida: '+k)});
    if(new Set(picks).size!==picks.length)bad('metamagias repetidas')}
  else if(spec.kind==='skills'){
    const picks=(Array.isArray(ch.skills)?ch.skills:[])
      .filter(Boolean);
    if(picks.length!==spec.count)
      bad('escolha '+spec.count+' perícias');
    picks.forEach(k=>{if(!skillByKey(k))
      bad('perícia desconhecida: '+k);
      else if(skillProfLevel(c,k)>=1)
        bad(skillNameOf(k)+' já é proficiente — escolha outra '
          +'perícia (ou ferramenta, com o mestre)')});
    if(new Set(picks).size!==picks.length)bad('perícias repetidas')}
  else if(spec.kind==='skill-expertise'){
    const prof=ch.skillProf,exp=ch.skillExpertise;
    if(!skillByKey(prof||''))bad('escolha a perícia da proficiência');
    if(!skillByKey(exp||''))bad('escolha a perícia da especialização');
    if(prof&&exp&&skillProfLevel(c,exp)<1&&exp!==prof)
      bad('a especialização pede uma perícia já proficiente '
        +'(pode ser a que o talento acabou de dar)')}
  else if(spec.kind==='style'){
    if(!FIGHTING_STYLES.some(s=>s[0]===ch.style))
      bad('escolha um Estilo de Luta');
    else if(typeof hasFightingStyle==='function'
       &&hasFightingStyle(c,ch.style))
      bad('você já tem esse Estilo de Luta')}
  else if(spec.kind==='invocation'){
    const key=ch.invocation;
    if(!key||!INVOCATIONS.some(i=>i[0]===key))
      bad('escolha uma Invocação Mística');
    else{
      const d=invocationDef(key);
      const isWarlock=classKeyOfChar(c)==='bruxo';
      // Pré-requisito de invocação só vale p/ bruxo que o cumpre
      // (regra do talento): sem ser bruxo, só invocação SEM pré-req.
      if(d.level||d.pact||d.spellKnown){
        if(!isWarlock)
          bad('essa invocação tem pré-requisito — só bruxo que o '
            +'cumpre pode escolhê-la pelo talento');
        else{const pr=invocationPrereq(key,
          {level:+c.level||1,pactBoon:(c.choices||{}).pactBoon,
           spellsKnown:(c.spells||[]).map(s=>s.name)});
          if(pr)bad(pr)}}}}
  else if(spec.kind==='dmgtype'){
    if(!FEAT_DMG_TYPES.includes(ch.dmgType))
      bad('escolha o tipo de dano (ácido, fogo, frio, relâmpago '
        +'ou veneno)')}
  return errs}
// Grava a escolha do talento na ficha (idempotente por talento:
// reaplicar não duplica magia/manobra/perícia).
function applyFeatTeaching(c,featName,ch){
  const spec=FEAT_TEACH[featName];if(!spec)return;
  ch=ch||{};
  if(!c.featChoices||typeof c.featChoices!=='object')c.featChoices={};
  c.featChoices[featName]=JSON.parse(JSON.stringify(ch));
  if(spec.kind==='spells'){
    const addSpell=(name,opts)=>{
      opts=opts||{};
      let sp=c.spells.find(s=>s.name===name);
      if(!sp){const entry=COMPENDIUM_SPELLS.find(s=>s.name===name);
        if(!entry)return;
        sp=sanitizeSpell({...entry,id:uid()});c.spells.push(sp)}
      sp.featSource=featName;
      if(opts.ritualOnly)sp.ritualOnly=true;
      if(opts.freeCast){
        const rName='Talento: '+featName;
        sp.invocationResource=rName;sp.invocationFree=false;
        if(!c.resources.some(r=>r.name===rName))
          c.resources.push(sanitizeResource({name:rName,total:1,
            used:0,recharge:'longo'}))}};
    (spec.fixedSpells||[]).forEach(n=>addSpell(n,
      {freeCast:!!spec.freeCast}));
    (Array.isArray(ch.cantrips)?ch.cantrips:[]).filter(Boolean)
      .forEach(n=>addSpell(n,{}));
    (Array.isArray(ch.spells)?ch.spells:[]).filter(Boolean)
      .forEach(n=>addSpell(n,
      {freeCast:!!spec.freeCast,ritualOnly:!!spec.ritualOnly}))}
  else if(spec.kind==='maneuvers'){
    if(!c.choices||typeof c.choices!=='object')c.choices={};
    const cur=Array.isArray(c.choices.manobras)?c.choices.manobras:[];
    (Array.isArray(ch.maneuvers)?ch.maneuvers:[]).filter(Boolean)
      .forEach(k=>{if(!cur.includes(k))cur.push(k)});
    c.choices.manobras=cur;
    const res=(c.resources||[]).find(r=>r.name==='Dados de Superioridade');
    if(res)res.total=(Number(res.total)||0)+1;
    else c.resources.push(sanitizeResource(
      {name:'Dados de Superioridade',total:1,used:0,recharge:'curto'}))}
  else if(spec.kind==='metamagic'){
    if(!c.choices||typeof c.choices!=='object')c.choices={};
    const cur=Array.isArray(c.choices.metamagic)
      ?c.choices.metamagic:[];
    (Array.isArray(ch.metamagics)?ch.metamagics:[]).filter(Boolean)
      .forEach(k=>{if(!cur.includes(k))cur.push(k)});
    c.choices.metamagic=cur}
  else if(spec.kind==='skills'){
    (Array.isArray(ch.skills)?ch.skills:[]).filter(Boolean)
      .forEach(k=>{if(skillProfLevel(c,k)<1)c.skills[k]=1})}
  else if(spec.kind==='skill-expertise'){
    if(ch.skillProf&&skillProfLevel(c,ch.skillProf)<1)
      c.skills[ch.skillProf]=1;
    if(ch.skillExpertise)c.skills[ch.skillExpertise]=2}
  else if(spec.kind==='style'){
    if(!c.choices||typeof c.choices!=='object')c.choices={};
    if(!c.choices.fightingStyle)c.choices.fightingStyle=ch.style;
    else if(!c.choices.fightingStyle2)
      c.choices.fightingStyle2=ch.style}
  else if(spec.kind==='invocation'&&ch.invocation){
    if(!c.choices||typeof c.choices!=='object')c.choices={};
    const cur=Array.isArray(c.choices.invocations)
      ?c.choices.invocations:[];
    if(!cur.includes(ch.invocation))cur.push(ch.invocation);
    c.choices.invocations=cur;
    if(typeof ensureInvocationSpells==='function')
      ensureInvocationSpells(c)}}
// HTML dos seletores de escolha de um talento que ensina. `mk`
// monta o atributo data-* do campo (nível: data-lu-tc; assistente:
// data-wiz-tc="nível|campo"). Campos: classKey, cantrips|i,
// spells|i, maneuvers|i, metamagics|i, skills|i, skillProf,
// skillExpertise, style, invocation, dmgType.
function featTeachPickerHtml(featName,fc,mk){
  const spec=FEAT_TEACH[featName];if(!spec)return'';
  fc=fc||{};
  const sel=(field,options,cur,ph)=>{
    return '<select '+mk(field)+'><option value="">'+(ph||'(escolha)')
      +'</option>'+options.map(o=>{
        const v=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;
        return '<option value="'+esc(v)+'"'
          +(cur===v?' selected':'')+'>'+esc(l)+'</option>'}).join('')
      +'</select>'};
  const rows=(field,n,options,cur)=>{
    let h='';
    for(let i=0;i<n;i++)h+=sel(field+'|'+i,options,
      (cur||[])[i]||'');
    return h};
  let h='<div class="row" style="flex-wrap:wrap;gap:4px">';
  if(spec.kind==='spells'){
    const clsKey=spec.classFixed||fc.classKey||'';
    if(spec.classChoice)
      h+='<label class="small">Lista: '+sel('classKey',
        Object.keys(CLASS_SPELL_LISTS).map(k=>[k,
          (CLASS_TEMPLATES[k]||{}).name||k]),clsKey)+'</label>';
    if(clsKey){
      if(spec.cantrips)h+='<label class="small">Truques: '
        +rows('cantrips',spec.cantrips,
          featSpellPool(null,spec,clsKey,'cantrip').map(s=>s.name),
          fc.cantrips)+'</label>';
      if(spec.spells)h+='<label class="small">Magias: '
        +rows('spells',spec.spells,
          featSpellPool(null,spec,clsKey,'spell').map(s=>s.name),
          fc.spells)+'</label>'}
    if(spec.fixedSpells)h+='<span class="small">Fixa(s) do talento: '
      +'<b>'+spec.fixedSpells.map(esc).join(', ')+'</b>'
      +(spec.freeCast?' (1× grátis/descanso longo cada)':'')
      +'</span>'}
  else if(spec.kind==='maneuvers')
    h+='<label class="small">Manobras: '+rows('maneuvers',spec.count,
      MANEUVERS,fc.maneuvers)+'</label>';
  else if(spec.kind==='metamagic')
    h+='<label class="small">Metamagias: '+rows('metamagics',
      spec.count,Object.keys(METAMAGIC_DEFS||{}).map(k=>[k,
        METAMAGIC_DEFS[k].name]),fc.metamagics)+'</label>';
  else if(spec.kind==='skills')
    h+='<label class="small">Perícias: '+rows('skills',spec.count,
      SKILLS.map(s=>[s[0],s[1]]),fc.skills)+'</label>';
  else if(spec.kind==='skill-expertise')
    h+='<label class="small">Proficiência: '+sel('skillProf',
        SKILLS.map(s=>[s[0],s[1]]),fc.skillProf||'')+'</label>'
      +'<label class="small">Especialização: '+sel('skillExpertise',
        SKILLS.map(s=>[s[0],s[1]]),fc.skillExpertise||'')+'</label>';
  else if(spec.kind==='style')
    h+='<label class="small">Estilo: '+sel('style',FIGHTING_STYLES,
      fc.style||'')+'</label>';
  else if(spec.kind==='invocation')
    h+='<label class="small">Invocação: '+sel('invocation',
      INVOCATIONS,fc.invocation||'')+'</label>';
  else if(spec.kind==='dmgtype')
    h+='<label class="small">Tipo de dano: '+sel('dmgType',
      FEAT_DMG_TYPES,fc.dmgType||'')+'</label>';
  return h+'</div>'}
// Aplica um campo do seletor (data-*-tc) no objeto featChoices.
function featTeachSetField(fc,field,value){
  fc=fc||{};
  const[fieldName,idxRaw]=String(field).split('|');
  if(idxRaw!==undefined){
    const arr=Array.isArray(fc[fieldName])?[...fc[fieldName]]:[];
    arr[+idxRaw]=value;
    fc[fieldName]=arr}
  else fc[fieldName]=value;
  return fc}
// Adiciona magias concedidas que faltam; devolve os nomes adicionados.
function innateSpellsFor(raceKey,level){
  const race=(typeof RACES!=='undefined')?RACES[raceKey]:null;
  if(!race)return[];
  const out=[];
  if(race.cantrip)out.push(); // truque escolhido fica no assistente
  (race.innate||[]).forEach(([name,minLv])=>{
    if(level>=minLv&&!out.includes(name))out.push(name)});
  if(raceKey==='tiefling'){
    out.push('Taumaturgia');
    if(level>=3)out.push('Repreensão Infernal');
    if(level>=5)out.push('Escuridão')}
  if(raceKey==='gnomo-floresta')out.push('Ilusão Menor');
  if(raceKey==='clerigo')out.push();
  return[...new Set(out)]}
function ensureInnateSpells(c){
  migrateCharStage3(c);
  const wanted=innateSpellsFor(raceKeyOfChar(c),c.level);
  if(!Array.isArray(c.innateSpells))c.innateSpells=[];
  const added=[];
  wanted.forEach(name=>{
    if(!c.innateSpells.includes(name))c.innateSpells.push(name);
    if(!c.spells.some(s=>s.name===name)){
      const entry=COMPENDIUM_SPELLS.find(s=>s.name===name);
      if(entry){c.spells.push(sanitizeSpell({...entry,id:uid()}));
        added.push(name);
        const sp=entry;
        if(sp.level>0&&!c.resources.some(r=>r.name==='Inata: '+name))
          c.resources.push(sanitizeResource(
            {name:'Inata: '+name,total:1,used:0,recharge:'longo'}))}}});
  return added}
function ensureGrantedSpells(c){
  migrateCharStage3(c);
  // ETAPA 7: magias concedidas de CADA classe/subclasse, pelo
  // nível daquela classe.
  const wanted=[];
  charClasses(c).forEach(e=>{
    grantedSpellsFor(e.key,e.subclass||'',e.level,
      c.choices&&c.choices.terrain)
      .forEach(n=>{if(!wanted.includes(n))wanted.push(n)})});
  const added=[];
  wanted.forEach(name=>{
    if(!c.grantedSpells.includes(name))c.grantedSpells.push(name);
    if(!c.spells.some(s=>s.name===name)){
      const entry=COMPENDIUM_SPELLS.find(s=>s.name===name);
      if(entry){c.spells.push(sanitizeSpell({...entry,id:uid()}));
        added.push(name)}}});
  return added}
// ----- Prévia / validação / aplicação da subida de nível -----
function levelUpPreview(c,choices){
  choices=choices||{};migrateChar5e(c);
  // ETAPA 7: a subida é numa CLASSE (a atual ou uma nova). oldLevel/
  // newLevel = nível NA CLASSE alvo; totalOld/totalNew = nível total.
  const classes=charClasses(c);
  const targetKey=(choices.classKey&&CLASS_TEMPLATES[choices.classKey])
    ?choices.classKey:classKeyOfChar(c);
  const clsKey=targetKey,t=CLASS_TEMPLATES[clsKey]||null;
  const entry=classes.find(e=>e.key===clsKey)||null;
  const isNewClass=!entry;
  const classOld=entry?entry.level:0;
  const classNew=Math.min(20,classOld+1);
  const oldLevel=classOld,newLevel=classNew;
  const totalOld=totalLevelOf(c),totalNew=Math.min(20,totalOld+1);
  const entrySub=entry?(entry.subclass||''):'';
  const needsSubclass=!!t&&newLevel>=subclassLevelFor(clsKey)&&!entrySub;
  const subKey=entrySub||choices.subclass||'';
  const asiAt=asiLevelsFor(clsKey).includes(newLevel);
  const asi=asiAt?(choices.asi||null):null;
  const newAttrs={...c.attrs};
  Object.entries(asiAttrBonus(asi)).forEach(([a,v])=>
    newAttrs[a]=Math.min(20,newAttrs[a]+v));
  const poolEntry=(c.hitDicePool||[]).find(x=>x.key===clsKey);
  const hitDie=(poolEntry&&poolEntry.die)||(t?t.hitDie:8);
  const conOld=modOf(c.attrs.CON),conNew=modOf(newAttrs.CON);
  const robustoNew=asi&&asi.mode==='feat'&&asi.feat==='Robusto';
  const extras=(robustoNew?2*totalNew:(c.feats.includes('Robusto')?2:0))
    +(subKey==='draconica'?(entrySub?1:classNew):0)
    +(raceKeyOfChar(c)==='anao-colina'?1:0)
    +(conNew-conOld)*totalNew;
  const hpGainMedia=Math.max(1,hitDie/2+1+conNew)+extras;
  const hpGainRoll=roll=>Math.max(1,Math.round(roll)+conNew)+extras;
  const castAttr=castAttrFor(clsKey,subKey);
  const castOld=modOf(c.attrs[castAttr]),castNew=modOf(newAttrs[castAttr]);
  let cantripDelta=0,spellDelta=0,spellLabel='';
  if(t&&casterKindFor(clsKey,subKey)){
    cantripDelta=Math.max(0,cantripsKnownFor(clsKey,newLevel,subKey)
      -cantripsKnownFor(clsKey,oldLevel,entrySub));
    spellDelta=Math.max(0,spellsToChooseFor(clsKey,newLevel,castNew,subKey)
      -spellsToChooseFor(clsKey,oldLevel,castOld,entrySub));
    spellLabel=spellChooseLabelFor(clsKey)}
  // Espaços: ANTES (ficha atual) e DEPOIS (simulando a classe alvo
  // um nível acima) — combinados + pacto separado (etapa 7).
  const simClasses=classes.map(e=>e.key===clsKey
    ?{key:e.key,level:classNew,subclass:subKey}
    :{key:e.key,level:e.level,subclass:e.subclass||''});
  if(isNewClass)simClasses.push({key:clsKey,level:1,
    subclass:subKey});
  const sim={...c,classes:simClasses};
  const hasCaster=x=>nonPactCasters(x).length>0
    ||classLevelOf(x,'bruxo')>0;
  const slotsOld=hasCaster(c)?slotsForChar(c,null):null;
  const slotsNew=hasCaster(sim)?slotsForChar(sim,null):null;
  const pactOld=pactSeparate(c)?pactPoolFor(c,null):null;
  const pactNew=pactSeparate(sim)?pactPoolFor(sim,null):null;
  // existing = só o que já está na ficha: escolha desta subida continua
  // no grupo p/ ser validada e aplicada (terreno, ancestral, estilo...).
  // CORREÇÃO FINAL 2: o pacto sendo escolhido NESTA subida entra
  // como pactHint — é ele que decide se o Livro das Sombras (Tomo)
  // ou a forma do familiar (Corrente) aparecem; sem isso o grupo
  // do Tomo nascia p/ qualquer pacto.
  const groups=choiceGroupsFor(clsKey,subKey,oldLevel,newLevel,
    c.choices,c.skills,
    (choices.choices&&choices.choices.pactBoon)
      ||(c.choices&&c.choices.pactBoon)||'');
  // ETAPA 7: perícia concedida pela tabela de multiclasse.
  if(isNewClass&&MC_PROFS[clsKey]&&MC_PROFS[clsKey].skillChoice){
    const sc=MC_PROFS[clsKey].skillChoice;
    groups.push({key:'mcSkill',
      label:'Perícia da multiclasse ('+(CLASS_TEMPLATES[clsKey]
        ?CLASS_TEMPLATES[clsKey].name:clsKey)+')',
      count:sc.count,multi:sc.count>1,
      options:sc.list==='any'?SKILLS.map(sk=>[sk[0],sk[1]])
        :(CLASS_SKILL_CHOICES[clsKey]
          ?CLASS_SKILL_CHOICES[clsKey].list:[])
          .map(k=>[k,skillNameOf(k)])})}
  const prereq=isNewClass?mcPrereqCheck(c,clsKey)
    :{ok:true,problems:[]};
  return{clsKey,template:t,oldLevel,newLevel,totalOld,totalNew,
    classOld,classNew,isNewClass,entrySubclass:entrySub,prereq,
    needsSubclass,subKey,
    subclass:subclassOf(clsKey,subKey),asiAt,asi,newAttrs,hitDie,
    conOld,conNew,extras,hpGainMedia,hpGainRoll,
    features:classFeaturesAt(clsKey,newLevel)
      .filter(f=>f[0]!==ASI_FEATURE[0]),
    subclassFeatures:subclassFeaturesAt(clsKey,subKey,newLevel),
    grantedNew:grantedSpellsFor(clsKey,subKey,newLevel,
      (choices.choices&&choices.choices.terrain)
        ||(c.choices&&c.choices.terrain))
      .filter(n=>!c.spells.some(s=>s.name===n)),
    cantripDelta,spellDelta,spellLabel,
    maxSpellLevel:t?maxSpellLevelFor(clsKey,newLevel,subKey):0,
    slotsOld,slotsNew,pactOld,pactNew,
    attacksOld:c.attacksPerAction||1,
    attacksNew:Math.max(c.attacksPerAction||1,
      attacksPerActionFor(sim)),
    resourcesOld:isNewClass?[]
      :classResourcesFor(clsKey,Math.max(1,oldLevel),c.attrs,entrySub),
    resourcesNew:classResourcesFor(clsKey,newLevel,newAttrs,subKey),
    profOld:profBonusForLevel(totalOld),profNew:profBonusForLevel(totalNew),
    speedDelta:t&&t.speed?t.speed(newLevel)-t.speed(Math.max(1,oldLevel)):0,
    choiceGroups:groups,xp:xpProgress(c)}}
function validateLevelUp(c,choices,opts){
  choices=choices||{};opts=opts||{};
  const errors=[],pv=levelUpPreview(c,choices);
  if(!pv.template)errors.push('classe desconhecida na ficha');
  if(pv.totalOld>=20)errors.push('nível máximo (20)');
  // ETAPA 7: classe nova exige os pré-requisitos dos DOIS lados.
  if(pv.isNewClass&&!pv.prereq.ok)
    errors.push(...pv.prereq.problems);
  if(choices.newLevel!==undefined&&+choices.newLevel!==pv.newLevel)
    errors.push('subida é p/ o nível '+pv.newLevel
      +' (um nível por vez), não '+choices.newLevel);
  const gate=levelUpGate(c,opts.actorRole||'gm',opts.sessionCharId);
  if(!gate.ok&&!opts.gmApproved)errors.push(gate.reason);
  if(!['media','rolar'].includes(choices.hpMode||'media'))
    errors.push('modo de PV inválido');
  if(choices.hpMode==='rolar'){
    const r=+choices.hpRoll;
    if(!Number.isInteger(r)||r<1||r>pv.hitDie)
      errors.push('rolagem do dado de vida deve ser 1–'+pv.hitDie)}
  if(pv.needsSubclass){
    if(!choices.subclass)errors.push('escolha a subclasse');
    else if(!subclassOf(pv.clsKey,choices.subclass))
      errors.push('subclasse inválida p/ '
        +(pv.template?pv.template.name:pv.clsKey))}
  else if(choices.subclass&&pv.entrySubclass
          &&choices.subclass!==pv.entrySubclass)
    errors.push('subclasse já definida ('
      +(subclassOf(pv.clsKey,pv.entrySubclass)||{}).name
      +') — trocar é com o mestre');
  else if(choices.subclass&&!pv.entrySubclass
          &&pv.newLevel<subclassLevelFor(pv.clsKey))
    errors.push('subclasse só no nível '+subclassLevelFor(pv.clsKey));
  if(pv.asiAt)errors.push(...validateAsiChoice(c,choices.asi));
  else if(choices.asi)errors.push('nível '+pv.newLevel
    +' não tem aumento de atributo/talento');
  const checkPicks=(picks,delta,kind,label)=>{
    const list=Array.isArray(picks)?picks:[];
    if(list.length>delta)errors.push(label+': no máximo '+delta
      +' neste nível (escolheu '+list.length+')');
    if(new Set(list).size!==list.length)
      errors.push(label+': escolha repetida');
    const options=spellPickOptions(pv.clsKey,pv.subKey,pv.newLevel,kind)
      .map(s=>s.name);
    list.forEach(n=>{
      if(!options.includes(n))errors.push(label+': '+n
        +' não está na lista da classe neste nível');
      else if(c.spells.some(s=>s.name===n))
        errors.push(label+': '+n+' já está na ficha')})};
  checkPicks(choices.cantrips,pv.cantripDelta,'cantrip','Truques');
  checkPicks(choices.spells,pv.spellDelta,'spell',
    pv.spellLabel||'Magias');
  const ch=choices.choices||{};
  pv.choiceGroups.forEach(g=>{
    const raw=ch[g.key];
    const list=g.multi?(Array.isArray(raw)?raw:(raw?[raw]:[]))
      :(raw?[raw]:[]);
    if(list.length>g.count)errors.push(g.label+': no máximo '
      +g.count+' (escolheu '+list.length+')');
    if(new Set(list).size!==list.length)
      errors.push(g.label+': escolha repetida');
    const valid=g.options.map(o=>o[0]);
    list.forEach(v=>{if(!valid.includes(v))
      errors.push(g.label+': opção inválida ('+v+')')});
    if(g.multi&&Array.isArray(c.choices[g.key]))
      list.forEach(v=>{if(c.choices[g.key].includes(v))
        errors.push(g.label+': '+v+' já escolhido antes')});
    if(g.key==='invocations')list.forEach(v=>{
      const pactFinal=ch.pactBoon||(c.choices||{}).pactBoon||'';
      const known=[...c.spells.map(x=>x.name),
        ...(choices.spells||[]),...(choices.cantrips||[])];
      const bad=invocationPrereq(v,{level:pv.newLevel,
        pactBoon:pactFinal,spellsKnown:known});
      if(bad)errors.push('Invocações: '
        +(pairLabel(INVOCATIONS,v)||v)+' — '+bad)});
    if(g.key==='expertise')list.forEach(k=>{
      if(skillProfLevel(c,k)!==1)
        errors.push('Especialização: '+skillNameOf(k)
          +' precisa estar proficiente (●) antes')})});
  return{ok:!errors.length,errors,preview:pv}}
// Aplica a subida (muta a ficha). Quem chama anuncia no chat/salva/renderiza.
function applyLevelUp(c,choices,opts){
  choices=choices||{};opts=opts||{};
  const v=validateLevelUp(c,choices,opts);
  if(!v.ok)return{ok:false,errors:v.errors};
  const pv=v.preview,summary={from:pv.oldLevel,to:pv.newLevel,
    totalFrom:pv.totalOld,totalTo:pv.totalNew,
    className:pv.template?pv.template.name:pv.clsKey,
    isNewClass:pv.isNewClass,
    features:[...pv.features,...pv.subclassFeatures].map(f=>f[0]),
    subclass:pv.subclass?pv.subclass.name:'',spellsAdded:[],
    grantedAdded:[],asiText:asiChoiceText(pv.asi),hpGain:0,hpRoll:null};
  if(pv.needsSubclass){
    const entsSC=charClasses(c);
    const entSC=entsSC.find(e=>e.key===pv.clsKey);
    if(entSC){entSC.subclass=choices.subclass;c.classes=entsSC}
    syncClassMirrors(c);
    if(!(c.traits||'').includes(pv.subclass.name))
      c.traits=(c.traits?c.traits+'\n':'')+'Subclasse: '+pv.subclass.name+'.'}
  const ch=choices.choices||{};
  pv.choiceGroups.forEach(g=>{
    const raw=ch[g.key];if(raw===undefined||raw===null||raw==='')return;
    const list=g.multi?(Array.isArray(raw)?raw:[raw]):[raw];
    if(g.key==='expertise'){list.forEach(k=>{c.skills[k]=2});return}
    if(g.key==='loreSkills'){list.forEach(k=>{
      if(skillProfLevel(c,k)<1)c.skills[k]=1});return}
    if(g.key==='mcSkill'){list.forEach(k=>{
      if(skillProfLevel(c,k)<1)c.skills[k]=1});return}
    if(g.multi)c.choices[g.key]=[...(c.choices[g.key]||[]),...list];
    else c.choices[g.key]=list[0]});
  // CORREÇÃO FINAL 2: gravou pacto que não é o Tomo, o registro
  // dos truques do Livro das Sombras não fica na ficha (e o da
  // forma do familiar só fica com a Corrente) — mesmo que uma
  // proposta antiga/forjada tenha trazido a escolha junto.
  if(c.choices&&c.choices.pactBoon){
    if(c.choices.pactBoon!=='tomo')delete c.choices.tomeCantrips;
    if(c.choices.pactBoon!=='corrente')delete c.choices.familiarForm}
  if(pv.asi){
    Object.entries(asiAttrBonus(pv.asi)).forEach(([a,val])=>
      c.attrs[a]=Math.min(20,c.attrs[a]+val));
    if(pv.asi.mode==='feat')
      applyFeatEffects(c,pv.asi.feat,pv.asi.featAttr,
        pv.asi.featChoices)}
  // ETAPA 7: sobe NA CLASSE alvo (nova entra com nível 1);
  // c.level (total) é refeito pelos espelhos.
  const entsLU=charClasses(c);
  const entLU=entsLU.find(e=>e.key===pv.clsKey);
  if(entLU)entLU.level=pv.newLevel;
  else entsLU.push({key:pv.clsKey,level:pv.newLevel,
    subclass:pv.subKey||''});
  c.classes=entsLU;syncClassMirrors(c);
  let gain;
  if(choices.hpMode==='rolar'){summary.hpRoll=+choices.hpRoll;
    gain=pv.hpGainRoll(choices.hpRoll)}
  else gain=pv.hpGainMedia;
  summary.hpGain=gain;c.hpMax+=gain;c.hp+=gain;
  if(pv.subKey==='draconica'&&pv.needsSubclass){
    const dracoAc=13+modOf(c.attrs.DES);
    if(c.ac<=10+modOf(c.attrs.DES))c.ac=dracoAc}
  c.hitDicePool=Array.isArray(c.hitDicePool)?c.hitDicePool:[];
  let poolLU=c.hitDicePool.find(x=>x.key===pv.clsKey);
  if(!poolLU){poolLU={key:pv.clsKey,die:pv.hitDie,total:0,left:0};
    c.hitDicePool.push(poolLU)}
  poolLU.die=pv.hitDie;poolLU.total+=1;poolLU.left+=1;
  syncClassMirrors(c);
  c.attacksPerAction=pv.attacksNew;
  if(pv.speedDelta)c.speedM=Math.max(0,(+c.speedM||9)+pv.speedDelta);
  // ETAPA 7: espaços combinados recalculados (pacto separado
  // quando for o caso), preservando os já gastos por nível.
  refreshSpellSlots(c);
  pv.resourcesNew.forEach(([name,total,recharge])=>{
    const ex=c.resources.find(r=>r.name===name);
    if(ex){ex.total=total;ex.recharge=recharge;
      ex.used=Math.min(ex.used,total)}
    else c.resources.push(sanitizeResource(
      {name,total,used:0,recharge}))});
  normalizeChannelDivinity(c);
  if(pv.isNewClass)summary.mcProfs=grantMcProfs(c,pv.clsKey);
  [...(choices.cantrips||[]),...(choices.spells||[])].forEach(name=>{
    const entry=COMPENDIUM_SPELLS.find(s=>s.name===name);
    if(entry&&!c.spells.some(s=>s.name===name)){
      c.spells.push(sanitizeSpell({...entry,id:uid()}));
      summary.spellsAdded.push(name)}});
  summary.grantedAdded=ensureGrantedSpells(c);
  ensureInvocationSpells(c);ensurePactEffects(c);
  c.features=featuresForChar(c).map(f=>f.name);
  c.levelUpReady=false;
  summary.innateAdded=ensureInnateSpells(c);
  migrateChar5e(c);
  return{ok:true,summary,preview:pv}}

// === CRIAÇÃO GUIADA D&D 5e: raças, proficiências, equipamento, magias ===
// Bônus padrão da raça; no modo flexível o jogador distribui o mesmo total
// de pontos (máx. +2 por atributo).
const RACES={
 humano:{name:'Humano',bonus:{FOR:1,DES:1,CON:1,INT:1,SAB:1,CAR:1},speedM:9,
  darkvisionM:0,skills:[],extraSkills:0,languages:'Comum + 1 idioma à escolha',
  traits:'Versátil: +1 em todos os atributos.'},
 'alto-elfo':{name:'Alto Elfo',bonus:{DES:2,INT:1},speedM:9,darkvisionM:18,
  skills:['percepcao'],extraSkills:0,languages:'Comum, Élfico + 1 idioma',
  traits:'Visão no escuro 18 m · Sentidos aguçados (Percepção) · Ancestral feérico (vantagem contra enfeitiçado, imune a sono mágico) · Transe (descanso em 4 h) · 1 truque de mago à escolha (INT).',cantrip:'mago'},
 'elfo-floresta':{name:'Elfo da Floresta',bonus:{DES:2,SAB:1},speedM:10.5,
  darkvisionM:18,skills:['percepcao'],extraSkills:0,languages:'Comum, Élfico',
  traits:'Visão no escuro 18 m · Sentidos aguçados (Percepção) · Ancestral feérico · Transe · Pés leves: pode se esconder em fenômeno natural leve.'},
 'anao-colina':{name:'Anão da Colina',bonus:{CON:2,SAB:1},speedM:7.5,
  darkvisionM:18,skills:[],extraSkills:0,languages:'Comum, Anão',
  traits:'Visão no escuro 18 m · Resistência anã (vantagem contra veneno, resistência a dano de veneno) · Tenacidade: +1 PV por nível.',hpPerLevel:1},
 'anao-montanha':{name:'Anão da Montanha',bonus:{CON:2,FOR:2},speedM:7.5,
  darkvisionM:18,skills:[],extraSkills:0,languages:'Comum, Anão',
  traits:'Visão no escuro 18 m · Resistência anã · Proficiência com armadura leve e média.'},
 'halfling-pes-leves':{name:'Halfling Pés-Leves',bonus:{DES:2,CAR:1},speedM:7.5,
  darkvisionM:0,skills:[],extraSkills:0,languages:'Comum, Halfling',
  traits:'Sortudo (rerola 1 natural em ataque/teste/resistência) · Bravura (vantagem contra amedrontado) · Ágil (atravessa espaço de criatura maior) · Furtivo natural (esconde-se atrás de criatura maior).'},
 'halfling-robusto':{name:'Halfling Robusto',bonus:{DES:2,CON:1},speedM:7.5,
  darkvisionM:0,skills:[],extraSkills:0,languages:'Comum, Halfling',
  traits:'Sortudo · Bravura · Ágil · Resistência robusta (vantagem contra veneno, resistência a dano de veneno).'},
 'gnomo-floresta':{name:'Gnomo da Floresta',bonus:{INT:2,DES:1},speedM:7.5,
  darkvisionM:18,skills:[],extraSkills:0,languages:'Comum, Gnômico',
  traits:'Visão no escuro 18 m · Esperteza gnômica (vantagem em resistência de INT/SAB/CAR contra magia) · Ilusão menor inata · Falar com animais pequenos.'},
 'gnomo-rochas':{name:'Gnomo das Rochas',bonus:{INT:2,CON:1},speedM:7.5,
  darkvisionM:18,skills:[],extraSkills:0,languages:'Comum, Gnômico',
  traits:'Visão no escuro 18 m · Esperteza gnômica · Conhecimento de artífice · Engenhoqueiro (pequenos aparelhos).'},
 'meio-elfo':{name:'Meio-Elfo',bonus:{CAR:2},bonusChoice:2,speedM:9,
  darkvisionM:18,skills:[],extraSkills:2,languages:'Comum, Élfico + 1 idioma',
  traits:'Visão no escuro 18 m · Ancestral feérico · Versatilidade: proficiência em 2 perícias à escolha · +2 CAR e +1 em dois outros atributos.'},
 'meio-orc':{name:'Meio-Orc',bonus:{FOR:2,CON:1},speedM:9,darkvisionM:18,
  skills:['intimidacao'],extraSkills:0,languages:'Comum, Orc',
  traits:'Visão no escuro 18 m · Ameaçador (Intimidação) · Resistência implacável (cai a 1 PV em vez de 0, 1×/descanso longo) · Ataques selvagens (dado extra no crítico corpo a corpo).'},
 tiefling:{name:'Tiefling',bonus:{CAR:2,INT:1},speedM:9,darkvisionM:18,
  skills:[],extraSkills:0,languages:'Comum, Infernal',
  traits:'Visão no escuro 18 m · Resistência infernal (resistência a dano de fogo) · Legado infernal: Taumaturgia; no nível 3, Repreensão Infernal 1×/dia; no nível 5, Escuridão 1×/dia (CAR).'},
 draconato:{name:'Draconato',bonus:{FOR:2,CAR:1},speedM:9,darkvisionM:0,
  skills:[],extraSkills:0,languages:'Comum, Dracônico',
  traits:'Ancestral dracônico: arma de sopro (2d6, cresce com o nível; resistência de DES/CON conforme o dragão) e resistência ao tipo de dano do dragão. Escolha a cor do dragão com o mestre.'},
"humano-variante":{"name": "Humano Variante", "bonus": {}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 1, "languages": "Comum + 1 idioma à escolha", "traits": "Versátil: +1 em dois atributos, 1 perícia à escolha e 1 talento (escolha com o mestre e anote na ficha).", "size": "Médio", "book": "Livro do Jogador", "bonusChoice": 2},
"drow":{"name": "Elfo Drow", "bonus": {"DES": 2, "CAR": 1}, "speedM": 9, "darkvisionM": 36, "skills": ["percepcao"], "extraSkills": 0, "languages": "Comum, Élfico", "traits": "Visão no escuro superior 36 m · Sentidos aguçados (Percepção) · Ancestral feérico · Transe · Sensibilidade à luz do sol (desvantagem em ataques/Percepção visual sob sol) · Magia drow: Luzes Dançantes; Fogo das Fadas 1×/dia (nv 3); Escuridão 1×/dia (nv 5), atributo CAR.", "size": "Médio", "book": "Livro do Jogador", "innate": [["Luzes Dançantes", 1], ["Fogo das Fadas", 3], ["Escuridão", 5]]},
"elfo-mar":{"name": "Elfo do Mar", "bonus": {"DES": 2, "CON": 1}, "speedM": 9, "darkvisionM": 18, "skills": ["percepcao"], "extraSkills": 0, "languages": "Comum, Élfico + 1 idioma", "traits": "Visão no escuro 18 m · Sentidos aguçados · Ancestral feérico · Transe · Natação 9 m · Fala com criaturas aquáticas de forma simples.", "size": "Médio", "book": "Livro do Jogador"},
"gnomo-profundezas":{"name": "Gnomo das Profundezas (Svirfneblin)", "bonus": {"INT": 2, "DES": 1}, "speedM": 7.5, "darkvisionM": 36, "skills": [], "extraSkills": 0, "languages": "Comum, Gnômico, Subterrâneo", "traits": "Visão no escuro superior 36 m · Esperteza gnômica (vantagem em resistência de INT/SAB/CAR contra magia) · Camuflagem de pedra (vantagem em Furtividade em terreno rochoso/subterrâneo).", "size": "Pequeno", "book": "Mordenkainen"},
"tiefling-abissal":{"name": "Tiefling Abissal", "bonus": {"CAR": 2, "CON": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Abissal", "traits": "Visão no escuro 18 m · Resistência a dano de veneno · Legado abissal: Taumaturgia; no nível 3, Repreensão Infernal 1×/dia; no nível 5, Escuridão 1×/dia (CAR).", "size": "Médio", "book": "Mordenkainen", "resist": ["veneno"], "innate": [["Taumaturgia", 1], ["Repreensão Infernal", 3], ["Escuridão", 5]]},
"genasi-terra":{"name": "Genasi da Terra", "bonus": {"CON": 2, "FOR": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Primordial", "traits": "Passos firmes em terreno difícil de terra/pedra · Passos sem Pegadas 1×/dia (CON).", "size": "Médio", "book": "Mordenkainen", "innate": [["Passos sem Pegadas", 1]]},
"genasi-ar":{"name": "Genasi do Ar", "bonus": {"CON": 2, "DES": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Primordial", "traits": "Respiração infinita (segura o fôlego sem limite) · Levitação 1×/dia (CON).", "size": "Médio", "book": "Mordenkainen", "innate": [["Levitação", 1]]},
"genasi-fogo":{"name": "Genasi do Fogo", "bonus": {"CON": 2, "INT": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Primordial", "traits": "Visão no escuro 18 m · Resistência a dano de fogo · Produzir Chama inata; Mãos Flamejantes 1×/dia no nível 3 (CON).", "size": "Médio", "book": "Mordenkainen", "resist": ["fogo"], "innate": [["Produzir Chama", 1], ["Mãos Flamejantes", 3]]},
"genasi-agua":{"name": "Genasi da Água", "bonus": {"CON": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Primordial", "traits": "Anfíbio (respira ar e água) · Natação 9 m · Criar ou Destruir Água 1×/dia no nível 3 (SAB).", "size": "Médio", "book": "Mordenkainen", "innate": [["Criar ou Destruir Água", 3]]},
"aasimar-protetor":{"name": "Aasimar Protetor", "bonus": {"CAR": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Celestial", "traits": "Visão no escuro 18 m · Resistência a dano necrótico e radiante · Mãos curativas: ação, cura PV = nível, 1×/dia (recurso na ficha) · Luz inata (CAR) · Transformação radiante no nível 3: voo e dano radiante extra 1×/turno por 1 min, 1×/dia.", "size": "Médio", "book": "Mordenkainen", "resist": ["necrótico", "radiante"], "innate": [["Luz", 1]], "resources": [["Mãos curativas (aasimar)", 1, "longo"], ["Transformação celestial", 1, "longo"]]},
"aasimar-caido":{"name": "Aasimar Caído", "bonus": {"CAR": 2, "FOR": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Celestial", "traits": "Visão no escuro 18 m · Resistência a dano necrótico e radiante · Mãos curativas: ação, cura PV = nível, 1×/dia (recurso na ficha) · Luz inata (CAR) · Transformação necrótica no nível 3: aura de medo e dano necrótico extra 1×/turno por 1 min, 1×/dia.", "size": "Médio", "book": "Mordenkainen", "resist": ["necrótico", "radiante"], "innate": [["Luz", 1]], "resources": [["Mãos curativas (aasimar)", 1, "longo"], ["Transformação celestial", 1, "longo"]]},
"aasimar-flagelador":{"name": "Aasimar Flagelador", "bonus": {"CAR": 2, "CON": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Celestial", "traits": "Visão no escuro 18 m · Resistência a dano necrótico e radiante · Mãos curativas: ação, cura PV = nível, 1×/dia (recurso na ficha) · Luz inata (CAR) · Transformação radiante consumidora no nível 3: luz, dano a si e aos vizinhos e dano radiante extra, 1×/dia.", "size": "Médio", "book": "Mordenkainen", "resist": ["necrótico", "radiante"], "innate": [["Luz", 1]], "resources": [["Mãos curativas (aasimar)", 1, "longo"], ["Transformação celestial", 1, "longo"]]},
"golias":{"name": "Golias", "bonus": {"FOR": 2, "CON": 1}, "speedM": 9, "darkvisionM": 0, "skills": ["atletismo"], "extraSkills": 0, "languages": "Comum, Gigante", "traits": "Atleta natural (Atletismo) · Resistência de pedra: reação reduz dano em 1d12 + CON, 1×/descanso (recurso) · Conta como um tamanho maior p/ carregar/empurrar.", "size": "Médio", "book": "Mordenkainen", "resources": [["Resistência de pedra", 1, "curto"]]},
"firbolg":{"name": "Firbolg", "bonus": {"SAB": 2, "FOR": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Élfico, Gigante", "traits": "Magia firbolg: Detectar Magia e Disfarce 1×/dia cada (SAB) · Passo oculto: ação bônus invisível até o próximo turno, 1×/descanso (recurso) · Fala com feras e plantas de forma simples · Conta como um tamanho maior p/ carregar.", "size": "Médio", "book": "Mordenkainen", "innate": [["Detectar Magia", 1], ["Disfarce", 1]], "resources": [["Passo oculto", 1, "curto"]]},
"kenku":{"name": "Kenku", "bonus": {"DES": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 2, "languages": "Comum, Auran (só imitando sons)", "traits": "Especialista em falsificação (vantagem p/ copiar escrita/objetos) · Mimetismo: imita sons e vozes ouvidas · 2 perícias à escolha (Acrobacia, Enganação, Furtividade ou Prestidigitação).", "size": "Médio", "book": "Mordenkainen"},
"tabaxi":{"name": "Tabaxi", "bonus": {"DES": 2, "CAR": 1}, "speedM": 9, "darkvisionM": 0, "skills": ["percepcao", "furtividade"], "extraSkills": 0, "languages": "Comum + 1 idioma", "traits": "Garras: escalada 6 m e ataque desarmado cortante 1d4 + FOR · Talento felino (Percepção e Furtividade) · Agilidade felina: dobra o deslocamento por 1 turno, recarrega ao ficar 1 turno parado.", "size": "Médio", "book": "Mordenkainen", "naturalAttack": ["Garras", "1d4", "cortante", "FOR"], "resources": [["Agilidade felina", 1, "curto"]]},
"tritao":{"name": "Tritão", "bonus": {"FOR": 1, "CON": 1, "CAR": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Primordial", "traits": "Anfíbio · Natação 9 m · Visão no escuro 18 m · Guardião das profundezas: resistência a dano de frio · Fala com feras aquáticas · Névoa Obscurecente 1×/dia; Lufada de Vento 1×/dia no nível 3 (CAR).", "size": "Médio", "book": "Mordenkainen", "resist": ["gélido"], "innate": [["Névoa Obscurecente", 1], ["Lufada de Vento", 3]]},
"bugbear":{"name": "Bugbear", "bonus": {"FOR": 2, "DES": 1}, "speedM": 9, "darkvisionM": 18, "skills": ["furtividade"], "extraSkills": 0, "languages": "Comum, Goblin", "traits": "Visão no escuro 18 m · Membros longos: alcance corpo a corpo +1,5 m no seu turno · Furtivo (Furtividade) · Ataque surpresa: +2d6 de dano em alvo surpreso na 1ª rodada · Conta como um tamanho maior p/ carregar.", "size": "Médio", "book": "Mordenkainen"},
"goblin":{"name": "Goblin", "bonus": {"DES": 2, "CON": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Goblin", "traits": "Visão no escuro 18 m · Fúria dos pequenos: ao acertar criatura maior, +nível de dano, 1×/descanso (recurso) · Fuga ágil: Desengajar ou Esconder como ação bônus.", "size": "Pequeno", "book": "Mordenkainen", "resources": [["Fúria dos pequenos", 1, "curto"]]},
"hobgoblin":{"name": "Hobgoblin", "bonus": {"CON": 2, "INT": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Goblin", "traits": "Visão no escuro 18 m · Treinamento marcial: proficiência com 2 armas marciais e armadura leve · Salvar a face: soma bônus igual a aliados visíveis (máx. +5) num teste/ataque/resistência falho, 1×/descanso (recurso).", "size": "Médio", "book": "Mordenkainen", "resources": [["Salvar a face", 1, "curto"]]},
"kobold":{"name": "Kobold", "bonus": {"DES": 2}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Dracônico", "traits": "Visão no escuro 18 m · Táticas de bando: vantagem em ataque contra criatura com aliado seu adjacente · Encolher-se: ação, aliados a 3 m têm vantagem no próximo ataque, 1×/descanso (recurso) · Sensibilidade à luz do sol.", "size": "Pequeno", "book": "Mordenkainen", "resources": [["Encolher-se", 1, "curto"]]},
"orc":{"name": "Orc", "bonus": {"FOR": 2, "CON": 1}, "speedM": 9, "darkvisionM": 18, "skills": ["intimidacao"], "extraSkills": 0, "languages": "Comum, Orc", "traits": "Visão no escuro 18 m · Agressivo: ação bônus p/ mover até o deslocamento rumo a inimigo visível · Ameaçador (Intimidação) · Conta como um tamanho maior p/ carregar.", "size": "Médio", "book": "Mordenkainen"},
"yuan-ti":{"name": "Yuan-ti Sangue Puro", "bonus": {"CAR": 2, "INT": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Abissal, Dracônico", "traits": "Visão no escuro 18 m · Resistência mágica: vantagem em resistências contra magias · Imune a veneno e à condição envenenado (resistência aplicada no dano) · Amizade Animal inata (só serpentes); Sugestão 1×/dia no nível 3 (CAR).", "size": "Médio", "book": "Mordenkainen", "resist": ["veneno"], "innate": [["Amizade Animal", 1], ["Sugestão", 3]]},
"minotauro":{"name": "Minotauro", "bonus": {"FOR": 2, "CON": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Minotauro", "traits": "Chifres: ataque desarmado perfurante 1d6 + FOR · Investida com chifres: após Disparada de 6 m+, ação bônus p/ atacar com os chifres · Empurrão com chifres: ao acertar corpo a corpo, ação bônus p/ empurrar 3 m (resist. FOR) · Memória labiríntica: sempre lembra o caminho.", "size": "Médio", "book": "Ravnica", "naturalAttack": ["Chifres", "1d6", "perfurante", "FOR"]},
"centauro":{"name": "Centauro", "bonus": {"FOR": 2, "SAB": 1}, "speedM": 12, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Silvano", "traits": "Cascos: ataque desarmado contundente 1d4 + FOR · Investida: após mover 9 m em linha reta, ação bônus p/ atacar com os cascos · Corpo equino: conta como um tamanho maior p/ carregar; escalada difícil.", "size": "Médio", "book": "Ravnica", "naturalAttack": ["Cascos", "1d4", "contundente", "FOR"]},
"loxodonte":{"name": "Loxodonte", "bonus": {"CON": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Loxodonte", "traits": "Serenidade: vantagem contra enfeitiçado e amedrontado · Pele grossa: sem armadura, CA = 12 + CON · Tromba: segura objetos e fareja · Conta como um tamanho maior p/ carregar.", "size": "Médio", "book": "Ravnica", "acNatural": "12+CON"},
"vedalken":{"name": "Vedalken", "bonus": {"INT": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 1, "languages": "Comum, Vedalken + 1 idioma", "traits": "Precisão incansável: +1d4 num teste de perícia/ferramenta escolhida (marque 1 perícia extra) · Dissociação: vantagem em resistências de INT/SAB/CAR · Anfíbio parcial (respira na água por 1 hora).", "size": "Médio", "book": "Ravnica"},
"hibrido-simic":{"name": "Híbrido Simic", "bonus": {"CON": 2}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum, Élfico ou Vedalken", "traits": "Visão no escuro 18 m · +1 num atributo à escolha · Aprimoramento animal (nível 1 e outro no 5): escolha com o mestre — deslizar, escalar, natação/respirar na água, carapaça (+1 CA), garras/mordida 1d6 + FOR ou cuspe ácido.", "size": "Médio", "book": "Ravnica", "bonusChoice": 1},
"metamorfo":{"name": "Metamorfo (Shifter)", "bonus": {"DES": 1, "CON": 1}, "speedM": 9, "darkvisionM": 18, "skills": [], "extraSkills": 0, "languages": "Comum", "traits": "Visão no escuro 18 m · Mudar de forma: ação bônus, PV temporário = nível + CON e traço da linhagem (dentes, garras, velocidade ou resistência) por 1 min, usos = proficiência/dia (recurso).", "size": "Médio", "book": "Eberron", "resources": [["Mudar de forma", 2, "longo"]]},
"changeling":{"name": "Changeling", "bonus": {"CAR": 2}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 2, "languages": "Comum + 2 idiomas", "traits": "+1 num atributo à escolha · Forma mutável: ação, muda aparência e voz p/ outra forma humanoide vista · Instintos: 2 perícias à escolha (Enganação, Intuição, Intimidação ou Persuasão).", "size": "Médio", "book": "Eberron", "bonusChoice": 1},
"kalashtar":{"name": "Kalashtar", "bonus": {"SAB": 2, "CAR": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Quori + 1 idioma", "traits": "Mente dual: vantagem em resistências de SAB · Resistência a dano psíquico · Telepatia a 18 m com criatura que você vê · Não sonha (imune a efeitos de sonho).", "size": "Médio", "book": "Eberron", "resist": ["psíquico"]},
"forjado-belico":{"name": "Forjado Bélico (Warforged)", "bonus": {"CON": 2}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum + 1 idioma", "traits": "+1 num atributo à escolha · Proteção integrada: +1 na CA (automático) · Resistência a veneno e vantagem contra veneno · Não precisa comer, beber, respirar nem dormir (descanso em vigília).", "size": "Médio", "book": "Eberron", "bonusChoice": 1, "acBonus": 1, "resist": ["veneno"]},
"leonino":{"name": "Leonino", "bonus": {"CON": 2, "FOR": 1}, "speedM": 10.5, "darkvisionM": 0, "skills": [], "extraSkills": 1, "languages": "Comum, Leonino", "traits": "Garras: ataque desarmado cortante 1d4 + FOR · Rugido assustador: ação bônus, criaturas a 3 m resistem (SAB) ou ficam amedrontadas, usos = proficiência/dia (recurso) · 1 perícia à escolha (Atletismo, Intimidação, Percepção ou Sobrevivência).", "size": "Médio", "book": "Theros", "naturalAttack": ["Garras", "1d4", "cortante", "FOR"], "resources": [["Rugido assustador", 2, "longo"]]},
"satiro":{"name": "Sátiro", "bonus": {"CAR": 2, "DES": 1}, "speedM": 10.5, "darkvisionM": 0, "skills": ["atuacao", "persuasao"], "extraSkills": 0, "languages": "Comum, Silvano", "traits": "Chifres: ataque desarmado contundente 1d4 + FOR · Resistência mágica: vantagem em resistências contra magias · Salto mirífico: soma 1d8 m ao salto · Festeiro (Atuação e Persuasão).", "size": "Médio", "book": "Theros", "naturalAttack": ["Chifres", "1d4", "contundente", "FOR"]},
"fada":{"name": "Fada", "bonus": {"DES": 2, "CAR": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Silvano", "traits": "Voo: deslocamento de voo 9 m (não com armadura média/pesada) · Magia feérica: Druidismo inato; Fogo das Fadas 1×/dia (nv 3); Ampliar/Reduzir 1×/dia (nv 5), atributo à escolha com o mestre.", "size": "Pequeno", "book": "Mordenkainen apresenta", "innate": [["Druidismo", 1], ["Fogo das Fadas", 3], ["Ampliar/Reduzir", 5]]},
"harengon":{"name": "Harengon", "bonus": {"DES": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 0, "skills": ["percepcao"], "extraSkills": 0, "languages": "Comum + 1 idioma", "traits": "Sentidos de lebre (Percepção) · Pés da sorte: reação soma 1d4 numa resistência de DES falha · Iniciativa leporina: soma proficiência na iniciativa · Salto de coelho: ação bônus salta 1,5 m × proficiência, usos = proficiência/dia (recurso).", "size": "Médio", "book": "Mordenkainen apresenta", "resources": [["Salto de coelho", 2, "longo"]]},
"corujino":{"name": "Corujino (Owlin)", "bonus": {"DES": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 36, "skills": ["furtividade"], "extraSkills": 0, "languages": "Comum + 1 idioma", "traits": "Visão no escuro 36 m · Voo silencioso: voo igual ao deslocamento e Furtividade proficiente.", "size": "Pequeno", "book": "Mordenkainen apresenta"},
"githyanki":{"name": "Githyanki", "bonus": {"FOR": 2, "INT": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 1, "languages": "Comum, Gith", "traits": "Psionismo: Mãos Mágicas inata (invisível); Salto 1×/dia (nv 3); Passo Nebuloso 1×/dia (nv 5), INT · Treinamento marcial: armadura leve/média e espadas curta/longa/grande · 1 perícia ou ferramenta à escolha.", "size": "Médio", "book": "Mordenkainen", "innate": [["Mãos Mágicas", 1], ["Salto", 3], ["Passo Nebuloso", 5]]},
"githzerai":{"name": "Githzerai", "bonus": {"SAB": 2, "INT": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 0, "languages": "Comum, Gith", "traits": "Psionismo: Mãos Mágicas inata (invisível); Escudo Arcano 1×/dia (nv 3); Detectar Pensamentos 1×/dia (nv 5), SAB · Disciplina mental: vantagem contra enfeitiçado e amedrontado.", "size": "Médio", "book": "Mordenkainen", "innate": [["Mãos Mágicas", 1], ["Escudo Arcano", 3], ["Detectar Pensamentos", 5]]},
"tortle":{"name": "Tortle", "bonus": {"FOR": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 0, "skills": ["sobrevivencia"], "extraSkills": 0, "languages": "Comum, Aquan", "traits": "Casco natural: CA 17 sem armadura (escudo soma) · Garras: ataque desarmado cortante 1d4 + FOR · Prender a respiração por 1 hora · Sobrevivência proficiente · Defesa do casco: ação p/ +4 CA e desvantagem em DES, sem agir.", "size": "Médio", "book": "Mordenkainen", "acNatural": "17", "naturalAttack": ["Garras", "1d4", "cortante", "FOR"]},
"povo-lagarto":{"name": "Povo Lagarto", "bonus": {"CON": 2, "SAB": 1}, "speedM": 9, "darkvisionM": 0, "skills": [], "extraSkills": 2, "languages": "Comum, Dracônico", "traits": "Mordida: ataque desarmado perfurante 1d6 + FOR · Armadura natural: sem armadura, CA = 13 + DES · Prender a respiração por 15 min · Natação 9 m · 2 perícias à escolha (Adestrar Animais, Furtividade, Natureza, Percepção ou Sobrevivência) · Banquete faminto: mordida especial com PV temporário, 1×/descanso (recurso).", "size": "Médio", "book": "Mordenkainen", "acNatural": "13+DES", "naturalAttack": ["Mordida", "1d6", "perfurante", "FOR"], "resources": [["Banquete faminto", 1, "curto"]]},
"grung":{"name": "Grung", "bonus": {"DES": 2, "CON": 1}, "speedM": 7.5, "darkvisionM": 0, "skills": ["percepcao"], "extraSkills": 0, "languages": "Grung", "traits": "Anfíbio · Natação 7,5 m · Salto em pé: 7,5 m de distância / 4,5 m de altura · Pele venenosa: contato pode envenenar (resist. CON) e armas perfurantes suas aplicam veneno · Dependência de água: precisa se molhar todo dia.", "size": "Pequeno", "book": "Mordenkainen"}};
const RACE_ORDER=Object.keys(RACES);
// CLASS_SKILL_CHOICES fica junto das proficiências, no início da ficha.
// Listas de magias por classe (nomes do compêndio; truques ao 9º nível).
const CLASS_SPELL_LISTS={};
['bardo','clerigo','druida','feiticeiro','mago','paladino','patrulheiro','bruxo'].forEach(k=>{CLASS_SPELL_LISTS[k]=COMPENDIUM_SPELLS.filter(sp=>(sp.classes||[]).includes(k)).sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name)).map(sp=>sp.name)});
const expandedChars=new Set(),collapsedChars=new Set(),sheetRollMode={},openEditBoxes=new Set(),sheetTabState={};
function isCharExpanded(c){if(expandedChars.has(c.id))return true;
  if(collapsedChars.has(c.id))return false;
  return isGM()?c.kind==='player':!!(SESSION&&SESSION.charId===c.id)}
function newChar(kind,name,cls,level,hp,ac,attrs,color,goal){
  return migrateChar5e({id:uid(),kind,color,name,cls,level,hp,hpMax:hp,ac,attrs,goal})}
// Cor da ficha (item 13): UMA cor por personagem, aplicada no anel
// do token, na borda/cabeçalho da ficha e da janela, no nome do
// rastreador/janela de turno, na barra de macros e na lista.
// Trocar aqui reflete em todos os lugares e sincroniza.
function setCharColor(c,color,opts){opts=opts||{};
  if(!c||!/^#[0-9a-fA-F]{6}$/.test(color||''))return false;
  c.color=color;
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
    if(t.charId===c.id)t.color=color}));
  save();draw();
  if(!opts.light){renderChars();renderCombat();renderEditor();
    syncCharPatch(c,{color})}
  return true}
// Jogador sincroniza edições da própria ficha (mestre valida com whitelist).
function syncCharPatch(c,patch){
  if(!isGM()&&SESSION&&SESSION.charId===c.id&&typeof syncPlayerAction==='function')
    syncPlayerAction({type:'charUpdate',charId:c.id,patch})}
function applyCharPatch(c,patch){ // usado pelo mestre ao receber do jogador
  ['attacks','spells','resources','spellSlots','spellcasting'].forEach(k=>{
    if(patch[k]!==undefined){c[k]=patch[k];delete patch[k]}});
  ['attrs','saves','skills','coins'].forEach(k=>{
    if(patch[k]){c[k]=c[k]||{};Object.assign(c[k],patch[k]);delete patch[k]}});
  Object.assign(c,patch);migrateChar5e(c);
  {const audit=charSkillAudit(c);
   if(audit.rules)c.skillChoices={class:audit.classPicks,
     race:audit.racePicks,background:backgroundSkillKeys(c)}}
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>{if(t.charId===c.id){
    t.name=c.name;t.color=c.color;t.darkvisionM=c.darkvisionM;
    t.conditions=[...(c.conditions||[])];
    if(typeof c.img==='string')t.img=c.img;t.imgOff=!!c.imgOff}}));
  syncTokenHp(c)}
// ===== CA e ATAQUES SEMPRE CALCULADOS (anim12) =====
// Ordem do Nathan: nada de valor fixo antigo guardado — CA vem de
// armadura equipada + escudo + atributos (com Defesa sem Armadura
// de bárbaro/monge) e bônus/dano de arma vêm do atributo atual.
// Equipamento estruturado: c.equipment={armor,shield}; ficha antiga
// deriva do texto do inventário na primeira passada.
function sanitizeEquipment(eq){
  if(!eq||typeof eq!=='object')return{armor:'Sem armadura',shield:false,
    magicArmor:0,magicShield:0};
  return{armor:(typeof ARMORS!=='undefined'&&ARMORS[eq.armor])
      ?eq.armor:'Sem armadura',
    shield:!!eq.shield,
    // ETAPA 8: bônus mágico da armadura/escudo equipados (+0 a +3)
    // — vem do item mágico equipado ou do ajuste manual da ficha.
    magicArmor:Math.max(0,Math.min(3,Math.round(+eq.magicArmor||0))),
    magicShield:Math.max(0,Math.min(3,Math.round(+eq.magicShield||0)))}}
function equipmentOf(c){
  if(c.equipment&&typeof c.equipment==='object')
    return sanitizeEquipment(c.equipment);
  const inv=normFxName((c&&c.inventory)||'');
  let armor='Sem armadura';
  Object.keys(ARMORS).sort((a,b)=>b.length-a.length).forEach(k=>{
    if(k!=='Sem armadura'&&inv.includes(normFxName(k)))armor=k});
  return{armor,shield:/escudo/.test(inv)}}
function derivedArmorClass(c,eq){
  const clsKey=classKeyOfChar(c);if(!clsKey)return null;
  eq=eq||equipmentOf(c);
  // ETAPA 8: atributos EFETIVOS (itens que fixam atributo mudam a
  // CA: Cinturão de Força não, mas DES/CON/SAB de item sim — ex.:
  // Defesa sem Armadura com Amuleto de Saúde).
  const EA=a=>(typeof effAttr==='function')?effAttr(c,a):c.attrs[a];
  const des=modOf(EA('DES')),con=modOf(EA('CON')),
    sab=modOf(EA('SAB'));
  const def=ARMORS[eq.armor]||ARMORS['Sem armadura'];
  let ac;
  if(eq.armor&&eq.armor!=='Sem armadura'){
    // 🛡️ Mestre em Armadura Média (etapa5): armadura média soma
    // até +3 de DES na CA (em vez de +2) p/ quem tem o talento.
    const dexCap=(c.feats||[]).includes('Mestre em Armadura Média')
      ?3:2;
    ac=def.base+(def.dex==='full'?des
      :def.dex==='cap2'?Math.min(dexCap,des):0);
    // ETAPA 8: bônus mágico da armadura (+1/+2/+3).
    ac+=(+eq.magicArmor||0)}
  else{
    ac=10+des;
    // ETAPA 7: Defesa sem Armadura NÃO acumula — vale a da
    // PRIMEIRA classe que a concede (ordem da lista de classes).
    const udKey=(charClasses(c).find(e=>e.key==='barbaro'
      ||e.key==='monge')||{}).key||'';
    if(udKey==='barbaro')ac=10+des+con;          // Defesa sem Armadura
    else if(udKey==='monge'&&!eq.shield)ac=10+des+sab; // idem (sem escudo)
    if(subclassKeyOfClass(c,'feiticeiro')==='draconica')
      ac=Math.max(ac,13+des);
    const rk=(typeof raceKeyOfChar==='function')?raceKeyOfChar(c):'';
    const race=rk?RACES[rk]:null;
    if(race&&race.acNatural){
      const nat=race.acNatural==='17'?17
        :race.acNatural==='13+DES'?13+des
        :race.acNatural==='12+CON'?12+con:0;
      if(nat)ac=Math.max(ac,nat)}}
  // ETAPA 8: escudo soma +2 + o bônus mágico dele (+1/+2/+3).
  if(eq.shield)ac+=2+(+eq.magicShield||0);
  // 🛡️ Estilo de Luta: Defesa (etapa2): +1 na CA enquanto estiver
  // usando armadura (qualquer classe com o estilo escolhido).
  if(eq.armor&&eq.armor!=='Sem armadura'
     &&typeof hasFightingStyle==='function'
     &&hasFightingStyle(c,'defesa'))ac+=1;
  // 🗡️🗡️ Talento Ambidextro (etapa3): +1 na CA lutando com uma
  // arma em cada mão. O VTT não tem estado de "arma empunhada":
  // vale quando a ficha tem 2+ armas corpo a corpo de UMA mão
  // (o mesmo par que libera o ataque da 2ª arma na barra de ações).
  if((c.feats||[]).includes('Ambidextro')
     &&typeof twoWeaponPair==='function'&&twoWeaponPair(c))ac+=1;
  // ETAPA 8: Anel/Capa de Proteção e Pedra Iônica de Proteção
  // somam na CA (só equipados e, quando o item pede, sintonizados).
  if(typeof itemAcBonus==='function')ac+=itemAcBonus(c);
  return ac}
// Recalcula a CA quando a assinatura (armadura/escudo/atributos/
// classe/subclasse/raça) muda; entre mudanças, um ajuste manual de
// CA na ficha é respeitado. Vale na ficha E no token (syncTokenHp).
function recalcDerivedAC(c){
  if(!c||c.kind!=='player')return false;
  if(!classKeyOfChar(c))return false;
  if(c.wildShape)return false; // na forma, a CA é a da fera
  const eq=equipmentOf(c);
  const sig=[eq.armor,eq.shield?1:0,c.attrs.DES,c.attrs.CON,
    c.attrs.SAB,
    // ETAPA 8: bônus mágicos do equipamento e itens ativos mudam
    // a CA — entram na assinatura p/ o recalc perceber a troca.
    (+eq.magicArmor||0),(+eq.magicShield||0),
    (typeof itemAcSig==='function')?itemAcSig(c):'',
    (typeof effAttr==='function')
      ?[effAttr(c,'DES'),effAttr(c,'CON'),effAttr(c,'SAB')].join('/'):'',
    classKeyOfChar(c),c.subclass||'',
    JSON.stringify((c.classes||[]).map(e=>[e.key,e.subclass||''])),
    (c.choices&&c.choices.fightingStyle)||'',
    (c.choices&&c.choices.fightingStyle2)||'',
    (c.feats||[]).join(','),
    (typeof twoWeaponPair==='function'&&twoWeaponPair(c))?'2armas':'',
    (typeof raceKeyOfChar==='function')?raceKeyOfChar(c)||'':''].join('|');
  if(c._acSig===sig)return false;
  c._acSig=sig;c.equipment=eq;
  const ac=derivedArmorClass(c,eq);
  if(ac!==null&&ac!==c.ac){c.ac=ac;syncTokenHp(c);return true}
  return false}
// ----- Seletor de armas da ficha (item 3): estado + lista -----
let wpPickerCharId=null,wpPickerQuery='';
function focusAttackRow(id){if(!id)return;
  try{const row=document.querySelector('[data-atk-row="'+id+'"]');
    if(!row)return;row.scrollIntoView({block:'center'});
    row.style.outline='2px solid #7a2e1f';
    setTimeout(()=>{row.style.outline=''},1600)}catch(e){}}
function weaponPickerListHtml(c){
  const q=normFxName(wpPickerQuery||'');
  const match=s=>!q||normFxName(s).includes(q);
  let h='';
  const owned=ownedWeaponNames(c);
  const mine=owned.filter(match).map(n=>{
    const isItem=c.items.some(it=>it.kind==='weapon'
      &&normFxName(it.name||'')===normFxName(n));
    const atk=c.attacks.find(a=>a.weaponRef
        &&normFxName(a.weaponRef)===normFxName(n))
      ||c.attacks.find(a=>normFxName(a.name)===normFxName(n));
    const w=WEAPONS[n];
    return `<div class="wprow"><span class="wpinfo">${typeof weaponIconHtml==='function'?weaponIconHtml(n):''}<b>${esc(n)}</b> <span class="small">${esc(w[1])} ${esc(w[2])} · ${esc(w[4])}</span></span>`
      +(atk?`<button class="mini" data-wp-focus="${atk.id}">✓ já tem ataque</button>`
        :`<button class="mini" data-wp-mine="${esc(n)}" data-wp-item="${isItem?'1':''}">${isItem?'＋ equipar (cria o ataque)':'＋ criar ataque'}</button>`)
      +'</div>'}).join('');
  if(mine)h+='<div class="wp-sec">🎒 Minhas armas</div>'+mine;
  WEAPON_GROUPS.forEach(([gname,names])=>{
    const gr=names.filter(match).map(n=>{
      const w=WEAPONS[n],has=owned.includes(n);
      return `<div class="wprow"><span class="wpinfo">${typeof weaponIconHtml==='function'?weaponIconHtml(n):''}<b>${esc(n)}</b> <span class="small">${esc(w[1])} ${esc(w[2])}${w[3]?' · '+fmtM(w[3]):''} · ${esc(w[4])}</span></span>`
        +(has?'<span class="small">já está na ficha</span>'
          :`<button class="mini" data-wp-add="${esc(n)}">＋ adicionar arma</button>`)
        +'</div>'}).join('');
    if(gr)h+=`<div class="wp-sec">${esc(gname)}</div>`+gr});
  return h||'<p class="small">Nenhuma arma encontrada nessa busca.</p>'}
// Bônus/dano de arma a partir dos atributos ATUAIS: arma do
// catálogo (weaponRef) usa o atributo dela (acuidade/monge: o maior
// entre FOR e DES; arma do pacto: CAR). Mudar FOR/DES/CAR muda o
// ataque sem tocar na arma.
function recalcWeaponAttacks(c){
  if(!c||c.kind!=='player')return;
  const clsKey=classKeyOfChar(c);if(!clsKey)return;
  const prof=charProfBonus(c);
  // ETAPA 8: atributos EFETIVOS (Manoplas de Força do Ogro /
  // Cinturão de Gigante mudam o acerto/dano das armas de FOR).
  const EA=a=>(typeof effAttr==='function')?effAttr(c,a)
    :(c.attrs[a]||10);
  const forM=modOf(EA('FOR')),desM=modOf(EA('DES'));
  const fmt=(die,mod)=>die+(mod>0?'+'+mod:mod<0?String(mod):'');
  (c.attacks||[]).forEach(a=>{
    if(a.id==='desarmado')return; // migrateCharStage3 cuida dele
    if(a.noRecalc)return; // números escritos à mão (migração item 3)
    if(/artes marciais/.test(a.props||'')&&clsKey==='monge'){
      const lv=Math.max(1,+c.level||1);
      const die=lv>=17?'1d10':lv>=11?'1d8':lv>=5?'1d6':'1d4';
      const mod=Math.max(forM,desM);
      a.bonus=prof+mod;a.dmgFormula=fmt(die,mod);return}
    let ref=a.weaponRef;
    if(!ref&&!a.customAtk&&WEAPONS[a.name]){ref=a.name;a.weaponRef=ref}
    if(!ref||!WEAPONS[ref])return;
    const wp=WEAPONS[ref];
    let mod=modOf(EA(wp[0]));
    const finesse=/acuidade/.test(wp[4]||'')
      ||/acuidade/.test(a.props||'');
    const monkMelee=clsKey==='monge'&&wp[0]==='FOR'
      &&(a.rangeM||1.5)<=6;
    if(finesse||monkMelee)mod=Math.max(forM,desM);
    if(/arma do pacto/.test(a.props||''))mod=modOf(EA('CAR'));
    // ETAPA 8: bônus mágico da arma (+1/+2/+3) soma no acerto
    // E no dano (não é mod. de atributo: vale também na 2ª arma).
    const mg=Math.max(0,Math.min(3,Math.round(+a.magicBonus||0)));
    a.bonus=prof+mod+mg;
    // 🏹 Estilo de Luta: Arquearia (etapa2): +2 no ataque com arma
    // à distância de verdade (propriedade munição: arco, besta,
    // funda — arremesso NÃO conta).
    if(typeof hasFightingStyle==='function'
       &&hasFightingStyle(c,'arquearia')
       &&/muni[çc][ãa]o/.test(wp[4]||''))a.bonus+=2;
    a.dmgFormula=fmt(wp[1],mod+mg)})}
// ============================================================
// ARMAS PADRONIZADAS (item 3, refinado pelo Nathan em
// 29/12/2026): adicionar a ARMA ao personagem já cria o ATAQUE
// dela automaticamente — nada de cadastrar espada/arco à mão.
// A arma entra por qualquer porta (criação, 🎁 do mestre, loja,
// item da ficha) e ensureWeaponAttacks garante o ataque pronto
// (weaponRef; bônus/dano pelo recalcWeaponAttacks). Se a arma
// SAI, o ataque gerado some junto — exceto se foi editado à
// mão (customAtk): aí fica, já desvinculado. O seletor de
// catálogo virou o caminho de ADICIONAR ARMA; ataque digitado
// livre é só o especial/personalizado.
// ============================================================
const WEAPON_GROUPS=[
 ['⚔️ Corpo a corpo simples',['Clava','Adaga','Foice',
   'Martelo leve','Maça','Machadinha','Azagaia','Bordão',
   'Cajado','Lança']],
 ['🗡️ Corpo a corpo marcial',['Espada longa','Espada curta',
   'Machado grande','Rapieira','Cimitarra','Glaive','Alabarda',
   'Pique','Tridente','Espada de duas mãos','Machado de batalha',
   'Martelo de guerra','Mangual','Picareta de guerra',
   'Estrela da manhã']],
 ['🏹 À distância simples',['Besta leve','Dardo','Funda',
   'Arco curto']],
 ['🎯 À distância marcial',['Arco longo','Besta de mão',
   'Besta pesada']]];
function weaponGroupOf(name){
  for(const g of WEAPON_GROUPS)if(g[1].includes(name))return g[0];
  return '🗡️ Outras armas'}
// Armas que o personagem TEM (mundanas): itens livres da ficha
// com nome de arma do catálogo + armas citadas no texto do
// inventário (a criação guiada escreve as armas lá). Arma
// MÁGICA de item (kind 'weapon') fica fora: o ataque dela é
// do item equipado (syncItemAttacks, etapa 8).
function ownedWeaponNames(c){
  if(!c||typeof WEAPONS==='undefined')return[];
  const out=[];const push=n=>{if(n&&WEAPONS[n]&&!out.includes(n))
    out.push(n)};
  (Array.isArray(c.items)?c.items:[]).forEach(it=>{
    if(!it||!(it.qty>0))return;
    const d=(typeof itemDef==='function')?itemDef(it):null;
    if(d&&d.kind==='weapon')return;
    const nm=String(it.name||'');
    if(WEAPONS[nm]){push(nm);return}
    const hit=Object.keys(WEAPONS).find(k=>
      normFxName(k)===normFxName(nm));
    if(hit)push(hit)});
  const inv=normFxName(c.inventory||'');
  if(inv)Object.keys(WEAPONS).forEach(name=>{
    const nn=normFxName(name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    if(new RegExp('(^|[^a-z0-9])'+nn+'([^a-z0-9]|$)').test(inv))
      push(name)});
  return out}
// Cria o ataque PRONTO de uma arma do catálogo (ou devolve o
// que já existe — nunca duplica). Jogador: bônus/dano saem do
// recalcWeaponAttacks (FOR/DES/acuidade/proficiência/magia).
// NPC: proficiência + modificador na mão (o recalc é de PJ).
function addWeaponAttack(c,weaponName,opts){
  opts=opts||{};
  const wp=(typeof WEAPONS!=='undefined')?WEAPONS[weaponName]:null;
  if(!c||!wp)return{ok:false,reason:'arma fora do catálogo'};
  if(!Array.isArray(c.attacks))c.attacks=[];
  const existing=c.attacks.find(a=>a.weaponRef===weaponName)
    ||c.attacks.find(a=>!a.itemId
      &&normFxName(a.name||'')===normFxName(weaponName));
  if(existing){
    if(!existing.weaponRef&&!existing.customAtk)
      existing.weaponRef=weaponName;
    return{ok:true,existing:true,attack:existing}}
  const atk=sanitizeAttack({name:weaponName,
    weaponRef:weaponName,bonus:0,dmgFormula:wp[1],
    dmgType:wp[2],rangeM:wp[3],props:wp[4],
    icon:(typeof weaponIconKey==='function')
      ?weaponIconKey(weaponName):'',
    autoWeapon:!!opts.auto});
  c.attacks.push(atk);
  if(c.kind==='player'
     &&typeof recalcWeaponAttacks==='function')
    recalcWeaponAttacks(c);
  else{
    const prof=(typeof charProfBonus==='function')
      ?charProfBonus(c)
      :profBonusForLevel(Math.max(1,+c.level||1));
    const forM=modOf((c.attrs&&c.attrs.FOR)||10),
      desM=modOf((c.attrs&&c.attrs.DES)||10);
    let mod=modOf((c.attrs&&c.attrs[wp[0]])||10);
    if(/acuidade/.test(wp[4]||''))mod=Math.max(forM,desM);
    atk.bonus=prof+mod;
    atk.dmgFormula=wp[1]
      +(mod>0?'+'+mod:mod<0?String(mod):'')}
  return{ok:true,attack:atk}}
// Sincroniza ataques × armas do personagem: arma presente sem
// ataque ganha o ataque; ataque GERADO cuja arma saiu some
// (editado à mão fica, e perde a marca de gerado).
function ensureWeaponAttacks(c){
  if(!c||typeof WEAPONS==='undefined')
    return{added:[],removed:[]};
  if(!Array.isArray(c.attacks))c.attacks=[];
  const owned=ownedWeaponNames(c);
  const added=[];
  owned.forEach(name=>{
    const has=c.attacks.some(a=>a.weaponRef===name)
      ||c.attacks.some(a=>!a.itemId
        &&normFxName(a.name||'')===normFxName(name));
    if(!has){const r=addWeaponAttack(c,name,{auto:true});
      if(r.ok&&!r.existing)added.push(name)}});
  const removed=[];
  c.attacks=c.attacks.filter(a=>{
    if(!a.autoWeapon)return true;
    if(a.customAtk){a.autoWeapon=false;return true}
    if(a.weaponRef&&!owned.includes(a.weaponRef)){
      removed.push(a.name);return false}
    return true});
  if((added.length||removed.length)&&c.kind==='player'
     &&typeof recalcWeaponAttacks==='function')
    recalcWeaponAttacks(c);
  return{added,removed}}

// Envia a rolagem da ficha ao chat (jogador: ação validada pelo mestre).
function sendSheetRoll(c,o){
  const html=sheetRollHtml({...o,label:sheetRollLabel(o.kind,o.key),
    breakdown:sheetBreakdown(c,o.kind,o.key),secret:isSecretRoll()});
  const dicePayload={rolls:[{sides:o.sides||20,values:[...(o.rolls||[])]}],
    total:o.total,crit:(o.sides||20)===20&&o.pick===20,
    fail:(o.sides||20)===20&&o.pick===1,
    label:sheetRollLabel(o.kind,o.key)};
  if(isGM()){addChat(c.name,html,false,{secret:isSecretRoll(),
    dice:dicePayload});return}
  addChat(c.name,html,false,{noSync:true,dice:dicePayload});
  if(typeof syncPlayerAction==='function')
    syncPlayerAction({type:'charRoll',charId:c.id,kind:o.kind,key:o.key,
      mode:o.mode,rolls:o.rolls,pick:o.pick,bonus:o.bonus,total:o.total,
      extraDie:o.extraDie||0,note:o.note||'',
      inspirationUsed:!!o.inspirationUsed})}
// Rola teste/resistência/perícia/iniciativa da ficha. Shift=vantagem, Alt=desvantagem.
function performSheetRoll(c,kind,key,ev){
  const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
  if(!perm.roll){showToast('🎲 Você não controla '+c.name
    +' — só o dono da ficha ou o mestre rola por ele.');return null}
  let mode=ev&&ev.shiftKey?'adv':ev&&ev.altKey?'dis'
    :(sheetRollMode[c.id]||'normal');
  const insp=consumeArmedInspiration(c,mode);mode=insp.mode;
  if(insp.used)syncCharPatch(c,{inspirationArmed:false});
  // 🔥 Fúria (anim12): vantagem em testes e salvaguardas de FOR
  // enquanto ativa (Atletismo conta como teste de FOR).
  let rageNote='';
  if(typeof isRaging==='function'&&isRaging(c)
     &&((kind==='attr'&&key==='FOR')||(kind==='save'&&key==='FOR')
       ||(kind==='skill'&&(skillByKey(key)||[])[2]==='FOR'))){
    if(mode==='normal'){mode='adv';rageNote='🔥 Fúria: vantagem em FOR'}
    else if(mode==='dis'){mode='normal';
      rageNote='🔥 Fúria cancela a desvantagem em FOR'}}
  const clsSheet=classKeyOfChar(c),lvSheet=Math.max(1,+c.level||1);
  // ⚠️ Sentido de Perigo (etapa2): bárbaro nv 2+ tem vantagem em
  // resistência de DES contra efeitos que pode VER — na ficha não dá
  // p/ saber a origem, então a vantagem entra e a nota avisa o
  // mestre (some se ele estiver cego/surdo/incapacitado).
  if(kind==='save'&&key==='DES'&&clsSheet==='barbaro'&&lvSheet>=2){
    const condsSheet=(typeof charConds==='function')
      ?charConds(c):(c.conditions||[]);
    if(!condsSheet.some(k=>['cego','surdo','incapacitado',
        'inconsciente','paralisado','petrificado'].includes(k))){
      if(mode==='normal'){mode='adv';
        rageNote=(rageNote?rageNote+' · ':'')
          +'⚠️ Sentido de Perigo: vantagem em DES (efeito visível — mestre confirma)'}
      else if(mode==='dis'){mode='normal';
        rageNote=(rageNote?rageNote+' · ':'')
          +'⚠️ Sentido de Perigo cancela a desvantagem em DES'}}}
  // 🐺 Instinto Selvagem (etapa2): bárbaro nv 7+ rola iniciativa
  // com vantagem.
  if(kind==='init'&&clsSheet==='barbaro'&&lvSheet>=7&&mode==='normal'){
    mode='adv';rageNote=(rageNote?rageNote+' · ':'')
      +'🐺 Instinto Selvagem: vantagem na iniciativa'}
  // 🐻 Aspecto da Besta — Urso (etapa4): bárbaro do totem nv 6+
  // com aspecto do urso tem vantagem em testes de FOR p/
  // empurrar, puxar, levantar e quebrar (a ficha não sabe o
  // contexto: a vantagem entra com a nota p/ o mestre conferir).
  if(clsSheet==='barbaro'&&c.subclass==='totem'&&lvSheet>=6
     &&c.choices&&c.choices.totem6==='urso'
     &&((kind==='attr'&&key==='FOR')
       ||(kind==='skill'&&(skillByKey(key)||[])[2]==='FOR'))){
    if(mode==='normal'){mode='adv';
      rageNote=(rageNote?rageNote+' · ':'')
        +'🐻 Aspecto do Urso: vantagem em FOR (empurrar/puxar/'
        +'levantar/quebrar — mestre confirma o contexto)'}
    else if(mode==='dis'){mode='normal';
      rageNote=(rageNote?rageNote+' · ':'')
        +'🐻 Aspecto do Urso cancela a desvantagem em FOR'}}
  // 🥾 Botas Élficas (etapa8): passos silenciosos — vantagem em
  // Furtividade p/ quem as veste equipadas e sintonizadas.
  if(kind==='skill'&&key==='furtividade'
     &&typeof hasActiveItemKey==='function'
     &&hasActiveItemKey(c,'botas-elficas')){
    if(mode==='normal'){mode='adv';
      rageNote=(rageNote?rageNote+' · ':'')
        +'🥾 Botas Élficas: vantagem em Furtividade'}
    else if(mode==='dis'){mode='normal';
      rageNote=(rageNote?rageNote+' · ':'')
        +'🥾 Botas Élficas cancelam a desvantagem em Furtividade'}}
  // 🌊 Maré do Caos (etapa4 rodada 2): vantagem armada entra
  // neste teste/resistência da ficha.
  if(mode==='normal'&&typeof effectsOfChar==='function'){
    const chaosFx=effectsOfChar(c).find(e=>e.key==='mare-caos');
    if(chaosFx){mode='adv';
      rageNote=(rageNote?rageNote+' · ':'')
        +'🌊 Maré do Caos: vantagem neste teste';
      endActiveEffect(chaosFx,'maré usada no teste',
        {silent:true,keepTemp:true})}}
  const bonus=expectedSheetBonus(c,kind,key);
  const r=rollD20Check(bonus,mode);
  // 🔮 Presságio (etapa4 rodada 2): o dado guardado substitui
  // a rolagem deste teste/resistência da ficha.
  if(typeof effectsOfChar==='function'){
    const portentFx=effectsOfChar(c)
      .find(e=>e.key==='pressagio'&&e.markDie>0);
    if(portentFx){
      r.rolls=[portentFx.markDie];r.pick=portentFx.markDie;
      r.total=portentFx.markDie+bonus;
      r.crit=portentFx.markDie===20;r.fail=portentFx.markDie===1;
      const diviner=S.chars.find(x=>x.id===portentFx.casterCharId);
      if(diviner&&typeof sub2Spend==='function')
        sub2Spend(diviner,'Dados de Presságio',1);
      endActiveEffect(portentFx,'presságio cumprido',
        {silent:true,keepTemp:true});
      rageNote=(rageNote?rageNote+' · ':'')
        +'🔮 Presságio: rolagem substituída pelo dado guardado ('
        +portentFx.markDie+')'}}
  // 🎓 Perícia Incomparável (etapa4 rodada 2): bardo do
  // Conhecimento nv 14 — teste de perícia em que é proficiente
  // trata qualquer d20 menor que 10 como 10.
  if(kind==='skill'&&clsSheet==='bardo'&&c.subclass==='conhecimento'
     &&lvSheet>=14&&skillProfLevel(c,key)>=1&&r.pick<10){
    r.total+=(10-r.pick);r.pick=10;
    rageNote=(rageNote?rageNote+' · ':'')
      +'🎓 Perícia Incomparável: o dado vira 10'}
  // 🏆 Atleta Notável (etapa4): campeão nv 7+ soma METADE da
  // proficiência (arred. p/ cima) em teste de FOR/DES/CON que NÃO
  // usa a proficiência — teste de atributo puro, perícia sem
  // proficiência e a iniciativa (teste de DES).
  if(clsSheet==='guerreiro'&&c.subclass==='campeao'&&lvSheet>=7){
    const attrRA=kind==='attr'?key
      :kind==='init'?'DES'
      :(kind==='skill'?(skillByKey(key)||[])[2]:null);
    const semProf=kind==='attr'||kind==='init'
      ||(kind==='skill'&&skillProfLevel(c,key)===0);
    if(attrRA&&['FOR','DES','CON'].includes(attrRA)&&semProf){
      const ra=Math.ceil(charProfBonus(c)/2);
      r.total+=ra;
      rageNote=(rageNote?rageNote+' · ':'')
        +'🏆 Atleta Notável: +'+ra+' (metade da proficiência)'}}
  let extraDie=0,extraNote=rageNote;
  // 🗡️ Talento Confiável (etapa2): ladino nv 11+, em perícia com
  // proficiência, d20 de 1–9 conta como 10.
  if(kind==='skill'&&clsSheet==='ladino'&&lvSheet>=11
     &&skillProfLevel(c,key)>=1&&r.pick<10){
    r.total+=10-r.pick;r.pick=10;
    extraNote=(extraNote?extraNote+' · ':'')
      +'🗡️ Talento Confiável: d20 tratado como 10'}
  // 💪 Força Indomável (etapa2): bárbaro nv 18+, se o total do
  // teste de FOR (Atletismo incluído) ficar abaixo do valor de FOR,
  // usa o valor de FOR no lugar.
  if(clsSheet==='barbaro'&&lvSheet>=18
     &&((kind==='attr'&&key==='FOR')
       ||(kind==='skill'&&(skillByKey(key)||[])[2]==='FOR'))
     &&r.total<(+c.attrs.FOR||10)){
    r.total=+c.attrs.FOR;
    extraNote=(extraNote?extraNote+' · ':'')
      +'💪 Força Indomável: total vira o valor de FOR ('+c.attrs.FOR+')'}
  // 🛡️ Aura de Proteção (etapa2): resistência soma o mod. de CAR
  // do paladino (ele mesmo ou aliado a até 3 m; 9 m no nv 18 dele).
  if(kind==='save'&&typeof auraProtectionBonus==='function'){
    const auraV=auraProtectionBonus(c,null);
    if(auraV>0){extraDie+=auraV;
      extraNote=(extraNote?extraNote+' · ':'')
        +'🛡️ Aura de Proteção +'+auraV}}
  // 🎻 Pau para Toda Obra (etapa2): o bônus já entrou em skillBonus;
  // a nota só registra que ele valeu nesta perícia sem proficiência.
  if(kind==='skill'&&clsSheet==='bardo'&&lvSheet>=2
     &&skillProfLevel(c,key)===0)
    extraNote=(extraNote?extraNote+' · ':'')
      +'🎻 Pau para Toda Obra: +'+Math.floor(charProfBonus(c)/2)
      +' (metade da proficiência)';
  if(kind==='attr'||kind==='skill'){
    const g=consumeGuidance(c,kind,s=>rollDie(s));
    extraDie=g.value;
    extraNote=(rageNote&&g.note)?rageNote+' · '+g.note
      :(g.note||rageNote)}
  else if(kind==='save'){
    const sd=consumeSaveDie(c,findCharToken(c),s=>rollDie(s));
    extraDie=sd.value;extraNote=sd.note}
  // 🎵 Inspiração de Bardo (anim13): o dado entra SOZINHO nesta
  // rolagem (teste/perícia/resistência) e o efeito encerra.
  if(['attr','skill','save'].includes(kind)
     &&typeof consumeBardicInspiration==='function'){
    const bi=consumeBardicInspiration(c,s=>rollDie(s));
    if(bi.value){extraDie+=bi.value;
      extraNote=extraNote?extraNote+' · '+bi.note:bi.note}}
  const o={kind,key,mode,rolls:r.rolls,pick:r.pick,bonus,
    total:r.total+extraDie,sides:20,inspirationUsed:insp.used,
    extraDie,note:extraNote};
  // 📝 Última resistência registrada (etapa2): é o que o Indomável
  // do guerreiro e a Alma de Diamante do monge rerrolam.
  if(kind==='save'&&typeof recordSaveRoll==='function')
    recordSaveRoll(c,{attr:key,total:o.total,dc:null,passed:null,
      source:'ficha'});
  sendSheetRoll(c,o);
  if(kind==='init')updateInitFromChar(c,r.total);
  if(insp.used){save();renderChars()}
  return o}
function spendHitDie(c){
  const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
  if(!perm.edit||c.hitDiceLeft<=0)return null;
  // ETAPA 7: gasta do MAIOR dado de vida disponível no pool.
  migrateChar5e(c);
  let hdPool=null;
  (c.hitDicePool||[]).forEach(x=>{if(x.left>0
    &&(!hdPool||x.die>hdPool.die))hdPool=x});
  if(!hdPool)return null;
  hdPool.left--;c.hitDiceLeft--;
  const roll=rollDie(hdPool.die),bonus=modOf(c.attrs.CON);
  let total=roll+bonus,songNote='';
  // 🛡️ Durável (etapa5): o mínimo por dado de vida é 2× o mod. de
  // CON — estava no selo ✅ sem estar no motor; agora está.
  if((c.feats||[]).includes('Durável')&&bonus>0&&total<bonus*2){
    songNote='🛡️ Durável: mínimo de 2×CON ('+bonus*2+') no dado '
      +'de vida';total=bonus*2}
  // ETAPA 5: Curandeiro presente e consciente no grupo soma +1d6
  // por dado de vida gasto; Chef presente soma +1 por dado.
  if(typeof S!=='undefined'&&Array.isArray(S.chars)){
    const healer=S.chars.find(x=>x.hp>0
      &&(x.feats||[]).includes('Curandeiro'));
    if(healer){const extra=rollDie(6);total+=extra;
      songNote=(songNote?songNote+' · ':'')+'🩹 Curandeiro ('
        +healer.name+'): +1d6 ['+extra+'] no dado de vida'}
    const chef=S.chars.find(x=>x.hp>0
      &&(x.feats||[]).includes('Chef'));
    if(chef){total+=1;
      songNote=(songNote?songNote+' · ':'')+'👨‍🍳 Chef ('
        +chef.name+'): +1 PV neste dado de vida'}}
  // 🎵 Canção de Descanso (etapa2): se um bardo nv 2+ do grupo
  // (ele mesmo conta) está de pé, quem gasta dado de vida no
  // descanso curto cura +1 dado da canção — 1× por descanso, no
  // primeiro dado gasto. Dado: d6 (nv 2), d8 (9), d10 (13), d12 (17).
  if(!c.songRestUsed&&typeof S!=='undefined'&&Array.isArray(S.chars)){
    const bard=S.chars.filter(x=>classLevelOf(x,'bardo')>=2
      &&x.hp>0)
      .sort((a,b)=>classLevelOf(b,'bardo')-classLevelOf(a,'bardo'))[0];
    if(bard){const blv=classLevelOf(bard,'bardo');
      const die=blv>=17?12:blv>=13?10:blv>=9?8:6;
      const extra=rollDie(die);total+=extra;c.songRestUsed=true;
      songNote='🎵 Canção de Descanso de '+bard.name+': +1d'+die
        +' ['+extra+'] = +'+extra+' PV (1× neste descanso)'}}
  const wasDown=c.hp<=0;
  applyHealToPool(c,Math.max(0,total));syncTokenHp(c);
  afterHealEffects(c,Math.max(0,total),{wasAtOrBelowZero:wasDown});
  sendSheetRoll(c,{kind:'hitdie',key:null,mode:'normal',rolls:[roll],
    pick:roll,bonus,total,sides:hdPool.die,inspirationUsed:false,
    note:songNote});
  syncCharPatch(c,{hitDiceLeft:c.hitDiceLeft,
    hitDicePool:c.hitDicePool,hp:c.hp});
  save();renderChars();renderEditor();draw();
  return total}
// ----- Antecedente na ficha: ver, trocar e remover (recalcula) -----
// Rascunho da troca por ficha (não salva): {key,choices,force}.
const sheetBgDraft=new Map();
// Prévia da troca: duplicidade conta contra tudo que já é proficiente
// fora do antecedente atual (classe/raça/manual), igual ao aplicar.
function backgroundPreviewFor(c,key,choices){
  const old=storedBackground(c);
  const otherSources=new Set([
    ...(((c.skillChoices||{}).class)||[]),
    ...(((c.skillChoices||{}).race)||[]),
    ...raceFixedSkills(raceKeyOfChar(c)),
    ...((c.choices&&c.choices.loreSkills)||[])]);
  const existingSkills=SKILLS.map(s=>s[0]).filter(k=>
    skillProfLevel(c,k)>=1
    &&!(old&&old.skills.includes(k)&&!otherSources.has(k)));
  return resolveBackground(key,choices,{
    existingSkills,
    existingTools:BG_CLASS_FIXED_TOOLS[classKeyOfChar(c)]||[],
    existingLanguages:raceLanguagesOfChar(c)})}
function backgroundSectionHtml(c,edit){
  const stored=storedBackground(c);
  const draft=sheetBgDraft.get(c.id);
  const draftKey=draft?draft.key:(stored?stored.key:'');
  const editing=!!(draft&&(draft.force
    ||draft.key!==(stored?stored.key:'')));
  const dis=edit?'':'disabled';
  let h=`<div class="sheet-sec sp-biografia"><h4>📜 Antecedente</h4>
  <label>Antecedente${edit?'':' (só o dono/mestre troca)'}</label>
  <select class="c-bg-select" ${dis} title="Trocar recalcula os benefícios: sai o do antigo, entra o do novo, sem apagar escolhas manuais">
    <option value="" ${!draftKey?'selected':''}>(nenhum)</option>
    ${BACKGROUND_ORDER.map(k=>`<option value="${k}" ${draftKey===k?'selected':''}>${esc(BACKGROUNDS[k].name)}${BACKGROUNDS[k].variantOf?' (variante)':''}</option>`).join('')}
  </select>`;
  if(stored&&!editing){
    h+=`<p class="small" style="margin-top:6px"><b>${esc(stored.name)}</b> — ${esc(BACKGROUNDS[stored.key].desc)}<br>
    Perícias: <b>${stored.skills.map(skillNameOf).join(', ')||'—'}</b>${stored.tools.length?'<br>Ferramentas: <b>'+stored.tools.map(esc).join(', ')+'</b>':''}${stored.languages.length?'<br>Idiomas: <b>'+stored.languages.map(esc).join(', ')+'</b>':''}<br>
    Equipamento: ${stored.equipment.map(esc).join(', ')} · bolsa ${stored.coinsPo} po<br>
    Característica — <b>${esc(stored.feature[0])}:</b> ${esc(stored.feature[1])}</p>
    ${edit?'<button class="mini c-bg-rechoose" title="Refazer as escolhas (substituta/ferramenta/idioma) deste mesmo antecedente">↻ Trocar escolhas</button>':''}`}
  else if(!stored&&!editing){
    h+=`<p class="small" style="margin-top:6px">Sem antecedente (ficha antiga ou criada em branco continua válida). Escolha um acima para ganhar 2 perícias, ferramentas/idiomas, equipamento e característica — ou deixe assim.</p>`}
  if(editing){
    if(!draftKey){
      h+=`<p class="small" style="margin-top:6px">Remover tira as perícias só do antecedente, o texto gerado em traços/inventário e as moedas da bolsa (sem saldo negativo). Escolhas manuais ficam.</p>
      <button class="c-bg-apply" style="width:100%" ${dis}>✕ Remover antecedente</button>`}
    else{
      const bg=BACKGROUNDS[draftKey];
      const res=backgroundPreviewFor(c,draftKey,draft.choices);
      const choices=draft.choices;
      let toolIdx=-1;
      h+=`<p class="small" style="margin-top:6px"><b>${esc(bg.name)}</b> — ${esc(bg.desc)}<br>
      Perícias: <b>${res.skills.map(skillNameOf).join(', ')||'—'}</b><br>
      Equipamento: <b>${res.equipment.map(esc).join(', ')}</b> · bolsa com <b>${res.coins} po</b><br>
      Característica — <b>${esc(bg.feature[0])}:</b> ${esc(bg.feature[1])}</p>`;
      if(res.duplicateSkills.length)
        h+=`<p class="small">⚠️ <b>${res.duplicateSkills.map(skillNameOf).join(', ')}</b> já é proficiente nesta ficha — escolha <b>${res.duplicateSkills.length}</b> substituta(s) (escolhidas <b>${res.substituteSkills.length}/${res.duplicateSkills.length}</b>):</p>
        <div class="wizgrid">${SKILLS.map(sk=>sk[0])
          .filter(k=>choices.skills.includes(k)
            ||(!bg.skills.includes(k)
              &&!res.existingSkills.includes(k)))
          .map(k=>{const sk=skillByKey(k);
            return `<button data-bg-skill="${k}" class="${choices.skills.includes(k)?'on':''}" ${dis}>${sk[1]} <small>${sk[2]}${choices.skills.includes(k)?' · ✓':''}</small></button>`}).join('')}</div>`;
      if(res.toolSlots.length)
        h+=`<p class="small" style="margin-top:8px"><b>Ferramentas:</b> ${res.toolSlots.filter(x=>x.fixed).map(x=>esc(x.fixed)).join(', ')||'—'}</p>`
        +res.toolSlots.filter(x=>!x.fixed).map(slot=>{toolIdx++;
          const opts=[...new Set([...(slot.chosen?[slot.chosen]:[]),
            ...slot.options])];
          return `<label>${esc(slot.label)}</label>
          <select data-bg-tool="${toolIdx}" ${dis}>
            <option value="">(escolha)</option>
            ${opts.map(o=>`<option value="${esc(o)}" ${slot.chosen===o?'selected':''}>${esc(o)}</option>`).join('')}
          </select>`}).join('');
      if(bg.languages)
        h+=`<p class="small" style="margin-top:8px"><b>Idiomas:</b> escolha <b>${bg.languages}</b> sem repetir os da raça.</p>`
        +Array.from({length:bg.languages},(_,i)=>{
          const cur=choices.languages[i]||'';
          const opts=res.languageOptions.filter(l=>l===cur
            ||!choices.languages.includes(l));
          return `<label>Idioma ${i+1}</label>
          <select data-bg-lang="${i}" ${dis}>
            <option value="">(escolha)</option>
            ${opts.map(o=>`<option value="${esc(o)}" ${cur===o?'selected':''}>${esc(o)}</option>`).join('')}
          </select>`}).join('');
      h+=`${res.complete?'':'<p class="small" style="color:#fca5a5">⚠️ Falta: '+res.errors.map(esc).join(' · ')+'.</p>'}
      <button class="c-bg-apply" style="width:100%" ${edit&&res.complete?'':'disabled'} title="Remove os benefícios do antecedente antigo e aplica os deste">✅ Aplicar antecedente (recalcula)</button>`}}
  return h+'</div>'}
function charCardHtml(c,forceExpanded){
    migrateChar5e(c);
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    const edit=perm.edit,lc=perm.editLevelClass,expanded=!!forceExpanded||isCharExpanded(c);
    const mode=sheetRollMode[c.id]||'normal';
    const dis=edit?'':'disabled',disLC=lc?'':'disabled';
    const rollTitle=what=>'Rolar '+what+' no chat. Shift+clique = vantagem · Alt+clique = desvantagem';
    const headArt=charArtFor(c);
    const head=`
    <div class="sheet-head" style="border-left:5px solid ${esc(c.color||'#8b5cf6')};padding-left:8px"><span class="sheet-dot" title="Retrato do token" style="background-color:${esc(c.color||'#8b5cf6')};border-color:${esc(c.color||'#8b5cf6')}${headArt?';background-image:url(&quot;'+esc(headArt)+'&quot;)':''}"></span>
      <input class="c-name" value="${esc(c.name)}" style="font-weight:700" ${dis} title="Nome do personagem">
      <button class="c-expand" style="flex:none" title="${expanded?'Recolher a ficha':'Expandir a ficha completa (atributos, resistências, perícias...)'}">${expanded?'▼ Recolher':'▶ Ficha completa'}</button>
      <button class="c-open-win" style="flex:none" title="Abrir a ficha em janela flutuante sobre o mapa (arrastável, redimensionável, várias ao mesmo tempo)">🪟 Janela</button>
      ${isGM()?`<button class="c-token" style="flex:none" title="Colocar o token deste personagem na cena atual">🎯</button><button class="c-del" style="flex:none" title="Excluir esta ficha">🗑️</button>`:''}
    </div>
    <p class="small">${c.race?esc(c.race):'Sem raça'} · ${esc(classesLabel(c)||c.cls||'Sem classe')} · nv total ${c.level}${storedBackground(c)?' · '+esc(storedBackground(c).name):''} · ${c.kind==='player'?'🧙 Personagem de jogador':'👹 NPC (só o mestre controla)'}<br>
    ❤️ PV <b>${clampHpValue(c,c.hp)}/${effectiveHpMax(c)}</b>${effectiveHpMax(c)!==c.hpMax?' <span class="small">(máx. base '+c.hpMax+', exaustão)</span>':''}${c.hpTemp>0?' (+'+c.hpTemp+' temp)':''} · 🛡️ CA <b>${effectiveAcForChar(c)}</b>${effectiveAcForChar(c)!==c.ac?' <span class="small">(base '+c.ac+' · '+esc(acEffectNotes(c))+')</span>':''} · ⚔️ Iniciativa <b>${fmtMod(initiativeBonus(c))}</b> · 🏃 Deslocamento <b>${c.speedM} m</b> · 🎓 Proficiência <b>${fmtMod(charProfBonus(c))}</b> · 👁️ Percepção passiva <b>${passivePerception(c)}</b> · 🔍 Investigação passiva <b>${passiveInvestigation(c)}</b>${c.concentratingOn?' · 🧠 concentrando em <b>'+esc(c.concentratingOn)+'</b>':''}${c.kind==='player'&&c.hp<=0?' · 💀 <b>testes de morte '+c.deathSaves.success+'✓/'+c.deathSaves.fail+'✕</b>':''}</p>
    <div class="hpbar"><div style="width:${clamp(clampHpValue(c,c.hp)/effectiveHpMax(c)*100,0,100)}%"></div></div>
    ${isGM()?`<div class="row" style="margin:4px 0;align-items:center"><label style="margin:0;flex:none">📂 Pasta</label><input class="c-folder" value="${esc(typeof folderNameOf==='function'?folderNameOf(c):'')}" placeholder="Sem pasta (ex.: Grupo, NPCs da vila)" title="Pasta para organizar a lista de personagens (Etapa 10): agrupa e entra na busca" style="flex:1"></div>`:''}
    ${c.kind==='player'||classKeyOfChar(c)?(()=>{const prog=xpProgress(c);
      const gate=levelUpGate(c,SESSION?SESSION.role:null,
        SESSION?SESSION.charId:null);
      const own=isGM()||(SESSION&&SESSION.charId===c.id);
      return `<div class="xpbar${prog.ready?' ready':''}" title="XP: ${prog.xp}${prog.next!==null?' de '+prog.next+' p/ o nível '+(c.level+1):' (nível máximo)'}"><div style="width:${prog.pct}%"></div></div>
      <p class="small">⭐ XP <b>${prog.xp}</b>${prog.next!==null?' / '+prog.next+' p/ o nível '+(c.level+1)+' (faltam '+prog.remaining+')':' · nível máximo'}${prog.ready?' · <span class="ready-tag">⬆️ pronto para subir de nível!</span>':''}${c.levelUpReady&&!prog.ready?' · <span class="ready-tag">subida liberada pelo mestre</span>':''}</p>
      ${classKeyOfChar(c)&&c.level<20&&own?`<button class="btn-levelup c-levelup${prog.ready||c.levelUpReady?' ready':''}" title="${gate.ok?'Abrir o assistente de subida p/ o nível '+(c.level+1)+' com prévia do que ganha':esc(gate.reason)+' — abre a prévia do próximo nível'}">⬆️ Subir de nível${prog.ready?' — pronto!':''}</button>`:''}`})():''}`;
    if(!expanded)return `<div class="card" data-id="${c.id}">${head}</div>`;
    const attrsHtml=ATTRS.map(a=>`<div class="attrbox">${macroPinBtn('attr',a,'Teste de '+ATTR_LABELS[a])}
      <div class="an">${a} · ${ATTR_LABELS[a]}</div>
      <input type="number" class="c-attr" data-attr="${a}" value="${c.attrs[a]}" min="1" max="30" ${dis} title="Valor de ${ATTR_LABELS[a]}">
      <button class="modbtn" data-attr-roll="${a}" ${perm.roll?'':'disabled'} title="${rollTitle('teste de '+ATTR_LABELS[a])}">${fmtMod(modOf(c.attrs[a]))}</button>
      <div class="saverow"><label style="margin:0;display:flex;gap:3px;align-items:center" title="${(()=>{const ck=classKeyOfChar(c);return ck&&!isGM()?'Resistências são as da classe ('+CLASS_PROFICIENCIES[ck].saves.join(' e ')+') — só o mestre ajusta':'Proficiente na resistência de '+a})()}"><input type="checkbox" data-save="${a}" ${c.saves[a]?'checked':''} ${dis||(classKeyOfChar(c)&&!isGM()?'disabled':'')}>Resist.</label>
      <button data-save-roll="${a}" ${perm.roll?'':'disabled'} title="${rollTitle('resistência de '+a)}">${fmtMod(saveBonus(c,a))}</button>${macroPinBtn('save',a,'Resistência de '+a)}</div>
    </div>`).join('');
    const audit=charSkillAudit(c);
    const bgSkillKeys=backgroundSkillKeys(c);
    const skillSource=k=>{
      if(audit.fixed.includes(k))return{label:'raça',warn:false};
      if(audit.classPicks.includes(k))return{label:'classe',warn:false};
      if(audit.racePicks.includes(k))return{label:'raça (escolha)',warn:false};
      if(bgSkillKeys.includes(k))return{label:'antecedente',warn:false};
      if(skillProfLevel(c,k)>=1)return audit.rules
        ?{label:'⚠ fora do padrão',warn:true}:{label:'outra',warn:false};
      return null};
    const profSummaryHtml=(()=>{if(!audit.rules)return `<p class="small" style="margin-bottom:4px">Sem classe conhecida: proficiências livres nesta ficha (o mestre define classe/raça). ○ sem proficiência · ● proficiente · ★ especialização (×2).</p>`;
      const r=audit.rules,cp=CLASS_PROFICIENCIES[audit.clsKey];
      const classListLabel=r.classList==='any'?'quaisquer perícias'
        :r.classList.map(skillNameOf).join(', ');
      const armorWarn=(()=>{const inv=normProfName(c.inventory);
        const found=Object.keys(ARMOR_CATEGORIES).find(a=>inv.includes(a));
        if(found&&armorProficient(audit.clsKey,found)===false)
          return '<br>⚠️ <b>Armadura no inventário fora da proficiência da classe</b> — desvantagem em testes/ataques/resistências de FOR e DES enquanto usar (regra 5e; mestre aplica).';
        if(inv.includes('escudo')&&armorProficient(audit.clsKey,'escudo')===false)
          return '<br>⚠️ <b>Escudo no inventário sem proficiência da classe</b> — desvantagem em FOR/DES enquanto usar (mestre aplica).';
        return ''})();
      return `<p class="small" style="margin-bottom:4px">
        <b>${esc(c.cls)}</b> escolhe <b>${r.classCount}</b> entre: ${esc(classListLabel)} — escolhidas <b>${audit.classPicks.length}/${r.classCount}</b>${r.raceExtra?'<br><b>'+esc(c.race||'Raça')+'</b>: +<b>'+r.raceExtra+'</b> quaisquer — escolhidas <b>'+audit.racePicks.length+'/'+r.raceExtra+'</b>':''}${r.raceFixed.length?'<br>Da raça, já proficiente (não consome escolha): <b>'+r.raceFixed.map(skillNameOf).join(', ')+'</b>':''}${audit.expertiseAllowance?'<br>Especialização (★): <b>'+audit.expertise.length+'/'+audit.expertiseAllowance+'</b>':''}
        ${bgSkillKeys.length?'<br>Do antecedente ('+esc(storedBackground(c).name)+'), já proficiente: <b>'+bgSkillKeys.map(skillNameOf).join(', ')+'</b>':''}
        <br>Resistências da classe: <b>${cp.saves.join(' e ')}</b> · Armaduras: ${esc(cp.armorLabel)} · Armas: ${esc(cp.weaponsLabel)}${cp.tools&&cp.tools!=='—'?' · Ferramentas: '+esc(cp.tools):''}${armorWarn}
        ${(()=>{const shown=audit.warnings.filter(w=>
            !bgSkillKeys.some(k=>w.startsWith(skillNameOf(k)+' (')));
          return shown.length?'<br><span style="color:#fca5a5">⚠️ Fora do padrão da classe: '+esc(shown.join(' · '))+(isGM()?' (mestre pode manter — multiclasse/extra)':' — peça ao mestre p/ ajustar')+'</span>':''})()}
        <br>○ sem proficiência · ● proficiente · ★ especialização (×2). Clique no nome para rolar.${isGM()?' Mestre: clique livre (aviso acima mostra o que fugiu da regra).':' Você só marca dentro da lista/quantidade da classe e da raça.'}</p>`})();
    const skillsHtml=SKILLS.map(sk=>{const p=skillProfLevel(c,sk[0]);
      const sym=p===2?'★':p===1?'●':'○';
      const src=skillSource(sk[0]);
      // Jogador: botao trava quando marcar estouraria a regra (com o porque
      // no title); tirar sempre pode. Mestre: livre, com aviso na secao.
      let profDis=dis,ptitle=p===2?'Especialização (proficiência ×2) — clique para tirar'
        :p===1?'Proficiente — clique p/ '+(audit.expertiseAllowance>audit.expertise.length?'especialização (×2)':'tirar')
        :'Sem proficiência — clique para marcar proficiente';
      if(edit&&!isGM()&&audit.rules&&p===0
         &&!bgSkillKeys.includes(sk[0])){
        const r=audit.rules,inList=r.classList==='any'||r.classList.includes(sk[0]);
        const classFree=audit.classPicks.length<r.classCount;
        const raceFree=audit.racePicks.length<r.raceExtra;
        const fixed=r.raceFixed.includes(sk[0]);
        if(!fixed&&!((inList&&classFree)||raceFree)){
          profDis='disabled';
          ptitle=!inList&&!r.raceExtra
            ?sk[1]+' não está na lista de perícias da classe — não dá p/ marcar'
            :'Escolhas completas ('+audit.classPicks.length+'/'+r.classCount
              +' da classe'+(r.raceExtra?', '+audit.racePicks.length+'/'+r.raceExtra+' da raça':'')
              +') — tire uma antes de marcar outra'}}
      if(edit&&!isGM()&&audit.rules&&p===1
         &&audit.expertiseAllowance<=audit.expertise.length)
        ptitle='Proficiente — clique p/ tirar (especialização ★ é só de Ladino/Bardo nos níveis certos)';
      return `<div class="skillrow" draggable="true" data-macro-drag="skill|${sk[0]}">
        <button class="profbtn p${p}" data-skill-prof="${sk[0]}" ${profDis} title="${esc(ptitle)}">${sym}</button>
        <button class="sroll" data-skill-roll="${sk[0]}" ${perm.roll?'':'disabled'} title="${rollTitle(sk[1])}">${sk[1]} <span class="sattr">(${sk[2]})</span></button>
        ${src?`<span class="ssrc${src.warn?' warn':''}" title="Fonte desta proficiência">${src.label}</span>`:''}
        <span class="sbonus">${fmtMod(skillBonus(c,sk[0]))}</span>${macroPinBtn('skill',sk[0],sk[1])}</div>`}).join('');
    // ----- Etapa 3: ataques, magias, descansos, morte -----
    const myToken=findCharToken(c);
    const targetTok=currentTargetToken({});
    const targetDist=myToken&&targetTok
      ?tokenDistanceM(myToken,targetTok,scene().metersPer||1.5):null;
    const targetHtml=`<div class="row" style="margin-bottom:6px">
      <span class="small" style="flex:1">🎯 Alvo atual: <b>${targetTok?esc(targetTok.name):'nenhum'}</b>${targetDist!==null?' a <b>'+fmtM(targetDist)+'</b>':''}<br>
      <span class="small">Alcance é medido na grade, borda a borda entre os espaços dos tokens (criatura Grande conta por qualquer quadrado que ocupa; diagonal conta como adjacente). Sem alvo, ataca/conjura sem checagem.</span></span>
      <select class="c-target-sel" style="flex:1" title="Marcar alvo (igual ao 🎯 do clique direito no token)">
        <option value="">(sem alvo)</option>
        ${scene().tokens.filter(tk=>isGM()||tokenVisibleToViewer(tk)).map(tk=>{
          // CA no rótulo só p/ quem pode saber: mestre, ou token de
          // personagem de jogador. NPC/monstro entra só com o nome —
          // na visão do jogador nem existe CA real do monstro.
          const tkChar=charOfToken(tk);
          const caTxt=(!isPlayerView()
            ||(tkChar&&tkChar.kind==='player'))?' (CA '+tk.ac+')':'';
          return `<option value="${tk.id}" ${targetTok&&tk.id===targetTok.id?'selected':''}>${esc(tk.name)}${caTxt}</option>`}).join('')}
      </select></div>`;
    const pactHtml=(()=>{if(classKeyOfChar(c)!=='bruxo'
        ||(c.choices||{}).pactBoon!=='lamina')return'';
      const pw=c.pactWeapon||{};
      const forms=pactWeaponForms();
      const bindable=c.attacks.filter(a=>!isPactFormAttack(a));
      return `<div class="sheet-sec sp-principal sp-aftercols"><h4>🗡️ Arma do Pacto (Pacto da Lâmina)</h4>
      <p class="small">Conjure uma arma (proficiência automática, <b>CAR</b> no ataque/dano) ou vincule uma arma sua por ritual (vira mágica, some/aparece à vontade e conta como foco). Arma do Pacto Aprimorada: +1 se não for mágica.</p>
      <div class="row"><select class="c-pact-form" ${dis} style="flex:1">
        <option value="">— conjurar forma… —</option>
        ${forms.map(f=>`<option ${pw.form===f?'selected':''}>${esc(f)}</option>`).join('')}
      </select>
      <button class="c-pact-dismiss" ${dis} title="Guardar/dispensar a arma do pacto">Guardar</button></div>
      <div class="row"><select class="c-pact-bind" ${dis} style="flex:1">
        <option value="">— vincular arma existente… —</option>
        ${bindable.map(a=>`<option value="${esc(a.id)}" ${pw.boundAttackId===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}
      </select>
      <button class="c-pact-unbind" ${dis} title="Desfazer o vínculo (a arma volta ao normal)">Desvincular</button></div>
      ${pw.form?`<p class="small">✨ Arma conjurada: <b>${esc(pw.form)} (pacto)</b> nos ataques.</p>`:''}
      ${pw.boundAttackId?`<p class="small">🔗 Arma vinculada: <b>${esc((c.attacks.find(a=>a.id===pw.boundAttackId)||{}).name||'')}</b>.</p>`:''}
      </div>`})();
    const attacksHtml=c.attacks.length?c.attacks.map(a=>`
      <div class="atkrow" data-atk-row="${a.id}" draggable="true" data-macro-drag="attack|${a.id}">
        <div class="head"><b>${typeof iconHtmlForAttack==='function'?iconHtmlForAttack(a):'⚔️'} ${esc(a.name)}</b>
          <span class="small">${fmtMod(a.bonus)} · ${esc(a.dmgFormula)}${a.dmgType?' '+esc(a.dmgType):''} · alcance ${fmtM(a.rangeM)}${a.props?' · '+esc(a.props):''}${weaponProficient(classKeyOfChar(c),a.name)===false?' · <span style="color:#fca5a5" title="Sem proficiência com esta arma: o bônus de ataque não deveria incluir o bônus de proficiência (confira o campo Bônus em Editar ataque)">⚠ sem proficiência c/ a arma</span>':''}</span>
          <button class="mini" data-atk-roll="${a.id}" ${perm.roll?'':'disabled'} title="Atacar: sem alvo marcado, entra no modo de mira e você clica no alvo no mapa. Rola d20 ${fmtMod(a.bonus)} e o dano; confere alcance, linha de visão e CA. Shift+clique = vantagem · Alt+clique = desvantagem">⚔️ Atacar</button>
          <button class="mini" data-atk-range="${a.id}" title="Mostrar/esconder o círculo de alcance no mapa">◎ Alcance</button>${macroPinBtn('attack',a.id,a.name)}<button class="mini c-pin" data-pin-kind="attack" data-pin-ref="${a.id}" title="${(typeof isPinned==='function'&&isPinned(c,'attack',a.id))?'Fixado na barra de ações do token — clique p/ desafixar':'Fixar na barra de ações do token (estilo Foundry)'}">${(typeof isPinned==='function'&&isPinned(c,'attack',a.id))?'📌':'📍'}</button>
          <button class="mini" data-atk-del="${a.id}" ${dis} title="Remover este ataque">🗑️</button>
        </div>
        <details class="editbox" data-editbox="atk-${a.id}" ${openEditBoxes.has('atk-'+a.id)?'open':''}><summary>✏️ Editar ataque</summary>
        <div class="grid3">
          <div><label>Nome</label><input data-atk-field="name" data-atk-id="${a.id}" value="${esc(a.name)}" ${dis}></div>
          <div><label>Bônus de ataque</label><input type="number" data-atk-field="bonus" data-atk-id="${a.id}" value="${a.bonus}" ${dis}></div>
          <div><label>Dano (fórmula)</label><input data-atk-field="dmgFormula" data-atk-id="${a.id}" value="${esc(a.dmgFormula)}" ${dis} placeholder="1d8+3"></div>
          <div><label>Tipo de dano</label><input data-atk-field="dmgType" data-atk-id="${a.id}" value="${esc(a.dmgType)}" ${dis} placeholder="cortante"></div>
          <div><label>Alcance (m)</label><input type="number" step="0.5" min="0" data-atk-field="rangeM" data-atk-id="${a.id}" value="${a.rangeM}" ${dis}></div>
          <div><label>Propriedades</label><input data-atk-field="props" data-atk-id="${a.id}" value="${esc(a.props)}" ${dis} placeholder="munição, arremesso..."></div>
          <div><label>Ícone 🎨</label><select data-atk-icon="${a.id}" ${dis} title="Ícone desenhado exibido ao lado do nome (ficha, barra de ações e seletor)">${typeof iconOptionsHtml==='function'?iconOptionsHtml(a):''}</select></div>
        </div></details>
      </div>`).join('')
      :'<p class="small">Nenhum ataque cadastrado. Adicione abaixo ou pelo 📚 Compêndio (monstros já vêm com ataques).</p>';
    // ----- Multiataque personalizado (anim5): só mestre, só NPC -----
    // O mestre monta a sequência com ataques que a ficha JÁ TEM.
    // Salva em c.multiattackCustom (desta ficha, instância única);
    // com sequência válida ela tem precedência sobre o traço oficial.
    const multiHtml=(isGM()&&c.kind==='npc')?(()=>{
      const custom=sanitizeCustomMultiattack(c);
      const official=(c.multiattack&&Array.isArray(c.multiattack.steps)
        &&c.multiattack.steps.length)?c.multiattack:null;
      const eff=custom||official;
      const stepsHtml=custom?custom.steps.map((s,i)=>`
        <div class="atkrow"><div class="head"><b>${s.times}× ${esc(s.attackName)}</b>
          <span class="small">passo ${i+1} da sequência</span>
          <span style="display:inline-flex;gap:4px;align-items:center">× <input type="number" data-multi-times="${i}" value="${s.times}" min="1" max="6" style="width:56px" title="Quantas vezes este ataque entra na sequência"></span>
          <button class="mini" data-multi-del="${i}" title="Tirar este passo da sequência">🗑️</button>
        </div></div>`).join('')
        :'<p class="small">Nenhuma sequência personalizada montada.</p>';
      return `<div class="sheet-sec" style="margin-top:8px"><h4>🔁 Multiataque personalizado</h4>
      <p class="small">Monte a sequência com ataques que este monstro/NPC <b>já tem</b> na lista acima (ex.: 2× Cimitarra + 1× Mordida). Vale <b>só para esta ficha</b> — outro monstro igual não muda. Com a sequência salva, o botão <b>🔁 Multiataque</b> aparece na barra de ações do token e executa tudo no alvo 🎯 gastando <b>1 ação</b>.</p>
      ${official?`<p class="small">📜 Traço oficial deste monstro: <b>${official.steps.map(s=>s.times+'× '+esc(s.attackName)).join(' + ')}</b>${custom?' — <b>substituído</b> pela sua sequência personalizada abaixo.':' — em uso (nenhuma sequência personalizada).'}</p>`:''}
      ${stepsHtml}
      ${c.attacks.length?`<div class="row" style="margin-top:6px">
        <select class="c-multi-add-sel" style="flex:1" title="Ataque desta ficha para entrar na sequência">
          ${c.attacks.map(a=>`<option value="${esc(a.name)}">${esc(a.name)}</option>`).join('')}
        </select>
        <input type="number" class="c-multi-add-times" value="1" min="1" max="6" style="flex:.35" title="Quantidade">
        <button class="c-multi-add" style="flex:1" title="Adicionar este ataque à sequência personalizada">➕ Adicionar passo</button>
      </div>`:'<p class="small">Adicione um ataque à ficha primeiro — a sequência só usa ataques existentes.</p>'}
      ${custom?`<button class="c-multi-clear" style="width:100%;margin-top:6px" title="Apagar a sequência personalizada${official?' e voltar ao traço oficial':''}">🧹 Remover multiataque personalizado${official?' (volta o oficial)':''}</button>`:''}
      ${eff?`<p class="small" style="margin-top:6px">✅ Em combate: <b>${eff.steps.map(s=>s.times+'× '+esc(s.attackName)).join(' + ')}</b>${custom?' (personalizado)':' (oficial)'}.</p>`:''}
      </div>`})():'';
    const slotsHtml=[1,2,3,4,5,6,7,8,9].map(lv=>{
      const s=c.spellSlots[lv];
      const dots=Array.from({length:s.total},(_,i)=>
        `<button class="slotdot ${i<s.used?'used':''}" data-slot-dot="${lv}" data-slot-idx="${i}" ${dis} title="Espaço de nível ${lv} ${i<s.used?'gasto':'disponível'} — clique para ${i<s.used?'devolver':'gastar'}"></button>`).join('');
      return `<div class="slotbox"><span class="small">Nível ${lv}</span>
        <div class="dots">${dots||'<span class="small">—</span>'}</div>
        <label style="margin:2px 0 0">total</label>
        <input type="number" min="0" max="20" data-slot-total="${lv}" value="${s.total}" ${dis} title="Total de espaços de nível ${lv}" style="text-align:center;padding:2px">
        <span class="small">${s.used}/${s.total} usados</span></div>`}).join('');
    // anim14: a seção de magias/espaços só aparece de verdade para
    // quem CONJURA (classe conjuradora, pacto, subclasse conjuradora)
    // ou para quem TEM magia/espaço na ficha. Bárbaro e cia. não
    // veem mais a grade 1–9 zerada: só o botão discreto de adicionar.
    const isCasterChar=!!(casterKindFor(classKeyOfChar(c),c.subclass)
      ||nonPactCasters(c).length>0
      ||(c.pactSlots&&c.pactSlots.total>0)
      ||(c.spells&&c.spells.length>0)
      ||Object.values(c.spellSlots||{}).some(s=>s&&(+s.total||0)>0));
    const myAreasCount=(()=>{let n=0;
      (S.scenes||[]).forEach(sc2=>(sc2.spellAreas||[]).forEach(a=>{
        if(a.casterCharId===c.id)n++}));return n})();
    const showFxSection=isCasterChar||effectsOfChar(c).length>0
      ||myAreasCount>0;
    const spellsSorted=[...c.spells].sort((x,y)=>x.level-y.level
      ||x.name.localeCompare(y.name));
    const spellsHtml=spellsSorted.length?spellsSorted.map(s=>{
      const slotPadrao=s.level===0?0:chooseSlotLevel(c,s,null);
      const slotOpts=(s.level===0?''
        :Array.from({length:10-s.level},(_,i)=>s.level+i).map(lv=>{
          const sl=c.spellSlots[lv];
          const livres=Math.max(0,sl.total-sl.used);
          return `<option value="${lv}" ${lv===slotPadrao?'selected':''} ${livres===0?'disabled':''}>espaço nv ${lv} (${livres} livre${livres===1?'':'s'})</option>`}).join(''))
        +((typeof pactSeparate==='function'&&pactSeparate(c)
           &&c.pactSlots&&s.level>0&&s.level<=c.pactSlots.level)
          ?`<option value="pacto" ${c.pactSlots.used>=c.pactSlots.total?'disabled':''}>🔮 pacto nv ${c.pactSlots.level} (${Math.max(0,c.pactSlots.total-c.pactSlots.used)} livres — volta no curto)</option>`:'');
      return `<div class="spellrow" data-spell-row="${s.id}" draggable="true" data-macro-drag="spell|${s.id}">
        <div class="head"><b>✨ ${esc(s.name)}</b>${(c.grantedSpells||[]).includes(s.name)?'<span class="granted-tag" title="Magia concedida pela subclasse (domínio/patrono/círculo/juramento)">⭐ concedida</span>':''}
          <span class="small">${esc(spellMetaLabel(s))}${s.dmgFormula&&s.dmgFormula!=='0'?' · '+(s.effect==='cura'?'cura ':'dano ')+esc(s.dmgFormula)+(s.addMod?' + mod.':'')+(s.dmgType?' '+esc(s.dmgType):''):''}</span>
          ${s.level>0?`<select data-spell-slot="${s.id}" style="flex:none;width:auto" title="Nível do espaço gasto (maior = conjurar ampliado)">${slotOpts}</select>`
            :'<span class="small">truque</span>'}
          <button class="mini" data-spell-cast="${s.id}" ${perm.roll?'':'disabled'} title="Conjurar: gasta o espaço, confere alcance/linha de visão e rola no chat. Magia de área abre o molde no mapa">✨ Conjurar</button>
          <button class="mini" data-spell-range="${s.id}" title="Mostrar/esconder o círculo de alcance no mapa">◎ Alcance</button>${macroPinBtn('spell',s.id,s.name)}<button class="mini c-pin" data-pin-kind="spell" data-pin-ref="${esc(s.name)}" title="${(typeof isPinned==='function'&&isPinned(c,'spell',s.name))?'Fixada na barra de ações do token — clique p/ desafixar':'Fixar na barra de ações do token (estilo Foundry)'}">${(typeof isPinned==='function'&&isPinned(c,'spell',s.name))?'📌':'📍'}</button>
          <button class="mini" data-spell-del="${s.id}" ${dis} title="Remover esta magia da ficha">🗑️</button>
        </div>
        ${s.desc?`<p class="small">${esc(s.desc)}</p>`:''}
        <details class="editbox" data-editbox="spell-${s.id}" ${openEditBoxes.has('spell-'+s.id)?'open':''}><summary>✏️ Editar magia</summary>
        <div class="grid3">
          <div><label>Nome</label><input data-spell-field="name" data-spell-id="${s.id}" value="${esc(s.name)}" ${dis}></div>
          <div><label>Nível (0=truque)</label><input type="number" min="0" max="9" data-spell-field="level" data-spell-id="${s.id}" value="${s.level}" ${dis}></div>
          <div><label>Escola</label><input data-spell-field="school" data-spell-id="${s.id}" value="${esc(s.school)}" ${dis}></div>
          <div><label>Alcance: tipo</label><select data-spell-field="rangeKind" data-spell-id="${s.id}" ${dis}>
            <option value="m" ${s.rangeKind==='m'?'selected':''}>Metros</option>
            <option value="toque" ${s.rangeKind==='toque'?'selected':''}>Toque (adjacente)</option>
            <option value="pessoal" ${s.rangeKind==='pessoal'?'selected':''}>Pessoal</option></select></div>
          <div><label>Alcance (m)</label><input type="number" step="0.5" min="0" data-spell-field="rangeM" data-spell-id="${s.id}" value="${s.rangeM}" ${dis}></div>
          <div><label>Duração</label><input data-spell-field="duration" data-spell-id="${s.id}" value="${esc(s.duration)}" ${dis}></div>
          <div><label>Componentes</label><input data-spell-field="components" data-spell-id="${s.id}" value="${esc(s.components)}" ${dis} placeholder="V, S, M"></div>
          <div><label>Efeito</label><select data-spell-field="effect" data-spell-id="${s.id}" ${dis}>
            ${SPELL_EFFECTS.map(e=>`<option value="${e}" ${s.effect===e?'selected':''}>${SPELL_EFFECT_LABELS[e]}</option>`).join('')}</select></div>
          <div><label>Resistência (atributo)</label><select data-spell-field="saveAttr" data-spell-id="${s.id}" ${dis}>
            ${ATTRS.map(a=>`<option value="${a}" ${s.saveAttr===a?'selected':''}>${a}</option>`).join('')}</select></div>
          <div><label>Dano/cura (fórmula)</label><input data-spell-field="dmgFormula" data-spell-id="${s.id}" value="${esc(s.dmgFormula)}" ${dis} placeholder="8d6"></div>
          <div><label>Tipo de dano</label><input data-spell-field="dmgType" data-spell-id="${s.id}" value="${esc(s.dmgType)}" ${dis}></div>
          <div><label>Dano extra / nível acima</label><input data-spell-field="upcastFormula" data-spell-id="${s.id}" value="${esc(s.upcastFormula)}" ${dis} placeholder="1d6"></div>
          <div><label>Área</label><select data-spell-field="areaType" data-spell-id="${s.id}" ${dis}>
            ${AREA_TYPES.map(a=>`<option value="${a}" ${s.areaType===a?'selected':''}>${AREA_LABELS[a]}</option>`).join('')}</select></div>
          <div><label>Tamanho da área (m)</label><input type="number" step="0.5" min="0" data-spell-field="areaSizeM" data-spell-id="${s.id}" value="${s.areaSizeM}" ${dis} title="Círculo: raio · cone/linha: comprimento · cubo: lado"></div>
          <div><label>Largura da linha (m)</label><input type="number" step="0.5" min="0.5" data-spell-field="areaWidthM" data-spell-id="${s.id}" value="${s.areaWidthM}" ${dis}></div>
        </div>
        <div class="row" style="flex-wrap:wrap;margin-top:4px">
          <label style="margin:0;display:flex;gap:4px;align-items:center"><input type="checkbox" style="width:auto" data-spell-field="concentration" data-spell-id="${s.id}" ${s.concentration?'checked':''} ${dis}> Concentração</label>
          <label style="margin:0;display:flex;gap:4px;align-items:center"><input type="checkbox" style="width:auto" data-spell-field="halfOnSave" data-spell-id="${s.id}" ${s.halfOnSave?'checked':''} ${dis}> Metade do dano se passar</label>
          <label style="margin:0;display:flex;gap:4px;align-items:center"><input type="checkbox" style="width:auto" data-spell-field="addMod" data-spell-id="${s.id}" ${s.addMod?'checked':''} ${dis}> Soma mod. de conjuração</label>
        </div>
        <label>Descrição resumida</label><input data-spell-field="desc" data-spell-id="${s.id}" value="${esc(s.desc)}" ${dis}>
        </details>
      </div>`}).join('')
      :'<p class="small">Nenhuma magia na ficha. O mestre adiciona pelo 📚 Compêndio, ou cadastre uma abaixo.</p>';
    const resourcesHtml=c.resources.length?c.resources.map(r=>`
      <div class="resrow" draggable="true" data-macro-drag="resource|${r.id}"><div class="row">
        <input data-res-field="name" data-res-id="${r.id}" value="${esc(r.name)}" ${dis} title="Nome do recurso (ex.: Fúria, Canalizar Divindade)">
        <input type="number" min="0" data-res-field="used" data-res-id="${r.id}" value="${r.used}" ${dis} title="Usados" style="flex:.45">
        <span class="small" style="flex:none">/</span>
        <input type="number" min="0" data-res-field="total" data-res-id="${r.id}" value="${r.total}" ${dis} title="Total" style="flex:.45">
        <select data-res-field="recharge" data-res-id="${r.id}" ${dis} title="Quando volta" style="flex:.8">
          <option value="curto" ${r.recharge==='curto'?'selected':''}>volta no curto</option>
          <option value="longo" ${r.recharge==='longo'?'selected':''}>volta no longo</option></select>
        ${macroPinBtn('resource',r.id,r.name)}<button class="mini" data-res-del="${r.id}" ${dis} title="Remover recurso">🗑️</button>
      </div></div>`).join('')
      :'<p class="small">Sem recursos cadastrados (ex.: Fúria, Ki, Canalizar Divindade). Cadastre para o descanso recuperar sozinho.</p>';
    const ds=c.deathSaves;
    const deathHtml=c.kind==='player'?`
    <div class="sheet-sec sp-principal"><h4>💀 Testes de morte ${c.hp<=0?'<span class="fail">(PV zerado!)</span>':''}</h4>
      <div class="deathdots">
        <span class="small">Sucessos</span>
        ${[0,1,2].map(i=>`<button class="deathdot ${i<ds.success?'s-on':''}" data-death-dot="success" data-death-idx="${i}" ${isGM()?'':'disabled'} title="${isGM()?'Mestre: clique para ajustar os sucessos':'Sucessos nos testes de morte'}">${i<ds.success?'✓':''}</button>`).join('')}
        <span class="small">Falhas</span>
        ${[0,1,2].map(i=>`<button class="deathdot ${i<ds.fail?'f-on':''}" data-death-dot="fail" data-death-idx="${i}" ${isGM()?'':'disabled'} title="${isGM()?'Mestre: clique para ajustar as falhas':'Falhas nos testes de morte'}">${i<ds.fail?'✕':''}</button>`).join('')}
        <button class="mini" data-death-roll ${perm.roll&&c.hp<=0&&!ds.dead&&!ds.stable?'':'disabled'} title="Rolar teste de morte: 10+ sucesso · 9− falha · 1 = 2 falhas · 20 = volta com 1 PV">🎲 Rolar teste de morte</button>
      </div>
      <p class="small">${ds.dead?'☠️ <b>Morto</b> (3 falhas). Curar acima de 0 PV ou descanso longo zera os testes (simplificação da mesa).'
        :ds.stable?'✅ <b>Estabilizado</b> (3 sucessos) — inconsciente, fora de perigo. Cura acima de 0 PV levanta.'
        :c.hp<=0?'Caído/inconsciente. Dano sofrido a 0 PV = 1 falha (crítico = 2). Cura acima de 0 zera os testes.'
        :'Só entram em cena com PV zerado. Dano a 0 PV = 1 falha (crítico = 2); 3 sucessos estabiliza; 3 falhas morre.'}</p>
    </div>`:'';
    return `<div class="card" data-id="${c.id}" data-tab="${sheetTabState[c.id]||'principal'}">${head}
    <div class="sheet-tabs" role="tablist">
      ${[['principal','⚔️ Principal'],['inventario','🎒 Inventário'],['caracteristicas','📜 Características'],['biografia','📖 Biografia']].map(([k,l])=>`<button data-sheet-tab="${k}" class="${(sheetTabState[c.id]||'principal')===k?'on':''}" title="Aba ${l} da ficha">${l}</button>`).join('')}
    </div>
    <div class="rollmode sp-principal" title="Modo das próximas rolagens desta ficha (Shift/Alt no clique também funciona)">
      <button data-rollmode="normal" class="${mode==='normal'?'on':''}" ${perm.roll?'':'disabled'}>Normal</button>
      <button data-rollmode="adv" class="${mode==='adv'?'on':''}" ${perm.roll?'':'disabled'} title="Vantagem: rola 2d20 e fica o maior">Vantagem</button>
      <button data-rollmode="dis" class="${mode==='dis'?'on':''}" ${perm.roll?'':'disabled'} title="Desvantagem: rola 2d20 e fica o menor">Desvantagem</button>
    </div>
    <div class="grid3 sp-biografia">
      <div><label>Classe${lc?'':' (mestre)'}</label><input data-f="cls" data-t="text" value="${esc(c.cls)}" ${disLC}></div>
      <div><label>Nível${lc?'':' (mestre)'}</label><input type="number" data-f="level" value="${c.level}" min="1" max="20" ${disLC}></div>
      <div><label>Raça/origem${lc?'':' (mestre)'}</label><input data-f="race" data-t="text" value="${esc(c.race)}" ${disLC} placeholder="Ex.: elfo, anão..."></div>
    </div>
    <label class="sp-biografia">Objetivo do personagem</label><input class="c-goal sp-biografia" value="${esc(c.goal)}" ${dis}>
    ${classKeyOfChar(c)||c.kind==='player'?`<div class="sheet-sec sp-caracteristicas"><h4>⬆️ Progressão — ${esc(classesLabel(c)||c.cls||'sem classe')} · nível total ${c.level}</h4>
    ${isGM()?`<div class="grid3">
      ${charClasses(c).map(e=>`<div><label>Subclasse — ${esc((CLASS_TEMPLATES[e.key]||{}).name||e.key)} ${e.level} (mestre)</label><select class="c-subclass" data-cls="${e.key}" title="Subclasse desta classe; trocar adiciona as magias concedidas dela">
        <option value="">(sem subclasse — entra no nível ${subclassLevelFor(e.key)} de ${esc((CLASS_TEMPLATES[e.key]||{}).name||e.key)})</option>
        ${Object.keys(SUBCLASSES[e.key]||{}).map(k=>`<option value="${k}" ${e.subclass===k?'selected':''}>${esc(SUBCLASSES[e.key][k].name)}</option>`).join('')}
      </select></div>`).join('')}
      <div><label>XP atual (mestre)</label><input type="number" class="c-xp-set" value="${c.xp}" min="0" title="XP total do personagem (só o mestre altera; jogador vê o próprio)"></div>
      <div><label>Conceder XP (mestre)</label><div class="row" style="gap:4px"><input type="number" class="c-xp-amount" value="100" step="10" title="Quantidade de XP a conceder" style="flex:1"><button class="c-xp-grant" style="flex:none" title="Conceder XP a este personagem (não sobe sozinho: avisa quando ficar pronto)">⭐ Dar</button></div></div>
    </div>
    <label style="display:flex;gap:6px;align-items:center;margin-top:6px" title="Liberado: o jogador pode confirmar a subida mesmo sem XP suficiente (marco da história, por exemplo)"><input type="checkbox" class="c-levelup-ready" style="width:auto" ${c.levelUpReady?'checked':''}> Liberar subida de nível sem XP (mestre)</label>`
    :`<p class="small">⭐ XP <b>${c.xp}</b> — só o mestre concede/altera XP. ${readyToLevelUp(c)?'<span class="ready-tag">Você está pronto para subir de nível!</span>':c.levelUpReady?'<span class="ready-tag">O mestre liberou sua subida de nível.</span>':''}</p>`}
    ${c.feats&&c.feats.length?`<p class="small">🏅 Talentos: <b>${c.feats.map(f=>esc(f)+' <span class="muted">('+esc(featSeal(f))+')</span>').join(', ')}</b></p>`:''}
    ${(()=>{const ch=c.choices||{};const parts=[];
      const labelOf=(opts,v)=>{const o=opts.find(x=>x[0]===v);return o?o[1]:v};
      if(ch.fightingStyle)parts.push('Estilo de Luta: '+labelOf(FIGHTING_STYLES,ch.fightingStyle));
      if(ch.fightingStyle2)parts.push('2º Estilo: '+labelOf(FIGHTING_STYLES,ch.fightingStyle2));
      if(ch.pactBoon)parts.push('Dádiva do Pacto: '+labelOf(PACT_BOONS,ch.pactBoon));
      if(ch.terrain)parts.push('Terreno: '+(((SUBCLASSES.druida.terra.terrainSpells[ch.terrain]||{}).name)||ch.terrain));
      if(ch.ancestry)parts.push('Ancestral: '+labelOf(DRAGON_ANCESTRIES,ch.ancestry));
      if(Array.isArray(ch.invocations)&&ch.invocations.length)
        parts.push('Invocações: '+ch.invocations.map(v=>labelOf(INVOCATIONS,v)).join('; '));
      if(Array.isArray(ch.metamagic)&&ch.metamagic.length)
        parts.push('Metamagia: '+ch.metamagic.map(v=>labelOf(METAMAGICS,v)).join('; '));
      if(Array.isArray(ch.favoredEnemies)&&ch.favoredEnemies.length)
        parts.push('Inimigos favoritos: '+ch.favoredEnemies.join(', '));
      if(Array.isArray(ch.favoredTerrains)&&ch.favoredTerrains.length)
        parts.push('Terrenos favoritos: '+ch.favoredTerrains.join(', '));
      return parts.length?'<p class="small">🧭 Escolhas: '+parts.map(esc).join(' · ')+'</p>':''})()}
    <details class="editbox" data-editbox="features-${c.id}" ${openEditBoxes.has('features-'+c.id)?'open':''}><summary>📜 Características ganhas (${featuresForChar(c).length})</summary>
    <ul class="feat-list">${featuresForChar(c).map(f=>{const fk=(typeof featurePinKeyFor==='function')?featurePinKeyFor(f.name):'';return `<li><b>Nv ${f.level} · ${esc(f.name)}</b>${f.source==='subclasse'?' <span class="granted-tag">subclasse</span>':f.source==='antecedente'?' <span class="granted-tag">antecedente</span>':''}${f.seal?' <span class="granted-tag">'+esc(f.seal)+'</span>':''} — ${esc(f.desc)}${fk?` <button class="mini c-pin" data-pin-kind="feature" data-pin-ref="${fk}" title="${(typeof isPinned==='function'&&isPinned(c,'feature',fk))?'Fixado na barra de ações — clique p/ desafixar':'Fixar na barra de ações do token'}">${(typeof isPinned==='function'&&isPinned(c,'feature',fk))?'📌':'📍'} fixar</button>`:''}</li>`}).join('')||'<li>Sem classe conhecida.</li>'}</ul>
    ${(typeof classFeatureButtons==='function'&&classFeatureButtons(c).length)?`<div class="row featrow" style="flex-wrap:wrap;gap:4px;margin-top:4px">${classFeatureButtons(c).map(d=>`<button class="c-feat-use" data-feat-use="${d.key}" ${edit?'':'disabled'} title="Usar ${esc(d.label)} — aplica o efeito de verdade">${esc(d.label)}</button><button class="mini c-pin" data-pin-kind="feature" data-pin-ref="${d.key}" title="${(typeof isPinned==='function'&&isPinned(c,'feature',d.key))?'Fixado na barra de ações — clique p/ desafixar':'Fixar na barra de ações do token'}">${(typeof isPinned==='function'&&isPinned(c,'feature',d.key))?'📌':'📍'}</button>`).join('')}</div>
    <p class="small">⚡ Botões acima APLICAM a característica (anim12). 📌 fixa na barra de ações do token, estilo Foundry.</p>`:''}
    </details></div>`:''}
    <div class="sheet-sec sp-principal"><h4>⚔️ Combate e exploração</h4>
    <div class="grid3">
      <div><label>CA</label><input type="number" data-f="ac" value="${c.ac}" ${dis}></div>
      <div><label>Deslocamento (m)</label><input type="number" data-f="speedM" value="${c.speedM}" min="0" step="1.5" ${dis}></div>
      <div><label>Visão no escuro (m)</label><input type="number" data-f="darkvisionM" value="${c.darkvisionM}" min="0" step="1.5" ${dis} title="Darkvision em metros (0 = não tem; ex.: elfo/anão 18 m)"></div>
      <div><label>PV atual</label><input type="number" data-f="hp" value="${c.hp}" ${dis}></div>
      <div><label>PV máx</label><input type="number" data-f="hpMax" value="${c.hpMax}" min="1" ${dis}></div>
      <div><label>PV temporário</label><input type="number" data-f="hpTemp" value="${c.hpTemp}" min="0" ${dis} title="Absorve o dano primeiro; não acumula"></div>
    </div>
    <div class="row" style="margin-top:6px">
      <button class="c-dmg" ${dis} title="Aplicar dano (PV temporário absorve primeiro)">− Dano</button>
      <input type="number" class="c-amt" value="5" style="flex:.6" title="Quantidade de dano/cura">
      <button class="c-heal" ${dis} title="Curar (até o PV máximo)">+ Cura</button>
    </div>
    <div class="grid3">
      <div><label>Iniciativa (total)</label><div class="statval" title="Mod. DES + outros">${fmtMod(initiativeBonus(c))}</div></div>
      <div><label>Iniciativa: outros</label><input type="number" data-f="initOther" value="${c.initOther}" ${dis} title="Bônus extra de iniciativa além do mod. DES (talento, item...)"></div>
      <div><label>&nbsp;</label><div class="row" style="gap:4px"><button class="c-roll-init" style="flex:1" ${perm.roll?'':'disabled'} title="${rollTitle('iniciativa')} — também entra no rastreador de combate">🎲 Iniciativa</button>${macroPinBtn('init','init','Iniciativa')}</div></div>
      <div><label>Proficiência</label><div class="statval" title="Automática pelo nível: nv 1-4 +2 · 5-8 +3 · 9-12 +4 · 13-16 +5 · 17-20 +6">${fmtMod(charProfBonus(c))}</div></div>
      <div><label>Prof.: ajuste manual</label><input type="number" data-f="profBonusOverride" value="${c.profBonusOverride??''}" placeholder="auto" ${dis} title="Vazio = automático pelo nível. Preencha só para sobrescrever"></div>
      <div><label>Percepção passiva</label><div class="statval" title="10 + bônus de Percepção (calculada)">${passivePerception(c)}</div></div>
    </div>
    <div class="grid3">
      <div><label>Dado de vida</label><select class="c-hitdice-type" ${dis} title="Tipo do dado de vida da classe">
        ${[6,8,10,12].map(d=>`<option value="${d}" ${c.hitDiceType===d?'selected':''}>d${d}</option>`).join('')}</select></div>
      <div><label>Dados restantes</label><input type="number" data-f="hitDiceLeft" value="${c.hitDiceLeft}" min="0" max="${c.level}" ${dis} title="Dados de vida por classe: ${esc(hitDiceSummary(c))}"></div>
      <div><label>&nbsp;</label><button class="c-hitdie" style="width:100%" ${edit&&c.hitDiceLeft>0?'':'disabled'} title="Gastar 1 dado de vida (o maior disponível): rola o dado + mod. CON e cura · ${esc(hitDiceSummary(c))}">🎲 Gastar (${esc(hitDiceSummary(c))})</button></div>
    </div>
    <div class="row" style="margin-top:6px">
      <label style="margin:0;display:flex;gap:5px;align-items:center;flex:1" title="Marque quando o personagem tiver inspiração"><input type="checkbox" data-f="inspiration" data-t="check" style="width:auto" ${c.inspiration?'checked':''} ${dis}> ⭐ Inspiração</label>
      <button class="c-insp-spend" style="flex:1" ${edit&&c.inspiration&&!c.inspirationArmed?'':'disabled'} title="Gastar a inspiração: vantagem na próxima rolagem desta ficha">${c.inspirationArmed?'⭐ Armada: vantagem na próxima rolagem':'⭐ Gastar inspiração'}</button>
    </div></div>
    ${classKeyOfChar(c)?(()=>{const eq=equipmentOf(c);return `<div class="sheet-sec sp-inventario"><h4>🛡️ Equipamento — armadura e escudo</h4><div class="grid3">
      <div><label>🛡️ Armadura equipada</label><select class="c-armor" ${dis} title="A CA recalcula sozinha: sem armadura vale a Defesa sem Armadura da classe; com armadura, a CA dela (+ DES conforme o tipo)">
        ${Object.keys(ARMORS).map(k=>`<option value="${esc(k)}" ${eq.armor===k?'selected':''}>${esc(k)} (CA ${ARMORS[k].base})</option>`).join('')}
      </select></div>
      <div><label>Escudo</label><label style="display:flex;gap:5px;align-items:center;margin-top:6px" title="Escudo soma +2 na CA, com ou sem armadura"><input type="checkbox" class="c-shield" style="width:auto" ${eq.shield?'checked':''} ${dis}> equipado (+2 CA)</label></div>
      <div><label>CA calculada</label><div class="statval" title="Recalculada de armadura/escudo/atributos — muda sozinha quando algo muda">${derivedArmorClass(c,eq)??c.ac}</div></div>
    </div><div class="grid3" style="margin-top:6px">
      <div><label>✨ Bônus mágico da armadura</label><select class="c-magic-armor" ${dis} title="Armadura +1/+2/+3 (etapa8): soma na CA por cima da armadura vestida. Equipar um item de armadura mágica da seção Itens ajusta isto sozinho">
        ${[0,1,2,3].map(n=>`<option value="${n}" ${(+eq.magicArmor||0)===n?'selected':''}>${n===0?'— sem bônus':'+'+n}</option>`).join('')}
      </select></div>
      <div><label>✨ Bônus mágico do escudo</label><select class="c-magic-shield" ${dis} title="Escudo +1/+2/+3 (etapa8): soma na CA além dos +2 do escudo. Equipar um item de escudo mágico ajusta isto sozinho">
        ${[0,1,2,3].map(n=>`<option value="${n}" ${(+eq.magicShield||0)===n?'selected':''}>${n===0?'— sem bônus':'+'+n}</option>`).join('')}
      </select></div>
    </div></div>`})():''}
    <div class="sheet-sec sp-principal"><h4>💪 Atributos e resistências</h4>
    <p class="small" style="margin-bottom:6px">Clique no modificador = teste de atributo · caixinha = proficiência na resistência · botão ao lado rola a resistência.</p>
    <div class="attrs5">${attrsHtml}</div></div>
    <div class="sheet-sec sp-principal sp-skills"><h4>🎯 Perícias e proficiências da classe</h4>
    ${profSummaryHtml}
    ${skillsHtml}</div>
    ${backgroundSectionHtml(c,edit)}
    <div class="sheet-sec sp-principal sp-attacks"><h4>⚔️ Ataques e recursos</h4>
    <div class="row" style="align-items:center;margin-bottom:6px">
      <label style="margin:0;flex:1" title="Quantos ataques a ação Atacar permite neste turno (Ataque Extra do guerreiro/paladino/ranger/bárbaro/monge no nível 5 = 2)">Ataques por ação</label>
      <input type="number" data-f="attacksPerAction" value="${c.attacksPerAction||1}" min="1" max="4" style="flex:.4" ${dis}>
    </div>
    ${targetHtml}
    ${attacksHtml}
    <div class="row" style="gap:6px">
      <button class="c-add-weapon" style="flex:1" ${dis} title="Adicionar uma ARMA do catálogo a este personagem — o ataque dela é criado AUTOMATICAMENTE, pronto e calculado (bônus, dano, propriedades, munição)">🗡️ Adicionar arma</button>
      <button class="c-add-attack" style="flex:1" ${dis} title="Ataque especial/personalizado: nome e dano livres (habilidade especial, improviso, monstro caseiro) — o caminho das armas é o botão ao lado">＋ Ataque especial/personalizado</button>
    </div>
    <div class="c-weapon-picker" style="display:none;margin-top:6px">
      <input class="wp-search" placeholder="🔎 Buscar arma (espada, arco, besta...)" style="width:100%">
      <div class="wp-list" style="margin-top:6px"></div>
    </div>
    ${multiHtml}
    ${(typeof classFeatureButtons==='function'&&classFeatureButtons(c).length)?`<h4 style="margin-top:10px">⚡ Recursos de classe</h4><div class="row featrow" style="flex-wrap:wrap;gap:4px">${classFeatureButtons(c).map(d=>`<button class="c-feat-use" data-feat-use="${d.key}" ${edit?'':'disabled'} title="Usar ${esc(d.label)} — aplica o efeito de verdade">${esc(d.label)}</button><button class="mini c-pin" data-pin-kind="feature" data-pin-ref="${d.key}" title="${(typeof isPinned==='function'&&isPinned(c,'feature',d.key))?'Fixado na barra de ações — clique p/ desafixar':'Fixar na barra de ações do token'}">${(typeof isPinned==='function'&&isPinned(c,'feature',d.key))?'📌':'📍'}</button>`).join('')}</div><p class="small">Botões APLICAM a característica (Fúria, Surto de Ação, Imposição de Mãos...). O 📍 ao lado fixa/desafixa cada um na barra de ações do token — inclusive manobras e botões de subclasse/multiclasse (3A).</p>`:''}
    </div>
    ${pactHtml}
    <div class="sheet-sec sp-principal sp-aftercols"><h4>✨ Magias${isCasterChar?' e espaços':''}</h4>
    ${isCasterChar?`${typeof metamagicSelectHtml==='function'?metamagicSelectHtml(c):''}
    <div class="grid3">
      <div><label>Atributo de conjuração</label><select class="c-cast-attr" ${dis} title="Atributo usado na CD e no ataque mágico">
        ${['INT','SAB','CAR'].map(a=>`<option value="${a}" ${c.spellcasting.attr===a?'selected':''}>${a} · ${ATTR_LABELS[a]}</option>`).join('')}</select></div>
      <div><label>CD de resistência</label><div class="statval" title="8 + proficiência + modificador de ${c.spellcasting.attr}">${spellSaveDC(c)}</div></div>
      <div><label>Ataque mágico</label><div class="statval" title="Proficiência + modificador de ${c.spellcasting.attr}">${fmtMod(spellAtkBonus(c))}</div></div>
      <div><label>Ajuste na CD</label><input type="number" class="c-cast-adj" data-adj="dcAdjust" value="${c.spellcasting.dcAdjust}" ${dis} title="Ajuste manual somado à CD calculada"></div>
      <div><label>Ajuste no ataque mágico</label><input type="number" class="c-cast-adj" data-adj="atkAdjust" value="${c.spellcasting.atkAdjust}" ${dis} title="Ajuste manual somado ao ataque mágico calculado"></div>
      <div><label>Concentração atual</label><div class="statval" style="font-size:12px" title="Magia de concentração ativa">${c.concentratingOn?esc(c.concentratingOn):'—'}</div></div>
    </div>
    ${c.concentratingOn?`<button class="c-conc-end" style="width:100%;margin-top:6px" ${dis} title="Encerrar a concentração voluntariamente (encerra os efeitos concentrados)">🧠 Encerrar concentração em ${esc(c.concentratingOn)}</button>`:''}
    `:''}
    ${showFxSection?`<div class="sheet-sec" style="margin-top:8px"><h4>✨ Efeitos ativos (${effectsOfChar(c).length})</h4>
    ${effectsOfChar(c).length?effectsOfChar(c).map(e=>`
      <div class="spellrow"><div class="head"><b>${esc(e.icon||'✨')} ${esc(e.name)}</b>
        <span class="small">${e.casterName?'de '+esc(e.casterName)+' · ':''}duração ${esc(e.durationLabel||'—')}${e.concentration?' · 🧠 concentração':''}${e.expiryLabel?' · '+esc(e.expiryLabel):''}</span>
        ${e.escapeAttr?`<button class="mini" data-effect-escape="${e.id}" ${perm.roll?'':'disabled'} title="Gastar a ação p/ tentar escapar: teste de ${e.escapeAttr} contra CD ${e.escapeDc}">🕸️ Escapar (ação)</button>`:''}
        ${normFxName(e.sourceSpell)==='cegueira/surdez'?`<button class="mini" data-effect-swap="${e.id}" title="Trocar entre cego e surdo (escolha do conjurador)">🔀 Cego/surdo</button>`:''}
        <button class="mini" data-effect-end="${e.id}" title="Encerrar este efeito agora (remove condição/bônus dele)">✕ Encerrar</button>
      </div>${e.note?`<p class="small">${esc(e.note)}</p>`:''}</div>`).join('')
      :'<p class="small">Nenhum efeito de magia ativo. Bênção, Armadura de Agathys, Escuridão, Invisibilidade etc. aparecem aqui com duração e botão de encerrar.</p>'}
    ${(()=>{const myAreas=[];S.scenes.forEach(sc2=>(sc2.spellAreas||[]).forEach(a=>{if(a.casterCharId===c.id)myAreas.push(a)}));
      return myAreas.length?'<div style="margin-top:6px">'+myAreas.map(a=>`
      <div class="spellrow"><div class="head"><b>${esc(a.icon||'🌑')} ${esc(a.name)} (área no mapa)</b>
        <span class="small">cena: ${esc((S.scenes.find(sc3=>(sc3.spellAreas||[]).includes(a))||{}).name||'')} · duração ${esc(a.durationLabel||'—')}${a.concentration?' · 🧠 concentração':''}</span>
        <button class="mini" data-area-end="${a.id}" title="Encerrar esta área agora: some do mapa e param os danos/gatilhos dela">✕ Encerrar área</button>
      </div></div>`).join('')+'</div>':''})()}
    </div>`:''}
    ${isCasterChar?`<p class="small" style="margin:8px 0 4px">Espaços de magia — bolinha cheia vermelha = gasto. Clique para gastar/devolver; truque (nível 0) não gasta. Conjurar com espaço maior aplica o dano extra cadastrado por nível acima.</p>
    <div class="slotgrid">${slotsHtml}</div>${pactSeparate(c)&&c.pactSlots?`<p class="small" style="margin:8px 0 4px">🔮 <b>Magia de Pacto</b> (Bruxo ${classLevelOf(c,'bruxo')}) — espaços PRÓPRIOS de nível ${c.pactSlots.level}, separados dos combinados; voltam no descanso curto.</p>
    <div class="slotgrid"><div class="slotbox"><span class="small">Pacto · Nível ${c.pactSlots.level}</span>
      <div class="dots">${Array.from({length:c.pactSlots.total},(_,i)=>`<button class="slotdot ${i<c.pactSlots.used?'used':''}" data-pact-dot data-slot-idx="${i}" ${dis} title="Espaço de pacto ${i<c.pactSlots.used?'gasto':'disponível'} — clique para ${i<c.pactSlots.used?'devolver':'gastar'}"></button>`).join('')}</div>
      <span class="small">${c.pactSlots.used}/${c.pactSlots.total} usados</span></div></div>`:''}`:''}
    <div style="height:8px"></div>
    ${isCasterChar||(c.spells&&c.spells.length)?spellsHtml:''}
    <button class="c-add-spell" style="width:100%" ${dis} title="Adicionar uma magia editável a esta ficha (ou use o Compêndio)">➕ Adicionar magia</button>
    </div>
    <div class="sheet-sec sp-principal"><h4>🌙 Descansos e recursos</h4>
    ${resourcesHtml}
    <button class="c-add-resource" style="width:100%;margin-bottom:6px" ${dis} title="Cadastrar recurso que volta em descanso curto/longo">➕ Adicionar recurso</button>
    <div class="row">
      <button data-rest="curto" ${edit?'':'disabled'} title="Descanso curto: recupera recursos de descanso curto; gaste dados de vida para curar">☀️ Descanso curto</button>
      <button data-rest-hitdie ${edit&&c.hitDiceLeft>0?'':'disabled'} title="Gastar 1 dado de vida no descanso curto: rola o maior dado disponível + mod. CON e cura">🎲 Gastar dado de vida (${esc(hitDiceSummary(c))})</button>
      <button data-rest="longo" ${edit?'':'disabled'} title="Descanso longo: PV cheio, espaços de volta, metade dos dados de vida de volta">🌙 Descanso longo</button>
    </div>
    <p class="small" style="margin-top:4px">Longo: PV cheio, PV temporário zera, espaços voltam, metade dos dados de vida (mín. 1) volta, inspiração mantém, testes de morte zeram. O mestre tem "Descanso longo do grupo" no topo da aba.</p>
    </div>
    ${deathHtml}
    <div class="sheet-sec sp-principal"><h4>🎭 Condições e exaustão</h4>
    <p class="small" style="margin-bottom:6px">Clique para aplicar/remover (vale no token e sincroniza). Passe o mouse para ver o efeito. Deslocamento 0, vantagem/desvantagem e incapacitado são aplicados automaticamente.</p>
    <div class="condgrid">${CONDITION_DEFS.map(cd=>`<button class="mini condbtn ${(c.conditions||[]).includes(cd[0])?'on':''}" data-cond="${cd[0]}" ${dis} title="${esc(cd[3])}">${cd[1]} ${cd[2]}</button>`).join('')}</div>
    ${(c.conditions||[]).length?`<p class="small" style="margin-top:6px">${(c.conditions||[]).map(k=>{const cd=conditionDef(k);return cd?cd[1]+' <b>'+cd[2]+'</b>: '+esc(cd[3]):''}).join('<br>')}</p>`:''}
    <div class="row" style="margin-top:8px;align-items:center">
      <label style="margin:0;flex:1">🥵 Exaustão (0–6)</label>
      <select class="c-exhaustion" style="flex:.6" ${dis} title="Nível de exaustão">${[0,1,2,3,4,5,6].map(n=>`<option value="${n}" ${clampExhaustion(c.exhaustion)===n?'selected':''}>Nível ${n}</option>`).join('')}</select>
    </div>
    <p class="small">${esc(EXHAUSTION_EFFECTS[clampExhaustion(c.exhaustion)])} Descanso longo reduz 1 nível (com comida e bebida).</p>
    </div>
    <div class="sheet-sec sp-caracteristicas"><h4>🧬 Traços (raça/classe)</h4>
    <textarea class="c-traits" rows="3" ${dis} placeholder="Visão no escuro, resistências, idiomas, traços de classe...">${esc(c.traits||'')}</textarea>
    </div>
    ${typeof itemsSectionHtml==='function'?itemsSectionHtml(c,edit):''}
    <div class="sheet-sec sp-inventario"><h4>🎒 Inventário / equipamento</h4>
    <textarea class="c-inventory" rows="3" ${dis} placeholder="Armas, armadura, pacote, itens...">${esc(c.inventory||'')}</textarea>
    </div>
    <div class="sheet-sec sp-inventario"><h4>🪙 Moedas e token</h4>
    <div class="grid3">
      <div><label>Ouro (po)</label><input type="number" data-coin="po" value="${c.coins.po}" min="0" ${dis}></div>
      <div><label>Prata (pp)</label><input type="number" data-coin="pp" value="${c.coins.pp}" min="0" ${dis}></div>
      <div><label>Cobre (pc)</label><input type="number" data-coin="pc" value="${c.coins.pc}" min="0" ${dis}></div>
    </div>
    <label>Cor do token</label><input type="color" class="c-color" value="${esc(c.color||'#8b5cf6')}" style="height:34px;padding:2px" ${dis} title="Cor do token no mapa">
    </div>
  </div>`}
function captureSheetUi(){
  const tab=$('#tab-chars'),wins={};
  $$('#sheetWindows .sheetwin').forEach(w=>{
    const body=w.querySelector('.sheetwin-body');
    if(body)wins[w.dataset.win]=body.scrollTop});
  let focus=null;const ae=document.activeElement;
  if(ae&&ae.closest&&ae.closest('.card')){
    const card=ae.closest('.card');
    const key=ae.dataset.f?'[data-f="'+ae.dataset.f+'"]'
      :ae.dataset.atkField?'[data-atk-field="'+ae.dataset.atkField+'"][data-atk-id="'+ae.dataset.atkId+'"]'
      :ae.dataset.spellField?'[data-spell-field="'+ae.dataset.spellField+'"][data-spell-id="'+ae.dataset.spellId+'"]'
      :ae.dataset.resField?'[data-res-field="'+ae.dataset.resField+'"][data-res-id="'+ae.dataset.resId+'"]'
      :ae.dataset.coin?'[data-coin="'+ae.dataset.coin+'"]'
      :ae.dataset.attr?'.c-attr[data-attr="'+ae.dataset.attr+'"]'
      :ae.dataset.save?'[data-save="'+ae.dataset.save+'"]'
      :ae.className&&typeof ae.className==='string'&&ae.className.trim()
        ?'.'+ae.className.trim().split(/\s+/).join('.'):null;
    if(key)focus={charId:card.dataset.id,key,
      inWindow:!!ae.closest('.sheetwin'),
      start:ae.selectionStart,end:ae.selectionEnd}}
  return{tabScroll:tab?tab.scrollTop:0,wins,focus}}
function restoreSheetUi(ui){
  if(!ui)return;
  const tab=$('#tab-chars');if(tab)tab.scrollTop=ui.tabScroll;
  $$('#sheetWindows .sheetwin').forEach(w=>{
    const body=w.querySelector('.sheetwin-body');
    if(body&&ui.wins[w.dataset.win]!==undefined)
      body.scrollTop=ui.wins[w.dataset.win]});
  if(ui.focus){
    const scope=ui.focus.inWindow
      ?document.querySelector('#sheetWindows .sheetwin[data-win="'
        +ui.focus.charId+'"] .card')
      :document.querySelector('#charList .card[data-id="'
        +ui.focus.charId+'"]');
    const el=scope&&scope.querySelector(ui.focus.key);
    if(el&&document.activeElement!==el){
      el.focus({preventScroll:true});
      if(ui.focus.start!==null&&ui.focus.start!==undefined
         &&el.setSelectionRange)
        try{el.setSelectionRange(ui.focus.start,ui.focus.end)}catch(e){}}}}
function renderChars(){
  const ui=captureSheetUi();
  const sr=$('#secretRollSheet');if(sr)sr.checked=secretRollState;
  const list=isGM()?S.chars:S.chars.filter(c=>SESSION&&c.id===SESSION.charId);
  // ETAPA 10: busca + agrupamento por pasta (orgCharGroups);
  // sem busca e sem pastas, a lista sai como sempre saiu.
  const orgGroups=(typeof orgCharGroups==='function')
    ?orgCharGroups(list):[{folder:null,chars:list}];
  const orgFound=orgGroups.reduce((n,g)=>n+g.chars.length,0);
  $('#charList').innerHTML=!list.length
    ?(isGM()?'<p class="small">Nenhuma ficha. Crie em "Criar personagem de jogador".</p>'
      :'<p class="small">Seu usuário ainda não tem personagem vinculado. Peça ao mestre para vincular um em 👥 Usuários.</p>')
    :!orgFound?'<p class="small">🔎 Nenhuma ficha bate com a busca.</p>'
    :orgGroups.map(g=>(g.folder===null?''
        :'<div class="org-group">📂 '+esc(g.folder||'Sem pasta')+'</div>')
      +g.chars.map(c=>charCardHtml(c,false)).join('')).join('');
  $$('#charList .card').forEach(card=>bindCharCard(card,false));
  renderSheetWindows(ui);
  restoreSheetUi(ui);renderMacros()}
function bindCharCard(card,inWindow){
    const c=S.chars.find(x=>x.id===card.dataset.id);if(!c)return;
    const q=s=>card.querySelector(s),qa=s=>[...card.querySelectorAll(s)];
    const refresh=()=>{save();renderChars();renderCombat();renderEditor();draw()};
    if(q('.c-open-win'))q('.c-open-win').onclick=()=>openSheetWindow(c.id);
    q('.c-expand').onclick=()=>{if(inWindow){closeSheetWindow(c.id);return}
      if(isCharExpanded(c)){
        expandedChars.delete(c.id);collapsedChars.add(c.id)}
      else{collapsedChars.delete(c.id);expandedChars.add(c.id)}
      renderChars()};
    // Abas da ficha (anim13): troca SÓ as classes no DOM — sem
    // re-render, p/ não perder rolagem/foco da janela.
    qa('[data-sheet-tab]').forEach(b=>b.onclick=()=>{
      sheetTabState[c.id]=b.dataset.sheetTab;
      card.dataset.tab=b.dataset.sheetTab;
      qa('[data-sheet-tab]').forEach(x=>
        x.classList.toggle('on',x===b))});
    const nameEl=q('.c-name');
    nameEl.oninput=e=>{c.name=e.target.value;
      S.scenes.forEach(sc=>sc.tokens.forEach(t=>{if(t.charId===c.id)t.name=c.name}));
      save();draw()};
    nameEl.onchange=()=>{syncCharPatch(c,{name:c.name});renderCombat()};
    const folderEl=q('.c-folder');
    if(folderEl)folderEl.onchange=e=>{
      if(typeof setCharFolder==='function')setCharFolder(c,e.target.value);
      renderChars()};
    if(q('.c-del'))q('.c-del').onclick=()=>{if(confirm('Excluir ficha de '+c.name+'?')){
      S.chars=S.chars.filter(x=>x.id!==c.id);
      S.users.forEach(u=>{if(u.charId===c.id)u.charId=null});
      closeSheetWindow(c.id);
      save();renderChars()}};
    if(q('.c-token'))q('.c-token').onclick=()=>{
      const t=tok(c.name,2,2,c.hp,c.ac,c.color||'#8b5cf6',
        {initMod:initiativeBonus(c),charId:c.id,darkvisionM:c.darkvisionM||0,img:c.img||undefined});
      if(c.imgOff){t.img='';t.imgOff=true}
      if(!t.img&&!t.emoji){const st=classTokenStyle(c);
        if(st)t.emoji=st.icon;else if(c.emoji)t.emoji=c.emoji}
      t.hpMax=c.hpMax;t.hpTemp=c.hpTemp||0;
      scene().tokens.push(t);selId=t.id;save();renderEditor();draw();
      addChat('Sistema',`🎯 Token de <b>${esc(c.name)}</b> colocado em ${esc(scene().name)}`)};
    const luBtn=q('.c-levelup');
    if(luBtn)luBtn.onclick=()=>openLevelUp(c.id);
    if(!inWindow&&!isCharExpanded(c))return;
    const xpGrant=q('.c-xp-grant');
    if(xpGrant)xpGrant.onclick=()=>{if(!isGM())return;
      grantXpAndAnnounce(c,+q('.c-xp-amount').value||0)};
    const xpSet=q('.c-xp-set');
    if(xpSet)xpSet.onchange=()=>{if(!isGM())return;
      const wasReady=readyToLevelUp(c);
      c.xp=Math.max(0,Math.round(+xpSet.value||0));
      if(!wasReady&&readyToLevelUp(c))announceReadyToLevel(c);
      save();renderChars();renderEditor();draw()};
    const luReady=q('.c-levelup-ready');
    if(luReady)luReady.onchange=()=>{if(!isGM())return;
      c.levelUpReady=!!luReady.checked;
      if(c.levelUpReady)addChat('Sistema','⬆️ O mestre liberou a subida de nível de <b>'
        +esc(c.name)+'</b> (nível '+c.level+' → '+(c.level+1)
        +') — o jogador pode confirmar no assistente da ficha.');
      save();renderChars()};
    qa('.c-subclass').forEach(subSel=>subSel.onchange=()=>{
      if(!isGM())return;
      const key=subSel.dataset.cls||classKeyOfChar(c);
      const ents=charClasses(c);
      const ent=ents.find(e=>e.key===key);
      if(ent){ent.subclass=subSel.value;c.classes=ents}
      syncClassMirrors(c);
      const sub=subclassOf(key,subSel.value);
      ensureInvocationSpells(c);ensurePactEffects(c);
      const added=ensureGrantedSpells(c);
      c.features=featuresForChar(c).map(f=>f.name);
      if(sub)addChat('Sistema','🧭 <b>'+esc(c.name)+'</b> agora é <b>'
        +esc((CLASS_TEMPLATES[key]||{}).name||key)
        +' ('+esc(sub.name)+')</b>'
        +(added.length?'. Magias concedidas adicionadas: <b>'
          +added.map(esc).join(', ')+'</b>':'')+'.');
      refresh()});
    // 🛡️ Equipamento (anim12): trocar armadura/escudo recalcula
    // a CA na hora (ficha e token).
    const armorSel=q('.c-armor');
    if(armorSel)armorSel.onchange=()=>{
      c.equipment={...(c.equipment||equipmentOf(c)),
        armor:armorSel.value};
      c._acSig='';recalcDerivedAC(c);syncTokenHp(c);
      syncCharPatch(c,{equipment:c.equipment,ac:c.ac});refresh()};
    const shieldCk=q('.c-shield');
    if(shieldCk)shieldCk.onchange=()=>{
      c.equipment={...(c.equipment||equipmentOf(c)),
        shield:!!shieldCk.checked};
      c._acSig='';recalcDerivedAC(c);syncTokenHp(c);
      syncCharPatch(c,{equipment:c.equipment,ac:c.ac});refresh()};
    // ✨ ETAPA 8: bônus mágico de armadura/escudo + seção de itens.
    const mgArmor=q('.c-magic-armor');
    if(mgArmor)mgArmor.onchange=()=>{
      c.equipment={...(c.equipment||equipmentOf(c)),
        magicArmor:Math.max(0,Math.min(3,+mgArmor.value||0))};
      c._acSig='';recalcDerivedAC(c);syncTokenHp(c);
      syncCharPatch(c,{equipment:c.equipment,ac:c.ac});refresh()};
    const mgShield=q('.c-magic-shield');
    if(mgShield)mgShield.onchange=()=>{
      c.equipment={...(c.equipment||equipmentOf(c)),
        magicShield:Math.max(0,Math.min(3,+mgShield.value||0))};
      c._acSig='';recalcDerivedAC(c);syncTokenHp(c);
      syncCharPatch(c,{equipment:c.equipment,ac:c.ac});refresh()};
    qa('[data-item-act]').forEach(b=>b.onclick=()=>{
      if(typeof handleItemAction==='function')
        handleItemAction(c,b,refresh)});
    const itemAdd=q('.c-item-add');
    if(itemAdd)itemAdd.onclick=()=>{
      if(typeof handleItemAdd==='function')
        handleItemAdd(c,card,refresh)};
    const itemAddCustom=q('.c-item-add-custom');
    if(itemAddCustom)itemAddCustom.onclick=()=>{
      if(typeof handleItemAddCustom==='function')
        handleItemAddCustom(c,card,refresh)};
    // ⚡ Usar característica de classe direto da ficha (anim12).
    qa('.c-feat-use').forEach(b=>b.onclick=()=>{
      if(typeof useClassFeature!=='function')return;
      useClassFeature(c,b.dataset.featUse,{})});
    // 📌 Fixar/desafixar na barra de ações (anim12).
    qa('.c-pin').forEach(b=>b.onclick=()=>{
      if(typeof togglePin==='function')
        togglePin(c,b.dataset.pinKind,b.dataset.pinRef)});
    qa('[data-rollmode]').forEach(b=>b.onclick=()=>{
      sheetRollMode[c.id]=b.dataset.rollmode;renderChars()});
    // campos genéricos data-f
    qa('[data-f]').forEach(el=>{const f=el.dataset.f,t=el.dataset.t;
      if(t==='text')el.oninput=()=>{c[f]=el.value;save()};
      el.onchange=()=>{let patch={};
        if(t==='check'){c[f]=el.checked;patch[f]=c[f];
          if(f==='inspiration'&&!el.checked){
            c.inspirationArmed=false;patch.inspirationArmed=false}}
        else if(t==='text'){c[f]=el.value;patch[f]=c[f]}
        else if(f==='profBonusOverride'){
          c[f]=el.value===''?null:clamp(Math.round(+el.value||0),0,10);
          patch[f]=c[f]}
        else{let v=+el.value;
          if(f==='level')v=clamp(Math.round(v||1),1,20);
          else if(f==='hpMax')v=Math.max(1,Math.round(v||1));
          else if(f==='hpTemp'||f==='ac')v=Math.max(0,Math.round(v||0));
          else if(f==='hp')v=clampHpValue(c,v);
          else if(f==='initOther')v=Math.round(v||0);
          else if(f==='hitDiceLeft')v=clamp(Math.round(v||0),0,c.level);
        else if(f==='attacksPerAction')v=clamp(Math.round(v||1),1,4);
          else v=Math.max(0,v||0); // speedM, darkvisionM
          c[f]=v;patch[f]=v;
          if(f==='level'){
            // ETAPA 7: nível editado à mão vale p/ a classe
            // PRIMÁRIA; total e pools acompanham.
            const entsLv=charClasses(c);
            if(entsLv.length){entsLv[0].level=v;c.classes=entsLv;
              c.hitDicePool=Array.isArray(c.hitDicePool)
                ?c.hitDicePool:[];
              let pLv=c.hitDicePool.find(x=>x.key===entsLv[0].key);
              if(!pLv){pLv={key:entsLv[0].key,
                die:(CLASS_TEMPLATES[entsLv[0].key]||{}).hitDie||8,
                total:0,left:0};c.hitDicePool.push(pLv)}
              pLv.left=Math.min(pLv.left
                +Math.max(0,v-pLv.total),v);
              pLv.total=v;syncClassMirrors(c);
              patch.classes=c.classes;patch.hitDicePool=c.hitDicePool;
              patch.level=c.level;patch.hitDiceLeft=c.hitDiceLeft}}
          if(f==='hitDiceLeft'&&Array.isArray(c.hitDicePool)){
            // distribui o total digitado pelos pools, na ordem
            let rest=v;
            c.hitDicePool.forEach(x=>{x.left=Math.min(x.total,rest);
              rest-=x.left});
            patch.hitDicePool=c.hitDicePool}}
        if(f==='level'){c.features=featuresForChar(c).map(x=>x.name);
          ensureGrantedSpells(c)}
        if(f==='cls'){c.clsKey=classKeyOfChar({...c,clsKey:''});
          if(c.subclass&&!subclassOf(c.clsKey,c.subclass)){
            c.subclass='';c.subclassName=''}
          const entsCls=charClasses(c);
          if(entsCls.length){entsCls[0].key=c.clsKey;
            entsCls[0].subclass=c.subclass||'';
            c.classes=entsCls;syncClassMirrors(c)}
          c.features=featuresForChar(c).map(x=>x.name);
          const audit=charSkillAudit(c);
          if(audit.warnings.length)showToast('⚠️ '+c.name+': '
            +audit.warnings.join(' · '))}
        if(f==='race'){c.raceKey=raceKeyOfChar({...c,raceKey:''});
          const audit=charSkillAudit(c);
          if(audit.warnings.length)showToast('⚠️ '+c.name+': '
            +audit.warnings.join(' · '))}
        if(['hp','hpMax','hpTemp','ac','initOther'].includes(f))syncTokenHp(c);
        if(f==='darkvisionM'){S.scenes.forEach(sc=>sc.tokens.forEach(tk=>{
          if(tk.charId===c.id)tk.darkvisionM=c.darkvisionM}));
          invalidateVision()}
        syncCharPatch(c,patch);refresh()}});
    const goalEl=q('.c-goal');
    goalEl.oninput=e=>{c.goal=e.target.value;save()};
    goalEl.onchange=()=>syncCharPatch(c,{goal:c.goal});
    const colEl=q('.c-color');
    colEl.oninput=e=>setCharColor(c,e.target.value,{light:true});
    colEl.onchange=()=>setCharColor(c,colEl.value,{});
    qa('[data-coin]').forEach(el=>el.onchange=()=>{
      const m=el.dataset.coin;c.coins[m]=Math.max(0,Math.round(+el.value||0));
      syncCharPatch(c,{coins:{[m]:c.coins[m]}});refresh()});
    qa('.c-attr').forEach(el=>el.onchange=()=>{const a=el.dataset.attr;
      c.attrs[a]=clamp(Math.round(+el.value||10),1,30);syncTokenHp(c);
      syncCharPatch(c,{attrs:{[a]:c.attrs[a]}});refresh()});
    qa('[data-save]').forEach(el=>el.onchange=()=>{const a=el.dataset.save;
      const ck=classKeyOfChar(c);
      if(ck&&!isGM()){el.checked=!!c.saves[a];
        showToast('🛡️ Resistências são as da classe ('
          +CLASS_PROFICIENCIES[ck].saves.join(' e ')
          +') — só o mestre ajusta.');return}
      c.saves[a]=el.checked;syncCharPatch(c,{saves:{[a]:c.saves[a]}});refresh()});
    qa('[data-skill-prof]').forEach(b=>b.onclick=()=>{
      const k=b.dataset.skillProf,cur=skillProfLevel(c,k);
      let next=(cur+1)%3;
      if(!isGM()){
        const audit=charSkillAudit(c);
        if(audit.rules){
          if(cur===0&&next===1){
            const r=audit.rules;
            const inList=r.classList==='any'||r.classList.includes(k);
            const ok=r.raceFixed.includes(k)
              ||backgroundSkillKeys(c).includes(k)
              ||(inList&&audit.classPicks.length<r.classCount)
              ||audit.racePicks.length<r.raceExtra;
            if(!ok){showToast('🎯 '+skillNameOf(k)+' não cabe nas '
              +'proficiências da classe/raça — tire uma antes ou escolha '
              +'da lista da classe.');refresh();return}}
          if(cur===1&&next===2
             &&audit.expertiseAllowance<=audit.expertise.length){
            next=0;
            showToast('★ Especialização é só de Ladino (nv 1/6) e Bardo '
              +'(nv 3/10) — '+skillNameOf(k)+' ficou sem proficiência.')}}}
      c.skills[k]=next;
      const audit2=charSkillAudit(c);
      if(audit2.rules)c.skillChoices={class:audit2.classPicks,
        race:audit2.racePicks,background:backgroundSkillKeys(c)};
      syncCharPatch(c,{skills:{[k]:c.skills[k]}});refresh()});
    qa('[data-skill-roll]').forEach(b=>b.onclick=e=>
      performSheetRoll(c,'skill',b.dataset.skillRoll,e));
    qa('[data-save-roll]').forEach(b=>b.onclick=e=>
      performSheetRoll(c,'save',b.dataset.saveRoll,e));
    qa('[data-attr-roll]').forEach(b=>b.onclick=e=>
      performSheetRoll(c,'attr',b.dataset.attrRoll,e));
    q('.c-roll-init').onclick=e=>performSheetRoll(c,'init',null,e);
    q('.c-dmg').onclick=()=>{damageChar(c,+q('.c-amt').value||0,{});
      syncCharPatch(c,{hp:c.hp,hpTemp:c.hpTemp});refresh()};
    q('.c-heal').onclick=()=>{healChar(c,+q('.c-amt').value||0,{});
      syncCharPatch(c,{hp:c.hp});refresh()};
    q('.c-hitdice-type').onchange=e=>{c.hitDiceType=+e.target.value;
      syncCharPatch(c,{hitDiceType:c.hitDiceType});refresh()};
    q('.c-hitdie').onclick=()=>spendHitDie(c);
    q('.c-insp-spend').onclick=()=>{if(armInspiration(c)){
      syncCharPatch(c,{inspiration:false,inspirationArmed:true});refresh()}};
    // ----- Etapa 3: bindings da ficha -----
    qa('[data-editbox]').forEach(d=>d.ontoggle=()=>{
      if(d.open)openEditBoxes.add(d.dataset.editbox);
      else openEditBoxes.delete(d.dataset.editbox)});
    const targetSel=q('.c-target-sel');
    if(targetSel)targetSel.onchange=()=>setUserTarget(targetSel.value||null);
    const syncAttacks=()=>{syncCharPatch(c,{attacks:c.attacks});refresh()};
    const syncSpells=()=>{syncCharPatch(c,{spells:c.spells});refresh()};
    qa('[data-atk-field]').forEach(el=>el.onchange=()=>{
      const a=c.attacks.find(x=>x.id===el.dataset.atkId);if(!a)return;
      const f=el.dataset.atkField;
      a[f]=(f==='bonus'||f==='rangeM')?+el.value||0:el.value;
      // anim12: bônus/dano de arma do catálogo são CALCULADOS dos
      // atributos; editar na mão desvincula de propósito (vira
      // ataque personalizado e o recálculo não mexe mais nele).
      if((f==='bonus'||f==='dmgFormula')&&a.weaponRef){
        a.weaponRef='';a.customAtk=true;
        showToast('✏️ '+a.name+' virou ataque personalizado: '
          +'bônus/dano não recalculam mais sozinhos.')}
      Object.assign(a,sanitizeAttack(a));syncAttacks()});
    // 🎨 3B: escolher o ícone desenhado do ataque.
    qa('[data-atk-icon]').forEach(el=>el.onchange=()=>{
      const a=c.attacks.find(x=>x.id===el.dataset.atkIcon);if(!a)return;
      a.icon=el.value;syncAttacks()});
    qa('[data-atk-roll]').forEach(b=>b.onclick=e=>
      requestAttack(c,b.dataset.atkRoll,e,{}));
    qa('[data-atk-del]').forEach(b=>b.onclick=()=>{
      c.attacks=c.attacks.filter(x=>x.id!==b.dataset.atkDel);syncAttacks()});
    qa('[data-atk-range]').forEach(b=>b.onclick=()=>{
      const a=c.attacks.find(x=>x.id===b.dataset.atkRange);if(!a)return;
      if(rangePreviewLocked&&rangePreview&&rangePreview.label===a.name)
        clearRangePreview(true);
      else showRangePreview(c,a.rangeM,a.name,true)});
    qa('[data-atk-row]').forEach(row=>{
      row.onmouseenter=()=>{const a=c.attacks.find(x=>x.id===row.dataset.atkRow);
        if(a&&!rangePreviewLocked)showRangePreview(c,a.rangeM,a.name,false)};
      row.onmouseleave=()=>clearRangePreview(false)});
    if(q('.c-add-attack'))q('.c-add-attack').onclick=()=>{
      c.attacks.push(sanitizeAttack({name:'Ataque especial',bonus:5,
        dmgFormula:'1d8+3',dmgType:'cortante',rangeM:1.5,
        customAtk:true}));
      syncAttacks()};
    // 🗡️ Seletor de armas (correção final 1, item 3): adicionar a
    // ARMA já traz o ataque dela (ensureWeaponAttacks via
    // addItemToChar); "minhas armas" cria/foca o ataque em 1 toque.
    const wpToggle=q('.c-add-weapon'),wpBox=q('.c-weapon-picker');
    if(wpToggle&&wpBox){
      const bindWpList=()=>{
        wpBox.querySelectorAll('[data-wp-add]').forEach(b=>
          b.onclick=()=>{const nome=b.dataset.wpAdd;
            addItemToChar(c,nome,1);save();renderChars();
            syncCharPatch(c,{items:c.items,attacks:c.attacks});
            showToast('🗡️ '+nome+' adicionada — o ataque dela '
              +'já está na ficha.');
            const a=c.attacks.find(x=>x.weaponRef===nome);
            if(a)setTimeout(()=>focusAttackRow(a.id),80)});
        wpBox.querySelectorAll('[data-wp-mine]').forEach(b=>
          b.onclick=()=>{const nome=b.dataset.wpMine;
            if(b.dataset.wpItem){const it=c.items.find(x=>
              x.kind==='weapon'
              &&normFxName(x.name||'')===normFxName(nome));
              if(it){toggleItemEquip(c,it.id);renderChars();return}}
            const a=addWeaponAttack(c,nome,{auto:true});
            save();renderChars();syncCharPatch(c,{attacks:c.attacks});
            if(a)setTimeout(()=>focusAttackRow(a.id),80)});
        wpBox.querySelectorAll('[data-wp-focus]').forEach(b=>
          b.onclick=()=>focusAttackRow(b.dataset.wpFocus))};
      const renderWpList=()=>{const l=wpBox.querySelector('.wp-list');
        if(l)l.innerHTML=weaponPickerListHtml(c);bindWpList()};
      wpToggle.onclick=()=>{const open=wpBox.style.display!=='block';
        wpBox.style.display=open?'block':'none';
        wpPickerCharId=open?c.id:null;
        if(open){const inp=wpBox.querySelector('.wp-search');
          if(inp)inp.value=wpPickerQuery;renderWpList()}};
      const wpSearch=wpBox.querySelector('.wp-search');
      if(wpSearch)wpSearch.oninput=()=>{
        wpPickerQuery=wpSearch.value;renderWpList()};
      if(wpPickerCharId===c.id){wpBox.style.display='block';
        const inp=wpBox.querySelector('.wp-search');
        if(inp)inp.value=wpPickerQuery;renderWpList()}}
    // ----- Multiataque personalizado (anim5): montar/editar/limpar -----
    const syncMulti=()=>{refresh()};
    if(q('.c-multi-add'))q('.c-multi-add').onclick=()=>{
      if(!isGM()||c.kind!=='npc')return;
      const sel=q('.c-multi-add-sel');if(!sel||!sel.value)return;
      const timesEl=q('.c-multi-add-times');
      const times=Math.max(1,Math.min(6,
        Math.round(+(timesEl?timesEl.value:1))||1));
      const steps=customMultiStepsOf(c);
      const prev=steps.find(s=>s.attackName===sel.value);
      if(prev)prev.times=Math.min(6,prev.times+times);
      else steps.push({attackName:sel.value,times});
      setCustomMultiattack(c,steps);syncMulti()};
    qa('[data-multi-del]').forEach(b=>b.onclick=()=>{
      if(!isGM()||c.kind!=='npc')return;
      const steps=customMultiStepsOf(c);
      steps.splice(+b.dataset.multiDel,1);
      if(steps.length)setCustomMultiattack(c,steps);
      else{c.multiattackCustom=null;save()}
      syncMulti()});
    qa('[data-multi-times]').forEach(el=>el.onchange=()=>{
      if(!isGM()||c.kind!=='npc')return;
      const steps=customMultiStepsOf(c);
      const s=steps[+el.dataset.multiTimes];if(!s)return;
      s.times=Math.max(1,Math.min(6,Math.round(+el.value)||1));
      setCustomMultiattack(c,steps);syncMulti()});
    if(q('.c-multi-clear'))q('.c-multi-clear').onclick=()=>{
      if(!isGM()||c.kind!=='npc')return;
      c.multiattackCustom=null;save();syncMulti()};
    qa('[data-spell-field]').forEach(el=>el.onchange=()=>{
      const s=c.spells.find(x=>x.id===el.dataset.spellId);if(!s)return;
      const f=el.dataset.spellField;
      if(el.type==='checkbox')s[f]=el.checked;
      else if(['level','rangeM','areaSizeM','areaWidthM'].includes(f))
        s[f]=+el.value||0;
      else s[f]=el.value;
      Object.assign(s,sanitizeSpell(s));syncSpells()});
    qa('[data-spell-cast]').forEach(b=>b.onclick=e=>{
      const sel=q('[data-spell-slot="'+b.dataset.spellCast+'"]');
      const usePact=!!sel&&sel.value==='pacto';
      requestCast(c,b.dataset.spellCast,e,
        {slotLevel:usePact?(c.pactSlots?c.pactSlots.level:undefined)
          :(sel?+sel.value:undefined),
         slotSource:usePact?'pact':undefined})});
    const mmSel=q('.c-metamagic');
    if(mmSel)mmSel.onchange=()=>{
      if(typeof metamagicNext!=='undefined'){
        if(mmSel.value)metamagicNext[c.id]=mmSel.value;
        else delete metamagicNext[c.id];
        showToast(mmSel.value
          ?'🔮 Próxima conjuração de '+c.name+': '
            +METAMAGIC_DEFS[mmSel.value].name
          :'🔮 Metamagia desligada p/ '+c.name)}};
    qa('[data-spell-del]').forEach(b=>b.onclick=()=>{
      c.spells=c.spells.filter(x=>x.id!==b.dataset.spellDel);syncSpells()});
    qa('[data-spell-range]').forEach(b=>b.onclick=()=>{
      const s=c.spells.find(x=>x.id===b.dataset.spellRange);if(!s)return;
      const rangeM=s.rangeKind==='toque'?Math.max(1.5,scene().metersPer||1.5)
        :s.rangeKind==='pessoal'?0:s.rangeM;
      if(rangePreviewLocked&&rangePreview&&rangePreview.label===s.name)
        clearRangePreview(true);
      else showRangePreview(c,rangeM,s.name,true)});
    qa('[data-spell-row]').forEach(row=>{
      row.onmouseenter=()=>{const s=c.spells.find(x=>x.id===row.dataset.spellRow);
        if(s&&!rangePreviewLocked){
          const rangeM=s.rangeKind==='toque'
            ?Math.max(1.5,scene().metersPer||1.5)
            :s.rangeKind==='pessoal'?0:s.rangeM;
          if(rangeM>0)showRangePreview(c,rangeM,s.name,false)}};
      row.onmouseleave=()=>clearRangePreview(false)});
    if(q('.c-add-spell'))q('.c-add-spell').onclick=()=>{
      c.spells.push(sanitizeSpell({name:'Nova magia',level:1,school:'',
        rangeKind:'m',rangeM:18,effect:'dano',dmgFormula:'2d6'}));
      syncSpells()};
    if(q('.c-cast-attr'))q('.c-cast-attr').onchange=e=>{
      c.spellcasting.attr=e.target.value;
      syncCharPatch(c,{spellcasting:c.spellcasting});refresh()};
    qa('.c-cast-adj').forEach(el=>el.onchange=()=>{
      c.spellcasting[el.dataset.adj]=Math.round(+el.value||0);
      c.spellcasting=sanitizeSpellcasting(c.spellcasting);
      syncCharPatch(c,{spellcasting:c.spellcasting});refresh()});
    qa('[data-slot-total]').forEach(el=>el.onchange=()=>{
      const lv=el.dataset.slotTotal;
      c.spellSlots[lv].total=clamp(Math.round(+el.value||0),0,20);
      c.spellSlots[lv].used=Math.min(c.spellSlots[lv].used,
        c.spellSlots[lv].total);
      syncCharPatch(c,{spellSlots:c.spellSlots});refresh()});
    qa('[data-slot-dot]').forEach(b=>b.onclick=()=>{
      const lv=b.dataset.slotDot,idx=+b.dataset.slotIdx;
      const s=c.spellSlots[lv];
      s.used=(idx<s.used)?idx:idx+1;
      syncCharPatch(c,{spellSlots:c.spellSlots});refresh()});
    qa('[data-pact-dot]').forEach(b=>b.onclick=()=>{
      if(!c.pactSlots)return;
      const idx=+b.dataset.slotIdx;
      c.pactSlots.used=(idx<c.pactSlots.used)?idx:idx+1;
      syncCharPatch(c,{pactSlots:c.pactSlots});refresh()});
    if(q('.c-conc-end'))q('.c-conc-end').onclick=()=>{
      endConcentration(c,'encerrada voluntariamente',{});
      syncCharPatch(c,{concentratingOn:''});
      sendCharAction({kind:'endConcentration',charId:c.id,rolls:[]});
      refresh()};
    qa('[data-effect-end]').forEach(b=>b.onclick=()=>
      endEffectById(c.id,b.dataset.effectEnd,{}));
    qa('[data-area-end]').forEach(b=>b.onclick=()=>
      endSpellAreaById(b.dataset.areaEnd,{}));
    qa('[data-effect-escape]').forEach(b=>b.onclick=()=>
      attemptEscapeEffect(c.id,b.dataset.effectEscape,{}));
    qa('[data-effect-swap]').forEach(b=>b.onclick=()=>
      swapBlindDeaf(c.id,b.dataset.effectSwap,{}));
    qa('[data-res-field]').forEach(el=>el.onchange=()=>{
      const r=c.resources.find(x=>x.id===el.dataset.resId);if(!r)return;
      const f=el.dataset.resField;
      r[f]=(f==='used'||f==='total')?Math.max(0,Math.round(+el.value||0))
        :el.value;
      Object.assign(r,sanitizeResource(r));
      syncCharPatch(c,{resources:c.resources});refresh()});
    qa('[data-res-del]').forEach(b=>b.onclick=()=>{
      c.resources=c.resources.filter(x=>x.id!==b.dataset.resDel);
      syncCharPatch(c,{resources:c.resources});refresh()});
    if(q('.c-add-resource'))q('.c-add-resource').onclick=()=>{
      c.resources.push(sanitizeResource({name:'Novo recurso',total:1,
        used:0,recharge:'curto'}));
      syncCharPatch(c,{resources:c.resources});refresh()};
    qa('[data-rest]').forEach(b=>b.onclick=()=>
      performRest(c,b.dataset.rest,{}));
    if(q('[data-rest-hitdie]'))q('[data-rest-hitdie]').onclick=()=>
      spendHitDie(c);
    if(q('[data-death-roll]'))q('[data-death-roll]').onclick=()=>
      performDeathSave(c,{});
    qa('[data-cond]').forEach(b=>b.onclick=()=>toggleCharCondition(c,b.dataset.cond));
    const exhEl=q('.c-exhaustion');
    if(exhEl)exhEl.onchange=()=>{c.exhaustion=clampExhaustion(+exhEl.value);
      c.hp=clampHpValue(c,c.hp);syncTokenHp(c);
      if(c.exhaustion>=6)addCharConditions(c,['morto']);
      syncCharPatch(c,{exhaustion:c.exhaustion,hp:c.hp,conditions:c.conditions});
      refresh()};
    // ----- Antecedente: trocar/remover recalculando benefícios -----
    const bgSel=q('.c-bg-select');
    if(bgSel)bgSel.onchange=()=>{
      sheetBgDraft.set(c.id,{key:bgSel.value,
        choices:{skills:[],tools:[],languages:[]}});
      refresh()};
    if(q('.c-bg-rechoose'))q('.c-bg-rechoose').onclick=()=>{
      const stored=storedBackground(c);
      sheetBgDraft.set(c.id,{key:stored?stored.key:'',force:true,
        choices:{skills:[],tools:[],languages:[]}});
      refresh()};
    qa('[data-bg-skill]').forEach(b=>b.onclick=()=>{
      const draft=sheetBgDraft.get(c.id);if(!draft)return;
      const k=b.dataset.bgSkill;
      const res=backgroundPreviewFor(c,draft.key,draft.choices);
      const max=res?res.duplicateSkills.length:0;
      if(draft.choices.skills.includes(k))
        draft.choices.skills=draft.choices.skills.filter(x=>x!==k);
      else if(draft.choices.skills.length<max)
        draft.choices.skills.push(k);
      refresh()});
    qa('[data-bg-tool]').forEach(sel=>sel.onchange=()=>{
      const draft=sheetBgDraft.get(c.id);if(!draft)return;
      draft.choices.tools[+sel.dataset.bgTool]=sel.value;refresh()});
    qa('[data-bg-lang]').forEach(sel=>sel.onchange=()=>{
      const draft=sheetBgDraft.get(c.id);if(!draft)return;
      draft.choices.languages[+sel.dataset.bgLang]=sel.value;refresh()});
    if(q('.c-bg-apply'))q('.c-bg-apply').onclick=()=>{
      const draft=sheetBgDraft.get(c.id);if(!draft)return;
      const r=applyBackgroundToChar(c,draft.key,draft.choices);
      if(!r.ok){showToast('📜 '+(r.errors||[]).join(' · '));refresh();return}
      sheetBgDraft.delete(c.id);
      syncCharPatch(c,{background:c.background,skills:c.skills,
        traits:c.traits,inventory:c.inventory,coins:c.coins,
        features:c.features});
      showToast(r.background?'📜 Antecedente aplicado: '
        +r.background.name+' (benefícios recalculados).'
        :'📜 Antecedente removido (benefícios retirados).');
      refresh()};
    const traitsEl=q('.c-traits');
    if(traitsEl){traitsEl.oninput=()=>{c.traits=traitsEl.value;save()};
      traitsEl.onchange=()=>syncCharPatch(c,{traits:c.traits})}
    const invEl=q('.c-inventory');
    if(invEl){invEl.oninput=()=>{c.inventory=invEl.value;save()};
      invEl.onchange=()=>syncCharPatch(c,{inventory:c.inventory})}
    qa('[data-death-dot]').forEach(b=>b.onclick=()=>{if(!isGM())return;
      const f=b.dataset.deathDot,idx=+b.dataset.deathIdx;
      c.deathSaves[f]=(c.deathSaves[f]===idx+1)?idx:idx+1;
      c.deathSaves.stable=c.deathSaves.success>=3&&c.deathSaves.fail<3;
      c.deathSaves.dead=c.deathSaves.fail>=3;
      if(c.deathSaves.dead)addCharConditions(c,['morto','caido','inconsciente']);
      else removeCharConditions(c,['morto']);
      refresh()});
    const pactFormSel=q('.c-pact-form');
    if(pactFormSel)pactFormSel.onchange=()=>{
      setPactWeaponForm(c,pactFormSel.value);
      syncCharPatch(c,{pactWeapon:c.pactWeapon,attacks:c.attacks});
      showToast(pactFormSel.value
        ?'🗡️ Arma do pacto conjurada: '+pactFormSel.value
          +' (CAR no ataque/dano).'
        :'Arma do pacto dispensada.');
      refresh()};
    const pactBindSel=q('.c-pact-bind');
    if(pactBindSel)pactBindSel.onchange=()=>{
      if(!pactBindSel.value)return;
      bindPactWeapon(c,pactBindSel.value);
      syncCharPatch(c,{pactWeapon:c.pactWeapon,attacks:c.attacks});
      showToast('🔗 Ritual feito: a arma vira sua arma do pacto '
        +'(mágica, some/aparece à vontade, CAR no ataque/dano).');
      refresh()};
    if(q('.c-pact-dismiss'))q('.c-pact-dismiss').onclick=()=>{
      setPactWeaponForm(c,'');
      syncCharPatch(c,{pactWeapon:c.pactWeapon,attacks:c.attacks});
      showToast('Arma do pacto guardada (some até conjurar de novo).');
      refresh()};
    if(q('.c-pact-unbind'))q('.c-pact-unbind').onclick=()=>{
      unbindPactWeapon(c);
      syncCharPatch(c,{pactWeapon:c.pactWeapon,attacks:c.attacks});
      showToast('Vínculo desfeito: a arma volta ao normal.');
      refresh()};
    bindMacroPinButtons(card,c.id);
}



// ---------- XP: concessão e aviso de pronto (só o mestre concede) ----------
function announceReadyToLevel(c){
  addChat('Sistema','⬆️ <b>'+esc(c.name)+' está pronto para subir de nível!</b> '
    +'⭐ '+c.xp+' XP (nível '+c.level+' → '+(c.level+1)
    +'). Ninguém sobe sozinho: abra <b>⬆️ Subir de nível</b> na ficha '
    +'(painel ou janela flutuante) p/ ver a prévia e confirmar.');
  showToast('⬆️ '+c.name+' pronto para subir de nível!')}
function grantXpAndAnnounce(c,amount){
  if(!isGM())return null;
  const r=grantXp(c,amount);
  addChat('Sistema','⭐ <b>'+esc(c.name)+'</b> '
    +(r.gained>=0?'ganhou <b>'+r.gained+' XP</b>':'perdeu <b>'
      +Math.abs(r.gained)+' XP</b>')
    +' — total <b>'+r.after+' XP</b> (nível '+c.level
    +(c.level<20?', próximo nível em '+XP_THRESHOLDS[c.level]:'')+').');
  if(r.becameReady)announceReadyToLevel(c);
  save();renderChars();renderEditor();draw();
  return r}
function grantXpGroupUi(){
  if(!isGM())return null;
  const amount=+($('#groupXpAmount')||{}).value||0;
  const mode=($('#groupXpMode')||{}).value||'each';
  const r=grantXpGroup(amount,mode);
  if(!r.results.length){showToast('Nenhum personagem de jogador p/ receber XP.');return r}
  addChat('Sistema','⭐ <b>XP do grupo:</b> '
    +(mode==='split'?amount+' XP divididos igualmente = <b>'+r.per
        +' XP p/ cada um</b>'+(r.remainder?' (sobra de '+r.remainder
        +' XP não distribuída)':'')
      :'<b>'+r.per+' XP p/ cada um</b>')
    +'.<br>'+r.results.map(x=>'<b>'+esc(x.char.name)+'</b>: '+x.before
      +' → <b>'+x.after+' XP</b>').join(' · '));
  r.results.filter(x=>x.becameReady).forEach(x=>announceReadyToLevel(x.char));
  save();renderChars();renderEditor();draw();
  return r}
// ---------- Assistente de subida de nível (prévia antes de confirmar) ----------
// Desenho de permissões: mestre sobe qualquer um direto. Jogador abre o
// assistente do próprio personagem; pronto por XP ou liberado pelo mestre,
// ele PROPÕE (escolhas validadas) e o mestre confirma com um clique no
// chat, recalculando tudo na ficha dele — proposta inválida é recusada
// com o motivo, sem mudar nada. Sem XP/liberação: só prévia.
let levelUpState=null;
function openLevelUp(charId){
  const c=S.chars.find(x=>x.id===charId);if(!c)return;
  if(!isGM()&&!(SESSION&&SESSION.charId===charId)){
    showToast('⬆️ Só o dono da ficha (ou o mestre) abre a subida de '
      +c.name+'.');return}
  if(!classKeyOfChar(c)){showToast('⬆️ '+c.name
    +' sem classe conhecida — o mestre define a classe na ficha primeiro.');
    return}
  if(c.level>=20){showToast('⬆️ '+c.name+' já está no nível máximo (20).');
    return}
  const pv=levelUpPreview(c,{});
  const choices={hpMode:'media',hpRoll:null,
    classKey:classKeyOfChar(c), // ETAPA 7: classe alvo da subida
    subclass:'', // anim12: sem padrão — o jogador escolhe na subida
    asi:pv.asiAt?{mode:'plus2',attr:pv.template.primary}:null,
    cantrips:[],spells:[],choices:{},later:false};
  levelUpState={charId,choices,hpLocked:false,search:''};
  // escolhas únicas já vêm com a 1ª opção marcada (dá p/ trocar)
  const pv2=levelUpPreview(c,choices);
  pv2.choiceGroups.forEach(g=>{
    if(!g.multi&&g.options.length)
      choices.choices[g.key]=g.options[0][0]});
  $('#levelUpOverlay').classList.add('on');
  renderLevelUp()}
function levelUpChar(){
  return levelUpState?S.chars.find(x=>x.id===levelUpState.charId):null}
function renderLevelUp(){
  const body=$('#levelUpBody');if(!body||!levelUpState)return;
  const c=levelUpChar();if(!c){body.innerHTML='';return}
  const ch=levelUpState.choices;
  const pv=levelUpPreview(c,ch);
  const gate=levelUpGate(c,SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null);
  const v=validateLevelUp(c,ch,{actorRole:isGM()?'gm':'player',
    sessionCharId:SESSION?SESSION.charId:null});
  const errors=v.errors.filter(e=>e!==gate.reason);
  const picksDone=(ch.cantrips.length>=pv.cantripDelta
      &&ch.spells.length>=pv.spellDelta
      &&pv.choiceGroups.every(g=>{
        const raw=ch.choices[g.key];
        const n=g.multi?(Array.isArray(raw)?raw.length:0):(raw?1:0);
        return n>=g.count||g.key==='expertise'}))
    ||ch.later;
  const hpDone=ch.hpMode==='media'||ch.hpRoll!==null;
  const canConfirm=gate.ok&&!errors.length&&picksDone&&hpDone;
  const featList=list=>list.length?'<ul class="feat-list">'
    +list.map(f=>'<li><b>'+esc(f[0])+'</b> — '+esc(f[1])+'</li>').join('')
    +'</ul>':'<p class="small">Nenhuma característica nova de classe neste nível (recursos/espaços podem escalar abaixo).</p>';
  const slotsText=(()=>{
    const pactTxt=pv.pactNew?'<p class="small">🔮 <b>Magia de Pacto</b>: '
      +pv.pactNew.total+' espaço(s) de nível '+pv.pactNew.level
      +' — separados dos combinados, voltam no descanso curto.</p>':'';
    if(!pv.slotsNew)return pactTxt;
    const fmt=s=>Object.keys(s).filter(l=>s[l].total>0)
      .map(l=>'nv '+l+': '+s[l].total).join(' · ')||'nenhum';
    const a=fmt(pv.slotsOld),b=fmt(pv.slotsNew);
    return (a===b?'<p class="small">✨ Espaços de magia: '+b+' (sem mudança).</p>'
      :'<p class="small">✨ Espaços de magia: '+a+' → <b>'+b+'</b>'
        +(casterKindFor(pv.clsKey,pv.subKey)==='pact'&&!pv.pactNew?' (pactos voltam no descanso curto)':'')
        +'.</p>')+pactTxt})();
  const resText=(()=>{
    const oldMap={};pv.resourcesOld.forEach(r=>oldMap[r[0]]=r);
    const changes=pv.resourcesNew.filter(r=>{
      const o=oldMap[r[0]];
      return !o||o[1]!==r[1]||o[2]!==r[2]});
    if(!changes.length)return'';
    return '<p class="small">🔋 Recursos: '+changes.map(r=>{
      const o=oldMap[r[0]];
      return '<b>'+esc(r[0])+'</b> '+(o?o[1]+' → ':'novo: ')
        +'<b>'+r[1]+'</b> (volta no descanso '+r[2]+')'}).join(' · ')
      +'.</p>'})();
  const pickSection=(kind,delta,sel,label)=>{
    if(!delta)return'';
    const q=levelUpState.search.toLowerCase();
    const opts=spellPickOptions(pv.clsKey,pv.subKey,pv.newLevel,kind)
      .filter(sp=>!c.spells.some(s=>s.name===sp.name))
      .filter(sp=>!q||sp.name.toLowerCase().includes(q));
    return `<div class="lu-sec"><h4>${label} — escolha ${delta} (${sel.length}/${delta})</h4>
    <div class="lu-pick lu-spells">${opts.map(sp=>
      `<button data-lu-pick="${kind}|${esc(sp.name)}" class="${sel.includes(sp.name)?'on':''}" title="${esc(sp.desc)}">${esc(sp.name)} <span class="small">${sp.level===0?'truque':'nv '+sp.level}</span>${sel.includes(sp.name)?' ✓':''}</button>`).join('')
      ||'<p class="small">Nenhuma opção na busca/lista.</p>'}</div></div>`};
  const asiHtml=(()=>{
    if(!pv.asiAt)return'';
    const a=ch.asi||{mode:'plus2',attr:pv.template.primary};
    const feat=featByName(a.feat);
    return `<div class="lu-sec"><h4>Aumento de atributo ou talento (nível ${pv.newLevel})</h4>
    <div class="row">
      <select data-lu-asi="mode">
        <option value="plus2" ${a.mode==='plus2'?'selected':''}>+2 num atributo</option>
        <option value="plus1plus1" ${a.mode==='plus1plus1'?'selected':''}>+1 em dois atributos</option>
        <option value="feat" ${a.mode==='feat'?'selected':''}>Talento</option>
      </select>
      ${a.mode==='plus2'?`<select data-lu-asi="attr">${ATTRS.map(x=>`<option ${a.attr===x?'selected':''}>${x}</option>`).join('')}</select>`:''}
      ${a.mode==='plus1plus1'?[0,1].map(i=>`<select data-lu-asi="attrs${i}">${ATTRS.map(x=>`<option ${((a.attrs||[])[i]||ATTRS[i])===x?'selected':''}>${x}</option>`).join('')}</select>`).join(''):''}
      ${a.mode==='feat'?`<select data-lu-asi="feat">${FEATS.map(f=>`<option value="${esc(f.name)}" ${a.feat===f.name?'selected':''}>${esc(featOptionLabel(f))}</option>`).join('')}</select>
        ${feat&&featAbilityOf(feat)?`<select data-lu-asi="featAttr">${featAbilityOf(feat).choices.map(x=>`<option ${a.featAttr===x?'selected':''}>${x}</option>`).join('')}</select>`:''}
        ${feat&&FEAT_TEACH[a.feat]?featTeachPickerHtml(a.feat,a.featChoices,f=>'data-lu-tc="'+f+'"'):''}`:''}
    </div>${a.mode==='feat'&&feat?'<p class="small">'+esc(feat.desc)+'</p>':''}
    <p class="small">Atributos depois: ${ATTRS.map(x=>x+' '+pv.newAttrs[x]).join(' · ')}</p></div>`})();
  const groupsHtml=pv.choiceGroups.map(g=>{
    const raw=ch.choices[g.key];
    const sel=g.multi?(Array.isArray(raw)?raw:[]):(raw?[raw]:[]);
    return `<div class="lu-sec"><h4>${esc(g.label)} — escolha ${g.count} (${sel.length}/${g.count})</h4>
    ${g.note?'<p class="small">'+esc(g.note)+'</p>':''}
    <div class="lu-pick">${g.options.map(o=>
      `<button data-lu-choice="${g.key}|${esc(o[0])}" class="${sel.includes(o[0])?'on':''}">${esc(o[1])}${sel.includes(o[0])?' ✓':''}</button>`).join('')}</div></div>`}).join('');
  body.innerHTML=`
  <p><b>${esc(c.name)}</b> — ${esc(classesLabel(c))}
  · sobe em <b>${esc(pv.template?pv.template.name:pv.clsKey)} ${pv.oldLevel} → ${pv.newLevel}</b> (nível total ${pv.totalOld} → ${pv.totalNew}) · ⭐ ${c.xp} XP
  ${gate.ok?'<span class="ready-tag">('+(gate.via==='mestre'?'mestre confirma'
    :gate.via==='xp'?'pronto por XP':'liberado pelo mestre')+')</span>'
    :'<span class="small">('+esc(gate.reason)+' — prévia apenas)</span>'}</p>
  <div class="lu-sec"><h4>🎓 Subir em qual classe?</h4>
    <div class="lu-pick">${charClasses(c).map(e=>`<button data-lu-class="${e.key}" class="${pv.clsKey===e.key?'on':''}">${esc((CLASS_TEMPLATES[e.key]||{}).name||e.key)} ${e.level} → ${e.level+1}${pv.clsKey===e.key?' ✓':''}</button>`).join('')}
    ${Object.keys(CLASS_TEMPLATES).filter(k=>!charClasses(c).some(e=>e.key===k)).map(k=>{const chk=mcPrereqCheck(c,k);return `<button data-lu-class="${k}" class="${pv.clsKey===k?'on':''}" ${chk.ok?'':'disabled title="Bloqueado: '+esc(chk.problems.join(' · '))+'"'}>➕ ${esc(CLASS_TEMPLATES[k].name)} 1 (multiclasse)${chk.ok?'':' · pede '+esc(mcPrereqText(k))}</button>`}).join('')}</div>
    ${pv.isNewClass?'<p class="small">🆕 <b>Classe nova (multiclasse):</b> pré-requisitos conferidos ('+esc(mcPrereqText(pv.clsKey))+'). Ela concede SÓ: '+esc(mcProfsLabel(pv.clsKey))+'. <b>Nenhuma resistência nova</b>; perícias/armas da sua classe inicial continuam as da criação.</p>':''}
    <p class="small">Bônus de proficiência é pelo <b>nível total</b>: +${pv.profOld} → +${pv.profNew}.</p>
  </div>
  <div class="lu-sec"><h4>❤️ Pontos de vida (d${pv.hitDie} + CON ${fmtMod(pv.conNew)})</h4>
    <div class="row">
      <button data-lu-hp="media" class="${ch.hpMode==='media'?'on':''}" ${levelUpState.hpLocked?'disabled title="Você já rolou o dado de vida nesta subida"':''}>Média: +${pv.hpGainMedia} PV</button>
      <button data-lu-hp="rolar" class="${ch.hpMode==='rolar'?'on':''}">🎲 Rolar d${pv.hitDie}${ch.hpRoll!==null?' = '+ch.hpRoll+' → +'+pv.hpGainRoll(ch.hpRoll)+' PV':''}</button>
    </div>
    <p class="small">PV máximo ${c.hpMax} → <b>${c.hpMax+(ch.hpMode==='rolar'&&ch.hpRoll!==null?pv.hpGainRoll(ch.hpRoll):pv.hpGainMedia)}</b>; PV atual sobe junto${pv.extras?' (inclui +'+pv.extras+' de talento/subclasse/CON retroativo)':''}. Dado de vida novo entra nos restantes.</p>
  </div>
  ${pv.needsSubclass?`<div class="lu-sec"><h4>🧭 Subclasse (nível ${subclassLevelFor(pv.clsKey)}) — ${Object.keys(SUBCLASSES[pv.clsKey]||{}).length} opções</h4>
    <input id="luSubSearch" placeholder="Buscar subclasse..." value="${esc(levelUpState.subSearch||'')}">
    <div class="lu-pick" style="margin-top:6px">${Object.keys(SUBCLASSES[pv.clsKey]||{})
      .filter(k=>{const q2=(levelUpState.subSearch||'').toLowerCase();
        const s2=SUBCLASSES[pv.clsKey][k];
        return !q2||(s2.name+' '+s2.desc+' '+(s2.book||'')).toLowerCase().includes(q2)})
      .map(k=>
      `<button data-lu-subclass="${k}" class="${ch.subclass===k?'on':''}"><b>${esc(SUBCLASSES[pv.clsKey][k].name)}</b> <span class="small">(${esc(SUBCLASSES[pv.clsKey][k].book||'Livro do Jogador')})</span> — ${esc(SUBCLASSES[pv.clsKey][k].desc)}${ch.subclass===k?' ✓':''}</button>`).join('')||'<p class="small">Nenhuma subclasse na busca.</p>'}</div></div>`:''}
  <div class="lu-sec"><h4>📜 O que ganha no nível ${pv.newLevel}</h4>
    ${featList(pv.features)}
    ${pv.subclassFeatures.length?'<p class="small"><b>Da subclasse:</b></p>'+featList(pv.subclassFeatures):''}
    ${pv.profNew!==pv.profOld?'<p class="small">🎯 Bônus de proficiência: +'+pv.profOld+' → <b>+'+pv.profNew+'</b>.</p>':''}
    ${pv.attacksNew>pv.attacksOld?'<p class="small">⚔️ <b>Ataque Extra:</b> '+pv.attacksOld+' → <b>'+pv.attacksNew+' ataques por ação</b>.</p>':''}
    ${pv.speedDelta?'<p class="small">🏃 Deslocamento +'+String(pv.speedDelta).replace('.',',')+' m.</p>':''}
    ${slotsText}${resText}
    ${pv.grantedNew.length?'<p class="small">⭐ Magias concedidas pela subclasse (entram sozinhas): <b>'+pv.grantedNew.map(esc).join(', ')+'</b>.</p>':''}
  </div>
  ${asiHtml}
  ${pv.cantripDelta||pv.spellDelta?`<input id="luSearch" placeholder="Buscar magia..." value="${esc(levelUpState.search)}">`:''}
  ${pickSection('cantrip',pv.cantripDelta,ch.cantrips,'Truques novos')}
  ${pickSection('spell',pv.spellDelta,ch.spells,(pv.spellLabel||'Magias novas')
    +(spellPickAnyClass(pv.clsKey,pv.subKey,pv.newLevel)
      ?' (Segredos Mágicos: qualquer classe)':''))}
  ${groupsHtml}
  ${pv.cantripDelta||pv.spellDelta||pv.choiceGroups.length
    ?`<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="luLater" style="width:auto" ${ch.later?'checked':''}> Escolher o resto depois na ficha/com o mestre</label>`:''}
  ${errors.length?'<p class="small" style="color:#fca5a5">⚠️ '+errors.map(esc).join('<br>⚠️ ')+'</p>':''}
  ${!picksDone?'<p class="small">Complete as escolhas acima (ou marque escolher depois) p/ confirmar.</p>':''}
  <div class="wiznav">
    <button id="luCancel">Cancelar</button>
    <button id="luConfirm" ${canConfirm?'':'disabled'}>${isGM()
      ?'✅ Confirmar subida: '+(pv.template?pv.template.name:pv.clsKey)+' '+pv.newLevel+' (total '+pv.totalNew+')'
      :'📨 Propor subida ao mestre'}</button>
  </div>
  ${isGM()?'':'<p class="small">O mestre recalcula e confirma com um clique no chat; se algo estiver fora da regra, a proposta é recusada com o motivo.</p>'}`;
  bindLevelUp()}
function bindLevelUp(){
  const body=$('#levelUpBody'),c=levelUpChar();
  if(!body||!c)return;
  const ch=levelUpState.choices;
  body.querySelectorAll('[data-lu-class]').forEach(b=>b.onclick=()=>{
    ch.classKey=b.dataset.luClass;
    ch.subclass='';ch.cantrips=[];ch.spells=[];ch.choices={};
    ch.hpRoll=null;levelUpState.hpLocked=false;
    const pv3=levelUpPreview(c,ch);
    ch.asi=pv3.asiAt?{mode:'plus2',attr:pv3.template.primary}:null;
    pv3.choiceGroups.forEach(g=>{
      if(!g.multi&&g.options.length)
        ch.choices[g.key]=g.options[0][0]});
    renderLevelUp()});
  body.querySelectorAll('[data-lu-hp]').forEach(b=>b.onclick=()=>{
    if(b.dataset.luHp==='rolar'){
      ch.hpMode='rolar';
      if(ch.hpRoll===null){
        ch.hpRoll=rollDie(levelUpPreview(c,ch).hitDie);
        levelUpState.hpLocked=true}}
    else if(!levelUpState.hpLocked)ch.hpMode='media';
    renderLevelUp()});
  body.querySelectorAll('[data-lu-subclass]').forEach(b=>b.onclick=()=>{
    ch.subclass=b.dataset.luSubclass;
    const pv2=levelUpPreview(c,ch);
    pv2.choiceGroups.forEach(g=>{
      if(!g.multi&&g.options.length&&!ch.choices[g.key])
        ch.choices[g.key]=g.options[0][0]});
    renderLevelUp()});
  const lss=body.querySelector('#luSubSearch');
  if(lss)lss.oninput=()=>{levelUpState.subSearch=lss.value;
    const pos=lss.selectionStart;renderLevelUp();
    const s2=$('#luSubSearch');if(s2){s2.focus();
      try{s2.setSelectionRange(pos,pos)}catch(e){}}};
  body.querySelectorAll('[data-lu-asi]').forEach(sel=>sel.onchange=()=>{
    const field=sel.dataset.luAsi;
    ch.asi=ch.asi||{mode:'plus2'};
    if(field==='mode'){ch.asi.mode=sel.value;
      if(ch.asi.mode==='plus1plus1'&&!ch.asi.attrs)ch.asi.attrs=['FOR','DES'];
      if(ch.asi.mode==='feat'&&!ch.asi.feat)ch.asi.feat=FEATS[0].name;
      if(ch.asi.mode!=='feat')delete ch.asi.featAttr;
      else{const fa=featAbilityOf(featByName(ch.asi.feat));
        // talento comum: featAttr some (não soma atributo nenhum);
        // meio-talento: featAttr fica preso às choices dele.
        if(!fa)delete ch.asi.featAttr;
        else if(!fa.choices.includes(ch.asi.featAttr))
          ch.asi.featAttr=fa.choices[0]}}
    else if(field==='attrs0'||field==='attrs1'){
      ch.asi.attrs=ch.asi.attrs||['FOR','DES'];
      ch.asi.attrs[field==='attrs0'?0:1]=sel.value}
    else{ch.asi[field]=sel.value;
      if(field==='feat'){const fa=featAbilityOf(featByName(ch.asi.feat));
        if(!fa)delete ch.asi.featAttr;
        else if(!fa.choices.includes(ch.asi.featAttr))
          ch.asi.featAttr=fa.choices[0];
        // ETAPA 5: talento que ensina nasce com a lista padrão.
        const spec=FEAT_TEACH[ch.asi.feat];
        if(spec&&spec.classChoice&&!ch.asi.featChoices)
          ch.asi.featChoices={classKey:'mago'};
        if(!spec)delete ch.asi.featChoices}}
    renderLevelUp()});
  // ETAPA 5: campos das escolhas dos talentos que ensinam.
  body.querySelectorAll('[data-lu-tc]').forEach(sel=>sel.onchange=()=>{
    ch.asi=ch.asi||{mode:'feat'};
    ch.asi.featChoices=featTeachSetField(ch.asi.featChoices||{},
      sel.dataset.luTc,sel.value);
    renderLevelUp()});
  body.querySelectorAll('[data-lu-pick]').forEach(b=>b.onclick=()=>{
    const[kind,...rest]=b.dataset.luPick.split('|');
    const name=rest.join('|');
    const pv=levelUpPreview(c,ch);
    const list=kind==='cantrip'?ch.cantrips:ch.spells;
    const delta=kind==='cantrip'?pv.cantripDelta:pv.spellDelta;
    if(list.includes(name)){
      const i=list.indexOf(name);list.splice(i,1)}
    else if(list.length<delta)list.push(name);
    renderLevelUp()});
  body.querySelectorAll('[data-lu-choice]').forEach(b=>b.onclick=()=>{
    const[key,...rest]=b.dataset.luChoice.split('|');
    const val=rest.join('|');
    const pv=levelUpPreview(c,ch);
    const g=pv.choiceGroups.find(x=>x.key===key);if(!g)return;
    if(g.multi){const cur=Array.isArray(ch.choices[key])
        ?ch.choices[key]:[];
      ch.choices[key]=cur.includes(val)?cur.filter(x=>x!==val)
        :(cur.length<g.count?[...cur,val]:cur)}
    else ch.choices[key]=val;
    // CORREÇÃO FINAL 2: trocou o pacto no meio da subida, as
    // escolhas do pacto anterior (truques do Tomo / forma do
    // familiar) são descartadas na hora.
    if(key==='pactBoon'){
      if(val!=='tomo')delete ch.choices.tomeCantrips;
      if(val!=='corrente')delete ch.choices.familiarForm}
    renderLevelUp()});
  const search=$('#luSearch');
  if(search)search.oninput=()=>{levelUpState.search=search.value;
    const pos=search.selectionStart;renderLevelUp();
    const s2=$('#luSearch');if(s2){s2.focus();
      try{s2.setSelectionRange(pos,pos)}catch(e){}}};
  const later=$('#luLater');
  if(later)later.onchange=()=>{ch.later=later.checked;renderLevelUp()};
  const cancel=$('#luCancel');
  if(cancel)cancel.onclick=()=>{
    $('#levelUpOverlay').classList.remove('on');levelUpState=null};
  const confirm=$('#luConfirm');
  if(confirm)confirm.onclick=()=>confirmLevelUp()}
function announceLevelUp(c,summary){
  addChat('Sistema','⬆️ <b>'+esc(c.name)+' subiu p/ o nível '
    +(summary.totalTo||summary.to)+'!</b> '
    +esc(classesLabel(c)||c.cls)
    +(summary.isNewClass?' · 🆕 multiclasse em '
      +esc(summary.className||''):'')
    +(summary.subclass?' ('+esc(summary.subclass)+')':'')
    +' · ❤️ +'+summary.hpGain+' PV (máx. '+c.hpMax+')'
    +(summary.hpRoll!==null?' (dado de vida: '+summary.hpRoll+')'
      :' (média do dado de vida)')
    +(summary.asiText?' · '+esc(summary.asiText):'')
    +(summary.features.length?'<br>📜 Ganhou: <b>'
      +summary.features.map(esc).join(', ')+'</b>':'')
    +(summary.spellsAdded.length?'<br>✨ Magias novas: <b>'
      +summary.spellsAdded.map(esc).join(', ')+'</b>':'')
    +(summary.grantedAdded.length?'<br>⭐ Magias concedidas: <b>'
      +summary.grantedAdded.map(esc).join(', ')+'</b>':'')
    +'.')}
function confirmLevelUp(){
  const c=levelUpChar();if(!c)return null;
  const choices=JSON.parse(JSON.stringify(levelUpState.choices));
  if(isGM()){
    const r=applyLevelUp(c,choices,{actorRole:'gm'});
    if(!r.ok){showToast('⛔ '+r.errors.join(' · '));renderLevelUp();
      return r}
    syncTokenHp(c);
    if(c.clsKey==='patrulheiro'&&c.subclass==='mestre-feras'
       &&c.choices&&c.choices.companion)
      spawnCompanion(c,c.choices.companion);
    announceLevelUp(c,r.summary);
    $('#levelUpOverlay').classList.remove('on');levelUpState=null;
    save();renderChars();renderCombat();renderEditor();draw();
    return r}
  // Jogador: propõe; mestre recalcula/confirma no chat.
  const v=validateLevelUp(c,choices,{actorRole:'player',
    sessionCharId:SESSION?SESSION.charId:null});
  if(!v.ok){showToast('⛔ '+v.errors.join(' · '));return v}
  $('#levelUpOverlay').classList.remove('on');levelUpState=null;
  if(FB.connected&&typeof syncPlayerAction==='function'){
    syncPlayerAction({type:'levelUpProposal',charId:c.id,choices});
    addChat(c.name,'📨 Proposta de subida em <b>'
      +esc(v.preview.template?v.preview.template.name:v.preview.clsKey)
      +'</b> (nível total '+v.preview.totalNew
      +') enviada ao mestre p/ confirmar.',false,{noSync:true});
    showToast('📨 Proposta enviada ao mestre.')}
  else createLevelUpProposal(c,choices,SESSION?SESSION.name:c.name);
  return{ok:true,proposed:true}}
// Cria a proposta pendente (chat com botões do mestre). Valida antes:
// nível, XP/liberação e escolhas legais — inválida não entra na fila.
function createLevelUpProposal(c,choices,proposerName){
  const v=validateLevelUp(c,choices,{actorRole:'player',
    sessionCharId:c.id});
  if(!v.ok){
    addChat('Sistema','⛔ Proposta de subida de <b>'+esc(c.name)
      +'</b> recusada: '+v.errors.map(esc).join(' · ')+'.');
    save();renderChat();return{ok:false,errors:v.errors}}
  const rec={id:uid(),charId:c.id,choices,fromLevel:c.level,
    proposer:String(proposerName||c.name).slice(0,60)};
  S.pendingLevelUp=S.pendingLevelUp||[];
  S.pendingLevelUp=S.pendingLevelUp.filter(x=>x.charId!==c.id);
  S.pendingLevelUp.push(rec);
  const pv=v.preview;
  addChat(c.name,'⬆️ <b>'+esc(c.name)+'</b> quer subir em <b>'
    +esc(pv.template?pv.template.name:pv.clsKey)+'</b>'
    +(pv.isNewClass?' (classe nova — multiclasse)':'')
    +' p/ o nível '+pv.newLevel+' da classe (total '+pv.totalNew+')'
    +(pv.subclass?' · '+esc(pv.subclass.name):'')+': ❤️ +'
    +(choices.hpMode==='rolar'?pv.hpGainRoll(choices.hpRoll)
      :pv.hpGainMedia)+' PV'
    +(pv.asi?', '+esc(asiChoiceText(pv.asi)):'')
    +((choices.spells||[]).length?', magias: '
      +choices.spells.map(esc).join(', '):'')
    +((choices.cantrips||[]).length?', truques: '
      +choices.cantrips.map(esc).join(', '):'')
    +'.<br><button class="chatbtn gm-chat-btn" data-chat-action="levelup-confirm" data-state-kind="levelup" data-state-id="'+rec.id+'">✅ Confirmar subida (mestre)</button>'
    +'<button class="chatbtn gm-chat-btn" data-chat-action="levelup-reject" data-state-kind="levelup" data-state-id="'+rec.id+'">✕ Recusar</button>'
    +'<span class="small"> (o mestre recalcula antes de aplicar)</span>');
  save();renderChat();
  return{ok:true,proposalId:rec.id}}
function confirmPendingLevelUp(id){
  if(!isGM()||viewAsPlayer){showToast('Só o mestre confirma a subida.');
    return null}
  const rec=(S.pendingLevelUp||[]).find(x=>x.id===id);
  if(!rec){showToast('Essa proposta já foi resolvida.');renderChat();
    return null}
  const c=S.chars.find(x=>x.id===rec.charId);
  S.pendingLevelUp=S.pendingLevelUp.filter(x=>x.id!==id);
  if(!c){save();renderChat();return null}
  if(rec.fromLevel!==undefined&&c.level!==rec.fromLevel){
    addChat('Sistema','⛔ Proposta de subida de <b>'+esc(c.name)
      +'</b> ficou obsoleta (era p/ sair do nível '+rec.fromLevel
      +', a ficha está no '+c.level+'). Nada mudou.');
    save();renderChat();renderChars();return{ok:false,errors:['obsoleta']}}
  // Mestre recalcula/valida na ficha dele (confirmar = liberar).
  const r=applyLevelUp(c,rec.choices,{actorRole:'gm',gmApproved:true});
  if(!r.ok){
    addChat('Sistema','⛔ Subida de <b>'+esc(c.name)
      +'</b> recusada na conferência do mestre: '
      +r.errors.map(esc).join(' · ')+'. Nada mudou na ficha.');
    save();renderChat();renderChars();return r}
  syncTokenHp(c);
  if(c.clsKey==='patrulheiro'&&c.subclass==='mestre-feras'
     &&c.choices&&c.choices.companion)
    spawnCompanion(c,c.choices.companion);
  announceLevelUp(c,r.summary);
  save();renderChars();renderCombat();renderEditor();draw();renderChat();
  return r}
function rejectPendingLevelUp(id){
  if(!isGM()||viewAsPlayer)return false;
  const rec=(S.pendingLevelUp||[]).find(x=>x.id===id);
  if(!rec)return false;
  S.pendingLevelUp=S.pendingLevelUp.filter(x=>x.id!==id);
  const c=S.chars.find(x=>x.id===rec.charId);
  addChat('Sistema','✕ O mestre recusou a proposta de subida de <b>'
    +esc(c?c.name:'personagem')+'</b> por enquanto.');
  save();renderChat();return true}

// ---------- Janela flutuante de ficha (estilo Foundry) ----------
const sheetWindows=new Map(); // charId -> {x,y,w,h,min,z}
let sheetWinZ=41;
function openSheetWindow(charId){
  const c=S.chars.find(x=>x.id===charId);if(!c)return;
  if(!isGM()&&!(SESSION&&SESSION.charId===charId))return;
  let st=sheetWindows.get(charId);
  if(!st){const n=sheetWindows.size;
    st={x:70+n*36,y:70+n*30,w:520,h:640,min:false,z:++sheetWinZ};
    sheetWindows.set(charId,st)}
  st.min=false;st.z=++sheetWinZ;
  renderSheetWindows()}
function closeSheetWindow(charId){
  if(sheetWindows.delete(charId))renderSheetWindows()}
function renderSheetWindows(preservedUi){
  const host=$('#sheetWindows');if(!host)return;
  const ui=preservedUi||captureSheetUi();
  // fecha janelas de personagens que sumiram ou que o jogador nao pode ver
  [...sheetWindows.keys()].forEach(id=>{
    if(!S.chars.some(c=>c.id===id)
       ||(!isGM()&&!(SESSION&&SESSION.charId===id)))
      sheetWindows.delete(id)});
  host.innerHTML=[...sheetWindows.entries()].map(([id,st])=>{
    const c=S.chars.find(x=>x.id===id);
    return `<div class="sheetwin${st.min?' min':''}" data-win="${id}"
      style="left:${st.x}px;top:${st.y}px;width:${st.w}px;${st.min?'':`height:${st.h}px;`}z-index:${st.z};border:2px solid ${esc(c.color||'#8b5cf6')}">
      <div class="sheetwin-title" title="Arraste para mover a janela" style="background:linear-gradient(90deg,${esc(c.color||'#8b5cf6')}55,#241f1a)">
        <span class="sheet-dot" style="background-color:${esc(c.color||'#8b5cf6')};border-color:${esc(c.color||'#8b5cf6')}${charArtFor(c)?';background-image:url(&quot;'+esc(charArtFor(c))+'&quot;)':''}"></span>
        <b>🧙 ${esc(c.name)}${c.cls?' · '+esc(c.cls)+(subclassNameOf(c)?' ('+esc(subclassNameOf(c))+')':'')+' nv '+c.level:''}</b>
        <button data-win-min title="${st.min?'Restaurar a janela':'Minimizar (não perde nada)'}">${st.min?'▢':'—'}</button>
        <button data-win-close title="Fechar a janela da ficha">✕</button>
      </div>
      <div class="sheetwin-body">${charCardHtml(c,true)}</div>
      <div class="sheetwin-resize" title="Arraste para redimensionar"></div>
    </div>`}).join('');
  host.querySelectorAll('.sheetwin').forEach(win=>{
    const id=win.dataset.win,st=sheetWindows.get(id);if(!st)return;
    const bring=()=>{st.z=++sheetWinZ;win.style.zIndex=st.z};
    win.addEventListener('pointerdown',bring);
    const card=win.querySelector('.card');
    if(card)bindCharCard(card,true);
    win.querySelector('[data-win-close]').onclick=e=>{e.stopPropagation();
      closeSheetWindow(id)};
    win.querySelector('[data-win-min]').onclick=e=>{e.stopPropagation();
      st.min=!st.min;renderSheetWindows()};
    const title=win.querySelector('.sheetwin-title');
    title.addEventListener('pointerdown',e=>{
      if(e.target.closest('button'))return;
      e.preventDefault();bring();
      const sx=e.clientX-st.x,sy=e.clientY-st.y;
      const move=ev=>{st.x=Math.max(-st.w+90,Math.min(innerWidth-70,ev.clientX-sx));
        st.y=Math.max(0,Math.min(innerHeight-44,ev.clientY-sy));
        win.style.left=st.x+'px';win.style.top=st.y+'px'};
      const up=()=>{removeEventListener('pointermove',move);
        removeEventListener('pointerup',up)};
      addEventListener('pointermove',move);
      addEventListener('pointerup',up)});
    const grip=win.querySelector('.sheetwin-resize');
    grip.addEventListener('pointerdown',e=>{
      e.preventDefault();e.stopPropagation();bring();
      const sx=e.clientX,sy=e.clientY,sw=st.w,sh=st.h;
      const move=ev=>{st.w=Math.max(300,Math.min(innerWidth-st.x,sw+ev.clientX-sx));
        st.h=Math.max(220,Math.min(innerHeight-st.y,sh+ev.clientY-sy));
        win.style.width=st.w+'px';win.style.height=st.h+'px'};
      const up=()=>{removeEventListener('pointermove',move);
        removeEventListener('pointerup',up)};
      addEventListener('pointermove',move);
      addEventListener('pointerup',up)})});
  restoreSheetUi(ui)}
// ---------- Assistente de criacao guiada D&D 5e ----------
// ---------- Criação guiada: equipamento, atributos, montagem ----------
const WEAPONS={
 'Espada longa':['FOR','1d8','cortante',1.5,'versátil (1d10)'],
 'Espada curta':['DES','1d6','perfurante',1.5,'leve, acuidade'],
 'Machado grande':['FOR','1d12','cortante',1.5,'pesada, duas mãos'],
 'Machadinha':['FOR','1d6','cortante',6,'leve, arremesso'],
 'Maça':['FOR','1d6','concussão',1.5,''],
 'Adaga':['DES','1d4','perfurante',6,'leve, acuidade, arremesso'],
 // CORREÇÃO (revisor, etapas 1–8) item 2: as outras armas LEVES
 // do LdJ que faltavam no catálogo (a Adaga ganhou 'leve' acima;
 // espada curta, cimitarra, machadinha e besta de mão já tinham).
 // Azagaia (javelin) NÃO é leve no livro — só arremesso. Conferido.
 'Clava':['FOR','1d4','concussão',1.5,'leve'],
 'Foice':['FOR','1d4','cortante',1.5,'leve'],
 'Martelo leve':['FOR','1d4','concussão',6,'leve, arremesso'],
 'Rapieira':['DES','1d8','perfurante',1.5,'acuidade'],
 'Cimitarra':['DES','1d6','cortante',1.5,'leve, acuidade'],
 'Bordão':['FOR','1d6','concussão',1.5,'versátil (1d8)'],
 'Cajado':['FOR','1d6','concussão',1.5,'versátil (1d8)'],
 'Azagaia':['FOR','1d6','perfurante',9,'arremesso'],
 'Arco longo':['DES','1d8','perfurante',45,'munição, pesada, duas mãos'],
 'Arco curto':['DES','1d6','perfurante',24,'munição, duas mãos'],
 'Besta leve':['DES','1d8','perfurante',24,'munição, recarga, duas mãos'],
 'Funda':['DES','1d4','concussão',9,'munição'],
 // ETAPA 5: armas de haste, besta de mão/pesada e clássicas que
 // faltavam (os talentos de haste/besta dependem delas na ficha).
 'Glaive':['FOR','1d10','cortante',3,'haste, pesada, duas mãos'],
 'Alabarda':['FOR','1d10','cortante',3,'haste, pesada, duas mãos'],
 'Pique':['FOR','1d10','perfurante',3,'haste, pesada, duas mãos'],
 'Lança':['FOR','1d6','perfurante',6,'arremesso, versátil (1d8)'],
 'Tridente':['FOR','1d6','perfurante',6,'arremesso, versátil (1d8)'],
 'Besta de mão':['DES','1d6','perfurante',9,'leve, munição, recarga'],
 'Besta pesada':['DES','1d10','perfurante',30,'munição, recarga, pesada, duas mãos'],
 'Espada de duas mãos':['FOR','2d6','cortante',1.5,'pesada, duas mãos'],
 'Machado de batalha':['FOR','1d8','cortante',1.5,'versátil (1d10)'],
 'Martelo de guerra':['FOR','1d8','concussão',1.5,'versátil (1d10)'],
 'Mangual':['FOR','1d8','concussão',1.5,''],
 'Picareta de guerra':['FOR','1d8','perfurante',1.5,''],
 'Estrela da manhã':['FOR','1d8','perfurante',1.5,''],
 'Dardo':['DES','1d4','perfurante',9,'acuidade, arremesso']};
// ===== 3B (correção final 1): ÍCONES desenhados das armas =====
// Silhuetas SVG próprias (estilo ícone de jogo), traço escuro
// vinho/marrom sobre transparência — combinam com o pergaminho.
// Cada arma do catálogo aponta pro seu ícone (WEAPONS[nome][5]).
const ICON_SVGS={
 'espada-curta':'<path d="M11 4.6h2v9.4h-2z"/><path d="M6.4 14h11.2v2H6.4z"/><path d="M11 16h2v3h-2z"/><circle cx="12" cy="20.4" r="1.5"/>',
 'espada-longa':'<path d="M11 1.8h2V14h-2z"/><path d="M5.8 14h12.4v2H5.8z"/><path d="M11 16h2v3.2h-2z"/><circle cx="12" cy="20.6" r="1.5"/>',
 'espada-grande':'<path d="M10.4 1h3.2v13.4h-3.2z"/><path d="M11.4 4h1.2v7h-1.2z" fill="#e9e4d8"/><path d="M4.8 14.4h14.4v2.2H4.8z"/><path d="M11 16.6h2v3h-2z"/><circle cx="12" cy="20.8" r="1.6"/>',
 'rapieira':'<path d="M11.3 1.6h1.4V14h-1.4z"/><path d="M7.6 12.6c2.8-1.6 6-1.6 8.8 0l-.8 1.8c-2.3-1.2-4.9-1.2-7.2 0z"/><path d="M11.3 14h1.4v3.4h-1.4z"/><circle cx="12" cy="19" r="1.4"/>',
 'cimitarra':'<path d="M12.4 1.8c4 3.4 4.8 8.4 2.4 13.2l-2.2-.6c1.6-4.2 1-8-1.4-11z"/><path d="M6.8 14.6h10.4v2H6.8z"/><path d="M11 16.6h2v2.8h-2z"/><circle cx="12" cy="20.4" r="1.4"/>',
 'adaga':'<path d="M11.1 6.4h1.8V14h-1.8z"/><path d="M12 3.4 13 6.4h-2z"/><path d="M7.8 14h8.4v1.8H7.8z"/><path d="M11.1 15.8h1.8v2.8h-1.8z"/><circle cx="12" cy="19.8" r="1.3"/>',
 'machado':'<path d="M11 8.6h2V21h-2z"/><path d="M12 3.2c4.4 0 7.6 2.6 8.2 6.6-2.8-1.4-5.4-1.8-8.2-1.4z"/>',
 'machado-grande':'<path d="M11 9h2v12.4h-2z"/><path d="M12 2.6c4.8 0 8.4 2.8 9 7.2-3-1.6-5.8-2-9-1.6-3.2-.4-6 0-9 1.6.6-4.4 4.2-7.2 9-7.2z"/>',
 'martelo':'<path d="M11 9.6h2V21h-2z"/><path d="M4.8 3.6h14.4v6H4.8z"/><path d="M4.8 3.6h3v6h-3z" fill="#e9e4d8" opacity=".35"/>',
 'maca':'<path d="M11 9.4h2V21h-2z"/><circle cx="12" cy="6.2" r="3.6"/><path d="M12 1.4l1 2.4h-2zM12 11l-1-2.4h2zM7.2 6.2 9.6 5.2v2zM16.8 6.2l-2.4-1v2z"/>',
 'clava':'<path d="M9.8 21.4C9.8 15 10.4 8.6 12 2.6c1.6 6 2.2 12.4 2.2 18.8z"/><circle cx="12" cy="4.4" r="2.2"/>',
 'lanca':'<path d="M11.4 8.6h1.2V22h-1.2z"/><path d="M12 1 14.6 8.6H9.4z"/>',
 'tridente':'<path d="M6.4 1.6h1.8V8H6.4zM11.1 1.6h1.8V8h-1.8zM15.8 1.6h1.8V8h-1.8z"/><path d="M5.8 8h12.4v1.8H5.8z"/><path d="M11.1 9.8h1.8V22h-1.8z"/>',
 'alabarda':'<path d="M11.4 5.6h1.2V22h-1.2z"/><path d="M12 .8l1.4 4.8h-2.8z"/><path d="M12.6 3.4c4 .8 6.4 3.4 6.8 7-2.6-1.2-4.8-1.6-6.8-1.4z"/>',
 'cajado':'<path d="M11.3 5h1.4v17h-1.4z"/><circle cx="12" cy="4" r="2.6"/><circle cx="12" cy="4" r="1.1" fill="#e9e4d8"/>',
 'foice':'<path d="M13.4 2.6c4.6.4 7.8 3.8 8 8.2-3-2.8-6-4-9.4-4.2z"/><path d="M10.8 6.2l2.2 1L8.6 21.4 6 20.4z"/>',
 'arco-curto':'<path d="M7.2 3.2C4.4 8 4.4 16 7.2 20.8l1.8-1C6.6 15.4 6.6 8.6 9 4.2z"/><path d="M8.1 3.4h.7v17.2h-.7z"/><path d="M8.8 11.2 20 11.6v.8L8.8 12.8z"/><path d="M20 11l-2.8 1 2.8 1z"/>',
 'arco-longo':'<path d="M6.6 1.2C3.4 7.2 3.4 16.8 6.6 22.8l1.9-1.1C6 16.4 6 7.6 8.5 2.3z"/><path d="M7.5 1.6h.7v20.8h-.7z"/><path d="M8.2 11.2 20.6 11.6v.8L8.2 12.8z"/><path d="M20.6 11l-2.8 1 2.8 1z"/>',
 'besta':'<path d="M11.3 11h1.4v10.6h-1.4z"/><path d="M2.8 5.6c5.6-1.8 12.8-1.8 18.4 0l-.6 1.9C15.4 5.9 8.6 5.9 3.4 7.5z"/><path d="M11.6 1.6h.8V11h-.8z"/><path d="M12 .4l1.1 2.2H10.9z"/><path d="M9.4 11h5.2v2.4H9.4z"/>',
 'funda':'<path d="M8.2 14.2c1.8 2.8 5.8 2.8 7.6 0l-1.4-1.4c-1.2 1.7-3.6 1.7-4.8 0z"/><path d="M9.5 13.2 4.8 3.6l1.5-.7 4.4 9.5zM14.5 13.2l4.7-8.6-1.5-.7-4.4 8.5z"/><circle cx="12" cy="9.6" r="2"/>',
 'dardo':'<path d="M12 1.4l1.5 6.2H10.5z"/><path d="M11.4 7.6h1.2v8h-1.2z"/><path d="M9.4 15.6 12 13l2.6 2.6v3.8L12 17l-2.6 2.4z"/>',
 'escudo':'<path d="M12 1.8 20 4.2v6.6c0 5.4-3.2 8.8-8 11.2C7.2 19.6 4 16.2 4 10.8V4.2z"/><path d="M11 5h2v12.6h-2zM7.2 9.2h9.6v2H7.2z" fill="#e9e4d8"/>',
 'picareta':'<path d="M11.3 8.6h1.4V22h-1.4z"/><path d="M3.6 4.8C8 2.4 16 2.4 20.4 4.8l-1 2.6C15 5.2 9 5.2 4.6 7.4z"/>',
 'mangual':'<path d="M14.8 13.2l1.9.8-4.9 8-1.9-.8z"/><circle cx="10.4" cy="8" r="3.1"/><path d="M10.4 3.4l.9 2.2H9.5zM10.4 12.6l-.9-2.2h1.8zM5.8 8l2.2-.9v1.8zM15 8l-2.2.9V7.1z"/><path d="M13 10.6l1.2-1.6 1.4 1-1.2 1.6zM15.2 12.6l1.2-1.6 1.4 1-1.2 1.6z"/>',
 'estrela-manha':'<path d="M11.3 10.6h1.4V22h-1.4z"/><circle cx="12" cy="7" r="3.7"/><path d="M12 1.6l1 2.6H11zM12 12.4l-1-2.6h2zM6.6 7l2.6-1v2zM17.4 7l-2.6 1V6zM8.2 3.2l2 1.8-1.4 1.4zM15.8 10.8l-2-1.8 1.4-1.4z"/>',
 // Genéricos (ataques especiais, habilidades e magias manuais).
 'magia':'<path d="M12 1.8 14.1 9.9 22.2 12 14.1 14.1 12 22.2 9.9 14.1 1.8 12 9.9 9.9z"/>',
 'fogo':'<path d="M12.2 1.8c1.2 4 5 6.4 5 11a5.2 5.2 0 1 1-10.4 0c0-2.4 1.6-4.2 2.8-6 .8 1.6 1.2 2.4 1.2 4 .9-2 1.4-5.4 1.4-9z"/>',
 'gelo':'<path d="M11.1 1.8h1.8v20.4h-1.8z"/><path d="M11.1 1.8h1.8v20.4h-1.8z" transform="rotate(60 12 12)"/><path d="M11.1 1.8h1.8v20.4h-1.8z" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="1.7" fill="#e9e4d8"/>',
 'raio':'<path d="M13.2 1.6 5 13.6h5.4L9.2 22.4 19 10h-5.6z"/>',
 'cura':'<path d="M9.8 3h4.4v6.8H21v4.4h-6.8V21H9.8v-6.8H3V9.8h6.8z"/>',
 'veneno':'<path d="M10.2 1.8h3.6v1.8h-3.6z"/><path d="M10.6 3.6h2.8c.6 3 4.2 5.4 4.2 9.6a5.6 5.6 0 1 1-11.2 0c0-4.2 3.6-6.6 4.2-9.6z"/><circle cx="10.4" cy="14.6" r="1.2" fill="#e9e4d8"/><circle cx="13.8" cy="17" r=".9" fill="#e9e4d8"/>',
 'estrela':'<path d="M12 2.4l2.6 6.9 7.3.4-5.7 4.6 1.9 7.1L12 17.2l-6.1 4.2 1.9-7.1L2.1 9.7l7.3-.4z"/>',
 'punho':'<path d="M6.8 12.4C6.8 8 9.2 5.2 12.6 5.2c3.4 0 5.4 3 5.4 6.8v4.6c0 3-2.2 5-5 5h-2.4c-2.2 0-3.8-1.8-3.8-4.2z"/><path d="M6.8 12.4h-1A2.4 2.4 0 0 0 3.4 15c0 2.4 1.4 4 3.4 4.6z"/>',
 'flecha':'<path d="M4.2 19.8 16.6 7.4l1.3 1.3L5.5 21.1z"/><path d="M14.8 3h6.2v6.2L18 6.2h3z" transform="translate(-.6 .4)"/><path d="M3.8 15.2v5h5L6.4 17.6z"/>',
 'caveira':'<path d="M12 2.8a7.5 7.5 0 0 1 7.5 7.5c0 2.6-1.2 4.2-2.7 5.2v3.3a1.7 1.7 0 0 1-1.7 1.7H8.9a1.7 1.7 0 0 1-1.7-1.7v-3.3C5.7 14.5 4.5 12.9 4.5 10.3A7.5 7.5 0 0 1 12 2.8z"/><circle cx="9.3" cy="11" r="1.7" fill="#e9e4d8"/><circle cx="14.7" cy="11" r="1.7" fill="#e9e4d8"/><path d="M12 13.4l1.1 2.2H10.9z" fill="#e9e4d8"/>',
 'folha':'<path d="M19.8 4.2C12.4 4.6 6.4 7.4 5 15c-.6 3.4 1 5.2 3.6 5 7-.6 11.6-7.2 11.2-15.8z"/><path d="M5.4 19.6C8 13.4 12.4 8.8 18 5.6l.8 1.2C13.6 10 9.6 14.2 7.2 20z" fill="#e9e4d8" opacity=".55"/>',
 'generico':'<path d="M11 3h2v11h-2z"/><path d="M6 14h12v2H6z"/><path d="M11 16h2v3h-2z"/><circle cx="12" cy="20.4" r="1.5"/>'};
const WEAPON_ICON_BY_NAME={
 'Espada longa':'espada-longa','Espada curta':'espada-curta',
 'Espada de duas mãos':'espada-grande','Rapieira':'rapieira',
 'Cimitarra':'cimitarra','Adaga':'adaga',
 'Machado grande':'machado-grande','Machado de batalha':'machado',
 'Machadinha':'machado','Martelo de guerra':'martelo',
 'Martelo leve':'martelo','Maça':'maca','Clava':'clava',
 'Foice':'foice','Bordão':'cajado','Cajado':'cajado',
 'Lança':'lanca','Azagaia':'lanca','Pique':'lanca',
 'Tridente':'tridente','Glaive':'alabarda','Alabarda':'alabarda',
 'Arco longo':'arco-longo','Arco curto':'arco-curto',
 'Besta leve':'besta','Besta de mão':'besta','Besta pesada':'besta',
 'Funda':'funda','Dardo':'dardo','Picareta de guerra':'picareta',
 'Mangual':'mangual','Estrela da manhã':'estrela-manha'};
// O campo do ícone mora na própria entrada do catálogo (índice 5).
Object.keys(WEAPONS).forEach(n=>{
  WEAPONS[n][5]=WEAPON_ICON_BY_NAME[n]||'generico'});
const ICON_GALLERY=[
 ['⚔️ Armas',['espada-curta','espada-longa','espada-grande',
  'rapieira','cimitarra','adaga','machado','machado-grande',
  'martelo','maca','clava','lanca','tridente','alabarda','cajado',
  'foice','arco-curto','arco-longo','besta','funda','dardo',
  'escudo','picareta','mangual','estrela-manha']],
 ['✨ Genéricos',['magia','fogo','gelo','raio','cura','veneno',
  'estrela','punho','flecha','caveira','folha','generico']]];
function iconSvg(key,size){
  const inner=ICON_SVGS[key];if(!inner)return '';
  const s=size||18;
  return `<svg class="wicon" viewBox="0 0 24 24" width="${s}" height="${s}" fill="#5a2d20" aria-hidden="true" style="vertical-align:-3px;flex:none">${inner}</svg>`}
function weaponIconKey(name){return WEAPON_ICON_BY_NAME[name]
  ||(WEAPONS[name]&&WEAPONS[name][5])||''}
function weaponIconHtml(name){const k=weaponIconKey(name);
  return k?iconSvg(k):''}
// Ícone de um ataque: o gravado nele (a.icon) ou o da arma dele.
function iconHtmlForAttack(a){
  if(!a)return '⚔️';
  if(a.icon&&ICON_SVGS[a.icon])return iconSvg(a.icon);
  const k=a.weaponRef?weaponIconKey(a.weaponRef):'';
  return k?iconSvg(k):'⚔️'}
// Galeria de ícones pro <select> do ataque (armas + genéricos).
function iconOptionsHtml(a){
  const cur=(a&&a.icon)||'';
  let h=`<option value="" ${!cur?'selected':''}>automático (o da arma)</option>`;
  ICON_GALLERY.forEach(([g,keys])=>{
    h+=`<optgroup label="${esc(g)}">`+keys.map(k=>
      `<option value="${k}" ${cur===k?'selected':''}>${esc(k)}</option>`)
      .join('')+'</optgroup>'});
  return h}
const ARMORS={'Sem armadura':{base:10,dex:'full'},'Couro':{base:11,dex:'full'},
 'Couro batido':{base:12,dex:'full'},'Camisão de malha':{base:13,dex:'cap2'},
 'Brunea':{base:14,dex:'cap2'},'Peitoral':{base:14,dex:'cap2'},
 'Meia-armadura':{base:15,dex:'cap2'},'Cota de malha':{base:16,dex:'none'},
 'Armadura completa':{base:18,dex:'none'}};
const CLASS_EQUIPMENT={
 guerreiro:{weapons:['Espada longa','Machado grande','Arco longo'],armor:['Cota de malha','Couro batido'],shield:true,pack:'Pacote de explorador'},
 barbaro:{weapons:['Machado grande','Espada longa','Machadinha'],armor:['Sem armadura','Couro'],shield:false,pack:'Pacote de explorador + 4 azagaias'},
 paladino:{weapons:['Espada longa','Maça','Azagaia'],armor:['Cota de malha','Brunea'],shield:true,pack:'Pacote de sacerdote + símbolo sagrado'},
 patrulheiro:{weapons:['Arco longo','Espada curta','Besta leve'],armor:['Couro batido','Brunea'],shield:false,pack:'Pacote de explorador'},
 ladino:{weapons:['Rapieira','Espada curta','Arco curto'],armor:['Couro'],shield:false,pack:'Pacote de assaltante + ferramentas de ladrão'},
 monge:{weapons:['Espada curta','Bordão','Adaga'],armor:['Sem armadura'],shield:false,pack:'Pacote de explorador + 10 dardos'},
 mago:{weapons:['Cajado','Adaga','Besta leve'],armor:['Sem armadura'],shield:false,pack:'Pacote de erudito + grimório'},
 feiticeiro:{weapons:['Besta leve','Adaga','Bordão'],armor:['Sem armadura'],shield:false,pack:'Pacote de explorador + foco arcano'},
 bruxo:{weapons:['Besta leve','Adaga','Bordão'],armor:['Couro'],shield:false,pack:'Pacote de erudito + foco arcano'},
 clerigo:{weapons:['Maça','Espada longa','Besta leve'],armor:['Brunea','Cota de malha','Couro'],shield:true,pack:'Pacote de sacerdote + símbolo sagrado'},
 druida:{weapons:['Cimitarra','Bordão','Funda'],armor:['Couro'],shield:true,pack:'Pacote de explorador + foco druídico'},
 bardo:{weapons:['Rapieira','Espada longa','Besta leve'],armor:['Couro'],shield:false,pack:'Pacote de artista + instrumento musical'}};
// CORREÇÃO FINAL 1 (29/12/2026): moedas do pacote de equipamento
// inicial da classe (LdJ, "Riqueza inicial" por classe). O dado é
// substituído pela MÉDIA do total (2,5 por dado), arredondada no
// fim: ex. 5d4×10 -> 125 po; 5d4 do Monge -> 13 po.
// mult 10 = "×10 po" da tabela; o Monge é 5d4 po SEM o ×10 (mult 1).
// O antecedente, quando escolhido, SOMA as moedas dele por cima
// (built.coins.po já nasce com as do antecedente — ver abaixo).
const CLASS_STARTING_GOLD={barbaro:[2,10],bardo:[5,10],
 bruxo:[4,10],clerigo:[5,10],druida:[2,10],feiticeiro:[3,10],
 guerreiro:[5,10],ladino:[4,10],mago:[4,10],monge:[5,1],
 paladino:[5,10],patrulheiro:[5,10]};
function classStartingGoldPo(clsKey){
  const g=CLASS_STARTING_GOLD[clsKey];if(!g)return 0;
  return Math.round(g[0]*2.5*g[1])}
const STANDARD_ARRAY=[15,14,13,12,10,8];
const POINT_BUY_COST={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9};
function pointBuyCost(attrs){return ATTRS.reduce((n,a)=>
  n+(POINT_BUY_COST[attrs[a]]!==undefined?POINT_BUY_COST[attrs[a]]:99),0)}
function rollAttrSet(rng){rng=rng||Math.random;
  return Array.from({length:6},()=>{const dice=Array.from({length:4},
    ()=>1+Math.floor(rng()*6)).sort((a,b)=>b-a);
    return{value:dice[0]+dice[1]+dice[2],dice}})}
function classCantripsKnown(clsKey,level){
  const lv=Math.max(1,Math.min(20,level||1));
  const table={bardo:[2,2,2,3,3,3,3,3,3,4],clerigo:[3,3,3,4,4,4,4,4,4,5],
    druida:[2,2,2,3,3,3,3,3,3,4],feiticeiro:[4,4,4,5,5,5,5,5,5,6],
    mago:[3,3,3,4,4,4,4,4,4,5],bruxo:[2,2,2,3,3,3,3,3,3,4]};
  const row=table[clsKey];if(!row)return 0;
  return row[Math.min(9,Math.floor((lv-1)/2))]===undefined
    ?row[row.length-1]:row[Math.min(9,lv>=10?9:lv>=4?3:0)]}
function maxSpellLevelFor(clsKey,level,subKey){
  const t=CLASS_TEMPLATES[clsKey];
  const kind=casterKindFor(clsKey,subKey||'');
  if(!t||!kind)return 0;
  if(kind==='pact')return WARLOCK_PACT[Math.min(20,level)-1][1];
  const slots=classSpellSlots(kind,level);
  return Math.max(0,...Object.keys(slots).filter(k=>slots[k].total>0).map(Number))}
function classSpellsToChoose(clsKey,level,castMod,subKey){
  const t=CLASS_TEMPLATES[clsKey];
  if(!t||!casterKindFor(clsKey,subKey))return 0;
  const lv=Math.max(1,Math.min(20,level||1));
  if(clsKey==='bardo')return [4,5,6,7,8,9,10,11,12,14,15,15,16,18,19,19,20,22,22,22][lv-1];
  if(clsKey==='feiticeiro')return [2,3,4,5,6,7,8,9,10,11,12,12,13,13,14,14,15,15,15,15][lv-1];
  if(clsKey==='bruxo')return [2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15][lv-1];
  if(clsKey==='patrulheiro')return lv<2?0:[0,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11][lv-1];
  if(clsKey==='paladino')return lv<2?0:Math.max(1,Math.floor(lv/2)+(castMod||0));
  return Math.max(1,lv+(castMod||0))} // clérigo/druida/mago: preparadas
function spellChooseLabel(clsKey){
  return ['clerigo','druida','mago','paladino'].includes(clsKey)
    ?'magias preparadas':'magias conhecidas'}
function raceBonusTotal(race){return Object.values(race.bonus||{})
  .reduce((n,v)=>n+v,0)+(race.bonusChoice||0)}
function finalAttrsFor(w){
  const race=RACES[w.raceKey],out={};
  ATTRS.forEach(a=>{let b=0;
    if(w.bonusMode==='flex')b=w.flexBonus[a]||0;
    else if(w.bonusMode==='flex21')
      b=(w.flex21&&w.flex21.plus2===a?2:0)+(w.flex21&&w.flex21.plus1===a?1:0);
    else b=(race.bonus[a]||0)+(w.bonusChoiceAttrs.includes(a)?1:0);
    out[a]=Math.min(20,(w.baseAttrs[a]||10)+b)});
  // Aumento de atributo/talento dos níveis já alcançados na criação.
  asiLevelsFor(w.clsKey).filter(l=>l<=(w.level||1)).forEach(l=>{
    const ch=w.asiChoices&&w.asiChoices[l];
    Object.entries(asiAttrBonus(ch)).forEach(([a,v])=>
      out[a]=Math.min(20,out[a]+v))});
  return out}
function wizAsiList(w){
  return asiLevelsFor(w.clsKey).filter(l=>l<=(w.level||1))
    .map(l=>(w.asiChoices||{})[l]).filter(Boolean)}
// ---------- Antecedentes D&D 5e (backgrounds) ----------
// Benefícios estruturados (2 perícias, ferramentas/idiomas com escolha
// quando a regra manda, equipamento, moedas e característica resumida
// com palavras próprias). O antecedente é OPCIONAL: ficha antiga ou
// criada em branco sem ele continua válida (c.background ausente/null).
// Fonte única na ficha: c.background {key,skills,tools,languages,
// equipment,coins,feature,traitsText,inventoryText} — o texto gerado
// também entra em traits/inventory p/ leitura rápida, e é esse texto
// exato que a troca posterior remove (edição manual em outras linhas
// fica). skillChoices.background acompanha (a migração em js/01
// preserva), mas quem manda é c.background.skills. No multiplayer o
// mestre NÃO confia no objeto enviado: validateBackgroundPatch e a
// criação (js/06) recalculam tudo da chave + escolhas.
const BG_LANGUAGES=['Anão','Élfico','Gigante','Gnômico','Goblin',
 'Halfling','Orc','Abissal','Celestial','Dracônico','Infernal',
 'Primordial','Silvano','Subterrâneo'];
const BG_ARTISAN_TOOLS=['Ferramentas de alquimista',
 'Ferramentas de cervejeiro','Ferramentas de calígrafo',
 'Ferramentas de carpinteiro','Ferramentas de cartógrafo',
 'Ferramentas de coureiro','Ferramentas de entalhador',
 'Ferramentas de ferreiro','Ferramentas de joalheiro',
 'Ferramentas de oleiro','Ferramentas de pedreiro',
 'Ferramentas de pintor','Ferramentas de sapateiro',
 'Ferramentas de soprador de vidro','Ferramentas de tecelão',
 'Ferramentas de tintureiro'];
const BG_GAMING_SETS=['Conjunto de dados','Baralho de cartas',
 'Xadrez do dragão','Três dragões'];
const BG_INSTRUMENTS=['Alaúde','Flauta','Tambor','Lira',
 'Gaita de foles','Trombeta','Viola','Dulcimer','Charamela','Corneta'];
const BG_OTHER_TOOLS=['Ferramentas de ladrão','Kit de disfarce',
 'Kit de falsificação','Kit de herbalismo','Ferramentas de navegador',
 'Kit de envenenador','Veículos terrestres','Veículos aquáticos'];
const BG_ALL_TOOLS=[...BG_ARTISAN_TOOLS,...BG_GAMING_SETS,
 ...BG_INSTRUMENTS,...BG_OTHER_TOOLS];
const BG_TOOL_OPTIONS={artesao:BG_ARTISAN_TOOLS,jogo:BG_GAMING_SETS,
 instrumento:BG_INSTRUMENTS,qualquer:BG_ALL_TOOLS};
// Ferramenta fixa que a classe já concede (p/ detectar duplicidade).
// Bardo (3 instrumentos) e Monge (artesão/instrumento) escolhem sem
// registro estruturado: duplicidade com eles é conferida na mão.
const BG_CLASS_FIXED_TOOLS={ladino:['Ferramentas de ladrão'],
 druida:['Kit de herbalismo']};
const BACKGROUNDS={
 acolito:{name:'Acólito',
  desc:'Serviu num templo e conhece os ritos da fé.',
  skills:['intuicao','religiao'],tools:[],languages:2,
  equipment:['Símbolo sagrado','Livro de preces','5 varetas de incenso',
   'Vestes cerimoniais','Roupas comuns'],
  coins:15,
  feature:['Abrigo dos Fiéis','Templos da sua fé oferecem pouso e '
   +'ajuda modesta a você e aos companheiros, e sacerdotes da mesma '
   +'religião tendem a cooperar.']},
 'artesao-guilda':{name:'Artesão de Guilda',
  desc:'Mestre de um ofício, membro de uma guilda de artesãos.',
  skills:['intuicao','persuasao'],
  tools:[{choice:'artesao',label:'Ferramenta de artesão'}],languages:1,
  equipment:['{ferramenta1}','Carta de apresentação da guilda',
   'Roupas de viajante'],
  coins:15,
  feature:['Membro da Guilda','A guilda oferece hospedagem, contatos '
   +'do ofício e ajuda política nas cidades onde atua.']},
 artista:{name:'Artista',
  desc:'Viveu de palco em palco, entretendo plateias.',
  skills:['acrobacia','atuacao'],
  tools:[{fixed:'Kit de disfarce'},
   {choice:'instrumento',label:'Instrumento musical'}],languages:0,
  equipment:['{ferramenta2}','Lembrança de um admirador',
   'Fantasia de apresentação'],
  coins:15,
  feature:['Demanda Popular','Sempre encontra lugar para se '
   +'apresentar e, em troca, recebe pouso e comida modestos.']},
 gladiador:{name:'Gladiador',variantOf:'artista',
  desc:'Variante do Artista: lutava em arenas por aplausos e prêmio.',
  skills:['acrobacia','atuacao'],
  tools:[{fixed:'Kit de disfarce'},
   {choice:'instrumento',label:'Instrumento musical'}],languages:0,
  equipment:['Arma incomum de arena','Lembrança de um admirador',
   'Fantasia de apresentação'],
  coins:15,
  feature:['Demanda Popular','Sempre encontra arena ou palco para se '
   +'apresentar e, em troca, recebe pouso e comida modestos.']},
 charlatao:{name:'Charlatão',
  desc:'Golpista de lábia afiada e identidade sempre trocável.',
  skills:['enganacao','prestidigitacao'],
  tools:[{fixed:'Kit de disfarce'},{fixed:'Kit de falsificação'}],
  languages:0,
  equipment:['Roupas finas','Kit de disfarce',
   'Utensílios de golpe (cartas marcadas, dados viciados ou similar)'],
  coins:15,
  feature:['Identidade Falsa','Mantém uma segunda identidade pronta, '
   +'com documentos e disfarce convincentes.']},
 criminoso:{name:'Criminoso',
  desc:'Viveu à margem da lei, com contatos no submundo.',
  skills:['enganacao','furtividade'],
  tools:[{choice:'jogo',label:'Conjunto de jogo'},
   {fixed:'Ferramentas de ladrão'}],languages:0,
  equipment:['Pé de cabra','Roupas comuns escuras com capuz'],
  coins:15,
  feature:['Contato Criminal','Tem um contato confiável que repassa '
   +'recados e informações no meio criminoso.']},
 espiao:{name:'Espião',variantOf:'criminoso',
  desc:'Variante do Criminoso: coletava segredos para quem pagasse.',
  skills:['enganacao','furtividade'],
  tools:[{choice:'jogo',label:'Conjunto de jogo'},
   {fixed:'Ferramentas de ladrão'}],languages:0,
  equipment:['Pé de cabra','Roupas comuns escuras com capuz'],
  coins:15,
  feature:['Contato Criminal','Tem um contato confiável que repassa '
   +'recados e informações no meio criminoso.']},
 eremita:{name:'Eremita',
  desc:'Anos de isolamento em busca de uma verdade maior.',
  skills:['medicina','religiao'],
  tools:[{fixed:'Kit de herbalismo'}],languages:1,
  equipment:['Estojo com anotações do retiro','Cobertor de inverno',
   'Roupas comuns','Kit de herbalismo'],
  coins:5,
  feature:['Descoberta','O isolamento revelou um segredo importante '
   +'sobre o mundo, a definir com o mestre.']},
 forasteiro:{name:'Forasteiro',
  desc:'Criado longe da civilização, lê a natureza como um livro.',
  skills:['atletismo','sobrevivencia'],
  tools:[{choice:'instrumento',label:'Instrumento musical'}],languages:1,
  equipment:['Bordão de viagem','Armadilha de caça',
   'Troféu de animal caçado','Roupas de viajante'],
  coins:10,
  feature:['Andarilho','Lembra mapas e geografia dos lugares por '
   +'onde passou e encontra comida e água para o grupo em terreno '
   +'natural.']},
 'heroi-do-povo':{name:'Herói do Povo',
  desc:'Gente simples que se levantou contra uma injustiça.',
  skills:['adestrar-animais','sobrevivencia'],
  tools:[{choice:'artesao',label:'Ferramenta de artesão'},
   {fixed:'Veículos terrestres'}],languages:0,
  equipment:['{ferramenta1}','Pá','Panela de ferro','Roupas comuns'],
  coins:10,
  feature:['Hospitalidade Rústica','Pessoas comuns oferecem abrigo e '
   +'esconderijo, e o tratam como um dos seus.']},
 marinheiro:{name:'Marinheiro',
  desc:'Anos de convés, velas e tempestades.',
  skills:['atletismo','percepcao'],
  tools:[{fixed:'Ferramentas de navegador'},
   {fixed:'Veículos aquáticos'}],languages:0,
  equipment:['Cassetete de bordo','15 m de corda de seda',
   'Amuleto da sorte','Roupas comuns'],
  coins:10,
  feature:['Passagem de Navio','Consegue transporte gratuito em '
   +'navios para você e o grupo, ajudando a tripulação na viagem.']},
 pirata:{name:'Pirata',variantOf:'marinheiro',
  desc:'Variante do Marinheiro: saqueava navios sob bandeira negra.',
  skills:['atletismo','percepcao'],
  tools:[{fixed:'Ferramentas de navegador'},
   {fixed:'Veículos aquáticos'}],languages:0,
  equipment:['Cassetete de bordo','15 m de corda de seda',
   'Amuleto da sorte','Roupas comuns'],
  coins:10,
  feature:['Má Reputação','Gente comum evita confrontá-lo e tolera '
   +'pequenos delitos por medo da sua fama.']},
 nobre:{name:'Nobre',
  desc:'Nascido em berço de privilégio, título e etiqueta.',
  skills:['historia','persuasao'],
  tools:[{choice:'jogo',label:'Conjunto de jogo'}],languages:1,
  equipment:['Roupas finas','Anel de sinete',
   'Pergaminho de linhagem'],
  coins:25,
  feature:['Posição de Privilégio','A nobreza local o recebe e a '
   +'população o trata com deferência; consegue audiência com '
   +'autoridades.']},
 cavaleiro:{name:'Cavaleiro',variantOf:'nobre',
  desc:'Variante do Nobre: título conquistado a serviço de um senhor.',
  skills:['historia','persuasao'],
  tools:[{choice:'jogo',label:'Conjunto de jogo'}],languages:1,
  equipment:['Roupas finas','Anel de sinete',
   'Pergaminho de linhagem'],
  coins:25,
  feature:['Comitiva','Três serviçais leais acompanham e ajudam nas '
   +'tarefas do dia a dia (não lutam por você).']},
 orfao:{name:'Órfão',
  desc:'Sobreviveu nas ruas desde criança, esperto e invisível.',
  skills:['prestidigitacao','furtividade'],
  tools:[{fixed:'Kit de disfarce'},{fixed:'Ferramentas de ladrão'}],
  languages:0,
  equipment:['Faca pequena','Mapa da cidade onde cresceu',
   'Rato de estimação','Lembrança dos pais','Roupas comuns'],
  coins:10,
  feature:['Segredos da Cidade','Conhece atalhos e passagens '
   +'escondidas e se move pela cidade mais rápido que o normal.']},
 sabio:{name:'Sábio',
  desc:'Anos de biblioteca, pesquisa e perguntas sem fim.',
  skills:['arcanismo','historia'],tools:[],languages:2,
  equipment:['Frasco de tinta','Pena','Faca pequena',
   'Carta de um colega de estudos','Roupas comuns'],
  coins:10,
  feature:['Pesquisador','Quando não sabe algo, sabe onde ou com '
   +'quem descobrir a informação.']},
 soldado:{name:'Soldado',
  desc:'Serviu em exército ou milícia e conhece a vida de caserna.',
  skills:['atletismo','intimidacao'],
  tools:[{choice:'jogo',label:'Conjunto de jogo'},
   {fixed:'Veículos terrestres'}],languages:0,
  equipment:['Insígnia de patente','Troféu de batalha',
   '{ferramenta1}','Roupas comuns'],
  coins:10,
  feature:['Patente Militar','Soldados da sua antiga força o '
   +'reconhecem e ajudam; consegue acesso a acampamentos e '
   +'fortalezas aliados.']}};
const BACKGROUND_ORDER=Object.keys(BACKGROUNDS);
const backgroundOf=key=>BACKGROUNDS[key]||null;
// Idiomas nomeados num texto tipo "Comum, Élfico + 1 idioma".
function parseLanguageList(text){
  return String(text||'').replace(/\s+ou\s+/gi,',').split(',')
   .map(s=>s.replace(/\+.*$/,'').trim())
   .filter(s=>s&&!/idioma/i.test(s)&&s.length<=30)}
function raceLanguages(raceKey){
  const r=(typeof RACES!=='undefined')?RACES[raceKey]:null;
  return r?parseLanguageList(r.languages):[]}
function raceFixedSkills(raceKey){
  const rb=(typeof RACE_SKILL_BONUS!=='undefined')
    ?RACE_SKILL_BONUS[raceKey]:null;
  if(rb&&Array.isArray(rb.skills))return[...rb.skills];
  const r=(typeof RACES!=='undefined')?RACES[raceKey]:null;
  return r&&Array.isArray(r.skills)?[...r.skills]:[]}
function raceLanguagesOfChar(c){
  const langs=raceLanguages(raceKeyOfChar(c));
  if(langs.length)return langs;
  const line=String((c&&c.traits)||'').split('\n')
    .find(l=>/^Idiomas:/.test(l));
  return line?parseLanguageList(line.replace(/^Idiomas:\s*/,'')):[]}
// Resolve os benefícios de um antecedente contra o que o personagem já
// tem. Regra oficial de duplicidade: perícia/ferramenta/idioma que já
// é proficiente vira escolha de outra(o) do mesmo tipo — nunca soma
// proficiência em dobro nem consome a vaga à toa.
// choices: {skills:[substitutas], tools:[por vaga de escolha, na
// ordem], languages:[...]}. ctx: {existingSkills, existingTools,
// existingLanguages}. Não muta nada; complete=false lista o que falta.
function resolveBackground(key,choices,ctx){
  const bg=BACKGROUNDS[key];if(!bg)return null;
  choices=choices||{};ctx=ctx||{};
  const existingSkills=new Set(ctx.existingSkills||[]);
  const skills=[],duplicateSkills=[];
  bg.skills.forEach(k=>{
    if(existingSkills.has(k)||skills.includes(k))duplicateSkills.push(k);
    else skills.push(k)});
  const substituteSkills=[];
  (Array.isArray(choices.skills)?choices.skills:[]).forEach(k=>{
    if(substituteSkills.length>=duplicateSkills.length)return;
    if(skillByKey(k)&&!existingSkills.has(k)&&!bg.skills.includes(k)
       &&!substituteSkills.includes(k)){
      substituteSkills.push(k);skills.push(k)}});
  const missingSkills=duplicateSkills.length-substituteSkills.length;
  // Ferramentas: vaga fixa duplicada vira vaga de escolha (substituta).
  const existingTools=new Set(ctx.existingTools||[]);
  const fixedTools=[],rawSlots=[];
  (bg.tools||[]).forEach(g=>{
    if(g.fixed){
      if(existingTools.has(g.fixed)||fixedTools.includes(g.fixed))
        rawSlots.push({label:'Ferramenta substituta (você já tem '
          +g.fixed+')',options:BG_ALL_TOOLS,substituteFor:g.fixed});
      else{fixedTools.push(g.fixed);
        rawSlots.push({label:g.fixed,fixed:g.fixed})}}
    else rawSlots.push({label:g.label||'Ferramenta à escolha',
      options:BG_TOOL_OPTIONS[g.choice]||BG_ALL_TOOLS})});
  const chosenIn=Array.isArray(choices.tools)?choices.tools:[];
  const toolSlots=[];let choiceIdx=0;
  const takenTools=new Set([...existingTools,...fixedTools]);
  rawSlots.forEach(slot=>{
    if(slot.fixed){toolSlots.push({...slot,chosen:slot.fixed});return}
    const cand=chosenIn[choiceIdx++];
    const options=slot.options.filter(o=>!takenTools.has(o));
    const chosen=(typeof cand==='string'&&options.includes(cand))
      ?cand:'';
    if(chosen)takenTools.add(chosen);
    toolSlots.push({label:slot.label,options,chosen,
      substituteFor:slot.substituteFor||''})});
  const tools=toolSlots.map(s=>s.chosen).filter(Boolean);
  const missingTools=toolSlots.filter(s=>!s.fixed&&!s.chosen).length;
  // Idiomas: escolha sem repetir os que a raça já dá.
  const existingLanguages=new Set(ctx.existingLanguages||[]);
  const languageOptions=BG_LANGUAGES
    .filter(l=>!existingLanguages.has(l));
  const languages=[];
  (Array.isArray(choices.languages)?choices.languages:[]).forEach(l=>{
    if(languages.length>=(bg.languages||0))return;
    if(languageOptions.includes(l)&&!languages.includes(l))
      languages.push(l)});
  const missingLanguages=(bg.languages||0)-languages.length;
  const equipment=(bg.equipment||[]).map(item=>
    item.replace(/\{ferramenta(\d?)\}/g,(m,n)=>
      tools[(n?+n:1)-1]||'ferramenta escolhida'));
  const errors=[];
  if(missingSkills)errors.push('escolha '+missingSkills
    +' perícia(s) substituta(s) — '
    +duplicateSkills.map(skillNameOf).join(', ')
    +' já vem da classe/raça');
  if(missingTools)errors.push('escolha '+missingTools
    +' ferramenta(s) do antecedente');
  if(missingLanguages)errors.push('escolha '+missingLanguages
    +' idioma(s) do antecedente');
  return{key,name:bg.name,skills,duplicateSkills,substituteSkills,
    existingSkills:[...existingSkills],
    missingSkills,tools,toolSlots,missingTools,languages,
    languageOptions,missingLanguages,equipment,
    coins:bg.coins||0,feature:bg.feature,
    complete:!errors.length,errors}}
function backgroundTraitsText(res){
  const lines=['Antecedente: '+res.name+' — '+res.feature[0]+': '
    +res.feature[1]];
  if(res.languages.length)
    lines.push('Idiomas do antecedente: '+res.languages.join(', '));
  if(res.tools.length)
    lines.push('Ferramentas do antecedente: '+res.tools.join(', '));
  return lines.join('\n')}
function backgroundInventoryText(res){
  return 'Antecedente ('+res.name+'): '+res.equipment.join(', ')
    +(res.coins?' · bolsa com '+res.coins+' po':'')}
// Antecedente guardado na ficha (null = nenhum/ficha antiga).
function storedBackground(c){
  const b=c&&c.background;
  if(!b||typeof b!=='object'||!BACKGROUNDS[b.key])return null;
  const strList=v=>Array.isArray(v)
    ?v.filter(x=>typeof x==='string'&&x).slice(0,20):[];
  return{key:b.key,name:BACKGROUNDS[b.key].name,
    skills:strList(b.skills).filter(k=>skillByKey(k)),
    substituteSkills:strList(b.substituteSkills)
      .filter(k=>skillByKey(k)),
    tools:strList(b.tools),languages:strList(b.languages),
    equipment:strList(b.equipment),
    coinsPo:Math.max(0,Math.round(+((b.coins||{}).po)||0)),
    feature:BACKGROUNDS[b.key].feature,
    traitsText:typeof b.traitsText==='string'?b.traitsText:'',
    inventoryText:typeof b.inventoryText==='string'
      ?b.inventoryText:''}}
const backgroundSkillKeys=c=>{
  const b=storedBackground(c);return b?b.skills:[]};
function stripBackgroundLines(text,old,kind){
  let out=String(text||'');
  const exact=kind==='traits'?old.traitsText:old.inventoryText;
  if(exact&&out.includes(exact))out=out.replace(exact,'');
  else out=out.split('\n').filter(line=>{
    if(kind==='traits')
      return !line.startsWith('Antecedente: '+old.name+' — ')
        &&!/^(Idiomas|Ferramentas) do antecedente:/.test(line);
    return !line.startsWith('Antecedente ('+old.name+'):')}).join('\n');
  return out.replace(/\n{3,}/g,'\n\n').replace(/^\n+|\n+$/g,'')}
// Troca/aplica/remove o antecedente de uma ficha existente,
// recalculando os benefícios: sai o do antigo (perícias só dele,
// texto gerado, moedas da bolsa sem deixar o saldo negativo), entra o
// do novo. Escolha manual fora do antecedente (perícia marcada pelo
// mestre, linhas editadas de traits/inventário, itens) não é apagada.
// key ''/null remove. Escolha incompleta NÃO muta a ficha e devolve
// {ok:false,errors,resolved} p/ a UI pedir o que falta.
function applyBackgroundToChar(c,key,choices){
  if(!c||typeof c!=='object')
    return{ok:false,errors:['ficha inválida']};
  if(key&&!BACKGROUNDS[key])
    return{ok:false,errors:['antecedente desconhecido']};
  const old=storedBackground(c);
  const otherSources=new Set([
    ...(((c.skillChoices||{}).class)||[]),
    ...(((c.skillChoices||{}).race)||[]),
    ...raceFixedSkills(raceKeyOfChar(c)),
    ...((c.choices&&c.choices.loreSkills)||[])]);
  const profAfterRemoval=SKILLS.map(s=>s[0]).filter(k=>
    skillProfLevel(c,k)>=1
    &&!(old&&old.skills.includes(k)&&!otherSources.has(k)));
  let res=null;
  if(key){
    res=resolveBackground(key,choices,{
      existingSkills:profAfterRemoval,
      existingTools:BG_CLASS_FIXED_TOOLS[classKeyOfChar(c)]||[],
      existingLanguages:raceLanguagesOfChar(c)});
    if(!res.complete)return{ok:false,errors:res.errors,resolved:res}}
  if(!c.skills||typeof c.skills!=='object')c.skills={};
  if(!c.coins||typeof c.coins!=='object')
    c.coins={po:0,pp:0,pc:0};
  const removedSkills=[];
  if(old){
    old.skills.forEach(k=>{
      if(!otherSources.has(k)&&skillProfLevel(c,k)>=1){
        c.skills[k]=0;removedSkills.push(k)}});
    c.traits=stripBackgroundLines(c.traits,old,'traits');
    c.inventory=stripBackgroundLines(c.inventory,old,'inventory');
    c.coins.po=Math.max(0,(+c.coins.po||0)-old.coinsPo)}
  if(!key){
    c.background=null;
    if(c.skillChoices&&typeof c.skillChoices==='object')
      c.skillChoices={class:c.skillChoices.class||[],
        race:c.skillChoices.race||[],background:[]};
    c.features=featuresForChar(c).map(f=>f.name);
    return{ok:true,background:null,removed:old,removedSkills}}
  res.skills.forEach(k=>{if(skillProfLevel(c,k)<1)c.skills[k]=1});
  const traitsText=backgroundTraitsText(res);
  const inventoryText=backgroundInventoryText(res);
  c.traits=(c.traits?c.traits.replace(/\n+$/,'')+'\n':'')+traitsText;
  c.inventory=(c.inventory?c.inventory.replace(/\n+$/,'')+'\n':'')
    +inventoryText;
  c.coins.po=(+c.coins.po||0)+res.coins;
  c.background={key,name:res.name,skills:res.skills,
    substituteSkills:res.substituteSkills,
    duplicateSkills:res.duplicateSkills,tools:res.tools,
    languages:res.languages,equipment:res.equipment,
    coins:{po:res.coins},
    feature:{name:res.feature[0],desc:res.feature[1]},
    traitsText,inventoryText};
  if(c.skillChoices&&typeof c.skillChoices==='object')
    c.skillChoices={class:c.skillChoices.class||[],
      race:c.skillChoices.race||[],background:res.skills};
  c.features=featuresForChar(c).map(f=>f.name);
  return{ok:true,background:c.background,resolved:res,removedSkills}}
// ----- Antecedente vindo de jogador: só chave + escolhas valem -----
// Extrai as ESCOLHAS de um background enviado (substitutas,
// ferramentas das vagas de escolha na ordem, idiomas). Benefício
// pronto (skills/equipment/coins/textos) é ignorado de propósito:
// quem recalcula é resolveBackground/applyBackgroundToChar no mestre.
function backgroundChoicesFromSent(sent,existingTools){
  const bg=sent&&BACKGROUNDS[sent.key];if(!bg)return null;
  const toolsSent=(Array.isArray(sent.tools)?sent.tools:[])
    .filter(x=>typeof x==='string');
  const existing=new Set(existingTools||[]),fixedSeen=[];
  const choiceTools=[];let ptr=0;
  (bg.tools||[]).forEach(g=>{
    if(g.fixed&&!existing.has(g.fixed)&&!fixedSeen.includes(g.fixed)){
      fixedSeen.push(g.fixed);
      if(toolsSent[ptr]===g.fixed)ptr++} // pula a fixa enviada
    else if(ptr<toolsSent.length)choiceTools.push(toolsSent[ptr++])});
  return{skills:(Array.isArray(sent.substituteSkills)
      ?sent.substituteSkills:[]).filter(k=>skillByKey(k)),
    tools:choiceTools,
    languages:(Array.isArray(sent.languages)?sent.languages:[])
      .filter(x=>typeof x==='string')}}
// Perícias que o enviado ALEGou serem do antecedente e são plausíveis
// (fixa da tabela ou substituta registrada), máx. 2. Serve p/ não
// consumir vaga da classe na limpeza; a verdade final é o resolve.
function backgroundCandidateSkills(sent){
  const bg=sent&&BACKGROUNDS[sent.key];if(!bg)return[];
  const allowed=new Set([...bg.skills,
    ...(Array.isArray(sent.substituteSkills)?sent.substituteSkills:[])
      .filter(k=>skillByKey(k))]);
  const out=[];
  (Array.isArray(sent.skills)?sent.skills:[]).forEach(k=>{
    if(allowed.has(k)&&!out.includes(k)&&out.length<2)out.push(k)});
  return out}
// Whitelist validada do patch de antecedente (chamada pelo
// sanitizeCharPatch do js/01 no cliente do mestre). Devolve os campos
// derivados p/ aplicar na ficha, ou null mantendo o antecedente atual
// (desconhecido/forjado/incompleto, com aviso). sent=null remove.
function validateBackgroundPatch(c,sent,warnings){
  warnings=warnings||[];
  if(!c||typeof c!=='object')return null;
  let key=null,choices={};
  if(sent===null)key=null;
  else if(sent&&typeof sent==='object'&&BACKGROUNDS[sent.key]){
    key=sent.key;
    choices=backgroundChoicesFromSent(sent,
      BG_CLASS_FIXED_TOOLS[classKeyOfChar(c)]||[])}
  else{warnings.push('antecedente recusado — desconhecido ou '
    +'forjado; mantido o atual');return null}
  let clone;
  try{clone=JSON.parse(JSON.stringify(c))}catch(e){return null}
  const r=applyBackgroundToChar(clone,key,choices);
  if(!r.ok){warnings.push('antecedente recusado — escolha '
    +'incompleta ('+(r.errors||[]).join(' · ')
    +'); mantido o atual');return null}
  // Avisa se o enviado trazia benefício diferente do recalculado
  // (forja limpa em silêncio vira aviso no chat do mestre).
  if(key&&sent&&typeof sent==='object'){
    const sameList=(a,b)=>JSON.stringify([...(a||[])].sort())
      ===JSON.stringify([...(b||[])].sort());
    const forged=!sameList(sent.skills,clone.background.skills)
      ||!sameList(sent.tools,clone.background.tools)
      ||!sameList(sent.languages,clone.background.languages)
      ||!sameList(sent.equipment,clone.background.equipment)
      ||Math.round(+((sent.coins||{}).po)||0)
        !==clone.background.coins.po;
    if(forged)warnings.push('benefícios do antecedente '
      +clone.background.name+' recalculados pela regra '
      +'(o enviado era diferente)')}
  const out={background:clone.background,skills:clone.skills,
    traits:clone.traits,inventory:clone.inventory,
    coins:clone.coins,features:clone.features};
  if(clone.skillChoices)out.skillChoices=clone.skillChoices;
  return out}
function buildGuidedChar(o){
  const race=RACES[o.raceKey],t=CLASS_TEMPLATES[o.clsKey];
  if(!race||!t)return null;
  const lv=Math.max(1,Math.min(20,Math.round(+o.level||1)));
  // anim12: subclasse só a ESCOLHIDA (o.subclass válida); inválida
  // ou ausente = nenhuma — nunca cai num padrão da lista.
  const subKey=lv>=subclassLevelFor(o.clsKey)
    ?(subclassOf(o.clsKey,o.subclass)?o.subclass:''):'';
  const asiChoices=Array.isArray(o.asiChoices)?o.asiChoices:[];
  const attrs={...o.finalAttrs};
  // ASI da criação: o assistente já soma nos atributos finais
  // (attrsIncludeAsi); chamada direta soma aqui.
  if(!o.attrsIncludeAsi)asiChoices.forEach(ch=>
    Object.entries(asiAttrBonus(ch)).forEach(([a,v])=>
      attrs[a]=Math.min(20,attrs[a]+v)));
  const feats=asiChoices.filter(ch=>ch&&ch.mode==='feat'&&featByName(ch.feat))
    .map(ch=>ch.feat);
  const prof=profBonusForLevel(lv);
  const conMod=modOf(attrs.CON);
  const hp=classHp(t.hitDie,lv,conMod)+(race.hpPerLevel?race.hpPerLevel*lv:0)
    +(subKey==='draconica'?lv:0)+(feats.includes('Robusto')?2*lv:0);
  const saves={};ATTRS.forEach(a=>saves[a]=t.saves.includes(a));
  // Escolhas separadas: classe (só da lista) x raça (extras quaisquer).
  // Aceita o formato antigo o.skills e ajusta o que fugir da regra.
  const wantedSkills={};
  [...(o.classSkills||[]),...(o.raceSkills||[]),...(o.skills||[])]
    .forEach(k=>{if(skillByKey(k))wantedSkills[k]=1});
  const cleanSkills=sanitizeSkillProficiencies(o.clsKey,o.raceKey,
    wantedSkills,lv);
  const skills=cleanSkills.skills;
  // Proficiências bônus do Conhecimento + especialização escolhida.
  const choicesIn=(o.choices&&typeof o.choices==='object')?o.choices:{};
  if(Array.isArray(choicesIn.loreSkills))
    choicesIn.loreSkills.forEach(k=>{
      if(skillByKey(k)&&skills[k]<1)skills[k]=1});
  // Antecedente (opcional): 2 perícias por cima das da classe/raça.
  // Duplicidade vira perícia substituta (choices.skills); ferramenta/
  // idioma repetidos idem — ver resolveBackground. Escolha faltando
  // não trava a montagem (o assistente cobra antes), só fica de fora.
  const bgKey=o.backgroundKey||(o.background&&o.background.key)||'';
  const bgChoices=o.backgroundChoices
    ||(o.background&&o.background.choices)||{};
  let bgRes=null;
  if(bgKey&&BACKGROUNDS[bgKey]){
    bgRes=resolveBackground(bgKey,bgChoices,{
      existingSkills:SKILLS.map(sk=>sk[0]).filter(k=>skills[k]>=1),
      existingTools:BG_CLASS_FIXED_TOOLS[o.clsKey]||[],
      existingLanguages:raceLanguages(o.raceKey)});
    bgRes.skills.forEach(k=>{if(skills[k]<1)skills[k]=1})}
  if(Array.isArray(o.expertise)){
    let left=expertiseAllowance(o.clsKey,lv);
    o.expertise.forEach(k=>{
      if(left>0&&skills[k]===1){skills[k]=2;left--}})}
  const attacks=o.equipment.weapons.map(name=>{const wp=WEAPONS[name];
    if(!wp)return null;let attr=wp[0];
    if(o.clsKey==='monge'&&name==='Bordão')attr='DES';
    const mod=modOf(attrs[attr]);
    return sanitizeAttack({name,bonus:prof+mod,
      dmgFormula:wp[1]+(mod>0?'+'+mod:mod<0?String(mod):''),
      dmgType:wp[2],rangeM:wp[3],props:wp[4],
      icon:(typeof weaponIconKey==='function')
        ?weaponIconKey(name):'',
      weaponRef:name,autoWeapon:true})}).filter(Boolean);
  if(o.clsKey==='monge')attacks.unshift(sanitizeAttack(
    {name:'Artes marciais (punho)',bonus:prof+modOf(attrs.DES),
     dmgFormula:(lv>=17?'1d10':lv>=11?'1d8':lv>=5?'1d6':'1d4')
       +(modOf(attrs.DES)>0?'+'+modOf(attrs.DES):''),
     dmgType:'concussão',rangeM:1.5,props:'ataque desarmado do monge',
     icon:'punho'}));
  const armor=ARMORS[o.equipment.armor]||ARMORS['Sem armadura'];
  let ac=armor.base+(armor.dex==='full'?modOf(attrs.DES)
    :armor.dex==='cap2'?Math.min(2,modOf(attrs.DES)):0);
  if(o.equipment.armor==='Sem armadura'&&o.clsKey==='barbaro')
    ac=10+modOf(attrs.DES)+modOf(attrs.CON);
  if(o.equipment.armor==='Sem armadura'&&o.clsKey==='monge')
    ac=10+modOf(attrs.DES)+modOf(attrs.SAB);
  if(o.equipment.shield)ac+=2;
  if(race.acBonus)ac+=race.acBonus;
  if(o.equipment.armor==='Sem armadura'&&race.acNatural){
    const nat=race.acNatural==='17'?17
      :race.acNatural==='13+DES'?13+modOf(attrs.DES)
      :race.acNatural==='12+CON'?12+modOf(attrs.CON):0;
    ac=Math.max(ac,nat+(o.equipment.shield?2:0))}
  if(o.equipment.armor==='Sem armadura'&&subKey==='draconica')
    ac=Math.max(ac,13+modOf(attrs.DES)); // Resiliência Dracônica
  const slots=classSpellSlots(casterKindFor(o.clsKey,subKey),lv);
  const spellNames=[...(o.cantrips||[]),...(o.spells||[])];
  if(o.raceCantrip&&!spellNames.includes(o.raceCantrip))
    spellNames.unshift(o.raceCantrip);
  const spells=spellNames.map(n=>COMPENDIUM_SPELLS.find(sp=>sp.name===n))
    .filter(Boolean).map(sp=>sanitizeSpell({...sp,id:undefined}));
  const speedM=(t.speed?t.speed(lv):9)+(race.speedM-9);
  const inventory=[o.equipment.weapons.join(', '),o.equipment.armor
    +(o.equipment.shield?' + escudo':''),o.equipment.pack,
    bgRes?backgroundInventoryText(bgRes):'']
    .filter(Boolean).join('\n');
  if(race.naturalAttack&&!attacks.some(a=>a.name===race.naturalAttack[0])){
    const na=race.naturalAttack,mod=modOf(attrs[na[3]||'FOR']);
    attacks.push(sanitizeAttack({name:na[0],
      bonus:prof+mod,dmgFormula:na[1]+(mod>0?'+'+mod:mod<0?String(mod):''),
      dmgType:na[2],rangeM:1.5,props:'arma natural da raça'}))}
  const traits=race.name+' ('+(race.size||'Médio')+' · '
    +(race.book||'Livro do Jogador')+') — '+race.traits
    +'\nIdiomas: '+race.languages
    +'\nClasse: '+t.name+'. '+t.desc
    +(subKey?'\nSubclasse: '+subclassOf(o.clsKey,subKey).name+'. '
      +subclassOf(o.clsKey,subKey).desc:'')
    +(bgRes?'\n'+backgroundTraitsText(bgRes):'');
  const built={cls:t.name,clsKey:o.clsKey,race:race.name,raceKey:o.raceKey,
    level:lv,hp,hpMax:hp,ac,attrs,saves,skills,
    skillChoices:{class:cleanSkills.classPicks,race:cleanSkills.racePicks,
      background:bgRes?bgRes.skills:[]},
    background:bgRes?{key:bgRes.key,name:bgRes.name,skills:bgRes.skills,
      substituteSkills:bgRes.substituteSkills,
      duplicateSkills:bgRes.duplicateSkills,tools:bgRes.tools,
      languages:bgRes.languages,equipment:bgRes.equipment,
      coins:{po:bgRes.coins},
      feature:{name:bgRes.feature[0],desc:bgRes.feature[1]},
      traitsText:backgroundTraitsText(bgRes),
      inventoryText:backgroundInventoryText(bgRes)}:null,
    coins:{po:bgRes?bgRes.coins:0,pp:0,pc:0},
    speedM:Math.max(0,speedM),darkvisionM:race.darkvisionM||0,
    hitDiceType:t.hitDie,hitDiceLeft:lv,attacks,
    attacksPerAction:classAttacksPerAction(o.clsKey,lv),spells,
    spellSlots:slots,spellcasting:{attr:castAttrFor(o.clsKey,subKey),dcAdjust:0,atkAdjust:0},
    resources:[...classResourcesFor(o.clsKey,lv,attrs,subKey),
      ...(race.resources||[])]
      .map(r=>sanitizeResource({name:r[0],total:r[1],used:0,recharge:r[2]})),
    equipment:{armor:o.equipment.armor,shield:!!o.equipment.shield},
    traits,inventory,exhaustion:0,conditions:[],
    size:race.size||'Médio',resistTypes:[...(race.resist||[])],
    innateSpells:[],
    subclass:subKey,subclassName:subKey?subclassOf(o.clsKey,subKey).name:'',
    xp:XP_THRESHOLDS[lv-1],feats:[],features:[],grantedSpells:[],
    choices:{...choicesIn},levelUpReady:false,initOther:0};
  asiChoices.filter(ch=>ch&&ch.mode==='feat'&&featByName(ch.feat))
    .forEach(ch=>applyFeatEffects(built,ch.feat,ch.featAttr,
      ch.featChoices));
  built.features=featuresForChar(built).map(f=>f.name);
  ensureGrantedSpells(built);
  ensureInnateSpells(built);
  ensureInvocationSpells(built);ensurePactEffects(built);
  // ETAPA 7: idem criação por modelo — lista de classes (1) e pool.
  built.classes=[{key:o.clsKey,level:lv,subclass:subKey}];
  built.hitDicePool=[{key:o.clsKey,die:t.hitDie,total:lv,left:lv}];
  refreshSpellSlots(built);
  normalizeChannelDivinity(built);
  // CORREÇÃO FINAL 1: moedas iniciais da CLASSE (média do dado
  // do LdJ) somadas às do antecedente (built.coins.po já as
  // traz) + aljava inicial de 20 p/ cada arma de munição.
  built.coins.po=(+built.coins.po||0)+classStartingGoldPo(o.clsKey);
  if(typeof grantStartingAmmo==='function')
    grantStartingAmmo(built,(o.equipment&&o.equipment.weapons)||[]);
  return built}
// ---------- Assistente guiado (UI) ----------
let wizState=null;
const WIZ_STEPS=['Raça','Classe','Atributos','Antecedente','Proficiências','Equipamento','Magias','Nome'];
function openCharWizard(){
  if(!SESSION){showToast('Entre na sessão para criar personagem.');return}
  if(!playerCharLimitGate())return; // limite por jogador (anim11)
  wizState={step:0,raceKey:'humano',bonusMode:'padrao',flexBonus:{},
    raceSearch:'',subSearch:'',flex21:{plus2:'',plus1:''},
    bonusChoiceAttrs:[],raceCantrip:'',clsKey:'guerreiro',
    level:1,subclass:'',asiChoices:{},choices:{},expertise:[],
    attrMethod:'padrao',
    baseAttrs:{FOR:15,DES:14,CON:13,INT:12,SAB:10,CAR:8},
    backgroundKey:'',bgSearch:'',
    bgChoices:{skills:[],tools:[],languages:[]},
    rolled:null,assign:{},classSkills:[],raceSkills:[],weapon:'',armor:'',shield:false,
    cantrips:[],spells:[],spellSearch:'',name:'',goal:''};
  wizApplyClassDefaults();
  $('#charWizardOverlay').classList.add('on');
  renderWizard()}
function wizApplyClassDefaults(){
  const w=wizState,eq=CLASS_EQUIPMENT[w.clsKey];
  w.weapon=eq.weapons[0];w.armor=eq.armor[0];w.shield=!!eq.shield;
  const t=CLASS_TEMPLATES[w.clsKey];
  w.cantrips=(t.spells||[]).filter(n=>{const sp=COMPENDIUM_SPELLS
    .find(x=>x.name===n);return sp&&sp.level===0});
  w.spells=(t.spells||[]).filter(n=>{const sp=COMPENDIUM_SPELLS
    .find(x=>x.name===n);return sp&&sp.level>0
      &&sp.level<=maxSpellLevelFor(w.clsKey,w.level)});
  const choice=CLASS_SKILL_CHOICES[w.clsKey];
  const race=RACES[w.raceKey];
  w.classSkills=t.skills.filter(k=>(choice.list==='any'
    ||choice.list.includes(k))&&!race.skills.includes(k)
    &&!wizBgSkills().includes(k))
    .slice(0,choice.count);
  wizPruneRaceSkills();
  wizPruneBackground();
  // Subclasse (se o nível alcança), ASI e escolhas até o nível escolhido.
  // anim12: começa SEM subclasse — o clique do jogador é a escolha.
  w.subclass='';
  w.asiChoices={};
  asiLevelsFor(w.clsKey).filter(l=>l<=w.level).forEach(l=>
    w.asiChoices[l]={mode:'plus2',attr:t.primary});
  w.choices={};w.expertise=[];
  // CORREÇÃO FINAL 2: sem pacto escolhido ainda, NENHUM grupo de
  // pacto específico é semeado (nada de truques do Tomo de brinde
  // p/ quem vai de Corrente/Lâmina) — eles nascem quando o pacto
  // certo é clicado (ver render e o clique em data-wiz-choice).
  choiceGroupsFor(w.clsKey,w.subclass,0,w.level,{},null,'')
    .filter(g=>g.key!=='expertise').forEach(g=>{
      const picks=g.options.slice(0,g.count).map(o=>o[0]);
      w.choices[g.key]=g.multi?picks:picks[0]});
  if(w.clsKey==='druida'&&w.subclass==='terra'&&!w.choices.terrain)
    w.choices.terrain='floresta'}
// Vagas separadas: classe só da lista; raça extra quaisquer (Meio-Elfo).
// Perícia fixa da raça não aparece p/ escolher nem consome vaga.
function wizSkillPool(){
  const w=wizState,race=RACES[w.raceKey],choice=CLASS_SKILL_CHOICES[w.clsKey];
  const bgSkills=wizBgSkills();
  const classList=(choice.list==='any'?SKILLS.map(s=>s[0]):choice.list)
    .filter(k=>!race.skills.includes(k)&&!bgSkills.includes(k));
  const raceList=SKILLS.map(s=>s[0])
    .filter(k=>!race.skills.includes(k)&&!bgSkills.includes(k)
      &&!(w.classSkills||[]).includes(k));
  return{classCount:choice.count,classList,
    raceCount:race.extraSkills||0,raceList,
    total:choice.count+(race.extraSkills||0),
    list:classList}}
function wizPruneRaceSkills(){
  const w=wizState,race=RACES[w.raceKey],bgSkills=wizBgSkills();
  w.classSkills=(w.classSkills||[])
    .filter(k=>!race.skills.includes(k)&&!bgSkills.includes(k));
  w.raceSkills=(w.raceSkills||[])
    .filter(k=>!race.skills.includes(k)&&!bgSkills.includes(k)
      &&!w.classSkills.includes(k))
    .slice(0,race.extraSkills||0)}
// Antecedente no assistente: duplicidade conhecida aqui é com a raça
// (fixa) e com a ferramenta fixa da classe; perícia da classe/raça
// escolhida depois já nasce fora da lista do antecedente (pool acima),
// e escolha anterior que duplicar sai p/ repor na etapa seguinte.
function wizBackgroundResolved(){
  const w=wizState;if(!w||!w.backgroundKey)return null;
  return resolveBackground(w.backgroundKey,w.bgChoices,{
    existingSkills:raceFixedSkills(w.raceKey),
    existingTools:BG_CLASS_FIXED_TOOLS[w.clsKey]||[],
    existingLanguages:raceLanguages(w.raceKey)})}
function wizBgSkills(){
  const r=wizBackgroundResolved();return r?r.skills:[]}
function wizPruneBackground(){
  const w=wizState;if(!w)return;
  if(!w.backgroundKey){
    w.bgChoices={skills:[],tools:[],languages:[]};return}
  const res=wizBackgroundResolved();if(!res)return;
  w.bgChoices={skills:res.substituteSkills,
    tools:res.toolSlots.filter(x=>!x.fixed).map(x=>x.chosen||''),
    languages:res.languages};
  const bgSkills=res.skills;
  w.classSkills=(w.classSkills||[]).filter(k=>!bgSkills.includes(k));
  w.raceSkills=(w.raceSkills||[]).filter(k=>!bgSkills.includes(k));
  if(w.expertise)w.expertise=w.expertise.filter(k=>
    [...w.classSkills,...w.raceSkills,
     ...raceFixedSkills(w.raceKey),...bgSkills,
     ...((w.choices&&w.choices.loreSkills)||[])].includes(k))}
function wizValidStep(){
  const w=wizState;
  if(w.step===0){
    const race=RACES[w.raceKey];
    if(w.bonusMode==='flex21')
      return !!(w.flex21.plus2&&w.flex21.plus1
        &&w.flex21.plus2!==w.flex21.plus1);
    if(w.bonusMode==='flex')
      return ATTRS.reduce((n,a)=>n+(w.flexBonus[a]||0),0)
        ===raceBonusTotal(race);
    if(race.bonusChoice)
      return w.bonusChoiceAttrs.length===race.bonusChoice;
    return true}
  if(w.step===1){const feats=wizAsiList(w)
      .filter(ch=>ch.mode==='feat').map(ch=>ch.feat);
    return new Set(feats).size===feats.length}
  if(w.step===2){
    if(w.attrMethod==='compra')return pointBuyCost(w.baseAttrs)<=27;
    const vals=ATTRS.map(a=>w.baseAttrs[a]);
    const pool=w.attrMethod==='rolar'&&w.rolled
      ?w.rolled.map(r=>r.value):STANDARD_ARRAY;
    return [...vals].sort((a,b)=>b-a).join()===
      [...pool].sort((a,b)=>b-a).join()}
  if(w.step===3){ // antecedente opcional; escolhido, completa as escolhas
    if(!w.backgroundKey)return true;
    const res=wizBackgroundResolved();
    return !!(res&&res.complete)}
  if(w.step===4){const pool=wizSkillPool();
    return w.classSkills.length===pool.classCount
      &&w.raceSkills.length===pool.raceCount
      &&assignSkillPicks(w.clsKey,w.raceKey,
        [...w.classSkills,...w.raceSkills],{exact:true}).ok}
  if(w.step===7)return w.name.trim().length>0;
  return true}
function wizBonusHtml(){
  const w=wizState,race=RACES[w.raceKey],total=raceBonusTotal(race);
  const used=ATTRS.reduce((n,a)=>n+(w.flexBonus[a]||0),0);
  let h=`<div class="row" style="margin:8px 0">
    <button class="${w.bonusMode==='padrao'?'on':''}" data-wiz-bonusmode="padrao" style="${w.bonusMode==='padrao'?'background:rgba(122,46,31,.45)':''}">Bônus padrão da raça</button>
    <button class="${w.bonusMode==='flex'?'on':''}" data-wiz-bonusmode="flex" style="${w.bonusMode==='flex'?'background:rgba(122,46,31,.45)':''}">Eu distribuo os pontos</button>
    <button class="${w.bonusMode==='flex21'?'on':''}" data-wiz-bonusmode="flex21" style="${w.bonusMode==='flex21'?'background:rgba(122,46,31,.45)':''}">Flexível +2/+1 (qualquer raça)</button></div>`;
  if(w.bonusMode==='flex21'){
    h+='<p class="small">Regra flexível: <b>+2</b> num atributo e <b>+1</b> em outro, no lugar dos bônus fixos da raça.</p>'
    +'<div class="row"><label>+2 em</label><select id="wizFlex2">'
    +'<option value="">(escolha)</option>'
    +ATTRS.map(a=>'<option '+(w.flex21.plus2===a?'selected':'')+'>'+a+'</option>').join('')
    +'</select><label>+1 em</label><select id="wizFlex1">'
    +'<option value="">(escolha)</option>'
    +ATTRS.map(a=>'<option '+(w.flex21.plus1===a?'selected':'')+'>'+a+'</option>').join('')
    +'</select></div>'}
  else if(w.bonusMode==='flex'){
    h+=`<p class="small">Distribua <b>${total} pontos</b> (máx. +2 por atributo). Usados: <b>${used}/${total}</b>.</p>
    <div class="wizgrid">${ATTRS.map(a=>`<div><label>${a} · ${ATTR_LABELS[a]}</label>
      <div class="row"><button data-wiz-flex="${a}|-1">−</button>
      <b style="flex:1;text-align:center">+${w.flexBonus[a]||0}</b>
      <button data-wiz-flex="${a}|1">+</button></div></div>`).join('')}</div>`}
  else{
    h+=`<p class="small">Padrão: <b>${Object.entries(race.bonus)
      .map(([a,v])=>a+' +'+v).join(', ')}</b>${race.bonusChoice
      ?' e +1 em '+(race.bonusChoice===1?'um atributo':'dois atributos')
        +' à escolha (clique):':''}</p>`;
    if(race.bonusChoice)h+=`<div class="wizgrid">${ATTRS.map(a=>
      `<button data-wiz-bonuschoice="${a}" class="${w.bonusChoiceAttrs.includes(a)?'on':''}">${a} · ${ATTR_LABELS[a]} ${w.bonusChoiceAttrs.includes(a)?'+1 ✓':''}</button>`).join('')}</div>`}
  if(race.cantrip){
    const opts=COMPENDIUM_SPELLS.filter(sp=>sp.level===0
      &&(sp.classes||[]).includes(race.cantrip));
    h+=`<label>Truque de mago da raça (Alto Elfo)</label>
      <select id="wizRaceCantrip"><option value="">(escolher depois)</option>
      ${opts.map(sp=>`<option ${w.raceCantrip===sp.name?'selected':''}>${esc(sp.name)}</option>`).join('')}</select>`}
  return h}
function wizStepHtml(){
  const w=wizState,race=RACES[w.raceKey],t=CLASS_TEMPLATES[w.clsKey];
  if(w.step===0){const q=(w.raceSearch||'').toLowerCase();
    const shown=RACE_ORDER.filter(k=>{const r=RACES[k];
      return !q||(r.name+' '+(r.book||'')+' '+r.traits).toLowerCase().includes(q)});
    return `<h3>1. Raça (${RACE_ORDER.length} opções)</h3>
    <input id="wizRaceSearch" placeholder="Buscar raça... ex.: genasi, minotauro, anão" value="${esc(w.raceSearch||'')}">
    <div class="wizgrid" style="margin-top:8px">
    ${shown.map(k=>{const r=RACES[k];return `<button data-wiz-race="${k}" class="${w.raceKey===k?'on':''}"><b>${r.name}</b><small>${Object.entries(r.bonus).map(([a,v])=>a+' +'+v).join(' · ')||'bônus à escolha'}${r.bonusChoice?' · +1 em '+(r.bonusChoice===1?'um':'dois'):''}<br>${r.size||'Médio'} · deslocamento ${fmtM(r.speedM)}${r.darkvisionM?' · visão no escuro '+r.darkvisionM+' m':''}<br>${esc(r.book||'Livro do Jogador')}</small></button>`}).join('')||'<p class="small">Nenhuma raça na busca.</p>'}
    </div><p class="small"><b>${race.name}</b> (${race.size||'Médio'} · ${esc(race.book||'Livro do Jogador')}): ${esc(race.traits)}<br>Idiomas: ${esc(race.languages)}</p>${wizBonusHtml()}`}
  if(w.step===1){
    const subLv=subclassLevelFor(w.clsKey);
    const sub=subclassOf(w.clsKey,w.subclass);
    const asiHtml=asiLevelsFor(w.clsKey).filter(l=>l<=w.level).map(l=>{
      const ch=(w.asiChoices||{})[l]||{mode:'plus2',attr:t.primary};
      const feat=featByName(ch.feat);
      return `<div class="lu-sec"><h4>Nível ${l}: aumento de atributo ou talento</h4>
      <div class="row">
        <select data-wiz-asi="${l}|mode" title="Como usar o aumento do nível ${l}">
          <option value="plus2" ${ch.mode==='plus2'?'selected':''}>+2 num atributo</option>
          <option value="plus1plus1" ${ch.mode==='plus1plus1'?'selected':''}>+1 em dois atributos</option>
          <option value="feat" ${ch.mode==='feat'?'selected':''}>Talento</option>
        </select>
        ${ch.mode==='plus2'?`<select data-wiz-asi="${l}|attr">${ATTRS.map(a=>`<option ${ch.attr===a?'selected':''}>${a}</option>`).join('')}</select>`:''}
        ${ch.mode==='plus1plus1'?[0,1].map(i=>`<select data-wiz-asi="${l}|attrs${i}">${ATTRS.map(a=>`<option ${((ch.attrs||[])[i]||ATTRS[i])===a?'selected':''}>${a}</option>`).join('')}</select>`).join(''):''}
        ${ch.mode==='feat'?`<select data-wiz-asi="${l}|feat">${FEATS.map(f=>`<option value="${esc(f.name)}" ${ch.feat===f.name?'selected':''}>${esc(featOptionLabel(f))}</option>`).join('')}</select>
          ${feat&&featAbilityOf(feat)?`<select data-wiz-asi="${l}|featAttr" title="Atributo do +1 do talento">${featAbilityOf(feat).choices.map(a=>`<option ${ch.featAttr===a?'selected':''}>${a}</option>`).join('')}</select>`:''}
          ${feat&&FEAT_TEACH[ch.feat]?featTeachPickerHtml(ch.feat,ch.featChoices,f=>'data-wiz-tc="'+l+'|'+f+'"'):''}`:''}
      </div>${ch.mode==='feat'&&feat?`<p class="small">${esc(feat.desc)}</p>`:''}</div>`}).join('');
    const groupsHtml=choiceGroupsFor(w.clsKey,w.subclass,0,w.level,{},null,
      (w.choices||{}).pactBoon||'')
      .filter(g=>g.key!=='expertise').map(g=>{
        const cur=w.choices[g.key];
        const sel=g.multi?(Array.isArray(cur)?cur:[]):(cur?[cur]:[]);
        return `<div class="lu-sec"><h4>${esc(g.label)} — escolha ${g.count} (${sel.length}/${g.count})</h4>
        <div class="lu-pick">${g.options.map(o=>`<button data-wiz-choice="${g.key}|${esc(o[0])}" class="${sel.includes(o[0])?'on':''}">${esc(o[1])}${sel.includes(o[0])?' ✓':''}</button>`).join('')}</div></div>`}).join('');
    return `<h3>2. Classe e nível</h3><div class="wizgrid">
    ${CLASS_ORDER.map(k=>{const c=CLASS_TEMPLATES[k];return `<button data-wiz-class="${k}" class="${w.clsKey===k?'on':''}"><b>${c.name}</b><small>d${c.hitDie} de vida · resistências ${c.saves.join('/')}<br>${esc(c.desc)}</small></button>`}).join('')}
    </div><label>Nível inicial (padrão 1; p/ mesa em nível maior, ex.: 5 — já nasce com subclasse e características até lá)</label>
    <input type="number" id="wizLevel" min="1" max="20" value="${w.level}">
    ${w.level>=subLv?`<div class="lu-sec"><h4>🧭 Subclasse de ${t.name} (entra no nível ${subLv}) — ${Object.keys(SUBCLASSES[w.clsKey]||{}).length} opções</h4>
      <input id="wizSubSearch" placeholder="Buscar subclasse... ex.: arquifada, batalha, lua" value="${esc(w.subSearch||'')}">
      <div class="lu-pick" style="margin-top:6px">${Object.keys(SUBCLASSES[w.clsKey]||{})
        .filter(k=>{const q2=(w.subSearch||'').toLowerCase();
          const s2=SUBCLASSES[w.clsKey][k];
          return !q2||(s2.name+' '+s2.desc+' '+(s2.book||'')).toLowerCase().includes(q2)})
        .map(k=>{const s2=SUBCLASSES[w.clsKey][k];
          return `<button data-wiz-subclass="${k}" class="${w.subclass===k?'on':''}"><b>${esc(s2.name)}</b> <span class="small">(${esc(s2.book||'Livro do Jogador')})</span> — ${esc(s2.desc)}${w.subclass===k?' ✓':''}</button>`}).join('')||'<p class="small">Nenhuma subclasse na busca.</p>'}</div>
      ${sub?'<p class="small">Escolhida: <b>'+esc(sub.name)+'</b> — '+esc(sub.desc)
        +'<br>Características até o nível '+w.level+': '
        +(Object.keys(sub.features||{}).filter(l=>+l<=w.level)
          .flatMap(l=>sub.features[l].map(f=>f[0])).join(' · ')||'—')
        +(grantedSpellsFor(w.clsKey,w.subclass,w.level,w.choices&&w.choices.terrain).length
          ?'<br>⭐ Magias concedidas: <b>'+grantedSpellsFor(w.clsKey,w.subclass,w.level,w.choices&&w.choices.terrain).map(esc).join(', ')+'</b>':'')
        +'</p>':''}</div>`
      :`<p class="small" style="margin-top:8px">Subclasse de ${t.name} entra no nível ${subLv} (na subida de nível, com todas as opções: ${Object.values(SUBCLASSES[w.clsKey]||{}).map(s2=>esc(s2.name)).join(', ')}).</p>`}
    ${asiHtml}${groupsHtml}`}
  if(w.step===2){
    const fin=finalAttrsFor(w);
    let h=`<h3>3. Atributos</h3><div class="row" style="margin:8px 0">
      ${[['padrao','Conjunto padrão'],['compra','Compra de pontos (27)'],['rolar','🎲 Rolar 4d6 (descarta o menor)']]
        .map(([k,l])=>`<button data-wiz-attrmethod="${k}" style="${w.attrMethod===k?'background:rgba(122,46,31,.45)':''}">${l}</button>`).join('')}</div>`;
    if(w.attrMethod==='rolar'){
      h+=`<button id="wizRoll" style="width:100%;margin-bottom:8px">🎲 ${w.rolled?'Rerolar':'Sortear'} atributos</button>`;
      if(w.rolled)h+=`<p class="small">Resultados: ${w.rolled.map(r=>
        '<b>'+r.value+'</b> <span class="small">('+r.dice.join(',')+')</span>').join(' · ')}</p>`}
    if(w.attrMethod==='compra')
      h+=`<p class="small">Pontos usados: <b>${pointBuyCost(w.baseAttrs)}/27</b> (valores de 8 a 15 antes da raça).</p>`;
    if(w.attrMethod==='padrao')
      h+=`<p class="small">Distribua <b>15, 14, 13, 12, 10, 8</b> nos atributos (sem repetir).</p>`;
    h+=`<div class="wizgrid">${ATTRS.map(a=>`<div><label>${a} · ${ATTR_LABELS[a]}</label>
      ${w.attrMethod==='compra'
        ?`<div class="row"><button data-wiz-attr="${a}|-1">−</button><b style="flex:1;text-align:center">${w.baseAttrs[a]}</b><button data-wiz-attr="${a}|1">+</button></div>`
        :`<select data-wiz-assign="${a}">${(w.attrMethod==='rolar'&&w.rolled?w.rolled.map(r=>r.value):STANDARD_ARRAY).map(v=>`<option value="${v}" ${w.baseAttrs[a]===v?'selected':''}>${v}</option>`).join('')}</select>`}
      <small class="small">final com raça: <b>${fin[a]}</b> (${fmtMod(modOf(fin[a]))})</small></div>`).join('')}</div>`;
    if(w.attrMethod!=='compra'&&!wizValidStep())
      h+='<p class="small" style="color:#fca5a5">⚠️ Cada valor só pode ser usado uma vez — ajuste as repetições para continuar.</p>';
    return h}
  if(w.step===3){
    const q=(w.bgSearch||'').toLowerCase();
    const shown=BACKGROUND_ORDER.filter(k=>{const b=BACKGROUNDS[k];
      return !q||(b.name+' '+b.desc+' '
        +b.skills.map(skillNameOf).join(' ')+' '+b.feature[0])
        .toLowerCase().includes(q)});
    const res=wizBackgroundResolved();
    const bg=w.backgroundKey?BACKGROUNDS[w.backgroundKey]:null;
    const toolSummary=b=>(b.tools||[]).map(g=>g.fixed
      ||g.label).join(' · ');
    let detail='';
    if(bg&&res){
      const dupHtml=res.duplicateSkills.length?`
      <p class="small" style="margin-top:10px">⚠️ <b>${res.duplicateSkills.map(skillNameOf).join(', ')}</b> já vem da raça — pela regra, escolha <b>${res.duplicateSkills.length}</b> perícia(s) substituta(s) qualquer(es) no lugar (escolhidas <b>${res.substituteSkills.length}/${res.duplicateSkills.length}</b>):</p>
      <div class="wizgrid">${SKILLS.map(sk=>sk[0])
        .filter(k=>!race.skills.includes(k)&&!bg.skills.includes(k))
        .map(k=>{const sk=skillByKey(k);
          return `<button data-wiz-bg-skill="${k}" class="${w.bgChoices.skills.includes(k)?'on':''}">${sk[1]} <small>${sk[2]}${w.bgChoices.skills.includes(k)?' · ✓':''}</small></button>`}).join('')}</div>`:'';
      let toolIdx=-1;
      const toolHtml=res.toolSlots.length?`
      <p class="small" style="margin-top:10px"><b>Ferramentas:</b> ${res.toolSlots.filter(x=>x.fixed).map(x=>esc(x.fixed)).join(', ')||'—'}${res.toolSlots.some(x=>!x.fixed)?' + escolha abaixo':''}</p>
      ${res.toolSlots.filter(x=>!x.fixed).map(slot=>{toolIdx++;
        const opts=[...new Set([...(slot.chosen?[slot.chosen]:[]),
          ...slot.options])];
        return `<label>${esc(slot.label)}</label>
        <select data-wiz-bg-tool="${toolIdx}">
          <option value="">(escolha)</option>
          ${opts.map(o=>`<option value="${esc(o)}" ${slot.chosen===o?'selected':''}>${esc(o)}</option>`).join('')}
        </select>`}).join('')}`:'';
      const langHtml=(bg.languages||0)?`
      <p class="small" style="margin-top:10px"><b>Idiomas:</b> escolha <b>${bg.languages}</b> (sem repetir os da raça: ${esc(race.languages)}).</p>
      ${Array.from({length:bg.languages},(_,i)=>{
        const cur=w.bgChoices.languages[i]||'';
        const opts=res.languageOptions.filter(l=>l===cur
          ||!w.bgChoices.languages.includes(l));
        return `<label>Idioma ${i+1}</label>
        <select data-wiz-bg-lang="${i}">
          <option value="">(escolha)</option>
          ${opts.map(o=>`<option value="${esc(o)}" ${cur===o?'selected':''}>${esc(o)}</option>`).join('')}
        </select>`}).join('')}`:'';
      detail=`<p class="small" style="margin-top:10px"><b>${esc(bg.name)}</b>${bg.variantOf?' (variante de '+esc(BACKGROUNDS[bg.variantOf].name)+')':''} — ${esc(bg.desc)}<br>
      Perícias: <b>${res.skills.map(skillNameOf).join(', ')||'—'}</b> (não consomem as escolhas da classe/raça da próxima etapa)<br>
      Equipamento no inventário: <b>${res.equipment.map(esc).join(', ')}</b> · bolsa com <b>${res.coins} po</b><br>
      Característica — <b>${esc(bg.feature[0])}:</b> ${esc(bg.feature[1])}</p>
      ${dupHtml}${toolHtml}${langHtml}
      ${res.complete?'':'<p class="small" style="color:#fca5a5">⚠️ Para continuar: '+res.errors.map(esc).join(' · ')+'.</p>'}`}
    return `<h3>4. Antecedente (opcional)</h3>
    <p class="small">O que o personagem fazia antes da aventura: <b>2 perícias</b>, ferramentas e/ou idiomas, equipamento inicial, moedas e uma característica. Dá para <b>pular</b> (Nenhum) e escolher depois na ficha. Perícia que duplicar a da raça vira escolha de outra, pela regra.</p>
    <input id="wizBgSearch" placeholder="Buscar antecedente... ex.: soldado, sábio, pirata" value="${esc(w.bgSearch||'')}">
    <div class="wizgrid" style="margin-top:8px">
    <button data-wiz-bg="" class="${!w.backgroundKey?'on':''}"><b>Nenhum / pular</b><small>Sem benefícios de antecedente (dá para pôr depois na ficha)</small></button>
    ${shown.map(k=>{const b=BACKGROUNDS[k];
      return `<button data-wiz-bg="${k}" class="${w.backgroundKey===k?'on':''}"><b>${esc(b.name)}</b>${b.variantOf?' <small>(variante)</small>':''}<small>${b.skills.map(skillNameOf).join(' · ')}${toolSummary(b)?'<br>'+esc(toolSummary(b)):''}${b.languages?'<br>'+b.languages+' idioma(s) à escolha':''}<br>${esc(b.feature[0])} · ${b.coins} po</small></button>`}).join('')||'<p class="small">Nenhum antecedente na busca.</p>'}
    </div>${detail}`}
  if(w.step===4){
    const pool=wizSkillPool();
    const cp=CLASS_PROFICIENCIES[w.clsKey];
    const btn=(k,sel,attr)=>{const sk=skillByKey(k);
      return `<button data-wiz-${attr}="${k}" class="${sel.includes(k)?'on':''}">${sk[1]} <small>${sk[2]}${sel.includes(k)?' · ✓':''}</small></button>`};
    return `<h3>5. Proficiências de perícia</h3>
    <p class="small"><b>${t.name}</b> escolhe <b>${pool.classCount}</b> ${pool.classList.length>=18?'quaisquer perícias':'só entre as da lista abaixo'} — escolhidas <b>${w.classSkills.length}/${pool.classCount}</b>.${race.skills.length?'<br>Da raça ('+race.name+'), já proficiente: <b>'+race.skills.map(k=>skillByKey(k)[1]).join(', ')+'</b> — não consome escolha da classe.':''}
    ${wizBgSkills().length?'<br>Do antecedente ('+esc(BACKGROUNDS[w.backgroundKey].name)+'), já proficiente: <b>'+wizBgSkills().map(skillNameOf).join(', ')+'</b> — não consome escolha da classe/raça.':''}
    <br>Resistências da classe: <b>${cp.saves.join(' e ')}</b> · Armaduras: ${esc(cp.armorLabel)} · Armas: ${esc(cp.weaponsLabel)}${cp.tools&&cp.tools!=='—'?' · Ferramentas: '+esc(cp.tools):''}</p>
    <div class="wizgrid">${pool.classList.map(k=>btn(k,w.classSkills,'skill')).join('')}</div>
    ${pool.raceCount?`<p class="small" style="margin-top:10px"><b>${race.name}</b>: +<b>${pool.raceCount}</b> perícias quaisquer (separadas das da classe) — escolhidas <b>${w.raceSkills.length}/${pool.raceCount}</b>.</p>
    <div class="wizgrid">${pool.raceList.map(k=>btn(k,w.raceSkills,'race-skill')).join('')}</div>`:''}
    ${(()=>{const allow=expertiseAllowance(w.clsKey,w.level);
      if(!allow)return'';
      const profs=[...new Set([...w.classSkills,...w.raceSkills,
        ...race.skills,...wizBgSkills(),
        ...((w.choices&&w.choices.loreSkills)||[])])];
      return `<p class="small" style="margin-top:10px">★ <b>Especialização</b> (proficiência ×2): escolha <b>${allow}</b> entre as proficientes — escolhidas <b>${(w.expertise||[]).filter(k=>profs.includes(k)).length}/${allow}</b>. Pode completar depois na ficha.</p>
      <div class="wizgrid">${profs.map(k=>btn(k,w.expertise||[],'expertise')).join('')||'<p class="small">Escolha as proficiências primeiro.</p>'}</div>`})()}`}
  if(w.step===5){
    const eq=CLASS_EQUIPMENT[w.clsKey];
    return `<h3>6. Equipamento inicial</h3>
    <label>Arma principal</label><div class="wizgrid">
    ${eq.weapons.map(n=>`<button data-wiz-weapon="${esc(n)}" class="${w.weapon===n?'on':''}"><b>${esc(n)}</b><small>${WEAPONS[n][1]} ${WEAPONS[n][2]} · alcance ${fmtM(WEAPONS[n][3])}</small></button>`).join('')}</div>
    <label>Armadura</label><div class="wizgrid">
    ${eq.armor.map(n=>`<button data-wiz-armor="${esc(n)}" class="${w.armor===n?'on':''}"><b>${esc(n)}</b><small>CA base ${ARMORS[n].base}${ARMORS[n].dex==='full'?' + DES':ARMORS[n].dex==='cap2'?' + DES (máx. 2)':''}</small></button>`).join('')}</div>
    ${eq.shield?`<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="wizShield" style="width:auto" ${w.shield?'checked':''}> Escudo (+2 na CA)</label>`:''}
    <p class="small">Também entra no inventário: <b>${esc(eq.pack)}</b>.${(()=>{const r=wizBackgroundResolved();
      return r?'<br>Do antecedente (<b>'+esc(r.name)+'</b>): <b>'
        +r.equipment.map(esc).join(', ')+'</b> · bolsa com <b>'
        +r.coins+' po</b> (moedas da ficha).':''})()}</p>`}
  if(w.step===6){
    if(!casterKindFor(w.clsKey,w.subclass))
      return `<h3>7. Magias</h3><p class="small">${t.name}${w.subclass?' ('+esc(subclassOf(w.clsKey,w.subclass).name)+')':''} não conjura magias${w.level<subclassLevelFor(w.clsKey)&&['guerreiro','ladino'].includes(w.clsKey)?' ainda — Cavaleiro Arcano/Trapaceiro Arcano conjuram a partir do nível 3':''}. É só continuar.</p>`;
    const fin=finalAttrsFor(w),castMod=modOf(fin[castAttrFor(w.clsKey,w.subclass)]);
    const maxLv=maxSpellLevelFor(w.clsKey,w.level,w.subclass);
    const cantMax=cantripsKnownFor(w.clsKey,w.level,w.subclass);
    const spellMax=spellsToChooseFor(w.clsKey,w.level,castMod,w.subclass);
    const granted=grantedSpellsFor(w.clsKey,w.subclass,w.level,
      w.choices&&w.choices.terrain);
    const list=(w.clsKey==='bardo'&&(w.level>=10
        ||(w.subclass==='conhecimento'&&w.level>=6))
      ?COMPENDIUM_SPELLS
      :(CLASS_SPELL_LISTS[casterKindFor(w.clsKey,w.subclass)==='third'?'mago':w.clsKey]||[])
        .map(n=>COMPENDIUM_SPELLS.find(sp=>sp.name===n)).filter(Boolean));
    const q=w.spellSearch.toLowerCase();
    const filt=sp=>!q||sp.name.toLowerCase().includes(q);
    const cant=list.filter(sp=>sp.level===0&&filt(sp));
    const spells=list.filter(sp=>sp.level>0&&sp.level<=maxLv&&filt(sp));
    const btn=(sp,sel,attr)=>`<button data-wiz-${attr}="${esc(sp.name)}" class="${sel.includes(sp.name)?'on':''}" title="${esc(sp.desc)}"><b>${esc(sp.name)}</b><small>${sp.level===0?'Truque':'Nível '+sp.level} · ${esc(sp.school)}${sel.includes(sp.name)?' · ✓':''}</small></button>`;
    return `<h3>7. Magias de ${t.name}</h3>
    <p class="small">Truques: <b>${w.cantrips.length}/${cantMax}</b> · ${spellChooseLabelFor(w.clsKey)}: <b>${w.spells.length}/${spellMax}</b> (até nível ${maxLv}). Pode escolher menos e completar depois na ficha.${granted.length?'<br>⭐ Concedidas pela subclasse (entram sozinhas, não contam na escolha): <b>'+granted.map(esc).join(', ')+'</b>':''}</p>
    <input id="wizSpellSearch" placeholder="Buscar magia..." value="${esc(w.spellSearch)}">
    ${cantMax?`<h4>Truques</h4><div class="wizgrid">${cant.map(sp=>btn(sp,w.cantrips,'cantrip')).join('')||'<p class="small">Nenhum truque na busca.</p>'}</div>`:''}
    <h4>Magias (nível 1–${maxLv})</h4><div class="wizgrid">${spells.map(sp=>btn(sp,w.spells,'spell')).join('')||'<p class="small">Nenhuma magia na busca.</p>'}</div>`}
  const built=buildGuidedChar({raceKey:w.raceKey,clsKey:w.clsKey,level:w.level,
    subclass:w.subclass,asiChoices:wizAsiList(w),attrsIncludeAsi:true,
    choices:w.choices,expertise:w.expertise,
    finalAttrs:finalAttrsFor(w),classSkills:w.classSkills,raceSkills:w.raceSkills,
    backgroundKey:w.backgroundKey,backgroundChoices:w.bgChoices,
    equipment:{weapons:[w.weapon],armor:w.armor,shield:w.shield,
      pack:CLASS_EQUIPMENT[w.clsKey].pack},
    cantrips:w.cantrips,spells:w.spells,raceCantrip:w.raceCantrip});
  return `<h3>8. Nome e revisão</h3>
  <label>Nome do personagem</label><input id="wizName" value="${esc(w.name)}" placeholder="Ex.: Kael, o Cinzento">
  <label>Objetivo do personagem (opcional)</label><input id="wizGoal" value="${esc(w.goal)}" placeholder="O que ele quer na campanha?">
  <div id="wizPreview"><b id="wizPreviewName">${esc(w.name||'(sem nome)')}</b> — ${race.name} · ${t.name}${built.subclassName?' ('+esc(built.subclassName)+')':''} nível ${w.level} · ⭐ ${built.xp} XP<br>
  ❤️ PV ${built.hp} · 🛡️ CA ${built.ac} · deslocamento ${fmtM(built.speedM)}${built.darkvisionM?' · visão no escuro '+built.darkvisionM+' m':''}<br>
  ${ATTRS.map(a=>a+' '+built.attrs[a]+' ('+fmtMod(modOf(built.attrs[a]))+')').join(' · ')}<br>
  Perícias: ${SKILLS.filter(sk=>built.skills[sk[0]]).map(sk=>sk[1]+' ('+(built.skillChoices.class.includes(sk[0])?'classe':(built.skillChoices.background||[]).includes(sk[0])?'antecedente':'raça')+')').join(', ')||'—'}<br>
  ${built.background?'Antecedente: <b>'+esc(built.background.name)+'</b> — '+esc(built.background.feature.name)+': '+esc(built.background.feature.desc)
    +(built.background.tools.length?'<br>Ferramentas do antecedente: '+built.background.tools.map(esc).join(', '):'')
    +(built.background.languages.length?'<br>Idiomas do antecedente: '+built.background.languages.map(esc).join(', '):'')
    +'<br>Equipamento do antecedente: '+built.background.equipment.map(esc).join(', ')+' · '+built.coins.po+' po<br>':''}
  Resistências: ${CLASS_PROFICIENCIES[w.clsKey].saves.join(' e ')} · Armaduras: ${esc(CLASS_PROFICIENCIES[w.clsKey].armorLabel)} · Armas: ${esc(CLASS_PROFICIENCIES[w.clsKey].weaponsLabel)}<br>
  Ataques: ${built.attacks.map(a=>esc(a.name)+' '+fmtMod(a.bonus)+' · '+esc(a.dmgFormula)).join(' · ')}<br>
  Magias (${built.spells.length}): ${built.spells.map(s=>esc(s.name)+(built.grantedSpells.includes(s.name)?' ⭐':'')).join(', ')||'—'}<br>
  Características: ${built.features.map(esc).join(' · ')||'—'}${built.feats.length?'<br>Talentos: '+built.feats.map(esc).join(', '):''}</div>
  ${isGM()?'<button id="wizBlank" style="width:100%;margin-top:8px" title="Criar ficha em branco para preencher na mão">Criar em branco (mestre)</button>':''}`}
function renderWizard(){
  const w=wizState;if(!w)return;
  $('#wizBody').innerHTML=`<div class="wizsteps">${WIZ_STEPS.map((l,i)=>
    `<span class="${i===w.step?'on':''}">${i+1}. ${l}</span>`).join('')}</div>
    ${wizStepHtml()}
    <div class="wiznav">
      <button id="wizBack" ${w.step===0?'disabled':''}>⬅ Voltar</button>
      ${w.step<7?`<button id="wizNext" ${wizValidStep()?'':'disabled'}>Continuar ➡</button>`
        :`<button id="wizCreate" ${wizValidStep()?'':'disabled'}>✅ Criar personagem</button>`}
    </div>`;
  bindWizard()}
function bindWizard(){
  const w=wizState,body=$('#wizBody');
  const on=(sel,fn)=>body.querySelectorAll(sel).forEach(el=>
    el.onclick=()=>fn(el));
  on('[data-wiz-race]',el=>{w.raceKey=el.dataset.wizRace;
    w.bonusChoiceAttrs=[];w.flexBonus={};
    // Perícia que virou fixa da raça sai das escolhas (não consome vaga);
    // vaga extra que sumiu também poda a escolha da raça.
    const race=RACES[w.raceKey],choice=CLASS_SKILL_CHOICES[w.clsKey];
    w.classSkills=w.classSkills.filter(k=>!race.skills.includes(k));
    if(w.classSkills.length<choice.count){
      const t=CLASS_TEMPLATES[w.clsKey];
      t.skills.forEach(k=>{if(w.classSkills.length<choice.count
        &&!w.classSkills.includes(k)&&!race.skills.includes(k)
        &&!wizBgSkills().includes(k)
        &&(choice.list==='any'||choice.list.includes(k)))
        w.classSkills.push(k)})}
    wizPruneRaceSkills();wizPruneBackground();renderWizard()});
  on('[data-wiz-bonusmode]',el=>{w.bonusMode=el.dataset.wizBonusmode;renderWizard()});
  on('[data-wiz-flex]',el=>{const[a,d]=el.dataset.wizFlex.split('|');
    const total=raceBonusTotal(RACES[w.raceKey]);
    const used=ATTRS.reduce((n,x)=>n+(w.flexBonus[x]||0),0);
    const nv=Math.max(0,Math.min(2,(w.flexBonus[a]||0)+(+d)));
    if(nv>(w.flexBonus[a]||0)&&used>=total)return;
    w.flexBonus[a]=nv;renderWizard()});
  on('[data-wiz-bonuschoice]',el=>{const a=el.dataset.wizBonuschoice;
    if(w.bonusChoiceAttrs.includes(a))
      w.bonusChoiceAttrs=w.bonusChoiceAttrs.filter(x=>x!==a);
    else if(w.bonusChoiceAttrs.length<(RACES[w.raceKey].bonusChoice||0))
      w.bonusChoiceAttrs.push(a);
    renderWizard()});
  const rs=$('#wizRaceSearch');
  if(rs)rs.oninput=()=>{w.raceSearch=rs.value;
    const pos=rs.selectionStart;renderWizard();
    const s2=$('#wizRaceSearch');if(s2){s2.focus();
      try{s2.setSelectionRange(pos,pos)}catch(e){}}};
  const ss=$('#wizSubSearch');
  if(ss)ss.oninput=()=>{w.subSearch=ss.value;
    const pos=ss.selectionStart;renderWizard();
    const s2=$('#wizSubSearch');if(s2){s2.focus();
      try{s2.setSelectionRange(pos,pos)}catch(e){}}};
  on('[data-wiz-subclass]',el=>{w.subclass=el.dataset.wizSubclass;
    // escolhas da subclasse nova (totem, manobras, companheiro, terreno...)
    choiceGroupsFor(w.clsKey,w.subclass,0,w.level,{},null,
      (w.choices||{}).pactBoon||'')
      .filter(g=>g.key!=='expertise').forEach(g=>{
        const cur=w.choices[g.key];
        const valid=g.options.map(o=>o[0]);
        if(g.multi){const keep=(Array.isArray(cur)?cur:[])
            .filter(v=>valid.includes(v)).slice(0,g.count);
          w.choices[g.key]=keep.length?keep
            :g.options.slice(0,g.count).map(o=>o[0])}
        else if(!valid.includes(cur))
          w.choices[g.key]=g.options[0][0]});
    renderWizard()});
  const f2=$('#wizFlex2'),f1=$('#wizFlex1');
  if(f2)f2.onchange=()=>{w.flex21.plus2=f2.value;renderWizard()};
  if(f1)f1.onchange=()=>{w.flex21.plus1=f1.value;renderWizard()};
  const rc=$('#wizRaceCantrip');
  if(rc)rc.onchange=()=>{w.raceCantrip=rc.value};
  on('[data-wiz-class]',el=>{w.clsKey=el.dataset.wizClass;
    wizApplyClassDefaults();renderWizard()});
  const lv=$('#wizLevel');
  if(lv)lv.onchange=()=>{w.level=clamp(Math.round(+lv.value||1),1,20);
    wizApplyClassDefaults();renderWizard()};
  body.querySelectorAll('[data-wiz-asi]').forEach(sel=>
    sel.onchange=()=>{const[l,field]=sel.dataset.wizAsi.split('|');
      const ch=w.asiChoices[l]||(w.asiChoices[l]={mode:'plus2'});
      if(field==='mode'){ch.mode=sel.value;
        if(ch.mode==='plus2'&&!ch.attr)ch.attr=t.primary;
        if(ch.mode==='plus1plus1'&&!ch.attrs)ch.attrs=['FOR','DES'];
        if(ch.mode==='feat'&&!ch.feat)ch.feat=FEATS[0].name;
        if(ch.mode!=='feat')delete ch.featAttr;
        else{const fa=featAbilityOf(featByName(ch.feat));
          if(!fa)delete ch.featAttr;
          else if(!fa.choices.includes(ch.featAttr))
            ch.featAttr=fa.choices[0]}}
      else if(field==='attrs0'||field==='attrs1'){
        ch.attrs=ch.attrs||['FOR','DES'];
        ch.attrs[field==='attrs0'?0:1]=sel.value}
      else{ch[field]=sel.value;
        if(field==='feat'){const fa=featAbilityOf(featByName(ch.feat));
          if(!fa)delete ch.featAttr;
          else if(!fa.choices.includes(ch.featAttr))
            ch.featAttr=fa.choices[0];
          const spec=FEAT_TEACH[ch.feat];
          if(spec&&spec.classChoice&&!ch.featChoices)
            ch.featChoices={classKey:'mago'};
          if(!spec)delete ch.featChoices}}
      renderWizard()});
  // ETAPA 5: campos das escolhas dos talentos que ensinam (criação).
  body.querySelectorAll('[data-wiz-tc]').forEach(sel=>
    sel.onchange=()=>{const[l,...rest]=sel.dataset.wizTc.split('|');
      const field=rest.join('|');
      const ch=w.asiChoices[l]||(w.asiChoices[l]={mode:'feat'});
      ch.featChoices=featTeachSetField(ch.featChoices||{},field,
        sel.value);
      renderWizard()});
  on('[data-wiz-choice]',el=>{
    const[key,...rest]=el.dataset.wizChoice.split('|');
    const val=rest.join('|');
    const g=choiceGroupsFor(w.clsKey,w.subclass,0,w.level,{},null,
      (w.choices||{}).pactBoon||'')
      .find(x=>x.key===key);if(!g)return;
    if(g.multi){const cur=Array.isArray(w.choices[key])
        ?w.choices[key]:[];
      w.choices[key]=cur.includes(val)?cur.filter(x=>x!==val)
        :(cur.length<g.count?[...cur,val]:cur)}
    else w.choices[key]=val;
    // CORREÇÃO FINAL 2: trocou o pacto, some a escolha do pacto
    // anterior (truques do Tomo / forma do familiar).
    if(key==='pactBoon'){
      if(val!=='tomo')delete w.choices.tomeCantrips;
      if(val!=='corrente')delete w.choices.familiarForm}
    renderWizard()});
  on('[data-wiz-expertise]',el=>{const k=el.dataset.wizExpertise;
    const allow=expertiseAllowance(w.clsKey,w.level);
    w.expertise=w.expertise||[];
    if(w.expertise.includes(k))
      w.expertise=w.expertise.filter(x=>x!==k);
    else if(w.expertise.length<allow)w.expertise.push(k);
    renderWizard()});
  on('[data-wiz-attrmethod]',el=>{w.attrMethod=el.dataset.wizAttrmethod;
    if(w.attrMethod==='compra')ATTRS.forEach(a=>
      w.baseAttrs[a]=Math.max(8,Math.min(15,w.baseAttrs[a])));
    renderWizard()});
  const roll=$('#wizRoll');
  if(roll)roll.onclick=()=>{w.rolled=rollAttrSet();
    const vals=w.rolled.map(r=>r.value).sort((a,b)=>b-a);
    const order=[CLASS_TEMPLATES[w.clsKey].primary,'CON','DES','SAB','INT','CAR','FOR']
      .filter((a,i,arr)=>arr.indexOf(a)===i);
    order.forEach((a,i)=>w.baseAttrs[a]=vals[i]);renderWizard()};
  body.querySelectorAll('[data-wiz-assign]').forEach(sel=>
    sel.onchange=()=>{const a=sel.dataset.wizAssign,v=+sel.value;
      const other=ATTRS.find(x=>x!==a&&w.baseAttrs[x]===v);
      if(other)w.baseAttrs[other]=w.baseAttrs[a]; // troca, sem repetir
      w.baseAttrs[a]=v;renderWizard()});
  on('[data-wiz-attr]',el=>{const[a,d]=el.dataset.wizAttr.split('|');
    const nv=Math.max(8,Math.min(15,w.baseAttrs[a]+(+d)));
    const test={...w.baseAttrs,[a]:nv};
    if(pointBuyCost(test)>27)return;
    w.baseAttrs[a]=nv;renderWizard()});
  on('[data-wiz-bg]',el=>{w.backgroundKey=el.dataset.wizBg;
    w.bgChoices={skills:[],tools:[],languages:[]};
    wizPruneBackground();renderWizard()});
  const bgs=$('#wizBgSearch');
  if(bgs)bgs.oninput=()=>{w.bgSearch=bgs.value;
    const pos=bgs.selectionStart;renderWizard();
    const s2=$('#wizBgSearch');if(s2){s2.focus();
      try{s2.setSelectionRange(pos,pos)}catch(e){}}};
  on('[data-wiz-bg-skill]',el=>{const k=el.dataset.wizBgSkill;
    const res=wizBackgroundResolved();
    const max=res?res.duplicateSkills.length:0;
    if(w.bgChoices.skills.includes(k))
      w.bgChoices.skills=w.bgChoices.skills.filter(x=>x!==k);
    else if(w.bgChoices.skills.length<max)w.bgChoices.skills.push(k);
    wizPruneBackground();renderWizard()});
  body.querySelectorAll('[data-wiz-bg-tool]').forEach(sel=>
    sel.onchange=()=>{w.bgChoices.tools[+sel.dataset.wizBgTool]=sel.value;
      renderWizard()});
  body.querySelectorAll('[data-wiz-bg-lang]').forEach(sel=>
    sel.onchange=()=>{w.bgChoices.languages[+sel.dataset.wizBgLang]=sel.value;
      renderWizard()});
  on('[data-wiz-skill]',el=>{const k=el.dataset.wizSkill;
    if(w.classSkills.includes(k))
      w.classSkills=w.classSkills.filter(x=>x!==k);
    else if(w.classSkills.length<wizSkillPool().classCount){
      w.classSkills.push(k);
      w.raceSkills=w.raceSkills.filter(x=>x!==k)}
    renderWizard()});
  on('[data-wiz-race-skill]',el=>{const k=el.dataset.wizRaceSkill;
    if(w.raceSkills.includes(k))
      w.raceSkills=w.raceSkills.filter(x=>x!==k);
    else if(w.raceSkills.length<wizSkillPool().raceCount
      &&!w.classSkills.includes(k))w.raceSkills.push(k);
    renderWizard()});
  on('[data-wiz-weapon]',el=>{w.weapon=el.dataset.wizWeapon;renderWizard()});
  on('[data-wiz-armor]',el=>{w.armor=el.dataset.wizArmor;renderWizard()});
  const sh=$('#wizShield');
  if(sh)sh.onchange=()=>{w.shield=sh.checked};
  const search=$('#wizSpellSearch');
  if(search)search.oninput=()=>{w.spellSearch=search.value;
    const pos=search.selectionStart;renderWizard();
    const s2=$('#wizSpellSearch');if(s2){s2.focus();
      try{s2.setSelectionRange(pos,pos)}catch(e){}}};
  const t=CLASS_TEMPLATES[w.clsKey];
  on('[data-wiz-cantrip]',el=>{const n=el.dataset.wizCantrip;
    if(w.cantrips.includes(n))w.cantrips=w.cantrips.filter(x=>x!==n);
    else if(w.cantrips.length<cantripsKnownFor(w.clsKey,w.level,w.subclass))
      w.cantrips.push(n);
    renderWizard()});
  on('[data-wiz-spell]',el=>{const n=el.dataset.wizSpell;
    const fin=finalAttrsFor(w);
    const max=spellsToChooseFor(w.clsKey,w.level,modOf(fin[castAttrFor(w.clsKey,w.subclass)]),w.subclass);
    if(w.spells.includes(n))w.spells=w.spells.filter(x=>x!==n);
    else if(w.spells.length<max)w.spells.push(n);
    renderWizard()});
  const nameEl=$('#wizName'),goalEl=$('#wizGoal');
  if(nameEl)nameEl.oninput=()=>{w.name=nameEl.value;
    const pv=$('#wizPreviewName');
    if(pv)pv.textContent=w.name.trim()||'(sem nome)';
    const b=$('#wizCreate');if(b)b.disabled=!wizValidStep()};
  if(goalEl)goalEl.oninput=()=>{w.goal=goalEl.value};
  const back=$('#wizBack'),next=$('#wizNext'),create=$('#wizCreate');
  if(back)back.onclick=()=>{w.step=Math.max(0,w.step-1);renderWizard()};
  if(next)next.onclick=()=>{w.step=Math.min(7,w.step+1);renderWizard()};
  if(create)create.onclick=()=>createGuidedCharacter(false);
  const blank=$('#wizBlank');
  if(blank)blank.onclick=()=>createGuidedCharacter(true)}
const COMPANION_STATS={
 lobo:{name:'Lobo',hp:11,ac:13,speedM:12,emoji:'🐺',color:'#94a3b8',
  attrs:{FOR:12,DES:15,CON:12,INT:3,SAB:12,CAR:6},
  attacks:[['Mordida',4,'2d4+2','perfurante',1.5,'derruba se falhar em FOR CD 11']]},
 pantera:{name:'Pantera',hp:13,ac:12,speedM:15,emoji:'🐆',color:'#a16207',
  attrs:{FOR:14,DES:15,CON:10,INT:3,SAB:14,CAR:7},
  attacks:[['Mordida',4,'1d6+2','perfurante',1.5,''],['Garras',4,'1d4+2','cortante',1.5,'']]},
 'urso-negro':{name:'Urso Negro',hp:19,ac:11,speedM:12,emoji:'🐻',color:'#78350f',
  attrs:{FOR:15,DES:10,CON:14,INT:2,SAB:12,CAR:7},size:2,
  attacks:[['Mordida',3,'1d6+2','perfurante',1.5,''],['Garras',3,'2d4+2','cortante',1.5,'']]},
 javali:{name:'Javali',hp:11,ac:11,speedM:12,emoji:'🐗',color:'#92400e',
  attrs:{FOR:13,DES:11,CON:12,INT:2,SAB:9,CAR:5},
  attacks:[['Presas',3,'1d6+1','cortante',1.5,'investida: +1d6 e derruba']]},
 'falcão':{name:'Falcão',hp:5,ac:13,speedM:3,emoji:'🦅',color:'#38bdf8',
  attrs:{FOR:5,DES:16,CON:8,INT:2,SAB:14,CAR:6},
  attacks:[['Garras',5,'1d4+3','cortante',1.5,'voo 18 m']]},
 'cobra-venenosa':{name:'Cobra Venenosa',hp:5,ac:13,speedM:9,emoji:'🐍',color:'#22c55e',
  attrs:{FOR:2,DES:16,CON:11,INT:1,SAB:10,CAR:3},
  attacks:[['Mordida',5,'1d4+3','perfurante',1.5,'+ veneno 2d4 (CON CD 10 p/ metade)']]},
 'cão':{name:'Cão de Guarda',hp:11,ac:12,speedM:12,emoji:'🐕',color:'#d97706',
  attrs:{FOR:13,DES:14,CON:12,INT:3,SAB:12,CAR:7},
  attacks:[['Mordida',3,'1d6+1','perfurante',1.5,'derruba se falhar em FOR CD 11']]},
 texugo:{name:'Texugo',hp:7,ac:10,speedM:9,emoji:'🦡',color:'#78716c',
  attrs:{FOR:4,DES:11,CON:15,INT:2,SAB:12,CAR:5},
  attacks:[['Mordida',2,'1d4-1','perfurante',1.5,''],['Garras',2,'1d4-1','cortante',1.5,'']]}};
// Cria ficha + token do companheiro do Mestre das Feras ao lado do dono.
function spawnCompanion(owner,kind){
  const st=COMPANION_STATS[kind]||COMPANION_STATS.lobo;
  if(S.chars.some(c=>c.companionOf===owner.id))return null;
  const prof=charProfBonus(owner);
  const hp=Math.max(st.hp,4*(owner.level||1));
  // ETAPA 4 RODADA 2: o bônus de proficiência do dono entra TAMBÉM
  // no DANO (soma no termo fixo da fórmula) e nas resistências
  // (proficiente em TODAS, PHB) — antes só constava no texto.
  const dmgComProf=f=>{const m=/^(\d+d\d+)([+-]\d+)?$/.exec(String(f||'').trim());
    if(!m)return f;const flat=(m[2]?parseInt(m[2],10):0)+prof;
    return m[1]+(flat>=0?'+':'')+flat};
  const c=migrateChar5e({id:uid(),kind:'npc',color:st.color,
    name:st.name+' de '+owner.name,cls:'Companheiro do patrulheiro',
    level:owner.level||1,hp,hpMax:hp,ac:st.ac+prof,
    attrs:{...st.attrs},goal:'Proteger '+owner.name+'.',
    speedM:st.speedM,emoji:st.emoji,companionOf:owner.id,
    saves:{FOR:true,DES:true,CON:true,INT:true,SAB:true,CAR:true},
    // Fúria da Besta (nv 11): o companheiro ataca 2× na ação dele.
    attacksPerAction:(owner.level||1)>=11?2:1,
    traits:'Companheiro do Mestre das Feras: soma a proficiência do dono '
      +'(+'+prof+') em CA, ataques, dano, resistências e perícias. '
      +'Age no turno do dono.',
    attacks:st.attacks.map(a=>sanitizeAttack({name:a[0],
      bonus:a[1]+prof,dmgFormula:dmgComProf(a[2]),dmgType:a[3],rangeM:a[4],
      props:a[5]||''}))});
  S.chars.push(c);
  const ownerTok=scene().tokens.find(t=>t.charId===owner.id);
  const t=tok(c.name,ownerTok?ownerTok.x+1:3,ownerTok?ownerTok.y:3,
    hp,c.ac,st.color,{initMod:modOf(st.attrs.DES),charId:c.id,
    size:st.size||1});
  t.emoji=st.emoji;t.hpMax=hp;scene().tokens.push(t);
  return{c,token:t}}
function placeCharToken(c){
  if(scene().tokens.some(t=>t.charId===c.id))return null;
  const t=tok(c.name,2,2,c.hp,c.ac,c.color||'#8b5cf6',
    {initMod:initiativeBonus(c),charId:c.id,darkvisionM:c.darkvisionM||0});
  // Sem retrato: token gerado — ícone da classe (jogador) ou da ficha.
  if(!t.img&&!t.emoji){const st=classTokenStyle(c);
    if(st)t.emoji=st.icon;else if(c.emoji)t.emoji=c.emoji}
  t.hpMax=effectiveHpMax(c);t.hpTemp=c.hpTemp||0;
  t.conditions=[...(c.conditions||[])];
  scene().tokens.push(t);return t}
function createGuidedCharacter(blank){
  const w=wizState;if(!w)return;
  if(!playerCharLimitGate()){ // chamada direta também respeita (anim11)
    $('#charWizardOverlay').classList.remove('on');return}
  const colors=['#22d3ee','#8b5cf6','#4ade80','#f59e0b','#f472b6','#38bdf8'];
  const color=colors[S.chars.filter(c=>c.kind==='player').length%colors.length];
  let c;
  if(blank){c=newChar('player',w.name.trim()||'Novo personagem','',
    w.level,20,12,{FOR:10,DES:10,CON:10,INT:10,SAB:10,CAR:10},
    color,w.goal||'')}
  else{const built=buildGuidedChar({raceKey:w.raceKey,clsKey:w.clsKey,
      level:w.level,subclass:w.subclass,asiChoices:wizAsiList(w),
      attrsIncludeAsi:true,choices:w.choices,expertise:w.expertise,
      finalAttrs:finalAttrsFor(w),
      classSkills:w.classSkills,raceSkills:w.raceSkills,
      backgroundKey:w.backgroundKey,backgroundChoices:w.bgChoices,
      equipment:{weapons:[w.weapon],armor:w.armor,shield:w.shield,
        pack:CLASS_EQUIPMENT[w.clsKey].pack},
      cantrips:w.cantrips,spells:w.spells,raceCantrip:w.raceCantrip});
    c=migrateChar5e({id:uid(),kind:'player',color,
      name:w.name.trim(),goal:w.goal||'',...built})}
  // Dono do personagem (anim11): quem cria logado como jogador é o
  // dono — é isso que o limite por jogador conta. Criação do mestre
  // fica sem dono até ele vincular o personagem a um usuário.
  if(!isGM()&&SESSION&&SESSION.userId)c.ownerUserId=SESSION.userId;
  S.chars.push(c);placeCharToken(c);
  if(c.clsKey==='patrulheiro'&&c.subclass==='mestre-feras'
     &&c.choices&&c.choices.companion)spawnCompanion(c,c.choices.companion);
  expandedChars.add(c.id);
  if(!isGM()&&SESSION){SESSION.charId=c.id;
    try{localStorage.setItem('vtt-session',JSON.stringify(SESSION))}catch(e){}
    if(typeof syncPlayerAction==='function')
      syncPlayerAction({type:'charCreate',char:c})}
  save();renderChars();renderCombat();renderEditor();draw();
  $('#charWizardOverlay').classList.remove('on');
  openSheetWindow(c.id);
  addChat('Sistema','🧙 Personagem criado: <b>'+esc(c.name)+'</b>'
    +(c.race?' — '+esc(c.race):'')+(c.cls?' · '+esc(c.cls)
      +(c.subclassName?' ('+esc(c.subclassName)+')':'')+' nível '+c.level:'')
    +(c.background?' · antecedente '+esc(c.background.name):'')
    +'. Token colocado na cena '+esc(scene().name)+'.',
    false,{noSync:!isGM()});
  showToast('🧙 '+c.name+' criado e vinculado'+(isGM()?'':' ao seu usuário')+'.')}
function ensureUsers(){
  if(!Array.isArray(S.users)||!S.users.length){
    S.users=[{id:uid(),name:'Mestre',role:'gm',passHash:'',charId:null}];
    S.chars.filter(c=>c.kind==='player').forEach(c=>
      S.users.push({id:uid(),name:c.name,role:'player',passHash:'',charId:c.id}));
  }
  if(!S.users.some(u=>u.role==='gm'))
    S.users.unshift({id:uid(),name:'Mestre',role:'gm',passHash:'',charId:null});
  S.users.forEach(u=>{if(u.passHash===undefined)u.passHash='';
    if(u.charId&&!S.chars.some(c=>c.id===u.charId))u.charId=null});
  // Limite de personagens (anim11): padrão 1 p/ jogador, teto 10.
  // Dono (ownerUserId) nasce na criação (local e na validação do
  // mestre) e no vínculo feito em 👥 Usuários — NÃO é carimbado
  // aqui: carimbar pelo vínculo atual faria o personagem padrão
  // "Jogador 1" contar p/ sempre contra o amigo que o mestre
  // desvinculou para ele criar o dele.
  S.users.forEach(u=>{if(u.role==='player')u.charLimit=charLimitFor(u)});
}
const gmUser=()=>S.users.find(u=>u.role==='gm');
// Senha guardada só como hash (SHA-256; fallback simples sem crypto.subtle).
// Proteção leve de mesa entre amigos, não segurança forte.
async function hashPassword(pw,forceFnv){
  const data='as-chaves-de-cinza:'+pw;
  if(!forceFnv&&window.crypto&&crypto.subtle&&crypto.subtle.digest){
    try{const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));
      return 'sha256:'+[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('')}catch(e){}
  }
  let h=5381;for(let r=0;r<50;r++)for(let i=0;i<data.length;i++)h=((h<<5)+h+data.charCodeAt(i))>>>0;
  return 'fnv:'+h.toString(16);
}
async function verifyPassword(pw,stored){
  if(!stored)return true;
  return (await hashPassword(pw,stored.startsWith('fnv:')))===stored;
}
// Etapa 2: o hash da senha NUNCA vai para a rede. No login online o
// jogador manda só uma "prova": PBKDF2 (100 mil voltas) do hash da
// senha digitada, amarrada à tentativa (attemptId único) e ao usuário.
// O mestre, que tem o hash guardado local, calcula a prova esperada e
// responde sim/não. Prova capturada não serve p/ outra tentativa
// (attemptId muda) nem revela a senha; limite honesto: quem já está na
// sala e capturar a prova pode testar senhas fracas fora da mesa
// (o PBKDF2 deixa isso lento) — não reutilize senha importante.
const userHasPass=u=>!!(u&&(u.passHash||u.hasPass));
async function loginProofFor(passHash,attemptId,userId){
  const material='as-chaves-login:'+attemptId+':'+userId+':'
    +(passHash||'sem-senha');
  if(typeof window!=='undefined'&&window.crypto&&crypto.subtle
     &&crypto.subtle.importKey&&crypto.subtle.deriveBits){
    try{const key=await crypto.subtle.importKey('raw',
        new TextEncoder().encode(material),'PBKDF2',false,['deriveBits']);
      const bits=await crypto.subtle.deriveBits(
        {name:'PBKDF2',salt:new TextEncoder().encode('vtt-login:'+attemptId),
         iterations:100000,hash:'SHA-256'},key,256);
      return 'pbkdf2:'+[...new Uint8Array(bits)]
        .map(b=>b.toString(16).padStart(2,'0')).join('')}catch(e){}}
  let x=5381;for(let r=0;r<50000;r++)
    for(let i=0;i<material.length;i++)
      x=((x<<5)+x+material.charCodeAt(i))>>>0;
  return 'fnv:'+x.toString(16)}
let SESSION=null;
try{SESSION=JSON.parse(localStorage.getItem('vtt-session'))}catch(e){}
const sessionUser=()=>SESSION?S.users.find(u=>u.id===SESSION.userId):null;
function validateSession(){
  if(!SESSION)return;
  const u=sessionUser();
  if(!u){SESSION=null;try{localStorage.removeItem('vtt-session')}catch(e){}return}
  SESSION.role=u.role;SESSION.charId=u.charId||null;SESSION.name=u.name;
}
const isGM=()=>!!(SESSION&&SESSION.role==='gm');
const myChar=()=>SESSION&&SESSION.charId?S.chars.find(c=>c.id===SESSION.charId):null;
// ===== Limite de personagens por jogador (anim11, pedido do Nathan) =====
// Padrão Roll20: cada jogador cria NO MÁXIMO 1 personagem de jogador;
// o mestre libera mais (campo charLimit do usuário, em 👥 Usuários).
// NPC/monstro é do mestre e não conta; reduzir o limite não apaga
// personagem — só impede criar outros enquanto estiver acima dele.
const DEFAULT_CHAR_LIMIT=1,MAX_CHAR_LIMIT=10;
function userById(id){return (S.users||[]).find(u=>u&&u.id===id)||null}
function charLimitFor(u){const n=u?Math.round(+u.charLimit):NaN;
  return Number.isFinite(n)&&n>=0?Math.min(MAX_CHAR_LIMIT,n)
    :DEFAULT_CHAR_LIMIT}
function ownedPlayerChars(userId){if(!userId)return[];
  const u=userById(userId);
  return S.chars.filter(c=>c&&c.kind==='player'
    &&(c.ownerUserId===userId||!!(u&&u.charId&&u.charId===c.id)))}
function playerCharCount(userId){return ownedPlayerChars(userId).length}
function canCreatePlayerChar(userId){if(!userId)return true;
  const u=userById(userId);
  if(!u||u.role==='gm')return true;
  return playerCharCount(userId)<charLimitFor(u)}
function charLimitBlockMsg(userId){const u=userById(userId);
  const n=playerCharCount(userId),lim=charLimitFor(u);
  return 'Você já tem '+n+' personagem'+(n===1?'':'s')
    +' — seu limite é '+lim+'. Peça ao mestre para liberar outro '
    +'(👥 Usuários).'}
function playerCharLimitGate(){ // true = pode abrir/criar; false = barrado
  if(isGM()||!SESSION||!SESSION.userId)return true;
  if(canCreatePlayerChar(SESSION.userId))return true;
  showToast('🧙 '+charLimitBlockMsg(SESSION.userId));return false}
function canControl(t){if(isGM())return true;
  if(S.paused)return false; // jogo pausado: jogador não move nem edita
  return !!(SESSION&&t.charId&&t.charId===SESSION.charId)}
function syncCharHp(t){if(!t.charId)return;const c=S.chars.find(x=>x.id===t.charId);
  if(c){const effMax=Math.max(1,Math.round(+t.hpMax||1));
    const aidHp=(c.activeEffects||[])
      .reduce((n,e)=>n+Math.max(0,+e.aidHp||0),0);
    const withAid=clampExhaustion(c.exhaustion)>=4?effMax*2:effMax;
    c.hpMax=Math.max(1,withAid-aidHp);
    c.hp=clampHpValue(c,t.hp);c.hpTemp=Math.max(0,t.hpTemp||0);
    t.hp=c.hp;t.hpMax=effectiveHpMax(c);
    c.ac=t.ac;c.name=t.name;
    migrateCharStage3(c);
    if(c.hp>0&&(c.deathSaves.success||c.deathSaves.fail||c.deathSaves.dead)){
      resetDeathSaves(c);removeCharConditions(c,['caido','inconsciente','morto'])}
    if(c.kind==='player'&&c.hp<=0)addCharConditions(c,['caido','inconsciente'])}}
function syncTokenHp(c){migrateCharStage3(c);
  if(c.hp>0&&(c.deathSaves.success||c.deathSaves.fail||c.deathSaves.dead)){
    resetDeathSaves(c);removeCharConditions(c,['caido','inconsciente','morto'])}
  if(c.kind==='player'&&c.hp<=0)addCharConditions(c,['caido','inconsciente']);
  c.hp=clampHpValue(c,c.hp);
  S.scenes.forEach(s=>s.tokens.forEach(t=>{if(t.charId===c.id){
  // 🐺 Forma Selvagem (anim12): o token mostra os PV/CA da forma;
  // os PV verdadeiros ficam guardados na ficha (c.hp/c.hpMax).
  if(c.wildShape){t.hp=c.wildShape.hp;t.hpMax=c.wildShape.hpMax;
    t.hpTemp=c.hpTemp||0;t.ac=c.wildShape.ac;
    t.initMod=initiativeBonus(c);return}
  t.hp=c.hp;t.hpMax=effectiveHpMax(c);t.hpTemp=c.hpTemp||0;t.ac=c.ac;
  t.initMod=initiativeBonus(c)}}))}
// Dano/cura no token: PV temporário absorve primeiro (ficha vinculada manda).
function damageToken(t,amount,opts){opts=opts||{};const c=charOfToken(t);
  if(c){damageChar(c,amount,{...opts,targetToken:t})}
  else{const mod=modifyDamageAmount({token:t,amount,
      dmgType:opts.dmgType,sourceKind:opts.sourceKind});
    amount=mod.amount;opts._finalAmount=amount;opts._damageNotes=mod.notes;
    if(mod.notes.length&&!opts.quietNotes)
      actionChat('Sistema',mod.notes.join('<br>')+' em <b>'
        +esc(t.name)+'</b>.',opts);
    const retaliation=retaliationForHit(null,t,
      opts.attackerChar||(opts.attackerCharId
        ?S.chars.find(x=>x.id===opts.attackerCharId):null),
      opts.attackerToken||null,!!opts.melee,opts);
    const wasAbove=t.hp>0;applyDamageToPool(t,amount);
    if(amount>0)[...(t.activeEffects||[])].forEach(e=>{
      if(e.endsOnDamage)endActiveEffect(e,'sofreu dano — acordou',opts);
      else if(e.repeatWhen==='damage'&&e.repeatSaveAttr)
        rollRepeatSave(e,null,t,opts)});
    if((+t.hpTemp||0)<=0)[...(t.activeEffects||[])]
      .filter(e=>e.agathysAmount>0)
      .forEach(e=>endActiveEffect(e,'PV temporário acabou',opts));
    if(t.hp<=0){t.conditions=t.conditions||[];
      ['morto','caido'].forEach(cd=>{if(!t.conditions.includes(cd))
        t.conditions.push(cd)})}
    if(amount>0)applyRetaliation(retaliation,opts)}}
function healToken(t,amount,opts){opts=opts||{};const c=charOfToken(t);
  if(c){healChar(c,amount,opts)}
  else{applyHealToPool(t,amount);
    if(t.hp>0)t.conditions=(t.conditions||[])
      .filter(x=>x!=='morto'&&x!=='caido')}}
function setSession(sess){SESSION=sess;
  try{sess?localStorage.setItem('vtt-session',JSON.stringify(sess)):localStorage.removeItem('vtt-session')}catch(e){}
  applyPermissions();renderAll();
  if(FB.connected&&FB.presenceRef){
    if(sess)FB.presenceRef.set({nome:isGM()?SESSION.name:(myChar()?myChar().name:SESSION.name),
      papel:isGM()?'mestre':'jogador',userId:SESSION.userId,
      authUid:FB.authUid||null,inviteId:(localInvite()||{}).id||null,ts:Date.now()});
    else FB.presenceRef.remove();
  }
  if(FB.connected&&isGM()){fbPushState();
    if(typeof fbSweepLoginAttempts==='function')fbSweepLoginAttempts()}}
function applyPermissions(){validateSession();
  document.body.classList.toggle('player',!isGM());
  const c=myChar();
  $('#userChip').textContent=!SESSION?'👤 —':isGM()?'👑 '+SESSION.name:'🧙 '+(c?c.name:SESSION.name);
  const warn=$('#gmPassWarn');
  if(warn)warn.style.display=(isGM()&&gmUser()&&!gmUser().passHash)?'':'none';
  const nameEl=$('#chatName');
  nameEl.value=!SESSION?'':isGM()?SESSION.name:(c?c.name:SESSION.name);nameEl.disabled=true;
  if(!isGM()&&(tool.startsWith('fog')||tool==='draw'||WALL_TYPES.includes(tool)||tool==='wallSelect'))setTool('select');
  if(!isGM())viewAsPlayer=false;
  document.body.classList.toggle('preview',viewAsPlayer);
  $('#previewBanner').style.display=viewAsPlayer?'flex':'none';
  $('#pauseBanner').style.display=S.paused?'block':'none';
  const pb=$('#btnPause');if(pb)pb.textContent=S.paused?'▶️ Retomar':'⏸️ Pausar';
  renderSceneTabs();renderOnlineBox();renderWallBar();draw()
  $('#journal').readOnly=!isGM();
  $('#loginOverlay').classList.toggle('on',!SESSION);
  renderLoginUsers();updateSyncUI()}
