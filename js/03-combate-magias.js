/* As Chaves de Cinza — Chat, combate, ataques, magias, efeitos e compêndio (runtime).
   Script clássico (sem módulos) p/ funcionar via file://; carregado
   na ordem pelo index.html. Não mude a ordem sem testar. */
// ---------- Chat e dados ----------
let secretRollState=false; // 🤫 rolagem secreta (só mestre; não sincroniza)
function isSecretRoll(){return secretRollState&&isGM()&&!viewAsPlayer}
['secretRollChat','secretRollSheet'].forEach(id=>{const el=document.getElementById(id);
  if(el)el.onchange=e=>{secretRollState=!!e.target.checked;
    ['secretRollChat','secretRollSheet'].forEach(id2=>{
      const el2=document.getElementById(id2);if(el2)el2.checked=secretRollState})}});
function addChat(who,html,fromRemote,opts){opts=opts||{};
  const m={id:opts.msgId||uid(),who,html};
  // CORREÇÃO FINAL 1: sussurro integrado do canal próprio
  // (salas/<sala>/sussurros) é LOCAL deste aparelho — a marca
  // whisperLocal faz a mensagem sobreviver à troca de estado
  // remoto sem NUNCA entrar no estado compartilhado.
  if(opts.whisperLocal)m.whisperLocal=true;
  if(opts.secret&&isGM())m.secret=true; // só o mestre vê; fora do push p/ jogadores
  // gmHtml: versão completa SÓ do mestre (ex.: detalhamento do dano
  // de monstro). html é a versão pública; gmHtml NUNCA entra no
  // payload do jogador (buildPlayerState só copia html/dice público).
  if(opts.gmHtml&&opts.gmHtml!==html)m.gmHtml=opts.gmHtml;
  // dice: rolagem p/ cair na tela {rolls:[{sides,values,secret}],
  // total, dmgTotal, crit, fail, label}. Grupo secret = dano de
  // monstro: jogador vê só o total (publicDicePayload tira os dados).
  if(opts.dice&&Array.isArray(opts.dice.rolls)&&opts.dice.rolls.length)
    m.dice=opts.dice;
  // ETAPA 10 + CORREÇÃO FINAL 1: sussurro carrega a marca de
  // envolvidos {from,to} — o renderChat só exibe p/ eles e p/ o
  // mestre. O TEXTO não viaja mais no estado: sussurros chegam
  // pelo canal próprio (sussurros no RTDB, js/11) e são
  // integrados como mensagens LOCAIS (whisperLocal); o
  // buildPlayerState filtra qualquer mensagem com marca de
  // sussurro do payload compartilhado.
  if(opts.whisper&&opts.whisper.to)
    m.whisper={from:String(opts.whisper.from||'').slice(0,60),
      to:String(opts.whisper.to||'').slice(0,60),
      fromName:String(opts.whisper.fromName||'').slice(0,80),
      toName:String(opts.whisper.toName||'').slice(0,80)};
  S.chat.push(m);
  if(S.chat.length>200)S.chat=S.chat.slice(-200);save();renderChat();
  if(!fromRemote&&!opts.noSync&&!m.secret&&typeof syncPlayerAction==='function')
    syncPlayerAction({type:'chat',msg:m});
  return m}
function chatHtmlForViewer(m){
  return (isGM()&&!viewAsPlayer&&m.gmHtml)?m.gmHtml:m.html}
function renderChat(){$('#chatlog').innerHTML=[...S.chat]
  .filter(m=>(!m.secret||(isGM()&&!viewAsPlayer))
    // ETAPA 10: sussurro só aparece p/ os envolvidos e o mestre.
    &&(!m.whisper||typeof chatMsgVisible!=='function'
      ||chatMsgVisible(m,currentChatViewer()))).reverse().map(m=>
  `<div class="msg"><span class="who">${esc(m.who)}</span><br>${chatHtmlForViewer(m)}</div>`).join('');
  maybeShowDiceOverlay();
  if(typeof renderOAWindow==='function')renderOAWindow();
  const rxnResolved=typeof resolvedReactionIdsFromChat==='function'
    ?resolvedReactionIdsFromChat():new Set();
  $$('#chatlog [data-chat-action]').forEach(b=>{
    const kind=b.dataset.stateKind,id=b.dataset.stateId;
    const alive=kind==='pending'?(S.pendingDamage||[]).some(x=>x.id===id)
      :kind==='force'?(S.pendingForce||[]).some(x=>x.id===id)
      :kind==='conc'?(S.pendingConc||[]).some(x=>x.id===id)
      :kind==='levelup'?(S.pendingLevelUp||[]).some(x=>x.id===id)
      :kind==='group'?(S.pendingDamage||[]).some(x=>x.groupId===id)
      :kind==='reaction-group'
        ?(S.pendingReactionGroups||[]).some(x=>x.id===id)
      :kind==='oa'?(S.pendingOA||[]).some(x=>x.id===id)
      :kind==='grapple'
        ?(typeof reactionAuthority==='function'&&reactionAuthority()
          ?(S.pendingGrapple||[]).some(x=>x.id===id)
          :!(typeof dismissedGrappleIds!=='undefined'
            &&dismissedGrappleIds.has(id)))
      :kind==='reaction'
        ?(typeof reactionAuthority==='function'&&reactionAuthority()
          ?(S.pendingReactions||[]).some(x=>x.id===id)
          :!rxnResolved.has(id)
            &&!(typeof dismissedReactionIds!=='undefined'
              &&dismissedReactionIds.has(id))
            &&!(+b.dataset.rxnExpires
              &&+b.dataset.rxnExpires<Date.now()))
      :true;
    if(!alive){b.disabled=true;b.textContent='✓ resolvido'}
    else b.onclick=()=>handleChatAction(b.dataset.chatAction,id,b)});
  if(typeof ensureReactionTimers==='function')ensureReactionTimers();
  if(typeof renderReactionWindow==='function')renderReactionWindow()}
const rollDie=s=>1+Math.floor(Math.random()*s);
function roll(sides){const qty=clamp(+$('#diceQty').value||1,1,50),mod=+$('#diceMod').value||0,mode=$('#diceMode').value;
  const who=$('#chatName').value||'Mestre';let rolls=[],detail='',total=0,cls='',rawRolls=null;
  if(sides===20&&mode!=='normal'&&qty===1){const a=rollDie(20),b=rollDie(20);
    const pick=mode==='adv'?Math.max(a,b):Math.min(a,b);rolls=[pick];rawRolls=[a,b];total=pick+mod;
    detail=`d20 (${mode==='adv'?'vantagem':'desvantagem'}): [${a}, ${b}] → ${pick}${mod?` ${mod>0?'+':'−'} ${Math.abs(mod)}`:''}`;
    if(pick===20)cls='crit';if(pick===1)cls='fail';
  }else{for(let i=0;i<qty;i++)rolls.push(rollDie(sides));
    total=rolls.reduce((a,b)=>a+b,0)+mod;
    detail=`${qty}d${sides}: [${rolls.join(', ')}]${mod?` ${mod>0?'+':'−'} ${Math.abs(mod)}`:''}`;
    if(sides===20&&qty===1){if(rolls[0]===20)cls='crit';if(rolls[0]===1)cls='fail'}}
  const tag=cls==='crit'?' 🌟 CRÍTICO!':cls==='fail'?' 💀 FALHA CRÍTICA!':'';
  const sec=isSecretRoll();
  addChat(who,(sec?'🤫 <span class="small">(rolagem secreta — só você vê)</span><br>':'')
    +`${detail}<br><span class="big ${cls}">${total}</span><span class="${cls}">${tag}</span>`,
    false,{secret:sec,dice:{rolls:[{sides,values:rawRolls||rolls}],
      total,crit:cls==='crit',fail:cls==='fail',label:who+' rolou'}})}
$('#diceBtns').innerHTML=[4,6,8,10,12,20,100].map(d=>`<button data-d="${d}" title="Rolar d${d}">d${d}</button>`).join('')+
  `<button id="btnFallDamage" class="gm-only" title="Mestre: dano de queda no token selecionado — abre a janela de Queda Suave antes de aplicar">🪂 Queda</button>`+
  `<button id="btnClearChat" class="gm-only" title="Limpar o histórico do chat (só o mestre)">Limpar</button>`;
$$('#diceBtns [data-d]').forEach(b=>b.onclick=()=>roll(+b.dataset.d));
$('#btnClearChat').onclick=()=>{S.chat=[];save();renderChat()};
$('#btnFallDamage').onclick=()=>{
  if(!isGM()||viewAsPlayer)return;
  const t=scene().tokens.find(x=>x.id===selId);
  if(!t){showToast('🪂 Selecione o token que está caindo primeiro.');
    return}
  const raw=prompt('Dano de queda em '+t.name+' (ex.: 12 p/ 12 m):','');
  const amount=Math.max(0,Math.round(+String(raw||'').replace(',','.')||0));
  if(!amount)return;
  const c=charOfToken(t);
  if(c)applyFallDamage(c,amount,{targetToken:t});
  else damageToken(t,amount,{sourceKind:'fall',source:'Queda',
    dmgType:'contundente'});
  save();renderChars();renderEditor();draw()};
$('#chatText').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.value.trim()){
  // ETAPA 10: comandos /r (rolar) e /s (sussurro) são tratados
  // antes — o que não for comando segue como mensagem comum.
  if(typeof tryChatCommand==='function'&&tryChatCommand(e.target.value)){e.target.value='';return}
  addChat($('#chatName').value||'Mestre',esc(e.target.value.trim()));e.target.value=''}});
// ---------- Combate ----------
function tokenByIdAnyScene(id){for(const sc of S.scenes){
  const t=sc.tokens.find(x=>x.id===id);if(t)return t}return null}
function refreshInitMods(){S.combat.list.forEach(x=>{
  const t=tokenByIdAnyScene(x.tokenId),c=t?charOfToken(t):null;
  if(c){x.mod=initiativeBonus(c);x.name=c.name}
  else if(t){x.mod=t.initMod||0;x.name=t.name}})}
function addToInit(t){if(S.combat.list.some(x=>x.tokenId===t.id))return;
  const c=charOfToken(t);
  S.combat.list.push({tokenId:t.id,name:t.name,init:null,econ:freshEcon(),
    mod:c?initiativeBonus(c):(t.initMod||0)});save();renderCombat()}
// ----- Economia do turno: acao, acao bonus, reacao e movimento -----
function freshEcon(){return{actionUsed:false,bonusUsed:false,reactionUsed:false,
  moveUsedM:0,dashCount:0,attacksUsed:0,castBonusSpell:false,
  castActionSpellLevel:null,disengaged:false,readied:null,
  lifedrinkerUsed:false,sneakUsed:false,
  // ETAPA 5 (talentos): marcas do turno.
  savageUsed:false,piercerUsed:false,slasherUsed:false,
  crusherUsed:false,gwmBonusReady:false,attackedThisTurn:false,
  oneHandAttacked:false,unarmedHit:false,loadedAtkIds:[],
  meleeAttackedIds:[]}}
function entryEcon(entry){if(!entry.econ||typeof entry.econ!=='object')
    entry.econ=freshEcon();
  const e=entry.econ;
  e.actionUsed=!!e.actionUsed;e.bonusUsed=!!e.bonusUsed;
  e.reactionUsed=!!e.reactionUsed;
  if(!(e.moveUsedM>=0))e.moveUsedM=0;
  if(!(e.dashCount>=0))e.dashCount=0;
  if(!(e.attacksUsed>=0))e.attacksUsed=0;
  // Campos novos (D13): normaliza com padrão seguro quando o econ veio
  // de estado antigo/rede sem eles (buildPlayerState monta o seu em js/06).
  e.castBonusSpell=!!e.castBonusSpell;
  if(e.castActionSpellLevel===undefined||e.castActionSpellLevel===null)
    e.castActionSpellLevel=null;
  else e.castActionSpellLevel=Math.max(0,+e.castActionSpellLevel||0);
  e.disengaged=!!e.disengaged;
  if(e.readied===undefined)e.readied=null;
  e.sneakUsed=!!e.sneakUsed; // Ataque Furtivo: 1× por turno (anim12)
  // ETAPA 5 (talentos): normaliza as marcas do turno.
  e.savageUsed=!!e.savageUsed;e.piercerUsed=!!e.piercerUsed;
  e.slasherUsed=!!e.slasherUsed;e.crusherUsed=!!e.crusherUsed;
  e.gwmBonusReady=!!e.gwmBonusReady;
  e.attackedThisTurn=!!e.attackedThisTurn;
  e.oneHandAttacked=!!e.oneHandAttacked;e.unarmedHit=!!e.unarmedHit;
  if(!Array.isArray(e.loadedAtkIds))e.loadedAtkIds=[];
  if(!Array.isArray(e.meleeAttackedIds))e.meleeAttackedIds=[];
  return e}
function combatEntryForToken(t){return t?S.combat.list.find(x=>x.tokenId===t.id)||null:null}
function currentCombatEntry(){return S.combat.active
  ?S.combat.list[S.combat.turn]||null:null}
function isTokenTurn(t){const cur=currentCombatEntry();
  return !!(cur&&t&&cur.tokenId===t.id)}
function tokenSpeedM(t){const c=t?charOfToken(t):null;
  let base=c&&c.speedM>0?c.speedM:9;
  const fx=effectsOfToken(t);
  if(fx.some(e=>e.speedZero))return 0;
  fx.forEach(e=>{base+=+e.speedBonusM||0;
    if(e.speedMult!==null&&e.speedMult!==undefined)base*=e.speedMult;
    if(e.flySpeedM>0)base=Math.max(base,e.flySpeedM)});
  return effectiveSpeedM(Math.max(0,base),t?t.conditions:[],
    c?c.exhaustion:0)}
function tokenConds(t){return t&&Array.isArray(t.conditions)?t.conditions:[]}
function charConds(c){const t=c?findCharToken(c):null;
  return t?tokenConds(t):(c&&c.conditions)||[]}
function movementBudgetM(entry,t){return tokenSpeedM(t)*(1+entryEcon(entry).dashCount)}
function resetEcon(entry){if(!entry)return;entry.econ=freshEcon();
  // Cortes temporários de deslocamento (Lança da Letargia /
  // Sentinela): restauram no turno certo de quem os controla.
  if(S.combat&&Array.isArray(S.combat.lethargyRestore)
     &&S.combat.lethargyRestore.length){
    const tk0=tokenByIdAnyScene(entry.tokenId);
    const ch0=tk0?charOfToken(tk0):null;
    if(ch0){const keep=[];
      S.combat.lethargyRestore.forEach(r=>{
        if(r.onTurnOfCharId!==ch0.id){keep.push(r);return}
        if(r.skip>0){r.skip--;keep.push(r);return}
        const tc=S.chars.find(x=>x.id===r.charId);
        if(tc){tc.speedM=(Number(tc.speedM)||9)+r.amount;
          syncCharPatch(tc,{speedM:tc.speedM})}});
      S.combat.lethargyRestore=keep}}
  const t=tokenByIdAnyScene(entry.tokenId);
  if(t&&Array.isArray(t.conditions))
    t.conditions=t.conditions.filter(x=>x!=='esquivando')}
function fmtM1(m){return (Math.round(m*10)/10).toFixed(1).replace('.',',')+' m'}
let lastMoveToast=0;
function moveToast(msg){const now=Date.now();
  if(now-lastMoveToast<2500)return;lastMoveToast=now;showToast(msg)}
// Quanto deste deslocamento cabe no orcamento do turno (puro, testavel).
function clampMoveByBudget(moveUsedM,budgetM,distM){
  const remaining=Math.max(0,budgetM-moveUsedM);
  const allowed=Math.min(distM,remaining);
  return{allowedM:allowed,blocked:distM>remaining+1e-9,remainingM:remaining}}
const COMBAT_ACTIONS={
  dash:{label:'🏃 Disparada',kind:'action'},
  disengage:{label:'💨 Desengajar',kind:'action'},
  dodge:{label:'🛡️ Esquiva',kind:'action'},
  help:{label:'🤝 Ajudar',kind:'action'},
  hide:{label:'🙈 Esconder',kind:'action'},
  search:{label:'🔍 Procurar',kind:'action'},
  ready:{label:'⏳ Preparar',kind:'action'},
  useObject:{label:'✋ Usar objeto',kind:'action'},
  standUp:{label:'⬆️ Levantar',kind:'move'},
  bonus:{label:'⚡ Gastar ação bônus',kind:'bonus'},
  reaction:{label:'↩️ Gastar reação',kind:'reaction'}};
function econKindUsed(econ,kind){return kind==='action'?econ.actionUsed
  :kind==='bonus'?econ.bonusUsed
  :kind==='move'?false:econ.reactionUsed}
function econKindLabel(kind){return kind==='action'?'ação'
  :kind==='bonus'?'ação bônus'
  :kind==='move'?'movimento':'reação'}
// Usa uma acao basica do turno. Fora de combate: so anuncia no chat.
function useCombatAction(t,actionKey,opts){opts=opts||{};
  const def=COMBAT_ACTIONS[actionKey];
  if(!t||!def){showToast('⛔ Ação desconhecida — recarregue a mesa.');
    return false}
  const c=charOfToken(t),name=c?c.name:t.name;
  const actorRole=opts.fromRemote?'player':(isGM()?'gm':'player');
  if(S.paused&&actorRole!=='gm'){
    blockedAttempt(name,def.label,
      'o jogo está <b>pausado</b> pelo mestre — espera ele despausar',
      {...opts,code:'paused'});return false}
  if(isIncapacitated(tokenConds(t))&&def.kind!=='reaction'){
    blockedAttempt(name,def.label,'<b>'+esc(name)
      +'</b> está incapacitado — não pode agir',
      {...opts,code:'incapacitated'});return false}
  let pendingReadyNote='';
  const run=()=>{
    // ⬆️ Levantar (kind 'move'): não gasta ação/bônus/reação — custa
    // metade do deslocamento do turno (regra 5e de Caído).
    if(def.kind==='move'){
      if(!tokenConds(t).includes('caido')){
        blockedAttempt(name,def.label,'<b>'+esc(name)
          +'</b> não está Caído — nada p/ levantar',
          {...opts,code:'not-prone'});return false}
      let costNote='';
      if(S.combat.active){
        const entry=combatEntryForToken(t);
        if(!entry){blockedAttempt(name,def.label,'combate ativo e <b>'
          +esc(name)+'</b> não está na iniciativa',
          {...opts,code:'initiative'});return false}
        if(!isTokenTurn(t)){
          blockedAttempt(name,def.label,'não é o turno de <b>'
            +esc(name)+'</b> (é o de '+esc(turnNameNow())
            +') — levantar só na vez dele',
            {...opts,code:'turn'});return false}
        const speed=tokenSpeedM(t);
        if(!(speed>0)){
          blockedAttempt(name,def.label,'<b>'+esc(name)
            +'</b> tem deslocamento 0 — não consegue levantar',
            {...opts,code:'speed-zero'});return false}
        const econ=entryEcon(entry),cost=speed/2,
          budget=movementBudgetM(entry,t);
        if(econ.moveUsedM+cost>budget+1e-9){
          blockedAttempt(name,def.label,'levantar custa <b>'
            +fmtM1(cost)+'</b> (metade do deslocamento) e <b>'
            +esc(name)+'</b> só tem <b>'
            +fmtM1(Math.max(0,budget-econ.moveUsedM))
            +'</b> restantes — usa <b>Disparada</b> antes ou não '
            +'consegue levantar neste turno',
            {...opts,code:'standup-move'});return false}
        econ.moveUsedM+=cost;
        costNote=' — custou <b>'+fmtM1(cost)+'</b> de deslocamento ('
          +fmtM1(econ.moveUsedM)+'/'+fmtM1(budget)+' usados)'}
      if(c)removeCharConditions(c,['caido']);
      t.conditions=(t.conditions||[]).filter(x=>x!=='caido');
      addChat(name,def.label+' <span class="small">(saiu de Caído)</span>'
        +costNote);
      save();renderCombat();renderActionBar();draw();
      return true}
    // 🤝 Ajudar: precisa de inimigo marcado ANTES de gastar a ação —
    // sem alvo, bloqueia em vez de só anunciar.
    let helpEnemy=null;
    if(actionKey==='help'&&S.combat.active){
      helpEnemy=currentTargetToken(opts);
      if(!helpEnemy||helpEnemy.id===t.id){
        const sel=scene().tokens.find(x=>x.id===selId);
        if(sel&&sel.id!==t.id)helpEnemy=sel}
      if(!helpEnemy||helpEnemy.id===t.id){
        blockedAttempt(name,def.label,'marque um inimigo (🎯) antes de '
          +'usar Ajudar — a vantagem vale p/ o próximo aliado que '
          +'atacar esse inimigo',
          {...opts,code:'help-no-target'});return false}}
    // ⏳ Preparar: guarda gatilho/ação preparada no econ do turno.
    // ETAPA 3: o botão "⏳ Preparar ataque" da barra de ações já
    // traz a nota pronta (opts.readyNote) e marca readyAttack —
    // a ação preparada de ATAQUE é o gatilho que libera o ataque
    // fora do turno gastando a reação (attackBlockReason).
    let readyNote='';
    if(actionKey==='ready'){
      readyNote=(opts.fromRemote||opts.readyNote!==undefined)
        ?String(opts.readyNote||'')
        :(prompt('⏳ Preparar — qual o gatilho e a ação preparada? '
          +'(ex.: "se o goblin se mover, eu ataco")','')||'');
      pendingReadyNote=readyNote}
    if(S.combat.active){
      const entry=combatEntryForToken(t);
      if(!entry){blockedAttempt(name,def.label,'combate ativo e <b>'
        +esc(name)+'</b> não está na iniciativa', {...opts,code:'initiative'});
        return false}
      // 🥷 Ação Ardilosa (anim12): Disparada/Desengajar/Esconder
      // cobram a AÇÃO BÔNUS em vez da ação — a marca bonusOverride
      // só nasce em useClassFeature (ladino nv 2 validado lá).
      const effKind=opts.bonusOverride?'bonus':def.kind;
      if(!isTokenTurn(t)&&effKind!=='reaction'){
        blockedAttempt(name,def.label,'não é o turno de <b>'+esc(name)
          +'</b> (é o de '+esc(turnNameNow())+') — '
          +econKindLabel(effKind)+' só na vez dele',
          {...opts,code:'turn'});return false}
      const econ=entryEcon(entry);
      if(econKindUsed(econ,effKind)){
        blockedAttempt(name,def.label,'<b>'+esc(name)+'</b> já usou a '
          +econKindLabel(effKind)+' neste turno',
          {...opts,code:effKind});return false}
      if(effKind==='action')econ.actionUsed=true;
      else if(effKind==='bonus')econ.bonusUsed=true;
      else econ.reactionUsed=true;
      if(actionKey==='dash')econ.dashCount++;
      if(actionKey==='disengage')econ.disengaged=true;
      if(actionKey==='ready')econ.readied={note:readyNote,
        attack:!!opts.readyAttack};
      if(actionKey==='help'&&helpEnemy){
        S.combat.helpMarks=S.combat.helpMarks||[];
        S.combat.helpMarks.push({byCharId:c?c.id:null,byTokenId:t.id,
          enemyTokenId:helpEnemy.id,round:S.combat.round,
          turnCount:combatTurnCount()})}
      if(actionKey==='dodge'){t.conditions=t.conditions||[];
        if(!t.conditions.includes('esquivando'))t.conditions.push('esquivando')}
    }
    let extra='';
    if(actionKey==='dash')extra=' — deslocamento do turno agora é <b>'
      +(S.combat.active?fmtM1(movementBudgetM(combatEntryForToken(t),t))
        :fmtM1(tokenSpeedM(t)*2))+'</b>';
    if(actionKey==='dodge')extra=' — ataques contra ele têm desvantagem e ele tem vantagem em resistência de DES até o próximo turno (mestre aplica)';
    if(actionKey==='disengage')extra=' — o movimento dele não provoca ataques de oportunidade neste turno';
    if(actionKey==='ready')extra=' — ⏳ ação preparada'
      +(readyNote?': <b>'+esc(readyNote)+'</b>':'')
      +' (dispara fora do turno gastando a reação)';
    if(actionKey==='help'&&helpEnemy)extra=' — 🎯 <b>'
      +esc(helpEnemy.name)+'</b> marcado: o próximo aliado que atacar '
      +'esse inimigo tem <b>vantagem</b> (a marca é consumida no ataque)';
    addChat(name,def.label+' <span class="small">('
      +econKindLabel(opts.bonusOverride?'bonus':def.kind)+')'
      +(opts.bonusOverride?' · 🥷 Ação Ardilosa':'')+'</span>'+extra);
    if(!opts.fromRemote&&c&&(actionKey==='hide'||actionKey==='search')){
      const rollH=performSheetRoll(c,'skill',
        actionKey==='hide'?'furtividade':'percepcao',null);
      // ETAPA 4: o total do Esconder-se fica no token — é ele que
      // a Emboscada Mágica do Trapaceiro Arcano compara com a
      // percepção passiva do alvo. Atacar/conjurar revela.
      if(actionKey==='hide'&&rollH)t.stealthHidden=rollH.total}
    save();renderCombat();renderActionBar();draw();
    return true};
  if(opts.fromRemote)return run();
  const ok=optimisticWrap(run);
  if(ok&&!isGM()&&typeof syncPlayerAction==='function')
    syncPlayerAction({type:'combatAction',tokenId:t.id,actionKey,
      ...(opts.bonusOverride?{bonusOverride:true}:{}),
      ...(actionKey==='ready'?{readyNote:pendingReadyNote,
        ...(opts.readyAttack?{readyAttack:true}:{})}:{})});
  return ok}
// ============================================================
// ✨ CARACTERÍSTICAS DE CLASSE FUNCIONAIS (anim12)
// Antes, Fúria/Surto/Ki & cia. eram só CONTADORES na ficha (recurso
// com used/total) e texto 📖 na lista de características — o Nathan
// não achava a Fúria e o que achava "não aplicava". Agora cada
// característica básica tem BOTÃO (barra de ações, fixados 📌 e
// ficha) que executa a mecânica de verdade: gasta recurso, cobra a
// economia certa (ação/ação bônus), aplica efeito e sincroniza pelo
// charAction kind:'feature' (o mestre revalida classe/nível/recurso
// no cliente dele — a marca nunca vem pronta do jogador).
// ============================================================
function findResource(c,name){if(!c)return null;
  const exact=(c.resources||[])
    .find(r=>normFxName(r.name)===normFxName(name));
  if(exact)return exact;
  // ETAPA 7: Canalizar Divindade pode viver em pools separados
  // por classe de origem ("Canalizar Divindade (Clérigo)" etc.).
  if(name==='Canalizar Divindade')
    return (c.resources||[]).find(r=>/^Canalizar Divindade \(/
        .test(r.name)&&r.used<r.total)
      ||(c.resources||[]).find(r=>/^Canalizar Divindade \(/
        .test(r.name))||null;
  return null}
function ensureResource(c,name){
  let r=findResource(c,name);if(r)return r;
  if(typeof classResourcesFor!=='function')return null;
  // ETAPA 7: procura o recurso em CADA classe, pelo nível DELA.
  const entries=(typeof charClasses==='function')?charClasses(c):[];
  let gen=null;
  for(const e of entries){
    gen=classResourcesFor(e.key,e.level,c.attrs||{},e.subclass||'')
      .find(x=>normFxName(x[0])===normFxName(name));
    if(gen)break}
  if(!gen)return null;
  r=sanitizeResource({name:gen[0],total:gen[1],used:0,recharge:gen[2]});
  c.resources=c.resources||[];c.resources.push(r);return r}
function resourceLeft(c,name){const r=ensureResource(c,name);
  return r?Math.max(0,r.total-r.used):0}
function spendResource(c,name,origin){
  let r=null;
  if(origin)r=(c.resources||[])
    .find(x=>x.name===name+' ('+origin+')')||null;
  if(!r||r.used>=r.total)r=findResource(c,name);
  if(!r)r=ensureResource(c,name);
  if(!r||r.used>=r.total)return null;r.used++;return r}
// Portão comum das características: permissão, pausa, incapacitado.
function featureGate(c,label,opts){
  if(!opts.fromRemote){const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
    if(!perm.roll)return{ok:false,code:'permission',
      reason:'você não controla <b>'+esc(c.name)+'</b> — só o dono da '
        +'ficha ou o mestre usa as características dele'}}
  if(S.paused&&actorRoleOf(opts)!=='gm')
    return{ok:false,code:'paused',reason:'o jogo está <b>pausado</b> '
      +'pelo mestre — espera ele despausar'};
  if(isIncapacitated(charConds(c)))
    return{ok:false,code:'incapacitated',reason:'<b>'+esc(c.name)
      +'</b> está incapacitado — não pode agir'};
  return{ok:true}}
// Economia do turno p/ característica: kind 'action'|'bonus'|'free'.
// Fora de combate: livre (econ null). Em combate: cobra o turno certo.
function featureEcon(c,kind,opts){
  const token=findCharToken(c,opts.attackerTokenId);
  if(!S.combat.active)return{ok:true,token,entry:null,econ:null};
  if(!token)return{ok:true,token:null,entry:null,econ:null};
  const entry=combatEntryForToken(token);
  if(!entry){
    if(actorRoleOf(opts)==='player')
      return{ok:false,code:'initiative',reason:'combate ativo e <b>'
        +esc(c.name)+'</b> não está na iniciativa'};
    return{ok:true,token,entry:null,econ:null}}
  const econ=entryEcon(entry);
  if(kind==='free')return{ok:true,token,entry,econ};
  if(!isTokenTurn(token))
    return{ok:false,code:'turn',reason:'não é o turno de <b>'
      +esc(c.name)+'</b> (é o de '+esc(turnNameNow())
      +') — característica só na vez dele'};
  if(kind==='action'&&econ.actionUsed)
    return{ok:false,code:'action',reason:'<b>'+esc(c.name)
      +'</b> já usou a <b>ação</b> neste turno'};
  if(kind==='bonus'&&econ.bonusUsed)
    return{ok:false,code:'bonus',reason:'<b>'+esc(c.name)
      +'</b> já usou a <b>ação bônus</b> neste turno'};
  return{ok:true,token,entry,econ}}
function featureMarkEcon(econ,kind){
  if(!econ)return;
  if(kind==='action')econ.actionUsed=true;
  else if(kind==='bonus')econ.bonusUsed=true}
// Ataque corpo a corpo "de FOR" p/ Fúria/Descuidado: corpo a corpo
// (alcance ≤1,5 m ou arremesso curto) sem acuidade e sem ser magia.
function isStrMeleeAttack(c,atk,info){
  if(!atk)return false;
  const props=String(atk.props||'');
  if(/acuidade/.test(props))return false;
  const dist=info&&info.distanceM!==null&&info.distanceM!==undefined
    ?info.distanceM:null;
  if(dist!==null)return dist<=3+1e-9; // arremesso de FOR conta
  return (atk.rangeM||1.5)<=3}
function isRaging(c){return !!(c&&effectsOfChar(c)
  .some(e=>e.key==='furia'))}
function rageDamageBonus(c){const lv=Math.max(1,+c.level||1);
  return lv>=16?4:lv>=9?3:2}
function markRageActivity(c,what){
  if(!c)return;const mk=c.rageMarks||(c.rageMarks={});
  const T=(typeof combatTurnCount==='function')?combatTurnCount():0;
  if(what==='attacked')mk.attackedTurn=T;else mk.hurtTurn=T}
function rageEffectOf(c){return effectsOfChar(c)
  .find(e=>e.key==='furia')||null}
// Aliado (outro personagem, não incapacitado) adjacente ao alvo —
// condição do Ataque Furtivo sem vantagem.
function allyAdjacentToTarget(c,info){
  if(!info||!info.targetToken||!info.attackerToken)return false;
  const sc=scene();if(!sc)return false;
  return sc.tokens.some(t=>t.id!==info.targetToken.id
    &&t.id!==info.attackerToken.id
    &&(!t.charId||!c||t.charId!==c.id)
    &&!(t.conditions||[]).some(k=>INCAPACITATED_CONDS.includes(k))
    &&tokenDistanceM(t,info.targetToken)<=1.5+1e-9)}
// ============================================================
// ⚔️ ETAPA 2 — Habilidades de classe que faltavam (plano do
// Nathan): Castigo Divino com PERGUNTA ao acertar, Aura de
// Proteção automática nas resistências, reações de classe
// (Esquiva Sobrenatural/Defletir Projéteis) pela MESMA janela
// das reações de magia, Fúria Implacável, Indomável/Alma de
// Diamante rerrolando a última resistência, estilos de luta
// mecânicos e os botões que faltavam (patrulheiro incluído).
// Regra da casa: ou aplica de verdade, ou fica 📖 no relatório.
// ============================================================
function clsLv(c,clsKey,minLv){return !!c
  &&(typeof classLevelOf==='function')
  &&classLevelOf(c,clsKey)>=minLv}
function hasFightingStyle(c,key){if(!c||!c.choices)return false;
  return c.choices.fightingStyle===key
    ||c.choices.fightingStyle2===key}
// 🛡️ Aura de Proteção (paladino nv 6+): bônus = mod. de CAR do
// paladino (mín. 0) nas resistências dele e de aliados a até 3 m
// (9 m se o paladino for nv 18+). Paladino inconsciente/incapacitado
// não projeta aura. Devolve o MAIOR bônus aplicável.
function auraProtectionBonus(tc,targetToken){
  if(!tc||typeof classKeyOfChar!=='function')return 0;
  let best=0;
  S.chars.forEach(p=>{
    if(classKeyOfChar(p)!=='paladino'||(+p.level||1)<6)return;
    if(!(p.hp>0)||isIncapacitated(charConds(p)))return;
    const bonus=Math.max(0,modOf(p.attrs.CAR));if(bonus<=0)return;
    if(p.id===tc.id){best=Math.max(best,bonus);return}
    const range=(+p.level||1)>=18?9:3;
    const pt=findCharToken(p),tt=targetToken||findCharToken(tc);
    if(pt&&tt&&tokenDistanceM(pt,tt)<=range+1e-9)
      best=Math.max(best,bonus)});
  return best}
// 🌟 Aura de Coragem (paladino nv 10+): ele e aliados no alcance
// NÃO podem ficar amedrontados enquanto ele estiver consciente.
function auraOfCourageProtects(tc){
  if(!tc||typeof classKeyOfChar!=='function')return null;
  let found=null;
  S.chars.forEach(p=>{
    if(found)return;
    if(classKeyOfChar(p)!=='paladino'||(+p.level||1)<10)return;
    if(!(p.hp>0)||isIncapacitated(charConds(p)))return;
    const range=(+p.level||1)>=18?9:3;
    if(p.id===tc.id){found=p;return}
    const pt=findCharToken(p),tt=findCharToken(tc);
    if(pt&&tt&&tokenDistanceM(pt,tt)<=range+1e-9)found=p});
  return found}
// 📝 Última resistência rolada pelo motor p/ este personagem — é
// o que Indomável (guerreiro) e Alma de Diamante (monge) rerrolam.
// Guarda também o contexto de concentração p/ o rerroque decidir
// sem desfazer nada na mão.
function recordSaveRoll(c,info){if(!c||!info)return null;
  c.lastSaveRoll={id:uid(),attr:info.attr||'',dc:(info.dc===undefined
      ?null:info.dc),total:+info.total||0,
    passed:(info.passed===undefined?null:!!info.passed),
    source:info.source||'',concSpell:info.concSpell||'',
    turnCount:(typeof combatTurnCount==='function')
      ?combatTurnCount():0,rerolled:false};
  return c.lastSaveRoll}
// 🌀 Evasão (ladino/monge nv 7+): efeito com resistência de DES p/
// metade vira NADA se passar e METADE se falhar.
function hasEvasion(c){return clsLv(c,'ladino',7)||clsLv(c,'monge',7)
  // 🏹 Defesa do Caçador Superior (etapa4 rodada 2): a escolha
  // 'evasao' do caçador nv 15 funciona como Evasão.
  ||(clsLv(c,'patrulheiro',15)&&subclassKeyOf(c)==='cacador'
    &&c.choices&&c.choices.hunterSuperior==='evasao')}
function evasionAdjust(tc,attr,passed,amount){
  if(!tc||attr!=='DES'||!(amount>0))return{amount,note:''};
  if(!hasEvasion(tc)){
    // 🛡️ Mestre em Escudo (etapa5): passou na resistência de
    // DES de um efeito que causaria METADE → pode gastar a
    // REAÇÃO p/ não sofrer dano nenhum (com o escudo equipado).
    if(passed&&hasFeat(tc,'Mestre em Escudo')
       &&typeof equipmentOf==='function'&&equipmentOf(tc).shield){
      const tk=findCharToken(tc);
      const entry=tk?combatEntryForToken(tk):null;
      if(!entry||!entryEcon(entry).reactionUsed){
        if(entry)entryEcon(entry).reactionUsed=true;
        return{amount:0,note:'🛡️ <b>Mestre em Escudo</b> '
          +'(reação): passou na resistência — o escudo anula '
          +'o dano ('+amount+' → <b>0</b>)'}}
      return{amount,note:'🛡️ <b>Mestre em Escudo</b>: passaria '
        +'a anular o dano com a reação, mas ela já foi usada'}}
    return{amount,note:''}}
  if(passed)return{amount:0,note:'🌀 <b>Evasão</b>: passou — '
    +'dano <b>zero</b>'};
  const half=Math.floor(amount/2);
  return{amount:half,note:'🌀 <b>Evasão</b>: falhou — dano pela '
    +'metade ('+amount+' → <b>'+half+'</b>)'}}
function kiSaveDC(c){return 8+charProfBonus(c)
  +modOf((c.attrs||{}).SAB||10)}
// Tipo de monstro do compêndio (p/ Castigo Divino/Sentido Divino).
function compendiumTypeOf(tc){
  if(!tc)return'';
  const entry=tc.monsterSpecies
    ?COMPENDIUM_MONSTERS.find(m=>m.name===tc.monsterSpecies)
    :(COMPENDIUM_MONSTERS.find(m=>m.name===tc.name)||null);
  return entry?String(entry.type||'').toLowerCase():''}
// ---------- CASTIGO DIVINO (etapa2): pergunta ao acertar ----------
// Ao acertar corpo a corpo, o paladino DECIDE: a pergunta fica
// pendente (botões no chat, um por nível de espaço livre + Passar)
// e NADA é gasto até ele escolher. Escolher gasta o espaço e rola
// o dano radiante na hora (2d8 + 1d8 por nível acima do 1º, +1d8
// contra morto-vivo/demônio, dados DOBRADOS no crítico). Passar,
// expirar ou o alvo já ter caído = nada gasto. Só a autoridade
// (mestre/local) cria a oferta; o jogador decide pelo canal
// charAction kind:'smite' e o mestre revalida tudo aqui.
let smiteTimers={};const dismissedSmiteIds=new Set();
function pendingSmiteList(){if(!Array.isArray(S.pendingSmite))
  S.pendingSmite=[];return S.pendingSmite}
function smiteSlotLevels(c){
  const out=[];if(!c||!c.spellSlots)return out;
  for(let lv=1;lv<=5;lv++){const sl=c.spellSlots[lv];
    if(sl&&sl.used<sl.total)out.push(lv)}
  return out}
function smiteDiceCount(slotLv,targetChar,crit){
  let n=2+Math.max(0,(+slotLv||1)-1);
  const t=compendiumTypeOf(targetChar);
  if(t==='morto-vivo'||t==='demônio'||t==='demonio')n+=1;
  return crit?n*2:n}
function createSmiteOffer(o){if(!o||!o.char||!o.targetToken)return null;
  if(typeof reactionAuthority==='function'&&!reactionAuthority())
    return null;
  if(!clsLv(o.char,'paladino',2))return null;
  const levels=smiteSlotLevels(o.char);if(!levels.length)return null;
  if(pendingSmiteList().some(x=>x.charId===o.char.id))return null;
  const now=Date.now(),timeoutMs=reactionTimeoutMs(o);
  const rec={id:'smite-'+uid(),charId:o.char.id,
    charName:o.char.name,targetTokenId:o.targetToken.id,
    targetCharId:o.targetChar?o.targetChar.id:null,
    targetName:o.targetChar?o.targetChar.name:o.targetToken.name,
    crit:!!o.crit,secret:!!o.secret,
    createdAt:now,expiresAt:now+timeoutMs};
  pendingSmiteList().push(rec);
  const btns=levels.map(lv=>{
    const n=smiteDiceCount(lv,o.targetChar,rec.crit);
    return '<button class="chatbtn" data-chat-action="smite-use"'
      +' data-state-kind="smite" data-state-id="'+rec.id+'"'
      +' data-smite-slot="'+lv+'" title="Gastar espaço de '
      +lv+'º nível: '+n+'d8 de dano radiante">⚡ Espaço de '
      +lv+'º ('+n+'d8)</button>'}).join(' ');
  actionChat('Sistema','⚡ <b>Castigo Divino?</b> <b>'
    +esc(rec.charName)+'</b> acertou <b>'+esc(rec.targetName)
    +'</b> corpo a corpo'+(rec.crit?' com <b>CRÍTICO</b> (dados '
      +'dobrados)':'')+' — gastar um espaço p/ somar dano radiante? '
    +'<span class="small">(só gasta se escolher · ⏳ '
    +Math.max(1,Math.round(timeoutMs/1000))
    +'s — Passar/expirar não gasta nada)</span><br>'+btns
    +' <button class="chatbtn" data-chat-action="smite-pass"'
    +' data-state-kind="smite" data-state-id="'+rec.id
    +'" title="Não gastar espaço">Passar</button>',
    {secret:rec.secret});
  clearTimeout(smiteTimers[rec.id]);
  smiteTimers[rec.id]=setTimeout(()=>{
    if(pendingSmiteList().some(x=>x.id===rec.id))
      resolveSmite(rec.id,0,{system:true,reason:'tempo esgotado'})},
    Math.max(0,rec.expiresAt-Date.now()));
  save();return rec}
function takeSmiteOffer(id){
  const rec=pendingSmiteList().find(x=>x.id===id)||null;
  if(rec){S.pendingSmite=pendingSmiteList().filter(x=>x.id!==id);
    clearTimeout(smiteTimers[id]);delete smiteTimers[id]}
  return rec}
function playerResolveSmite(id,slotLv){
  dismissedSmiteIds.add(id);renderChat();
  sendCharAction({kind:'smite',offerId:id,slotLevel:slotLv||0,
    rolls:[]});
  showToast(slotLv?'⚡ Castigo enviado ao mestre p/ validar.'
    :'⚡ Passou — decisão enviada ao mestre, nada gasto.');
  return{decision:slotLv?'use':'pass',sent:true,offerId:id}}
function resolveSmite(id,slotLv,opts){opts=opts||{};
  if(typeof reactionAuthority==='function'&&!reactionAuthority()
     &&!opts.fromRemote)return playerResolveSmite(id,slotLv);
  // Decisão remota só vale do DONO da oferta (o paladino).
  const peekSmite=pendingSmiteList().find(x=>x.id===id);
  if(opts.fromRemote&&opts.charId&&peekSmite
     &&peekSmite.charId!==opts.charId)return null;
  const rec=takeSmiteOffer(id);if(!rec)return null;
  const c=S.chars.find(x=>x.id===rec.charId);
  const finish=(html)=>{actionChat('Sistema',html,
    {secret:rec.secret});save();renderChars();renderEditor();draw();
    return{decision:slotLv?'use':'pass',offerId:id}};
  if(!c||!clsLv(c,'paladino',2))
    return finish('⚡ Castigo Divino de <b>'+esc(rec.charName)
      +'</b> cancelado (ficha mudou) — nada gasto.');
  if(!slotLv)
    return finish('⚡ <b>'+esc(c.name)+'</b> '
      +(opts.system?'não respondeu a tempo':'passou')
      +' — <b>Castigo Divino</b> não usado, nenhum espaço gasto.');
  const sl=c.spellSlots&&c.spellSlots[slotLv];
  if(!sl||sl.used>=sl.total)
    return finish('⚡ <b>'+esc(c.name)+'</b> não tem espaço de '
      +slotLv+'º nível livre — Castigo Divino não aplicado.');
  const targetToken=tokenByIdAnyScene(rec.targetTokenId);
  const targetChar=rec.targetCharId
    ?S.chars.find(x=>x.id===rec.targetCharId)
    :(targetToken?charOfToken(targetToken):null);
  const targetHp=targetChar?targetChar.hp
    :(targetToken?targetToken.hp:0);
  if(!targetToken||!(targetHp>0))
    return finish('⚡ O alvo de <b>'+esc(c.name)
      +'</b> já caiu — <b>Castigo Divino</b> não gasto.');
  sl.used++;
  const n=smiteDiceCount(slotLv,targetChar,rec.crit);
  const dice=makeDice(opts);let total=0;const rolls=[];
  for(let i=0;i<n;i++){const v=dice.die(8);rolls.push(v);total+=v}
  const t=compendiumTypeOf(targetChar);
  const bonusNote=(t==='morto-vivo'||t==='demônio'||t==='demonio')
    ?' (+1d8 contra '+esc(t)+')':'';
  const dmgOpts={dmgType:'radiante',source:'Castigo Divino',
    sourceKind:'spell',crit:rec.crit,attackerChar:c,
    attackerCharId:c.id,secret:rec.secret,
    targetToken};
  if(targetChar)damageChar(targetChar,total,dmgOpts);
  else damageToken(targetToken,total,dmgOpts);
  const final=dmgOpts._finalAmount!==undefined
    ?dmgOpts._finalAmount:total;
  return finish('⚡ <b>CASTIGO DIVINO</b> de <b>'+esc(c.name)
    +'</b>! Espaço de '+slotLv+'º nível gasto · '+n+'d8 ['
    +rolls.join(', ')+'] = <b>'+total+'</b> de dano radiante'
    +bonusNote+(rec.crit?' · dados dobrados no crítico':'')
    +' em <b>'+esc(rec.targetName)+'</b>'
    +(final!==total?' (aplicado: <b>'+final+'</b>)':'')+'.')}
// ---------- INDOMÁVEL / ALMA DE DIAMANTE (etapa2) ----------
// Rerrolam a ÚLTIMA resistência falha registrada (recordSaveRoll).
// Guerreiro: recurso Indomável (1/2/3 usos, descanso longo).
// Monge nv 14: 1 ki. Se a resistência era de CONCENTRAÇÃO e ela
// ficou suspensa (pendingConcReroll), passar mantém a magia.
function indomitableAvailable(c){
  if(!clsLv(c,'guerreiro',9))return false;
  const r=findResource(c,'Indomável');
  return!!r&&(r.total-r.used)>0}
function diamondSoulAvailable(c){
  return clsLv(c,'monge',14)&&resourceLeft(c,'Ki')>0}
function rerollLastSave(c,opts){opts=opts||{};
  const last=c?c.lastSaveRoll:null;
  if(!c||!last||last.passed!==false||last.rerolled)
    {if(c)showToast('Nenhuma resistência falha recente p/ rerrolar.');
     return null}
  if(last.dc===null||last.dc===undefined)
    {showToast('A última resistência não tinha CD registrada '
      +'(foi rolada na ficha) — o mestre decide na mesa.');
     return null}
  const useInd=indomitableAvailable(c),useDia=!useInd
    &&diamondSoulAvailable(c);
  if(!useInd&&!useDia)
    {showToast('Sem uso disponível (Indomável/ki).');return null}
  if(useInd)spendResource(c,'Indomável');else spendResource(c,'Ki');
  last.rerolled=true;
  const dice=makeDice(opts);
  const bonus=saveBonus(c,last.attr)+auraProtectionBonus(c,null);
  const roll=dice.d20('normal',bonus);
  const passed=roll.total>=last.dc;
  let concHtml='';
  if(c.pendingConcReroll
     &&(!last.concSpell||c.pendingConcReroll.spell===last.concSpell
       ||c.concentratingOn===c.pendingConcReroll.spell)){
    const spellName=c.pendingConcReroll.spell;
    c.pendingConcReroll=null;
    if(passed)concHtml='<br>🧠 Concentração em <b>'
      +esc(spellName)+'</b> <b>MANTIDA</b> pela rerrolagem!';
    else{endConcentration(c,'falhou na rerrolagem da concentração',
      opts);concHtml='<br>🧠 Concentração em <b>'+esc(spellName)
      +'</b> caiu mesmo com a rerrolagem.'}}
  actionChat(c.name,(useInd?'⚔️ <b>INDOMÁVEL!</b>':'💎 <b>ALMA DE '
    +'DIAMANTE!</b>')+' <b>'+esc(c.name)+'</b> rerrola a '
    +'resistência de '+last.attr+' ('+esc(last.source||'recente')
    +'): d20 ['+roll.pick+'] '+fmtMod(bonus)+' = <b>'+roll.total
    +'</b> vs CD '+last.dc+' → '+(passed?'✅ <b>PASSOU!</b>'
      :'❌ falhou de novo')+(useInd?' · usos de Indomável '
      +'restantes: <b>'+resourceLeft(c,'Indomável')+'</b>'
      :' · Ki restante: <b>'+resourceLeft(c,'Ki')+'</b>')+'.'
    +concHtml,opts);
  if(!opts.fromRemote&&!opts.noSend)sendCharAction({kind:'feature',
    formKey:useInd?'indomavel':'alma-diamante-rerrolar',
    rerollSave:true,rolls:dice.recorded});
  save();renderChars();renderEditor();draw();
  return{passed,total:roll.total}}
// ============================================================
// ETAPA 4 — SUBCLASSES (Guerreiro, Bárbaro, Ladino, Bruxo)
// ============================================================
// ---------- Mestre de Batalha: dados e manobras ----------
function subclassKeyOf(c){return c?(c.subclass||''):''}
function superiorityDie(c){
  // ETAPA 5: Adepto Marcial (talento) sem ser Mestre de Batalha
  // usa dado d6; Mestre de Batalha usa o dado da classe.
  if(!(classKeyOfChar(c)==='guerreiro'
     &&subclassKeyOf(c)==='mestre-batalha'))
    return 6;
  const lv=Math.max(1,+c.level||1);
  return lv>=18?12:lv>=10?10:8}
function superiorityLeft(c){
  return resourceLeft(c,'Dados de Superioridade')}
function spendSuperiorityDie(c){
  return spendResource(c,'Dados de Superioridade')}
function maneuverDc(c){
  return 8+charProfBonus(c)
    +Math.max(modOf(c.attrs.FOR),modOf(c.attrs.DES))}
function maneuversKnown(c){
  const ch=(c&&c.choices&&Array.isArray(c.choices.manobras))
    ?c.choices.manobras:[];
  return ch.filter(k=>MANEUVERS.some(m=>m[0]===k))}
function maneuverName(k){
  const m=MANEUVERS.find(x=>x[0]===k);return m?m[1]:k}
function armedManeuverKey(c){
  const e=effectsOfChar(c).find(x=>x.key.indexOf('manobra-')===0);
  return e?e.key.slice('manobra-'.length):''}
// ============================================================
// ETAPA 5 — TALENTOS: ajudantes do motor
// ============================================================
function hasFeat(c,name){return !!(c&&(c.feats||[]).includes(name))}
// Armas de haste do Mestre em Armas de Haste: glaive, alabarda e
// pique (propriedade haste/alcance), mais bordão/cajado e lança.
const POLEARM_NAMES=['glaive','alabarda','pique','bordão','bordao',
  'cajado','lança','lanca'];
function isPolearmAttack(atk){
  if(!atk)return false;
  if(/haste/.test(String(atk.props||'')))return true;
  return POLEARM_NAMES.includes(normFxName(atk.name))}
function polearmAttackOf(c){
  return (c&&c.attacks||[]).find(a=>isPolearmAttack(a))||null}
function isHandCrossbowAttack(atk){
  return !!atk&&(normFxName(atk.name).includes('besta de mao')
    ||/besta de mão/.test(String(atk.props||'')))}
function isCrossbowAttack(atk){
  return !!atk&&normFxName(atk.name).includes('besta')}
// Recarga: Especialista em Besta ignora em bestas; Artilheiro
// ignora em armas de fogo (não há armas de fogo no catálogo — a
// parte dele fica com o mestre) e trata besta de mão como 1 mão.
function ignoresLoading(c,atk){
  if(hasFeat(c,'Especialista em Besta')&&isCrossbowAttack(atk))
    return true;
  return false}
function weaponHasLoading(atk){
  return !!atk&&/recarga/.test(String(atk.props||''))}
// Economia do turno do personagem (null fora de combate/sem token).
function featEconOf(c,opts){
  opts=opts||{};
  if(!S.combat.active)return{entry:null,econ:null,token:null};
  const token=findCharToken(c,opts.attackerTokenId);
  const entry=token?combatEntryForToken(token):null;
  return{entry,econ:entry?entryEcon(entry):null,token}}
// Marcas do turno ligadas a ATAQUES (chamada de performAttack):
// Atacar feito, arma de uma mão usada, desarmado acertou e quem
// foi atacado corpo a corpo (Móvel foge de OA desses).
function markFeatAttackFlags(c,atk,info,hit,opts){
  if(!atk||opts.opportunity||opts.reactionAttack)return;
  const{econ}=featEconOf(c,opts);if(!econ)return;
  const melee=info&&info.distanceM!==null&&info.distanceM!==undefined
    ?info.distanceM<=1.5+1e-9:(+atk.rangeM||1.5)<=1.5;
  if(opts.bonusAttack)return;
  econ.attackedThisTurn=true;
  if(melee&&!(/duas mãos/.test(String(atk.props||''))))
    econ.oneHandAttacked=true;
  if(melee&&info&&info.targetToken
     &&!econ.meleeAttackedIds.includes(info.targetToken.id))
    econ.meleeAttackedIds.push(info.targetToken.id);
  if(hit&&atk.id==='desarmado')econ.unarmedHit=true}
// ETAPA 5 — efeitos de talento que disparam NO ACERTO com arma:
// veneno aplicado (Venenoso), empurrão e marcas de crítico
// (Esmagador/Cortante). Notas saem numa mensagem própria.
function featOnHitEffects(c,atk,info,crit,amount,opts){
  opts=opts||{};
  const tCh=info.targetChar,tTk=info.targetToken;
  if(!tTk)return;
  const dice=makeDice(opts);
  const notes=[];
  const poi=effectsOfChar(c).find(e=>e.key==='veneno-aplicado');
  if(poi){
    endActiveEffect(poi,'veneno gasto no acerto',
      {silent:true,keepTemp:true});
    const sr=saveRollForTarget(tCh,tTk,'CON',dice,null);
    const passed=!sr.autoFail&&sr.roll.total>=(poi.poisonDc||10);
    let line='🧪 <b>Veneno na arma</b>: <b>'+esc(tTk.name)
      +'</b> resiste CON '+fmtMod(sr.bonus)+': ['+sr.roll.pick
      +'] = <b>'+sr.roll.total+'</b> vs CD '+(poi.poisonDc||10)
      +' → '+(passed?'✅ resistiu ao veneno'
        :'❌ <b>falhou</b>');
    if(!passed){
      const pd=rollDiceFormula(poi.poisonFormula||'2d8',
        {dieFn:dice.die});
      const dOpts={dmgType:'veneno',source:'Veneno (Venenoso)',
        sourceKind:'feat',attackerChar:c,attackerCharId:c.id,
        targetToken:tTk};
      if(tCh)damageChar(tCh,pd.total,dOpts);
      else damageToken(tTk,pd.total,dOpts);
      line+=' — sofre <b>'+pd.total+'</b> de dano de veneno'}
    notes.push(line)}
  const fe=featEconOf(c,opts);
  const nextTurnExp=()=>expiryForEffect(
    {expiry:'startNextTurnCaster'},
    info.attackerToken||findCharToken(c),tTk,
    {rounds:null,label:'até o início do próximo turno de '
      +c.name});
  if(normDmgType(atk.dmgType)==='contundente'
     &&hasFeat(c,'Esmagador')
     &&(!fe.econ||!fe.econ.crusherUsed)){
    if(fe.econ)fe.econ.crusherUsed=true;
    const pushed=pushToken(tTk,info.attackerToken,1.5,opts);
    notes.push('🪓 <b>Esmagador</b>: <b>'+esc(tTk.name)
      +'</b> é movido 1,5 m pelo impacto contundente.'
      +(pushed?' '+pushed:''));
    if(crit&&tCh){
      applyActiveEffect(tCh,tTk,{key:'esmagador-crit',
        name:'🪓 Abalado (Esmagador)',icon:'🪓',
        casterCharId:c.id,casterName:c.name,
        ...nextTurnExp(),
        note:'Crítico do Esmagador: ataques contra esta '
          +'criatura têm vantagem até o início do próximo '
          +'turno de '+c.name+'.'},opts);
      notes.push('🪓 <b>Esmagador (crítico)</b>: ataques contra '
        +'<b>'+esc(tTk.name)+'</b> têm <b>vantagem</b> até o '
        +'início do próximo turno de '+esc(c.name)+'.')}}
  if(normDmgType(atk.dmgType)==='cortante'
     &&hasFeat(c,'Cortante')
     &&(!fe.econ||!fe.econ.slasherUsed)){
    if(fe.econ)fe.econ.slasherUsed=true;
    if(tCh){
      applyActiveEffect(tCh,tTk,{key:'cortante-lento',
        name:'🗡️ Passo cortado (Cortante)',icon:'🗡️',
        casterCharId:c.id,casterName:c.name,speedBonusM:-3,
        ...nextTurnExp(),
        note:'Cortante: deslocamento −3 m até o início do '
          +'próximo turno de '+c.name+'.'},opts);
      notes.push('🗡️ <b>Cortante</b>: deslocamento de <b>'
        +esc(tTk.name)+'</b> cai <b>3 m</b> até o próximo turno '
        +'de '+esc(c.name)+'.');
      if(crit){
        applyActiveEffect(tCh,tTk,{key:'cortante-crit',
          name:'🗡️ Abalado (Cortante)',icon:'🗡️',
          casterCharId:c.id,casterName:c.name,
          ...nextTurnExp(),
          note:'Crítico do Cortante: esta criatura tem '
            +'desvantagem em TODAS as jogadas de ataque até o '
            +'início do próximo turno de '+c.name+'.'},opts);
        notes.push('🗡️ <b>Cortante (crítico)</b>: <b>'
          +esc(tTk.name)+'</b> ataca com <b>desvantagem</b> até '
          +'o próximo turno de '+esc(c.name)+'.')}}}
  if(notes.length){
    actionChat(c.name,notes.join('<br>'),opts);
    save();renderChars();renderEditor();draw()}}
// Quem pode conjurar como ritual ESTA magia: classes com
// Conjuração Ritual (mago, clérigo, druida, bardo), magias do
// livro do talento Conjurador de Rituais (ritualOnly) ou qualquer
// magia de ritual de quem tem o talento.
const RITUAL_CLASS_KEYS=['mago','clerigo','druida','bardo'];
function canRitualCast(c,spell){
  if(!c||!spell||!spell.ritual)return false;
  if(spell.ritualOnly)return hasFeat(c,'Conjurador de Rituais');
  if(RITUAL_CLASS_KEYS.includes(classKeyOfChar(c)))return true;
  if(hasFeat(c,'Conjurador de Rituais'))return true;
  return false}
function clearArmedManeuver(c){
  [...effectsOfChar(c)].filter(x=>x.key.indexOf('manobra-')===0)
    .forEach(e=>endActiveEffect(e,'manobra desarmada',
      {silent:true,keepTemp:true}))}
function armManeuver(c,mk){
  clearArmedManeuver(c);
  applyActiveEffect(c,findCharToken(c),{key:'manobra-'+mk,
    name:'🎲 Manobra armada: '+maneuverName(mk),icon:'🎲',
    targetCharId:c.id,targetTokenId:(findCharToken(c)||{}).id||null,
    casterCharId:c.id,manualDuration:true,
    note:'Manobra do Mestre de Batalha armada — entra no próximo '
      +'ataque com arma (gasta 1 dado de superioridade d'
      +superiorityDie(c)+' ao usar).'})}
// CD de resistência das características de ladino (Assassinar/
// Golpe Mortal usam DES; é a "CD de manobra" do ladino).
function rogueSaveDc(c){
  return 8+charProfBonus(c)+modOf(c.attrs.DES)}
// O alvo já agiu neste combate? (Assassinar: vantagem contra
// quem ainda NÃO agiu.) Fora da 1ª rodada, todo mundo já agiu;
// na 1ª, quem está DEPOIS do turno atual ainda não agiu.
function targetHasActed(targetToken){
  if(!targetToken||!S.combat||!S.combat.active)return true;
  if((S.combat.round||1)>1)return true;
  const entry=combatEntryForToken(targetToken);
  if(!entry)return false;
  const idx=(S.combat.list||[]).indexOf(entry);
  return idx<=(S.combat.turn||0)}
// Escondido DE VERDADE deste alvo: o token rolou Esconder-se
// (stealthHidden) e o total bate a percepção passiva do alvo
// (10 + mod. SAB; sem ficha/atributos, considera escondido —
// o mestre confere na mesa).
function isHiddenFrom(c,targetToken){
  const t=c?findCharToken(c):null;
  // Durante a conjuração, o token já se revelou — vale o retrato
  // do Esconder-se guardado no início DESTA conjuração.
  const sh=(t&&t.stealthHidden)||(c&&c._stealthSnapshot);
  if(!sh)return false;
  if(!targetToken)return true;
  const tc=charOfToken(targetToken);
  const sab=tc?modOf(tc.attrs.SAB)
    :(targetToken.attrs?modOf(targetToken.attrs.SAB||10):null);
  if(sab===null)return true;
  return sh>10+sab}
// Maldição da Lâmina Maldita ativa DESTE bruxo sobre ESTE alvo.
function curseEffectOn(warlock,targetChar){
  if(!warlock||!targetChar)return null;
  return effectsOfChar(warlock).find(e=>e.key==='maldicao-lamina'
    &&e.markCharId===targetChar.id)||null}
// Primeiro ataque corpo a corpo com arma (p/ Frenesi/Retaliação).
function firstMeleeAttack(c){
  return (c.attacks||[]).find(a=>a&&(a.rangeM||1.5)<=1.5+1e-9
    &&a.id!=='desarmado')
    ||(c.attacks||[]).find(a=>a&&a.id!=='desarmado')
    ||(c.attacks||[])[0]||null}
// ---------- Manobras do Mestre de Batalha (etapa4) ----------
// Padrão da casa: manobra de ATAQUE fica ARMADA (como o Golpe
// Atordoante) e entra no próximo ataque com arma — o dado só é
// gasto quando a manobra é USADA (rolagem p/ Preciso, acerto p/
// as demais). Finta/Reagrupar/Precisão do Líder são ação bônus
// próprias; Comando troca 1 ataque + bônus; Aparar e Responder
// são REAÇÕES (disparam sozinhas nas janelas de reação).
function handleManeuver(c,mk,opts,ctx){
  const{fail,done}=ctx;
  const label='Manobra: '+maneuverName(mk);
  // ETAPA 5: Adepto Marcial (talento) usa as manobras que aprendeu
  // com o dado d6 dele, sem ser Mestre de Batalha.
  const isBM=(typeof subclassKeyOfClass==='function'
    ?subclassKeyOfClass(c,'guerreiro'):subclassKeyOf(c))
    ==='mestre-batalha'&&clsLv(c,'guerreiro',3);
  if(!isBM&&!hasFeat(c,'Adepto Marcial'))
    return fail(label,'<b>'+esc(c.name)+'</b> não é <b>Mestre de '
      +'Batalha</b> nv 3+ nem tem o talento <b>Adepto Marcial</b>',
      'class');
  if(!MANEUVERS.some(m=>m[0]===mk))
    return fail(label,'manobra desconhecida','missing');
  if(!maneuversKnown(c).includes(mk))
    return fail(label,'<b>'+esc(c.name)+'</b> não conhece a manobra '
      +'<b>'+esc(maneuverName(mk))+'</b> — escolha na ficha '
      +'(Superioridade em Combate)','choice');
  if(superiorityLeft(c)<=0)
    return fail(label,'<b>'+esc(c.name)+'</b> está sem <b>dados de '
      +'superioridade</b> (voltam no descanso curto/longo)',
      'resource');
  const tk=findCharToken(c,opts.attackerTokenId);
  const tgtTok=opts.targetTokenId
    ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
  const tgtChar=tgtTok?charOfToken(tgtTok):null;
  if(mk==='aparar'||mk==='riposte')
    return fail(label,'<b>'+esc(maneuverName(mk))+'</b> é <b>reação'
      +'</b> — ela é oferecida sozinha na janela de reação quando '
      +'a situação acontece ('+(mk==='aparar'
        ?'dano corpo a corpo de arma em você'
        :'inimigo errar ataque corpo a corpo em você')+').','reaction');
  // --- Ação bônus próprias: Finta, Reagrupar, Precisão do Líder.
  if(mk==='finta'||mk==='reagrupar'||mk==='precisao-lider'){
    const gate=featureGate(c,label,opts);
    if(!gate.ok)return fail(label,gate.reason,gate.code);
    const ec=featureEcon(c,'bonus',opts);
    if(!ec.ok)return fail(label,ec.reason,ec.code);
    if(!tgtTok||tgtTok===tk)
      return fail(label,'marque o alvo (🎯) antes de usar <b>'
        +esc(maneuverName(mk))+'</b>','target');
    if(mk==='finta'){
      if(!tk||tokenDistanceM(tk,tgtTok)>1.5+1e-9)
        return fail(label,'<b>Finta</b> exige o alvo a até <b>1,5 m'
          +'</b> de você','range');
      const res=spendSuperiorityDie(c);if(!res)
        return fail(label,'sem dados de superioridade','resource');
      featureMarkEcon(ec.econ,'bonus');
      const die=superiorityDie(c);
      applyActiveEffect(c,tk,{key:'finta',
        name:'🎭 Finta (Mestre de Batalha)',icon:'🎭',
        casterCharId:c.id,casterName:c.name,targetCharId:c.id,
        targetTokenId:tk.id,markCharId:tgtChar?tgtChar.id:null,
        markTokenId:tgtTok.id,markDie:die,manualDuration:true,
        durationLabel:'até o próximo ataque',
        expiryLabel:'a finta passou',
        note:'Próximo ataque contra '+tgtTok.name+': vantagem; se '
          +'acertar, +1d'+die+' de dano (manobra Finta).'});
      actionChat(c.name,'🎭 <b>'+esc(c.name)+'</b> usa <b>Finta</b> '
        +'contra <b>'+esc(tgtTok.name)+'</b> (1 dado de '
        +'superioridade d'+die+'; restam <b>'+superiorityLeft(c)
        +'</b>): o próximo ataque contra ele tem <b>vantagem</b> '
        +'e, se acertar, soma o dado ao dano.',opts);
      return done()}
    // Reagrupar / Precisão do Líder: alvo é um ALIADO.
    if(!tgtChar)
      return fail(label,'<b>'+esc(maneuverName(mk))+'</b> precisa de '
        +'um <b>aliado</b> marcado (🎯) — personagem, não monstro',
        'target');
    if(tk&&tokenDistanceM(tk,tgtTok)>9+1e-9)
      return fail(label,'o aliado precisa estar a até <b>9 m</b>',
        'range');
    const res=spendSuperiorityDie(c);if(!res)
      return fail(label,'sem dados de superioridade','resource');
    featureMarkEcon(ec.econ,'bonus');
    const die=superiorityDie(c),roll=rollDie(die);
    if(mk==='reagrupar'){
      const total=roll+modOf(c.attrs.CAR);
      grantTempHp(tgtChar,Math.max(0,total));
      actionChat(c.name,'📣 <b>'+esc(c.name)+'</b> usa <b>Reagrupar'
        +'</b>: <b>'+esc(tgtChar.name)+'</b> ganha <b>'
        +Math.max(0,total)+'</b> de PV temporário (1d'+die+' ['
        +roll+'] + CAR '+fmtMod(modOf(c.attrs.CAR))+'). Dados '
        +'restantes: <b>'+superiorityLeft(c)+'</b>.',opts);
      save();renderChars();renderEditor();renderActionBar();draw();
      return done()}
    applyActiveEffect(tgtChar,tgtTok,{key:'precisao-lider',
      name:'🎯 Precisão do Líder',icon:'🎯',casterCharId:c.id,
      casterName:c.name,targetCharId:tgtChar.id,
      targetTokenId:tgtTok.id,atkBonusNext:roll,manualDuration:true,
      durationLabel:'até o próximo ataque',
      expiryLabel:'a precisão do líder passou',
      note:'Soma +'+roll+' na próxima jogada de ataque (dado de '
        +'superioridade do Mestre de Batalha, já rolado).'});
    actionChat(c.name,'🎯 <b>'+esc(c.name)+'</b> usa <b>Precisão do '
      +'Líder</b> em <b>'+esc(tgtChar.name)+'</b>: o próximo ataque '
      +'dele soma <b>+'+roll+'</b> (1d'+die+' rolado). Dados '
      +'restantes: <b>'+superiorityLeft(c)+'</b>.',opts);
    return done()}
  // --- Comando: troca 1 ataque + ação bônus; aliado ataca já.
  if(mk==='comando'){
    const gate=featureGate(c,label,opts);
    if(!gate.ok)return fail(label,gate.reason,gate.code);
    if(!tgtTok||!tk)
      return fail(label,'marque o <b>inimigo</b> (🎯) que o aliado '
        +'vai atacar','target');
    if(!S.combat.active)
      return fail(label,'<b>Comando</b> é manobra de combate — '
        +'inicie o combate antes','combat');
    const myEntry=combatEntryForToken(tk);
    const myEcon=myEntry?entryEcon(myEntry):null;
    if(!myEntry||!isTokenTurn(tk))
      return fail(label,'<b>Comando</b> só no seu turno','turn');
    if(myEcon.bonusUsed)
      return fail(label,'<b>'+esc(c.name)+'</b> já usou a <b>ação '
        +'bônus</b> neste turno','bonus');
    if(myEcon.actionUsed&&myEcon.attacksUsed<=0)
      return fail(label,'<b>'+esc(c.name)+'</b> já gastou a ação '
        +'sem atacar — Comando troca um ataque da ação Atacar',
        'action');
    // Aliado: personagem mais próximo (até 9 m) com a reação livre.
    const allies=S.chars.filter(x=>x.id!==c.id&&x.hp>0)
      .map(x=>({ch:x,tk:findCharToken(x)}))
      .filter(a=>a.tk&&tokenDistanceM(tk,a.tk)<=9+1e-9)
      .filter(a=>{const e=combatEntryForToken(a.tk);
        return e&&!entryEcon(e).reactionUsed})
      .sort((a,b)=>tokenDistanceM(tk,a.tk)-tokenDistanceM(tk,b.tk));
    if(!allies.length)
      return fail(label,'nenhum <b>aliado</b> a até 9 m com a '
        +'<b>reação</b> livre p/ obedecer ao Comando','ally');
    const ally=allies[0];
    const allyAtk=(ally.ch.attacks||[])
      .filter(a=>a&&a.id!=='desarmado')
      .find(a=>tokenDistanceM(ally.tk,tgtTok)
        <=(+a.rangeM||1.5)+1+1e-9)
      ||(ally.ch.attacks||[]).find(a=>a&&a.id!=='desarmado');
    if(!allyAtk)
      return fail(label,'<b>'+esc(ally.ch.name)+'</b> não tem '
        +'ataque com arma p/ obedecer ao Comando','missing');
    const res=spendSuperiorityDie(c);if(!res)
      return fail(label,'sem dados de superioridade','resource');
    myEcon.bonusUsed=true;
    if(myEcon.attacksUsed>0||myEcon.actionUsed)myEcon.attacksUsed++;
    else{myEcon.actionUsed=true;myEcon.attacksUsed=1}
    const die=superiorityDie(c);
    applyActiveEffect(ally.ch,ally.tk,{key:'comando-dado',
      name:'📣 Dado do Comando',icon:'📣',casterCharId:c.id,
      casterName:c.name,targetCharId:ally.ch.id,
      targetTokenId:ally.tk.id,extraDmgFormula:'1d'+die,
      extraDmgOnce:true,manualDuration:true,
      durationLabel:'neste ataque',
      expiryLabel:'o ataque do Comando passou',
      note:'Ataque do Comando do Mestre de Batalha: +1d'+die
        +' de dano se acertar.'});
    actionChat(c.name,'📣 <b>'+esc(c.name)+'</b> usa <b>Ataque de '
      +'Comando</b> (1 dado d'+die+'; restam <b>'
      +superiorityLeft(c)+'</b>): <b>'+esc(ally.ch.name)
      +'</b> ataca <b>'+esc(tgtTok.name)+'</b> AGORA com a reação '
      +'dele, somando o dado ao dano se acertar.',opts);
    save();renderChars();renderEditor();renderActionBar();
    renderCombat();draw();
    const r=performAttack(ally.ch,allyAtk.id,null,
      {targetTokenId:tgtTok.id,reactionAttack:true,fromFeature:true,
       attackerTokenId:ally.tk.id});
    if(!opts.fromRemote)
      sendCharAction({kind:'feature',charId:c.id,
        featureKey:'manobra:comando'});
    return{ok:true,feature:'manobra:comando',attack:r}}
  // --- Evasiva: gasta o dado e soma na CA até o fim do turno.
  if(mk==='evasiva'){
    const gate=featureGate(c,label,opts);
    if(!gate.ok)return fail(label,gate.reason,gate.code);
    const res=spendSuperiorityDie(c);if(!res)
      return fail(label,'sem dados de superioridade','resource');
    const die=superiorityDie(c),roll=rollDie(die);
    applyActiveEffect(c,tk,{key:'evasiva',
      name:'🦶 Manobra Evasiva',icon:'🦶',casterCharId:c.id,
      casterName:c.name,targetCharId:c.id,
      targetTokenId:tk?tk.id:null,acBonus:roll,manualDuration:true,
      durationLabel:'até o fim do turno',
      expiryLabel:'a manobra evasiva acabou',
      note:'+'+roll+' na CA até o fim deste turno (dado de '
        +'superioridade rolado ao se mover).'});
    actionChat(c.name,'🦶 <b>'+esc(c.name)+'</b> usa <b>Manobra '
      +'Evasiva</b>: 1d'+die+' ['+roll+'] → <b>+'+roll+' na CA</b> '
      +'até o fim do turno. Dados restantes: <b>'
      +superiorityLeft(c)+'</b>.',opts);
    return done()}
  // --- Manobras de ataque: ARMAR (o dado entra no ataque).
  const gate=featureGate(c,label,opts);
  if(!gate.ok)return fail(label,gate.reason,gate.code);
  armManeuver(c,mk);
  actionChat(c.name,'🎲 <b>'+esc(c.name)+'</b> prepara a manobra '
    +'<b>'+esc(maneuverName(mk))+'</b> — ela entra no <b>próximo '
    +'ataque com arma</b> (gasta 1 dado d'+superiorityDie(c)
    +' ao usar; restam <b>'+superiorityLeft(c)+'</b>).',opts);
  return done()}
// ---------- FÚRIA ----------
function startRage(c,opts){
  const gate=featureGate(c,'Fúria',opts);
  if(!gate.ok)return blockedAttempt(c.name,'Fúria',gate.reason,
    {...opts,code:gate.code});
  if(isRaging(c))return blockedAttempt(c.name,'Fúria',
    '<b>'+esc(c.name)+'</b> já está em fúria — use o botão de novo '
    +'p/ encerrar',{...opts,code:'already'});
  const ec=featureEcon(c,'bonus',opts);
  if(!ec.ok)return blockedAttempt(c.name,'Fúria',ec.reason,
    {...opts,code:ec.code});
  const res=spendResource(c,'Fúria');
  if(!res)return blockedAttempt(c.name,'Fúria',
    '<b>'+esc(c.name)+'</b> não tem usos de <b>Fúria</b> restantes '
    +'(voltam no descanso longo)',{...opts,code:'resource'});
  featureMarkEcon(ec.econ,'bonus');
  const lv=Math.max(1,+c.level||1);
  const n=S.combat.active?(S.combat.list||[]).length:0;
  const T=combatTurnCount();
  // ETAPA 4: Frenesi (Berserker) entra junto com a fúria; Totem
  // do Urso (nv 3) troca a resistência física pela quase total.
  const frenzy=!!(opts&&opts.frenzy)
    &&subclassKeyOf(c)==='berserker'&&clsLv(c,'barbaro',3);
  const bearTotem=subclassKeyOf(c)==='totem'
    &&c.choices&&c.choices.totem3==='urso'&&clsLv(c,'barbaro',3);
  const resistTypes=bearTotem
    ?['contundente','cortante','perfurante','fogo','gélido','ácido',
      'elétrico','trovejante','veneno','radiante','necrótico','força']
    :['contundente','cortante','perfurante'];
  const data={key:'furia',name:frenzy?'Fúria Frenética':'Fúria',
    icon:'🔥',
    sourceSpell:'',casterCharId:c.id,casterName:c.name,
    targetCharId:c.id,
    resistTypes,
    ...(frenzy?{frenzy:true}:{}),
    durationLabel:'1 minuto',
    durationRounds:10,
    expiresAtTurnCount:(S.combat.active&&n)?T+10*n:null,
    expiresPhase:'start',manualDuration:!S.combat.active,
    expiryLabel:'a fúria acabou (1 minuto)',
    note:'+'+rageDamageBonus(c)+' de dano corpo a corpo de FOR; '
      +'vantagem em testes/resistências de FOR (mestre confere); '
      +'resistência a '+(bearTotem
        ?'TODO dano exceto psíquico (Totem do Urso)'
        :'dano contundente/cortante/perfurante')+' (automática). '
      +'Acaba se passar um turno sem atacar criatura hostil nem '
      +'sofrer dano'+(lv>=15?' — Fúria Persistente: não acaba assim':'')
      +(frenzy?'. FRENESI: ataque corpo a corpo com ação bônus a '
        +'cada turno; ao fim da fúria, +1 nível de exaustão':'')
      +'.'};
  const fx=applyActiveEffect(c,findCharToken(c,opts.attackerTokenId),
    data,opts);
  c.rageMarks={attackedTurn:-1,hurtTurn:-1,
    checkedTurn:T,idleSinceTurn:T};
  actionChat(c.name,'🔥 <b>'+esc(c.name)+'</b> entrou em <b>FÚRIA'
    +(frenzy?' FRENÉTICA':'')+'</b>! +'+rageDamageBonus(c)
    +' de dano corpo a corpo de FOR, resistência a '
    +(bearTotem?'todo dano exceto psíquico (Totem do Urso 🐻)'
      :'dano contundente/cortante/perfurante')+'. '
    +'Usos restantes: <b>'+(res.total-res.used)+'/'+res.total+'</b>.',
    opts);
  // 🧠 Fúria Irracional (etapa4): Berserker nv 6+ NÃO pode ser
  // enfeitiçado/amedrontado em fúria; o que já estava ativo fica
  // SUSPENSO (volta quando a fúria acaba, se ainda durar).
  if(subclassKeyOf(c)==='berserker'&&clsLv(c,'barbaro',6)){
    const susp=[];
    [...effectsOfChar(c)].filter(e=>
      e.condition==='enfeiticado'||e.condition==='amedrontado'
      ||(e.conditions||[]).some(k=>k==='enfeiticado'
        ||k==='amedrontado'))
      .forEach(e=>{susp.push(JSON.parse(JSON.stringify(e)));
        endActiveEffect(e,'suspenso pela Fúria Irracional',
          {silent:true,keepTemp:true})});
    const loose=['enfeiticado','amedrontado']
      .filter(k=>charConds(c).includes(k));
    if(loose.length){susp.push({plain:loose});
      removeCharConditions(c,loose)}
    if(susp.length){c.mindlessSuspended=susp;
      actionChat(c.name,'🧠 <b>Fúria Irracional</b>: enfeitiçado/'
        +'amedrontado ficam <b>suspensos</b> enquanto a fúria '
        +'durar (voltam ao fim, se a duração não tiver acabado).',
        opts)}}
  save();renderChars();renderEditor();renderActionBar();draw();
  return{ok:true,feature:'furia',effectId:fx?fx.id:null}}
function endRage(c,opts){
  const fx=rageEffectOf(c);if(!fx)return null;
  endActiveEffect(fx,'fúria encerrada por '+c.name,opts);
  actionChat(c.name,'🔥 <b>'+esc(c.name)+'</b> encerrou a <b>Fúria</b>.',
    opts);
  save();renderChars();renderEditor();renderActionBar();draw();
  return{ok:true,feature:'furia-fim'}}
// ---------- Forma Selvagem ----------
const WILD_SHAPE_FORMS={
  lobo:{name:'Lobo',cr:0.25,hp:11,ac:13,speedM:12,emoji:'🐺',
    attacks:[['Mordida',4,'2d4+2','perfurante','derruba (FOR CD 11)']]},
  pantera:{name:'Pantera',cr:0.25,hp:13,ac:12,speedM:15,emoji:'🐆',
    attacks:[['Garra',4,'1d4+2','cortante',''],['Mordida',4,'1d6+2','perfurante','']]},
  javali:{name:'Javali',cr:0.25,hp:11,ac:11,speedM:12,emoji:'🐗',
    attacks:[['Presas',3,'1d6+1','cortante','']]},
  'urso-negro':{name:'Urso Negro',cr:0.5,hp:19,ac:11,speedM:12,emoji:'🐻',
    attacks:[['Mordida',3,'1d6+2','perfurante',''],['Garras',3,'2d4+2','cortante','']]},
  'aranha-gigante':{name:'Aranha Gigante',cr:1,hp:26,ac:14,speedM:9,emoji:'🕷️',
    attacks:[['Mordida',5,'1d8+3','perfurante','+ veneno 2d8 (CON CD 11 p/ metade)']]},
  'urso-pardo':{name:'Urso Pardo',cr:1,hp:34,ac:11,speedM:12,emoji:'🐻',
    attacks:[['Mordida',5,'1d8+4','perfurante',''],['Garras',6,'2d6+4','cortante','']]},
  'lobo-atroz':{name:'Lobo Atroz',cr:1,hp:37,ac:14,speedM:15,emoji:'🐺',
    attacks:[['Mordida',5,'2d6+3','perfurante','derruba (FOR CD 13)']]},
  'aguia-gigante':{name:'Águia Gigante',cr:1,hp:26,ac:13,speedM:3,fly:true,emoji:'🦅',
    attacks:[['Bico',5,'1d6+3','perfurante',''],['Garras',5,'2d6+3','cortante','']]}};
function isWildShaped(c){return !!(c&&c.wildShape)}
function wildShapeMaxCr(c){
  const lv=Math.max(1,+c.level||1);
  if(c.subclass==='lua')return lv>=6?Math.floor(lv/3):1;
  return lv>=8?1:lv>=4?0.5:0.25}
function wildShapeAllowed(c,form){
  const lv=Math.max(1,+c.level||1);
  if(form.cr>wildShapeMaxCr(c))return false;
  // Auditoria anim13: natação (nv 4+) e voo (nv 8+) valem para
  // TODO druida — inclusive Círculo da Lua (antes a Lua era
  // isenta por engano; a Lua só muda o ND máximo e a ação bônus).
  if(lv<4&&form.swim)return false;
  if(lv<8&&form.fly)return false;
  return true}
function endWildShape(c,reason,opts){opts=opts||{};
  if(!c.wildShape)return false;
  const ws=c.wildShape;c.wildShape=null;
  c.attacks=ws.prevAttacks;c.ac=ws.prevAc;c.speedM=ws.prevSpeedM;
  migrateCharStage3(c);
  syncTokenHp(c);
  actionChat(c.name,'🐺 <b>'+esc(c.name)+'</b> voltou à forma normal'
    +(reason?' ('+esc(reason)+')':'')+' — PV '+c.hp+'/'
    +effectiveHpMax(c)+'.',opts);
  save();renderChars();renderEditor();renderActionBar();draw();
  return true}
function applyWildShapeDamage(c,amount,opts){
  const ws=c.wildShape;if(!ws)return{carry:amount};
  const before=ws.hp;
  ws.hp=Math.max(0,ws.hp-amount);
  if(ws.hp>0)return{carry:0,
    note:'🐺 Forma de '+ws.name+': '+amount+' de dano nos PV da forma '
      +'('+before+' → '+ws.hp+')'};
  const carry=amount-before;
  const nome=ws.name;
  endWildShape(c,'a forma caiu a 0 PV',opts);
  return{carry,note:'🐺 A forma de '+nome+' <b>caiu</b>! O dano '
    +'excedente ('+carry+') atravessa p/ os PV verdadeiros'}}
// ---------- Motor principal ----------
// ============================================================
// ETAPA 5 — AÇÕES DOS TALENTOS (botões 'talento:<chave>')
// Cada uma valida talento, economia e pré-condição do turno; o
// mestre reexecuta a MESMA função ao receber a ação do jogador.
// ============================================================
function handleFeatFeature(c,key,opts,ctx){
  const{fail,done}=ctx;
  // 🕯️ Ritual: 'ritual:<spellId>' conjura como ritual (sem espaço).
  if(key.indexOf('ritual:')===0){
    const spellId=key.slice('ritual:'.length);
    const spell=(c.spells||[]).find(s=>s.id===spellId);
    const label='Ritual: '+(spell?spell.name:'magia');
    if(!spell)return fail(label,'magia sumiu da ficha','missing');
    if(!canRitualCast(c,spell))
      return fail(label,'<b>'+esc(spell.name)+'</b> não pode ser '
        +'conjurada como ritual por <b>'+esc(c.name)+'</b> '
        +'(magia sem a marca de ritual ou sem o talento/classe '
        +'certa)','ritual');
    const r=performCast(c,spell.id,null,{...opts,ritual:true});
    if(r&&(r.cast||r.awaitingReaction))return done({cast:r});
    return fail(label,'a conjuração ritual foi bloqueada — vê o '
      +'motivo no chat','ritual')}
  const FEAT_OF={'haste-ponta':'Mestre em Armas de Haste',
    'besta-mao':'Especialista em Besta',
    'escudo-empurrar':'Mestre em Escudo',
    'investida-ataque':'Investida','investida-empurrar':'Investida',
    'gwm-ataque':'Mestre em Armas Pesadas',
    'brigao-agarrar':'Brigão de Taverna',
    'curandeiro-kit':'Curandeiro','lider-inspirador':'Líder Inspirador',
    'chef-agrado':'Chef','venenoso-aplicar':'Venenoso',
    'telecinetico-empurrar':'Telecinético',
    'agarrador-imobilizar':'Agarrador'};
  const featName=FEAT_OF[key];
  const label='Talento: '+(featName||key);
  if(!featName||!hasFeat(c,featName))
    return fail(label,'<b>'+esc(c.name)+'</b> não tem o talento '
      +'<b>'+esc(featName||key)+'</b>','feat');
  const gate=featureGate(c,label,opts);
  if(!gate.ok)return fail(label,gate.reason,gate.code);
  const tgtTok=opts.targetTokenId
    ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
  const tgtChar=tgtTok?charOfToken(tgtTok):null;
  switch(key){
   case 'haste-ponta':{
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     const pole=polearmAttackOf(c);
     if(!pole)return fail(label,'<b>'+esc(c.name)+'</b> não tem '
       +'arma de haste na ficha','weapon');
     const mod=(+pole.bonus||0)-charProfBonus(c);
     const butt=sanitizeAttack({id:'talento-ponta',
       name:pole.name+' (outra ponta)',
       bonus:+pole.bonus||0,
       dmgFormula:'1d4'+(mod>0?'+'+mod:mod<0?String(mod):''),
       dmgType:'contundente',rangeM:pole.rangeM,
       props:'outra ponta da arma de haste'});
     c.attacks.push(butt);
     const r=performAttack(c,butt.id,null,{...opts,bonusAttack:true,
       targetTokenId:tgtTok?tgtTok.id:undefined});
     c.attacks=c.attacks.filter(a=>a.id!=='talento-ponta');
     if(r&&r.blockedReasons)return fail(label,'ataque bloqueado — '
       +'vê o motivo no chat','blocked');
     return done({attack:r})}
   case 'besta-mao':{
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     if(ec.econ&&!ec.econ.oneHandAttacked)
       return fail(label,'a besta de mão bônus pede <b>atacar com '
         +'arma de uma mão</b> antes, neste turno','order');
     const hc=(c.attacks||[]).find(a=>isHandCrossbowAttack(a));
     if(!hc)return fail(label,'<b>'+esc(c.name)+'</b> não tem '
       +'<b>besta de mão</b> na ficha','weapon');
     const r=performAttack(c,hc.id,null,{...opts,bonusAttack:true,
       targetTokenId:tgtTok?tgtTok.id:undefined});
     if(r&&r.blockedReasons)return fail(label,'ataque bloqueado — '
       +'vê o motivo no chat','blocked');
     return done({attack:r})}
   case 'escudo-empurrar':{
     if(!equipmentOf(c).shield)
       return fail(label,'<b>'+esc(c.name)+'</b> não está com '
         +'<b>escudo</b> equipado','weapon');
     const{entry,econ}=featEconOf(c,opts);
     if(entry&&econ&&!econ.attackedThisTurn)
       return fail(label,'o empurrão com escudo pede a ação '
         +'<b>Atacar</b> antes, neste turno','order');
     const r=performGrapple(c,{...opts,mode:'shove-push',
       bonusUse:true,targetTokenId:tgtTok?tgtTok.id:undefined});
     if(r&&r.blockedReasons)return fail(label,'empurrão bloqueado '
       +'— vê o motivo no chat','blocked');
     return done({grapple:r})}
   case 'investida-ataque':{
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     if(!ec.econ||!(ec.econ.dashCount>0)||ec.econ.moveUsedM<3)
       return fail(label,'a <b>Investida</b> pede <b>Disparada</b> '
         +'e <b>3 m+</b> de movimento neste turno','order');
     const atk=firstMeleeAttack(c);
     if(!atk)return fail(label,'sem ataque corpo a corpo na ficha',
       'weapon');
     applyActiveEffect(c,ec.token||findCharToken(c),
       {key:'investida-dano',name:'🐎 Investida (+5)',icon:'🐎',
        casterCharId:c.id,casterName:c.name,targetCharId:c.id,
        extraDmgFormula:'5',extraDmgOnce:true,manualDuration:true,
        durationLabel:'neste ataque',expiryLabel:'o ataque da '
          +'Investida passou',
        note:'Investida: +5 no dano deste ataque corpo a corpo.'},
       {silent:true});
     const r=performAttack(c,atk.id,null,{...opts,bonusAttack:true,
       targetTokenId:tgtTok?tgtTok.id:undefined});
     const fx=effectsOfChar(c).find(e=>e.key==='investida-dano');
     if(fx)endActiveEffect(fx,'o ataque da Investida passou',
       {silent:true,keepTemp:true});
     if(r&&r.blockedReasons)return fail(label,'ataque bloqueado — '
       +'vê o motivo no chat','blocked');
     return done({attack:r})}
   case 'investida-empurrar':{
     const{entry,econ}=featEconOf(c,opts);
     if(!entry||!econ||!(econ.dashCount>0)||econ.moveUsedM<3)
       return fail(label,'a <b>Investida</b> pede <b>Disparada</b> '
         +'e <b>3 m+</b> de movimento neste turno','order');
     const r=performGrapple(c,{...opts,mode:'shove-push',
       bonusUse:true,pushM:3,
       targetTokenId:tgtTok?tgtTok.id:undefined});
     if(r&&r.blockedReasons)return fail(label,'empurrão bloqueado '
       +'— vê o motivo no chat','blocked');
     return done({grapple:r})}
   case 'gwm-ataque':{
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     if(!ec.econ||!ec.econ.gwmBonusReady)
       return fail(label,'o ataque bônus pede um <b>crítico</b> '
         +'ou <b>derrubar uma criatura</b> com arma pesada corpo '
         +'a corpo neste turno','order');
     ec.econ.gwmBonusReady=false;
     const atk=firstMeleeAttack(c);
     if(!atk)return fail(label,'sem ataque corpo a corpo na ficha',
       'weapon');
     const r=performAttack(c,atk.id,null,{...opts,bonusAttack:true,
       targetTokenId:tgtTok?tgtTok.id:undefined});
     if(r&&r.blockedReasons)return fail(label,'ataque bloqueado — '
       +'vê o motivo no chat','blocked');
     return done({attack:r})}
   case 'brigao-agarrar':{
     const{entry,econ}=featEconOf(c,opts);
     if(entry&&econ&&!econ.unarmedHit)
       return fail(label,'o agarrão do Brigão pede <b>acertar um '
         +'ataque desarmado</b> (ou improvisado) antes, neste turno',
         'order');
     const r=performGrapple(c,{...opts,mode:'grapple',bonusUse:true,
       targetTokenId:tgtTok?tgtTok.id:undefined});
     if(r&&r.blockedReasons)return fail(label,'agarrão bloqueado '
       +'— vê o motivo no chat','blocked');
     return done({grapple:r})}
   case 'curandeiro-kit':{
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     if(!tgtTok)return fail(label,'marque o aliado (🎯) que vai '
       +'receber o kit','target');
     const inv=normFxName(c.inventory||'');
     if(inv&&!inv.includes('curandeiro'))
       return fail(label,'<b>'+esc(c.name)+'</b> não tem <b>kit '
         +'de curandeiro</b> no inventário','item');
     featureMarkEcon(ec.econ,'action');
     const dice=makeDice(opts);
     if(tgtChar&&tgtChar.hp<=0){
       // Estabilizar com o kit: o alvo volta com 1 PV (talento).
       if(tgtChar.deathSaves&&(tgtChar.deathSaves.dead))
         return fail(label,'<b>'+esc(tgtChar.name)+'</b> já morreu '
           +'— o kit não traz de volta','dead');
       if(tgtChar.deathSaves){tgtChar.deathSaves.stable=true;
         tgtChar.deathSaves.success=3}
       healChar(tgtChar,1,{source:'Kit de curandeiro (Curandeiro)'});
       actionChat(c.name,'🩹 <b>'+esc(c.name)+'</b> usa o <b>kit '
         +'de curandeiro</b> em <b>'+esc(tgtChar.name)+'</b>: '
         +'estabilizado e de volta com <b>1 PV</b> (talento '
         +'Curandeiro).',opts);
       return done({healed:1,stabilized:true})}
     if(tgtChar){
       if(tgtChar.healerKitFed)
         return fail(label,'<b>'+esc(tgtChar.name)+'</b> já '
           +'recebeu o kit do Curandeiro neste descanso '
           +'(1× por criatura/descanso)','used');
       const amount=dice.die(6)+4+Math.max(1,+tgtChar.level||1);
       tgtChar.healerKitFed=true;
       healChar(tgtChar,amount,{source:'Kit de curandeiro'});
       actionChat(c.name,'🩹 <b>'+esc(c.name)+'</b> trata <b>'
         +esc(tgtChar.name)+'</b> com o kit: cura <b>'+amount
         +'</b> PV (1d6 + 4 + '+Math.max(1,+tgtChar.level||1)
         +' de dados de vida máx. dele).',opts);
       return done({healed:amount})}
     if(tgtTok&&tgtTok.hp<=0){
       healToken(tgtTok,1,opts);
       actionChat(c.name,'🩹 <b>'+esc(c.name)+'</b> estabiliza '
         +'<b>'+esc(tgtTok.name)+'</b> com o kit: volta com '
         +'<b>1 PV</b>.',opts);
       return done({healed:1,stabilized:true})}
     return fail(label,'o alvo do kit precisa estar ferido ou '
       +'caído','target')}
   case 'lider-inspirador':{
     if(S.combat.active)
       return fail(label,'o discurso do <b>Líder Inspirador</b> '
         +'leva <b>10 minutos</b> — fora de combate','time');
     const temp=Math.max(0,Math.max(1,+c.level||1)
       +modOf(c.attrs.CAR));
     const party=S.chars.filter(x=>x.kind==='player'&&x.hp>0
       &&!x.inspiredByLeader).slice(0,6);
     if(!party.length)
       return fail(label,'ninguém pode receber o discurso agora '
         +'(até 6 aliados, 1× até o próximo descanso)','used');
     party.forEach(x=>{x.inspiredByLeader=true;
       if(temp>(x.hpTemp||0)){x.hpTemp=temp;syncTokenHp(x)}});
     actionChat(c.name,'📣 <b>'+esc(c.name)+'</b> discursa por '
       +'<b>10 minutos</b> (Líder Inspirador): <b>'
       +party.map(x=>esc(x.name)).join(', ')+'</b> ganham <b>'
       +temp+' PV temporário</b> (nível + CAR).',opts);
     return done({inspired:party.map(x=>x.id),temp})}
   case 'chef-agrado':{
     const target=tgtChar||c;
     if(target.chefTreatUsed)
       return fail(label,'<b>'+esc(target.name)+'</b> já ganhou '
         +'agrado do Chef neste descanso longo','used');
     const temp=charProfBonus(c);
     target.chefTreatUsed=true;
     if(temp>(target.hpTemp||0)){target.hpTemp=temp;
       syncTokenHp(target)}
     actionChat(c.name,'🍪 <b>'+esc(c.name)+'</b> serve um agrado '
       +'a <b>'+esc(target.name)+'</b>: <b>'+temp
       +' PV temporário</b> (proficiência do Chef).',opts);
     return done({temp})}
   case 'venenoso-aplicar':{
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     const res=spendResource(c,'Doses de Veneno');
     if(!res)return fail(label,'<b>'+esc(c.name)+'</b> está sem '
       +'<b>doses de veneno</b> (voltam no descanso longo)',
       'resource');
     featureMarkEcon(ec.econ,'bonus');
     const dc=8+charProfBonus(c)+modOf(c.attrs.DES);
     applyActiveEffect(c,ec.token||findCharToken(c),
       {key:'veneno-aplicado',name:'🧪 Veneno na arma',icon:'🧪',
        casterCharId:c.id,casterName:c.name,targetCharId:c.id,
        poisonFormula:'2d8',poisonDc:dc,manualDuration:true,
        durationLabel:'até o próximo acerto',
        note:'Próximo acerto com arma: o alvo resiste CON CD '
          +dc+' ou sofre 2d8 de veneno (talento Venenoso).'},opts);
     actionChat(c.name,'🧪 <b>'+esc(c.name)+'</b> aplica veneno '
       +'na arma (CD '+dc+'; doses restantes: '
       +resourceLeft(c,'Doses de Veneno')+').',opts);
     return done({dc})}
   case 'telecinetico-empurrar':{
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     if(!tgtTok||!ec.token)
       return fail(label,'marque o alvo (🎯) do empurrão','target');
     if(tokenDistanceM(ec.token,tgtTok)>9+1e-9)
       return fail(label,'o empurrão telecinético alcança '
         +'<b>9 m</b>','range');
     featureMarkEcon(ec.econ,'bonus');
     const dc=8+charProfBonus(c)+telekineticMod(c);
     const dice=makeDice(opts);
     const sr=saveRollForTarget(tgtChar,tgtTok,'FOR',dice,null);
     const passed=!sr.autoFail&&sr.roll.total>=dc;
     let html='🖐️ <b>'+esc(c.name)+'</b> empurra <b>'
       +esc(tgtTok.name)+'</b> com a mente: resistência de FOR '
       +fmtMod(sr.bonus)+': ['+sr.roll.pick+'] = <b>'+sr.roll.total
       +'</b> vs CD '+dc+' → '+(passed?'✅ resistiu'
         :'❌ <b>empurrado 1,5 m</b>');
     if(!passed)html+=' '+pushToken(tgtTok,ec.token,1.5,opts);
     actionChat(c.name,html,opts);
     return done({pushed:!passed,dc})}
   case 'agarrador-imobilizar':{
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail(label,ec.reason,ec.code);
     const held=grapplesHeldBy(c);
     if(!held.length)
       return fail(label,'<b>'+esc(c.name)+'</b> não está '
         +'agarrando ninguém agora','order');
     featureMarkEcon(ec.econ,'action');
     const names=[];
     held.forEach(fx=>{
       const tc=fx.targetCharId
         ?S.chars.find(x=>x.id===fx.targetCharId):null;
       const tt=fx.targetTokenId
         ?tokenByIdAnyScene(fx.targetTokenId):null;
       if(tc){addCharConditions(tc,['contido']);names.push(tc.name)}
       else if(tt&&!tokenConds(tt).includes('contido')){
         tt.conditions=[...tokenConds(tt),'contido'];
         names.push(tt.name)}});
     addCharConditions(c,['contido']);
     actionChat(c.name,'🤼 <b>'+esc(c.name)+'</b> <b>IMOBILIZA</b> '
       +names.map(esc).join(', ')+' (Agarrador): ele e o(s) '
       +'agarrado(s) ficam <b>CONTIDOS</b> enquanto o agarrão '
       +'durar — o mestre desfaz ao soltar.',opts);
     return done({held:held.length})}}
  return fail(label,'ação de talento desconhecida: '+key,'missing')}
// ===== ETAPA 4 RODADA 2 — subclasses: Paladino, Clérigo, Mago,
// Feiticeiro, Druida, Bardo, Patrulheiro e Monge (PHB 2014) =====
// Mesmo padrão da rodada 1: botão aplica de verdade (efeito,
// recurso, resistência, dano), validação no mestre, reações pela
// janela. O genuinamente narrativo fica 📖 (featureSeal).
function sub2Tok(c,opts){
  return findCharToken(c,(opts||{}).attackerTokenId)}
function sub2Target(c,opts){opts=opts||{};
  const t=(opts.targetTokenId?tokenByIdAnyScene(opts.targetTokenId):null)
    ||currentTargetToken(opts);
  if(!t)return null;
  return{token:t,char:charOfToken(t)}}
function sub2TurnStamp(){
  return S.combat&&S.combat.active
    ?(S.combat.round||1)*100000+combatTurnCount():-1}
function sub2TurnMark(c,key){
  const st=sub2TurnStamp();if(st<0)return false;
  c._sub2Marks=c._sub2Marks||{};
  if(c._sub2Marks[key]===st)return true;
  c._sub2Marks[key]=st;return false}
function sub2Spend(c,name,n){
  const r=ensureResource(c,name);
  if(!r||r.total-r.used<(n||1))return false;
  r.used+=(n||1);return true}
function sub2KiDc(c){
  return 8+charProfBonus(c)+modOf((c.attrs||{}).SAB||10)}
function sub2DragonType(c){
  const a=(c.choices&&c.choices.ancestry)||'';
  if(a.includes('acido'))return'acido';
  if(a.includes('relampago'))return'eletrico';
  if(a.includes('veneno'))return'veneno';
  if(a.includes('gelido'))return'gelido';
  return'fogo'}
const SUB2_DIVINE_STRIKE={vida:'radiante',luz:'radiante',
  guerra:'radiante',tempestade:'eletrico',natureza:'fogo',
  trapaca:'veneno',forja:'fogo',tumulo:'necrótico',
  ordem:'psiquico',crepusculo:'necrótico'};
// Criaturas vivas de OUTRO lado dentro do raio de um token centro.
function sub2HostilesIn(c,centerTok,rangeM){
  const out=[];if(!centerTok)return out;const sc=scene();
  (sc.tokens||[]).forEach(t=>{
    if(t.id===centerTok.id)return;
    const tc=charOfToken(t);if(!tc||tc.id===c.id)return;
    if(tc.kind===c.kind)return;
    if((tc.conditions||[]).includes('morto'))return;
    if(tokenDistanceM(centerTok,t,sc.metersPer||1.5)<=rangeM+1e-9)
      out.push({token:t,char:tc})});
  return out}
function sub2AlliesIn(c,centerTok,rangeM,includeSelf){
  const out=[];if(!centerTok)return out;const sc=scene();
  (sc.tokens||[]).forEach(t=>{
    const tc=charOfToken(t);if(!tc)return;
    if(tc.id===c.id){if(includeSelf)out.push({token:t,char:tc});return}
    if(tc.kind!==c.kind&&!tc.companionOf)return;
    if(tc.companionOf&&tc.companionOf!==c.id&&c.kind!=='player')return;
    if((tc.conditions||[]).includes('morto'))return;
    if(tokenDistanceM(centerTok,t,sc.metersPer||1.5)<=rangeM+1e-9)
      out.push({token:t,char:tc})});
  return out}
// Resistência de área genérica das Canalizar/características:
// cada hostil no raio rola; falhou → dano e/ou condição de verdade.
function sub2AreaSave(c,opts,cfg){
  const dice=makeDice(opts),ct=sub2Tok(c,opts),dc=cfg.dc||spellSaveDC(c);
  const lines=[];
  sub2HostilesIn(c,ct,cfg.rangeM).forEach(({token:t,char:tc})=>{
    if(cfg.types&&!cfg.types.includes(compendiumTypeOf(tc)))return;
    const sr=saveRollForTarget(tc,t,cfg.saveAttr,dice,{dc});
    const passed=sr.forcedPass||(!sr.autoFail&&sr.roll.total>=dc);
    let note='';
    if(!passed){
      if(cfg.dmgFormula){
        const dr=rollDiceFormula(cfg.dmgFormula,{dieFn:dice.die});
        damageChar(tc,dr.total,{dmgType:cfg.dmgType,
          sourceKind:'spell',source:cfg.label,attackerChar:c,
          attackerCharId:c.id,attackerToken:ct,targetToken:t});
        note='sofreu <b>'+dr.total+'</b> de dano '+esc(cfg.dmgType||'')}
      if(cfg.conds&&cfg.conds.length){
        applyActiveEffect(tc,t,{key:cfg.key||'sub2-area',
          name:(cfg.icon||'✨')+' '+cfg.label,icon:cfg.icon||'✨',
          casterCharId:c.id,casterName:c.name,
          conditions:cfg.conds,manualDuration:true,
          durationLabel:cfg.durationLabel||'1 minuto',
          repeatSaveAttr:cfg.repeatSaveAttr||'',repeatSaveDc:dc,
          repeatWhen:cfg.repeatSaveAttr?'endTurn':'',
          note:cfg.note||''},opts);
        note+=(note?' e ':'')+'ficou <b>'
          +cfg.conds.map(k=>(conditionDef(k)||[])[2]||k).join(', ')
          +'</b>'}
      if(!note)note='falhou'}
    else if(cfg.dmgFormula&&cfg.halfOnSave){
      const dr=rollDiceFormula(cfg.dmgFormula,{dieFn:dice.die});
      const half=Math.floor(dr.total/2);
      if(half>0)damageChar(tc,half,{dmgType:cfg.dmgType,
        sourceKind:'spell',source:cfg.label,attackerChar:c,
        attackerCharId:c.id,attackerToken:ct,targetToken:t});
      note='resistiu (metade: <b>'+half+'</b>)'}
    else note='resistiu';
    lines.push('<b>'+esc(tc.name)+'</b>: '+cfg.saveAttr+' '
      +sr.roll.total+' vs CD '+dc+' → '+note)});
  return lines}
// Bônus de ataque das características armadas (Arma Sagrada soma o
// mod. de CAR; Golpe Guiado/Bênção soma +10 e se consome).
function sub2AttackBonus(c){
  let b=0;const fx=effectsOfChar(c);
  if(fx.some(e=>e.key==='arma-sagrada'))
    b+=Math.max(0,modOf((c.attrs||{}).CAR||10));
  const guiado=fx.find(e=>e.key==='golpe-guiado');
  if(guiado){b+=10;
    endActiveEffect(guiado,'golpe guiado consumido',{silent:true})}
  return b}
// Conjuração paga com KI (Artes das Sombras e Disciplinas
// Elementais): a magia entra na ficha marcada com
// invocationResource 'Ki' — o motor gasta 1 uso no fluxo normal
// e o restante (custo−1) é pré-gasto aqui; se a conjuração for
// bloqueada, o pré-gasto volta. A CD é a do ki (SAB): o monge
// ganha spellcasting SAB se ainda não tiver.
function castKiSpell(c,spellName,kiCost,opts){
  opts=opts||{};
  const base=COMPENDIUM_SPELLS.find(s=>s.name===spellName);
  if(!base)return{ok:false,reason:'magia fora do compêndio'};
  let sp=(c.spells||[]).find(s=>s.name===spellName&&s.kiSpell);
  if(!sp){sp=sanitizeSpell({...base,id:uid(),
      invocationResource:'Ki'});
    sp.kiSpell=true;c.spells=c.spells||[];c.spells.push(sp)}
  if(!c.spellcasting||!c.spellcasting.attr)
    c.spellcasting={attr:'SAB'};
  if(resourceLeft(c,'Ki')<kiCost)return{ok:false,resource:true,
    reason:'ki insuficiente ('+resourceLeft(c,'Ki')+' de '
      +kiCost+')'};
  const pre=Math.max(0,kiCost-1);
  if(pre>0)sub2Spend(c,'Ki',pre);
  const r=performCast(c,sp.id,null,{...opts});
  if(r&&r.blocked){if(pre>0){const kr=(c.resources||[])
      .find(x=>x.name==='Ki');if(kr)kr.used=Math.max(0,kr.used-pre)}
    return{ok:false,blocked:true,reason:r.reason||'bloqueada'}}
  return{ok:true,cast:r}}
function handleSub2Feature(c,key,opts,ctx){
  const{fail,done,needClass}=ctx;opts=opts||{};
  if(key.indexOf('disciplina:')===0){
    opts={...opts,disciplina:key.slice('disciplina:'.length)};
    key='disciplina'}
  const lv=Math.max(1,+c.level||1),dice=makeDice(opts);
  let gateCls='';
  const gate=(cls,sub,minLv,label)=>{
    const bad=needClass(cls,label);if(bad)return bad;
    gateCls=cls;
    if(sub&&(typeof subclassKeyOfClass==='function'
      ?subclassKeyOfClass(c,cls):c.subclass)!==sub)
      return fail(label,'<b>'+esc(c.name)
      +'</b> não segue esse caminho/domínio','subclass');
    if((typeof classLevelOf==='function'?classLevelOf(c,cls):lv)
      <minLv)return fail(label,'<b>'+label+'</b> entra no nível '
      +minLv+' de '+(CLASS_TEMPLATES[cls]
        ?CLASS_TEMPLATES[cls].name:cls),'level');
    return null};
  const noTarget=(label,extra)=>fail(label,'🎯 <b>Sem alvo</b> — '
    +'clica num token p/ marcar o alvo e usa o botão de novo'
    +(extra?(' ('+extra+')'):''),'target');
  const channel=(label)=>{
    // ETAPA 7: gasta do pool da classe do efeito (Clérigo e
    // Paladino separados quando os dois existem).
    const origin=gateCls==='clerigo'?'Clérigo'
      :gateCls==='paladino'?'Paladino':null;
    if(!spendResource(c,'Canalizar Divindade',origin))
      return fail(label,'<b>Sem usos de Canalizar Divindade</b> '
        +'— volta no descanso curto','resource');
    return null};
  switch(key){
  // ---------- PALADINO ----------
  case 'arma-sagrada':{
    const bad=gate('paladino','devocao',3,'Canalizar: Arma Sagrada');
    if(bad)return bad;
    const ch=channel('Canalizar: Arma Sagrada');if(ch)return ch;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'arma-sagrada',
      name:'✨ Arma Sagrada',icon:'✨',casterCharId:c.id,
      casterName:c.name,manualDuration:true,durationLabel:'1 minuto',
      note:'Soma o mod. de CAR ('+fmtMod(modOf(c.attrs.CAR||10))
        +') nos ataques com a arma; ela emite luz e conta como '
        +'mágica.'},opts);
    actionChat(c.name,'✨ <b>'+esc(c.name)+'</b> consagra a arma '
      +'(<b>Arma Sagrada</b>): <b>'+fmtMod(modOf(c.attrs.CAR||10))
      +'</b> nos ataques por 1 minuto.',opts);
    return done()}
  case 'expulsar-impio':case 'expulsar-infieis':{
    const devocao=key==='expulsar-impio';
    const label=devocao?'Canalizar: Expulsar o Ímpio'
      :'Canalizar: Expulsar os Infiéis';
    const bad=gate('paladino',devocao?'devocao':'ancioes',3,label);
    if(bad)return bad;
    const ch=channel(label);if(ch)return ch;
    const lines=sub2AreaSave(c,opts,{rangeM:9,saveAttr:'SAB',
      types:devocao?['infero','morto-vivo']:['fada','infero'],
      conds:['amedrontado'],key:'expulsar-juramento',icon:'🛡️',
      label,repeatSaveAttr:'SAB',durationLabel:'1 minuto',
      note:'Amedrontado pelo juramento: deve se afastar do '
        +'paladino e não pode se aproximar por vontade própria '
        +'(mestre move); repete a resistência no fim do turno.'});
    actionChat(c.name,'🛡️ <b>'+esc(c.name)+'</b> usa <b>'+label
      +'</b> (Canalizar Divindade)!'
      +(lines.length?'<br>'+lines.join('<br>')
        :'<br><span class="small">Nenhuma criatura do tipo '
          +'afetado a até 9 m.</span>'),opts);
    return done()}
  case 'ira-natureza':{
    const bad=gate('paladino','ancioes',3,'Canalizar: Ira da Natureza');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    if(!tgt||!tgt.char)return noTarget('Canalizar: Ira da Natureza');
    const ch=channel('Canalizar: Ira da Natureza');if(ch)return ch;
    const dc=spellSaveDC(c);
    const sr=saveRollForTarget(tgt.char,tgt.token,'SAB',dice,{dc});
    const passed=sr.forcedPass||(!sr.autoFail&&sr.roll.total>=dc);
    if(!passed)applyActiveEffect(tgt.char,tgt.token,
      {key:'ira-natureza',name:'🌿 Ira da Natureza',icon:'🌿',
       casterCharId:c.id,casterName:c.name,conditions:['contido'],
       manualDuration:true,durationLabel:'1 minuto',
       repeatSaveAttr:'SAB',repeatSaveDc:dc,repeatWhen:'endTurn',
       note:'Vinhas espectrais prendem a criatura (contida); '
         +'repete a resistência no fim de cada turno dela.'},opts);
    actionChat(c.name,'🌿 <b>'+esc(c.name)+'</b> invoca a <b>Ira '
      +'da Natureza</b> contra <b>'+esc(tgt.char.name)+'</b>: '
      +'resistência de SAB '+sr.roll.total+' vs CD '+dc+' → '
      +(passed?'✅ resistiu.':'❌ <b>CONTIDO</b> pelas vinhas '
        +'espectrais!'),opts);
    return done()}
  case 'voto-inimizade':{
    const bad=gate('paladino','vinganca',3,'Canalizar: Voto de Inimizade');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    if(!tgt||!tgt.char)return noTarget('Canalizar: Voto de Inimizade');
    const ch=channel('Canalizar: Voto de Inimizade');if(ch)return ch;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'voto-inimizade',
      name:'⚔️ Voto de Inimizade',icon:'⚔️',casterCharId:c.id,
      casterName:c.name,markCharId:tgt.char.id,
      markTokenId:tgt.token.id,manualDuration:true,
      durationLabel:'1 minuto',
      note:'Vantagem nos ataques contra '+tgt.char.name
        +' (Voto de Inimizade).'},opts);
    actionChat(c.name,'⚔️ <b>'+esc(c.name)+'</b> faz o <b>Voto de '
      +'Inimizade</b> contra <b>'+esc(tgt.char.name)+'</b>: '
      +'vantagem nos ataques contra ele por 1 minuto.',opts);
    return done()}
  case 'abjurar-inimigo':{
    const bad=gate('paladino','vinganca',3,'Canalizar: Abjurar Inimigo');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    if(!tgt||!tgt.char)return noTarget('Canalizar: Abjurar Inimigo');
    const ch=channel('Canalizar: Abjurar Inimigo');if(ch)return ch;
    const dc=spellSaveDC(c);
    const sr=saveRollForTarget(tgt.char,tgt.token,'SAB',dice,{dc});
    const passed=sr.forcedPass||(!sr.autoFail&&sr.roll.total>=dc);
    if(!passed)applyActiveEffect(tgt.char,tgt.token,
      {key:'abjurar-inimigo',name:'🛡️ Abjurar Inimigo',icon:'🛡️',
       casterCharId:c.id,casterName:c.name,
       conditions:['amedrontado'],speedZero:true,manualDuration:true,
       durationLabel:'1 minuto',repeatSaveAttr:'SAB',
       repeatSaveDc:dc,repeatWhen:'endTurn',
       note:'Amedrontado e com deslocamento 0 enquanto durar '
         +'(Abjurar Inimigo); repete no fim do turno.'},opts);
    actionChat(c.name,'🛡️ <b>'+esc(c.name)+'</b> <b>Abjura</b> '
      +'<b>'+esc(tgt.char.name)+'</b>: SAB '+sr.roll.total
      +' vs CD '+dc+' → '+(passed?'✅ resistiu.'
        :'❌ <b>amedrontado</b> e <b>preso no lugar</b> '
          +'(deslocamento 0)!'),opts);
    return done()}
  case 'campeao-ancestral':{
    const bad=gate('paladino','ancioes',20,'Campeão Ancestral');
    if(bad)return bad;
    if(!spendResource(c,'Campeão Ancestral'))
      return fail('Campeão Ancestral','<b>Campeão Ancestral</b> é '
        +'1×/descanso longo','resource');
    applyActiveEffect(c,sub2Tok(c,opts),{key:'campeao-ancestral',
      name:'🌟 Campeão Ancestral',icon:'🌟',casterCharId:c.id,
      casterName:c.name,regenPerTurn:10,manualDuration:true,
      durationLabel:'1 minuto',
      note:'Regenera 10 PV no início de cada turno dele (o livro '
        +'limita a quando está com metade dos PV ou menos — o '
        +'mestre confere); resistências das magias dele têm '
        +'desvantagem (mestre conduz).'},opts);
    actionChat(c.name,'🌟 <b>'+esc(c.name)+'</b> assume a forma do '
      +'<b>Campeão Ancestral</b>: regenera <b>10 PV/turno</b> '
      +'por 1 minuto.',opts);
    return done()}
  case 'anjo-vingador':{
    const bad=gate('paladino','vinganca',20,'Anjo Vingador');
    if(bad)return bad;
    if(!spendResource(c,'Anjo Vingador'))
      return fail('Anjo Vingador','<b>Anjo Vingador</b> é '
        +'1×/descanso longo','resource');
    applyActiveEffect(c,sub2Tok(c,opts),{key:'anjo-vingador',
      name:'👼 Anjo Vingador',icon:'👼',casterCharId:c.id,
      casterName:c.name,flySpeedM:Math.max(9,c.speedM||9),
      manualDuration:true,durationLabel:'1 hora',
      note:'Asas: voa com deslocamento igual ao de caminhada. '
        +'Aura de medo de 9 m (inimigo que começar o turno nela '
        +'resiste SAB ou fica amedrontado) — mestre conduz a '
        +'aura.'},opts);
    actionChat(c.name,'👼 <b>'+esc(c.name)+'</b> se ergue como '
      +'<b>Anjo Vingador</b>: asas e voo por 1 hora (a aura de '
      +'medo o mestre conduz).',opts);
    return done()}
  // ---------- CLÉRIGO ----------
  case 'preservar-vida':{
    const bad=gate('clerigo','vida',2,'Canalizar: Preservar a Vida');
    if(bad)return bad;
    const ch=channel('Canalizar: Preservar a Vida');if(ch)return ch;
    let pool=5*lv;const lines=[];
    const allies=sub2AlliesIn(c,sub2Tok(c,opts),9,true)
      .filter(x=>x.char.hp<Math.floor(effectiveHpMax(x.char)/2))
      .sort((a,b)=>a.char.hp-b.char.hp);
    for(const a of allies){
      if(pool<=0)break;
      const room=Math.floor(effectiveHpMax(a.char)/2)-a.char.hp;
      const give=Math.min(room,pool);if(give<=0)continue;
      healChar(a.char,give,opts);pool-=give;
      lines.push('<b>'+esc(a.char.name)+'</b> +'+give+' PV')}
    actionChat(c.name,'💚 <b>'+esc(c.name)+'</b> usa <b>Preservar '
      +'a Vida</b> (Canalizar Divindade): '
      +(lines.length?lines.join(' · ')
        :'ninguém a até 9 m estava abaixo da metade dos PV.')
      +(pool>0?' <span class="small">(sobraram '+pool+' PV do '
        +'total de '+(5*lv)+' — o teto é a metade dos PV de cada '
        +'um)</span>':''),opts);
    return done()}
  case 'radiancia-amanhecer':{
    const bad=gate('clerigo','luz',2,'Canalizar: Radiança do Amanhecer');
    if(bad)return bad;
    const ch=channel('Canalizar: Radiança do Amanhecer');if(ch)return ch;
    const ct=sub2Tok(c,opts),sc=scene();let dispelled=0;
    if(ct){const cc=tokenCenterOf(ct);
      sc.spellAreas=(sc.spellAreas||[]).filter(a=>{
        if(a.kind!=='darkness')return true;
        const d=Math.hypot(a.x-cc.x,a.y-cc.y)*(sc.metersPer||1.5);
        if(d<=9+(a.radiusM||0)){dispelled++;return false}
        return true});
      if(dispelled)invalidateVision()}
    const lines=sub2AreaSave(c,opts,{rangeM:9,saveAttr:'CON',
      dmgFormula:'2d10+'+lv,dmgType:'radiante',halfOnSave:true,
      icon:'☀️',label:'Radiança do Amanhecer'});
    actionChat(c.name,'☀️ <b>'+esc(c.name)+'</b> irradia a '
      +'<b>Radiança do Amanhecer</b> (Canalizar Divindade)!'
      +(dispelled?'<br>🌑 Escuridão mágica dissipada: '+dispelled
        +' área(s).':'')
      +(lines.length?'<br>'+lines.join('<br>')
        :'<br><span class="small">Nenhum hostil a até 9 m.</span>'),
      opts);
    return done()}
  case 'ataque-guiado':{
    const bad=gate('clerigo','guerra',2,'Canalizar: Ataque Guiado');
    if(bad)return bad;
    const ch=channel('Canalizar: Ataque Guiado');if(ch)return ch;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'golpe-guiado',
      name:'🎯 Ataque Guiado',icon:'🎯',casterCharId:c.id,
      casterName:c.name,manualDuration:true,
      durationLabel:'neste ataque',
      note:'+10 no próximo ataque (Golpe Guiado).'},opts);
    actionChat(c.name,'🎯 <b>'+esc(c.name)+'</b> prepara o '
      +'<b>Ataque Guiado</b>: <b>+10</b> no próximo ataque dele.',
      opts);
    return done()}
  case 'bencao-guerra':{
    const bad=gate('clerigo','guerra',6,'Canalizar: Bênção do Deus da Guerra');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    if(!tgt||!tgt.char)return noTarget('Canalizar: Bênção do Deus da Guerra','pode ser você mesmo ou um aliado');
    const ch=channel('Canalizar: Bênção do Deus da Guerra');if(ch)return ch;
    applyActiveEffect(tgt.char,tgt.token,{key:'golpe-guiado',
      name:'🎯 Bênção do Deus da Guerra',icon:'🎯',
      casterCharId:c.id,casterName:c.name,manualDuration:true,
      durationLabel:'neste ataque',
      note:'+10 no próximo ataque (Bênção do Deus da Guerra).'},opts);
    actionChat(c.name,'🎯 <b>'+esc(c.name)+'</b> concede a '
      +'<b>Bênção do Deus da Guerra</b> a <b>'+esc(tgt.char.name)
      +'</b>: <b>+10</b> no próximo ataque dele.',opts);
    return done()}
  case 'ira-destrutiva':{
    const bad=gate('clerigo','tempestade',2,'Canalizar: Ira Destrutiva');
    if(bad)return bad;
    const ch=channel('Canalizar: Ira Destrutiva');if(ch)return ch;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'ira-destrutiva',
      name:'🌩️ Ira Destrutiva',icon:'🌩️',casterCharId:c.id,
      casterName:c.name,manualDuration:true,
      durationLabel:'na próxima magia',
      note:'Na próxima rolagem de dano de TROVÃO ou RAIO, usa o '
        +'dano MÁXIMO em vez de rolar (Ira Destrutiva).'},opts);
    actionChat(c.name,'🌩️ <b>'+esc(c.name)+'</b> carrega a '
      +'<b>Ira Destrutiva</b>: a próxima magia de trovão/raio '
      +'causa o <b>dano máximo</b>.',opts);
    return done()}
  case 'encantar-animais':{
    const bad=gate('clerigo','natureza',2,'Canalizar: Enfeitiçar Animais e Plantas');
    if(bad)return bad;
    const ch=channel('Canalizar: Enfeitiçar Animais e Plantas');
    if(ch)return ch;
    const lines=sub2AreaSave(c,opts,{rangeM:9,saveAttr:'SAB',
      types:['fera','planta'],conds:['enfeiticado'],
      key:'encantar-animais',icon:'🌿',
      label:'Enfeitiçar Animais e Plantas',repeatSaveAttr:'SAB',
      durationLabel:'1 minuto',
      note:'Enfeitiçado pelo clérigo da Natureza por 1 minuto.'});
    actionChat(c.name,'🌿 <b>'+esc(c.name)+'</b> usa <b>Enfeitiçar '
      +'Animais e Plantas</b> (Canalizar Divindade)!'
      +(lines.length?'<br>'+lines.join('<br>')
        :'<br><span class="small">Nenhuma fera/planta hostil a '
          +'até 9 m.</span>'),opts);
    return done()}
  case 'conhecimento-eras':{
    const bad=gate('clerigo','conhecimento',2,'Canalizar: Conhecimento das Eras');
    if(bad)return bad;
    const ch=channel('Canalizar: Conhecimento das Eras');if(ch)return ch;
    const pool=['arcanismo','historia','natureza','religiao'];
    // Restaura a perícia emprestada da vez anterior, se houver.
    if(c._erasSkill){c.skills=c.skills||{};
      if(c._erasPrev)c.skills[c._erasSkill]=c._erasPrev;
      else delete c.skills[c._erasSkill];
      c._erasSkill=null;c._erasPrev=0}
    const sk=c._erasNext||pool[0];
    c._erasNext=pool[(pool.indexOf(sk)+1)%pool.length];
    c.skills=c.skills||{};
    c._erasPrev=c.skills[sk]||0;c._erasSkill=sk;c.skills[sk]=2;
    const label=(SKILLS.find(s=>s[0]===sk)||[])[1]||sk;
    actionChat(c.name,'📚 <b>'+esc(c.name)+'</b> bebe do '
      +'<b>Conhecimento das Eras</b>: proficiência dobrada em '
      +'<b>'+esc(label)+'</b> por 1 hora (usar de novo troca a '
      +'perícia: a próxima é a seguinte da lista do livro).',opts);
    return done()}
  case 'manto-sombras-canalizar':{
    const bad=gate('clerigo','trapaca',6,'Canalizar: Manto de Sombras');
    if(bad)return bad;
    const ch=channel('Canalizar: Manto de Sombras');if(ch)return ch;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'manto-sombras',
      name:'🌫️ Manto de Sombras',icon:'🌫️',casterCharId:c.id,
      casterName:c.name,condition:'invisivel',manualDuration:true,
      durationLabel:'até o fim do próximo turno',
      endsOnAttackOrCast:true,
      note:'Invisível pelo Manto de Sombras (some ao atacar ou '
        +'conjurar).'},opts);
    actionChat(c.name,'🌫️ <b>'+esc(c.name)+'</b> some no <b>Manto '
      +'de Sombras</b>: invisível até o fim do próximo turno '
      +'(ou até atacar/conjurar).',opts);
    return done()}
  case 'filho-tempestade':{
    const bad=gate('clerigo','tempestade',17,'Filho da Tempestade');
    if(bad)return bad;
    const on=effectsOfChar(c).some(e=>e.key==='filho-tempestade');
    if(on){const fx=effectsOfChar(c)
        .find(e=>e.key==='filho-tempestade');
      endActiveEffect(fx,'asas recolhidas',{silent:true});
      actionChat(c.name,'🌩️ <b>'+esc(c.name)+'</b> recolhe as '
        +'asas da tempestade.',opts);return done()}
    applyActiveEffect(c,sub2Tok(c,opts),{key:'filho-tempestade',
      name:'🌩️ Filho da Tempestade',icon:'🌩️',casterCharId:c.id,
      casterName:c.name,flySpeedM:Math.max(9,c.speedM||9),
      manualDuration:true,durationLabel:'enquanto estiver ao ar livre',
      note:'Voa com o deslocamento de caminhada (Filho da '
        +'Tempestade — só ao ar livre, o mestre confere).'},opts);
    actionChat(c.name,'🌩️ <b>'+esc(c.name)+'</b>, <b>Filho da '
      +'Tempestade</b>, abre as asas e voa.',opts);
    return done()}
  // ---------- MAGO ----------
  case 'pressagio':{
    const bad=gate('mago','adivinhacao',2,'Presságio');if(bad)return bad;
    if(!Array.isArray(c.portentDice)||!c.portentDice.length)
      return fail('Presságio','<b>Sem dados de presságio</b> — '
        +'eles são rolados no <b>descanso longo</b> (2 dados; 3 no '
        +'nível 14)','resource');
    const tgt=sub2Target(c,opts);
    const tc=tgt?tgt.char:c,tt=tgt?tgt.token:sub2Tok(c,opts);
    if(!tc)return noTarget('Presságio');
    const value=c.portentDice.shift();
    applyActiveEffect(tc,tt,{key:'pressagio',
      name:'🔮 Presságio ('+value+')',icon:'🔮',casterCharId:c.id,
      casterName:c.name,markDie:value,manualDuration:true,
      durationLabel:'até o fim do próximo descanso longo',
      note:'A próxima jogada de ataque, resistência ou teste de '
        +'atributo DESTA criatura usa '+value+' no lugar da '
        +'rolagem (Presságio de '+c.name+').'},opts);
    actionChat(c.name,'🔮 <b>'+esc(c.name)+'</b> entrega um dado '
      +'de <b>Presságio</b> a <b>'+esc(tc.name)+'</b>: a próxima '
      +'jogada dela será <b>'+value+'</b> (restam: '
      +(c.portentDice.length?c.portentDice.join(', '):'nenhum')
      +').',opts);
    return done()}
  case 'transposicao':{
    const bad=gate('mago','conjuracao',6,'Transposição Benigna');
    if(bad)return bad;
    if(resourceLeft(c,'Transposição Benigna')<=0)
      return fail('Transposição Benigna','<b>Transposição '
        +'Benigna</b> é 1×/descanso longo','resource');
    const tk=sub2Tok(c,opts);
    if(!tk)return fail('Transposição Benigna','sem token na cena',
      'state');
    actionChat(c.name,'🌀 <b>'+esc(c.name)+'</b> prepara a '
      +'<b>Transposição Benigna</b> — clica no destino (até 9 m).',
      opts);
    startAimMode({kind:'destination',charId:c.id,
      featureKey:'transposicao-benigna',name:'Transposição Benigna',
      rangeM:9,force:false});
    return done()}
  case 'olhar-hipnotico':{
    const bad=gate('mago','encantamento',2,'Olhar Hipnótico');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    if(!tgt||!tgt.char)return noTarget('Olhar Hipnótico');
    const ct=sub2Tok(c,opts);
    if(ct&&tokenDistanceM(ct,tgt.token,scene().metersPer||1.5)>2.2)
      return fail('Olhar Hipnótico','o <b>Olhar Hipnótico</b> '
        +'alcança só quem está <b>colado</b> em você (1,5 m)',
        'range');
    const dc=spellSaveDC(c);
    const sr=saveRollForTarget(tgt.char,tgt.token,'SAB',dice,{dc});
    const passed=sr.forcedPass||(!sr.autoFail&&sr.roll.total>=dc);
    if(!passed)applyActiveEffect(tgt.char,tgt.token,
      {key:'olhar-hipnotico',name:'👁️ Olhar Hipnótico',icon:'👁️',
       casterCharId:c.id,casterName:c.name,
       conditions:['enfeiticado','incapacitado'],speedZero:true,
       manualDuration:true,durationLabel:'até sofrer dano ou '
         +'alguém sacudi-la',endsOnDamage:true,
       repeatSaveAttr:'SAB',repeatSaveDc:dc,repeatWhen:'endTurn',
       note:'Hipnotizada: enfeitiçada, incapacitada e com '
         +'deslocamento 0; repete a resistência no fim do turno '
         +'e acorda se sofrer dano.'},opts);
    actionChat(c.name,'👁️ <b>'+esc(c.name)+'</b> prende <b>'
      +esc(tgt.char.name)+'</b> no <b>Olhar Hipnótico</b>: SAB '
      +sr.roll.total+' vs CD '+dc+' → '+(passed?'✅ resistiu.'
        :'❌ <b>hipnotizada</b> (incapacitada, deslocamento 0)!'),
      opts);
    return done()}
  case 'pedra-transmutador':{
    const bad=gate('mago','transmutacao',6,'Pedra do Transmutador');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    const tc=tgt?tgt.char:c,tt=tgt?tgt.token:sub2Tok(c,opts);
    const modes=[
      ['visao','👁️ Visão no escuro (18 m)',{darkvisionM:18}],
      ['velocidade','💨 Velocidade +3 m',{speedBonusM:3}],
      ['res-fogo','🔥 Resistência a fogo',{resistTypes:['fogo']}],
      ['res-frio','❄️ Resistência a frio',{resistTypes:['frio']}],
      ['res-raio','⚡ Resistência a elétrico',{resistTypes:['eletrico']}],
      ['res-acido','🧪 Resistência a ácido',{resistTypes:['acido']}],
      ['res-veneno','☠️ Resistência a veneno',{resistTypes:['veneno']}]];
    // Benefício anterior da MESMA pedra sai (só vale um por vez).
    S.chars.forEach(x=>effectsOfChar(x)
      .filter(e=>e.key==='pedra-transmutador'
        &&e.casterCharId===c.id)
      .forEach(e=>endActiveEffect(e,'pedra reconfigurada',
        {silent:true})));
    const idx=modes.findIndex(m=>m[0]===(c._pedraModo||''));
    const next=modes[(idx+1)%modes.length];c._pedraModo=next[0];
    applyActiveEffect(tc,tt,{key:'pedra-transmutador',
      name:'💎 Pedra do Transmutador',icon:'💎',casterCharId:c.id,
      casterName:c.name,manualDuration:true,
      durationLabel:'enquanto guardar a pedra',
      ...next[2],note:'Benefício da Pedra do Transmutador: '
        +next[1]+'. (A opção de proficiência em resistência de '
        +'CON o mestre conduz.)'},opts);
    actionChat(c.name,'💎 <b>'+esc(c.name)+'</b> ajusta a <b>Pedra '
      +'do Transmutador</b> de <b>'+esc(tc.name)+'</b>: <b>'
      +next[1]+'</b> (usar de novo troca o benefício).',opts);
    return done()}
  case 'sobrecarga-arm':{
    const bad=gate('mago','evocacao',14,'Sobrecarga');if(bad)return bad;
    if(effectsOfChar(c).some(e=>e.key==='sobrecarga'))
      return fail('Sobrecarga','a <b>Sobrecarga</b> já está '
        +'armada p/ a próxima magia de Evocação','state');
    const free=resourceLeft(c,'Sobrecarga')>0;
    if(free)spendResource(c,'Sobrecarga');
    c._sobrecargaBacklash=!free;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'sobrecarga',
      name:'💥 Sobrecarga',icon:'💥',casterCharId:c.id,
      casterName:c.name,manualDuration:true,
      durationLabel:'na próxima magia de Evocação',
      note:'A próxima magia de Evocação de nível 1+ causa o '
        +'dano MÁXIMO (Sobrecarga)'
        +(free?'.':' — SEM o uso gratuito do dia: o retorno é '
          +'2d12 de dano necrótico por nível da magia no '
          +'próprio mago.')},opts);
    actionChat(c.name,'💥 <b>'+esc(c.name)+'</b> arma a '
      +'<b>Sobrecarga</b>: a próxima magia de Evocação causa o '
      +'dano máximo'+(free?' (uso do dia).'
        :' — <b>sem o uso gratuito</b>: o retorno necrótico '
          +'vem junto.'),opts);
    return done()}
  // ---------- FEITICEIRO ----------
  case 'mare-caos':{
    const bad=gate('feiticeiro','selvagem',1,'Marés do Caos');
    if(bad)return bad;
    if(effectsOfChar(c).some(e=>e.key==='mare-caos'))
      return fail('Marés do Caos','a <b>Maré do Caos</b> já está '
        +'armada p/ a próxima jogada','state');
    if(!spendResource(c,'Marés do Caos'))
      return fail('Marés do Caos','<b>Marés do Caos</b> já usada '
        +'— volta no descanso longo (ou num Surto)','resource');
    applyActiveEffect(c,sub2Tok(c,opts),{key:'mare-caos',
      name:'🌊 Maré do Caos',icon:'🌊',casterCharId:c.id,
      casterName:c.name,manualDuration:true,
      durationLabel:'na próxima jogada',
      note:'Vantagem na próxima jogada de ataque, teste de '
        +'atributo ou resistência (Maré do Caos).'},opts);
    actionChat(c.name,'🌊 <b>'+esc(c.name)+'</b> chama a <b>Maré '
      +'do Caos</b>: vantagem na próxima jogada dele.',opts);
    return done()}
  case 'afinidade-resist':{
    const bad=gate('feiticeiro','draconica',6,'Afinidade Elemental');
    if(bad)return bad;
    if(!sub2Spend(c,'Pontos de Feitiçaria',1))
      return fail('Afinidade Elemental','sem <b>Pontos de '
        +'Feitiçaria</b> p/ a Resistência Elemental','resource');
    const tipo=sub2DragonType(c);
    applyActiveEffect(c,sub2Tok(c,opts),{key:'resist-draconica',
      name:'🐉 Resistência Dracônica',icon:'🐉',casterCharId:c.id,
      casterName:c.name,resistTypes:[tipo],manualDuration:true,
      durationLabel:'1 hora',
      note:'Resistência a dano de '+tipo+' (Afinidade Elemental, '
        +'1 ponto de feitiçaria).'},opts);
    actionChat(c.name,'🐉 <b>'+esc(c.name)+'</b> gasta 1 ponto de '
      +'feitiçaria: <b>resistência a '+esc(tipo)+'</b> por 1 hora '
      +'(Afinidade Elemental).',opts);
    return done()}
  case 'asas-dragao':{
    const bad=gate('feiticeiro','draconica',14,'Asas de Dragão');
    if(bad)return bad;
    const cur=effectsOfChar(c).find(e=>e.key==='asas-dragao');
    if(cur){endActiveEffect(cur,'asas recolhidas',{silent:true});
      actionChat(c.name,'🐉 <b>'+esc(c.name)+'</b> recolhe as '
        +'<b>Asas de Dragão</b>.',opts);return done()}
    applyActiveEffect(c,sub2Tok(c,opts),{key:'asas-dragao',
      name:'🐉 Asas de Dragão',icon:'🐉',casterCharId:c.id,
      casterName:c.name,flySpeedM:Math.max(9,c.speedM||9),
      manualDuration:true,durationLabel:'até recolher as asas',
      note:'Voo igual ao deslocamento (Asas de Dragão).'},opts);
    actionChat(c.name,'🐉 <b>'+esc(c.name)+'</b> abre as <b>Asas '
      +'de Dragão</b> e pode voar.',opts);
    return done()}
  case 'presenca-draconica':{
    const bad=gate('feiticeiro','draconica',18,'Presença Dracônica');
    if(bad)return bad;
    if(!sub2Spend(c,'Pontos de Feitiçaria',5))
      return fail('Presença Dracônica','a <b>Presença Dracônica</b> '
        +'custa 5 pontos de feitiçaria','resource');
    const cond=(c.choices&&c.choices.presencaModo)==='enfeiticado'
      ?'enfeiticado':'amedrontado';
    const lines=sub2AreaSave(c,opts,{rangeM:18,saveAttr:'SAB',
      conds:[cond],key:'presenca-draconica',icon:'🐉',
      label:'Presença Dracônica',durationLabel:'1 minuto',
      note:'Tomado pela Presença Dracônica por até 1 minuto '
        +'(repete a resistência ao sofrer dano — mestre conduz).'});
    actionChat(c.name,'🐉 <b>'+esc(c.name)+'</b> libera a '
      +'<b>Presença Dracônica</b> (5 pontos)!'
      +(lines.length?'<br>'+lines.join('<br>')
        :'<br><span class="small">Nenhum hostil a até 18 m.'
          +'</span>'),opts);
    return done()}
  // ---------- DRUIDA ----------
  case 'forma-cura':{
    const bad=gate('druida','lua',2,'Forma Selvagem de Combate');
    if(bad)return bad;
    if(!c.wildShape)return fail('Forma Selvagem de Combate',
      '<b>'+esc(c.name)+'</b> não está em Forma Selvagem','state');
    let slotLevel=+opts.slotLevel||0;
    if(!slotLevel){for(let l=1;l<=9;l++){
      const s=c.spellSlots&&c.spellSlots[l];
      if(s&&s.used<s.total){slotLevel=l;break}}}
    const s=slotLevel&&c.spellSlots&&c.spellSlots[slotLevel];
    if(!s||s.used>=s.total)
      return fail('Forma Selvagem de Combate','sem espaço de '
        +'magia p/ gastar na cura da forma','resource');
    s.used++;
    const dr=rollDiceFormula(slotLevel+'d8',{dieFn:dice.die});
    const before=c.wildShape.hp;
    c.wildShape.hp=Math.min(c.wildShape.hpMax,
      c.wildShape.hp+dr.total);
    syncTokenHp(c);
    actionChat(c.name,'🌙 <b>'+esc(c.name)+'</b> gasta um espaço '
      +'de nível '+slotLevel+' e cura a forma de <b>'
      +esc(c.wildShape.name)+'</b> em <b>'+dr.total+'</b> PV '
      +'('+before+' → '+c.wildShape.hp+'/'+c.wildShape.hpMax
      +') — Cura da Forma Selvagem de Combate.',opts);
    return done()}
  case 'forma-elemental':{
    const bad=gate('druida','lua',10,'Forma Elemental');if(bad)return bad;
    if(c.wildShape)return fail('Forma Elemental','já está '
      +'transformado — reverta a forma antes','state');
    if(!sub2Spend(c,'Forma Selvagem',2))
      return fail('Forma Elemental','a <b>Forma Elemental</b> '
        +'custa <b>2 usos</b> de Forma Selvagem','resource');
    const FORMS={
      ar:{name:'Elemental do Ar',emoji:'🌪️',hp:90,ac:15,speedM:9,
        attacks:[['Impacto',8,'2d8+5','contundente','']]},
      agua:{name:'Elemental da Água',emoji:'🌊',hp:114,ac:14,
        speedM:9,attacks:[['Impacto',7,'2d8+4','contundente','']]},
      fogo:{name:'Elemental do Fogo',emoji:'🔥',hp:102,ac:13,
        speedM:15,attacks:[['Toque',6,'2d6+3','fogo','']]},
      terra:{name:'Elemental da Terra',emoji:'🪨',hp:126,ac:17,
        speedM:9,attacks:[['Impacto',8,'2d8+5','contundente','']]}};
    const order=['ar','agua','fogo','terra'];
    const fk=opts.formKey&&FORMS[opts.formKey]?opts.formKey
      :(c._elementalNext||'ar');
    c._elementalNext=order[(order.indexOf(fk)+1)%order.length];
    const form=FORMS[fk];
    c.wildShape={key:'elemental-'+fk,name:form.name,
      emoji:form.emoji,hp:form.hp,hpMax:form.hp,ac:form.ac,
      prevAttacks:c.attacks,prevAc:c.ac,prevSpeedM:c.speedM};
    c.attacks=form.attacks.map(a=>sanitizeAttack({name:a[0],
      bonus:a[1],dmgFormula:a[2],dmgType:a[3],rangeM:1.5,
      props:a[4]||''}));
    c.ac=form.ac;c.speedM=form.speedM;
    migrateCharStage3(c);syncTokenHp(c);
    const tk2=sub2Tok(c,opts);if(tk2)tk2.emoji=form.emoji;
    actionChat(c.name,'🌙 <b>'+esc(c.name)+'</b> assume a <b>Forma '
      +'Elemental: '+esc(form.name)+'</b>! PV da forma <b>'
      +form.hp+'</b> · CA '+form.ac+' (custou 2 usos de Forma '
      +'Selvagem; usar de novo cicla o elemento).',opts);
    return done()}
  // ---------- BARDO ----------
  case 'magia-batalha':{
    const bad=gate('bardo','bravura',14,'Magia de Batalha');
    if(bad)return bad;
    if(!c.battleMagicReady)return fail('Magia de Batalha',
      'a <b>Magia de Batalha</b> só vale logo depois de conjurar '
      +'uma magia de bardo com a ação neste turno','state');
    const atk=(c.attacks||[]).find(a=>a.weaponRef||a.rangeM<=1.5)
      ||(c.attacks||[])[0];
    if(!atk)return fail('Magia de Batalha','sem ataque com arma '
      +'na ficha','missing');
    const tgt=sub2Target(c,opts);
    if(!tgt)return noTarget('Magia de Batalha');
    c.battleMagicReady=false;
    const r=performAttack(c,atk.id,null,{...opts,
      targetTokenId:tgt.token.id,bonusAttack:true});
    return done({attack:r})}
  // ---------- PATRULHEIRO ----------
  case 'companheiro-invocar':{
    const bad=gate('patrulheiro','mestre-feras',3,'Companheiro do Patrulheiro');
    if(bad)return bad;
    if(S.chars.some(x=>x.companionOf===c.id))
      return fail('Companheiro do Patrulheiro','<b>'+esc(c.name)
        +'</b> já tem um companheiro nesta mesa','state');
    const kind=(c.choices&&c.choices.companion)||'lobo';
    const made=spawnCompanion(c,kind);
    if(!made)return fail('Companheiro do Patrulheiro',
      'não deu p/ criar o companheiro','state');
    // Entra na iniciativa LOGO depois do dono, com a iniciativa
    // dele (PHB: o companheiro age no seu turno).
    if(S.combat&&S.combat.active){
      const ot=sub2Tok(c,opts);
      const oi=S.combat.list.findIndex(e=>ot&&e.tokenId===ot.id);
      if(oi>=0)S.combat.list.splice(oi+1,0,
        {...S.combat.list[oi],tokenId:made.token.id,
         name:made.token.name,
         econ:{actionUsed:false,bonusUsed:false,reactionUsed:false,
           moveUsedM:0,dashCount:0,attacksUsed:0,
           castActionSpellLevel:null,disengaged:false,
           readied:null}})}
    actionChat(c.name,'🐾 <b>'+esc(made.c.name)+'</b> surge ao '
      +'lado de <b>'+esc(c.name)+'</b>! PV '+made.c.hp+' · CA '
      +made.c.ac+' (com a proficiência do dono somada em CA, '
      +'ataques, dano e resistências) — age na iniciativa do '
      +'dono.',opts);
    return done({companionId:made.c.id})}
  case 'companheiro-atacar':{
    const bad=gate('patrulheiro','mestre-feras',3,'Companheiro do Patrulheiro');
    if(bad)return bad;
    const comp=S.chars.find(x=>x.companionOf===c.id);
    if(!comp)return fail('Companheiro do Patrulheiro','sem '
      +'companheiro em campo — invoca ele primeiro','state');
    const tgt=sub2Target(c,opts);
    if(!tgt)return noTarget('Companheiro: atacar');
    const atk=(comp.attacks||[])[0];
    if(!atk)return fail('Companheiro do Patrulheiro',
      'o companheiro não tem ataques na ficha','missing');
    const n=Math.max(1,comp.attacksPerAction||1);
    let last=null;
    // O comando é a AÇÃO do dono (validada aqui no mestre); o
    // ataque do companheiro usa o bypass do motor (force).
    for(let i=0;i<n;i++)last=performAttack(comp,atk.id,null,
      {...opts,targetTokenId:tgt.token.id,bonusAttack:false,
       force:true});
    actionChat(c.name,'🐾 <b>'+esc(c.name)+'</b> comanda o ataque '
      +'de <b>'+esc(comp.name)+'</b> (ação dele'
      +(n>1?'; Fúria da Besta: '+n+' ataques':'')+').',opts);
    return done({attack:last})}
  case 'saraivada':case 'giro':{
    const label=key==='saraivada'?'Ataque Múltiplo: Saraivada'
      :'Ataque Múltiplo: Ataque Giratório';
    const bad=gate('patrulheiro','cacador',11,label);if(bad)return bad;
    if(c.choices&&c.choices.hunterMulti
       &&c.choices.hunterMulti!==key)
      return fail(label,'a sua escolha de Ataque Múltiplo foi '
        +'outra ('+c.choices.hunterMulti+')','choice');
    const ct=sub2Tok(c,opts);if(!ct)return fail(label,'sem token',
      'state');
    const ranged=key==='saraivada';
    const atk=(c.attacks||[]).find(a=>ranged
      ?(a.rangeM||0)>1.5:!(a.rangeM>1.5))||(c.attacks||[])[0];
    if(!atk)return fail(label,'sem ataque adequado na ficha',
      'missing');
    let center=ct;
    if(ranged){const tgt=sub2Target(c,opts);
      if(!tgt)return noTarget(label,'o centro da Saraivada é o '
        +'alvo 🎯');
      center=tgt.token}
    const targets=sub2HostilesIn(c,center,ranged?3:2.2);
    if(!targets.length)return fail(label,'nenhum hostil no raio '
      +(ranged?'de 3 m do centro':'de 1,5 m de você'),'range');
    const results=targets.map(({token:t})=>performAttack(c,atk.id,
      null,{...opts,targetTokenId:t.id,bonusAttack:true,
       volley:true}));
    actionChat(c.name,(ranged?'🏹':'🌀')+' <b>'+esc(c.name)
      +'</b> dispara o <b>'+label+'</b>: '+targets.length
      +' alvo(s) — '+results.map((r,i)=>esc(targets[i].char.name)
        +': '+(r&&r.hit?'✅ acertou':'❌ errou')).join(' · ')+'.',
      opts);
    return done({attacks:results.length})}
  case 'hordas-ataque':{
    const bad=gate('patrulheiro','cacador',3,'Quebrador de Hordas');
    if(bad)return bad;
    const tid=c.hordeReadyFor;
    if(!tid)return fail('Quebrador de Hordas','o ataque extra '
      +'nasce quando você ACERTA uma criatura com outra a 1,5 m '
      +'dela neste turno','state');
    const t=tokenByIdAnyScene(tid);
    if(!t)return fail('Quebrador de Hordas','o alvo extra saiu '
      +'da cena','state');
    c.hordeReadyFor=null;
    const atk=(c.attacks||[])[0];
    const r=performAttack(c,atk.id,null,{...opts,
      targetTokenId:t.id,bonusAttack:true});
    return done({attack:r})}
  // ---------- MONGE ----------
  case 'mao-aberta':{
    const bad=gate('monge','mao-aberta',3,'Técnica da Mão Aberta');
    if(bad)return bad;
    const modes=[['derrubar','derrubar (resist. DES)'],
      ['empurrar','empurrar 4,5 m (resist. FOR)'],
      ['sem-reacao','tirar a reação do alvo']];
    const cur=effectsOfChar(c).find(e=>e.key==='mao-aberta');
    if(cur)endActiveEffect(cur,'técnica trocada',{silent:true});
    const idx=modes.findIndex(m=>m[0]===(c._maoModo||''));
    const next=cur?modes[(idx+1)%modes.length]:modes[0];
    if(cur&&idx===modes.length-1){c._maoModo='';
      actionChat(c.name,'🥋 <b>'+esc(c.name)+'</b> desarma a '
        +'<b>Técnica da Mão Aberta</b>.',opts);return done()}
    c._maoModo=next[0];
    applyActiveEffect(c,sub2Tok(c,opts),{key:'mao-aberta',
      name:'🥋 Mão Aberta: '+next[0],icon:'🥋',casterCharId:c.id,
      casterName:c.name,manualDuration:true,
      durationLabel:'no próximo acerto desarmado',
      note:'No próximo acerto DESARMADO: '+next[1]
        +' (Técnica da Mão Aberta, CD do ki '+sub2KiDc(c)+').'},
      opts);
    actionChat(c.name,'🥋 <b>'+esc(c.name)+'</b> prepara a '
      +'<b>Técnica da Mão Aberta</b>: próximo acerto desarmado '
      +'vai <b>'+next[1]+'</b> (usar de novo troca a técnica).',
      opts);
    return done()}
  case 'tranquilidade':{
    const bad=gate('monge','mao-aberta',11,'Tranquilidade');
    if(bad)return bad;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'santuario',
      name:'🕊️ Tranquilidade',icon:'🕊️',casterCharId:c.id,
      casterName:c.name,repeatSaveDc:sub2KiDc(c),
      endsOnAttackOrCast:true,manualDuration:true,
      durationLabel:'até atacar/conjurar ou o próximo descanso longo',
      note:'Tranquilidade: quem for atacar o monge testa SAB '
        +'(CD '+sub2KiDc(c)+') ou precisa escolher outro alvo; '
        +'some se ele atacar ou conjurar.'},opts);
    actionChat(c.name,'🕊️ <b>'+esc(c.name)+'</b> entra em '
      +'<b>Tranquilidade</b>: atacar ele exige resistência de '
      +'SAB (CD '+sub2KiDc(c)+').',opts);
    return done()}
  case 'integridade':{
    const bad=gate('monge','mao-aberta',6,'Integridade Corporal');
    if(bad)return bad;
    if(!spendResource(c,'Integridade Corporal'))
      return fail('Integridade Corporal','<b>Integridade '
        +'Corporal</b> é 1×/descanso longo','resource');
    const heal=3*lv;
    healChar(c,heal,opts);
    actionChat(c.name,'🧘 <b>'+esc(c.name)+'</b> respira e se '
      +'refaz: <b>Integridade Corporal</b> cura <b>'+heal
      +' PV</b> (3 × nível).',opts);
    return done()}
  case 'palma-vibrante':{
    const bad=gate('monge','mao-aberta',17,'Palma Vibrante');
    if(bad)return bad;
    if(!sub2Spend(c,'Ki',3))
      return fail('Palma Vibrante','a <b>Palma Vibrante</b> '
        +'custa 3 ki','resource');
    applyActiveEffect(c,sub2Tok(c,opts),{key:'palma-vibrante',
      name:'🫨 Palma Vibrante',icon:'🫨',casterCharId:c.id,
      casterName:c.name,manualDuration:true,
      durationLabel:'no próximo acerto desarmado',
      note:'No próximo acerto desarmado, planta a vibração '
        +'quase imperceptível (Palma Vibrante).'},opts);
    actionChat(c.name,'🫨 <b>'+esc(c.name)+'</b> carrega a '
      +'<b>Palma Vibrante</b> (3 ki): o próximo acerto desarmado '
      +'planta a vibração.',opts);
    return done()}
  case 'palma-liberar':{
    const bad=gate('monge','mao-aberta',17,'Palma Vibrante');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    if(!tgt||!tgt.char)return noTarget('Palma Vibrante: liberar');
    const vib=effectsOfChar(tgt.char)
      .find(e=>e.key==='vibracao'&&e.casterCharId===c.id);
    if(!vib)return fail('Palma Vibrante: liberar','<b>'
      +esc(tgt.char.name)+'</b> não tem a vibração plantada',
      'state');
    endActiveEffect(vib,'vibração liberada',{silent:true});
    const dc=sub2KiDc(c);
    const sr=saveRollForTarget(tgt.char,tgt.token,'CON',dice,{dc});
    const passed=sr.forcedPass||(!sr.autoFail&&sr.roll.total>=dc);
    if(!passed){
      damageChar(tgt.char,Math.max(0,tgt.char.hp),
        {dmgType:'necrótico',sourceKind:'spell',
         source:'Palma Vibrante',attackerChar:c,
         attackerCharId:c.id,attackerToken:sub2Tok(c,opts),
         targetToken:tgt.token,noRetaliation:true});
      actionChat(c.name,'🫨 <b>PALMA VIBRANTE!</b> <b>'
        +esc(tgt.char.name)+'</b> falhou na resistência de CON '
        +'('+sr.roll.total+' vs CD '+dc+') — a vibração o '
        +'derruba a <b>0 PV</b>!',opts)}
    else{
      const dr=rollDiceFormula('10d10',{dieFn:dice.die});
      damageChar(tgt.char,dr.total,{dmgType:'necrótico',
        sourceKind:'spell',source:'Palma Vibrante',
        attackerChar:c,attackerCharId:c.id,
        attackerToken:sub2Tok(c,opts),targetToken:tgt.token,
        noRetaliation:true});
      actionChat(c.name,'🫨 <b>'+esc(c.name)+'</b> libera a '
        +'<b>Palma Vibrante</b>: <b>'+esc(tgt.char.name)
        +'</b> resistiu ('+sr.roll.total+' vs CD '+dc+') e '
        +'sofre <b>'+dr.total+'</b> de dano necrótico.',opts)}
    return done()}
  case 'sombra-escuridao':case 'sombra-silencio':
  case 'sombra-passos':{
    const bad=gate('monge','sombra',3,'Artes das Sombras');
    if(bad)return bad;
    const spellName=key==='sombra-escuridao'?'Escuridão'
      :key==='sombra-silencio'?'Silêncio':'Passos sem Pegadas';
    const r=castKiSpell(c,spellName,2,opts);
    if(!r.ok)return fail('Artes das Sombras: '+spellName,
      r.reason||'não deu p/ conjurar','resource');
    actionChat(c.name,'🌑 <b>'+esc(c.name)+'</b> molda o ki nas '
      +'<b>Artes das Sombras</b>: conjura <b>'+spellName
      +'</b> (2 ki, sem espaço de magia).',opts);
    return done({cast:r.cast})}
  case 'sombra-visao':{
    const bad=gate('monge','sombra',3,'Artes das Sombras');
    if(bad)return bad;
    const tgt=sub2Target(c,opts);
    const tc=tgt?tgt.char:c,tt=tgt?tgt.token:sub2Tok(c,opts);
    if(!sub2Spend(c,'Ki',2))
      return fail('Artes das Sombras: Visão no Escuro','sem ki '
        +'(custa 2)','resource');
    applyActiveEffect(tc,tt,{key:'visao-escuro-ki',
      name:'🌑 Visão no Escuro (ki)',icon:'🌑',casterCharId:c.id,
      casterName:c.name,darkvisionM:18,manualDuration:true,
      durationLabel:'8 horas',
      note:'Visão no escuro de 18 m pelas Artes das Sombras.'},
      opts);
    actionChat(c.name,'🌑 <b>'+esc(c.name)+'</b> concede <b>Visão '
      +'no Escuro</b> (18 m, 8 horas) a <b>'+esc(tc.name)
      +'</b> com 2 ki.',opts);
    return done()}
  case 'passo-sombras':{
    const bad=gate('monge','sombra',6,'Passo das Sombras');
    if(bad)return bad;
    const tk=sub2Tok(c,opts);
    if(!tk)return fail('Passo das Sombras','sem token na cena',
      'state');
    actionChat(c.name,'🌑 <b>'+esc(c.name)+'</b> se prepara p/ '
      +'saltar entre as sombras — clica no destino (até 18 m; '
      +'chegando, o primeiro ataque tem vantagem).',opts);
    startAimMode({kind:'destination',charId:c.id,
      featureKey:'passo-sombras',name:'Passo das Sombras',
      rangeM:18,force:false});
    return done()}
  case 'manto-sombras':{
    const bad=gate('monge','sombra',11,'Manto de Sombras');
    if(bad)return bad;
    applyActiveEffect(c,sub2Tok(c,opts),{key:'manto-sombras',
      name:'🌫️ Manto de Sombras',icon:'🌫️',casterCharId:c.id,
      casterName:c.name,condition:'invisivel',manualDuration:true,
      durationLabel:'até atacar ou conjurar',
      endsOnAttackOrCast:true,
      note:'Invisível pelo Manto de Sombras (some ao atacar ou '
        +'conjurar).'},opts);
    actionChat(c.name,'🌫️ <b>'+esc(c.name)+'</b> se cobre com o '
      +'<b>Manto de Sombras</b>: invisível até atacar ou '
      +'conjurar.',opts);
    return done()}
  case 'disciplina':{
    const bad=gate('monge','quatro-elementos',3,'Discípulo dos Elementos');
    if(bad)return bad;
    const disc=opts.disciplina||'';
    const known=(c.choices&&c.choices.disciplinas)||[];
    if(known.length&&!known.includes(disc))
      return fail('Disciplinas Elementais','<b>'+esc(c.name)
        +'</b> não aprendeu essa disciplina','choice');
    const SPELL_DISC={'punho-fogo':['Mãos Flamejantes',2],
      'chamas-fenix':['Bola de Fogo',4],
      'onda':['Muralha de Vento',4]};
    if(SPELL_DISC[disc]){
      const[spellName,ki]=SPELL_DISC[disc];
      const r=castKiSpell(c,spellName,ki,opts);
      if(!r.ok)return fail('Disciplina: '+spellName,
        r.reason||'não deu p/ conjurar','resource');
      actionChat(c.name,'🌋 <b>'+esc(c.name)+'</b> usa a '
        +'disciplina elemental: <b>'+spellName+'</b> ('+ki
        +' ki, sem espaço de magia).',opts);
      return done({cast:r.cast})}
    if(disc==='defesa-pedra'){
      if(!sub2Spend(c,'Ki',5))
        return fail('Disciplina: Defesa de Pedra','a <b>Defesa '
          +'de Pedra</b> custa 5 ki','resource');
      applyActiveEffect(c,sub2Tok(c,opts),{key:'defesa-pedra',
        name:'🪨 Defesa de Pedra',icon:'🪨',casterCharId:c.id,
        casterName:c.name,resistWeapon:true,
        resistTypes:['contundente','perfurante','cortante'],
        manualDuration:true,durationLabel:'1 hora',
        concentration:true,
        note:'Pele de pedra: resistência a dano físico de armas '
          +'não mágicas (Defesa de Pedra, concentração).'},opts);
      actionChat(c.name,'🪨 <b>'+esc(c.name)+'</b> endurece a '
        +'pele como pedra (5 ki): <b>resistência a dano físico '
        +'de armas não mágicas</b> por 1 hora.',opts);
      return done()}
    if(disc==='chicote-agua'||disc==='punho-ar'){
      const tgt=sub2Target(c,opts);
      if(!tgt||!tgt.char)return noTarget(disc==='chicote-agua'
        ?'Chicote de Água':'Punho de Ar Inabalável');
      const ct=sub2Tok(c,opts);
      if(ct&&tokenDistanceM(ct,tgt.token,scene().metersPer||1.5)>9)
        return fail('Disciplina elemental','o alvo está além '
          +'dos <b>9 m</b> da disciplina','range');
      if(!sub2Spend(c,'Ki',2))
        return fail('Disciplina elemental','sem ki (custa 2)',
          'resource');
      const agua=disc==='chicote-agua',dc=sub2KiDc(c);
      const sr=saveRollForTarget(tgt.char,tgt.token,
        agua?'DES':'FOR',dice,{dc});
      const passed=sr.forcedPass||(!sr.autoFail
        &&sr.roll.total>=dc);
      let extra='';
      if(!passed){
        const dr=rollDiceFormula('3d10',{dieFn:dice.die});
        damageChar(tgt.char,dr.total,{dmgType:'contundente',
          sourceKind:'spell',source:agua?'Chicote de Água'
            :'Punho de Ar Inabalável',attackerChar:c,
          attackerCharId:c.id,attackerToken:ct,
          targetToken:tgt.token});
        if(agua){addCharConditions(tgt.char,['caido']);
          extra=' e <b>caiu</b> (o mestre pode trocar por puxar '
            +'7,5 m na direção do monge)'}
        else{const pr=ct?pushToken(tgt.token,ct,6,opts):null;
          addCharConditions(tgt.char,['caido']);
          extra=' — <b>empurrado '+(pr&&pr.movedM
            ?fmtM1(pr.movedM):'6 m')+'</b> e <b>caído</b>'}}
      actionChat(c.name,(agua?'💧':'🌬️')+' <b>'+esc(c.name)
        +'</b> usa <b>'+(agua?'Chicote de Água'
          :'Punho de Ar Inabalável')+'</b> (2 ki) em <b>'
        +esc(tgt.char.name)+'</b>: '+(agua?'DES':'FOR')+' '
        +sr.roll.total+' vs CD '+dc+' → '+(passed
          ?'✅ resistiu.':'❌ sofreu o golpe'+extra+'.'),opts);
      return done()}
    if(disc==='garra-vento'){
      const tgt=sub2Target(c,opts);
      if(!tgt||!tgt.char)return noTarget('Garra do Vento Norte');
      if(!sub2Spend(c,'Ki',2))
        return fail('Garra do Vento Norte','sem ki (custa 2)',
          'resource');
      const atkBonus=charProfBonus(c)+modOf(c.attrs.DES||10);
      const roll=dice.d20('normal',atkBonus);
      const ac=tgt.char?effectiveAcForChar(tgt.char)
        :(tgt.token.ac||10);
      const hit=roll.pick===20||(roll.pick!==1
        &&roll.total>=ac);
      let dmgNote='';
      if(hit){const dr=rollDiceFormula('3d10',{dieFn:dice.die});
        damageChar(tgt.char,dr.total,{dmgType:'contundente',
          sourceKind:'spell',source:'Garra do Vento Norte',
          attackerChar:c,attackerCharId:c.id,
          attackerToken:sub2Tok(c,opts),targetToken:tgt.token});
        dmgNote=' — <b>'+dr.total+'</b> de dano contundente'}
      actionChat(c.name,'🌬️ <b>'+esc(c.name)+'</b> lança a '
        +'<b>Garra do Vento Norte</b> (2 ki) em <b>'
        +esc(tgt.char.name)+'</b>: ataque '+roll.total+' vs CA '
        +ac+' → '+(hit?'✅ acertou':'❌ errou')+dmgNote+'.',opts);
      return done()}
    return fail('Disciplinas Elementais','disciplina não '
      +'implementada: '+disc,'missing')}
   default:return fail('Subclasse (rodada 2)','ação de subclasse '
    +'desconhecida: '+key,'missing')}
}
function useClassFeature(c,featureKey,opts){
  opts=opts||{};
  // CORREÇÃO 3 (revisor, etapas 1–8): numa ficha MULTICLASSE, a
  // característica roda no contexto da classe DONA dela — a dona é
  // descoberta pelos botões que cada classe gera (com a subclasse
  // dela) e c.subclass é trocado durante a execução e restaurado
  // no fim. Assim os trechos que leem a subclasse (Forma Selvagem
  // da Lua, Frenesi do Berserker, manobras do Mestre de Batalha…)
  // enxergam a subclasse certa mesmo quando ela é a SECUNDÁRIA.
  // O nível por classe o needClass da implementação já acerta.
  if(c&&typeof charClasses==='function'
     &&typeof classFeatureButtonsSingle==='function'){
    const list=charClasses(c);
    if(list.length>1){
      let owner=null;const savedSub=c.subclass;
      for(const e of list){
        c.subclass=e.subclass||'';
        if(classFeatureButtonsSingle(c,e.key,e.level)
          .some(b=>b.key===featureKey)){owner=e;break}}
      c.subclass=savedSub;
      if(owner&&owner.key!==list[0].key){
        c.subclass=owner.subclass||'';
        try{return useClassFeatureInner(c,featureKey,
          {...opts,clsKey:owner.key})}
        finally{c.subclass=savedSub}}}}
  return useClassFeatureInner(c,featureKey,opts)}
function useClassFeatureInner(c,featureKey,opts){opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  const clsKey=(typeof classKeyOfChar==='function')
    ?classKeyOfChar(c):null;
  // ETAPA 7: lv começa no total, mas needClass o REDEFINE p/ o
  // nível da classe da característica usada — os portões de nível
  // de cada case passam a valer por classe, não pelo total.
  let lv=Math.max(1,+c.level||1);
  const fail=(label,reason,code)=>blockedAttempt(c.name,label,reason,
    {...opts,code:code||'feature'});
  const done=(extra)=>{
    save();renderChars();renderEditor();renderActionBar();
    renderCombat();draw();
    if(!opts.fromRemote)
      sendCharAction({kind:'feature',charId:c.id,
        featureKey,...(extra&&extra.send||{})});
    return{ok:true,feature:featureKey,...(extra||{})}};
  const needClass=(want,label)=>{
    const wl=(typeof classLevelOf==='function')
      ?classLevelOf(c,want):0;
    if(clsKey!==want&&wl<=0)return fail(label,'<b>'+esc(c.name)
      +'</b> não é '+want+' — característica de outra classe','class');
    if(wl>0)lv=wl;
    return null};
  // ETAPA 4: manobras do Mestre de Batalha ('manobra:<chave>').
  if(featureKey.indexOf('manobra:')===0)
    return handleManeuver(c,featureKey.slice('manobra:'.length),
      opts,{fail,done,needClass});
  // ETAPA 5: ações dos TALENTOS ('talento:<chave>').
  if(featureKey.indexOf('talento:')===0)
    return handleFeatFeature(c,featureKey.slice('talento:'.length),
      opts,{fail,done});
  // ETAPA 4 RODADA 2: subclasses das demais classes ('sub2:<chave>').
  if(featureKey.indexOf('sub2:')===0)
    return handleSub2Feature(c,featureKey.slice('sub2:'.length),
      opts,{fail,done,needClass});
  switch(featureKey){
   case 'furia':{
     if(isRaging(c)){
       if(!opts.fromRemote)
         sendCharAction({kind:'feature',charId:c.id,
           featureKey:'furia-fim'});
       return endRage(c,opts)}
     const bad=needClass('barbaro','Fúria');if(bad)return bad;
     const r=startRage(c,opts);
     if(r&&r.ok&&!opts.fromRemote)
       sendCharAction({kind:'feature',charId:c.id,featureKey:'furia'});
     return r}
   case 'furia-fim':{
     const bad=needClass('barbaro','Fúria');if(bad)return bad;
     return endRage(c,opts)||fail('Fúria','<b>'+esc(c.name)
       +'</b> não está em fúria','state')}
   case 'descuidado':{
     const bad=needClass('barbaro','Ataque Descuidado');if(bad)return bad;
     if(lv<2)return fail('Ataque Descuidado','<b>Ataque Descuidado</b> '
       +'entra no nível 2 de bárbaro','level');
     if(effectsOfChar(c).some(e=>e.key==='descuidado')){
       const fx=effectsOfChar(c).find(e=>e.key==='descuidado');
       endActiveEffect(fx,'ataque descuidado desligado',{silent:true});
       actionChat(c.name,'🪓 <b>'+esc(c.name)
         +'</b> desligou o <b>Ataque Descuidado</b>.',opts);
       return done()}
     const tk=findCharToken(c,opts.attackerTokenId);
     const n=(S.combat.list||[]).length,T=combatTurnCount();
     const until=tk?turnsUntilNextTurnOf(tk.id):null;
     const fx=applyActiveEffect(c,tk,{key:'descuidado',
       name:'Ataque Descuidado',icon:'🪓',casterCharId:c.id,
       casterName:c.name,targetCharId:c.id,
       durationLabel:'até o próximo turno',
       expiresAtTurnCount:(S.combat.active&&n&&until)
         ?T+until:null,expiresPhase:'start',manualDuration:!S.combat.active,
       expiryLabel:'o Ataque Descuidado acabou',
       note:'Vantagem nos seus ataques corpo a corpo de FOR; ataques '
         +'contra você têm vantagem até seu próximo turno.'},opts);
     actionChat(c.name,'🪓 <b>'+esc(c.name)+'</b> ataca <b>descuidado'
       +'</b>: vantagem nos ataques corpo a corpo de FOR deste turno'
       +' — e vantagem p/ quem atacar ele até o próximo turno.',opts);
     return done({effectId:fx?fx.id:null})}
   case 'surto-acao':{
     const bad=needClass('guerreiro','Surto de Ação');if(bad)return bad;
     if(lv<2)return fail('Surto de Ação','<b>Surto de Ação</b> entra '
       +'no nível 2 de guerreiro','level');
     const gate=featureGate(c,'Surto de Ação',opts);
     if(!gate.ok)return fail('Surto de Ação',gate.reason,gate.code);
     if(!S.combat.active)return fail('Surto de Ação','o <b>Surto de '
       +'Ação</b> devolve a ação <b>do turno</b> — inicie o combate '
       +'p/ usar','combat');
     const ec=featureEcon(c,'free',opts);
     if(!ec.ok)return fail('Surto de Ação',ec.reason,ec.code);
     if(!ec.econ||!isTokenTurn(ec.token))
       return fail('Surto de Ação','<b>Surto de Ação</b> só no turno '
         +'de <b>'+esc(c.name)+'</b>','turn');
     if(!ec.econ.actionUsed&&ec.econ.attacksUsed===0)
       return fail('Surto de Ação','a ação de <b>'+esc(c.name)
         +'</b> ainda está livre — o Surto devolve uma ação <b>já '
         +'gasta</b>','state');
     const res=spendResource(c,'Surto de Ação');
     if(!res)return fail('Surto de Ação','sem usos de <b>Surto de '
       +'Ação</b> (volta no descanso curto)','resource');
     ec.econ.actionUsed=false;ec.econ.attacksUsed=0;
     actionChat(c.name,'⚡ <b>'+esc(c.name)+'</b> usa <b>SURTO DE '
       +'AÇÃO</b>! Ganha outra ação neste turno. Usos restantes: <b>'
       +(res.total-res.used)+'/'+res.total+'</b>.',opts);
     // 🌀 Investida Arcana (etapa4): Cavaleiro Arcano nv 15+ pode
     // se teleportar até 9 m ao usar o Surto (mira de destino).
     if(subclassKeyOf(c)==='cavaleiro-arcano'&&lv>=15
        &&!opts.fromRemote){
       actionChat(c.name,'🌀 <b>Investida Arcana</b>: clique no '
         +'destino do teleporte (até 9 m) — ou cancele a mira '
         +'com Esc se não quiser se mover.',opts);
       startAimMode({kind:'destination',charId:c.id,
         featureKey:'investida-arcana',name:'Investida Arcana',
         rangeM:9,force:false})}
     return done()}
   case 'retomar-folego':{
     const bad=needClass('guerreiro','Retomar o Fôlego');if(bad)return bad;
     const gate=featureGate(c,'Retomar o Fôlego',opts);
     if(!gate.ok)return fail('Retomar o Fôlego',gate.reason,gate.code);
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail('Retomar o Fôlego',ec.reason,ec.code);
     if(c.hp>=effectiveHpMax(c)&&!c.wildShape)
       return fail('Retomar o Fôlego','<b>'+esc(c.name)
         +'</b> já está com PV cheio','state');
     const res=spendResource(c,'Retomar o Fôlego');
     if(!res)return fail('Retomar o Fôlego','<b>Retomar o Fôlego</b> '
       +'já foi usado (volta no descanso curto)','resource');
     featureMarkEcon(ec.econ,'bonus');
     const dice=makeDice(opts);
     const roll=dice.die(10),total=roll+lv;
     healChar(c,total,opts);syncTokenHp(c);
     actionChat(c.name,'🫁 <b>'+esc(c.name)+'</b> <b>Retoma o Fôlego'
       +'</b>: 1d10 ['+roll+'] + '+lv+' = <b>+'+total+' PV</b> → '
       +(c.wildShape?c.wildShape.hp:c.hp)+'/'
       +(c.wildShape?c.wildShape.hpMax:effectiveHpMax(c))+' PV.',opts);
     return done({send:{rolls:dice.recorded}})}
   case 'ardilosa-dash':case 'ardilosa-disengage':case 'ardilosa-hide':{
     const bad=needClass('ladino','Ação Ardilosa');if(bad)return bad;
     if(lv<2)return fail('Ação Ardilosa','<b>Ação Ardilosa</b> entra '
       +'no nível 2 de ladino','level');
     const tk=findCharToken(c,opts.attackerTokenId);
     if(!tk)return fail('Ação Ardilosa','<b>'+esc(c.name)
       +'</b> não tem token nesta cena','token');
     const sub=featureKey.replace('ardilosa-','');
     const r=useCombatAction(tk,sub,{...opts,bonusOverride:true,
       featureLabel:'🥷 Ação Ardilosa'});
     return r?{ok:true,feature:featureKey}:r}
   case 'golpe-bonus':case 'ki-rajada':case 'ki-defesa':case 'ki-passo':{
     const bad=needClass('monge','Artes Marciais');if(bad)return bad;
     const tk=findCharToken(c,opts.attackerTokenId);
     if(!tk)return fail(featureKey,'<b>'+esc(c.name)
       +'</b> não tem token nesta cena','token');
     if(featureKey==='golpe-bonus'){
       // Artes Marciais: golpe desarmado de ação bônus após usar a
       // ação p/ Atacar com desarmado/arma de monge neste turno.
       if(S.combat.active){
         const entry=combatEntryForToken(tk);
         const econ=entry?entryEcon(entry):null;
         if(!entry||!isTokenTurn(tk))
           return fail('Golpe bônus','golpe bônus de Artes Marciais '
             +'só no turno de <b>'+esc(c.name)+'</b>','turn');
         if(econ.bonusUsed)
           return fail('Golpe bônus','<b>'+esc(c.name)
             +'</b> já usou a <b>ação bônus</b> neste turno','bonus');
         if(!(econ.actionUsed||econ.attacksUsed>0))
           return fail('Golpe bônus','o golpe bônus das <b>Artes '
             +'Marciais</b> vem <b>depois</b> de usar a ação p/ Atacar '
             +'neste turno','state')}
       const un=c.attacks.find(a=>a.id==='desarmado');
       if(!un)return fail('Golpe bônus','ataque desarmado não '
         +'encontrado na ficha','missing');
       if(!opts.targetTokenId&&!currentTargetToken(opts))
         return fail('Golpe bônus','marque o alvo (🎯) antes — o '
           +'golpe bônus vai direto nele','target');
       const r=requestAttack(c,'desarmado',null,
         {...opts,bonusAttack:true});
       return r&&!r.blocked?{ok:true,feature:featureKey}:r}
     if(lv<2)return fail('Ki','<b>Ki</b> entra no nível 2 de monge',
       'level');
     if(featureKey==='ki-passo'){
       // Passo do Vento: 1 ki, ação bônus = Disparada + Desengajar.
       const gate=featureGate(c,'Passo do Vento',opts);
       if(!gate.ok)return fail('Passo do Vento',gate.reason,gate.code);
       const ec=featureEcon(c,'bonus',opts);
       if(!ec.ok)return fail('Passo do Vento',ec.reason,ec.code);
       const res=spendResource(c,'Ki');
       if(!res)return fail('Passo do Vento','sem <b>Ki</b> '
         +'(volta no descanso curto)','resource');
       featureMarkEcon(ec.econ,'bonus');
       if(ec.econ){ec.econ.dashCount++;ec.econ.disengaged=true}
       actionChat(c.name,'🌬️ <b>'+esc(c.name)+'</b> usa <b>Passo do '
         +'Vento</b> (1 ki): <b>Disparada + Desengajar</b> como ação '
         +'bônus. Ki restante: <b>'+(res.total-res.used)+'/'
         +res.total+'</b>.',opts);
       return done()}
     if(featureKey==='ki-defesa'){
       // Defesa Paciente: 1 ki, ação bônus = Esquiva.
       const gate=featureGate(c,'Defesa Paciente',opts);
       if(!gate.ok)return fail('Defesa Paciente',gate.reason,gate.code);
       const ec=featureEcon(c,'bonus',opts);
       if(!ec.ok)return fail('Defesa Paciente',ec.reason,ec.code);
       const res=spendResource(c,'Ki');
       if(!res)return fail('Defesa Paciente','sem <b>Ki</b> '
         +'(volta no descanso curto)','resource');
       featureMarkEcon(ec.econ,'bonus');
       if(!tk.conditions.includes('esquivando'))
         tk.conditions.push('esquivando');
       actionChat(c.name,'🧘 <b>'+esc(c.name)+'</b> usa <b>Defesa '
         +'Paciente</b> (1 ki): <b>Esquiva</b> como ação bônus — '
         +'ataques contra ele têm desvantagem e ele tem vantagem em '
         +'resistência de DES até o próximo turno. Ki restante: <b>'
         +(res.total-res.used)+'/'+res.total+'</b>.',opts);
       return done()}
     // Rajada de Golpes: 1 ki, ação bônus, 2 golpes desarmados —
     // depois de usar a ação p/ Atacar neste turno.
     if(S.combat.active){
       const entry=combatEntryForToken(tk);
       const econ=entry?entryEcon(entry):null;
       if(!entry||!isTokenTurn(tk))
         return fail('Rajada de Golpes','a <b>Rajada</b> é no turno '
           +'de <b>'+esc(c.name)+'</b>','turn');
       if(econ.bonusUsed)
         return fail('Rajada de Golpes','<b>'+esc(c.name)
           +'</b> já usou a <b>ação bônus</b> neste turno','bonus');
       if(!(econ.actionUsed||econ.attacksUsed>0))
         return fail('Rajada de Golpes','a <b>Rajada de Golpes</b> '
           +'vem <b>depois</b> de usar a ação p/ Atacar neste turno',
           'state')}
     const gate=featureGate(c,'Rajada de Golpes',opts);
     if(!gate.ok)return fail('Rajada de Golpes',gate.reason,gate.code);
     const res=spendResource(c,'Ki');
     if(!res)return fail('Rajada de Golpes','sem <b>Ki</b> '
       +'(volta no descanso curto)','resource');
     const un=c.attacks.find(a=>a.id==='desarmado');
     if(!un)return fail('Rajada de Golpes','ataque desarmado não '
       +'encontrado na ficha','missing');
     if(!opts.targetTokenId&&!currentTargetToken(opts))
       return fail('Rajada de Golpes','marque o alvo (🎯) antes — '
         +'os 2 golpes vão direto nele','target');
     actionChat(c.name,'👊 <b>'+esc(c.name)+'</b> usa <b>RAJADA DE '
       +'GOLPES</b> (1 ki): 2 golpes desarmados de ação bônus. Ki '
       +'restante: <b>'+(res.total-res.used)+'/'+res.total+'</b>.',
       opts);
     const r1=requestAttack(c,'desarmado',null,
       {...opts,bonusAttack:true});
     const r2=requestAttack(c,'desarmado',null,
       {...opts,bonusAttack:true,bonusAgain:true});
     save();renderChars();renderEditor();renderActionBar();draw();
     return{ok:true,feature:featureKey,first:r1,second:r2}}
   case 'inspiracao':{
     const bad=needClass('bardo','Inspiração de Bardo');if(bad)return bad;
     const gate=featureGate(c,'Inspiração de Bardo',opts);
     if(!gate.ok)return fail('Inspiração de Bardo',gate.reason,gate.code);
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail('Inspiração de Bardo',ec.reason,ec.code);
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
     const tgtChar=tgtTok?charOfToken(tgtTok)
       :(opts.targetCharId?S.chars.find(x=>x.id===opts.targetCharId):null);
     if(!tgtChar||tgtChar.id===c.id)
       return fail('Inspiração de Bardo','marque um <b>aliado</b> '
         +'(🎯) ou clique nele na mira antes de inspirar','target');
     const res=spendResource(c,'Inspiração de Bardo');
     if(!res)return fail('Inspiração de Bardo','sem usos de '
       +'<b>Inspiração de Bardo</b> (usos = mod. CAR; voltam no '
       +'descanso '+(lv>=5?'curto':'longo')+')','resource');
     featureMarkEcon(ec.econ,'bonus');
     const die=lv>=15?12:lv>=10?10:lv>=5?8:6;
     const fx=applyActiveEffect(tgtChar,
       findCharToken(tgtChar),{key:'inspiracao-bardo',
       name:'Inspiração de Bardo',icon:'🎵',casterCharId:c.id,
       casterName:c.name,targetCharId:tgtChar.id,
       durationLabel:'10 minutos',manualDuration:true,
       expiryLabel:'a inspiração acabou (10 min)',
       note:'Some 1d'+die+' em UM teste de atributo, perícia, '
         +'ataque ou resistência em até 10 min — o dado entra '
         +'SOZINHO na próxima rolagem elegível e o efeito encerra '
         +'(anim13).'},opts);
     actionChat(c.name,'🎵 <b>'+esc(c.name)+'</b> inspira <b>'
       +esc(tgtChar.name)+'</b>! Ele ganha <b>1d'+die+'</b> que entra '
       +'SOZINHO na próxima rolagem dele (teste, ataque ou '
       +'resistência) em 10 min. Usos restantes: '
       +'<b>'+(res.total-res.used)+'/'+res.total+'</b>.',opts);
     return done({effectId:fx?fx.id:null,
       send:{targetCharId:tgtChar.id}})}
   case 'canalizar':{
     const cdCl=(typeof classLevelOf==='function')
       ?classLevelOf(c,'clerigo'):0;
     const cdPa=(typeof classLevelOf==='function')
       ?classLevelOf(c,'paladino'):0;
     if(cdCl<2&&cdPa<3)
       return fail('Canalizar Divindade','<b>'+esc(c.name)
         +'</b> não tem Canalizar Divindade (clérigo nv 2 ou '
         +'paladino nv 3)','class');
     const gate=featureGate(c,'Canalizar Divindade',opts);
     if(!gate.ok)return fail('Canalizar Divindade',gate.reason,gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Canalizar Divindade',ec.reason,ec.code);
     if(clsKey==='paladino'&&cdPa>=3){
       // O efeito do Canalizar do paladino é o do JURAMENTO
       // (Arma Sagrada, Expulsar o Ímpio...) — varia demais por
       // juramento p/ automatizar sem inventar: gasta o uso e
       // anuncia; o mestre conduz o efeito do juramento dele.
       const res=spendResource(c,'Canalizar Divindade','Paladino');
       if(!res)return fail('Canalizar Divindade','sem usos de '
         +'<b>Canalizar Divindade</b> (volta no descanso curto)',
         'resource');
       featureMarkEcon(ec.econ,'action');
       actionChat(c.name,'✨ <b>'+esc(c.name)+'</b> usa <b>Canalizar '
         +'Divindade</b> — efeito do juramento <b>'
         +esc(subclassNameOf(c)||'dele')+'</b> (📖 mestre conduz o '
         +'efeito). Usos restantes: <b>'+(res.total-res.used)+'/'
         +res.total+'</b>.',opts);
       return done()}
     // Clérigo: Expulsar Mortos-Vivos automático.
     const res=spendResource(c,'Canalizar Divindade','Clérigo');
     if(!res)return fail('Canalizar Divindade','sem usos de '
       +'<b>Canalizar Divindade</b> (volta no descanso curto)',
       'resource');
     featureMarkEcon(ec.econ,'action');
     const dc=spellSaveDC(c),myTok=findCharToken(c,opts.attackerTokenId);
     const destroyCr=cdCl>=17?4:cdCl>=14?3:cdCl>=11?2:cdCl>=8?1
       :cdCl>=5?0.5:-1;
     let hitN=0,turnedN=0,destroyedN=0;
     if(myTok){const sc=scene();
       sc.tokens.forEach(t=>{
         if(t.id===myTok.id)return;
         const tc=charOfToken(t);if(!tc)return;
         const entry=tc.monsterSpecies
           ?COMPENDIUM_MONSTERS.find(m=>m.name===tc.monsterSpecies)
           :(COMPENDIUM_MONSTERS.find(m=>m.name===tc.name)||null);
         const isUndead=entry?entry.type==='morto-vivo'
           :/^morto-vivo/i.test(tc.cls||'');
         if(!isUndead)return;
         if(tokenDistanceM(myTok,t)>9+1e-9)return;
         hitN++;
         const dice=makeDice(opts);
         const sv=dice.d20('normal',saveBonus(tc,'SAB'));
         const cr=entry?crNum(entry.cr):0;
         if(sv.total>=dc){
           actionChat('Sistema','✨ <b>'+esc(tc.name)+'</b> resistiu '
             +'ao Expulsar (SAB '+sv.total+' ≥ CD '+dc+').',opts);
           return}
         if(destroyCr>=0&&cr<=destroyCr){
           destroyedN++;
           damageChar(tc,9999,{...opts,source:'Expulsar Mortos-Vivos',
             sourceKind:'spell',noReactionOffers:true});
           actionChat('Sistema','💥 <b>'+esc(tc.name)+'</b> (ND '
             +entry.cr+') é <b>DESTRUÍDO</b> pelo Expulsar '
             +'Mortos-Vivos de <b>'+esc(c.name)+'</b>!',opts);
           return}
         turnedN++;
         if(!t.conditions.includes('amedrontado'))
           t.conditions.push('amedrontado');
         if(tc.conditions&&!tc.conditions.includes('amedrontado'))
           addCharConditions(tc,['amedrontado']);
         applyActiveEffect(tc,t,{key:'expulso',name:'Expulso',
           icon:'✨',casterCharId:c.id,casterName:c.name,
           targetCharId:tc.id,durationLabel:'1 minuto',
           manualDuration:true,
           note:'Expulso por '+c.name+': foge por 1 min ou até '
             +'sofrer dano; não pode se aproximar do clérigo.'},opts);
         actionChat('Sistema','✨ <b>'+esc(tc.name)+'</b> falhou '
           +'(SAB '+sv.total+' < CD '+dc+') e foi <b>EXPULSO</b> '
           +'por 1 minuto!',opts)})}
     actionChat(c.name,'✨ <b>'+esc(c.name)+'</b> usa <b>Canalizar '
       +'Divindade: Expulsar Mortos-Vivos</b> (CD '+dc+')! '
       +(hitN?hitN+' morto(s)-vivo(s) na área: '+turnedN
         +' expulso(s)'+(destroyedN?', '+destroyedN+' destruído(s)':'')+'.'
         :'Nenhum morto-vivo a até 9 m.')
       +' Usos restantes: <b>'+(res.total-res.used)+'/'+res.total
       +'</b>.',opts);
     return done()}
   case 'forma-selvagem':{
     const bad=needClass('druida','Forma Selvagem');if(bad)return bad;
     if(lv<2)return fail('Forma Selvagem','<b>Forma Selvagem</b> '
       +'entra no nível 2 de druida','level');
     if(c.wildShape){
       if(!opts.fromRemote)
         sendCharAction({kind:'feature',charId:c.id,
           featureKey:'forma-reverter'});
       endWildShape(c,'encerrou a forma',opts);
       return{ok:true,feature:'forma-selvagem'}}
     const gate=featureGate(c,'Forma Selvagem',opts);
     if(!gate.ok)return fail('Forma Selvagem',gate.reason,gate.code);
     const moon=c.subclass==='lua';
     const ec=featureEcon(c,moon?'bonus':'action',opts);
     if(!ec.ok)return fail('Forma Selvagem',ec.reason,ec.code);
     const formKey=opts.formKey||'lobo';
     const form=WILD_SHAPE_FORMS[formKey];
     if(!form)return fail('Forma Selvagem','forma desconhecida',
       'missing');
     if(!wildShapeAllowed(c,form))
       return fail('Forma Selvagem','<b>'+esc(form.name)+'</b> (ND '
         +form.cr+') ainda não é permitida no nível '+lv
         +(form.fly?' — formas com voo só no nível 8':'')
         +' (limite atual: ND '+wildShapeMaxCr(c)+')','level');
     const res=spendResource(c,'Forma Selvagem');
     if(!res)return fail('Forma Selvagem','sem usos de <b>Forma '
       +'Selvagem</b> (voltam no descanso curto)','resource');
     featureMarkEcon(ec.econ,moon?'bonus':'action');
     c.wildShape={key:formKey,name:form.name,emoji:form.emoji,
       hp:form.hp,hpMax:form.hp,ac:form.ac,
       prevAttacks:c.attacks,prevAc:c.ac,prevSpeedM:c.speedM};
     c.attacks=form.attacks.map(a=>sanitizeAttack({
       name:a[0],bonus:a[1],dmgFormula:a[2],dmgType:a[3],
       rangeM:1.5,props:a[4]||''}));
     c.ac=form.ac;c.speedM=form.speedM;
     migrateCharStage3(c);syncTokenHp(c);
     const tk2=findCharToken(c,opts.attackerTokenId);
     if(tk2)tk2.emoji=form.emoji;
     actionChat(c.name,'🐺 <b>'+esc(c.name)+'</b> assume a <b>Forma '
       +'Selvagem: '+esc(form.name)+'</b>! PV da forma <b>'+form.hp
       +'</b> · CA '+form.ac+' · ataques da fera na ficha. Usos '
       +'restantes: <b>'+(res.total-res.used)+'/'+res.total+'</b>.',
       opts);
     return done({send:{formKey}})}
   case 'forma-reverter':{
     const bad=needClass('druida','Forma Selvagem');if(bad)return bad;
     if(!c.wildShape)return fail('Forma Selvagem','<b>'+esc(c.name)
       +'</b> não está transformado','state');
     endWildShape(c,'encerrou a forma',opts);
     return{ok:true,feature:'forma-reverter'}}
   case 'recuperacao-arcana':{
     const bad=needClass('mago','Recuperação Arcana');if(bad)return bad;
     const gate=featureGate(c,'Recuperação Arcana',opts);
     if(!gate.ok)return fail('Recuperação Arcana',gate.reason,gate.code);
     const budget=Math.ceil(lv/2);
     const spec=String(opts.spec||'').trim();
     if(!spec)return fail('Recuperação Arcana','escolha os espaços '
       +'p/ recuperar (soma até <b>'+budget+'</b> níveis, nenhum '
       +'acima do 5º) — ex.: "1,1,2"','input');
     const parts=spec.split(/[,\s]+/).filter(Boolean).map(x=>+x);
     if(!parts.length||parts.some(x=>!(x>=1&&x<=5)))
       return fail('Recuperação Arcana','níveis inválidos — use '
         +'números de 1 a 5 separados por vírgula','input');
     const sum=parts.reduce((a,b)=>a+b,0);
     if(sum>budget)return fail('Recuperação Arcana','a soma ('+sum
       +') passa do limite da Recuperação Arcana ('+budget
       +' = metade do nível, arred. p/ cima)','input');
     const missing=parts.filter(l2=>{
       const sl=c.spellSlots[l2];
       return sl&&sl.used>0});
     if(missing.length!==parts.length)
       return fail('Recuperação Arcana','algum espaço pedido não '
         +'está gasto — confira os espaços da ficha','state');
     const res=spendResource(c,'Recuperação Arcana');
     if(!res)return fail('Recuperação Arcana','<b>Recuperação '
       +'Arcana</b> já foi usada hoje (1×/dia, no descanso curto)',
       'resource');
     parts.forEach(l2=>{c.spellSlots[l2].used--});
     actionChat(c.name,'📖 <b>'+esc(c.name)+'</b> usa <b>Recuperação '
       +'Arcana</b>: recupera espaço(s) de nível '
       +parts.join(', ')+' (soma '+sum+'/'+budget+').',opts);
     return done({send:{spec}})}
   // ================= ETAPA 4 — SUBCLASSES =================
   case 'frenesi':{
     const bad=needClass('barbaro','Frenesi');if(bad)return bad;
     if(subclassKeyOf(c)!=='berserker'||lv<3)
       return fail('Frenesi','<b>Frenesi</b> é do <b>Berserker</b> '
         +'(nv 3)','subclass');
     if(isRaging(c))return fail('Frenesi','<b>'+esc(c.name)
       +'</b> já está em fúria — o Frenesi se escolhe <b>ao entrar'
       +'</b> nela','state');
     const r=startRage(c,{...opts,frenzy:true});
     if(r&&r.ok&&!opts.fromRemote)
       sendCharAction({kind:'feature',charId:c.id,
         featureKey:'frenesi'});
     return r}
   case 'frenesi-ataque':{
     const bad=needClass('barbaro','Ataque do Frenesi');if(bad)return bad;
     const rageFx=rageEffectOf(c);
     if(!rageFx||!rageFx.frenzy)
       return fail('Ataque do Frenesi','<b>'+esc(c.name)+'</b> não '
         +'está em <b>Fúria Frenética</b> — entre pelo botão '
         +'Frenesi','state');
     const atk=firstMeleeAttack(c);
     if(!atk)return fail('Ataque do Frenesi','nenhum ataque corpo '
       +'a corpo na ficha','missing');
     if(!opts.targetTokenId&&!currentTargetToken(opts))
       return fail('Ataque do Frenesi','marque o alvo (🎯) antes '
         +'— o ataque do Frenesi vai direto nele','target');
     const r=requestAttack(c,atk.id,null,
       {...opts,bonusAttack:true});
     return r&&!r.blocked?{ok:true,feature:featureKey}:r}
   case 'presenca-intimidante':{
     const bad=needClass('barbaro','Presença Intimidante');
     if(bad)return bad;
     if(subclassKeyOf(c)!=='berserker'||lv<10)
       return fail('Presença Intimidante','<b>Presença Intimidante'
         +'</b> é do <b>Berserker</b> nv 10','subclass');
     const gate=featureGate(c,'Presença Intimidante',opts);
     if(!gate.ok)return fail('Presença Intimidante',gate.reason,
       gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Presença Intimidante',ec.reason,ec.code);
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId)
       :currentTargetToken(opts);
     if(!tgtTok)return fail('Presença Intimidante','marque o alvo '
       +'(🎯) antes — ele resiste com SAB','target');
     const myTok=findCharToken(c,opts.attackerTokenId);
     if(myTok&&tokenDistanceM(myTok,tgtTok)>9+1e-9)
       return fail('Presença Intimidante','o alvo precisa estar a '
         +'até <b>9 m</b>','range');
     featureMarkEcon(ec.econ,'action');
     const dc=8+charProfBonus(c)+modOf(c.attrs.CAR);
     const tgtChar=charOfToken(tgtTok);
     const sv=saveRollForTarget(tgtChar,tgtTok,'SAB',
       makeDice(opts),{});
     const passed=!sv.autoFail&&sv.roll.total>=dc;
     let extra='';
     if(!passed){
       const expiry=expiryForEffect(
         {expiry:'endNextTurnCaster'},
         findCharToken(c,opts.attackerTokenId),tgtTok,
         {rounds:null,label:'até o fim do próximo turno '
           +'do bárbaro'});
       const data={key:'presenca-intimidante',
         name:'😱 Presença Intimidante',icon:'😱',
         casterCharId:c.id,casterName:c.name,
         condition:'amedrontado',durationLabel:'até o fim do '
           +'próximo turno de '+c.name,
         ...(expiry||{manualDuration:true}),
         repeatSaveAttr:'SAB',repeatSaveDc:dc,repeatWhen:'endTurn',
         note:'Amedrontado pela Presença Intimidante de '+c.name
           +'; repete a resistência (SAB CD '+dc+') no fim de '
           +'cada turno.'};
       if(tgtChar)applyActiveEffect(tgtChar,tgtTok,data,opts);
       else{tgtTok.activeEffects=[...(tgtTok.activeEffects||[]),
          sanitizeActiveEffect({...data,targetTokenId:tgtTok.id})];
         if(!tokenConds(tgtTok).includes('amedrontado'))
           tgtTok.conditions=[...tokenConds(tgtTok),'amedrontado']}
       extra=' — <b>'+esc(tgtTok.name)+'</b> está <b>amedrontado'
         +'</b> até o fim do próximo turno de '+esc(c.name)
         +' (repete SAB no fim dos turnos dele)'}
     actionChat(c.name,'😱 <b>'+esc(c.name)+'</b> usa <b>Presença '
       +'Intimidante</b> em <b>'+esc(tgtTok.name)+'</b>: '
       +'resistência de SAB '+sv.roll.total+' vs CD '+dc+' → '
       +(passed?'✅ passou, sem medo':'❌ <b>falhou</b>')+extra+'.',
       opts);
     return done()}
   case 'totem-disparada':{
     const bad=needClass('barbaro','Disparada do Totem da Águia');
     if(bad)return bad;
     if(subclassKeyOf(c)!=='totem'||!(c.choices&&c.choices.totem3==='aguia')
        ||lv<3||!isRaging(c))
       return fail('Totem da Águia','a <b>Disparada</b> como ação '
         +'bônus é do <b>Totem da Águia</b> em fúria','subclass');
     const tk=findCharToken(c,opts.attackerTokenId);
     if(!tk)return fail('Totem da Águia','sem token na cena','token');
     const r=useCombatAction(tk,'dash',
       {...opts,bonusOverride:true});
     return r?{ok:true,feature:featureKey}:r}
   case 'totem-derrubar':{
     const bad=needClass('barbaro','Derrubar do Totem do Lobo');
     if(bad)return bad;
     if(subclassKeyOf(c)!=='totem'||!(c.choices&&c.choices.totem14==='lobo')
        ||lv<14||!isRaging(c))
       return fail('Totem do Lobo','derrubar com ação bônus é da '
         +'<b>Sintonia do Lobo</b> (nv 14) em fúria','subclass');
     const gate=featureGate(c,'Totem do Lobo',opts);
     if(!gate.ok)return fail('Totem do Lobo',gate.reason,gate.code);
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail('Totem do Lobo',ec.reason,ec.code);
     featureMarkEcon(ec.econ,'bonus');
     [...effectsOfChar(c)].filter(e=>e.key==='totem-derrubar-armado')
       .forEach(e=>endActiveEffect(e,'rearmado',
         {silent:true,keepTemp:true}));
     applyActiveEffect(c,findCharToken(c),{key:'totem-derrubar-armado',
       name:'🐺 Derrubar (Totem do Lobo)',icon:'🐺',
       casterCharId:c.id,casterName:c.name,targetCharId:c.id,
       manualDuration:true,durationLabel:'até o próximo acerto',
       expiryLabel:'a chance de derrubar passou',
       note:'Próximo acerto corpo a corpo: alvo Grande ou menor '
         +'resiste FOR (CD '+(8+charProfBonus(c)+modOf(c.attrs.FOR))
         +') ou cai (Sintonia Totêmica do Lobo).'});
     actionChat(c.name,'🐺 <b>'+esc(c.name)+'</b> prepara o '
       +'<b>derrubar do Lobo</b> (ação bônus): o próximo acerto '
       +'corpo a corpo pode jogar o alvo no chão.',opts);
     return done()}
   case 'conheca-inimigo':{
     const bad=needClass('guerreiro','Conheça seu Inimigo');
     if(bad)return bad;
     if(subclassKeyOf(c)!=='mestre-batalha'||lv<7)
       return fail('Conheça seu Inimigo','<b>Conheça seu Inimigo'
         +'</b> é do <b>Mestre de Batalha</b> nv 7','subclass');
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId)
       :currentTargetToken(opts);
     if(!tgtTok)return fail('Conheça seu Inimigo','marque a '
       +'criatura (🎯) que você observou por 1 minuto','target');
     const tc=charOfToken(tgtTok);
     const tAttrs=tc?tc.attrs:(tgtTok.attrs||{});
     const cmp=(rotulo,meu,dele)=>{
       if(dele===undefined||dele===null)return'';
       const d=dele-meu;
       return '<br>• '+rotulo+': <b>'
         +(d>0?'SUPERIOR':d<0?'INFERIOR':'IGUAL')+'</b> a você'};
     const tAc=tc?effectiveAcForChar(tc):(tgtTok.ac||null);
     const tHp=tc?tc.hpMax:(tgtTok.hpMax||tgtTok.hp||null);
     actionChat(c.name,'🔎 <b>'+esc(c.name)+'</b> estudou <b>'
       +esc(tgtTok.name)+'</b> por 1 minuto (<b>Conheça seu '
       +'Inimigo</b>) — em relação a você:'
       +cmp('FOR',c.attrs.FOR,tAttrs.FOR)
       +cmp('DES',c.attrs.DES,tAttrs.DES)
       +cmp('CON',c.attrs.CON,tAttrs.CON)
       +cmp('CA',effectiveAcForChar(c),tAc)
       +cmp('PV máximos',c.hpMax,tHp)
       +'<br><span class="small">📖 O mestre confirma na mesa se '
       +'a observação foi possível (fora de combate, 1 minuto).'
       +'</span>',opts);
     return done()}
   case 'vinculo-arma':{
     const bad=needClass('guerreiro','Vínculo com Arma');
     if(bad)return bad;
     if(subclassKeyOf(c)!=='cavaleiro-arcano'||lv<3)
       return fail('Vínculo com Arma','<b>Vínculo com Arma</b> é do '
         +'<b>Cavaleiro Arcano</b> nv 3','subclass');
     const gate=featureGate(c,'Vínculo com Arma',opts);
     if(!gate.ok)return fail('Vínculo com Arma',gate.reason,
       gate.code);
     const wname=opts.weaponName
       ||((firstMeleeAttack(c)||{}).name)||'arma';
     c.choices=c.choices||{};
     const bonded=Array.isArray(c.choices.armasVinculadas)
       ?c.choices.armasVinculadas:[];
     if(!bonded.includes(wname))bonded.push(wname);
     c.choices.armasVinculadas=bonded.slice(-2);
     actionChat(c.name,'🗡️ <b>'+esc(c.name)+'</b> reforça o '
       +'<b>Vínculo com Arma</b> com <b>'+esc(wname)+'</b>: não '
       +'pode ser desarmado dela (a manobra Desarmar falha contra '
       +'ela) e pode <b>invocá-la à mão</b> com ação bônus se '
       +'estiver no mesmo plano.',opts);
     return done()}
   case 'magia-guerra-ataque':{
     const bad=needClass('guerreiro','Magia de Guerra');if(bad)return bad;
     if(subclassKeyOf(c)!=='cavaleiro-arcano'||lv<7)
       return fail('Magia de Guerra','<b>Magia de Guerra</b> é do '
         +'<b>Cavaleiro Arcano</b> nv 7','subclass');
     // A economia do turno guarda o nível da magia conjurada com
     // a ação: truque (nv 7+) ou qualquer magia (nv 18+).
     const tk0=findCharToken(c,opts.attackerTokenId);
     const entry0=tk0?combatEntryForToken(tk0):null;
     const econ0=entry0?entryEcon(entry0):null;
     const castLv=econ0?econ0.castActionSpellLevel:null;
     if(S.combat.active&&(castLv===null||castLv===undefined))
       return fail('Magia de Guerra','a <b>Magia de Guerra</b> vem '
         +'depois de conjurar com a <b>ação</b> neste turno '
         +'(truque no nv 7; qualquer magia no nv 18)','state');
     if(castLv!==null&&castLv!==undefined&&castLv>0&&lv<18)
       return fail('Magia de Guerra','no nv 7 a Magia de Guerra '
         +'pede um <b>truque</b> com a ação — você conjurou magia '
         +'de nível '+castLv+' (só no nv 18 vale qualquer magia)',
         'state');
     const atk=opts.attackId
       ?(c.attacks||[]).find(a=>a.id===opts.attackId)
       :firstMeleeAttack(c);
     if(!atk)return fail('Magia de Guerra','nenhum ataque com '
       +'arma na ficha','missing');
     if(!opts.targetTokenId&&!currentTargetToken(opts))
       return fail('Magia de Guerra','marque o alvo (🎯) antes — '
         +'o ataque bônus vai direto nele','target');
     const r=requestAttack(c,atk.id,null,
       {...opts,bonusAttack:true});
     return r&&!r.blocked?{ok:true,feature:featureKey}:r}
   case 'ardilosa-maos-rapidas':case 'ardilosa-usar-objeto':
   case 'ardilosa-ferramentas':{
     const bad=needClass('ladino','Mãos Rápidas');if(bad)return bad;
     if(subclassKeyOf(c)!=='ladrao'||lv<3)
       return fail('Mãos Rápidas','<b>Mãos Rápidas</b> é do '
         +'<b>Ladrão</b> nv 3 (Ação Ardilosa expandida)','subclass');
     const gate=featureGate(c,'Mãos Rápidas',opts);
     if(!gate.ok)return fail('Mãos Rápidas',gate.reason,gate.code);
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail('Mãos Rápidas',ec.reason,ec.code);
     featureMarkEcon(ec.econ,'bonus');
     if(featureKey==='ardilosa-usar-objeto'){
       actionChat(c.name,'🧤 <b>'+esc(c.name)+'</b> usa <b>Mãos '
         +'Rápidas</b>: <b>Usar um Objeto</b> como ação bônus '
         +'(Ação Ardilosa) — 📖 o objeto em si o mestre conduz '
         +'(poção, alavanca, armadilha...).',opts);
       return done()}
     const skill=featureKey==='ardilosa-maos-rapidas'
       ?'prestidigitacao':null;
     actionChat(c.name,'🧤 <b>'+esc(c.name)+'</b> usa <b>Mãos '
       +'Rápidas</b> (ação bônus) p/ '
       +(skill?'um truque de <b>Prestidigitação</b>'
         :'mexer nas <b>ferramentas de ladrão</b>')+':',opts);
     if(skill)performSheetRoll(c,'skill',skill,null);
     else performSheetRoll(c,'attr','DES',null);
     return done()}
   case 'presenca-feerica':{
     const bad=needClass('bruxo','Presença Feérica');if(bad)return bad;
     if(subclassKeyOf(c)!=='arquifada'||lv<1)
       return fail('Presença Feérica','<b>Presença Feérica</b> é '
         +'da <b>Arquifada</b>','subclass');
     const gate=featureGate(c,'Presença Feérica',opts);
     if(!gate.ok)return fail('Presença Feérica',gate.reason,
       gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Presença Feérica',ec.reason,ec.code);
     const res=spendResource(c,'Presença Feérica');
     if(!res)return fail('Presença Feérica','<b>'+esc(c.name)
       +'</b> já usou a <b>Presença Feérica</b> (volta no '
       +'descanso curto/longo)','resource');
     featureMarkEcon(ec.econ,'action');
     const mode=opts.mode==='amedrontado'?'amedrontado':'enfeiticado';
     const dc=spellSaveDC(c),myTok=findCharToken(c);
     const expiry=expiryForEffect(
       {expiry:'endNextTurnCaster'},myTok,myTok,
       {rounds:null,label:'até o fim do próximo turno do bruxo'});
     const alvos=[];
     scene().tokens.forEach(t=>{
       if(!myTok||t.id===myTok.id)return;
       if(tokenDistanceM(myTok,t)>3+1e-9)return;
       if(charOfToken(t)===c)return;
       alvos.push(t)});
     let html='💫 <b>'+esc(c.name)+'</b> revela a <b>Presença '
       +'Feérica</b> (CD '+dc+'): quem está a até 3 m resiste '
       +'com SAB ou fica <b>'+mode+'</b> até o fim do próximo '
       +'turno dela.';
     if(!alvos.length)html+='<br><span class="small">Ninguém a '
       +'até 3 m neste momento.</span>';
     alvos.forEach(t=>{
       const tc=charOfToken(t);
       const sv=saveRollForTarget(tc,t,'SAB',makeDice(opts),{});
       const passed=!sv.autoFail&&sv.roll.total>=dc;
       html+='<br>• <b>'+esc(t.name)+'</b>: SAB '+sv.roll.total
         +' vs CD '+dc+' → '+(passed?'✅ passou'
           :'❌ <b>falhou</b>');
       if(!passed){
         const data={key:'presenca-feerica',
           name:'💫 Presença Feérica',icon:'💫',
           casterCharId:c.id,casterName:c.name,
           condition:mode,durationLabel:'até o fim do próximo '
             +'turno de '+c.name,
           ...(expiry||{manualDuration:true}),
           note:'Presença Feérica de '+c.name+': '+mode+'.'};
         if(tc)applyActiveEffect(tc,t,data,opts);
         else{t.activeEffects=[...(t.activeEffects||[]),
            sanitizeActiveEffect({...data,targetTokenId:t.id})];
           if(!tokenConds(t).includes(mode))
             t.conditions=[...tokenConds(t),mode]}}});
     actionChat(c.name,html,opts);
     return done()}
   case 'delirio-sombrio':{
     const bad=needClass('bruxo','Delírio Sombrio');if(bad)return bad;
     if(subclassKeyOf(c)!=='arquifada'||lv<14)
       return fail('Delírio Sombrio','<b>Delírio Sombrio</b> é da '
         +'<b>Arquifada</b> nv 14','subclass');
     const gate=featureGate(c,'Delírio Sombrio',opts);
     if(!gate.ok)return fail('Delírio Sombrio',gate.reason,
       gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Delírio Sombrio',ec.reason,ec.code);
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId)
       :currentTargetToken(opts);
     if(!tgtTok)return fail('Delírio Sombrio','marque o alvo (🎯) '
       +'antes — ele resiste com SAB','target');
     const myTok=findCharToken(c,opts.attackerTokenId);
     if(myTok&&tokenDistanceM(myTok,tgtTok)>18+1e-9)
       return fail('Delírio Sombrio','o alvo precisa estar a até '
         +'<b>18 m</b>','range');
     const res=spendResource(c,'Delírio Sombrio');
     if(!res)return fail('Delírio Sombrio','<b>'+esc(c.name)
       +'</b> já usou o <b>Delírio Sombrio</b> (volta no '
       +'descanso curto/longo)','resource');
     featureMarkEcon(ec.econ,'action');
     const mode=opts.mode==='amedrontado'?'amedrontado':'enfeiticado';
     const dc=spellSaveDC(c),tgtChar=charOfToken(tgtTok);
     const sv=saveRollForTarget(tgtChar,tgtTok,'SAB',
       makeDice(opts),{});
     const passed=!sv.autoFail&&sv.roll.total>=dc;
     let extra='';
     if(!passed){
       const T=combatTurnCount(),n=(S.combat.list||[]).length||1;
       const data={key:'delirio-sombrio',name:'🌀 Delírio Sombrio',
         icon:'🌀',casterCharId:c.id,casterName:c.name,
         condition:mode,durationLabel:'1 minuto',
         durationRounds:10,
         expiresAtTurnCount:S.combat.active?T+10*n:null,
         expiresPhase:'start',manualDuration:!S.combat.active,
         repeatSaveAttr:'SAB',repeatSaveDc:dc,repeatWhen:'endTurn',
         note:'Preso no labirinto ilusório da Arquifada: '+mode
           +' por até 1 min; repete SAB (CD '+dc+') no fim de '
           +'cada turno; acaba se sofrer dano (mestre encerra).'};
       if(tgtChar)applyActiveEffect(tgtChar,tgtTok,data,opts);
       else{tgtTok.activeEffects=[...(tgtTok.activeEffects||[]),
          sanitizeActiveEffect({...data,targetTokenId:tgtTok.id})];
         if(!tokenConds(tgtTok).includes(mode))
           tgtTok.conditions=[...tokenConds(tgtTok),mode]}
       extra=' — <b>'+esc(tgtTok.name)+'</b> está <b>'+mode
         +'</b> no labirinto ilusório por até 1 min (repete SAB '
         +'no fim dos turnos; dano encerra)'}
     actionChat(c.name,'🌀 <b>'+esc(c.name)+'</b> lança <b>Delírio '
       +'Sombrio</b> em <b>'+esc(tgtTok.name)+'</b>: resistência '
       +'de SAB '+sv.roll.total+' vs CD '+dc+' → '
       +(passed?'✅ passou':'❌ <b>falhou</b>')+extra+'.',opts);
     return done()}
   case 'sorte-infero':{
     const bad=needClass('bruxo','Sorte do Próprio Ínfero');
     if(bad)return bad;
     if(subclassKeyOf(c)!=='infero'||lv<6)
       return fail('Sorte do Próprio Ínfero','<b>Sorte do Próprio '
         +'Ínfero</b> é do <b>Ínfero</b> nv 6','subclass');
     const last=c.lastSaveRoll;
     if(!last||last.passed!==false||last.rerolled)
       return fail('Sorte do Próprio Ínfero','nenhuma <b>'
         +'resistência falha</b> recente p/ empurrar com +1d10 '
         +'(testes de atributo o mestre soma na mesa)','state');
     if(last.dc===null||last.dc===undefined)
       return fail('Sorte do Próprio Ínfero','a última resistência '
         +'não tinha CD registrada (foi rolada na ficha) — o '
         +'mestre decide na mesa','state');
     const res=spendResource(c,'Sorte do Próprio Ínfero');
     if(!res)return fail('Sorte do Próprio Ínfero','<b>'
       +esc(c.name)+'</b> já usou a <b>Sorte do Próprio Ínfero'
       +'</b> (volta no descanso curto/longo)','resource');
     last.rerolled=true;
     const d10=rollDie(10),total=last.total+d10;
     const passed=total>=last.dc;
     let concHtml='';
     if(c.pendingConcReroll
        &&(!last.concSpell||c.pendingConcReroll.spell===last.concSpell
          ||c.concentratingOn===c.pendingConcReroll.spell)){
       const spellName=c.pendingConcReroll.spell;
       c.pendingConcReroll=null;
       if(passed)concHtml='<br>🧠 Concentração em <b>'
         +esc(spellName)+'</b> <b>MANTIDA</b> pela sorte ínfera!';
       else{endConcentration(c,'a sorte ínfera não salvou a '
           +'concentração',opts);
         concHtml='<br>🧠 Concentração em <b>'+esc(spellName)
           +'</b> caiu mesmo com a sorte ínfera.'}}
     actionChat(c.name,'🍀 <b>SORTE DO PRÓPRIO ÍNFERO!</b> <b>'
       +esc(c.name)+'</b> soma <b>1d10 ['+d10+']</b> na '
       +'resistência de '+last.attr+' ('+esc(last.source||'recente')
       +'): '+last.total+' → <b>'+total+'</b> vs CD '+last.dc
       +' → '+(passed?'✅ <b>PASSOU!</b>':'❌ falhou mesmo assim')
       +concHtml,opts);
     return done()}
   case 'resistencia-infera':{
     const bad=needClass('bruxo','Resistência Ínfera');if(bad)return bad;
     if(subclassKeyOf(c)!=='infero'||lv<10)
       return fail('Resistência Ínfera','<b>Resistência Ínfera</b> '
         +'é do <b>Ínfero</b> nv 10','subclass');
     if(c.fiendResistLocked&&c.fiendResistType)
       return fail('Resistência Ínfera','<b>'+esc(c.name)
         +'</b> já escolheu <b>'+esc(c.fiendResistType)
         +'</b> — só troca depois de um descanso curto ou longo',
         'state');
     const tipo=String(opts.dmgType||'').trim();
     if(!tipo)return fail('Resistência Ínfera','escolha o tipo de '
       +'dano (fogo, gélido, ácido, elétrico, trovejante, veneno, '
       +'radiante, necrótico, psíquico, força ou físico)','missing');
     c.fiendResistType=tipo;c.fiendResistLocked=true;
     actionChat(c.name,'😈 <b>'+esc(c.name)+'</b> usa <b>'
       +'Resistência Ínfera</b>: resistência a dano de <b>'
       +esc(tipo)+'</b> até trocar num descanso.',opts);
     return done()}
   case 'lancar-inferno':{
     const bad=needClass('bruxo','Lançar no Inferno');if(bad)return bad;
     if(subclassKeyOf(c)!=='infero'||lv<14)
       return fail('Lançar no Inferno','<b>Lançar no Inferno</b> '
         +'é do <b>Ínfero</b> nv 14','subclass');
     if(resourceLeft(c,'Lançar no Inferno')<=0)
       return fail('Lançar no Inferno','<b>'+esc(c.name)+'</b> já '
         +'usou <b>Lançar no Inferno</b> (volta no descanso '
         +'longo)','resource');
     [...effectsOfChar(c)].filter(e=>e.key==='lancar-inferno-armado')
       .forEach(e=>endActiveEffect(e,'rearmado',
         {silent:true,keepTemp:true}));
     applyActiveEffect(c,findCharToken(c),
       {key:'lancar-inferno-armado',name:'🔥 Lançar no Inferno '
         +'(armado)',icon:'🔥',casterCharId:c.id,casterName:c.name,
        targetCharId:c.id,manualDuration:true,
        durationLabel:'até o próximo acerto',
        expiryLabel:'a chance passou',
        note:'Próximo acerto com ataque: a criatura some até o '
          +'fim do seu próximo turno e volta sofrendo 10d10 de '
          +'dano psíquico (Lançar no Inferno).'});
     actionChat(c.name,'🔥 <b>'+esc(c.name)+'</b> prepara <b>'
       +'Lançar no Inferno</b> — o próximo acerto com ataque '
       +'banha o alvo no Inferno até o fim do próximo turno '
       +'dela.',opts);
     return done()}
   case 'criar-servo':{
     const bad=needClass('bruxo','Criar Servo');if(bad)return bad;
     if(subclassKeyOf(c)!=='grande-antigo'||lv<14)
       return fail('Criar Servo','<b>Criar Servo</b> é do '
         +'<b>Grande Antigo</b> nv 14','subclass');
     const gate=featureGate(c,'Criar Servo',opts);
     if(!gate.ok)return fail('Criar Servo',gate.reason,gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Criar Servo',ec.reason,ec.code);
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId)
       :currentTargetToken(opts);
     if(!tgtTok)return fail('Criar Servo','marque o humanoide '
       +'<b>incapacitado</b> (🎯) antes','target');
     const tgtChar=charOfToken(tgtTok);
     const conds=tokenConds(tgtTok);
     if(!conds.some(k=>INCAPACITATED_CONDS.includes(k)))
       return fail('Criar Servo','o alvo precisa estar '
         +'<b>incapacitado</b>','state');
     const tipo=tgtChar?compendiumTypeOf(tgtChar)
       :String(tgtTok.type||'').toLowerCase();
     if(tipo&&!/humanoid|humanoide/.test(tipo))
       return fail('Criar Servo','<b>Criar Servo</b> só funciona '
         +'em <b>humanoide</b> (este é '+esc(tipo)+')','type');
     featureMarkEcon(ec.econ,'action');
     // Um servo por vez: usar de novo encerra o anterior.
     [...allActiveEffects()].filter(({effect:e})=>
       e.key==='servo-goo'&&e.casterCharId===c.id)
       .forEach(({effect:e})=>endActiveEffect(e,
         'o Grande Antigo fez um novo servo',
         {silent:true,keepTemp:true}));
     const data={key:'servo-goo',name:'👁️ Servo do Grande Antigo',
       icon:'👁️',casterCharId:c.id,casterName:c.name,
       condition:'enfeiticado',manualDuration:true,
       durationLabel:'até o bruxo criar outro servo',
       note:'Enfeitiçado permanentemente por '+c.name+' (Criar '
         +'Servo): obedece ao bruxo; comunicação telepática a '
         +'qualquer distância no mesmo plano.'};
     if(tgtChar)applyActiveEffect(tgtChar,tgtTok,data,opts);
     else{tgtTok.activeEffects=[...(tgtTok.activeEffects||[]),
        sanitizeActiveEffect({...data,targetTokenId:tgtTok.id})];
       if(!tokenConds(tgtTok).includes('enfeiticado'))
         tgtTok.conditions=[...tokenConds(tgtTok),'enfeiticado']}
     actionChat(c.name,'👁️ <b>'+esc(c.name)+'</b> usa <b>Criar '
       +'Servo</b>: <b>'+esc(tgtTok.name)+'</b> acorda '
       +'<b>enfeitiçado</b> e leal ao bruxo até ele criar outro '
       +'servo.',opts);
     return done()}
   case 'maldicao-lamina':{
     const bad=needClass('bruxo','Maldição da Lâmina Maldita');
     if(bad)return bad;
     if(subclassKeyOf(c)!=='hexblade'||lv<1)
       return fail('Maldição da Lâmina Maldita','<b>Maldição da '
         +'Lâmina Maldita</b> é da <b>Lâmina Maldita</b> (Hexblade)',
         'subclass');
     const gate=featureGate(c,'Maldição da Lâmina Maldita',opts);
     if(!gate.ok)return fail('Maldição da Lâmina Maldita',
       gate.reason,gate.code);
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail('Maldição da Lâmina Maldita',ec.reason,
       ec.code);
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId)
       :currentTargetToken(opts);
     if(!tgtTok)return fail('Maldição da Lâmina Maldita','marque '
       +'o alvo (🎯) antes — a maldição dura 1 minuto','target');
     const myTok=findCharToken(c,opts.attackerTokenId);
     if(myTok&&tokenDistanceM(myTok,tgtTok)>9+1e-9)
       return fail('Maldição da Lâmina Maldita','o alvo precisa '
         +'estar a até <b>9 m</b>','range');
     const res=spendResource(c,'Maldição da Lâmina Maldita');
     if(!res)return fail('Maldição da Lâmina Maldita','<b>'
       +esc(c.name)+'</b> já usou a <b>Maldição da Lâmina '
       +'Maldita</b> (volta no descanso curto/longo)','resource');
     featureMarkEcon(ec.econ,'bonus');
     const tgtChar=charOfToken(tgtTok);
     const T=combatTurnCount(),n=(S.combat.list||[]).length||1;
     [...effectsOfChar(c)].filter(e=>e.key==='maldicao-lamina')
       .forEach(e=>endActiveEffect(e,'nova maldição',
         {silent:true,keepTemp:true}));
     applyActiveEffect(c,myTok,{key:'maldicao-lamina',
       name:'🗡️ Maldição da Lâmina Maldita',icon:'🗡️',
       casterCharId:c.id,casterName:c.name,targetCharId:c.id,
       targetTokenId:myTok?myTok.id:null,
       markCharId:tgtChar?tgtChar.id:null,markTokenId:tgtTok.id,
       durationLabel:'1 minuto',durationRounds:10,
       expiresAtTurnCount:S.combat.active?T+10*n:null,
       expiresPhase:'start',manualDuration:!S.combat.active,
       expiryLabel:'a maldição acabou (1 minuto)',
       note:'Alvo amaldiçoado: '+tgtTok.name+'. Ataques do bruxo '
         +'contra ele somam +'+charProfBonus(c)+' (proficiência) '
         +'no dano e têm crítico no 19–20; se ele cair a 0 PV, '
         +'o bruxo recupera '+(modOf(c.attrs.CAR)+lv)+' PV.'});
     actionChat(c.name,'🗡️ <b>'+esc(c.name)+'</b> lança a '
       +'<b>Maldição da Lâmina Maldita</b> em <b>'
       +esc(tgtTok.name)+'</b> por 1 minuto: <b>+'
       +charProfBonus(c)+'</b> no dano contra ele, crítico no '
       +'<b>19–20</b> e, se ele cair, o bruxo recupera <b>'
       +(modOf(c.attrs.CAR)+lv)+'</b> PV.',opts);
     return done()}
   case 'nevoa-fuga':case 'protecao-entropica':{
     const isNevoa=featureKey==='nevoa-fuga';
     const lbl=isNevoa?'Névoa de Fuga':'Proteção Entrópica';
     return fail(lbl,'<b>'+lbl+'</b> é <b>reação</b> — ela é '
       +'oferecida sozinha na janela de reação quando '
       +esc(c.name)+' sofre dano'
       +(isNevoa?' (teleporte + invisibilidade).'
         :' de um ataque (força a rerrolagem).'),'reaction')}
   case 'feit-converter':{
     const bad=needClass('feiticeiro','Fonte de Magia');if(bad)return bad;
     if(lv<2)return fail('Fonte de Magia','<b>Fonte de Magia</b> '
       +'entra no nível 2 de feiticeiro','level');
     const gate=featureGate(c,'Fonte de Magia',opts);
     if(!gate.ok)return fail('Fonte de Magia',gate.reason,gate.code);
     const res=ensureResource(c,'Pontos de Feitiçaria');
     if(!res)return fail('Fonte de Magia','recurso de pontos não '
       +'encontrado na ficha','missing');
     const mode=opts.convMode||'';
     const slotLv=Math.max(1,Math.min(5,Math.round(+opts.slotLevel||0)));
     const COST={1:2,2:3,3:5,4:6,5:7};
     if(mode==='criar'){
       if(!(slotLv>=1))return fail('Fonte de Magia','escolha o nível '
         +'do espaço a criar (1 a 5)','input');
       const cost=COST[slotLv];
       if(res.total-res.used<cost)
         return fail('Fonte de Magia','pontos insuficientes: criar '
           +'espaço de '+slotLv+'º nível custa <b>'+cost+'</b> '
           +'pontos (você tem '+(res.total-res.used)+')','resource');
       const sl=c.spellSlots[slotLv];
       if(!sl)return fail('Fonte de Magia','nível de espaço '
         +'inválido p/ esta ficha','state');
       res.used+=cost;sl.total+=1;
       c.sorceryTempSlots=c.sorceryTempSlots||{};
       c.sorceryTempSlots[slotLv]=(c.sorceryTempSlots[slotLv]||0)+1;
       actionChat(c.name,'🔮 <b>'+esc(c.name)+'</b> converte <b>'
         +cost+' pontos de feitiçaria</b> num <b>espaço de '
         +slotLv+'º nível</b> (some no descanso longo). Pontos: <b>'
         +(res.total-res.used)+'/'+res.total+'</b>.',opts);
       return done({send:{convMode:'criar',slotLevel:slotLv}})}
     if(mode==='quebrar'){
       if(!(slotLv>=1))return fail('Fonte de Magia','escolha o nível '
         +'do espaço a converter (1 a 5)','input');
       const sl=c.spellSlots[slotLv];
       if(!sl||sl.used>=sl.total)
         return fail('Fonte de Magia','sem espaço livre de '
           +slotLv+'º nível p/ converter','state');
       sl.used+=1;res.used=Math.max(0,res.used-slotLv);
       actionChat(c.name,'🔮 <b>'+esc(c.name)+'</b> converte um '
         +'<b>espaço de '+slotLv+'º nível</b> em <b>'+slotLv
         +' pontos de feitiçaria</b>. Pontos: <b>'
         +(res.total-res.used)+'/'+res.total+'</b>.',opts);
       return done({send:{convMode:'quebrar',slotLevel:slotLv}})}
     return fail('Fonte de Magia','escolha: <b>criar espaço</b> '
       +'(pontos → espaço) ou <b>converter espaço</b> '
       +'(espaço → pontos)','input')}
   case 'imposicao':{
     const bad=needClass('paladino','Imposição de Mãos');if(bad)return bad;
     const gate=featureGate(c,'Imposição de Mãos',opts);
     if(!gate.ok)return fail('Imposição de Mãos',gate.reason,gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Imposição de Mãos',ec.reason,ec.code);
     const res=ensureResource(c,'Imposição de Mãos (PV)');
     if(!res)return fail('Imposição de Mãos','reserva não encontrada '
       +'na ficha','missing');
     const poolLeft=res.total-res.used;
     if(poolLeft<=0)return fail('Imposição de Mãos','a reserva de '
       +'cura acabou (volta no descanso longo)','resource');
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
     const tgtChar=(tgtTok?charOfToken(tgtTok):null)
       ||(opts.targetCharId?S.chars.find(x=>x.id===opts.targetCharId):null)
       ||c;
     const amt=Math.max(1,Math.min(poolLeft,
       Math.round(+opts.amount||poolLeft)));
     featureMarkEcon(ec.econ,'action');
     res.used+=amt;
     healChar(tgtChar,amt,opts);syncTokenHp(tgtChar);
     actionChat(c.name,'🤲 <b>'+esc(c.name)+'</b> usa <b>Imposição de '
       +'Mãos</b>: cura <b>'+amt+' PV</b> em <b>'+esc(tgtChar.name)
       +'</b>. Reserva restante: <b>'+(res.total-res.used)+'/'
       +res.total+'</b> PV.',opts);
     return done({send:{amount:amt,targetCharId:tgtChar.id}})}
   case 'imposicao-veneno':{
     // Auditoria anim13: o SEGUNDO uso da Imposição de Mãos —
     // gastar 5 PV da reserva p/ neutralizar veneno / curar
     // doença do alvo (antes só existia a cura de PV).
     const bad=needClass('paladino','Imposição de Mãos');if(bad)return bad;
     const gate=featureGate(c,'Imposição de Mãos',opts);
     if(!gate.ok)return fail('Imposição de Mãos',gate.reason,gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Imposição de Mãos',ec.reason,ec.code);
     const res=ensureResource(c,'Imposição de Mãos (PV)');
     if(!res)return fail('Imposição de Mãos','reserva não encontrada '
       +'na ficha','missing');
     const poolLeft=res.total-res.used;
     if(poolLeft<5)return fail('Imposição de Mãos','curar veneno/'
       +'doença custa <b>5 PV</b> da reserva — restam só '+poolLeft,
       'resource');
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
     const tgtChar=(tgtTok?charOfToken(tgtTok):null)
       ||(opts.targetCharId?S.chars.find(x=>x.id===opts.targetCharId):null)
       ||c;
     const venomFx=effectsOfChar(tgtChar).filter(e=>
       e.condition==='envenenado'
       ||(e.conditions||[]).includes('envenenado')
       ||/veneno|doen[çc]a/i.test((e.name||'')+' '+(e.sourceSpell||'')));
     const poisoned=(tgtChar.conditions||[]).includes('envenenado')
       ||venomFx.length>0;
     if(!poisoned)return fail('Imposição de Mãos','<b>'
       +esc(tgtChar.name)+'</b> não tem veneno nem doença ativos '
       +'p/ curar (nada foi gasto)','state');
     featureMarkEcon(ec.econ,'action');
     res.used+=5;
     const cured=[];
     if((tgtChar.conditions||[]).includes('envenenado')){
       removeCharConditions(tgtChar,['envenenado']);cured.push('veneno neutralizado')}
     venomFx.forEach(e=>{if(endActiveEffect(e,
       'curado pela Imposição de Mãos',{...opts,silent:true}))
       cured.push('efeito '+e.name+' encerrado')});
     actionChat(c.name,'💚 <b>'+esc(c.name)+'</b> usa <b>Imposição de '
       +'Mãos</b> (5 PV da reserva): '+cured.join(' · ')
       +' em <b>'+esc(tgtChar.name)+'</b>. Reserva restante: <b>'
       +(res.total-res.used)+'/'+res.total+'</b> PV.',opts);
     return done({send:{targetCharId:tgtChar.id}})}
   // ===== ETAPA 2: botões novos de classe =====
   case 'sentido-divino':{
     // 👁️ Sentido Divino (paladino nv 1): gasta 1 uso do PRÓPRIO
     // recurso (1 + mod. CAR, descanso longo — NÃO é Canalizar
     // Divindade) e DETECTA de verdade na cena (tipo do compêndio).
     const bad=needClass('paladino','Sentido Divino');if(bad)return bad;
     const gate=featureGate(c,'Sentido Divino',opts);
     if(!gate.ok)return fail('Sentido Divino',gate.reason,gate.code);
     const res=spendResource(c,'Sentido Divino');
     if(!res)return fail('Sentido Divino','sem usos restantes '
       +'(repõe no descanso longo)','resource');
     const myTok=findCharToken(c,opts.attackerTokenId);
     const found=[];
     if(myTok)(scene().tokens||[]).forEach(t=>{
       if(t.id===myTok.id)return;
       const tc=charOfToken(t);
       let type=compendiumTypeOf(tc);
       if(!type){const m=COMPENDIUM_MONSTERS.find(x=>x.name===t.name);
         if(m)type=String(m.type||'').toLowerCase()}
       if(!['celestial','demônio','demonio','morto-vivo']
           .includes(type))return;
       const d=tokenDistanceM(myTok,t);
       if(d<=18+1e-9)found.push({name:tc?tc.name:t.name,type,d})});
     actionChat(c.name,'👁️ <b>Sentido Divino</b> de <b>'
       +esc(c.name)+'</b> (usos restantes: <b>'
       +(res.total-res.used)+'/'+res.total+'</b>): '
       +(found.length?found.map(f=>'🧭 <b>'+esc(f.name)+'</b> — '
         +esc(f.type)+' a '+fmtM(f.d)).join('<br>👁️ ')
         :'nenhum celestial, demônio ou morto-vivo a até 18 m '
           +'(solo consagrado/profano na área, o mestre anuncia).'),
       opts);
     return done()}
   case 'toque-purificador':{
     // ✋ Toque Purificador (paladino nv 14): gasta 1 uso e encerra
     // UM efeito de magia no alvo marcado 🎯 (ou nele mesmo).
     const bad=needClass('paladino','Toque Purificador');
     if(bad)return bad;
     if(lv<14)return fail('Toque Purificador','requer paladino '
       +'nv 14','level');
     const gate=featureGate(c,'Toque Purificador',opts);
     if(!gate.ok)return fail('Toque Purificador',gate.reason,
       gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Toque Purificador',ec.reason,ec.code);
     const tgtTok=opts.targetTokenId
       ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
     const tgtChar=(tgtTok?charOfToken(tgtTok):null)
       ||(opts.targetCharId
         ?S.chars.find(x=>x.id===opts.targetCharId):null)||c;
     const spellFx=effectsOfChar(tgtChar)
       .filter(e=>e.sourceKind==='spell'||e.concentration);
     if(!spellFx.length)return fail('Toque Purificador','<b>'
       +esc(tgtChar.name)+'</b> não tem efeito de magia ativo p/ '
       +'encerrar (marque 🎯 um alvo ou use em si mesmo)','state');
     const res=spendResource(c,'Toque Purificador');
     if(!res)return fail('Toque Purificador','sem usos restantes '
       +'(repõe no descanso longo)','resource');
     featureMarkEcon(ec.econ,'action');
     const victim=spellFx[spellFx.length-1];
     endActiveEffect(victim,'Toque Purificador de '+c.name,opts);
     actionChat(c.name,'✋ <b>Toque Purificador</b>: <b>'
       +esc(c.name)+'</b> toca <b>'+esc(tgtChar.name)
       +'</b> e encerra <b>'+esc(victim.name)+'</b> (usos '
       +'restantes: <b>'+(res.total-res.used)+'/'+res.total
       +'</b>).',opts);
     return done({send:{targetCharId:tgtChar.id}})}
   case 'indomavel':
   case 'alma-diamante-rerrolar':{
     // ⚔️/💎 Rerrola a última resistência falha (motor próprio,
     // que já gasta o recurso/ki e resolve a concentração). Não
     // cobra economia de turno: é a resposta a uma resistência
     // que acabou de falhar.
     const gate=featureGate(c,featureKey==='indomavel'
       ?'Indomável':'Alma de Diamante',opts);
     if(!gate.ok)return fail(featureKey==='indomavel'?'Indomável'
       :'Alma de Diamante',gate.reason,gate.code);
     const rr=rerollLastSave(c,{...opts,noSend:true});
     if(!rr)return fail(featureKey==='indomavel'?'Indomável'
       :'Alma de Diamante','sem resistência falha recente '
       +'registrada ou sem uso disponível — nada gasto','state');
     return done()}
   case 'mente-tranquila':{
     // 🧘 Mente Tranquila (monge nv 7): ação p/ encerrar
     // enfeitiçado e/ou amedrontado em si mesmo.
     const bad=needClass('monge','Mente Tranquila');if(bad)return bad;
     if(lv<7)return fail('Mente Tranquila','requer monge nv 7',
       'level');
     const gate=featureGate(c,'Mente Tranquila',opts);
     if(!gate.ok)return fail('Mente Tranquila',gate.reason,
       gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Mente Tranquila',ec.reason,ec.code);
     const bad2=['enfeitiçado','amedrontado']
       .filter(k=>charConds(c).includes(k));
     if(!bad2.length)return fail('Mente Tranquila','<b>'
       +esc(c.name)+'</b> não está enfeitiçado nem amedrontado '
       +'agora','state');
     featureMarkEcon(ec.econ,'action');
     effectsOfChar(c).filter(e=>e.condition
       &&bad2.includes(e.condition)).forEach(e=>
       endActiveEffect(e,'Mente Tranquila',{silent:true}));
     removeCharConditions(c,bad2);
     actionChat(c.name,'🧘 <b>Mente Tranquila</b>: <b>'+esc(c.name)
       +'</b> usa a ação e encerra <b>'+bad2.join(' e ')
       +'</b> em si mesmo.',opts);
     return done()}
   case 'corpo-vazio':{
     // 🌌 Corpo Vazio (monge nv 18): 4 ki — invisível e
     // resistência a todo dano EXCETO força por 1 minuto.
     const bad=needClass('monge','Corpo Vazio');if(bad)return bad;
     if(lv<18)return fail('Corpo Vazio','requer monge nv 18',
       'level');
     const gate=featureGate(c,'Corpo Vazio',opts);
     if(!gate.ok)return fail('Corpo Vazio',gate.reason,gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Corpo Vazio',ec.reason,ec.code);
     const ki=ensureResource(c,'Ki');
     if(!ki||ki.total-ki.used<4)return fail('Corpo Vazio',
       'requer <b>4 pontos de ki</b> disponíveis','resource');
     featureMarkEcon(ec.econ,'action');
     ki.used+=4;
     const expCV=expiryForEffect(null,ec.token,ec.token,
       {rounds:10,label:'1 minuto'});
     applyActiveEffect(c,ec.token,{key:'corpo-vazio',
       name:'Corpo Vazio',icon:'🌌',condition:'invisivel',
       resistAllButForce:true,endsOnAttackOrCast:true,
       sourceSpell:'',casterCharId:c.id,casterName:c.name,
       ...expCV},opts);
     actionChat(c.name,'🌌 <b>Corpo Vazio</b>: <b>'+esc(c.name)
       +'</b> gasta <b>4 ki</b> e fica <b>invisível</b>, com '
       +'resistência a todo dano <b>exceto força</b>, por 1 minuto '
       +'(termina se atacar ou conjurar). Ki restante: <b>'
       +resourceLeft(c,'Ki')+'</b>.',opts);
     return done()}
   case 'atordoante':{
     // 💫 Armar/desarmar o Golpe Atordoante (monge nv 5): o
     // próximo acerto corpo a corpo gasta 1 ki e testa CON do
     // alvo (motor de ataque).
     const bad=needClass('monge','Golpe Atordoante');if(bad)return bad;
     if(lv<5)return fail('Golpe Atordoante','requer monge nv 5',
       'level');
     const gate=featureGate(c,'Golpe Atordoante',opts);
     if(!gate.ok)return fail('Golpe Atordoante',gate.reason,
       gate.code);
     const armed=effectsOfChar(c).find(e=>e.key==='atordoante-armado');
     if(armed){endActiveEffect(armed,'desarmado pelo monge',opts);
       actionChat(c.name,'💫 <b>Golpe Atordoante DESARMADO</b> por '
         +'<b>'+esc(c.name)+'</b> — o próximo acerto corpo a corpo '
         +'NÃO gasta ki.',opts);return done()}
     applyActiveEffect(c,findCharToken(c,opts.attackerTokenId),
       {key:'atordoante-armado',name:'Golpe Atordoante (armado)',
        icon:'💫',sourceSpell:'',casterCharId:c.id,
        casterName:c.name,manualDuration:true,
        expiryLabel:'até o próximo acerto corpo a corpo'},opts);
     actionChat(c.name,'💫 <b>Golpe Atordoante ARMADO</b>: o '
       +'próximo acerto corpo a corpo de <b>'+esc(c.name)
       +'</b> gasta <b>1 ki</b> e o alvo resiste CON (CD '
       +kiSaveDC(c)+') ou fica <b>Atordoado</b> até o fim do '
       +'próximo turno dele.',opts);
     return done()}
   case 'contra-encantamento':{
     // 🎶 Contra-encantamento (bardo nv 6): ação — ele e aliados
     // a até 9 m ganham vantagem contra amedrontado/enfeitiçado
     // até o fim do próximo turno DELE.
     const bad=needClass('bardo','Contra-encantamento');
     if(bad)return bad;
     if(lv<6)return fail('Contra-encantamento','requer bardo '
       +'nv 6','level');
     const gate=featureGate(c,'Contra-encantamento',opts);
     if(!gate.ok)return fail('Contra-encantamento',gate.reason,
       gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Contra-encantamento',ec.reason,
       ec.code);
     featureMarkEcon(ec.econ,'action');
     const allies=S.chars.filter(x=>{
       if(x.id===c.id)return true;
       if(!ec.token)return x.kind==='player';
       const xt=findCharToken(x);
       return xt&&tokenDistanceM(ec.token,xt)<=9+1e-9});
     allies.forEach(x=>{
       const xt=findCharToken(x);
       const expCC=expiryForEffect({expiry:'endNextTurnCaster'},
         ec.token,xt,{rounds:null,
          label:'até o fim do próximo turno do bardo'});
       applyActiveEffect(x,xt,{key:'contra-encantamento',
         name:'Contra-encantamento',icon:'🎶',sourceSpell:'',
         casterCharId:c.id,casterName:c.name,...expCC},opts)});
     actionChat(c.name,'🎶 <b>Contra-encantamento</b>: <b>'
       +esc(c.name)+'</b> protege <b>'
       +allies.map(x=>esc(x.name)).join(', ')+'</b> — '
       +'<b>vantagem</b> nas resistências contra <b>amedrontado</b> '
       +'e <b>enfeitiçado</b> até o fim do próximo turno dele.',
       opts);
     return done()}
   case 'inimigo-favorito':{
     // 🎯 Inimigo Favorito/Explorador Natural: consulta honesta —
     // os bônus são de exploração (o motor de combate não rola
     // rastrear/recordar): botão mostra as escolhas da ficha e o
     // que é 📖 do mestre, sem fingir automação.
     const bad=needClass('patrulheiro','Inimigo Favorito');
     if(bad)return bad;
     const gate=featureGate(c,'Inimigo Favorito',opts);
     if(!gate.ok)return fail('Inimigo Favorito',gate.reason,
       gate.code);
     const ch=c.choices||{};
     const foes=(ch.favoredEnemies||[]).filter(Boolean);
     const terr=(ch.favoredTerrains||[]).filter(Boolean);
     actionChat(c.name,'🎯 <b>Inimigo Favorito</b> de <b>'
       +esc(c.name)+'</b>: '+(foes.length?foes.map(esc).join(', ')
         :'nenhum registrado na ficha')
       +'<br>🌲 <b>Terrenos favoritos</b>: '
       +(terr.length?terr.map(esc).join(', ')
         :'nenhum registrado na ficha')
       +'<br><span class="small">📖 Bônus do livro (mestre conduz '
       +'na exploração): vantagem p/ rastrear o inimigo favorito '
       +'e recordar informações sobre ele; no terreno favorito, '
       +'dobro da proficiência em INT/SAB, o grupo não se perde, '
       +'forragear rende em dobro e rastros são lidos com '
       +'precisão.</span>',opts);
     return done()}
   case 'sentido-primitivo':{
     // 🌲 Sentido Primitivo (patrulheiro nv 3): ação — sente
     // tipos de criatura a até 1,6 km (o mestre revela).
     const bad=needClass('patrulheiro','Sentido Primitivo');
     if(bad)return bad;
     if(lv<3)return fail('Sentido Primitivo','requer patrulheiro '
       +'nv 3','level');
     const gate=featureGate(c,'Sentido Primitivo',opts);
     if(!gate.ok)return fail('Sentido Primitivo',gate.reason,
       gate.code);
     const ec=featureEcon(c,'action',opts);
     if(!ec.ok)return fail('Sentido Primitivo',ec.reason,ec.code);
     featureMarkEcon(ec.econ,'action');
     actionChat(c.name,'🌲 <b>Sentido Primitivo</b>: <b>'
       +esc(c.name)+'</b> concentra os sentidos e sente se há '
       +'<b>aberrações, celestiais, dragões, elementais, fadas, '
       +'demônios ou mortos-vivos</b> a até <b>1,6 km</b> (não '
       +'revela quantidade nem posição — o mestre anuncia o que '
       +'ele percebe).',opts);
     return done()}
   case 'esconder-vista':{
     // 🙈 Esconder-se à Vista (patrulheiro nv 10): preparo de
     // 1 minuto → +10 em Furtividade (skillBonus) até se mover,
     // atacar ou conjurar (mover: o mestre encerra na ficha).
     const bad=needClass('patrulheiro','Esconder-se à Vista');
     if(bad)return bad;
     if(lv<10)return fail('Esconder-se à Vista','requer '
       +'patrulheiro nv 10','level');
     const gate=featureGate(c,'Esconder-se à Vista',opts);
     if(!gate.ok)return fail('Esconder-se à Vista',gate.reason,
       gate.code);
     applyActiveEffect(c,findCharToken(c,opts.attackerTokenId),
       {key:'esconder-vista',name:'Esconder-se à Vista',
        icon:'🙈',sourceSpell:'',casterCharId:c.id,
        casterName:c.name,manualDuration:true,
        endsOnAttackOrCast:true,
        expiryLabel:'até se mover, atacar ou conjurar'},opts);
     actionChat(c.name,'🙈 <b>Esconder-se à Vista</b>: <b>'
       +esc(c.name)+'</b> se prepara contra uma superfície e '
       +'ganha <b>+10 em Furtividade</b> (já vale nas rolagens da '
       +'ficha) até se mover, atacar ou conjurar.',opts);
     return done()}
   case 'desaparecer':{
     // 👻 Desaparecer (patrulheiro nv 14): Esconder como ação
     // BÔNUS — a economia cobra o bônus, não a ação.
     const bad=needClass('patrulheiro','Desaparecer');
     if(bad)return bad;
     if(lv<14)return fail('Desaparecer','requer patrulheiro '
       +'nv 14','level');
     const gate=featureGate(c,'Desaparecer',opts);
     if(!gate.ok)return fail('Desaparecer',gate.reason,gate.code);
     const ec=featureEcon(c,'bonus',opts);
     if(!ec.ok)return fail('Desaparecer',ec.reason,ec.code);
     featureMarkEcon(ec.econ,'bonus');
     // Igual à ação Esconder do motor: rola Furtividade na hora
     // (não existe condição "escondido" — quem decide se ele foi
     // visto é o teste contra a Percepção passiva, com o mestre).
     if(!opts.fromRemote)
       performSheetRoll(c,'skill','furtividade',null);
     actionChat(c.name,'👻 <b>Desaparecer</b>: <b>'+esc(c.name)
       +'</b> usa <b>Esconder como ação bônus</b> (patrulheiro '
       +'nv 14) — teste de Furtividade rolado acima.',opts);
     return done()}
   case 'intervencao-divina':{
     // 🙏 Intervenção Divina (clérigo nv 10): d100 ≤ nível =
     // sucesso (a divindade age — mestre narra) e trava 7 dias;
     // falha pode repetir depois do descanso longo (recurso).
     const bad=needClass('clerigo','Intervenção Divina');
     if(bad)return bad;
     if(lv<10)return fail('Intervenção Divina','requer clérigo '
       +'nv 10','level');
     const gate=featureGate(c,'Intervenção Divina',opts);
     if(!gate.ok)return fail('Intervenção Divina',gate.reason,
       gate.code);
     if(c.divineInterventionSuccessAt
        &&Date.now()-c.divineInterventionSuccessAt<7*24*3600*1000)
       return fail('Intervenção Divina','a divindade já interveio '
         +'— de novo só <b>7 dias</b> depois do sucesso','state');
     const res=spendResource(c,'Intervenção Divina');
     if(!res)return fail('Intervenção Divina','já tentou desde o '
       +'último descanso longo','resource');
     const dice=makeDice(opts);
     const roll=dice.die(100);
     const okDI=roll<=lv;
     if(okDI)c.divineInterventionSuccessAt=Date.now();
     actionChat(c.name,'🙏 <b>Intervenção Divina</b>: <b>'
       +esc(c.name)+'</b> clama pela divindade — d100 = <b>'+roll
       +'</b> (sucesso com ≤ '+lv+', o nível dele) → '
       +(okDI?'✨ <b>A DIVINDADE INTERVÉM!</b> O mestre descreve '
           +'o milagre (equivalente a uma magia de clérigo ou de '
           +'domínio). De novo só em <b>7 dias</b>.'
         :'❌ silêncio desta vez — pode tentar de novo depois do '
           +'próximo descanso longo.'),opts);
     return done()}
   case 'defletir-devolver':{
     // 🙌 Devolução do projétil segurado (etapa2): no cliente do
     // jogador a pendência não existe (mora no mestre) — só
     // encaminha; na autoridade, executa de verdade.
     if(typeof reactionAuthority==='function'
        &&!reactionAuthority())
       return done({send:{pendingId:opts.pendingId||''}});
     const pend=(S.pendingDeflect||[])
       .find(x=>x.id===opts.pendingId);
     if(!pend||pend.monkId!==c.id)
       return fail('Defletir Projéteis','a devolução não está '
         +'mais pendente','state');
     const r=deflectThrowBack(pend.id,opts);
     if(!r||!r.ok)return fail('Defletir Projéteis','não deu p/ '
       +'devolver (alcance, ki ou alvo)','state');
     return done()}
   case 'mestre-mistico':{
     // 🌑 Mestre Místico (bruxo nv 20): súplica de 1 minuto
     // repõe TODOS os espaços de pacto (1×/descanso longo).
     const bad=needClass('bruxo','Mestre Místico');if(bad)return bad;
     if(lv<20)return fail('Mestre Místico','requer bruxo nv 20',
       'level');
     const gate=featureGate(c,'Mestre Místico',opts);
     if(!gate.ok)return fail('Mestre Místico',gate.reason,
       gate.code);
     const res=spendResource(c,'Mestre Místico');
     if(!res)return fail('Mestre Místico','já usou desde o último '
       +'descanso longo','resource');
     const sepMM=(typeof pactSeparate==='function')
       &&pactSeparate(c);
     const poolMM=(typeof pactPoolFor==='function')
       ?pactPoolFor(c,null):null;
     const before=sepMM?(c.pactSlots?c.pactSlots.used:0)
       :(poolMM&&c.spellSlots&&c.spellSlots[poolMM.level]
         ?c.spellSlots[poolMM.level].used||0:0);
     if(c.pactSlots)c.pactSlots.used=0;
     if(!sepMM&&poolMM&&c.spellSlots&&c.spellSlots[poolMM.level])
       c.spellSlots[poolMM.level].used=0;
     if(typeof refreshSpellSlots==='function')refreshSpellSlots(c);
     actionChat(c.name,'🌑 <b>Mestre Místico</b>: <b>'+esc(c.name)
       +'</b> suplica ao patrono por 1 minuto e repõe <b>todos os '
       +'espaços de pacto</b> ('+before+' recuperado(s)).',opts);
     return done()}
   default:
     return fail('Característica','característica desconhecida: '
       +esc(featureKey),'missing')}})}
// Definições dos botões de característica (barra de ações/ficha).
function classFeatureButtons(c){
  if(!c)return[];
  // CORREÇÃO 3 (revisor, etapas 1–8) + ETAPA 7: numa ficha
  // MULTICLASSE, os botões são os de TODAS as classes — cada bloco
  // é gerado com o nível e a subclasse DAQUELA classe (c.subclass
  // é trocado durante a geração e restaurado no fim; a geração é
  // leitura pura). Antes só a classe primária aparecia: Guerreiro
  // 1/Paladino 2 não tinha Imposição de Mãos nem Sentido Divino.
  const list=(typeof charClasses==='function')?charClasses(c):[];
  if(list.length>1){
    const savedSub=c.subclass,out=[];
    for(const e of list){
      c.subclass=e.subclass||'';
      classFeatureButtonsSingle(c,e.key,e.level)
        .forEach(b=>{b.cls=e.key;out.push(b)})}
    c.subclass=savedSub;
    return out}
  return classFeatureButtonsSingle(c,null,null)}
function classFeatureButtonsSingle(c,clsKeyForce,lvForce){
  if(!c)return[];
  const clsKey=clsKeyForce||((typeof classKeyOfChar==='function')
    ?classKeyOfChar(c):null);
  const lv=lvForce||Math.max(1,+c.level||1);
  const out=[];
  const B=(key,icon,label,sub,state)=>out.push({key,icon,label,sub:sub||'',state:state||''});
  if(clsKey==='barbaro'){
    B('furia','🔥',isRaging(c)?'Encerrar Fúria':'Fúria',
      isRaging(c)?'ativa — clique p/ encerrar'
        :'ação bônus · '+resourceLeft(c,'Fúria')+' uso(s) · +'
          +rageDamageBonus(c)+' dano · resistência física',
      isRaging(c)?'on':'');
    if(lv>=2)B('descuidado','🪓','Ataque Descuidado',
      'vantagem p/ você e contra você até o próximo turno',
      effectsOfChar(c).some(e=>e.key==='descuidado')?'on':'');
    // ETAPA 4 — Berserker e Totem.
    if(c.subclass==='berserker'&&lv>=3){
      const rageFx=rageEffectOf(c);
      if(rageFx&&rageFx.frenzy)
        B('frenesi-ataque','🩸','Ataque do Frenesi',
          'ação bônus · ataque corpo a corpo extra (Fúria '
          +'Frenética ativa)');
      else if(!rageFx)
        B('frenesi','🩸','Fúria Frenética (Frenesi)',
          'entra em fúria: ataque bônus por turno; +1 exaustão '
          +'ao fim');
      if(lv>=10)B('presenca-intimidante','😱','Presença Intimidante',
        'ação · alvo a 9 m resiste SAB (CD '
          +(8+charProfBonus(c)+modOf(c.attrs.CAR))
          +') ou amedrontado')}
    if(c.subclass==='totem'&&lv>=3&&c.choices){
      if(c.choices.totem3==='aguia'&&isRaging(c))
        B('totem-disparada','🦅','Totem da Águia: Disparada',
          'ação bônus em fúria (Disparada)');
      if(lv>=14&&c.choices.totem14==='lobo'&&isRaging(c))
        B('totem-derrubar','🐺','Totem do Lobo: Derrubar',
          'ação bônus · próximo acerto pode derrubar (Grande '
          +'ou menor)',
          effectsOfChar(c).some(e=>e.key==='totem-derrubar-armado')
            ?'on':'')}}
  if(clsKey==='guerreiro'){
    B('retomar-folego','🫁','Retomar o Fôlego',
      'ação bônus · cura 1d10+'+lv+' · '+resourceLeft(c,'Retomar o Fôlego')+' uso');
    if(lv>=2)B('surto-acao','⚡','Surto de Ação',
      'ganha outra ação no turno · '+resourceLeft(c,'Surto de Ação')+' uso(s)');
    if(lv>=9)B('indomavel','⚔️','Indomável (rerrolar resistência)',
      'rerrola a ÚLTIMA resistência falha · '+resourceLeft(c,'Indomável')+' uso(s)');
    // ETAPA 4 — Mestre de Batalha: um botão por manobra conhecida.
    // ETAPA 5 — Adepto Marcial (talento) ganha os mesmos botões
    // com as manobras dele (dado d6).
    if((c.subclass==='mestre-batalha'&&lv>=3)
       ||hasFeat(c,'Adepto Marcial')){
      const armed=armedManeuverKey(c);
      maneuversKnown(c).forEach(mk=>{
        B('manobra:'+mk,'🎲',maneuverName(mk).replace(/\s*\(.*\)$/,''),
          'dados: '+superiorityLeft(c)+'× d'+superiorityDie(c)
            +' · CD '+maneuverDc(c),
          armed===mk?'on':'')});
      if(c.subclass==='mestre-batalha'&&lv>=7)
        B('conheca-inimigo','🔎','Conheça seu Inimigo',
        'consulta: compara o alvo 🎯 com você (FOR/DES/CON/CA/PV)')}
    // ETAPA 4 — Cavaleiro Arcano.
    if(c.subclass==='cavaleiro-arcano'&&lv>=3){
      B('vinculo-arma','🗡️','Vínculo com Arma',
        'registra a arma vinculada (até 2): não desarma + invoca '
        +'com ação bônus');
      if(lv>=7)B('magia-guerra-ataque','🔮','Magia de Guerra: ataque',
        'ação bônus · ataque com arma depois de conjurar truque '
        +'com a ação'+(lv>=18?' (ou qualquer magia)':''))}}
  if(clsKey==='ladino'&&lv>=2){
    B('ardilosa-dash','🏃','Ardilosa: Disparada','ação bônus (Ação Ardilosa)');
    B('ardilosa-disengage','💨','Ardilosa: Desengajar','ação bônus (Ação Ardilosa)');
    B('ardilosa-hide','🙈','Ardilosa: Esconder','ação bônus (Ação Ardilosa)');
    // ETAPA 4 — Ladrão: Ação Ardilosa expandida (Mãos Rápidas).
    if(c.subclass==='ladrao'&&lv>=3){
      B('ardilosa-maos-rapidas','🧤','Ardilosa: Prestidigitação',
        'ação bônus (Mãos Rápidas) · rola a perícia');
      B('ardilosa-ferramentas','🗝️','Ardilosa: Ferramentas de Ladrão',
        'ação bônus (Mãos Rápidas) · teste de DES');
      B('ardilosa-usar-objeto','🎒','Ardilosa: Usar Objeto',
        'ação bônus (Mãos Rápidas) · o objeto o mestre conduz')}}
  if(clsKey==='monge'){
    B('golpe-bonus','👊','Golpe bônus (Artes Marciais)',
      'ação bônus · 1 golpe desarmado após Atacar');
    if(lv>=2){B('ki-rajada','👊👊','Rajada de Golpes','1 ki · ação bônus · 2 golpes');
      B('ki-defesa','🧘','Defesa Paciente','1 ki · ação bônus · Esquiva');
      B('ki-passo','🌬️','Passo do Vento','1 ki · ação bônus · Disparada+Desengajar')}
    if(lv>=5)B('atordoante','💫',
      effectsOfChar(c).some(e=>e.key==='atordoante-armado')
        ?'Golpe Atordoante (ARMADO)':'Armar Golpe Atordoante',
      'próximo acerto corpo a corpo: 1 ki, alvo resiste CON CD '
        +kiSaveDC(c)+' ou Atordoado',
      effectsOfChar(c).some(e=>e.key==='atordoante-armado')?'on':'');
    if(lv>=7)B('mente-tranquila','🧘','Mente Tranquila',
      'ação · encerra enfeitiçado/amedrontado em você');
    if(lv>=14)B('alma-diamante-rerrolar','💎','Alma de Diamante (rerrolar)',
      '1 ki · rerrola a ÚLTIMA resistência falha');
    if(lv>=18)B('corpo-vazio','🌌','Corpo Vazio',
      'ação · 4 ki · invisível + resistência (menos força) 1 min')}
  if(clsKey==='bardo'){
    B('inspiracao','🎵','Inspiração de Bardo',
      'ação bônus · aliado 🎯 ganha 1d'+(lv>=15?12:lv>=10?10:lv>=5?8:6)
      +' · '+resourceLeft(c,'Inspiração de Bardo')+' uso(s)');
    if(lv>=6)B('contra-encantamento','🎶','Contra-encantamento',
      'ação · você e aliados a 9 m: vantagem contra amedrontado/enfeitiçado até o fim do seu próximo turno')}
  if(clsKey==='clerigo'&&lv>=2)
    B('canalizar','✨','Canalizar: Expulsar Mortos-Vivos',
      'ação · CD '+spellSaveDC(c)+' · '+resourceLeft(c,'Canalizar Divindade')+' uso(s)');
  if(clsKey==='clerigo'&&lv>=10)
    B('intervencao-divina','🙏','Intervenção Divina',
      'd100 ≤ '+lv+' = a divindade age (mestre narra) · sucesso trava 7 dias');
  if(clsKey==='paladino'){
    B('imposicao','🤲','Imposição de Mãos',
      'ação · cura da reserva ('+resourceLeft(c,'Imposição de Mãos (PV)')+' PV) no alvo 🎯 ou em você');
    B('imposicao-veneno','💚','Imposição: Veneno/Doença',
      'ação · gasta 5 PV da reserva · neutraliza veneno e cura doença do alvo 🎯 ou de você');
    B('sentido-divino','👁️','Sentido Divino',
      'detecta celestial/demônio/morto-vivo a 18 m · '
      +resourceLeft(c,'Sentido Divino')+' uso(s)');
    if(lv>=3)B('canalizar','✨','Canalizar Divindade',
      'ação · efeito do juramento (📖 mestre conduz) · '
      +resourceLeft(c,'Canalizar Divindade')+' uso(s)');
    if(lv>=14)B('toque-purificador','✋','Toque Purificador',
      'ação · encerra 1 efeito de magia no alvo 🎯 ou em você · '
      +resourceLeft(c,'Toque Purificador')+' uso(s)')}
  if(clsKey==='druida'&&lv>=2)
    B('forma-selvagem','🐺',c.wildShape?'Voltar à forma normal':'Forma Selvagem',
      c.wildShape?'forma de '+c.wildShape.name+' · PV da forma '
        +c.wildShape.hp+'/'+c.wildShape.hpMax
        :(c.subclass==='lua'?'ação bônus':'ação')+' · vira fera (ND até '
          +wildShapeMaxCr(c)+') · '+resourceLeft(c,'Forma Selvagem')+' uso(s)',
      c.wildShape?'on':'');
  if(clsKey==='patrulheiro'){
    B('inimigo-favorito','🎯','Inimigo Favorito / Terreno (consulta)',
      'mostra as escolhas da ficha · bônus de exploração 📖 mestre conduz');
    if(lv>=3)B('sentido-primitivo','🌲','Sentido Primitivo',
      'ação · sente tipos de criatura a 1,6 km (mestre revela)');
    if(lv>=10)B('esconder-vista','🙈','Esconder-se à Vista',
      'preparo 1 min · +10 em Furtividade até mover/atacar/conjurar');
    if(lv>=14)B('desaparecer','👻','Desaparecer (Esconder bônus)',
      'ação bônus · rola Furtividade na hora')}
  if(clsKey==='bruxo'){
    // ETAPA 4 — subclasses do bruxo.
    if(c.subclass==='arquifada'){
      B('presenca-feerica','💫','Presença Feérica',
        'ação · a 3 m: SAB CD '+spellSaveDC(c)+' ou enfeitiçado/'
        +'amedrontado · '+resourceLeft(c,'Presença Feérica')+' uso');
      if(lv>=14)B('delirio-sombrio','🌀','Delírio Sombrio',
        'ação · alvo a 18 m: SAB CD '+spellSaveDC(c)+' ou preso '
        +'no labirinto 1 min · '+resourceLeft(c,'Delírio Sombrio')
        +' uso')}
    if(c.subclass==='infero'){
      if(lv>=6)B('sorte-infero','🍀','Sorte do Próprio Ínfero',
        '+1d10 na ÚLTIMA resistência falha · '
        +resourceLeft(c,'Sorte do Próprio Ínfero')+' uso',
        c.lastSaveRoll&&c.lastSaveRoll.passed===false?'on':'');
      if(lv>=10)B('resistencia-infera','😈','Resistência Ínfera',
        c.fiendResistType
          ?'resistindo a '+c.fiendResistType+' (troca no descanso)'
          :'escolhe 1 tipo de dano p/ resistir até o descanso');
      if(lv>=14)B('lancar-inferno','🔥','Lançar no Inferno (armar)',
        'próximo acerto: alvo some e volta com 10d10 psíquico · '
        +resourceLeft(c,'Lançar no Inferno')+' uso',
        effectsOfChar(c).some(e=>e.key==='lancar-inferno-armado')
          ?'on':'')}
    if(c.subclass==='grande-antigo'&&lv>=14)
      B('criar-servo','👁️','Criar Servo',
        'ação · humanoide incapacitado 🎯 vira servo enfeitiçado');
    if(c.subclass==='hexblade')
      B('maldicao-lamina','🗡️','Maldição da Lâmina Maldita',
        'ação bônus · alvo 🎯 a 9 m: +'+charProfBonus(c)+' no '
        +'dano, crítico 19–20, cura ao cair · '
        +resourceLeft(c,'Maldição da Lâmina Maldita')+' uso',
        effectsOfChar(c).some(e=>e.key==='maldicao-lamina')
          ?'on':'');
    if(lv>=20)
      B('mestre-mistico','🌑','Mestre Místico',
        '1 min de súplica · repõe TODOS os espaços de pacto · '
        +resourceLeft(c,'Mestre Místico')+' uso')}
  if(clsKey==='feiticeiro'&&lv>=2)
    B('feit-converter','🔮','Fonte de Magia (converter)',
      'pontos ⇄ espaços · '+resourceLeft(c,'Pontos de Feitiçaria')+' ponto(s)');
  if(clsKey==='mago')
    B('recuperacao-arcana','📖','Recuperação Arcana',
      'no descanso curto: recupera espaços somando até '+Math.ceil(lv/2)
      +' níveis · '+resourceLeft(c,'Recuperação Arcana')+' uso');
  // ===== ETAPA 4 RODADA 2 — botões das demais subclasses =====
  if(clsKey==='paladino'&&lv>=3){
    if(c.subclass==='devocao'){
      B('sub2:arma-sagrada','✨','Canalizar: Arma Sagrada',
        'ação · +'+modOf(c.attrs.CAR)+' nos ataques com a arma '
          +'por 1 min · Canalizar: '+resourceLeft(c,'Canalizar Divindade'));
      B('sub2:expulsar-impio','🛡️','Canalizar: Expulsar o Ímpio',
        'ação · ínferos/mortos-vivos a 9 m: SAB ou amedrontados '
          +'por 1 min · Canalizar: '+resourceLeft(c,'Canalizar Divindade'))}
    if(c.subclass==='ancioes'){
      B('sub2:ira-natureza','🌿','Canalizar: Ira da Natureza',
        'ação · alvo 🎯: SAB ou CONTIDO pelas vinhas · Canalizar: '
          +resourceLeft(c,'Canalizar Divindade'));
      B('sub2:expulsar-infieis','🛡️','Canalizar: Expulsar os Infiéis',
        'ação · fadas/ínferos a 9 m: SAB ou amedrontados · '
          +'Canalizar: '+resourceLeft(c,'Canalizar Divindade'));
      if(lv>=20)B('sub2:campeao-ancestral','🌟','Campeão Ancestral',
        'ação · 1 min: regenera 10 PV/turno · '
          +resourceLeft(c,'Campeão Ancestral')+' uso')}
    if(c.subclass==='vinganca'){
      B('sub2:voto-inimizade','⚔️','Canalizar: Voto de Inimizade',
        'ação bônus · alvo 🎯: vantagem nos ataques contra ele '
          +'por 1 min · Canalizar: '+resourceLeft(c,'Canalizar Divindade'));
      B('sub2:abjurar-inimigo','🛡️','Canalizar: Abjurar Inimigo',
        'ação · alvo 🎯 a 3 m: SAB ou amedrontado e deslocamento '
          +'0 · Canalizar: '+resourceLeft(c,'Canalizar Divindade'));
      if(lv>=20)B('sub2:anjo-vingador','👼','Anjo Vingador',
        'ação · asas e voo por 1 hora · '
          +resourceLeft(c,'Anjo Vingador')+' uso')}}
  if(clsKey==='clerigo'&&lv>=2){
    if(c.subclass==='vida')
      B('sub2:preservar-vida','💚','Canalizar: Preservar a Vida',
        'ação · distribui '+(5*lv)+' PV entre aliados a 9 m '
          +'(até metade do máx. de cada um) · Canalizar: '
          +resourceLeft(c,'Canalizar Divindade'));
    if(c.subclass==='luz')
      B('sub2:radiancia-amanhecer','☀️','Canalizar: Radiança do Amanhecer',
        'ação · dissipa escuridão mágica a 9 m e 2d10+'+lv
          +' radiante nos hostis (CON p/ metade) · Canalizar: '
          +resourceLeft(c,'Canalizar Divindade'));
    if(c.subclass==='guerra'){
      B('sub2:ataque-guiado','🎯','Canalizar: Ataque Guiado',
        'ação · +10 no seu próximo ataque · Canalizar: '
          +resourceLeft(c,'Canalizar Divindade'));
      if(lv>=6)B('sub2:bencao-guerra','🎯','Canalizar: Bênção do Deus da Guerra',
        'ação · alvo 🎯 (ou você): +10 no próximo ataque dele · '
          +'Canalizar: '+resourceLeft(c,'Canalizar Divindade'))}
    if(c.subclass==='tempestade'){
      B('sub2:ira-destrutiva','🌩️','Canalizar: Ira Destrutiva',
        'próxima magia de trovão/raio: DANO MÁXIMO · Canalizar: '
          +resourceLeft(c,'Canalizar Divindade'));
      if(lv>=17)B('sub2:filho-tempestade','🌩️','Filho da Tempestade',
        'voo ao ar livre (liga/desliga)',
        effectsOfChar(c).some(e=>e.key==='filho-tempestade')
          ?'on':'')}
    if(c.subclass==='natureza')
      B('sub2:encantar-animais','🌿','Canalizar: Enfeitiçar Animais e Plantas',
        'ação · feras/plantas a 9 m: SAB ou enfeitiçadas por '
          +'1 min · Canalizar: '+resourceLeft(c,'Canalizar Divindade'));
    if(c.subclass==='conhecimento')
      B('sub2:conhecimento-eras','📚','Canalizar: Conhecimento das Eras',
        'proficiência dobrada numa perícia de conhecimento por '
          +'1 hora (usar de novo troca) · Canalizar: '
          +resourceLeft(c,'Canalizar Divindade'));
    if(c.subclass==='trapaca'&&lv>=6)
      B('sub2:manto-sombras-canalizar','🌫️','Canalizar: Manto de Sombras',
        'ação · invisível até o fim do próximo turno · '
          +'Canalizar: '+resourceLeft(c,'Canalizar Divindade'))}
  if(clsKey==='mago'){
    if(c.subclass==='adivinhacao'&&lv>=2)
      B('sub2:pressagio','🔮','Presságio',
        'entrega um dado guardado ('+((c.portentDice||[]).join(', ')||'nenhum — role no descanso longo')
          +') ao alvo 🎯 (ou a você): a próxima jogada dele usa '
          +'o valor');
    if(c.subclass==='conjuracao'&&lv>=6)
      B('sub2:transposicao','🌀','Transposição Benigna',
        'ação bônus · teleporta até 9 m · '
          +resourceLeft(c,'Transposição Benigna')+' uso');
    if(c.subclass==='encantamento'&&lv>=2)
      B('sub2:olhar-hipnotico','👁️','Olhar Hipnótico',
        'ação · alvo 🎯 colado: SAB ou hipnotizado '
          +'(incapacitado, deslocamento 0)');
    if(c.subclass==='transmutacao'&&lv>=6)
      B('sub2:pedra-transmutador','💎','Pedra do Transmutador',
        'troca o benefício da pedra (visão no escuro · '
          +'velocidade · resistência) no alvo 🎯 ou em você');
    if(c.subclass==='evocacao'&&lv>=14)
      B('sub2:sobrecarga-arm','💥','Sobrecarga',
        'próxima magia de Evocação: DANO MÁXIMO · '
          +resourceLeft(c,'Sobrecarga')+' uso gratuito '
          +'(depois, o retorno necrótico cobra)',
        effectsOfChar(c).some(e=>e.key==='sobrecarga')?'on':'')}
  if(clsKey==='feiticeiro'){
    if(c.subclass==='selvagem'&&lv>=1)
      B('sub2:mare-caos','🌊','Marés do Caos',
        'vantagem na próxima jogada · '
          +resourceLeft(c,'Marés do Caos')+' uso',
        effectsOfChar(c).some(e=>e.key==='mare-caos')?'on':'');
    if(c.subclass==='draconica'&&lv>=6)
      B('sub2:afinidade-resist','🐉','Afinidade: Resistência Elemental',
        '1 ponto de feitiçaria · resistência ao dano do seu '
          +'dragão ('+sub2DragonType(c)+') por 1 hora');
    if(c.subclass==='draconica'&&lv>=14)
      B('sub2:asas-dragao','🐉','Asas de Dragão',
        'ação bônus · voo igual ao deslocamento (liga/desliga)',
        effectsOfChar(c).some(e=>e.key==='asas-dragao')?'on':'');
    if(c.subclass==='draconica'&&lv>=18)
      B('sub2:presenca-draconica','🐉','Presença Dracônica',
        'ação · 5 pontos · hostis a 18 m: SAB ou amedrontados '
          +'por 1 min')}
  if(clsKey==='druida'&&c.subclass==='lua'){
    if(lv>=2&&c.wildShape)
      B('sub2:forma-cura','🌙','Curar a Forma (espaço de magia)',
        'ação bônus · gasta um espaço: a forma recupera '
          +'1d8 × nível do espaço de PV');
    if(lv>=10)
      B('sub2:forma-elemental','🌙','Forma Elemental',
        '2 usos de Forma Selvagem · vira elemental (usar de '
          +'novo, já revertido, cicla o elemento)')}
  if(clsKey==='bardo'&&c.subclass==='bravura'&&lv>=14
     &&c.battleMagicReady)
    B('sub2:magia-batalha','🎵','Magia de Batalha: atacar',
      'ação bônus · ataque com arma no alvo 🎯 (você acabou de '
        +'conjurar uma magia de bardo)');
  if(clsKey==='patrulheiro'&&c.subclass==='mestre-feras'&&lv>=3){
    if(!S.chars.some(x=>x.companionOf===c.id))
      B('sub2:companheiro-invocar','🐾','Companheiro: invocar',
        'traz o companheiro animal p/ a cena, ao seu lado, na '
          +'sua iniciativa');
    else B('sub2:companheiro-atacar','🐾','Companheiro: atacar',
      'sua ação · o companheiro ataca o alvo 🎯'
        +(lv>=11?' (Fúria da Besta: 2 ataques)':''))}
  if(clsKey==='patrulheiro'&&c.subclass==='cacador'){
    if(lv>=11){
      if(!c.choices||!c.choices.hunterMulti
         ||c.choices.hunterMulti==='saraivada')
        B('sub2:saraivada','🏹','Ataque Múltiplo: Saraivada',
          'ação · um ataque à distância em cada hostil a 3 m '
            +'do alvo 🎯');
      if(!c.choices||!c.choices.hunterMulti
         ||c.choices.hunterMulti==='giratorio')
        B('sub2:giro','🌀','Ataque Múltiplo: Ataque Giratório',
          'ação · um ataque corpo a corpo em cada hostil a '
            +'1,5 m de você')}
    if(c.hordeReadyFor)
      B('sub2:hordas-ataque','⚔️','Quebrador de Hordas: atacar',
        'ataque extra na criatura vizinha do alvo que você '
          +'acabou de acertar')}
  if(clsKey==='monge'){
    if(c.subclass==='mao-aberta'&&lv>=3)
      B('sub2:mao-aberta','🥋','Técnica da Mão Aberta',
        'próximo acerto desarmado aplica a técnica (usar de '
          +'novo troca: derrubar → empurrar → sem reação)',
        effectsOfChar(c).some(e=>e.key==='mao-aberta')?'on':'');
    if(c.subclass==='mao-aberta'&&lv>=6)
      B('sub2:integridade','🧘','Integridade Corporal',
        'ação · cura '+(3*lv)+' PV · '
          +resourceLeft(c,'Integridade Corporal')+' uso');
    if(c.subclass==='mao-aberta'&&lv>=11)
      B('sub2:tranquilidade','🕊️','Tranquilidade',
        'efeito de Santuário (CD do ki '+sub2KiDc(c)+') até '
          +'atacar/conjurar ou descansar');
    if(c.subclass==='mao-aberta'&&lv>=17){
      B('sub2:palma-vibrante','🫨','Palma Vibrante (plantar)',
        '3 ki · próximo acerto desarmado planta a vibração');
      B('sub2:palma-liberar','🫨','Palma Vibrante (liberar)',
        'ação · alvo 🎯 com a vibração: CON ou cai a 0 PV '
          +'(passou: 10d10 necrótico)')}
    if(c.subclass==='sombra'&&lv>=3){
      B('sub2:sombra-escuridao','🌑','Artes das Sombras: Escuridão',
        '2 ki · conjura Escuridão sem espaço de magia');
      B('sub2:sombra-silencio','🌑','Artes das Sombras: Silêncio',
        '2 ki · conjura Silêncio sem espaço de magia');
      B('sub2:sombra-passos','🌑','Artes das Sombras: Passos sem Pegadas',
        '2 ki · conjura Passos sem Pegadas sem espaço de magia');
      B('sub2:sombra-visao','🌑','Artes das Sombras: Visão no Escuro',
        '2 ki · visão no escuro de 18 m por 8 horas no alvo 🎯 '
          +'ou em você')}
    if(c.subclass==='sombra'&&lv>=6)
      B('sub2:passo-sombras','🌑','Passo das Sombras',
        'ação bônus · teleporta até 18 m entre sombras; '
          +'primeiro ataque com vantagem');
    if(c.subclass==='sombra'&&lv>=11)
      B('sub2:manto-sombras','🌫️','Manto de Sombras',
        'ação · invisível até atacar ou conjurar');
    if(c.subclass==='quatro-elementos'&&lv>=3){
      const disc=(c.choices&&c.choices.disciplinas)||[];
      const DISC_LABEL={'punho-fogo':['🔥','Punho de Fogo (Mãos Flamejantes)','2 ki'],
        'chicote-agua':['💧','Chicote de Água','2 ki · alvo 🎯 a 9 m: DES ou 3d10 e cai'],
        'punho-ar':['🌬️','Punho de Ar Inabalável','2 ki · alvo 🎯 a 9 m: FOR ou 3d10, empurrão e queda'],
        'garra-vento':['🌬️','Garra do Vento Norte','2 ki · ataque a 9 m: 3d10 contundente'],
        'defesa-pedra':['🪨','Defesa de Pedra','5 ki · resistência a dano físico não mágico por 1 hora'],
        'chamas-fenix':['🔥','Chamas da Fênix (Bola de Fogo)','4 ki'],
        'onda':['🌊','Onda (Muralha de Vento)','4 ki']};
      disc.filter(d=>DISC_LABEL[d]).forEach(d=>{
        B('sub2:disciplina',''+DISC_LABEL[d][0],
          'Disciplina: '+DISC_LABEL[d][1],DISC_LABEL[d][2],
          '');});
      // O botão precisa saber QUAL disciplina: usa data extra.
      out.filter(x=>x.key==='sub2:disciplina')
        .forEach((x,i)=>{x.key='sub2:disciplina:'+disc.filter(
          d=>DISC_LABEL[d])[i]})}}
  // ETAPA 5 — botões dos TALENTOS (valem p/ qualquer classe).
  featFeatureButtons(c,B);
  return out}
// Botões de talento na barra de ações: só aparecem quando a
// situação do turno os habilita (economia consultada aqui).
function featFeatureButtons(c,B){
  if(!c||!(c.feats||[]).length)return;
  const{entry,econ,token}=featEconOf(c,{});
  const inCombat=!!entry;
  const myTurn=!inCombat||isTokenTurn(token);
  const lv=Math.max(1,+c.level||1);
  if(hasFeat(c,'Adepto Marcial')&&classKeyOfChar(c)!=='guerreiro'){
    const armed=armedManeuverKey(c);
    maneuversKnown(c).forEach(mk=>{
      B('manobra:'+mk,'🎲',maneuverName(mk).replace(/\s*\(.*\)$/,''),
        'Adepto Marcial · dados: '+superiorityLeft(c)+'× d'
          +superiorityDie(c)+' · CD '+maneuverDc(c),
        armed===mk?'on':'')})}
  if(hasFeat(c,'Mestre em Armas de Haste')&&polearmAttackOf(c)
     &&(!inCombat||(myTurn&&econ&&!econ.bonusUsed)))
    B('talento:haste-ponta','🏒','Outra ponta da haste',
      'ação bônus · 1d4 + atributo com a arma de haste');
  if(hasFeat(c,'Especialista em Besta')
     &&(c.attacks||[]).some(a=>isHandCrossbowAttack(a))
     &&(!inCombat||(myTurn&&econ&&econ.oneHandAttacked
       &&!econ.bonusUsed)))
    B('talento:besta-mao','🏹','Besta de mão (bônus)',
      'ação bônus · atacou com arma de uma mão neste turno');
  if(hasFeat(c,'Mestre em Escudo')&&equipmentOf(c).shield
     &&(!inCombat||(myTurn&&econ&&econ.attackedThisTurn
       &&!econ.bonusUsed)))
    B('talento:escudo-empurrar','🛡️','Empurrar com escudo',
      'ação bônus · após Atacar: Empurrar (disputado) no alvo 🎯');
  if(hasFeat(c,'Investida')&&inCombat&&myTurn&&econ
     &&econ.dashCount>0&&econ.moveUsedM>=3&&!econ.bonusUsed){
    B('talento:investida-ataque','🐎','Investida: ataque +5',
      'ação bônus · após Disparada (3 m+): ataque corpo a corpo '
      +'com +5 de dano');
    B('talento:investida-empurrar','🐎','Investida: empurrar 3 m',
      'ação bônus · após Disparada (3 m+): Empurrar disputado, '
      +'empurra 3 m')}
  if(hasFeat(c,'Mestre em Armas Pesadas')&&inCombat&&myTurn&&econ
     &&econ.gwmBonusReady&&!econ.bonusUsed)
    B('talento:gwm-ataque','💥','Ataque bônus (Armas Pesadas)',
      'crítico ou queda liberou: ataque corpo a corpo como ação '
      +'bônus');
  if(hasFeat(c,'Brigão de Taverna')&&inCombat&&myTurn&&econ
     &&econ.unarmedHit&&!econ.bonusUsed)
    B('talento:brigao-agarrar','🥊','Agarrar (Brigão)',
      'ação bônus · acertou desarmado: Agarrar disputado no alvo 🎯');
  if(hasFeat(c,'Curandeiro'))
    B('talento:curandeiro-kit','🩹','Kit de curandeiro',
      'ação · alvo 🎯 caído: estabiliza e volta com 1 PV · alvo '
      +'ferido: cura 1d6 + 4 + dados de vida máx. dele (1×/descanso '
      +'por criatura)');
  if(hasFeat(c,'Líder Inspirador'))
    B('talento:lider-inspirador','📣','Líder Inspirador',
      '10 min de discurso · até 6 aliados (incl. você): PV '
      +'temporário = nível + CAR ('+(lv+modOf(c.attrs.CAR))+')');
  if(hasFeat(c,'Chef'))
    B('talento:chef-agrado','🍪','Agrado do Chef',
      'alvo 🎯 (ou você): PV temporário = sua proficiência (+'
      +charProfBonus(c)+') · 1×/descanso longo por criatura');
  if(hasFeat(c,'Venenoso')
     &&resourceLeft(c,'Doses de Veneno')>0
     &&(!inCombat||(myTurn&&econ&&!econ.bonusUsed)))
    B('talento:venenoso-aplicar','🧪','Aplicar veneno na arma',
      'ação bônus · próxima arma que acertar: alvo resiste CON '
      +'(CD '+(8+charProfBonus(c)+modOf(c.attrs.DES))
      +') ou sofre 2d8 de veneno · doses: '
      +resourceLeft(c,'Doses de Veneno'));
  if(hasFeat(c,'Telecinético')
     &&(!inCombat||(myTurn&&econ&&!econ.bonusUsed)))
    B('talento:telecinetico-empurrar','🖐️','Empurrão telecinético',
      'ação bônus · alvo 🎯 a até 9 m resiste FOR (CD '
      +(8+charProfBonus(c)+telekineticMod(c))
      +') ou é empurrado 1,5 m');
  if(hasFeat(c,'Agarrador')&&grapplesHeldBy(c).length)
    B('talento:agarrador-imobilizar','🤼','Imobilizar agarrado',
      'ação · você e quem você agarra ficam CONTIDOS enquanto o '
      +'agarrão durar');
  // 🕯️ Rituais: um botão por magia de ritual conjurável assim.
  (c.spells||[]).filter(sp=>canRitualCast(c,sp)).forEach(sp=>{
    B('talento:ritual:'+sp.id,'🕯️','Ritual: '+sp.name,
      'conjura como ritual (+10 min, SEM gastar espaço)'
      +(sp.ritualOnly?' · só como ritual (livro do talento)':''))})}
// Mod. do atributo de conjuração do Telecinético = o atributo do
// +1 do talento (guardado na escolha); padrão INT.
function telekineticMod(c){
  const fc=(c&&c.featChoices||{})['Telecinético'];
  const attr=fc&&fc.attr?fc.attr:'INT';
  return modOf((c.attrs||{})[attr]||10)}
// Nome da característica (lista da ficha) -> chaves fixáveis.
const FEATURE_PIN_KEYS={'Fúria':['furia'],
 'Ataque Descuidado':['descuidado'],
 'Retomar o Fôlego':['retomar-folego'],
 'Surto de Ação':['surto-acao'],
 'Ação Ardilosa':['ardilosa-dash','ardilosa-disengage','ardilosa-hide'],
 'Artes Marciais':['golpe-bonus'],
 'Pontos de Ki':['golpe-bonus','ki-rajada','ki-defesa','ki-passo'],
 'Ki':['golpe-bonus','ki-rajada','ki-defesa','ki-passo'],
 'Inspiração de Bardo':['inspiracao'],
 'Canalizar Divindade':['canalizar'],
 'Canalizar: Arma Sagrada':['sub2:arma-sagrada'],
 'Canalizar: Expulsar o Ímpio':['sub2:expulsar-impio'],
 'Canalizar: Ira da Natureza':['sub2:ira-natureza'],
 'Canalizar: Expulsar os Infiéis':['sub2:expulsar-infieis'],
 'Canalizar: Voto de Inimizade':['sub2:voto-inimizade'],
 'Canalizar: Abjurar Inimigo':['sub2:abjurar-inimigo'],
 'Canalizar: Preservar a Vida':['sub2:preservar-vida'],
 'Canalizar: Radiança do Amanhecer':['sub2:radiancia-amanhecer'],
 'Canalizar: Ataque Guiado':['sub2:ataque-guiado'],
 'Canalizar: Bênção do Deus da Guerra':['sub2:bencao-guerra'],
 'Canalizar: Ira Destrutiva':['sub2:ira-destrutiva'],
 'Canalizar: Enfeitiçar Animais e Plantas':['sub2:encantar-animais'],
 'Canalizar: Conhecimento das Eras':['sub2:conhecimento-eras'],
 'Canalizar: Manto de Sombras':['sub2:manto-sombras-canalizar'],
 'Presságio':['sub2:pressagio'],
 'Transposição Benigna':['sub2:transposicao'],
 'Olhar Hipnótico':['sub2:olhar-hipnotico'],
 'Pedra do Transmutador':['sub2:pedra-transmutador'],
 'Marés do Caos':['sub2:mare-caos'],
 'Afinidade Elemental':['sub2:afinidade-resist'],
 'Asas de Dragão':['sub2:asas-dragao'],
 'Presença Dracônica':['sub2:presenca-draconica'],
 'Forma Selvagem de Combate':['sub2:forma-cura'],
 'Forma Elemental':['sub2:forma-elemental'],
 'Companheiro do Patrulheiro':['sub2:companheiro-invocar','sub2:companheiro-atacar'],
 'Ataque Múltiplo':['sub2:saraivada','sub2:giro'],
 'Técnica da Mão Aberta':['sub2:mao-aberta'],
 'Integridade Corporal':['sub2:integridade'],
 'Palma Vibrante':['sub2:palma-vibrante','sub2:palma-liberar'],
 'Artes das Sombras':['sub2:sombra-escuridao','sub2:sombra-silencio','sub2:sombra-passos','sub2:sombra-visao'],
 'Passo das Sombras':['sub2:passo-sombras'],
 'Manto de Sombras':['sub2:manto-sombras'],
 'Forma Selvagem':['forma-selvagem'],
 'Fonte de Magia':['feit-converter'],
 'Recuperação Arcana':['recuperacao-arcana'],
 'Imposição de Mãos':['imposicao'],
 // Etapa 2: nomes da ficha → botões novos.
 'Sentido Divino':['sentido-divino'],
 'Destruição Divina':['sentido-divino'],
 'Toque Purificador':['toque-purificador'],
 'Indomável':['indomavel'],
 'Golpe Atordoante':['atordoante'],
 'Ataque Atordoante':['atordoante'],
 'Mente Tranquila':['mente-tranquila'],
 'Corpo Vazio':['corpo-vazio'],
 'Alma de Diamante':['alma-diamante-rerrolar'],
 'Contra-encantamento':['contra-encantamento'],
 'Inimigo Favorito':['inimigo-favorito'],
 'Consciência Primitiva':['sentido-primitivo'],
 'Sentido Primitivo':['sentido-primitivo'],
 'Esconder-se à Vista':['esconder-vista'],
 'Desaparecer':['desaparecer'],
 'Intervenção Divina':['intervencao-divina'],
 'Mestre Místico':['mestre-mistico'],
 // Etapa 4: subclasses de Guerreiro/Bárbaro/Ladino/Bruxo.
 'Frenesi':['frenesi'],
 'Presença Intimidante':['presenca-intimidante'],
 'Superioridade em Combate':['manobra:ataque-preciso'],
 'Conheça seu Inimigo':['conheca-inimigo'],
 'Vínculo com Arma':['vinculo-arma'],
 'Magia de Guerra':['magia-guerra-ataque'],
 'Mãos Rápidas':['ardilosa-maos-rapidas'],
 'Presença Feérica':['presenca-feerica'],
 'Delírio Sombrio':['delirio-sombrio'],
 'Sorte do Próprio Ínfero':['sorte-infero'],
 'Resistência Ínfera':['resistencia-infera'],
 'Lançar no Inferno':['lancar-inferno'],
 'Criar Servo':['criar-servo'],
 'Maldição da Lâmina Maldita':['maldicao-lamina']};
function featurePinKeyFor(featureName){
  const ks=FEATURE_PIN_KEYS[featureName];return ks?ks[0]:''}
// 📌 Fixados na barra de ações: ordem salva na ficha (c.pins).
// CORREÇÃO FINAL 1 (3A): kind 'action' cobre as ações básicas de
// combate (COMBAT_ACTIONS) e as manobras da etapa 3
// (grapple/shove-push/shove-prone) — fixáveis igual aos demais.
const PIN_KINDS=['feature','spell','attack','action'];
function sanitizePins(pins){
  if(!Array.isArray(pins))return[];
  const seen=new Set(),out=[];
  pins.forEach(p=>{if(!p||typeof p!=='object')return;
    if(!PIN_KINDS.includes(p.kind))return;
    const ref=String(p.ref||'').slice(0,60);if(!ref)return;
    const k=p.kind+'|'+ref;if(seen.has(k))return;seen.add(k);
    out.push({kind:p.kind,ref})});
  return out.slice(0,24)}
function defaultPinsFor(c){
  if(!c)return[];
  const clsKey=(typeof classKeyOfChar==='function')
    ?classKeyOfChar(c):null;
  const lv=Math.max(1,+c.level||1);
  const keys=[];
  if(clsKey==='barbaro'){keys.push('furia');
    if(lv>=2)keys.push('descuidado')}
  if(clsKey==='guerreiro'){keys.push('retomar-folego');
    if(lv>=2)keys.push('surto-acao');
    if(lv>=9)keys.push('indomavel')}
  if(clsKey==='ladino'&&lv>=2)
    keys.push('ardilosa-dash','ardilosa-disengage','ardilosa-hide');
  if(clsKey==='monge'){keys.push('golpe-bonus');
    if(lv>=2)keys.push('ki-rajada','ki-defesa','ki-passo');
    if(lv>=5)keys.push('atordoante')}
  if(clsKey==='bardo'){keys.push('inspiracao');
    if(lv>=6)keys.push('contra-encantamento')}
  if(clsKey==='clerigo'&&lv>=2){keys.push('canalizar');
    if(lv>=10)keys.push('intervencao-divina')}
  if(clsKey==='paladino'){keys.push('imposicao','sentido-divino');
    if(lv>=3)keys.push('canalizar');
    if(lv>=14)keys.push('toque-purificador')}
  if(clsKey==='patrulheiro'){keys.push('inimigo-favorito');
    if(lv>=3)keys.push('sentido-primitivo');
    if(lv>=10)keys.push('esconder-vista');
    if(lv>=14)keys.push('desaparecer')}
  if(clsKey==='bruxo'&&lv>=20)keys.push('mestre-mistico');
  if(clsKey==='druida'&&lv>=2)keys.push('forma-selvagem');
  if(clsKey==='feiticeiro'&&lv>=2)keys.push('feit-converter');
  if(clsKey==='mago')keys.push('recuperacao-arcana');
  return keys.map(k=>({kind:'feature',ref:k}))}
function isPinned(c,kind,ref){
  return Array.isArray(c&&c.pins)
    &&c.pins.some(p=>p.kind===kind&&p.ref===ref)}
function togglePin(c,kind,ref){
  if(!c||!PIN_KINDS.includes(kind)||!ref)return false;
  migrateCharStage3(c);
  const has=isPinned(c,kind,ref);
  c.pins=has?c.pins.filter(p=>!(p.kind===kind&&p.ref===ref))
    :[...c.pins,{kind,ref}];
  save();syncCharPatch(c,{pins:c.pins});
  renderChars();renderActionBar();
  return!has}

function advanceTurn(opts){opts=opts||{};
  if(!S.combat.list.length)return;
  // Janela de reação aberta não trava a mesa: avançar o turno expira
  // as ofertas pendentes (dano/conjuração seguem, nada é gasto).
  if(typeof reactionAuthority==='function'&&reactionAuthority()){
    for(let i=0;i<3&&(S.pendingReactions||[]).length;i++)
      [...S.pendingReactions].forEach(rec=>
        resolveReactionOffer(rec.id,'expire',
          {system:true,reason:'turno avançou'}));
    // ⚡ Pergunta de Castigo Divino aberta também expira sem
    // gastar nada (etapa2).
    [...pendingSmiteList()].forEach(rec=>
      resolveSmite(rec.id,0,{system:true,
        reason:'turno avançou'}))}
  const wasActive=S.combat.active;
  const leaving=S.combat.list[S.combat.turn];
  const leavingToken=leaving?tokenByIdAnyScene(leaving.tokenId):null;
  if(wasActive&&leavingToken)processEffectHooks('end',leavingToken,opts);
  S.combat.active=true;S.combat.turn++;
  S.combat.turnCount=combatTurnCount()+1;
  if(S.combat.turn>=S.combat.list.length){S.combat.turn=0;S.combat.round++}
  const cur=S.combat.list[S.combat.turn];resetEcon(cur);
  const t=scene().tokens.find(x=>x.id===cur.tokenId)
    ||tokenByIdAnyScene(cur.tokenId);
  if(t)selId=t.id;
  addChat('Sistema',`⏭ Rodada ${S.combat.round} — turno de <b>${esc(combatPublicName(cur))}</b>`,
    false,combatNameOpts(cur,`⏭ Rodada ${S.combat.round} — turno de <b>${esc(cur.name)}</b>`));
  if(t)processEffectHooks('start',t,opts);
  save();renderCombat();renderEditor();renderChars();draw()}
function sortCombat(){const cur=S.combat.active&&S.combat.list[S.combat.turn]
    ?S.combat.list[S.combat.turn].tokenId:null;
  S.combat.list.sort((a,b)=>(b.init??-999)-(a.init??-999));
  const i=cur?S.combat.list.findIndex(x=>x.tokenId===cur):-1;
  S.combat.turn=i>=0?i:0}
// Rolagem de iniciativa da ficha entra/atualiza o rastreador.
function updateInitFromChar(c,total){
  let entry=S.combat.list.find(x=>{const t=tokenByIdAnyScene(x.tokenId);
    return t&&t.charId===c.id});
  if(!entry){const t=scene().tokens.find(x=>x.charId===c.id);
    if(!t)return;entry={tokenId:t.id,name:c.name,init:null,mod:initiativeBonus(c)};
    S.combat.list.push(entry)}
  entry.init=total;entry.mod=initiativeBonus(c);entry.name=c.name;
  sortCombat();save();renderCombat();draw()}
function rollInitEntry(i,ev){const x=S.combat.list[i];if(!x)return;
  const t=tokenByIdAnyScene(x.tokenId),c=t?charOfToken(t):null;
  if(c){performSheetRoll(c,'init',null,ev);return} // ficha manda no total
  if(!isGM())return;
  const mode=ev&&ev.shiftKey?'adv':ev&&ev.altKey?'dis':'normal';
  const r=rollD20Check(x.mod||0,mode);x.init=r.total;sortCombat();
  const sec=isSecretRoll();
  addChat(x.name,sheetRollHtml({label:'Iniciativa',
    breakdown:'mod '+fmtMod(x.mod||0),bonus:x.mod||0,mode,rolls:r.rolls,
    pick:r.pick,total:r.total,sides:20,secret:sec}),false,{secret:sec,
    dice:{rolls:[{sides:20,values:r.rolls}],total:r.total,
      crit:r.pick===20,fail:r.pick===1,label:'Iniciativa de '+x.name}});
  save();renderCombat();draw()}
function initItemsHtml(){
  const visList=S.combat.list.map((x,i)=>({x,i})).filter(({x})=>{if(!isPlayerView())return true;
    const tk=tokenByIdAnyScene(x.tokenId);
    return !tk||tokenVisibleToViewer(tk)});
  return visList.length?visList.map(({x,i})=>{
    const tk=tokenByIdAnyScene(x.tokenId);
    const mine=tk&&SESSION&&tk.charId&&tk.charId===SESSION.charId;
    const hideMod=isPlayerView()&&tk&&(!charOfToken(tk)||charOfToken(tk).kind!=='player');
    return `<div class="init-item ${S.combat.active&&i===S.combat.turn?'turn':''}">
      <span class="n">${x.init??'—'}</span><span style="flex:1"><b style="color:${esc((tk&&tk.color)||'#e8e6f5')}">${esc(x.name)}</b><br><span class="small">${hideMod?'iniciativa (mod. do mestre)':'iniciativa '+fmtMod(x.mod)}${S.combat.active&&i===S.combat.turn&&tk?'<br>🏃 '+fmtM1(entryEcon(x).moveUsedM)+'/'+fmtM1(movementBudgetM(x,tk))+' · ação '+(entryEcon(x).actionUsed?'usada':'livre')+' · bônus '+(entryEcon(x).bonusUsed?'usada':'livre')+' · reação '+(entryEcon(x).reactionUsed?'usada':'livre'):''}</span></span>
      ${(isGM()&&!viewAsPlayer)||mine?`<button data-rollinit="${i}" title="Rolar iniciativa de ${esc(x.name)}${hideMod?'':' (d20 '+fmtMod(x.mod)+')'}. Shift+clique = vantagem · Alt+clique = desvantagem">🎲</button>`:''}
      ${isGM()&&!viewAsPlayer?`<button data-rm="${i}" title="Remover da iniciativa">✕</button>`:''}</div>`}).join('')
    :'<p class="small">Nenhum combatente. Adicione os tokens da cena.</p>'}
function bindInitItems(root){
  if(!root)return;
  root.querySelectorAll('[data-rollinit]').forEach(b=>b.onclick=e=>rollInitEntry(+b.dataset.rollinit,e));
  root.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{S.combat.list.splice(+b.dataset.rm,1);
    S.combat.turn=clamp(S.combat.turn,0,Math.max(0,S.combat.list.length-1));save();renderCombat();draw()})}
function renderCombat(){refreshInitMods();$('#roundNum').textContent=S.combat.round;
  $('#btnCombatStart').textContent=S.combat.active?'⏹ Encerrar combate':'▶ Iniciar combate';
  $('#initList').innerHTML=initItemsHtml();
  bindInitItems($('#initList'));
  renderCombatWindow();renderTurnBar()}
// ----- Janela flutuante de combate/turno (estilo Foundry) -----
// A MESMA lista da aba (initItemsHtml/bindInitItems): um estado só,
// duas vistas. A janela fica sobre o mapa p/ o mestre não precisar
// ficar abrindo a aba Combate e voltando.
let combatWinState={open:false,x:112,y:96,w:336,h:430,min:false,z:46};
// Geometria (posição/tamanho/minimizada) lembrada neste navegador;
// ABERTA nunca é lembrada: a janela é OPT-IN — começa fechada a
// cada sessão e só abre pelo botão ⚔️ Turno (anim7: ela cobria as
// abas do painel e o topo do mapa quando ficava aberta por padrão).
try{const cwSaved=JSON.parse(localStorage.getItem('vtt-janela-turno')||'null');
  if(cwSaved){['x','y','w','h'].forEach(k=>{
      if(+cwSaved[k]>0)combatWinState[k]=+cwSaved[k]});
    combatWinState.min=!!cwSaved.min}}catch(e){}
function saveCombatWinGeom(){
  try{const{x,y,w,h,min}=combatWinState;
    localStorage.setItem('vtt-janela-turno',
      JSON.stringify({x,y,w,h,min}))}catch(e){}}
// Nunca sobre o painel lateral nem fora da tela: prende a janela à
// área do mapa (à esquerda do painel) sempre que ela renderiza.
function clampCombatWin(){
  const st=combatWinState;
  const side=document.getElementById('side');
  let maxRight=innerWidth-8;
  if(side&&side.offsetParent!==null&&!document.body.classList.contains('simple')){
    const r=side.getBoundingClientRect();
    if(r.width>0&&r.left>240)maxRight=Math.min(maxRight,r.left-8)}
  st.w=Math.max(280,Math.min(st.w,maxRight-104));
  st.x=Math.max(100,Math.min(st.x,maxRight-st.w));
  st.y=Math.max(48,Math.min(st.y,innerHeight-60));
  st.h=Math.max(200,Math.min(st.h,innerHeight-st.y-8))}
function toggleCombatWindow(force){
  combatWinState.open=force!==undefined?!!force:!combatWinState.open;
  renderCombatWindow()}
function renderCombatWindow(){
  const host=$('#combatWindow');if(!host)return;
  if(!combatWinState.open){host.innerHTML='';return}
  clampCombatWin();
  const st=combatWinState,cur=currentCombatEntry();
  const gm=isGM()&&!viewAsPlayer;
  host.innerHTML=`<div class="sheetwin combatwin${st.min?' min':''}"
    style="left:${st.x}px;top:${st.y}px;width:${st.w}px;${st.min?'':`height:${st.h}px;`}z-index:${st.z}">
    <div class="sheetwin-title" title="Arraste para mover a janela">
      <b>⚔️ Combate · Rodada ${S.combat.round}${cur?'<br><span class="small">Turno de '+esc(cur.name)+'</span>':''}</b>
      <button data-cw-min title="${st.min?'Restaurar':'Minimizar'}">${st.min?'▢':'—'}</button>
      <button data-cw-close title="Fechar a janela (a aba Combate continua na gaveta)">✕</button>
    </div>
    <div class="sheetwin-body">
      ${gm?`<div class="row" style="margin-bottom:6px">
        <button data-cw-start title="Iniciar ou encerrar o combate">${S.combat.active?'⏹ Encerrar':'▶ Iniciar'}</button>
        <button data-cw-next title="Passar para o próximo turno">Próximo turno ⏭</button></div>
      <div class="row gm-only" style="margin-bottom:6px">
        <button data-cw-addall title="Colocar todos os tokens da cena na iniciativa">Adicionar todos</button>
        <button data-cw-rollinit title="Rolar d20 + modificador para todos">🎲 Iniciativas</button>
        <button data-cw-clear title="Esvaziar o rastreador">Limpar</button></div>`:''}
      <div class="cw-list">${initItemsHtml()}</div>
    </div>
    <div class="sheetwin-resize" title="Arraste para redimensionar"></div>
  </div>`;
  const win=host.querySelector('.combatwin');if(!win)return;
  bindInitItems(win.querySelector('.cw-list'));
  const q=s=>win.querySelector(s);
  if(q('[data-cw-close]'))q('[data-cw-close]').onclick=e=>{e.stopPropagation();toggleCombatWindow(false)};
  if(q('[data-cw-min]'))q('[data-cw-min]').onclick=e=>{e.stopPropagation();st.min=!st.min;saveCombatWinGeom();renderCombatWindow()};
  if(q('[data-cw-start]'))q('[data-cw-start]').onclick=()=>$('#btnCombatStart').onclick();
  if(q('[data-cw-next]'))q('[data-cw-next]').onclick=()=>advanceTurn();
  if(q('[data-cw-addall]'))q('[data-cw-addall]').onclick=()=>$('#btnAddAllInit').onclick();
  if(q('[data-cw-rollinit]'))q('[data-cw-rollinit]').onclick=()=>$('#btnRollInit').onclick();
  if(q('[data-cw-clear]'))q('[data-cw-clear]').onclick=()=>$('#btnClearInit').onclick();
  win.addEventListener('pointerdown',()=>{st.z=47;win.style.zIndex=st.z});
  const title=win.querySelector('.sheetwin-title');
  title.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return;
    e.preventDefault();
    const sx=e.clientX-st.x,sy=e.clientY-st.y;
    const move=ev=>{st.x=Math.max(-st.w+90,Math.min(innerWidth-70,ev.clientX-sx));
      st.y=Math.max(0,Math.min(innerHeight-44,ev.clientY-sy));
      win.style.left=st.x+'px';win.style.top=st.y+'px'};
    const up=()=>{removeEventListener('pointermove',move);
      removeEventListener('pointerup',up);saveCombatWinGeom()};
    addEventListener('pointermove',move);
    addEventListener('pointerup',up)});
  const grip=win.querySelector('.sheetwin-resize');
  if(grip)grip.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();
    const sx=e.clientX,sy=e.clientY,sw=st.w,sh=st.h;
    const move=ev=>{st.w=Math.max(280,Math.min(innerWidth-st.x,sw+ev.clientX-sx));
      st.h=Math.max(200,Math.min(innerHeight-st.y,sh+ev.clientY-sy));
      win.style.width=st.w+'px';win.style.height=st.h+'px'};
    const up=()=>{removeEventListener('pointermove',move);
      removeEventListener('pointerup',up);saveCombatWinGeom()};
    addEventListener('pointermove',move);
    addEventListener('pointerup',up)})}
// ----- Barra de turno no topo (anim6, estilo Foundry) -----
// Faixa com os RETRATOS de todos os combatentes na ordem da
// iniciativa, no topo do mapa, visível p/ mestre E jogadores com o
// combate ativo. É só mais uma VISTA do mesmo S.combat da aba e da
// janela flutuante (renderCombat chama as três) — nenhuma lógica de
// turno duplicada: avançar usa advanceTurn(); o jogador encerrar o
// próprio turno usa o mesmo syncPlayerAction 'endTurn' da barra de
// ações; clicar no retrato (mestre) usa selectOnly().
function turnBarFaceHtml(x,tk){
  const c=tk?charOfToken(tk):null;
  const img=(tk&&!tk.imgOff&&tk.img)||(c&&!c.imgOff&&c.img)||'';
  const color=esc((tk&&tk.color)||(c&&c.color)||'#8b5cf6');
  if(img)return `<span class="tb-face" style="background-image:url(&quot;${esc(img)}&quot;);border-color:${color}"></span>`;
  const emoji=(tk&&tk.emoji)||(c&&c.emoji)||'';
  return `<span class="tb-face" style="border-color:${color}">${esc(emoji||tokenInitials(x.name))}</span>`}
function renderTurnBar(){
  const host=$('#turnBar');if(!host)return;
  if(!S.combat.active||!S.combat.list.length){
    host.style.display='none';host.innerHTML='';return}
  // Mesma visibilidade da lista da aba: jogador não vê token oculto.
  const items=S.combat.list.map((x,i)=>({x,i})).filter(({x})=>{
    if(!isPlayerView())return true;
    const tk=tokenByIdAnyScene(x.tokenId);
    return !tk||tokenVisibleToViewer(tk)});
  if(!items.length){host.style.display='none';host.innerHTML='';return}
  const cur=currentCombatEntry();
  const gm=isGM()&&!viewAsPlayer;
  const myTurnEntry=(!gm&&cur&&SESSION&&SESSION.charId
    &&(tokenByIdAnyScene(cur.tokenId)||{}).charId===SESSION.charId)
    ?cur:null;
  host.innerHTML=`<div class="tb-round">⚔️ Rodada<b>${S.combat.round}</b></div>`
    +items.map(({x,i})=>{
      const tk=tokenByIdAnyScene(x.tokenId);
      return `<button class="tb-item${i===S.combat.turn?' turn':''}" data-tb-idx="${i}"
        title="${esc(x.name)} — iniciativa ${x.init??'—'}${i===S.combat.turn?' · turno atual':''}${gm?' · clique p/ selecionar o token':''}">
        ${turnBarFaceHtml(x,tk)}
        <span class="tb-name">${esc(x.name)}</span>
        <span class="tb-init">🎲 ${x.init??'—'}</span></button>`}).join('')
    +`<div class="tb-ctl">
      ${gm?'<button data-tb-next title="Passar para o próximo turno">⏭ Próximo</button>':''}
      ${myTurnEntry?'<button data-tb-end title="Encerrar o seu turno e passar para o próximo da iniciativa">⏭ Encerrar meu turno</button>':''}
    </div>`;
  host.style.display='flex';
  if(gm)host.querySelectorAll('[data-tb-idx]').forEach(b=>b.onclick=()=>{
    const x=S.combat.list[+b.dataset.tbIdx];if(!x)return;
    const tk=tokenByIdAnyScene(x.tokenId);if(!tk)return;
    selectOnly(tk);if(typeof renderActionBar==='function')renderActionBar()});
  const nextBtn=host.querySelector('[data-tb-next]');
  if(nextBtn)nextBtn.onclick=()=>advanceTurn();
  const endBtn=host.querySelector('[data-tb-end]');
  if(endBtn)endBtn.onclick=()=>{
    if(!myTurnEntry)return;
    const t=tokenByIdAnyScene(myTurnEntry.tokenId);if(!t)return;
    if(isGM()){advanceTurn();return}
    if(typeof syncPlayerAction==='function')
      syncPlayerAction({type:'endTurn',tokenId:t.id});
    showToast('⏭ Turno encerrado — passando para o próximo…')}}
$('#btnAddAllInit').onclick=()=>{scene().tokens.forEach(addToInit);renderCombat()};
$('#btnRollInit').onclick=()=>{refreshInitMods();
  S.combat.list.forEach(x=>{x.init=rollDie(20)+x.mod;resetEcon(x)});
  S.combat.list.sort((a,b)=>b.init-a.init);S.combat.turn=0;
  addChat('Sistema','⚔️ Iniciativas roladas: '+S.combat.list.map(x=>`${esc(combatPublicName(x))} <b>${x.init}</b>`).join(' · '),
    false,S.combat.list.some(x=>combatPublicName(x)!==x.name)
      ?{gmHtml:'⚔️ Iniciativas roladas: '+S.combat.list.map(x=>`${esc(x.name)} <b>${x.init}</b>`).join(' · ')}:undefined);
  save();renderCombat();draw()};
$('#btnCombatStart').onclick=()=>{S.combat.active=!S.combat.active;
  if(S.combat.active){S.combat.turn=0;S.combat.round=1;S.combat.turnCount=0;
    S.combat.list.forEach(resetEcon);
    if(S.combat.list.some(x=>x.init===null))$('#btnRollInit').onclick();
    const cur=currentCombatEntry();
    if(cur){addChat('Sistema','⚔️ Combate iniciado — turno de <b>'+esc(combatPublicName(cur))+'</b>',
      false,combatNameOpts(cur,'⚔️ Combate iniciado — turno de <b>'+esc(cur.name)+'</b>'));
      const ct=tokenByIdAnyScene(cur.tokenId);
      if(ct)processEffectHooks('start',ct,{})}
    // 📜 ETAPA 12: combate entra na memória da sessão.
    if(typeof sessionEvent==='function')sessionEvent('combat-start',{})}
  else if(typeof sessionEvent==='function')
    sessionEvent('combat-end',{rounds:S.combat.round});
  save();renderCombat();renderActionBar();draw()};
$('#btnNextTurn').onclick=()=>advanceTurn();
$('#btnClearInit').onclick=()=>{S.combat={list:[],turn:0,round:1,active:false,turnCount:0};save();renderCombat();draw()};

// ---------- Etapa 3: ataques, magias, alcance, área, descansos, morte ----------
let areaMode=null,rangePreview=null,rangePreviewLocked=false;
let aimMode=null; // mira: {kind:'attack'|'spell'|'missiles',...}
let suppressChatSync=0,toastTimer=null;
function showToast(msg){const el=$('#toast');if(!el)return;
  el.textContent=msg;el.style.display='block';
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.style.display='none',4200)}
function actionChat(who,html,opts){opts=opts||{};
  return addChat(who,html,false,{secret:!!opts.secret,
    gmHtml:opts.gmHtml,dice:opts.dice,
    noSync:suppressChatSync>0||!!opts.noSync})}
// ----- Dano de monstro escondido (detalhe só do mestre) -----
// O jogador vê ACERTOU/ERROU, a CA e o TOTAL do dano sofrido — nunca
// os dados nem a fórmula do dano que o MONSTRO causa. A mensagem
// pública (html) sai mascarada; a completa fica em gmHtml (só local
// do mestre, fora do payload). Dano de PERSONAGEM segue público.
function maskMonsterDamageHtml(html){
  return String(html||'')
    .replace(/🩸 (Dano(?: \(rolado uma vez\))?|Feixe \d+): [\s\S]*? = <b>(\d+)<\/b>/g,
      '🩸 $1: <b>$2</b>')
    .replace(/: 1d4\+1 = <b>(\d+)<\/b>/g,': <b>$1</b>')}
// 🔒 ETAPA 13 (achado da revisão final): nome PÚBLICO de um
// participante do combate. Token OCULTO do mestre (emboscada,
// reforço escondido) entra na iniciativa do mestre, mas o NOME
// dele não pode ser anunciado no chat público — vazava nas
// mensagens de iniciativa/turno e entregava o segredo. O nome
// real vai só no gmHtml da mensagem (o mestre vê; o payload do
// jogador só copia o html — ver buildPlayerState).
function combatPublicName(entry){
  const t=entry?tokenByIdAnyScene(entry.tokenId):null;
  if(t&&t.visible===false)return '❓ Oculto';
  return entry?entry.name:''}
function combatNameOpts(entry,fullText){
  return combatPublicName(entry)!==(entry?entry.name:'')
    ?{gmHtml:fullText}:undefined}
// Payload de dados que pode viajar p/ o jogador: grupos secret viram
// só o total (totalOnly), sem nenhum valor de dado.
function publicDicePayload(d){
  if(!d||!Array.isArray(d.rolls))return undefined;
  const pubRolls=d.rolls.filter(r=>r&&!r.secret)
    .map(r=>({sides:r.sides,values:[...(r.values||[])]}));
  const hasSecret=d.rolls.some(r=>r&&r.secret);
  if(!hasSecret)return{rolls:pubRolls,total:d.total,
    dmgTotal:d.dmgTotal,crit:!!d.crit,fail:!!d.fail,label:d.label||''};
  return{rolls:pubRolls,totalOnly:true,total:d.total,
    dmgTotal:d.dmgTotal,crit:!!d.crit,fail:!!d.fail,label:d.label||''}}
// ----- Dados caindo na tela (estilo Roll20/Foundry) -----
let diceOverlaySeen=null,diceOverlayTimer=null;
function maybeShowDiceOverlay(){
  const vis=(Array.isArray(S.chat)?S.chat:[])
    .filter(m=>m&&m.dice&&(!m.secret||(isGM()&&!viewAsPlayer)));
  if(!diceOverlaySeen){ // 1ª renderização: marca o histórico, sem tocar
    diceOverlaySeen=new Set(vis.map(m=>m.id));return}
  const fresh=vis.filter(m=>!diceOverlaySeen.has(m.id));
  fresh.forEach(m=>diceOverlaySeen.add(m.id));
  if(diceOverlaySeen.size>300)
    diceOverlaySeen=new Set([...diceOverlaySeen].slice(-150));
  if(fresh.length)showDiceOverlay(fresh[fresh.length-1].dice)}
function showDiceOverlay(d){
  const el=document.getElementById('diceOverlay');if(!el||!d)return;
  const gmView=isGM()&&!viewAsPlayer;
  const chips=[];
  (d.rolls||[]).forEach(g=>{
    if(g.secret&&!gmView)return; // dano de monstro: dado não aparece
    (g.values||[]).forEach((v,i)=>{
      const crit=g.sides===20&&v===20,fail=g.sides===20&&v===1;
      chips.push('<span class="die d'+g.sides+(crit?' crit':fail?' fail':'')
        +'" style="animation-delay:'+(chips.length*90)+'ms">'
        +'<small>d'+g.sides+'</small>'+v+'</span>')})});
  let extra='';
  if(d.totalOnly&&!gmView&&d.dmgTotal!=null)
    extra='<span class="die-total">🩸 dano: <b>'+d.dmgTotal+'</b></span>';
  else if(d.dmgTotal!=null)
    extra='<span class="die-total">🩸 <b>'+d.dmgTotal+'</b></span>';
  else if(d.total!=null)
    extra='<span class="die-total">= <b>'+d.total+'</b></span>';
  el.innerHTML=(d.label?'<div class="die-label">'+esc(d.label)+'</div>':'')
    +'<div class="die-row">'+chips.join('')+extra+'</div>'
    +(d.crit?'<div class="die-tag crit">🌟 CRÍTICO!</div>'
      :d.fail?'<div class="die-tag fail">💀 FALHA CRÍTICA!</div>':'');
  el.style.display='block';
  clearTimeout(diceOverlayTimer);
  diceOverlayTimer=setTimeout(()=>{el.style.display='none';
    el.innerHTML=''},3400)}
function blockedAttempt(who,title,reason,opts){opts=opts||{};
  const plain=String(reason).replace(/<[^>]+>/g,'');
  showToast('⛔ '+plain);
  const html='⛔ <b>'+esc(title)+'</b> bloqueado — '+reason;
  if(opts.fromRemote||isGM()){actionChat(who,html,opts)}
  else{const m=addChat(who,html,false,{noSync:true});
    if(typeof syncPlayerAction==='function')
      syncPlayerAction({type:'chat',msg:m})}
  return{blocked:true,blockedReasons:[opts.code||'blocked'],reason:plain}}
function turnNameNow(){const cur=currentCombatEntry();
  return cur?cur.name:'outro combatente'}
// ---------- PV público de NPC/monstro ----------
// O jogador vê a FAIXA de PV (quartos), nunca o PV exato de
// NPC/monstro — e isso vale também para as mensagens do chat, que
// sincronizam para todos: texto público de dano/cura em NPC troca
// os números pela faixa (hpBandFor/buildPlayerState cuidam do resto).
const HP_BAND_LABEL={inteiro:'❤️ Inteiro',leve:'🩹 Levemente ferido',
  ferido:'🩸 Ferido',grave:'💔 Gravemente ferido',caido:'💀 Caído'};
function hpBandLabel(c,t){
  const src=t?{hp:t.hp,hpMax:t.hpMax}
    :(c?{hp:c.hp,hpMax:effectiveHpMax(c)}:null);
  if(!src)return'';
  return HP_BAND_LABEL[hpBandFor(src)]||''}
function isNpcSide(c,t){return c?c.kind!=='player':!!t}
function hpPublicHtml(c,t,exactHtml){
  return isNpcSide(c,t)
    ?'Situação: <b>'+hpBandLabel(c,t)+'</b>'
    :exactHtml}
// Pre-checagem de ataque (antes da mira e no recalculo): devolve
// {code,reason} ou null. Mestre livre fora da iniciativa; jogador nao.
function attackBlockReason(c,opts){opts=opts||{};
  if(opts.force)return null;
  if(S.paused&&actorRoleOf(opts)!=='gm')
    return{code:'paused',reason:'o jogo está <b>pausado</b> pelo mestre — espera ele despausar'};
  if(isIncapacitated(charConds(c)))
    return{code:'incapacitated',reason:'<b>'+esc(c.name)
      +'</b> está incapacitado ('+charConds(c)
        .filter(k=>INCAPACITATED_CONDS.includes(k))
        .map(k=>(conditionDef(k)||[])[2]||k).join(', ')
      +') — não pode atacar'};
  if(!S.combat.active)return null;
  const tk=findCharToken(c,opts.attackerTokenId);
  const entry=tk?combatEntryForToken(tk):null;
  if(!entry){
    if(actorRoleOf(opts)==='player')
      return{code:'initiative',reason:!tk
        ?'<b>'+esc(c.name)+'</b> não tem token nesta cena — pede p/ o '
          +'mestre colocar o token'
        :'combate ativo e <b>'+esc(c.name)
          +'</b> não está na iniciativa — pede p/ o mestre adicionar/rolar'};
    return null}
  const econ=entryEcon(entry),per=c.attacksPerAction||1;
  // ⚔️ Ataque de REAÇÃO (oportunidade): a marca `opportunity` só
  // nasce em resolveOA, depois de a oferta ser validada (oferta
  // pendente, dono, alcance) — o handler remoto de 'attack' em
  // js/06 monta os opts SEM ela, então jogador não forja ataque
  // grátis. Ataque de oportunidade cobra a REAÇÃO, nunca a ação
  // do turno — nem quando o inimigo se moveu durante o turno do
  // próprio atacante (mestre arrasta a Mantícora na vez do
  // Bugbear, que já atacou: o OA dele tem que sair). Bloqueia só
  // por reação já gasta ou Desengajar do alvo (anim8: era o bug
  // do print — a janela abria e o clique caía no bloqueio de ação).
  if(opts.opportunity){
    const oTgtTk=opts.targetTokenId
      ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
    const oTgtEntry=oTgtTk?combatEntryForToken(oTgtTk):null;
    if(oTgtEntry&&entryEcon(oTgtEntry).disengaged
       &&!(c.feats||[]).includes('Sentinela'))
      return{code:'disengaged',reason:'<b>'+esc(oTgtTk.name)
        +'</b> usou <b>Desengajar</b> neste turno — o movimento dele não '
        +'provoca ataque de oportunidade'};
    if(econ.reactionUsed)
      return{code:'reaction',reason:'a <b>reação</b> de <b>'+esc(c.name)
        +'</b> já foi usada nesta rodada — sem ataque de oportunidade'};
    return null}
  // ⚡ Ataque de AÇÃO BÔNUS (anim12: Artes Marciais/Rajada do monge):
  // a marca bonusAttack só nasce em useClassFeature, validada lá
  // (classe/ki/condição); o handler remoto de 'attack' não a monta —
  // jogador não forja ataque bônus. Cobra a ação bônus, nunca a ação.
  if(opts.bonusAttack){
    if(!isTokenTurn(tk))
      return{code:'turn',reason:'ataque de ação bônus só no turno de <b>'
        +esc(c.name)+'</b>'};
    if(econ.bonusUsed&&!opts.bonusAgain)
      return{code:'bonus',reason:'<b>'+esc(c.name)+'</b> já usou a '
        +'<b>ação bônus</b> neste turno'};
    return null}
  // 🩸⚔️ Ataque de REAÇÃO de característica (etapa4): Retaliação
  // do Berserker e Ataque de Comando do Mestre de Batalha — a
  // marca reactionAttack só nasce dentro de executeReactionUse/
  // handleManeuver, depois de validar a oferta/gatilho; o handler
  // remoto de 'attack' não a monta. Cobra a REAÇÃO do atacante.
  if(opts.reactionAttack){
    if(econ.reactionUsed)
      return{code:'reaction',reason:'a <b>reação</b> de <b>'
        +esc(c.name)+'</b> já foi usada nesta rodada'};
    return null}
  if(isTokenTurn(tk)){
    if(opts.multiAttack)return null; // sequência do Multiataque: 1 ação só
    if(econ.attacksUsed>=per||(econ.actionUsed&&econ.attacksUsed===0))
      return{code:'action',reason:'<b>'+esc(c.name)
        +'</b> já usou a ação neste turno'
        +(per>1?' ('+econ.attacksUsed+'/'+per+' ataques)':'')
        +' — ataque extra só com Ataque Extra, ação bônus ou reação de outra regra'};
    return null}
  // ===== ETAPA 3: fora do turno, ataque SÓ com gatilho =====
  // Antes, QUALQUER ataque fora da vez era aceito como "reação"
  // (ataque de oportunidade genérico). Agora os únicos caminhos
  // são: (a) ataque de oportunidade de verdade — ramo
  // opts.opportunity acima, que só nasce da oferta validada;
  // (b) ⏳ AÇÃO PREPARADA declarada (econ.readied) com a reação
  // livre — o performAttack consome a reação e limpa o readied;
  // (c) MESTRE: sempre pode (pilotar monstros/NPCs e corrigir a
  // mesa não gastam a reação de ninguém — a marcação em
  // performAttack trata o rótulo). Jogador fora dessas condições
  // é RECUSADO (código 'offturn'): o performAttack mostra o motivo
  // no chat com o botão ⚡ Forçar — a LIBERAÇÃO DO MESTRE é ele
  // clicar lá (pendingForce, mesmo mecanismo dos bloqueios de
  // alcance/visão). Desengajar do alvo NÃO entra mais aqui: ele
  // só impede ataque de oportunidade (ramo opportunity acima) —
  // ataque preparado contra quem desengajou é legal.
  if(econ.readied&&!econ.reactionUsed)return null;
  if(actorRoleOf(opts)==='gm')return null;
  if(econ.reactionUsed)
    return{code:'offturn',reason:'não é o turno de <b>'+esc(c.name)
      +'</b> (é o de '+esc(turnNameNow())+') e a <b>reação já foi '
      +'usada</b> — ataque fora do turno só com <b>ataque de '
      +'oportunidade</b> (janela de reação), <b>⏳ ação preparada</b> '
      +'ou <b>🔓 liberação do mestre</b>'};
  return{code:'offturn',reason:'não é o turno de <b>'+esc(c.name)
    +'</b> (é o de '+esc(turnNameNow())+') — ataque fora do turno '
    +'só com <b>ataque de oportunidade</b> (janela de reação), '
    +'<b>⏳ ação preparada</b> ou <b>🔓 liberação do mestre</b> '
    +'(ele pode forçar pelo botão no chat)'}}
// Marca a economia de uma conjuração (ação/bônus/reação) + os campos
// da regra das 2 magias (D13): magia com espaço na ação bônus grava
// castBonusSpell; magia da ação grava castActionSpellLevel (truque=0,
// e truque NÃO bloqueia a ação bônus com espaço — só nível >0 conta).
function markCastEcon(econ,spell,kind){
  if(kind==='action'){econ.actionUsed=true;
    econ.castActionSpellLevel=spell.level}
  else if(kind==='bonus'){econ.bonusUsed=true;
    if(spell.level>0)econ.castBonusSpell=true}
  else econ.reactionUsed=true}
function castBlockReason(c,spell,opts){opts=opts||{};
  if(opts.force)return null;
  {const tk=findCharToken(c,opts.attackerTokenId);
   if(tk&&tokenInAreaKind(tk,['silence'])
      &&/\bV\b/.test(String(spell.components||'')))
     return{code:'silence',reason:'<b>'+esc(c.name)
       +'</b> está numa área de <b>Silêncio</b> — sem conjurar magia '
       +'com componente verbal ('+esc(spell.name)+')'}}
  if(S.paused&&actorRoleOf(opts)!=='gm')
    return{code:'paused',reason:'o jogo está <b>pausado</b> pelo mestre — espera ele despausar'};
  if(isIncapacitated(charConds(c)))
    return{code:'incapacitated',reason:'<b>'+esc(c.name)
      +'</b> está incapacitado — não pode conjurar'};
  // ETAPA 8: magia de item — varinha sem cargas (ou item que
  // acabou) não conjura, nem fora de combate.
  if(spell.itemCast&&typeof itemCastBlock==='function'){
    const ib=itemCastBlock(c,spell);if(ib)return ib}
  // 🕯️ ETAPA 5 — rituais: magia do livro do Conjurador de
  // Rituais SÓ sai como ritual; conjurar como ritual exige poder
  // (classe ritual, talento ou a própria magia do livro) e NÃO
  // acontece no meio do combate (+10 min de conjuração).
  if(spell.ritualOnly&&!opts.ritual)
    return{code:'ritual-only',reason:'<b>'+esc(spell.name)
      +'</b> veio do livro de rituais (Conjurador de Rituais) — '
      +'só pode ser conjurada <b>como ritual</b> (botão 🕯️ na '
      +'barra de ações), sem gastar espaço'};
  if(opts.ritual){
    if(!canRitualCast(c,spell))
      return{code:'ritual',reason:'<b>'+esc(c.name)+'</b> não '
        +'pode conjurar <b>'+esc(spell.name)+'</b> como ritual '
        +'(precisa da magia marcada como ritual e de classe com '
        +'Conjuração Ritual ou do talento Conjurador de Rituais)'};
    if(S.combat.active)
      return{code:'ritual-combat',reason:'ritual leva <b>+10 '
        +'min</b> de conjuração — não dá p/ conjurar <b>'
        +esc(spell.name)+'</b> como ritual no meio do combate'}}
  if(!S.combat.active)return null;
  const tk=findCharToken(c,opts.attackerTokenId);
  const entry=tk?combatEntryForToken(tk):null;
  const kind=spellActionKind(spell);
  if(!entry){
    if(actorRoleOf(opts)==='player')
      return{code:'initiative',reason:!tk
        ?'<b>'+esc(c.name)+'</b> não tem token nesta cena — pede p/ o '
          +'mestre colocar o token'
        :'combate ativo e <b>'+esc(c.name)
          +'</b> não está na iniciativa — pede p/ o mestre adicionar/rolar'};
    return null}
  const econ=entryEcon(entry);
  // ⏳ Ação preparada (D13): fora do turno, conjurar é permitido se
  // houver readied e a reação estiver livre — performCast consome a
  // reação e limpa o readied ao marcar a economia.
  const readiedCast=kind!=='reaction'&&!isTokenTurn(tk)
    &&!!econ.readied&&!econ.reactionUsed;
  if(kind!=='reaction'&&!isTokenTurn(tk)&&!readiedCast)
    return{code:'turn',reason:'não é o turno de <b>'+esc(c.name)
      +'</b> (é o de '+esc(turnNameNow())+') p/ conjurar '
      +esc(spell.name)+' ('+econKindLabel(kind)+')'};
  if(econKindUsed(econ,kind)&&!readiedCast)
    return{code:kind,reason:'<b>'+esc(c.name)+'</b> já usou a '
      +econKindLabel(kind)+' neste turno'};
  // Regra das 2 magias (D13): magia com espaço na ação bônus ⇒ na ação
  // só truque; e vice-versa. Truque na ação/bônus segue liberado.
  // Magia de reação fora do próprio turno não entra na regra (kind
  // 'reaction' não cai em nenhum dos dois ramos).
  if(kind==='action'&&spell.level>0&&econ.castBonusSpell)
    return{code:'two-spells',reason:'<b>'+esc(c.name)
      +'</b> já conjurou magia com espaço como <b>ação bônus</b> '
      +'neste turno — na ação, só <b>truque</b> (regra das 2 magias)'};
  // Exceção: Magia ACELERADA (Metamagia, 2 pontos) transforma a
  // magia de 1 ação em ação bônus — é a metamagia que paga pela
  // segunda magia com espaço no mesmo turno, então não cai na
  // regra das 2 magias. Magia de ação bônus NATURAL continua
  // travada (aí, na ação, só truque — e vice-versa).
  if(kind==='bonus'&&spell.level>0&&econ.castActionSpellLevel>0
     &&opts.metamagic!=='acelerada')
    return{code:'two-spells',reason:'<b>'+esc(c.name)
      +'</b> já conjurou magia com espaço (nível '
      +econ.castActionSpellLevel+') com a <b>ação</b> neste turno — '
      +'na ação bônus, só <b>truque</b> (regra das 2 magias)'};
  return null}
function makeDice(opts){opts=opts||{};
  const recorded=opts.recorded||[];
  const queue=opts.diceQueue?[...opts.diceQueue]:null;
  const die=sides=>{if(queue){let v=queue.length?Math.round(queue.shift()):1;
      if(!isFinite(v))v=1;return clamp(v,1,sides)}
    const v=rollDie(sides);recorded.push(v);return v};
  return{recorded,die,
    d20(mode,bonus){let rolls=[die(20)];
      if(mode==='adv'||mode==='dis')rolls.push(die(20));
      const pick=mode==='adv'?Math.max(...rolls)
        :mode==='dis'?Math.min(...rolls):rolls[0];
      return{rolls,pick,bonus,total:pick+bonus,mode:mode||'normal',
        crit:pick===20,fail:pick===1}}}}
function actorRoleOf(opts){return opts&&opts.actorRole?opts.actorRole
  :(isGM()?'gm':'player')}
function actorUserIdOf(opts){return (opts&&opts.actorUserId)
  ||(SESSION?SESSION.userId:null)}
function needsDamageApproval(opts){return actorRoleOf(opts)!=='gm'
  &&(!S.settings||S.settings.damageApproval!=='auto')}
function findCharToken(c,preferredId){const sc=scene();
  if(preferredId){const t=sc.tokens.find(x=>x.id===preferredId&&x.charId===c.id);
    if(t)return t}
  const sel=sc.tokens.find(x=>x.id===selId&&x.charId===c.id);
  return sel||sc.tokens.find(x=>x.charId===c.id)||null}
function currentTargetToken(opts){opts=opts||{};const sc=scene();
  if(opts.targetTokenId){const t=sc.tokens.find(x=>x.id===opts.targetTokenId);
    if(t)return t}
  const uidActor=actorUserIdOf(opts);
  return sc.tokens.find(t=>(t.targets||[]).includes(uidActor))||null}
function setUserTarget(tokenId){if(!SESSION)return;
  scene().tokens.forEach(t=>{t.targets=(t.targets||[])
    .filter(x=>x!==SESSION.userId)});
  const t=scene().tokens.find(x=>x.id===tokenId);
  if(t){t.targets=[...(t.targets||[]),SESSION.userId];
    if(typeof syncPlayerAction==='function')
      syncPlayerAction({type:'tokenTarget',sceneId:scene().id,tokenId:t.id,on:true})}
  save();draw();renderChars()}
// Alvo 🎯 é de UM uso (anim10, pedido do Nathan): a marca fica em
// token.targets como lista de userIds — cada usuário tem a sua, e o
// "atacante" aqui é o usuário que está agindo (actorUserIdOf). Quando
// um ataque/magia/multiataque RESOLVE de verdade contra um token,
// a marca DESTE usuário sobre ESSE token é removida: o próximo
// ataque volta a pedir alvo (mira) em vez de repetir no antigo.
// Bloqueio/cancelamento NÃO chama isto — a marca fica. Marcas de
// outros usuários e marcas sobre outros tokens não são tocadas.
function clearResolvedTargetMark(tokenIds,opts){opts=opts||{};
  const uidActor=actorUserIdOf(opts);
  if(!uidActor||!Array.isArray(tokenIds))return false;
  let changed=false;
  [...new Set(tokenIds.filter(Boolean))].forEach(id=>{
    S.scenes.forEach(sc=>{(sc.tokens||[]).forEach(t=>{
      if(t.id===id&&(t.targets||[]).includes(uidActor)){
        t.targets=t.targets.filter(x=>x!==uidActor);changed=true;
        if(!opts.fromRemote&&SESSION&&uidActor===SESSION.userId
           &&typeof syncPlayerAction==='function')
          syncPlayerAction({type:'tokenTarget',sceneId:sc.id,
            tokenId:t.id,on:false})}})})});
  return changed}
// Mede alcance + linha de visão entre atacante/conjurador e alvo marcado.
function reachInfo(c,rangeKind,rangeM,opts){opts=opts||{};
  const sc=scene(),attackerToken=findCharToken(c,opts.attackerTokenId);
  let targetToken=currentTargetToken(opts);
  if(rangeKind==='pessoal')targetToken=attackerToken;
  const info={attackerToken,targetToken,
    targetChar:targetToken?charOfToken(targetToken):null,
    distanceM:null,los:true,blocked:[],effectiveRangeM:rangeM,
    noTarget:!targetToken,noAttackerToken:!attackerToken};
  if(!targetToken||!attackerToken)return info;
  info.distanceM=tokenDistanceM(attackerToken,targetToken,sc.metersPer||1.5);
  const ca=tokenCenterOf(attackerToken),ct=tokenCenterOf(targetToken);
  info.los=hasLineOfSight(ca.x,ca.y,ct.x,ct.y,sc.walls||[]);
  const chk=checkReach({distanceM:info.distanceM,rangeM,rangeKind,
    metersPer:sc.metersPer||1.5,los:info.los});
  info.blocked=chk.blocked;info.effectiveRangeM=chk.effectiveRangeM;
  return info}
function blockedReasonsHtml(info,rangeKind){
  return info.blocked.map(b=>b==='range'
    ?'🚫 <b>Alvo a '+fmtM(info.distanceM)+' — alcance é '
      +(rangeKind==='toque'?'Toque ('+fmtM(info.effectiveRangeM)+')'
        :fmtM(info.effectiveRangeM))+'</b>'
    :'🚫 <b>Sem linha de visão</b> (parede ou porta fechada no caminho)')
    .join('<br>')}
// Bloqueio por alcance/visão/espaço: aviso no chat e na tela + botão de
// forçar (só o mestre clica; o jogador propõe, o mestre decide).
function blockedAction(c,title,reasonHtml,forcePayload,opts){
  const rec={id:uid(),...forcePayload,charId:c.id,
    actorRole:actorRoleOf(opts),actorUserId:actorUserIdOf(opts),
    secret:!!opts.secret};
  S.pendingForce=S.pendingForce||[];S.pendingForce.push(rec);
  const plain=reasonHtml.replace(/<[^>]+>/g,'');
  showToast(plain);
  actionChat(c.name,'⛔ <b>'+esc(title)+'</b> bloqueado!<br>'+reasonHtml
    +'<br><span class="small">O mestre pode forçar:</span> '
    +'<button class="chatbtn gm-chat-btn" data-chat-action="force" data-state-kind="force" data-state-id="'+rec.id+'">⚡ Forçar (mestre)</button>',
    opts);
  save();return{blocked:true,pendingForceId:rec.id,reason:plain}}
function createPendingDamage(o){const rec={id:uid(),kind:o.kind||'damage',
    amount:Math.max(0,Math.round(o.amount||0)),crit:!!o.crit,
    targetTokenId:o.targetToken?o.targetToken.id:null,
    targetCharId:o.targetChar?o.targetChar.id
      :(o.targetToken&&o.targetToken.charId)||null,
    targetName:o.targetChar?o.targetChar.name
      :(o.targetToken?o.targetToken.name:'Alvo'),
    attackerCharId:o.attackerChar?o.attackerChar.id:null,
    attackerName:o.attackerChar?o.attackerChar.name:'',
    attackerTokenId:o.attackerToken?o.attackerToken.id:null,
    source:o.source||'',dmgType:o.dmgType||'',groupId:o.groupId||null,
    sourceKind:o.sourceKind||'',melee:!!o.melee,
    attackTotal:(o.attackTotal===undefined?null:o.attackTotal),
    attackPick:(o.attackPick===undefined?null:o.attackPick),
    shieldOffer:o.shieldOffer||null,
    // ETAPA 5: Duelista Defensivo — calculado aqui no centro
    // (toda fonte de dano de ataque corpo a corpo passa por esta
    // função): só quando pode MUDAR o resultado do ataque.
    duelistOffer:o.duelistOffer!==undefined?o.duelistOffer
      :(o.melee&&o.kind!=='heal'
        ?duelistOfferFor(o.targetChar||null,
          o.targetToken||null,o.attackTotal,!!o.crit):null),
    // ETAPA 4 RODADA 2: Palavras Cortantes e Inspiração em
    // Combate (CA) calculadas no mesmo centro do Duelista.
    cuttingOffer:o.cuttingOffer!==undefined?o.cuttingOffer
      :(o.kind!=='heal'&&o.sourceKind==='weapon'
        ?cuttingOfferFor(o.targetChar||null,o.targetToken||null,
          o.attackTotal,!!o.crit,o.attackerChar||null):null),
    valorOffer:o.valorOffer!==undefined?o.valorOffer
      :(o.kind!=='heal'&&o.sourceKind==='weapon'
        ?valorOfferFor(o.targetChar||null,o.targetToken||null,
          o.attackTotal,!!o.crit):null),
    reactionOfferId:null,autoApplyAfterReaction:false,
    sceneId:scene().id,secret:!!o.secret};
  S.pendingDamage=S.pendingDamage||[];S.pendingDamage.push(rec);return rec}
function pendingButtonHtml(rec){
  // Escudo Arcano não é botão solto nem automático: vira janela
  // "Usar reação?" (maybeOfferShieldForPending) com Passar/timeout.
  const shieldNote=rec.shieldOffer
    ?'<span class="small">↩️ Dano pausado aguardando a decisão de '
      +'reação (Escudo Arcano) na janela/chat.</span><br>':'';
  const duelistNote=rec.duelistOffer&&!rec.shieldOffer
    ?'<span class="small">↩️ Dano pausado aguardando a decisão de '
      +'reação (Duelista Defensivo) na janela/chat.</span><br>':'';
  const cuttingNote=rec.cuttingOffer&&!rec.shieldOffer
    &&!rec.duelistOffer
    ?'<span class="small">↩️ Dano pausado aguardando a decisão de '
      +'reação (Palavras Cortantes) na janela/chat.</span><br>':'';
  const valorNote=rec.valorOffer&&!rec.shieldOffer
    &&!rec.duelistOffer&&!rec.cuttingOffer
    ?'<span class="small">↩️ Dano pausado aguardando a decisão '
      +'(Inspiração em Combate) na janela/chat.</span><br>':'';
  return shieldNote+duelistNote+cuttingNote+valorNote+'<button class="chatbtn gm-chat-btn" data-chat-action="apply-pending" data-state-kind="pending" data-state-id="'+rec.id+'">'
    +(rec.kind==='heal'?'💚 Aplicar cura':'🩸 Aplicar dano')+' ('+rec.amount+') em '
    +esc(rec.targetName)+'</button>'
    +'<button class="chatbtn gm-chat-btn" data-chat-action="reject-pending" data-state-kind="pending" data-state-id="'+rec.id+'">✕ Recusar</button>'
    +'<span class="small"> (aguardando o mestre confirmar)</span>'}
function applyPendingRecord(rec,opts){opts=opts||{};
  S.pendingDamage=(S.pendingDamage||[]).filter(x=>x.id!==rec.id);
  // Mestre aplicando na mão fecha a janela de reação deste dano.
  if(rec.reactionOfferId&&!opts.fromReactionResolution
     &&typeof cancelReactionOffer==='function')
    cancelReactionOffer(rec.reactionOfferId,
      'mestre aplicou o dano');
  let token=null;
  for(const sc of S.scenes){token=sc.tokens.find(t=>t.id===rec.targetTokenId);
    if(token)break}
  const c=rec.targetCharId?S.chars.find(x=>x.id===rec.targetCharId)
    :(token?charOfToken(token):null);
  const before=c?c.hp:(token?token.hp:null);
  if(rec.kind==='heal'){if(token)healToken(token,rec.amount,opts);
    else if(c)healChar(c,rec.amount,opts)}
  else{const dmgOpts={...opts,crit:rec.crit,dmgType:rec.dmgType,
      sourceKind:rec.sourceKind||'',source:rec.source||'',
      melee:!!rec.melee,
      attackTotal:rec.attackTotal,attackPick:rec.attackPick,
      attackerCharId:rec.attackerCharId,
      attackerToken:rec.attackerTokenId
        ?tokenByIdAnyScene(rec.attackerTokenId):null,
      targetToken:token};
    // Direto na ficha (damageToken copia opts e perderia as flags
    // de dano adiado p/ decisão de reação e o valor final).
    if(c)damageChar(c,rec.amount,dmgOpts);
    else if(token)damageToken(token,rec.amount,dmgOpts);
    rec.deferredReaction=dmgOpts._deferredReaction||null;
    rec.finalAmount=dmgOpts._finalAmount!==undefined
      ?dmgOpts._finalAmount:rec.amount}
  const after=c?c.hp:(token?token.hp:null);
  if(rec.deferredReaction){
    actionChat('Sistema','↩️ Dano de <b>'+rec.amount+'</b> em <b>'
      +esc(rec.targetName)+'</b> pausado aguardando a decisão de '
      +'reação na janela/chat — ainda não foi aplicado.',opts);
    save();renderChars();renderEditor();renderCombat();draw();
    return rec}
  let fiendNote='';
  if(rec.kind!=='heal'&&before>0&&after!==null&&after<=0
     &&rec.attackerCharId){
    const atk=S.chars.find(x=>x.id===rec.attackerCharId);
    if(atk&&classKeyOfChar(atk)==='bruxo'&&atk.subclass==='infero'
       &&atk.id!==(c&&c.id)){
      const temp=Math.max(0,modOf(atk.attrs.CAR))+atk.level;
      if(temp>(atk.hpTemp||0)){atk.hpTemp=temp;syncTokenHp(atk)}
      fiendNote='<br>🔥 <b>Bênção do Ínfero:</b> <b>'+esc(atk.name)
        +'</b> derrubou o alvo e fica com <b>'+atk.hpTemp
        +' PV temporário</b> (CAR + nível; não acumula).'}}
  actionChat('Sistema',(rec.kind==='heal'?'💚':'🩸')+' <b>'
    +(rec.finalAmount!==undefined?rec.finalAmount:rec.amount)+'</b> de '
    +(rec.kind==='heal'?'cura':'dano'+(rec.dmgType?' ('+esc(rec.dmgType)+')':''))
    +' aplicado em <b>'+esc(rec.targetName)+'</b>'
    +(rec.source?' — '+esc(rec.source):'')
    +(after!==null?'. '+hpPublicHtml(c,token,
      'PV: '+before+' → <b>'+after+'</b>'
      +(c?'/'+effectiveHpMax(c):'')):'')+'.'+fiendNote,opts);
  save();renderChars();renderEditor();renderCombat();draw();
  return rec}
function rejectPending(id){const rec=(S.pendingDamage||[]).find(x=>x.id===id);
  if(!rec)return false;
  S.pendingDamage=S.pendingDamage.filter(x=>x.id!==id);
  if(rec.reactionOfferId&&typeof cancelReactionOffer==='function')
    cancelReactionOffer(rec.reactionOfferId,
      'mestre recusou o dano');
  addChat('Sistema','✕ O mestre recusou aplicar '+rec.amount+' de '
    +(rec.kind==='heal'?'cura':'dano')+' em <b>'+esc(rec.targetName)+'</b>.');
  save();renderChat();return true}
function applyAllPending(groupId){
  const list=(S.pendingDamage||[]).filter(x=>x.groupId===groupId);
  list.forEach(rec=>applyPendingRecord(rec,{}));return list.length}

// ----- Efeitos persistentes: aplicar, encerrar, expirar, dano -----
function combatTurnCount(){return Math.round(+S.combat.turnCount||0)}
function turnsUntilNextTurnOf(tokenId){
  const list=S.combat.list||[];if(!list.length||!tokenId)return null;
  const idx=list.findIndex(x=>x.tokenId===tokenId);
  if(idx<0)return null;
  const cur=((S.combat.turn%list.length)+list.length)%list.length;
  const d=(idx-cur+list.length)%list.length;
  return d===0?list.length:d} // próximo turno dele (não o atual)
function expiryForEffect(spec,casterToken,targetToken,duration){
  const dur=duration||{rounds:null,manual:true,label:''};
  if(!S.combat.active||!(S.combat.list||[]).length){
    return{expiresAtTurnCount:null,expiresPhase:null,
      manualDuration:!dur.instant,
      expiryLabel:dur.instant?'':'sem iniciativa: duração '+dur.label
        +' — encerre manualmente no efeito da ficha'}}
  const T=combatTurnCount(),n=S.combat.list.length;
  const mk=(actorToken,phase,label)=>{
    const d=actorToken?turnsUntilNextTurnOf(actorToken.id):null;
    if(d===null)return{expiresAtTurnCount:T+(dur.rounds||1)*n,
      expiresPhase:'start',manualDuration:false,expiryLabel:label};
    return{expiresAtTurnCount:T+d,expiresPhase:phase,
      manualDuration:false,expiryLabel:label}};
  if(spec&&spec.expiry==='endNextTurnCaster')
    return mk(casterToken,'end','até o fim do próximo turno do conjurador');
  if(spec&&spec.expiry==='startNextTurnCaster')
    return mk(casterToken,'start','até o início do próximo turno do conjurador');
  if(spec&&spec.expiry==='endNextTurnTarget')
    return mk(targetToken,'end','até o fim do próximo turno do alvo');
  if(dur.rounds)
    return{expiresAtTurnCount:T+dur.rounds*n,expiresPhase:'start',
      manualDuration:false,
      expiryLabel:dur.label+' ('+dur.rounds+' rodada(s) em combate)'};
  return{expiresAtTurnCount:null,expiresPhase:null,manualDuration:true,
    expiryLabel:'duração '+dur.label+' — encerre manualmente no efeito'}}
function allActiveEffects(){
  const out=[],seen=new Set();
  const push=(e,owner)=>{if(e&&!seen.has(e.id)){seen.add(e.id);
    out.push({effect:e,...owner})}};
  S.chars.forEach(c=>effectsOfChar(c).forEach(e=>push(e,{char:c})));
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>
    (t.activeEffects||[]).forEach(e=>push(e,{token:t,scene:sc}))));
  return out}
function effectTargetName(e){
  const c=e.targetCharId?S.chars.find(x=>x.id===e.targetCharId):null;
  if(c)return c.name;
  const t=e.targetTokenId?tokenByIdAnyScene(e.targetTokenId):null;
  return t?t.name:'alvo'}
function gainTempHp(c,amount,sourceName){
  amount=Math.max(0,Math.round(+amount||0));
  if(!c||amount<=0)return{changed:false,note:''};
  const before=Math.max(0,+c.hpTemp||0);
  if(amount<=before)return{changed:false,
    note:'PV temporário não acumula: mantém '+before+' (maior que '+amount+').'};
  c.hpTemp=amount;syncTokenHp(c);
  return{changed:true,note:'+'+amount+' PV temporário'
    +(sourceName?' ('+sourceName+')':'')+' (não acumula).'}}
function gainTempHpToken(t,amount,sourceName){
  const c=charOfToken(t);
  if(c)return gainTempHp(c,amount,sourceName);
  amount=Math.max(0,Math.round(+amount||0));
  const before=Math.max(0,+t.hpTemp||0);
  if(amount<=before)return{changed:false,
    note:'PV temporário não acumula: mantém '+before+'.'};
  t.hpTemp=amount;
  return{changed:true,note:'+'+amount+' PV temporário.'}}
let endingEffectGuard=0;
function endActiveEffect(effect,reason,opts){opts=opts||{};
  if(!effect)return false;
  let removed=false,ownerChar=null,ownerToken=null;
  S.chars.forEach(c=>{const before=effectsOfChar(c).length;
    c.activeEffects=effectsOfChar(c).filter(x=>x.id!==effect.id);
    if(c.activeEffects.length<before){removed=true;ownerChar=c}});
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
    const before=(t.activeEffects||[]).length;
    t.activeEffects=(t.activeEffects||[]).filter(x=>x.id!==effect.id);
    if(t.activeEffects.length<before){removed=true;ownerToken=t}}));
  if(effect.areaId)S.scenes.forEach(sc=>{
    const before=(sc.spellAreas||[]).length;
    sc.spellAreas=(sc.spellAreas||[]).filter(a=>a.id!==effect.areaId);
    if(sc.spellAreas.length<before)removed=true});
  if(!removed)return false;
  const targetChar=ownerChar||(effect.targetCharId
    ?S.chars.find(x=>x.id===effect.targetCharId):null);
  const targetToken=ownerToken||(effect.targetTokenId
    ?tokenByIdAnyScene(effect.targetTokenId):null);
  const conds=[...(effect.condition?[effect.condition]:[]),
    ...(effect.conditions||[])];
  if(conds.length&&!effect.conditionWasPresent){
    const stillProvided=allActiveEffects().some(({effect:x})=>
      x.targetCharId===effect.targetCharId
      &&conds.some(k=>x.condition===k||(x.conditions||[]).includes(k)));
    if(!stillProvided){
      endingEffectGuard++;
      try{if(targetChar)removeCharConditions(targetChar,conds,
          {fromEffect:true});
        else if(targetToken)targetToken.conditions=
          tokenConds(targetToken).filter(k=>!conds.includes(k))}
      finally{endingEffectGuard--}}}
  if(effect.aidHp>0&&targetChar){
    targetChar.hp=clampHpValue(targetChar,targetChar.hp);syncTokenHp(targetChar)}
  if(!opts.keepTemp&&(effect.agathysAmount>0||effect.tempHpAmount>0)){
    const granted=Math.max(effect.agathysAmount||0,effect.tempHpAmount||0);
    if(targetChar&&targetChar.hpTemp>0){
      targetChar.hpTemp=Math.max(0,targetChar.hpTemp-granted);
      syncTokenHp(targetChar)}
    else if(targetToken&&targetToken.hpTemp>0)
      targetToken.hpTemp=Math.max(0,targetToken.hpTemp-granted)}
  if(effect.flySpeedM>0){
    // Voo acabou: sem outro efeito de voo, a altitude zera (desce).
    const stillFly=allActiveEffects().some(({effect:x})=>
      (x.targetCharId===effect.targetCharId
        ||x.targetTokenId===effect.targetTokenId)&&x.flySpeedM>0);
    const flyTok=targetToken||(targetChar?findCharToken(targetChar):null);
    if(!stillFly&&flyTok&&tokenAltitudeM(flyTok)>0){
      setTokenAltitude(flyTok,0);
      if(!opts.silent)actionChat('Sistema','🪽 <b>'+esc(flyTok.name)
        +'</b> perdeu o voo e desceu para o chão (+0 m).',opts)}}
  if(effect.darkvisionM>0&&targetChar){
    const still=allActiveEffects().some(({effect:x})=>
      x.targetCharId===targetChar.id&&x.darkvisionM>0);
    if(!still&&targetChar.darkvisionM===effect.darkvisionM){
      targetChar.darkvisionM=0;
      S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
        if(t.charId===targetChar.id)t.darkvisionM=0}));
      invalidateVision()}}
  // ETAPA 4: ganchos de fim de efeito das subclasses.
  if(effect.key==='furia'&&targetChar){
    // 😵 Frenesi (Berserker): a fúria frenética cobra 1 nível de
    // exaustão quando acaba (qualquer caminho de encerramento).
    if(effect.frenzy){
      targetChar.exhaustion=clampExhaustion(
        (targetChar.exhaustion||0)+1);
      if(!opts.silent)actionChat(targetChar.name,'😵 <b>Frenesi</b>: '
        +'a fúria frenética de <b>'+esc(targetChar.name)+'</b> '
        +'acabou — <b>+1 nível de exaustão</b> (agora '
        +targetChar.exhaustion+').',opts)}
    // 🧠 Fúria Irracional: o que estava suspenso volta, se a
    // duração ainda não tiver acabado.
    if(Array.isArray(targetChar.mindlessSuspended)
       &&targetChar.mindlessSuspended.length){
      const susp=targetChar.mindlessSuspended;
      targetChar.mindlessSuspended=[];
      const T=combatTurnCount();let voltou=0;
      susp.forEach(sv=>{
        if(sv.plain){addCharConditions(targetChar,sv.plain);
          voltou++;return}
        if(sv.expiresAtTurnCount!==null
           &&sv.expiresAtTurnCount!==undefined
           &&sv.expiresAtTurnCount<T)return;
        const caster=sv.casterCharId
          ?S.chars.find(x=>x.id===sv.casterCharId):targetChar;
        if(caster){applyActiveEffect(targetChar,
          findCharToken(targetChar),sv);voltou++}});
      if(voltou&&!opts.silent)actionChat(targetChar.name,
        '🧠 <b>Fúria Irracional</b> acabou: o efeito suspenso '
        +'volta em <b>'+esc(targetChar.name)+'</b>.',opts)}}
  if(effect.key==='lancado-inferno'&&(targetChar||targetToken)){
    // 🔥 Lançar no Inferno: a criatura VOLTA e sofre 10d10 de
    // dano psíquico (demônios/ínferos são imunes — tipo 'demônio').
    const tipo=targetChar?compendiumTypeOf(targetChar)
      :(targetToken?String(targetToken.type||'').toLowerCase():'');
    if(!/dem[oô]nio|[ií]nfero|diabo/.test(tipo)){
      const dice=makeDice(opts);
      const d=dice.rollFormula('10d10');
      const nome=targetChar?targetChar.name:targetToken.name;
      if(!opts.silent)actionChat('Sistema','🔥 <b>'+esc(nome)
        +'</b> retorna do Inferno e sofre <b>'+d.total
        +'</b> de dano psíquico (10d10) de <b>Lançar no '
        +'Inferno</b>.',opts);
      const tk=targetToken
        ||(targetChar?findCharToken(targetChar):null);
      if(tk)damageChar(tk,d.total,'psíquico',
        {sourceName:'Lançar no Inferno',sourceKind:'spell',
         attackerCharId:effect.casterCharId,noRetaliation:true,
         ...opts})}}
  if(!opts.silent)
    actionChat('Sistema',(effect.icon||'✨')+' Efeito <b>'
      +esc(effect.name)+'</b> em <b>'+esc(effectTargetName(effect))
      +'</b> encerrou'+(reason?' ('+esc(reason)+')':'')+'.',opts);
  save();invalidateVision();
  return true}
function endEffectsWhere(pred,reason,opts){
  const list=allActiveEffects().filter(({effect})=>pred(effect));
  list.forEach(({effect})=>endActiveEffect(effect,reason,opts));
  // áreas sem efeito-espelho (ex.: Escuridão antiga)
  let areas=0;
  S.scenes.forEach(sc=>{const before=(sc.spellAreas||[]).length;
    sc.spellAreas=(sc.spellAreas||[]).filter(a=>!pred(a,true));
    areas+=before-sc.spellAreas.length});
  if(areas&&!(opts&&opts.silent))
    actionChat('Sistema','🌑 Área de magia encerrou'
      +(reason?' ('+esc(reason)+')':'')+'.',opts||{});
  return list.length+areas}
function endConcentrationEffects(caster,reason,opts){
  if(!caster)return 0;
  return endEffectsWhere(e=>e.concentration
    &&e.casterCharId===caster.id,reason||'concentração encerrada',opts)}
// Item 11: encerrar UMA área persistente direto (Fome de Hadar,
// Escuridão, Teia, Nuvem de Adagas...) — pelo conjurador dono da área
// ou pelo mestre, em 1 clique. Tira a área do mapa, o efeito-espelho
// da ficha do conjurador, as condições temporárias que a área criou
// e limpa a concentração se era a última dele. Sem isso, uma área
// cujo espelho sumiu (mesa antiga, efeito expirado antes da área)
// ficava IMPOSSÍVEL de remover pela interface.
function endSpellAreaById(areaId,opts){opts=opts||{};
  return optimisticWrap(()=>{
  let area=null,areaScene=null;
  S.scenes.forEach(sc=>(sc.spellAreas||[]).forEach(a=>{
    if(a.id===areaId){area=a;areaScene=sc}}));
  if(!area)return null;
  if(!opts.fromRemote){
    const mine=!!(SESSION&&SESSION.charId
      &&area.casterCharId===SESSION.charId);
    if(!isGM()&&!mine){showToast('🌑 Só o conjurador ou o mestre '
      +'encerra esta área.');return null}}
  const caster=area.casterCharId
    ?S.chars.find(x=>x.id===area.casterCharId):null;
  const mirror=allActiveEffects()
    .find(({effect})=>effect.areaId===area.id);
  if(mirror)endActiveEffect(mirror.effect,'área encerrada',
    {silent:true});
  allActiveEffects().filter(({effect})=>effect.key
    &&effect.key.indexOf('area-'+area.id+'-')===0)
    .forEach(({effect})=>endActiveEffect(effect,'área encerrada',
      {silent:true}));
  areaScene.spellAreas=areaScene.spellAreas
    .filter(a=>a.id!==area.id);
  if(area.concentration&&caster
     &&caster.concentratingOn===area.name
     &&!allActiveEffects().some(({effect})=>effect.concentration
        &&effect.casterCharId===caster.id)
     &&!S.scenes.some(sc=>(sc.spellAreas||[]).some(a=>a.concentration
        &&a.casterCharId===caster.id))){
    caster.concentratingOn='';syncConcentrationCondition(caster)}
  const actorName=opts.actorName
    ||(isGM()?'Mestre':(SESSION?SESSION.name:''));
  actionChat('Sistema','🌑 <b>'+esc(actorName||'Alguém')
    +'</b> encerrou <b>'+esc(area.name)+'</b> — a área sumiu do mapa.',
    opts);
  save();invalidateVision();renderChars();renderEditor();draw();
  renderActiveAreas();
  if(!opts.fromRemote&&area.casterCharId)
    sendCharAction({kind:'endArea',charId:area.casterCharId,
      areaId,rolls:[]});
  return{ended:true}})}
// Lista de áreas ativas da cena (aba Cena, só mestre): cada área com
// botão de encerrar — o caminho de 1 clique p/ tirar Fome de Hadar
// e similares do mapa mesmo sem abrir ficha nenhuma.
function renderActiveAreas(){const el=$('#activeAreas');if(!el)return;
  if(!isGM()||viewAsPlayer){el.innerHTML='';return}
  const sc=scene();const areas=sc?(sc.spellAreas||[]):[];
  el.innerHTML='<h3 style="font-size:14px;margin:14px 0 4px">🌑 Áreas '
    +'de magia ativas nesta cena ('+areas.length+')</h3>'
    +(areas.length?areas.map(a=>'<div class="row" style="gap:8px;'
      +'align-items:center;margin:4px 0"><span>'+(a.icon||'✨')
      +' <b>'+esc(a.name)+'</b> <span class="small">de '
      +esc(a.casterName||'?')
      +(a.concentration?' · 🧠 concentração':'')
      +' · '+esc(a.durationLabel||'')+'</span></span>'
      +'<button class="mini" data-area-end="'+a.id+'" '
      +'title="Encerrar esta área agora: some do mapa, param os '
      +'danos/gatilhos dela e sai da ficha do conjurador">✕ Encerrar'
      +'</button></div>').join('')
      :'<p class="small">Nenhuma área ativa. Fome de Hadar, Escuridão, '
      +'Teia, Nuvem de Adagas e outras áreas persistentes aparecem '
      +'aqui com botão de encerrar.</p>');
  el.querySelectorAll('[data-area-end]').forEach(b=>
    b.onclick=()=>endSpellAreaById(b.dataset.areaEnd,{}))}
function applyActiveEffect(targetChar,targetToken,data,opts){opts=opts||{};
  const effect=sanitizeActiveEffect({...data,
    targetCharId:targetChar?targetChar.id:(data.targetCharId||null),
    targetTokenId:targetToken?targetToken.id:(data.targetTokenId||null)});
  // Mesmo efeito do mesmo conjurador no mesmo alvo: renova, não empilha.
  allActiveEffects().filter(({effect:x})=>
    x.key&&x.key===effect.key&&x.casterCharId===effect.casterCharId
    &&x.targetCharId===effect.targetCharId
    &&x.targetTokenId===effect.targetTokenId)
    .forEach(({effect:x})=>endActiveEffect(x,'renovado',
      {silent:true,keepTemp:true}));
  const conds=[...(effect.condition?[effect.condition]:[]),
    ...(effect.conditions||[])];
  const currentConds=targetChar?(targetChar.conditions||[])
    :tokenConds(targetToken);
  effect.conditionWasPresent=conds.length>0
    &&conds.every(k=>currentConds.includes(k));
  if(targetChar){targetChar.activeEffects=[...effectsOfChar(targetChar),effect]}
  else if(targetToken){targetToken.activeEffects=
    [...(targetToken.activeEffects||[]),effect]}
  else return null;
  if(conds.length){
    if(targetChar)addCharConditions(targetChar,conds);
    else if(targetToken)conds.forEach(k=>{
      if(!tokenConds(targetToken).includes(k))
        targetToken.conditions=[...tokenConds(targetToken),k]})}
  if(effect.aidHp>0&&targetChar){
    targetChar.hp=clampHpValue(targetChar,targetChar.hp+effect.aidHp);
    syncTokenHp(targetChar)}
  // Efeito que dá voo (Voo, Forma Gasosa, Levitação…): se o token
  // está no chão, sobe p/ a altitude inicial sugerida de +9 m —
  // o mestre/jogador ajusta no HUD ou na barra de ações.
  if(effect.flySpeedM>0){
    const flyTok=targetToken||(targetChar?findCharToken(targetChar):null);
    if(flyTok&&tokenAltitudeM(flyTok)===0){
      setTokenAltitude(flyTok,9);
      if(!opts.silent)actionChat('Sistema','🪽 <b>'+esc(flyTok.name)
        +'</b> ganhou voo e subiu para <b>+9 m</b> (ajuste a altitude '
        +'no token quando quiser).',opts)}}
  if(effect.darkvisionM>0&&targetChar
     &&effect.darkvisionM>(targetChar.darkvisionM||0)){
    targetChar.darkvisionM=effect.darkvisionM;
    S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
      if(t.charId===targetChar.id)t.darkvisionM=effect.darkvisionM}));
    invalidateVision()}
  save();
  return effect}
function addSpellArea(sc,data){
  const area=sanitizeSpellArea(data);
  sc.spellAreas=[...(sc.spellAreas||[]),area];
  invalidateVision();save();renderActiveAreas();
  return area}
// --- Áreas que bloqueiam visão (Escuridão/Névoa/Fome de Hadar) ---
function pointInSpellArea(x,y,area,metersPer){
  const mp=metersPer||1.5;
  if(area.shape==='cubo'){
    const half=(area.sizeM||0)/2;
    return Math.abs(x-area.x)*mp<=half+1e-9
      &&Math.abs(y-area.y)*mp<=half+1e-9}
  return Math.hypot(x-area.x,y-area.y)*mp<=(area.radiusM||0)+1e-9}
function areasAtPoint(sc,x,y,kinds){
  return (sc.spellAreas||[]).filter(a=>
    (!kinds||kinds.includes(a.kind))
    &&pointInSpellArea(x,y,a,sc.metersPer||1.5))}
function tokenInAreaKind(t,kinds,sc){
  if(!t)return false;sc=sc||scene();
  const c=tokenCenterOf(t);
  return areasAtPoint(sc,c.x,c.y,kinds).length>0}
function segmentCrossesSpellArea(ax,ay,bx,by,area,metersPer){
  const mp=metersPer||1.5;
  if(pointInSpellArea(ax,ay,area,mp)||pointInSpellArea(bx,by,area,mp))
    return true;
  if(area.shape==='cubo'){
    for(let i=1;i<20;i++){const u=i/20;
      if(pointInSpellArea(ax+(bx-ax)*u,ay+(by-ay)*u,area,mp))return true}
    return false}
  const d=distPointSegment(area.x,area.y,ax,ay,bx,by)*mp;
  return d<(area.radiusM||0)-1e-9}
function sightTraitsOf(c){
  const txt=normFxName(c?((c.traits||'')+' '+(c.inventory||'')):'');
  return{devil:txt.includes('visao diabolica')||txt.includes('devil'),
    blindsight:txt.includes('percepcao as cegas')
      ||txt.includes('blindsight')||txt.includes('sentido as cegas'),
    truesight:txt.includes('visao verdadeira')||txt.includes('truesight')}}
function canSeeThroughAreaKind(c,kind){
  const t=sightTraitsOf(c);
  if(kind==='darkness')return t.devil||t.blindsight||t.truesight;
  if(kind==='fog')return t.blindsight||t.truesight;
  return true}
// Fatores de vantagem/desvantagem por escuridão mágica/névoa entre dois
// tokens. Quem está dentro (ou atrás) sem sentido especial não enxerga o
// outro: atacante cego = desvantagem; alvo que não vê o atacante =
// vantagem p/ o atacante. Os dois juntos se anulam (regra do atacante
// invisível/não visto), com a nota explicando.
function darknessAttackFactors(atkToken,tgtToken,atkChar,tgtChar,sc){
  sc=sc||scene();
  const out={adv:[],dis:[],atkBlind:false,tgtBlind:false};
  if(!atkToken||!tgtToken)return out;
  const ca=tokenCenterOf(atkToken),ct=tokenCenterOf(tgtToken);
  const kinds=['darkness','fog'];
  const blocking=(sc.spellAreas||[]).filter(a=>kinds.includes(a.kind)
    &&segmentCrossesSpellArea(ca.x,ca.y,ct.x,ct.y,a,sc.metersPer||1.5));
  if(!blocking.length)return out;
  const atkSees=blocking.every(a=>canSeeThroughAreaKind(atkChar,a.kind));
  const tgtSees=blocking.every(a=>canSeeThroughAreaKind(tgtChar,a.kind));
  const label=blocking.some(a=>a.kind==='darkness')
    ?'escuridão mágica':'névoa densa';
  out.atkBlind=!atkSees;out.tgtBlind=!tgtSees;
  if(!atkSees)out.dis.push('atacante não enxerga o alvo ('+label
    +'; visão no escuro comum não atravessa)');
  if(!tgtSees)out.adv.push('alvo não enxerga o atacante ('+label+')');
  return out}

// Regras de area persistente por magia. castDamage:false = o dano NAO
// acontece na conjuracao, so nos ganchos (inicio/fim do turno, entrar).
// obscure: 'darkness' cega (visao no escuro nao atravessa), 'fog' obscurece.
// difficult: terreno dificil (custo de movimento dobrado dentro).
const SPELL_AREA_RULES={
 'escuridao':{kind:'darkness',obscure:'darkness',castDamage:false},
 'fome de hadar':{kind:'darkness',obscure:'darkness',difficult:true,
   castDamage:false,
   start:{formula:'2d6',type:'gélido'},
   end:{formula:'2d6',type:'ácido',save:'DES',half:false}},
 'nevoa obscurecente':{kind:'fog',obscure:'fog',castDamage:false},
 'teia':{kind:'web',difficult:true,castDamage:false,castSaveCondition:true,
   enterCondition:{condition:'contido',save:'DES'}},
 'silencio':{kind:'silence',castDamage:false},
 'crescimento de espinhos':{kind:'spikes',difficult:true,castDamage:false,
   move:{formula:'1d4',type:'perfurante'}},
 'graxa':{kind:'grease',difficult:true,castDamage:false,
   castSaveCondition:true,
   enterCondition:{condition:'caido',save:'DES'}},
 'enredar':{kind:'generic',difficult:true,castDamage:false,
   castSaveCondition:true,
   enterCondition:{condition:'contido',save:'FOR'}},
 'espiritos guardioes':{kind:'aura',difficult:true,followCaster:true,upcastDice:1,
   excludeCaster:true,castDamage:false,
   start:{formula:'3d8',type:'radiante',save:'SAB',half:true},
   enter:{formula:'3d8',type:'radiante',save:'SAB',half:true}},
 'nuvem de adagas':{kind:'blades',castDamage:false,upcastDice:2,
   start:{formula:'4d4',type:'cortante'},
   enter:{formula:'4d4',type:'cortante'}},
 'esfera flamejante':{kind:'fire',castDamage:false,upcastDice:1,
   end:{formula:'2d6',type:'fogo',save:'DES',half:true}},
 'nevoa fetida':{kind:'cloud',obscure:'fog',castDamage:false,
   startCondition:{condition:'incapacitado',save:'CON',oneTurn:true}},
 'tempestade de granizo':{kind:'storm',difficult:true,castDamage:false},
 'tentaculos negros de evard':{kind:'hazard',difficult:true,
   castDamage:false,
   start:{formula:'3d6',type:'contundente',save:'DES',half:true,
     condition:'contido'},
   endRepeatSave:'DES'},
 'muralha de fogo':{kind:'fire',castDamage:false,shape:'cubo',sizeM:9,upcastDice:1,
   start:{formula:'5d8',type:'fogo',save:'DES',half:true},
   enter:{formula:'5d8',type:'fogo',save:'DES',half:true}},
 'barreira de laminas':{kind:'blades',castDamage:false,shape:'cubo',sizeM:9,
   start:{formula:'6d10',type:'cortante',save:'DES',half:true},
   enter:{formula:'6d10',type:'cortante',save:'DES',half:true}},
 'nevoa mortal':{kind:'cloud',obscure:'fog',castDamage:false,
   start:{formula:'5d8',type:'veneno',save:'CON',half:true}},
 'praga de insetos':{kind:'insects',obscure:'fog',difficult:true,
   castDamage:false,
   start:{formula:'4d10',type:'perfurante',save:'CON',half:true},
   enter:{formula:'4d10',type:'perfurante',save:'CON',half:true}},
 'nuvem incendiaria':{kind:'cloud',obscure:'fog',castDamage:false,
   start:{formula:'10d8',type:'fogo',save:'DES',half:true}},
 'muralha de espinhos':{kind:'spikes',difficult:true,castDamage:false,shape:'cubo',sizeM:9,
   enter:{formula:'7d8',type:'perfurante',save:'DES',half:true},
   move:{formula:'1d8',type:'perfurante'}},
 'muralha de gelo':{kind:'wall',castDamage:false,shape:'cubo',sizeM:9,
   enter:{formula:'5d6',type:'gélido',save:'DES',half:true}},
 'muralha de forca':{kind:'wall',castDamage:false,shape:'cubo',sizeM:9},
 'muralha de pedra':{kind:'wall',castDamage:false,shape:'cubo',sizeM:9},
 'muralha prismatica':{kind:'wall',castDamage:false,shape:'cubo',sizeM:9},
 'muralha de vento':{kind:'wall',castDamage:true,shape:'cubo',sizeM:9},
 'terremoto':{kind:'hazard',difficult:true,castDamage:false,
   startCondition:{condition:'caido',save:'DES'}},
 'tsunami':{kind:'hazard',difficult:true,castDamage:false,shape:'cubo',sizeM:15,
   start:{formula:'6d10',type:'contundente',save:'FOR',half:true}},
 'tempestade da vinganca':{kind:'storm',obscure:'fog',difficult:true,
   castDamage:false,
   start:{formula:'2d6',type:'ácido',save:'DES',half:true}},
 'gravidade reversa':{kind:'hazard',castDamage:false,
   startCondition:{condition:'caido',save:'DES'}},
 'zona da verdade':{kind:'aura',castDamage:false,castSaveCondition:true},
 'circulo magico':{kind:'aura',castDamage:false,shape:'circulo',sizeM:3},
 'consagrar':{kind:'aura',castDamage:false,shape:'circulo',sizeM:18},
 'proibicao':{kind:'aura',castDamage:false,shape:'circulo',sizeM:12,
   enter:{formula:'5d10',type:'radiante',save:'CAR',half:false}},
 'campo antimagia':{kind:'aura',castDamage:false,shape:'circulo',sizeM:3,followCaster:true},
 'simbolo':{kind:'hazard',castDamage:false,shape:'circulo',sizeM:3,
   enterCondition:{condition:'amedrontado',save:'SAB'}},
 'guardas e protecoes':{kind:'hazard',castDamage:false,shape:'cubo',sizeM:9},
 'crescer plantas':{kind:'spikes',difficult:true,castDamage:false},
 'casca antivida':{kind:'aura',castDamage:false,shape:'circulo',sizeM:3,followCaster:true},
 'cabana de leomund':{kind:'aura',castDamage:false,shape:'circulo',sizeM:3},
 'santuario particular de mordenkainen':{kind:'aura',castDamage:false},
 'mansao magnifica de mordenkainen':{kind:'aura',castDamage:false},
 'terreno alucinatorio':{kind:'generic',castDamage:false},
 'miragem arcana':{kind:'generic',castDamage:false},
 'controlar agua':{kind:'hazard',difficult:true,castDamage:false},
 'bracos de hadar':{kind:'hazard',castDamage:true,shape:'circulo',sizeM:3},
 'raio lunar':{kind:'aura',castDamage:false,shape:'circulo',sizeM:1.5,
   upcastDice:1,
   start:{formula:'2d10',type:'radiante',save:'CON',half:true},
   enter:{formula:'2d10',type:'radiante',save:'CON',half:true}},
 'cordao de flechas':{kind:'hazard',castDamage:false,shape:'circulo',
   sizeM:9,enter:{formula:'1d6',type:'perfurante',save:'DES',half:true}},
 'alarme':{kind:'aura',castDamage:false,shape:'cubo',sizeM:6},
 'acalmar emocoes':{kind:'aura',castDamage:false,shape:'circulo',
   sizeM:6,castSaveCondition:true},
 'lufada de vento':{kind:'hazard',difficult:true,castDamage:true},
 'mover terra':{kind:'hazard',difficult:true,castDamage:false},
};
function scaleAreaFormula(formula,spell,slotLevel,rule){
  if(!formula||!rule||!rule.upcastDice)return formula;
  const extra=Math.max(0,(slotLevel||spell.level)-spell.level)
    *rule.upcastDice;
  if(!extra)return formula;
  const m=String(formula).match(/^(\d+)d(\d+)(.*)$/);
  if(!m)return formula;
  return (+m[1]+extra)+'d'+m[2]+m[3]}
function areaRuleFor(spell){
  return SPELL_AREA_RULES[normFxName(spell&&spell.name)]||null}
function areaObscureKind(a){
  return a.obscure||(a.kind==='darkness'?'darkness'
    :a.kind==='fog'?'fog':'')}
// Token cego/obscurecido POR ESTAR na area (some ao sair; nao e condicao).
function tokenBlindedByArea(t,sc){
  if(!t)return null;sc=sc||scene();
  const c=charOfToken(t),center=tokenCenterOf(t);
  for(const a of sc.spellAreas||[]){
    const ob=areaObscureKind(a);if(!ob)continue;
    if(!pointInSpellArea(center.x,center.y,a,sc.metersPer||1.5))continue;
    if(canSeeThroughAreaKind(c,ob))continue;
    return a}
  return null}
function tokenInDifficultArea(t,sc){
  if(!t)return null;sc=sc||scene();
  const c=charOfToken(t);
  if(effectsOfToken(t).some(e=>e.ignoreDifficult))return null;
  const center=tokenCenterOf(t);
  return (sc.spellAreas||[]).find(a=>a.difficult
    &&pointInSpellArea(center.x,center.y,a,sc.metersPer||1.5))||null}
// Custo de movimento de um trecho: dobra na parte dentro de terreno dificil.
function moveCostMultiplier(t,fromX,fromY,toX,toY,sc){
  sc=sc||scene();
  if(effectsOfToken(t).some(e=>e.ignoreDifficult))return 1;
  const areas=(sc.spellAreas||[]).filter(a=>a.difficult);
  if(!areas.length)return 1;
  const size=(t.size||1)/2,mp=sc.metersPer||1.5;
  let inside=0;const N=10;
  for(let i=1;i<=N;i++){const u=i/N;
    const x=fromX+size+(toX-fromX)*u,y=fromY+size+(toY-fromY)*u;
    if(areas.some(a=>pointInSpellArea(x,y,a,mp)))inside++}
  return 1+inside/N}
function areaHookSpec(area,when){
  const pre=when==='start'?'start':when==='end'?'end':'enter';
  if(!area[pre+'Formula'])return null;
  return{formula:area[pre+'Formula'],type:area[pre+'Type'],
    save:area[pre+'SaveAttr'],half:area[pre+'Half']}}
// Aplica dano/condicao de area num token (inicio/fim do turno ou entrar).
function applyAreaHook(area,token,when,opts){opts=opts||{};
  const sc=scene();
  if(area.excludeCaster&&token.charId
     &&token.charId===area.casterCharId)return false;
  const center=tokenCenterOf(token);
  if(!pointInSpellArea(center.x,center.y,area,sc.metersPer||1.5))
    return false;
  const c=charOfToken(token);
  const dice=makeDice(opts);
  const whenLabel=when==='start'?'começa o turno dentro de'
    :when==='end'?'termina o turno dentro de':'entrou em';
  let acted=false;
  const spec=areaHookSpec(area,when);
  if(spec){
    acted=true;
    const roll=rollDiceFormula(spec.formula,{dieFn:dice.die});
    let amount=roll.total,saveNote='';
    if(spec.save){
      const sr=saveRollForTarget(c,token,spec.save,dice);
      const passed=!sr.autoFail&&sr.roll.total>=(area.dc||10);
      amount=passed?(spec.half?Math.floor(roll.total/2):0):roll.total;
      saveNote=saveLineHtml(spec.save,sr,area.dc||10,passed,amount,
        spec.half,roll.total)}
    actionChat('Sistema',(area.icon||'✨')+' <b>'+esc(token.name)
      +'</b> '+whenLabel+' <b>'+esc(area.name)+'</b>: '
      +esc(spec.formula)+' = <b>'+roll.total+'</b>'
      +(spec.type?' '+esc(spec.type):'')+saveNote
      +(amount>0?' — sofre <b>'+amount+'</b>.':' — sem dano.'),opts);
    if(amount>0)damageToken(token,amount,
      {...opts,dmgType:spec.type,sourceKind:'spell',
       source:area.name,attackerCharId:area.casterCharId})}
  // Condicao de area (ex.: Nevoa Fetida incapacita, Graxa derruba ao entrar)
  const rule=SPELL_AREA_RULES[normFxName(area.sourceSpell||area.name)]||{};
  const condSpec=when==='start'?rule.startCondition
    :when==='enter'?rule.enterCondition:null;
  if(condSpec&&condSpec.condition){
    acted=true;
    const sr=saveRollForTarget(c,token,condSpec.save||'DES',dice);
    const passed=!sr.autoFail&&sr.roll.total>=(area.dc||10);
    actionChat('Sistema',(area.icon||'✨')+' <b>'+esc(token.name)
      +'</b> '+whenLabel+' <b>'+esc(area.name)
      +'</b> — resistência de '+(condSpec.save||'DES')+': ['
      +sr.roll.pick+'] = <b>'+sr.roll.total+'</b> vs CD '
      +(area.dc||10)+' → '+(passed?'✅ passou'
        :'❌ falhou — fica <b>'
          +esc((conditionDef(condSpec.condition)||[])[2]
            ||condSpec.condition)+'</b>'
          +(condSpec.oneTurn?' neste turno':''))+'.',opts);
    if(!passed){
      if(c)addCharConditions(c,[condSpec.condition]);
      else if(!tokenConds(token).includes(condSpec.condition))
        token.conditions=[...tokenConds(token),condSpec.condition];
      if(condSpec.oneTurn){
        const expiry=expiryForEffect({expiry:'endNextTurnTarget'},
          null,token,{rounds:1,label:'1 rodada'});
        applyActiveEffect(c,token,{key:'area-'+area.id+'-'
          +condSpec.condition,name:area.name,icon:area.icon||'✨',
          sourceSpell:area.sourceSpell,casterCharId:area.casterCharId,
          casterName:area.casterName,concentration:false,
          slotLevel:area.slotLevel||0,durationLabel:'1 turno',
          durationRounds:1,...expiry,condition:condSpec.condition,
          note:'Condição da área de '+area.name+'.'},opts)}}}
  if(acted){save();renderChars();draw()}
  return acted}
function processAreaHooks(phase,token,opts){
  if(!token)return;
  const sc=scene();
  // Areas que seguem o conjurador acompanham o token dele.
  (sc.spellAreas||[]).forEach(a=>{
    if(a.followTokenId){const ft=sc.tokens.find(t=>t.id===a.followTokenId);
      if(ft){const cc=tokenCenterOf(ft);a.x=cc.x;a.y=cc.y}}});
  [...(sc.spellAreas||[])].forEach(a=>{
    if(phase==='start'||phase==='end')
      applyAreaHook(a,token,phase,opts)});
  // Dano continuo de efeito na ficha (ex.: Contagio, Geas, Assassino)
  const c=charOfToken(token);
  [...effectsOfToken(token)].forEach(e=>{
    if(e.dotFormula&&e.dotWhen===phase){
      const dice=makeDice(opts||{});
      const roll=rollDiceFormula(e.dotFormula,{dieFn:dice.die});
      let amount=roll.total,saveNote='';
      if(e.dotSaveAttr){
        const sr=saveRollForTarget(c,token,e.dotSaveAttr,dice);
        const passed=!sr.autoFail&&sr.roll.total>=(e.dotDc||10);
        amount=passed?(e.dotHalf?Math.floor(roll.total/2):0):roll.total;
        saveNote=saveLineHtml(e.dotSaveAttr,sr,e.dotDc||10,passed,
          amount,e.dotHalf,roll.total)}
      const dotFull=(e.icon||'✨')+' <b>'+esc(token.name)
        +'</b> '+(phase==='start'?'começa':'termina')
        +' o turno sob <b>'+esc(e.name)+'</b>: '+esc(e.dotFormula)
        +' = <b>'+roll.total+'</b>'+(e.dotType?' '+esc(e.dotType):'')
        +saveNote+(amount>0?' — sofre <b>'+amount+'</b>.'
          :' — sem dano.');
      // Efeito conjurado por MONSTRO: fórmula só na versão do mestre.
      const dotCaster=e.casterCharId
        ?S.chars.find(x=>x.id===e.casterCharId):null;
      const dotPub=(dotCaster&&dotCaster.kind!=='player')
        ?dotFull.replace(esc(e.dotFormula)+' = <b>'+roll.total+'</b>',
          '<b>'+roll.total+'</b>'):dotFull;
      actionChat('Sistema',dotPub,{...(opts||{}),
        gmHtml:dotPub!==dotFull?dotFull:undefined});
      if(amount>0)damageToken(token,amount,
        {...(opts||{}),dmgType:e.dotType,sourceKind:'spell',
         source:e.name,attackerCharId:e.casterCharId})}
    if(phase==='start'&&e.regenPerTurn>0&&token.hp>0){
      healToken(token,e.regenPerTurn,opts||{});
      actionChat('Sistema','💚 <b>'+esc(e.name)+'</b>: <b>'
        +esc(token.name)+'</b> recupera <b>'+e.regenPerTurn
        +'</b> PV no início do turno.',opts||{})}})}


// Invocacao: cria ficha NPC + token ao lado do conjurador.
function summonCreature(caster,spell,spec,opts){opts=opts||{};
  const sc=scene();
  // CORREÇÃO FINAL 2: Encontrar Familiar de bruxo do Pacto da
  // Corrente nasce na FORMA escolhida na ficha (choices.
  // familiarForm) — as especiais (Pseudodragão, Diabrete,
  // Quasit, Sprite) usam PV/CA/atributos/ataques do compêndio
  // de monstros quando ele tem a criatura; as comuns usam os
  // números genéricos do familiar, só com o nome da forma.
  if(normFxName(spell.name)==='encontrar familiar'
     &&typeof familiarFormLabel==='function'){
    const ff=(caster.choices&&caster.choices.familiarForm)||'';
    const label=ff?familiarFormLabel(ff):'';
    if(label){
      const mon=(typeof COMPENDIUM_MONSTERS!=='undefined')
        ?COMPENDIUM_MONSTERS.find(m=>
          normFxName(m.name)===normFxName(label)):null;
      spec={...spec,name:label,
        hp:mon?mon.hp:spec.hp,ac:mon?mon.ac:spec.ac,
        speedM:mon?mon.speedM:spec.speedM,
        attrs:mon?mon.attrs:spec.attrs,
        attacks:(mon&&mon.attacks&&mon.attacks.length)
          ?mon.attacks:spec.attacks,
        desc:'Familiar de '+caster.name+' na forma de '+label+'. '
          +(spec.desc||'')}}}
  const casterToken=findCharToken(caster,opts.attackerTokenId);
  let name=spec.name,n=2;
  while(S.chars.some(x=>x.name===name))name=spec.name+' '+(n++);
  const attrs=spec.attrs||{FOR:12,DES:12,CON:12,INT:10,SAB:12,CAR:10};
  const ch=newChar('npc',name,spell.name+' de '+caster.name,1,
    spec.hp||10,spec.ac||12,{...attrs},spec.color||'#a855f7',
    spec.desc||('Invocado por '+spell.name+'.'));
  ch.speedM=spec.speedM||9;ch.goal=spec.desc||'';
  ch.attacks=(spec.attacks||[{name:'Ataque',bonus:4,
    dmgFormula:'1d6+2',dmgType:'contundente',rangeM:1.5}])
    .map(a=>sanitizeAttack({...a,id:uid()}));
  S.chars.push(ch);
  let x=2,y=2;
  if(casterToken){x=casterToken.x+1;y=casterToken.y;
    const occupied=(cx,cy)=>sc.tokens.some(t=>
      cx<t.x+(t.size||1)&&cx+1>t.x&&cy<t.y+(t.size||1)&&cy+1>t.y);
    outer:for(let r=1;r<5;r++)
      for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
        const cx=casterToken.x+dx,cy=casterToken.y+dy;
        if(cx>=0&&cy>=0&&!occupied(cx,cy)){x=cx;y=cy;break outer}}}
  const t=tok(name,x,y,spec.hp||10,spec.ac||12,spec.color||'#a855f7',
    {initMod:modOf(attrs.DES),charId:ch.id,size:spec.size||1});
  t.hpMax=spec.hp||10;sc.tokens.push(t);
  save();renderChars();draw();
  return '<br>🐾 <b>'+esc(name)+'</b> invocado ao lado de <b>'
    +esc(caster.name)+'</b> (ficha NPC com ataques; age no turno do '
    +'conjurador — mestre controla).'}
// Empurra/puxa token em linha reta a partir de outro token.
function pushToken(t,fromToken,meters,opts){opts=opts||{};
  if(!t||!fromToken||!meters)return '';
  const sc=scene(),mp=sc.metersPer||1.5;
  const a=tokenCenterOf(fromToken),b=tokenCenterOf(t);
  let dx=b.x-a.x,dy=b.y-a.y;
  const len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;
  const cells=meters/mp;
  const nx=Math.max(0,t.x+dx*cells),ny=Math.max(0,t.y+dy*cells);
  const before={x:t.x,y:t.y};
  const res=tryMoveToken(t,nx,ny,{...opts,forceMove:true,spellPush:true,
    noAreaHooks:false});
  const movedM=Math.hypot(t.x-before.x,t.y-before.y)*mp;
  save();draw();
  return '<br>💨 <b>'+esc(t.name)+'</b> foi '
    +(meters>0?'empurrado':'puxado')+' <b>'
    +fmtM1(Math.abs(movedM))+'</b>'
    +(res.blockedWall?' (parou na parede)':'')+'.'}


// Corte temporário de deslocamento com restauração automática:
// restore = {onTurnOfCharId, skip} — restaura quando o turno desse
// personagem começar (pulando 'skip' começos).
function applySpeedCut(targetChar,amount,restore){
  if(!targetChar||!(amount>0))return;
  const cut=Math.min(amount,Math.max(0,Number(targetChar.speedM)||9));
  if(cut<=0)return;
  targetChar.speedM=(Number(targetChar.speedM)||9)-cut;
  S.combat.lethargyRestore=S.combat.lethargyRestore||[];
  S.combat.lethargyRestore.push({charId:targetChar.id,amount:cut,
    onTurnOfCharId:restore.onTurnOfCharId,skip:restore.skip||0});
  syncCharPatch(targetChar,{speedM:targetChar.speedM})}

// Especiais por limiar de PV e limpezas (Palavras de Poder etc.).
function applyPowerWord(caster,spell,rule,targetChar,targetToken,opts){
  const t=targetToken,ch=targetChar;
  if(!t&&!ch)return '<br>📖 <b>Efeito narrativo — mestre conduz:</b> '
    +esc(rule.note||spell.desc||'');
  const name=ch?ch.name:t.name;
  const hpNow=ch?ch.hp:t.hp;
  // NPC/monstro: o texto público confirma só o LIMITE da magia
  // (a mecânica dela), nunca o PV atual exato do alvo.
  const hideHp=!ch||ch.kind!=='player';
  const addConds=conds=>{
    if(ch)addCharConditions(ch,conds);
    else conds.forEach(k=>{if(!tokenConds(t).includes(k))
      t.conditions=[...tokenConds(t),k]})};
  const removeConds=conds=>{
    if(ch)removeCharConditions(ch,conds);
    else if(t)t.conditions=tokenConds(t).filter(k=>!conds.includes(k))};
  switch(rule.powerWord){
    case 'kill100':
      if(hpNow<=100){if(ch){ch.hp=0;addCharConditions(ch,
          ['morto','caido','inconsciente']);syncTokenHp(ch)}
        else{t.hp=0;addConds(['morto','caido'])}
        return '<br>💀 <b>'+esc(name)+'</b> '
          +(hideHp?'estava dentro do limite da magia (≤100 PV)'
            :'tinha '+hpNow+' PV (≤100)')
          +' — <b>morre na hora</b>.'}
      return '<br>💀 <b>'+esc(name)+'</b> '
        +(hideHp?'está acima do limite da magia (>100 PV)'
          :'tem '+hpNow+' PV (>100)')
        +' — a Palavra de Poder: Matar <b>não faz efeito</b>.';
    case 'stun150':
      if(hpNow<=150){addConds(['atordoado']);
        return '<br>💫 <b>'+esc(name)+'</b> '
          +(hideHp?'(dentro do limite da magia: ≤150 PV)'
            :'('+hpNow+' PV ≤150)')
          +' fica <b>atordoado</b>; repete a resistência '
          +'de CON no fim de cada turno.'
          +applySpellEffectToTarget(caster,spell,spell.level,ch,t,
            opts||{},null)}
      return '<br>💫 <b>'+esc(name)+'</b> '
        +(hideHp?'está acima do limite da magia (>150 PV)'
          :'tem '+hpNow+' PV (>150)')
        +' — sem efeito.';
    case 'healFull':{
      const max=ch?effectiveHpMax(ch):t.hpMax;
      if(ch){ch.hp=max;syncTokenHp(ch)}else t.hp=max;
      removeConds(['enfeiticado','amedrontado','paralisado','atordoado',
        'inconsciente','caido']);
      return '<br>💚 <b>'+esc(name)+'</b> recupera <b>todos os PV</b>'
        +(hideHp?'':' ('+max+')')
        +' e sai de enfeitiçado/amedrontado/paralisado/atordoado.'}
    case 'divineWord':{
      if(hpNow<=20){if(ch){ch.hp=0;addCharConditions(ch,
          ['morto','caido','inconsciente']);syncTokenHp(ch)}
        else{t.hp=0;addConds(['morto','caido'])}
        return '<br>📜 <b>'+esc(name)+'</b> '
          +(hideHp?'(dentro do limite mais severo da magia: ≤20 PV)'
            :'('+hpNow+' PV ≤20)')
          +' — <b>morre</b>.'}
      const conds=hpNow<=30?['cego','surdo','atordoado']
        :hpNow<=40?['cego','surdo']:hpNow<=50?['surdo']:[];
      if(!conds.length)return '<br>📜 <b>'+esc(name)+'</b> '
        +(hideHp?'(acima de 50 PV)':'('+hpNow+' PV >50)')
        +' — sem efeito além de banir celestiais/corruptores/'
        +'elementais/fadas (mestre conduz).';
      addConds(conds);
      return '<br>📜 <b>'+esc(name)+'</b>'
        +(hideHp?'':' ('+hpNow+' PV)')
        +' fica <b>'+conds.join(', ')+'</b> por 1 hora.'}
    case 'healCleanse':
      removeConds(['cego','surdo']);
      return '<br>💚 <b>'+esc(name)
        +'</b> também encerra <b>cego, surdo e doenças</b>.';
    default:
      return '<br>'+(rule.icon||'✨')+' '+esc(rule.note||'')}}

function normDmgType(t){
  const x=normFxName(t);
  if(x==='frio'||x==='gelo')return 'gelido';
  if(x==='concussao')return 'contundente';
  return x}
const WEAPON_DMG_TYPES=['contundente','cortante','perfurante'];
function modifyDamageAmount(o){
  let amount=Math.max(0,Math.round(+o.amount||0));
  const notes=[];if(amount<=0)return{amount,notes};
  const fx=o.char?effectsOfChar(o.char):effectsOfToken(o.token);
  const type=normDmgType(o.dmgType);
  // 🔥 Adepto Elemental (etapa5): as magias de quem tem o
  // talento ignoram a RESISTÊNCIA ao tipo escolhido (a imunidade
  // continua valendo — ela é checada antes, acima).
  const eaType=(()=>{const a=o.attackerChar;
    if(!a||!hasFeat(a,'Adepto Elemental'))return'';
    const ch=(a.featChoices||{})['Adepto Elemental'];
    return ch&&ch.dmgType?normDmgType(ch.dmgType):''})();
  const eaIgnores=!!(type&&eaType&&eaType===type
    &&o.sourceKind==='spell');
  const conds=o.char?(o.char.conditions||[]):tokenConds(o.token);
  if(type==='trovejante'&&o.token&&tokenInAreaKind(o.token,['silence'])){
    notes.push('🤫 Silêncio: imune a dano trovejante na área');
    return{amount:0,notes}}
  if(type&&fx.some(e=>(e.immuneTypes||[]).map(normDmgType).includes(type))){
    notes.push('🛡️ Imune a dano de '+esc(o.dmgType));
    return{amount:0,notes}}
  if(type&&fx.some(e=>(e.vulnerableTypes||[]).map(normDmgType)
      .includes(type))){
    notes.push('💥 Vulnerável a '+esc(o.dmgType)+': '+amount
      +' → <b>'+(amount*2)+'</b> (dobro)');
    return{amount:amount*2,notes}}
  // 🧘 Pureza Corporal (etapa2): monge nv 10+ é IMUNE a dano de
  // veneno (e à condição envenenado — bloqueio em addCharConditions).
  if(type==='veneno'&&o.char&&clsLv(o.char,'monge',10)){
    notes.push('🧘 Pureza Corporal: imune a dano de veneno');
    return{amount:0,notes}}
  let resist=false,why='';
  if(conds.includes('petrificado')){resist=true;why='petrificado'}
  if(fx.some(e=>e.resistAll)){resist=true;why='resistência a todo dano'}
  // 🌌 Corpo Vazio (etapa2): resistência a todo dano EXCETO força.
  if(type&&type!=='força'&&fx.some(e=>e.resistAllButForce)){
    resist=true;why='Corpo Vazio (resistência a tudo, menos força)'}
  if(type&&fx.some(e=>(e.resistTypes||[]).map(normDmgType).includes(type))){
    if(eaIgnores)notes.push('🔥 <b>Adepto Elemental</b>: a '
      +'resistência a '+esc(o.dmgType)+' do alvo é <b>ignorada</b>');
    else{resist=true;why='resistência a '+o.dmgType}}
  const sheetChar=o.char||(o.token?charOfTokenSafe(o.token):null);
  if(type&&sheetChar&&(sheetChar.immuneTypes||[])
      .map(normDmgType).includes(type)){
    notes.push('🛡️ Imune a dano de '+esc(o.dmgType)+' (ficha)');
    return{amount:0,notes}}
  if(type&&sheetChar&&(sheetChar.vulnTypes||[])
      .map(normDmgType).includes(type)){
    notes.push('💥 Vulnerável a '+esc(o.dmgType)+' (ficha): '+amount
      +' → <b>'+(amount*2)+'</b> (dobro)');
    return{amount:amount*2,notes}}
  if(type&&sheetChar&&(sheetChar.resistTypes||[])
      .map(normDmgType).includes(type)){
    if(eaIgnores)notes.push('🔥 <b>Adepto Elemental</b>: a '
      +'resistência a '+esc(o.dmgType)+' do alvo é <b>ignorada</b>');
    else{resist=true;why='resistência a '+o.dmgType+' (raça/ficha)'}}
  if(o.sourceKind==='weapon'&&WEAPON_DMG_TYPES.includes(type)
     &&fx.some(e=>e.resistWeapon)){
    resist=true;
    why=fx.find(e=>e.resistWeapon).name+' (resistência a armas)'}
  // 😈 Resistência Ínfera (etapa4): Ínfero nv 10+ escolhe UM tipo
  // (ficha: c.fiendResistType) e resiste a ele até trocar num
  // descanso. Entra como resistência comum (não empilha).
  if(type&&o.char&&!resist&&subclassKeyOf(o.char)==='infero'
     &&clsLv(o.char,'bruxo',10)&&o.char.fiendResistType
     &&normDmgType(o.char.fiendResistType)===type){
    resist=true;why='Resistência Ínfera ('+o.char.fiendResistType+')'}
  // 👁️ Escudo Mental (etapa4): Grande Antigo nv 10+ resiste a
  // dano psíquico.
  if(type==='psiquico'&&o.char&&!resist
     &&subclassKeyOf(o.char)==='grande-antigo'
     &&clsLv(o.char,'bruxo',10)){
    resist=true;why='Escudo Mental (resistência a psíquico)'}
  // ===== ETAPA 4 RODADA 2: resistências das subclasses =====
  // 🛡️ Aura do Guardião (Anciões nv 7+): o paladino e os
  // aliados a 3 m dele (6 m no nv 18) têm resistência a dano
  // causado por MAGIAS.
  if(o.char&&!resist&&o.sourceKind==='spell'){
    const alvoTok=o.token||findCharToken(o.char);
    const guardiao=S.chars.find(p=>p.hp>0
      &&subclassKeyOf(p)==='ancioes'&&clsLv(p,'paladino',7)
      &&!isIncapacitated(charConds(p))
      &&(p.id===o.char.id||(alvoTok&&findCharToken(p)
        &&tokenDistanceM(findCharToken(p),alvoTok)
          <=(clsLv(p,'paladino',18)?6:3)+1e-9)));
    if(guardiao){resist=true;
      why='Aura do Guardião de '+guardiao.name
        +' (resistência a dano de magias)'}}
  // ⚔️ Avatar da Batalha (Guerra nv 17): resistência a dano de
  // armas não mágicas (no motor: todo dano de arma comum).
  if(o.char&&!resist&&o.sourceKind==='weapon'
     &&WEAPON_DMG_TYPES.includes(type)
     &&subclassKeyOf(o.char)==='guerra'
     &&clsLv(o.char,'clerigo',17)){
    resist=true;why='Avatar da Batalha (resistência a armas '
      +'não mágicas)'}
  // 💀 Acostumado à Morte (Necromancia nv 10): resistência a
  // dano necrótico.
  if(type==='necrótico'&&o.char&&!resist
     &&subclassKeyOf(o.char)==='necromancia'
     &&clsLv(o.char,'mago',10)){
    resist=true;why='Acostumado à Morte (resistência a '
      +'necrótico)'}
  // 🌿 Véu da Natureza (Terra nv 10): imunidade a veneno.
  if(type==='veneno'&&o.char
     &&subclassKeyOf(o.char)==='terra'
     &&clsLv(o.char,'druida',10)){
    notes.push('🌿 <b>Véu da Natureza</b>: <b>'+esc(o.char.name)
      +'</b> é imune a veneno — dano anulado.');
    return{amount:0,notes}}
  // 🔰 Resistência a Magia (Abjuração nv 14): resistência a
  // dano causado por magias.
  if(o.char&&!resist&&o.sourceKind==='spell'
     &&subclassKeyOf(o.char)==='abjuracao'
     &&clsLv(o.char,'mago',14)){
    resist=true;why='Resistência a Magia (dano de magias)'}
  if(resist){const half=Math.floor(amount/2);
    notes.push('🛡️ '+why+': '+amount+' → <b>'+half+'</b> (metade)');
    amount=half}
  // 🛡️ Mestre em Armadura Pesada (etapa5): −3 no dano físico
  // de arma (não mágico) contra quem veste armadura pesada.
  // (O motor não marca armas mágicas 1 a 1: dano de arma comum
  // conta como não mágico; dano de magia entra como 'spell'.)
  if(amount>0&&o.sourceKind==='weapon'
     &&WEAPON_DMG_TYPES.includes(type)&&sheetChar
     &&hasFeat(sheetChar,'Mestre em Armadura Pesada')
     &&typeof equipmentOf==='function'
     &&typeof ARMORS!=='undefined'){
    const armorDef=ARMORS[equipmentOf(sheetChar).armor];
    if(armorDef&&armorDef.dex==='none'){
      const red=Math.min(3,amount);amount-=red;
      notes.push('🛡️ <b>Mestre em Armadura Pesada</b>: −'+red
        +' de dano (armadura pesada)')}}
  return{amount,notes}}
function retaliationForHit(defChar,defToken,atkChar,atkToken,melee,opts){
  opts=opts||{};if(!melee||opts.noRetaliation)return[];
  const fx=defChar?effectsOfChar(defChar):effectsOfToken(defToken);
  const temp=defChar?(+defChar.hpTemp||0):(+((defToken||{}).hpTemp)||0);
  const out=[];
  fx.forEach(e=>{
    if(e.agathysAmount>0&&temp>0)
      out.push({amount:e.agathysAmount,dmgType:'gélido',
        source:e.name,attackerChar:atkChar,attackerToken:atkToken,
        sourceChar:defChar,sourceToken:defToken});
    else if(e.retaliationFormula){
      const r=rollDiceFormula(e.retaliationFormula,
        {dieFn:opts.dieFn});
      if(r.total>0)out.push({amount:r.total,
        dmgType:e.retaliationType||'',source:e.name,
        attackerChar:atkChar,attackerToken:atkToken,
        sourceChar:defChar,sourceToken:defToken})}});
  return out}
function applyRetaliation(list,opts){opts=opts||{};
  (list||[]).forEach(r=>{
    if(!r.attackerChar&&!r.attackerToken)return;
    const name=r.attackerChar?r.attackerChar.name:r.attackerToken.name;
    actionChat('Sistema','❄️ <b>'+esc(r.source)+'</b>: <b>'+esc(name)
      +'</b> sofre <b>'+r.amount+'</b>'
      +(r.dmgType?' de dano '+esc(r.dmgType):'')
      +' por acertar corpo a corpo.',opts);
    const dmgOpts={...opts,dmgType:r.dmgType,sourceKind:'spell',
      source:r.source,noRetaliation:true,
      attackerCharId:r.sourceChar?r.sourceChar.id:null,
      attackerToken:r.sourceToken||null};
    if(r.attackerChar)damageChar(r.attackerChar,r.amount,
      {...dmgOpts,targetToken:r.attackerToken||null});
    else if(r.attackerToken)damageToken(r.attackerToken,r.amount,
      dmgOpts)})}
// Resistência repetida (fim do turno / ao sofrer dano) e expiração.
function rollRepeatSave(effect,targetChar,targetToken,opts){opts=opts||{};
  const attr=effect.repeatSaveAttr;if(!attr)return null;
  const bonus=targetChar?saveBonus(targetChar,attr):0;
  const conds=targetChar?(targetChar.conditions||[])
    :tokenConds(targetToken);
  const autoFail=saveAutoFail(conds,attr);
  const dice=makeDice(opts);
  const roll=dice.d20('normal',bonus);
  const blessSv=blessRollBonus(conds,dice.die);
  if(blessSv.value)roll.total+=blessSv.value;
  const sd=consumeSaveDie(targetChar,targetToken,dice.die);
  if(sd.value)roll.total+=sd.value;
  const inspSv=consumeBardicInspiration(targetChar,dice.die);
  if(inspSv.value)roll.total+=inspSv.value;
  // 🛡️ Aura de Proteção (etapa2) também vale na repetição.
  const auraRR=targetChar?auraProtectionBonus(targetChar,targetToken):0;
  if(auraRR>0)roll.total+=auraRR;
  let passed=!autoFail&&roll.total>=effect.repeatSaveDc;
  // 🛡️ ETAPA 6 — Resistência Lendária também vale na repetição.
  let lrNote='';
  if(!passed&&targetChar
     &&typeof legendaryResistLeft==='function'
     &&legendaryResistLeft(targetChar)>0
     &&(typeof reactionAuthority!=='function'||reactionAuthority())){
    targetChar.legendaryResistUsed=
      (+targetChar.legendaryResistUsed||0)+1;
    passed=true;
    lrNote=' 🛡️ <span class="small">Resistência Lendária usada '
      +'(restam '+legendaryResistLeft(targetChar)+')</span>'}
  if(targetChar)recordSaveRoll(targetChar,{attr,total:roll.total,
    dc:effect.repeatSaveDc,passed,source:'repetição de '+effect.name});
  actionChat(effectTargetName(effect),'🛡️ <b>'+esc(effect.name)
    +'</b>: resistência de '+attr+' '+fmtMod(bonus)+': ['+roll.pick
    +'] = <b>'+roll.total+'</b> vs CD '+effect.repeatSaveDc+' → '
    +(autoFail?'❌ falha automática (condição)'
      :passed?'✅ <b>passou — efeito encerra</b>':'❌ falhou — efeito continua')
    +(blessSv.note?' <span class="small">'+esc(blessSv.note)+'</span>':'')
    +(sd.note?' <span class="small">'+esc(sd.note)+'</span>':'')
    +(inspSv.note?' <span class="small">'+esc(inspSv.note)+'</span>':'')
    +(auraRR>0?' <span class="small">🛡️ aura de proteção +'
      +auraRR+'</span>':'')+lrNote,opts);
  if(passed)endActiveEffect(effect,'passou na resistência repetida',
    {...opts,silent:true});
  return{passed,total:roll.total,rolls:dice.recorded}}
// 🎵 Inspiração de Bardo SOMÁVEL (auditoria anim13): o dado entra
// SOZINHO na próxima rolagem elegível do inspirado (teste de
// atributo/perícia, ataque ou resistência) e o efeito encerra —
// antes era só texto e o mestre somava na mão.
function bardicInspirationDieOf(caster){
  const lv=Math.max(1,(caster&&caster.level)||1);
  return lv>=15?12:lv>=10?10:lv>=5?8:6}
function consumeBardicInspiration(c,dieFn){
  if(!c)return{value:0,note:''};
  const e=effectsOfChar(c).find(x=>x.key==='inspiracao-bardo');
  if(!e)return{value:0,note:''};
  const caster=S.chars.find(x=>x.id===e.casterCharId);
  const die=bardicInspirationDieOf(caster);
  const v=dieFn(die);
  endActiveEffect(e,'usada na rolagem',{silent:true});
  return{value:v,note:'🎵 Inspiração de Bardo +'+v
    +' (d'+die+', consumida)'}}
function consumeSaveDie(c,t,dieFn){
  const fx=c?effectsOfChar(c):effectsOfToken(t);
  const e=fx.find(x=>x.saveDie);
  if(!e)return{value:0,note:''};
  const v=dieFn(4);
  endActiveEffect(e,'usado na resistência',{silent:true});
  return{value:v,note:'🛡️ Resistência +'+v+' (consumido)'}}
function consumeGuidance(c,kind,dieFn){
  if(!c||!['attr','skill'].includes(kind))return{value:0,note:''};
  const e=effectsOfChar(c).find(x=>x.guidance);
  if(!e)return{value:0,note:''};
  const v=dieFn(4);
  endActiveEffect(e,'usado no teste',{silent:true});
  return{value:v,note:'🧭 Orientação +'+v+' (consumido)'}}
function expireDueEffects(phase,opts){opts=opts||{};
  const T=combatTurnCount();let n=0;
  allActiveEffects().filter(({effect})=>effect.expiresPhase===phase
    &&effect.expiresAtTurnCount!==null
    &&(phase==='start'?effect.expiresAtTurnCount<=T
      :effect.expiresAtTurnCount===T))
    .forEach(({effect})=>{if(endActiveEffect(effect,
      effect.expiryLabel||'duração acabou',opts))n++});
  S.scenes.forEach(sc=>{
    (sc.spellAreas||[]).filter(a=>a.expiresPhase===phase
      &&a.expiresAtTurnCount!==null
      &&(phase==='start'?a.expiresAtTurnCount<=T
        :a.expiresAtTurnCount===T))
      .forEach(a=>{sc.spellAreas=sc.spellAreas.filter(x=>x.id!==a.id);
        n++;invalidateVision();
        if(!opts.silent)actionChat('Sistema',(a.icon||'🌑')+' <b>'
          +esc(a.name)+'</b> encerrou (duração/concentração).',opts)})});
  return n}
function processEffectHooks(phase,token,opts){opts=opts||{};
  if(!token)return;
  const c=charOfToken(token);
  processAreaHooks(phase,token,opts);
  if(phase==='start'){
    // ETAPA 6 — monstros: pontos lendários renovam, recarga
    // rola, regeneração cura e auras atingem quem começa o
    // turno no raio (função própria, abaixo no arquivo).
    if(typeof processMonsterTurnStart==='function')
      processMonsterTurnStart(c,token,opts);
    // 🧠 Concentração suspensa (etapa2): se o turno dele começou
    // sem ele rerrolar a resistência falha, a concentração cai.
    if(c&&c.pendingConcReroll){
      const pendConc=c.pendingConcReroll;c.pendingConcReroll=null;
      if(c.concentratingOn===pendConc.spell){
        actionChat('Sistema','🧠 <b>'+esc(c.name)+'</b> não '
          +'rerrolou — a concentração em <b>'+esc(pendConc.spell)
          +'</b> cai no início do turno dele.',opts);
        endConcentration(c,'não rerrolou a tempo',opts)}}
    // 🏆 Sobrevivente (etapa4): campeão nv 18 que começa o turno
    // com metade dos PV ou menos (mas vivo) recupera 5 + mod.
    // CON de PV.
    if(c&&classKeyOfChar(c)==='guerreiro'
       &&subclassKeyOf(c)==='campeao'&&clsLv(c,'guerreiro',18)
       &&c.hp>0&&c.hp*2<=(+c.hpMax||1)){
      const curaS=Math.max(0,5+modOf(c.attrs.CON));
      if(curaS>0){applyHealToPool(c,curaS);syncTokenHp(c);
        actionChat('Sistema','🏆 <b>Sobrevivente</b>: <b>'
          +esc(c.name)+'</b> começa o turno com metade dos PV '
          +'ou menos e recupera <b>'+curaS+'</b> PV (5 + CON '
          +fmtMod(modOf(c.attrs.CON))+').',opts)}}
    // ✨ Eu Perfeito (etapa2): monge nv 20 que começa o turno sem
    // nenhum ponto de ki ganha 4.
    if(c&&clsLv(c,'monge',20)&&resourceLeft(c,'Ki')===0){
      const kiRes=findResource(c,'Ki');
      if(kiRes&&kiRes.used>0){kiRes.used=Math.max(0,kiRes.used-4);
        actionChat('Sistema','✨ <b>Eu Perfeito</b>: <b>'
          +esc(c.name)+'</b> começa o turno sem ki e recupera '
          +'<b>4 pontos de ki</b>.',opts)}}
    // 🔥 Fúria (anim12): no início do turno do bárbaro, se desde o
    // turno anterior ele NÃO atacou criatura hostil nem sofreu dano,
    // a fúria acaba (salvo Fúria Persistente, nv 15+). A checagem é
    // 1× por turno dele, marcada em c.rageMarks.checkedTurn.
    if(c&&typeof isRaging==='function'&&isRaging(c)
       &&(+c.level||1)<15){
      const T=combatTurnCount();
      const mk=c.rageMarks||(c.rageMarks={});
      if(mk.checkedTurn!==T){
        const idleSince=mk.idleSinceTurn;
        mk.checkedTurn=T;
        // turnCount 0 é turno VÁLIDO: nada de `||-1` (0 é falsy e
        // apagava a marca de dano/ataque do turno de ativação).
        const atkT=(mk.attackedTurn===undefined||mk.attackedTurn===null)
          ?-1:mk.attackedTurn;
        const hurtT=(mk.hurtTurn===undefined||mk.hurtTurn===null)
          ?-1:mk.hurtTurn;
        if(idleSince!==undefined&&idleSince!==null
           &&T>idleSince
           &&!(atkT>=idleSince)
           &&!(hurtT>=idleSince)){
          const fx=effectsOfChar(c).find(e=>e.key==='furia');
          if(fx)endActiveEffect(fx,
            'fúria acabou: não atacou nem sofreu dano no turno',opts)}
        mk.idleSinceTurn=T}}
    effectsOfToken(token).filter(e=>e.heroismMod>0).forEach(e=>{
      const g=c?gainTempHp(c,e.heroismMod,e.name)
        :gainTempHpToken(token,e.heroismMod,e.name);
      actionChat('Sistema','🦸 <b>'+esc(e.name)+'</b>: <b>'
        +esc(token.name)+'</b> começa o turno — '
        +(g.changed?g.note:'PV temporário de '+e.heroismMod
          +' não substitui o atual ('+(c?c.hpTemp:token.hpTemp)+').'),opts)});
    expireDueEffects('start',opts);
  }else if(phase==='end'){
    // cópia: repetir pode encerrar o efeito durante a iteração
    [...effectsOfToken(token)].forEach(e=>{
      if(!e.repeatSaveAttr)return;
      if(e.repeatWhen==='endTurn')
        rollRepeatSave(e,c,token,opts);
      else if(e.repeatWhen==='endTurnNoLos'){
        const casterToken=e.casterCharId
          ?scene().tokens.find(t=>t.charId===e.casterCharId):null;
        const sees=casterToken&&hasLineOfSight(
          tokenCenterOf(token).x,tokenCenterOf(token).y,
          tokenCenterOf(casterToken).x,tokenCenterOf(casterToken).y,
          scene().walls||[])
          &&!darknessAttackFactors(token,casterToken,c,
            charOfToken(casterToken)).atkBlind;
        if(!sees)rollRepeatSave(e,c,token,opts);
        else actionChat('Sistema','😱 <b>'+esc(token.name)
          +'</b> termina o turno vendo o conjurador — sem nova '
          +'resistência contra <b>'+esc(e.name)+'</b> neste turno.',opts)}});
    // ETAPA 4: limpezas de fim de turno.
    // 🦶 Manobra Evasiva: o bônus de CA é só até o fim do turno.
    if(c)[...effectsOfChar(c)].filter(e=>e.key==='evasiva')
      .forEach(e=>endActiveEffect(e,'fim do turno',
        {silent:true,keepTemp:true}));
    // 😲 Surpreso: a surpresa acaba no fim do 1º turno de quem
    // estava surpreso.
    if(S.combat.round===1&&tokenConds(token).includes('surpreso')){
      token.conditions=tokenConds(token)
        .filter(k=>k!=='surpreso');
      if(c)removeCharConditions(c,['surpreso'])}
    expireDueEffects('end',opts);
  }
  save();renderChars();draw()}

// Condições sincronizadas da ficha para os tokens do personagem.
function addCharConditions(c,conds){
  c.conditions=c.conditions||[];
  const immune=new Set();
  effectsOfChar(c).forEach(e=>(e.immuneConds||[])
    .forEach(k=>immune.add(k)));
  conds=conds.filter(cd=>{
    if(immune.has(cd)&&!c.conditions.includes(cd)){
      actionChat('Sistema','🛡️ <b>'+esc(c.name)+'</b> está imune a <b>'
        +esc((conditionDef(cd)||[])[2]||cd)+'</b> (efeito ativo) — '
        +'condição não aplicada.');
      return false}
    // 🧘 Pureza Corporal (etapa2): monge nv 10+ é imune à
    // condição envenenado (e ao dano de veneno, em
    // modifyDamageAmount).
    if(cd==='envenenado'&&clsLv(c,'monge',10)){
      actionChat('Sistema','🧘 <b>'+esc(c.name)+'</b> é imune a '
        +'<b>envenenado</b> (Pureza Corporal) — condição não '
        +'aplicada.');
      return false}
    // 🧠 Fúria Irracional (etapa4): Berserker nv 6+ em fúria NÃO
    // pode ser enfeitiçado nem amedrontado.
    if((cd==='enfeiticado'||cd==='amedrontado')
       &&subclassKeyOf(c)==='berserker'&&clsLv(c,'barbaro',6)
       &&isRaging(c)){
      actionChat('Sistema','🧠 <b>'+esc(c.name)+'</b> está em '
        +'<b>Fúria Irracional</b> — não pode ficar '
        +'<b>'+esc((conditionDef(cd)||[])[2]||cd)+'</b>.');
      return false}
    // 💘 Defesas Sedutoras (etapa4): Arquifada nv 10+ é IMUNE a
    // enfeitiçado.
    if(cd==='enfeiticado'&&subclassKeyOf(c)==='arquifada'
       &&clsLv(c,'bruxo',10)){
      actionChat('Sistema','💘 <b>'+esc(c.name)+'</b> tem '
        +'<b>Defesas Sedutoras</b> — imune a enfeitiçado.');
      return false}
    // 🌟 Aura de Coragem (etapa2): quem está a até 3 m (9 m no
    // nv 18) de um paladino nv 10+ CONSCIENTE não fica amedrontado.
    if(cd==='amedrontado'){
      const palC=auraOfCourageProtects(c);
      if(palC){actionChat('Sistema','🌟 <b>'+esc(c.name)
        +'</b> está sob a <b>Aura de Coragem</b> de <b>'
        +esc(palC.name)+'</b> — não pode ficar amedrontado.');
        return false}}
    return true});
  conds.forEach(cd=>{if(!c.conditions.includes(cd))c.conditions.push(cd)});
  // ✊ Agarrão (etapa3): quem agarrava e fica INCAPACITADO solta
  // todos os alvos na hora (regra do Agarrado).
  if(conds.some(k=>INCAPACITATED_CONDS.includes(k)))
    endEffectsWhere(e=>e.key==='agarrado'&&e.casterCharId===c.id,
      'quem agarrava ficou incapacitado',{});
  if(c.concentratingOn&&conds.some(k=>INCAPACITATED_CONDS.includes(k))
     &&!conds.includes('concentrando'))
    endConcentration(c,'incapacitado',{});
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
    if(t.charId!==c.id)return;t.conditions=t.conditions||[];
    conds.forEach(cd=>{if(!t.conditions.includes(cd))t.conditions.push(cd)})}))}
function removeCharConditions(c,conds,opts){opts=opts||{};
  c.conditions=(c.conditions||[]).filter(x=>!conds.includes(x));
  if(!opts.fromEffect&&endingEffectGuard===0){
    [...effectsOfChar(c)].forEach(e=>{
      const given=[...(e.condition?[e.condition]:[]),
        ...(e.conditions||[])];
      if(given.length&&given.some(k=>conds.includes(k)))
        endActiveEffect(e,'condição removida manualmente',
          {silent:true,keepTemp:true})});
    if(conds.includes('concentrando')&&c.concentratingOn)
      endConcentration(c,'condição removida',{})}
  S.scenes.forEach(sc=>sc.tokens.forEach(t=>{
    if(t.charId===c.id)t.conditions=(t.conditions||[])
      .filter(x=>!conds.includes(x))}))}
// Liga/desliga condição num token (e na ficha vinculada) e sincroniza.
function toggleTokenCondition(t,key){
  if(!CONDITION_KEYS.includes(key))return false;
  const c=charOfToken(t);
  const has=tokenConds(t).includes(key);
  if(c){if(has)removeCharConditions(c,[key]);
    else addCharConditions(c,[key])}
  else{t.conditions=has?t.conditions.filter(x=>x!==key)
    :[...tokenConds(t),key]}
  save();draw();renderChars();renderEditor();renderActionBar();
  if(typeof syncPlayerAction==='function')
    syncPlayerAction({type:'tokenCond',sceneId:scene().id,tokenId:t.id,
      conditions:tokenConds(t)});
  if(c)syncCharPatch(c,{conditions:c.conditions});
  return !has}
function toggleCharCondition(c,key){
  if(!CONDITION_KEYS.includes(key))return false;
  const has=(c.conditions||[]).includes(key);
  if(has)removeCharConditions(c,[key]);else addCharConditions(c,[key]);
  save();draw();renderChars();renderEditor();renderActionBar();
  syncCharPatch(c,{conditions:c.conditions});
  const t=findCharToken(c);
  if(t&&typeof syncPlayerAction==='function')
    syncPlayerAction({type:'tokenCond',sceneId:scene().id,tokenId:t.id,
      conditions:tokenConds(t)});
  return !has}
function syncConcentrationCondition(c){
  if(c.concentratingOn)addCharConditions(c,['concentrando']);
  else removeCharConditions(c,['concentrando'])}
function endConcentration(c,reason,opts){
  const hadEffects=endConcentrationEffects(c,
    reason||'concentração encerrada',{...(opts||{}),silent:true});
  if(!c.concentratingOn){
    if(hadEffects){save();renderChars();draw()}
    return}
  const spell=c.concentratingOn;c.concentratingOn='';
  syncConcentrationCondition(c);
  actionChat('Sistema','🧠 <b>'+esc(c.name)+'</b> perdeu a concentração em <b>'
    +esc(spell)+'</b>'+(reason?' ('+esc(reason)+')':'')+'.',opts||{})}
// Efeitos depois de sofrer dano: testes de morte, NPC morto, concentração.
function afterDamageEffects(c,amount,opts){opts=opts||{};
  if(!c||!(amount>0))return;
  migrateCharStage3(c);
  [...effectsOfChar(c)].forEach(e=>{
    if(e.endsOnDamage)
      endActiveEffect(e,'sofreu dano — acordou',opts);
    else if(e.condition==='enfeiticado'&&opts.attackerCharId
        &&e.casterCharId===opts.attackerCharId)
      endActiveEffect(e,'o conjurador feriu o alvo enfeitiçado',opts);
    else if(e.repeatWhen==='damage'&&e.repeatSaveAttr)
      rollRepeatSave(e,c,findCharToken(c),opts);
    else if(['risada histerica de tasha','raio do enfraquecimento']
        .includes(normFxName(e.sourceSpell))&&e.repeatSaveAttr)
      rollRepeatSave(e,c,findCharToken(c),opts)});
  if((+c.hpTemp||0)<=0)
    [...effectsOfChar(c)].filter(e=>e.agathysAmount>0)
      .forEach(e=>endActiveEffect(e,'PV temporário acabou',opts));
  if(c.kind==='player'&&c.hp<=0){
    addCharConditions(c,['caido','inconsciente']);
    if(opts.wasAbove){resetDeathSaves(c);
      // 📜 ETAPA 12: queda entra na memória da sessão.
      if(typeof sessionEvent==='function')
        sessionEvent('down',{name:c.name});
      actionChat('Sistema','💀 <b>'+esc(c.name)+' caiu!</b> PV zerado — '
        +'testes de morte na ficha/token (3 sucessos estabiliza, 3 falhas morre).',opts)}
    else{const r=recordDamageAtZero(c,amount,opts.crit);
      if(r.outcome==='dead'){addCharConditions(c,['morto']);
        if(typeof sessionEvent==='function')
          sessionEvent('death',{name:c.name});
        actionChat('Sistema','☠️ <b>'+esc(c.name)+' morreu</b> (3 falhas nos testes de morte).',opts)}
      else if(r.outcome==='fail')
        actionChat('Sistema','💀 <b>'+esc(c.name)+'</b> sofreu dano a 0 PV: '
          +(opts.crit?'crítico = <b>2 falhas</b>':'<b>1 falha</b>')
          +' nos testes de morte ('+c.deathSaves.fail+'/3 falhas).',opts)}}
  else if(c.kind!=='player'&&c.hp<=0){
    // 📜 ETAPA 12: inimigo derrotado entra na memória da
    // sessão — só na TRANSIÇÃO p/ morto e só se o token era
    // visível aos jogadores (nada de segredo do mestre).
    const wasDead=(c.conditions||[]).includes('morto');
    addCharConditions(c,['morto','caido']);
    if(!wasDead&&typeof sessionEvent==='function'
      &&typeof sessionFoePublic==='function'){
      const tk=typeof findCharToken==='function'
        ?findCharToken(c):null;
      if(sessionFoePublic(tk))
        sessionEvent('foe-down',{name:c.name})}}
  if(c.concentratingOn){
    if(c.hp<=0)endConcentration(c,'PV zerado',opts);
    // 🔗 Conjuração Concentrada (etapa4 rodada 2): a
    // concentração do mago de Conjuração nv 10+ numa magia de
    // CONJURAÇÃO não se quebra por dano.
    else if(subclassKeyOf(c)==='conjuracao'&&clsLv(c,'mago',10)
       &&(()=>{const sp=(c.spells||[])
         .find(s=>s.name===c.concentratingOn);
         return sp&&sp.school==='Conjuração'})()){
      actionChat('Sistema','🔗 <b>Conjuração Concentrada</b>: '
        +'o dano não quebra a concentração de <b>'+esc(c.name)
        +'</b> em <b>'+esc(c.concentratingOn)+'</b> (magia de '
        +'Conjuração).',opts)}
    else{const dc=concentrationDC(amount);
      const atkChar=opts.attackerChar||(opts.attackerCharId
        ?S.chars.find(x=>x.id===opts.attackerCharId):null);
      const rec={id:uid(),charId:c.id,dc,spell:c.concentratingOn,
        amount,secret:!!opts.secret,
        // 🗡️ Matador de Magos (etapa5): dano DELE = concentração
        // com desvantagem.
        mageSlayer:!!(atkChar&&hasFeat(atkChar,'Matador de Magos'))};
      S.pendingConc=S.pendingConc||[];S.pendingConc.push(rec);
      actionChat('Sistema','🧠 <b>'+esc(c.name)+'</b> sofreu '+amount
        +' de dano concentrando em <b>'+esc(c.concentratingOn)
        +'</b>: teste de <b>CON CD '+dc+'</b> para manter. '
        +'<button class="chatbtn" data-chat-action="conc-save" data-state-kind="conc" data-state-id="'+rec.id+'">🎲 Rolar CON CD '+dc+'</button>',
        opts)}}
  save()}
function afterHealEffects(c,amount,opts){opts=opts||{};
  if(!c||!(amount>0))return;migrateCharStage3(c);
  if(c.hp>0){const wasDown=opts.wasAtOrBelowZero
      ||c.deathSaves.success||c.deathSaves.fail||c.deathSaves.dead;
    resetDeathSaves(c);
    removeCharConditions(c,['caido','inconsciente','morto']);
    if(wasDown){if(typeof sessionEvent==='function')
        sessionEvent('up',{name:c.name});
      actionChat('Sistema','💚 <b>'+esc(c.name)
      +'</b> voltou a ficar de pé'
      +(c.kind==='player'?' com <b>'+c.hp+' PV</b>':'')
      +' — testes de morte zerados.',opts)}}}
function damageChar(c,amount,opts){opts=opts||{};
  const token=opts.targetToken||findCharToken(c);
  // Reações que pausam ESTE dano (nunca automáticas): Queda Suave na
  // queda e Absorver Elementos no dano elemental. O dano fica adiado
  // até Usar/Passar/expirar; aceitar aplica a resistência nele mesmo.
  if(reactionAuthority()&&amount>0&&!opts.noReactionOffers){
    const checked=opts.reactionChecked||[];
    const deferred={charId:c.id,amount,
      opts:{dmgType:opts.dmgType||'',sourceKind:opts.sourceKind||'',
        source:opts.source||'',melee:!!opts.melee,crit:!!opts.crit,
        attackerCharId:opts.attackerCharId
          ||(opts.attackerChar?opts.attackerChar.id:null),
        attackerTokenId:opts.attackerToken?opts.attackerToken.id:null,
        secret:!!opts.secret,quietNotes:!!opts.quietNotes}};
    if(isFallDamage(opts)
       &&effectsOfChar(c).some(e=>e.key==='queda-suave')){
      actionChat('Sistema','🪂 <b>Queda Suave</b> ativa: <b>'
        +esc(c.name)+'</b> cai devagar e não sofre dano de queda.',
        opts);
      opts._finalAmount=0;return c.hp}
    if(isFallDamage(opts)&&!checked.includes('feather')){
      const candidates=S.chars.map(x=>({char:x,
        elig:reactionEligible(x,'feather',
          {targetToken:token,targetChar:c})}))
        .filter(x=>x.elig&&(x.char.id===c.id||token));
      if(candidates.length){
        const group={id:'rxg-'+uid(),kind:'feather',
          deferredDamage:deferred};
        pendingReactionGroups().push(group);
        candidates.forEach(({char:x,elig})=>createReactionOffer(
          {kind:'feather',char:x,elig,groupId:group.id,
           targetTokenId:token?token.id:null,
           secret:!!opts.secret&&x.kind!=='player',
           trigger:{amount,fallerCharId:c.id},
           triggerText:'— <b>'+esc(c.name)+'</b> está caindo ('
             +amount+' de dano de queda a caminho) e a magia anula '
             +'esse dano.'}));
        opts._deferredReaction=group.id;opts._finalAmount=0;
        return c.hp}}
    // 🥷 Esquiva Sobrenatural (etapa2): ladino nv 5+ atingido por
    // um ATAQUE de quem ele pode ver — janela de reação; aceitar
    // corta o dano pela metade. O dano espera a decisão.
    if(opts.sourceKind==='weapon'&&!checked.includes('uncanny')){
      const atkTok=opts.attackerToken
        ||(opts.attackerCharId?findCharToken(
          S.chars.find(x=>x.id===opts.attackerCharId)):null);
      const atkChar=opts.attackerChar
        ||(opts.attackerCharId
          ?S.chars.find(x=>x.id===opts.attackerCharId):null);
      const previewU=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      const eligU=previewU.amount>0&&atkTok&&token
        &&reactionCanSee(c,token,atkTok,atkChar)
        ?featureReactionEligible(c,'uncanny',{token}):null;
      if(eligU){
        const offer=createReactionOffer({kind:'uncanny',char:c,
          elig:eligU,deferredDamage:deferred,
          targetTokenId:token?token.id:null,
          secret:!!opts.secret&&c.kind!=='player',
          trigger:{amount:previewU.amount},
          triggerText:'— foi atingido por um ataque de <b>'
            +esc(atkChar?atkChar.name:atkTok.name)+'</b> e pode '
            +'cortar o dano (<b>'+previewU.amount
            +'</b>) pela metade (dano pausado).'});
        if(offer){opts._deferredReaction=offer.id;
          opts._finalAmount=0;return c.hp}}}
    // 🙌 Defletir Projéteis (etapa2): monge nv 3+ atingido por
    // ataque À DISTÂNCIA com arma — janela de reação; aceitar
    // reduz 1d10+DES+nv do dano (e pode devolver se zerar).
    if(opts.sourceKind==='weapon'&&!opts.melee
       &&!checked.includes('deflect')){
      const previewD=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      const eligD=previewD.amount>0
        ?featureReactionEligible(c,'deflect',{token}):null;
      if(eligD){
        const offer=createReactionOffer({kind:'deflect',char:c,
          elig:eligD,deferredDamage:deferred,
          targetTokenId:token?token.id:null,
          secret:!!opts.secret&&c.kind!=='player',
          trigger:{amount:previewD.amount},
          triggerText:'— foi atingido por um ataque à distância '
            +'com arma e pode reduzir o dano (<b>'+previewD.amount
            +'</b>) em 1d10+DES+nv (dano pausado).'});
        if(offer){opts._deferredReaction=offer.id;
          opts._finalAmount=0;return c.hp}}}
    // 🎲 Aparar (etapa4): Mestre de Batalha atingido por ataque
    // CORPO A CORPO com arma pode gastar 1 dado de superioridade
    // p/ reduzir o dano em dado + mod. DES (janela de reação).
    if(opts.sourceKind==='weapon'&&opts.melee
       &&!checked.includes('parry')){
      const previewP=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      const eligP=previewP.amount>0
        ?featureReactionEligible(c,'parry',{token}):null;
      if(eligP){
        const offer=createReactionOffer({kind:'parry',char:c,
          elig:eligP,deferredDamage:deferred,
          targetTokenId:token?token.id:null,
          trigger:{amount:previewP.amount},
          triggerText:'— foi atingido por um ataque corpo a '
            +'corpo com arma e pode reduzir o dano (<b>'
            +previewP.amount+'</b>) em 1 dado de superioridade '
            +'+ mod. DES (dano pausado).'});
        if(offer){opts._deferredReaction=offer.id;
          opts._finalAmount=0;return c.hp}}}
    // 🌀 Proteção Entrópica (etapa4): Grande Antigo nv 6+ força
    // a rerrolagem com DESVANTAGEM do ataque que o acertou; se o
    // ataque passar a errar, o dano some e o próximo ataque do
    // bruxo contra o atacante tem vantagem. Sem oferta em crítico
    // (o dano dele já entrou dobrado na rolagem original).
    if(opts.sourceKind==='weapon'&&!opts.crit
       &&opts.attackTotal!==undefined&&opts.attackTotal!==null
       &&opts.attackPick!==undefined&&opts.attackPick!==null
       &&!checked.includes('entropica')){
      const previewE=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      const eligE=previewE.amount>0
        ?featureReactionEligible(c,'entropica',{token}):null;
      if(eligE){
        const atkTokE=opts.attackerToken
          ||(opts.attackerCharId?findCharToken(
            S.chars.find(x=>x.id===opts.attackerCharId)):null);
        const offer=createReactionOffer({kind:'entropica',char:c,
          elig:eligE,deferredDamage:deferred,
          targetTokenId:atkTokE?atkTokE.id:null,
          trigger:{amount:previewE.amount,
            attackTotal:opts.attackTotal,
            attackPick:opts.attackPick,
            attackerTokenId:atkTokE?atkTokE.id:null,
            attackerCharId:opts.attackerCharId||null},
          triggerText:'— foi atingido por um ataque e pode '
            +'forçar a rerrolagem com <b>desvantagem</b> '
            +'(Proteção Entrópica); se passar a errar, o dano '
            +'some (dano pausado).'});
        if(offer){opts._deferredReaction=offer.id;
          opts._finalAmount=0;return c.hp}}}
    const absorbType=absorbTypeFor(opts.dmgType);
    if(absorbType&&!checked.includes('absorb')
       &&!pendingReactionList().some(x=>x.charId===c.id
         &&x.kind==='absorb')){
      const preview=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      const elig=preview.amount>0
        ?reactionEligible(c,'absorb',
          {token,resistType:absorbType}):null;
      if(elig){
        const offer=createReactionOffer({kind:'absorb',char:c,elig,
          deferredDamage:deferred,resistType:absorbType,
          targetTokenId:token?token.id:null,
          secret:!!opts.secret&&c.kind!=='player',
          trigger:{amount:preview.amount,dmgType:absorbType},
          triggerText:'— está sofrendo <b>'+preview.amount
            +'</b> de dano de '+esc(absorbType)
            +' e a resistência vale neste dano (dano pausado).'});
        if(offer){opts._deferredReaction=offer.id;
          opts._finalAmount=0;return c.hp}}}
    // ☀️ Clarão Protetor (etapa4 rodada 2): o clérigo da Luz
    // impõe desvantagem no ataque que acertou ele (nv 1) ou um
    // aliado a 9 m (nv 6, Clarão Aprimorado) — rerrola o d20 e,
    // se virar erro, o dano some. Sem oferta em crítico.
    if(opts.sourceKind==='weapon'&&!opts.crit
       &&opts.attackTotal!==undefined&&opts.attackTotal!==null
       &&opts.attackPick!==undefined&&opts.attackPick!==null
       &&!checked.includes('clarao')){
      const previewC=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      if(previewC.amount>0){
        const cleric=S.chars.find(x=>{
          if(!featureReactionEligible(x,'clarao',
            {token:findCharToken(x)}))return false;
          if(x.id===c.id)return true;
          if(!clsLv(x,'clerigo',6))return false;
          const xt=findCharToken(x);
          return xt&&token&&tokenDistanceM(xt,token)<=9+1e-9});
        if(cleric){
          const atkTokC=opts.attackerToken
            ||(opts.attackerCharId?findCharToken(
              S.chars.find(y=>y.id===opts.attackerCharId)):null);
          const eligC=featureReactionEligible(cleric,'clarao',
            {token:findCharToken(cleric)});
          const offer=createReactionOffer({kind:'clarao',
            char:cleric,elig:eligC,deferredDamage:deferred,
            targetTokenId:atkTokC?atkTokC.id:null,
            secret:!!opts.secret&&cleric.kind!=='player',
            trigger:{amount:previewC.amount,
              attackTotal:opts.attackTotal,
              attackPick:opts.attackPick,
              protectedCharId:c.id,
              attackerTokenId:atkTokC?atkTokC.id:null},
            triggerText:'— <b>'+esc(c.name)+'</b> foi atingido '
              +'e o <b>Clarão Protetor</b> de <b>'
              +esc(cleric.name)+'</b> pode cegar o atacante: '
              +'rerrola o ataque com desvantagem (dano '
              +'pausado).'});
          if(offer){opts._deferredReaction=offer.id;
            opts._finalAmount=0;return c.hp}}}}
    // 🎭 Eu Ilusório (etapa4 rodada 2): o mago de Ilusão nv 10+
    // interpõe a própria ilusão e o ataque se perde nela.
    if(opts.sourceKind==='weapon'&&!opts.crit
       &&opts.attackTotal!==undefined&&opts.attackTotal!==null
       &&!checked.includes('eu-ilusorio')){
      const previewI=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      const eligI=previewI.amount>0
        ?featureReactionEligible(c,'eu-ilusorio',{token}):null;
      if(eligI){
        const offer=createReactionOffer({kind:'eu-ilusorio',
          char:c,elig:eligI,deferredDamage:deferred,
          targetTokenId:token?token.id:null,
          secret:!!opts.secret&&c.kind!=='player',
          trigger:{amount:previewI.amount},
          triggerText:'— foi atingido por um ataque e o <b>Eu '
            +'Ilusório</b> pode tomar o golpe no lugar dele '
            +'(dano pausado).'});
        if(offer){opts._deferredReaction=offer.id;
          opts._finalAmount=0;return c.hp}}}
    // 🛡️ Proteção Projetada (etapa4 rodada 2): mago de
    // Abjuração nv 6+ projeta o escudo dele num aliado a 9 m
    // que está sofrendo dano — o escudo absorve o que couber.
    if(amount>0&&!checked.includes('ward')){
      const previewW=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      if(previewW.amount>0){
        const abj=S.chars.find(x=>{
          if(x.id===c.id)return false;
          if(!featureReactionEligible(x,'ward',
            {token:findCharToken(x)}))return false;
          const xt=findCharToken(x);
          return xt&&token&&tokenDistanceM(xt,token)<=9+1e-9});
        if(abj){
          const eligW=featureReactionEligible(abj,'ward',
            {token:findCharToken(abj)});
          const offer=createReactionOffer({kind:'ward',char:abj,
            elig:eligW,deferredDamage:deferred,
            targetTokenId:token?token.id:null,
            secret:!!opts.secret&&abj.kind!=='player',
            trigger:{amount:previewW.amount},
            triggerText:'— <b>'+esc(c.name)+'</b> está sofrendo '
              +'<b>'+previewW.amount+'</b> de dano e a '
              +'<b>Proteção Projetada</b> de <b>'+esc(abj.name)
              +'</b> pode absorver com o escudo arcano dele '
              +'(dano pausado).'});
          if(offer){opts._deferredReaction=offer.id;
            opts._finalAmount=0;return c.hp}}}}
    // 🍃 Amortecer Elementos (etapa4 rodada 2): clérigo da
    // Natureza nv 6+ dá resistência a UM dano elemental a ele
    // mesmo ou a um aliado a 9 m (o dano cai pela metade).
    if(amount>0&&!checked.includes('dampen')
       &&ABSORB_DMG_TYPES.includes(normDmgType(opts.dmgType))){
      const previewD=modifyDamageAmount({char:c,token,amount,
        dmgType:opts.dmgType,sourceKind:opts.sourceKind});
      if(previewD.amount>0){
        const nat=S.chars.find(x=>{
          if(!featureReactionEligible(x,'dampen',
            {token:findCharToken(x)}))return false;
          if(x.id===c.id)return true;
          const xt=findCharToken(x);
          return xt&&token&&tokenDistanceM(xt,token)<=9+1e-9});
        if(nat){
          const eligD=featureReactionEligible(nat,'dampen',
            {token:findCharToken(nat)});
          const offer=createReactionOffer({kind:'dampen',
            char:nat,elig:eligD,deferredDamage:deferred,
            targetTokenId:token?token.id:null,
            secret:!!opts.secret&&nat.kind!=='player',
            trigger:{amount:previewD.amount,
              dmgType:opts.dmgType},
            triggerText:'— <b>'+esc(c.name)+'</b> está sofrendo '
              +'<b>'+previewD.amount+'</b> de dano elemental e o '
              +'<b>Amortecer Elementos</b> de <b>'+esc(nat.name)
              +'</b> pode cortar esse dano pela metade (dano '
              +'pausado).'});
          if(offer){opts._deferredReaction=offer.id;
            opts._finalAmount=0;return c.hp}}}}}
  const mod=modifyDamageAmount({char:c,token,amount,
    dmgType:opts.dmgType,sourceKind:opts.sourceKind,
    attackerChar:opts.attackerChar||(opts.attackerCharId
      ?S.chars.find(x=>x.id===opts.attackerCharId):null)});
  amount=mod.amount;opts._finalAmount=amount;opts._damageNotes=mod.notes;
  // 🍃 Queda Lenta (etapa2): monge nv 4+ reduz o dano de QUEDA
  // em 5 × o nível de monge (reação automática do livro — sem
  // janela, ele só não usa se o mestre disser).
  if(isFallDamage(opts)&&clsLv(c,'monge',4)&&amount>0){
    const redSL=Math.min(amount,5*Math.max(1,+c.level||1));
    if(redSL>0){amount-=redSL;opts._finalAmount=amount;
      mod.notes.push('🍃 <b>Queda Lenta</b>: −'+redSL
        +' de dano de queda (5 × nível de monge)');opts._damageNotes
        =mod.notes}}
  if(mod.notes.length&&!opts.quietNotes)
    actionChat('Sistema',mod.notes.join('<br>')+' em <b>'
      +esc(c.name)+'</b>.',opts);
  const wasAbove=c.hp>0;
  // 🛡️ Proteção Arcana (etapa4 rodada 2): o escudo do mago de
  // Abjuração absorve o dano ANTES de ele chegar aos PV (o
  // escudo se repõe quando ele conjura magias de Abjuração —
  // gancho no performCast).
  if(amount>0&&classKeyOfChar(c)==='mago'
     &&subclassKeyOf(c)==='abjuracao'&&clsLv(c,'mago',2)){
    const wardRes=ensureResource(c,
      'Proteção Arcana (PV do escudo)');
    if(wardRes){const leftW=Math.max(0,wardRes.total-wardRes.used);
      if(leftW>0){const absorbedW=Math.min(amount,leftW);
        wardRes.used+=absorbedW;amount-=absorbedW;
        opts._finalAmount=amount;
        actionChat('Sistema','🛡️ <b>Proteção Arcana</b>: o '
          +'escudo de <b>'+esc(c.name)+'</b> absorve <b>'
          +absorbedW+'</b> de dano (escudo restante: '
          +Math.max(0,wardRes.total-wardRes.used)+' PV).',opts)}}}
  const ward=effectsOfChar(c).find(e=>e.deathWard);
  if(ward&&wasAbove&&amount>=c.hp){
    amount=Math.max(0,c.hp-1);
    endActiveEffect(ward,'proteção consumida',{silent:true});
    actionChat('Sistema','❤️ <b>Proteção contra a Morte</b>: <b>'
      +esc(c.name)+'</b> cai a <b>1 PV</b> em vez de 0.',opts)}
  const retaliation=retaliationForHit(c,token,
    opts.attackerChar||(opts.attackerCharId
      ?S.chars.find(x=>x.id===opts.attackerCharId):null),
    opts.attackerToken||null,!!opts.melee,opts);
  // 🐺 Forma Selvagem (anim12): o dano cai primeiro nos PV da forma;
  // o que passar do fim da forma atravessa p/ os PV verdadeiros.
  const suffered=amount;
  if(amount>0&&c.wildShape&&typeof applyWildShapeDamage==='function'){
    const wr=applyWildShapeDamage(c,amount,opts);
    amount=wr.carry;opts._finalAmount=amount;
    if(wr.note)mod.notes.push(wr.note)}
  // 🔥 Fúria se mantém ao sofrer dano (anim12) — dano absorvido
  // pela Forma Selvagem também conta: ele sofreu o golpe.
  if(suffered>0&&typeof isRaging==='function'&&isRaging(c))
    markRageActivity(c,'hurt');
  // ETAPA 6: registra os TIPOS de dano sofridos desde o último
  // turno dele — é a trava da Regeneração (ex.: troll não
  // regenera se sofreu fogo/ácido). Limpo em
  // processMonsterTurnStart.
  if(amount>0&&opts&&typeof opts==='object'&&opts.dmgType){
    const dt=normFxName(opts.dmgType);
    if(dt){c.dmgTypesSinceRegen=c.dmgTypesSinceRegen||[];
      if(!c.dmgTypesSinceRegen.includes(dt))
        c.dmgTypesSinceRegen.push(dt)}}
  const hpBeforePool=c.hp;
  applyDamageToPool(c,amount);syncTokenHp(c);
  // 🔥 Fúria Implacável (etapa2): bárbaro nv 11+ EM FÚRIA que
  // cairia a 0 PV faz resistência de CON (CD 10, +5 por uso desde
  // o último descanso): sucesso = fica com 1 PV. Não vale contra
  // morte instantânea (sobra de dano ≥ PV máx.) nem na forma
  // selvagem (o dano ali é da forma, não dele).
  if(c.hp<=0&&amount>0&&!c.wildShape&&clsLv(c,'barbaro',11)
     &&typeof isRaging==='function'&&isRaging(c)
     &&(amount-hpBeforePool)<Math.max(1,+c.hpMax||1)){
    const usesRR=+c.relentlessUses||0,dcRR=10+5*usesRR;
    const bonusRR=saveBonus(c,'CON')+auraProtectionBonus(c,token);
    const rollRR=rollD20Check(bonusRR,'normal');
    const okRR=rollRR.total>=dcRR;c.relentlessUses=usesRR+1;
    if(okRR){c.hp=1;syncTokenHp(c)}
    actionChat('Sistema','🔥 <b>FÚRIA IMPLACÁVEL!</b> <b>'
      +esc(c.name)+'</b> cairia a 0 PV em fúria — resistência de '
      +'CON: d20 ['+rollRR.pick+'] '+fmtMod(bonusRR)+' = <b>'
      +rollRR.total+'</b> vs CD '+dcRR+' → '
      +(okRR?'✅ <b>SEGURA COM 1 PV!</b> (a CD sobe p/ '
        +(dcRR+5)+' até o próximo descanso)'
        :'❌ caiu desta vez (a CD sobe p/ '+(dcRR+5)
        +' até o próximo descanso)'),opts)}
  // 🌟 Sentinela Imortal (etapa4 rodada 2): paladino dos
  // Anciões nv 15+ que cairia a 0 PV fica com 1 PV (1×/descanso
  // longo; não vale contra morte instantânea).
  if(c.hp<=0&&amount>0&&!c.wildShape&&clsLv(c,'paladino',15)
     &&subclassKeyOf(c)==='ancioes'
     &&resourceLeft(c,'Sentinela Imortal')>0
     &&(amount-hpBeforePool)<Math.max(1,+c.hpMax||1)){
    spendResource(c,'Sentinela Imortal');
    c.hp=1;syncTokenHp(c);
    actionChat('Sistema','🌟 <b>SENTINELA IMORTAL!</b> <b>'
      +esc(c.name)+'</b> cairia a 0 PV — a luz ancestral o '
      +'segura com <b>1 PV</b> (1×/descanso longo).',opts)}
  afterDamageEffects(c,amount,{...opts,wasAbove});
  if(amount>0)applyRetaliation(retaliation,opts);
  // Repreensão Infernal: oferta depois do dano sofrido, sem desfazer.
  if(amount>0&&!opts.noReactionOffers
     &&!(opts.reactionChecked||[]).includes('hellish'))
    maybeOfferHellish(c,token,amount,opts);
  // 🌩️ Ira da Tempestade (etapa4 rodada 2): oferta depois do
  // dano sofrido, sem desfazer — quem bateu corpo a corpo no
  // clérigo da Tempestade pode tomar 2d8 de dano elétrico.
  if(amount>0&&!opts.noReactionOffers&&opts.melee
     &&opts.sourceKind==='weapon'
     &&!(opts.reactionChecked||[]).includes('wrathstorm'))
    maybeOfferWrathstorm(c,token,amount,opts);
  // 💀 Colheita Sombria (etapa4 rodada 2): o necromante que
  // derruba uma criatura com MAGIA (que não seja ele mesmo)
  // recupera PV = 2 × nível da magia (3 × se for de
  // Necromancia), 1× por turno.
  if(wasAbove&&c.hp<=0&&amount>0&&opts.sourceKind==='spell'){
    const atkC=opts.attackerChar||(opts.attackerCharId
      ?S.chars.find(x=>x.id===opts.attackerCharId):null);
    if(atkC&&atkC.id!==c.id&&atkC.hp>0
       &&classKeyOfChar(atkC)==='mago'
       &&subclassKeyOf(atkC)==='necromancia'&&clsLv(atkC,'mago',2)
       &&!sub2TurnMark(atkC,'colheita')){
      const sp=(atkC.spells||[]).find(s=>s.name===opts.source);
      if(sp&&sp.level>=1){
        const healAmt=(sp.school==='Necromancia'?3:2)*sp.level;
        healChar(atkC,healAmt,opts);
        actionChat('Sistema','💀 <b>Colheita Sombria</b>: a '
          +'magia de <b>'+esc(atkC.name)+'</b> derrubou <b>'
          +esc(c.name)+'</b> — ele drena a essência e recupera '
          +'<b>'+healAmt+' PV</b>.',opts)}}}
  // 🌩️ Golpe Relâmpago (etapa4 rodada 2): dano ELÉTRICO causado
  // pelo clérigo da Tempestade nv 6+ empurra a criatura (Grande
  // ou menor, a até 3 m dele) por 3 m.
  if(amount>0&&normDmgType(opts.dmgType)==='eletrico'&&token){
    const atkC2=opts.attackerChar||(opts.attackerCharId
      ?S.chars.find(x=>x.id===opts.attackerCharId):null);
    const atkT2=opts.attackerToken
      ||(atkC2?findCharToken(atkC2):null);
    if(atkC2&&atkT2&&classKeyOfChar(atkC2)==='clerigo'
       &&subclassKeyOf(atkC2)==='tempestade'
       &&clsLv(atkC2,'clerigo',6)&&(token.size||1)<=2
       &&tokenDistanceM(atkT2,token)<=3+1e-9){
      const pr=pushToken(token,atkT2,3,opts);
      if(pr&&pr.movedM>0)actionChat('Sistema','🌩️ <b>Golpe '
        +'Relâmpago</b>: <b>'+esc(c.name)+'</b> é empurrado '
        +fmtM1(pr.movedM)+' pela descarga de <b>'
        +esc(atkC2.name)+'</b>.',opts)}}
  // ===== ETAPA 4: ganchos depois do dano =====
  // 👁️ Escudo Mental (Grande Antigo nv 10+): quem causa dano
  // PSÍQUICO nele sofre o mesmo dano psíquico de volta.
  if(amount>0&&!opts.noRetaliation
     &&normDmgType(opts.dmgType)==='psiquico'
     &&subclassKeyOf(c)==='grande-antigo'&&clsLv(c,'bruxo',10)){
    const atkTokG=opts.attackerToken
      ||(opts.attackerCharId?findCharToken(
        S.chars.find(x=>x.id===opts.attackerCharId)):null);
    const atkCharG=opts.attackerChar
      ||(opts.attackerCharId
        ?S.chars.find(x=>x.id===opts.attackerCharId):null);
    if(atkTokG&&(atkCharG!==c)){
      actionChat('Sistema','👁️ <b>Escudo Mental</b>: o dano '
        +'psíquico volta p/ <b>'+esc(atkTokG.name)+'</b> (<b>'
        +amount+'</b>).',opts);
      if(atkCharG)damageChar(atkCharG,amount,
        {dmgType:'psíquico',sourceKind:'spell',
         source:'Escudo Mental',noRetaliation:true,
         noReactionOffers:true});
      else damageToken(atkTokG,amount,
        {dmgType:'psíquico',sourceKind:'spell',
         source:'Escudo Mental',noRetaliation:true,
         noReactionOffers:true})}}
  // 🗡️ Maldição da Lâmina Maldita: o amaldiçoado CAIU — o bruxo
  // recupera CAR + nível de bruxo; no nv 14 (Mestre das
  // Maldições) a maldição pode passar p/ outra criatura a 9 m.
  if(wasAbove&&c.hp<=0){
    S.chars.filter(w=>w.id!==c.id&&w.hp>0)
      .forEach(w=>{
        const fx=curseEffectOn(w,c);if(!fx)return;
        const cura=modOf(w.attrs.CAR)+Math.max(1,+w.level||1);
        healChar(w,cura,opts);
        actionChat(w.name,'🗡️ <b>Maldição da Lâmina Maldita</b>: '
          +'<b>'+esc(c.name)+'</b> caiu — <b>'+esc(w.name)
          +'</b> recupera <b>'+cura+'</b> PV (CAR '
          +fmtMod(modOf(w.attrs.CAR))+' + nível '
          +Math.max(1,+w.level||1)+').',opts);
        let transferiu=false;
        if(clsLv(w,'bruxo',14)){
          const wTok=findCharToken(w);
          const mortoTok=token;
          const cand=S.scenes.flatMap(sc=>sc.tokens)
            .filter(t=>t.id!==(mortoTok?mortoTok.id:null)
              &&(!wTok||t.id!==wTok.id)
              &&(t.hp===undefined||t.hp>0)
              &&(!charOfToken(t)||charOfToken(t).hp>0)
              &&wTok&&tokenDistanceM(mortoTok||wTok,t)<=9+1e-9)
            .sort((a,b)=>tokenDistanceM(mortoTok||wTok,a)
              -tokenDistanceM(mortoTok||wTok,b))[0];
          if(cand&&mortoTok){
            fx.markCharId=charOfToken(cand)
              ?charOfToken(cand).id:null;
            fx.markTokenId=cand.id;
            fx.note='Alvo amaldiçoado: '+cand.name+' (transferida '
              +'pelo Mestre das Maldições). Ataques do bruxo '
              +'contra ele somam +'+charProfBonus(w)
              +' no dano e têm crítico no 19–20.';
            transferiu=true;
            actionChat(w.name,'🗡️ <b>Mestre das Maldições</b>: a '
              +'maldição passa p/ <b>'+esc(cand.name)+'</b> sem '
              +'gastar uso.',opts)}}
        if(!transferiu)endActiveEffect(fx,
          'o alvo amaldiçoado caiu',{silent:true,keepTemp:true})})}
  // 🌫️ Névoa de Fuga / 🩸 Retaliação: ofertas DEPOIS do dano
  // (como a Repreensão Infernal — não desfazem nada).
  if(amount>0&&!opts.noReactionOffers){
    if(!(opts.reactionChecked||[]).includes('nevoa'))
      maybeOfferNevoa(c,token,opts);
    if(!(opts.reactionChecked||[]).includes('retaliation'))
      maybeOfferRetaliacao(c,token,opts)}
  return c.hp}
// Dano de queda detectável p/ Queda Suave (mestre/macros): marca a
// fonte como queda e o damageChar abre a janela antes de aplicar.
function applyFallDamage(c,amount,opts){opts=opts||{};
  return damageChar(c,amount,
    {...opts,sourceKind:'fall',source:opts.source||'Queda',
     dmgType:opts.dmgType||'contundente'})}
function healChar(c,amount,opts){opts=opts||{};
  const wasAtOrBelowZero=c.hp<=0;
  // 🐺 Na Forma Selvagem, a cura vai p/ os PV da forma (anim12).
  if(c.wildShape&&amount>0){
    c.wildShape.hp=Math.min(c.wildShape.hpMax,
      c.wildShape.hp+Math.max(0,+amount||0));
    syncTokenHp(c);
    afterHealEffects(c,amount,{...opts,wasAtOrBelowZero});
    return c.wildShape.hp}
  applyHealToPool(c,amount);syncTokenHp(c);
  afterHealEffects(c,amount,{...opts,wasAtOrBelowZero});return c.hp}
function rollModeFor(c,ev){return ev&&ev.shiftKey?'adv':ev&&ev.altKey?'dis'
  :(sheetRollMode[c.id]||'normal')}
function sendCharAction(payload){
  if(!isGM()&&FB.connected&&typeof syncPlayerAction==='function')
    syncPlayerAction({type:'charAction',...payload})}
function optimisticWrap(fn){const optimistic=!isGM()&&FB.connected;
  if(optimistic)suppressChatSync++;
  try{return fn()}finally{if(optimistic)suppressChatSync--}}

// ---------- Magias de reação: NUNCA automáticas ----------
// Regra da mesa: quando o gatilho acontece, o jogador elegível recebe
// uma janela não-modal "Usar reação?" (janela flutuante + botões no
// chat) com contagem regressiva. Espaço e reação só são gastos se ele
// aceitar; Passar/expirar não gasta nada e o jogo segue. O mestre pode
// resolver por qualquer um (Usar/Passar) e o timeout resolve sozinho
// no cliente autoridade (mestre; sem multiplayer, o cliente local).
// Sequência dos gatilhos: Contramágica pausa a conjuração antes de
// resolver; Escudo Arcano pausa o dano do ataque que acertou;
// Absorver Elementos/Queda Suave pausam o dano que disparou (a
// resistência vale naquele dano / a queda não fere); Repreensão
// Infernal é oferecida DEPOIS do dano sofrido, sem desfazer nada.
// Multiplayer: a oferta viaja no estado do jogador
// (pendingReactions na whitelist do buildPlayerState, só oferta/
// decisão de PJ, sem segredo) e também nos botões do chat; a decisão
// do jogador volta pelo canal próprio charAction kind:'reaction'
// (offerId + use/pass) e o mestre valida dono/elegibilidade/espaço
// em resolveReactionOffer — que continua sendo a verdade. Os canais
// antigos ('spell'/'shieldReact' casando com a oferta e 'concSave'
// com id 'rxn-') seguem aceitos p/ cliente antigo.
const REACTION_DEFS={
  hellish:{icon:'🔥',label:'Repreensão Infernal',rangeM:18,
    names:['repreensao infernal','reprensao infernal']},
  shield:{icon:'🛡️',label:'Escudo Arcano',rangeM:0,
    names:['escudo arcano']},
  counterspell:{icon:'🛑',label:'Contramagia',rangeM:18,
    names:['contramagia','contra-magia']},
  absorb:{icon:'🌀',label:'Absorver Elementos',rangeM:0,
    names:['absorver elementos']},
  feather:{icon:'🪂',label:'Queda Suave',rangeM:18,
    names:['queda suave']},
  // Etapa 2: reações de CARACTERÍSTICA (sem magia/espaço — custam
  // só a reação). feature:true muda a elegibilidade e os textos.
  uncanny:{icon:'🥷',label:'Esquiva Sobrenatural',rangeM:0,
    feature:true,names:[]},
  deflect:{icon:'🙌',label:'Defletir Projéteis',rangeM:0,
    feature:true,names:[]},
  // Etapa 4: reações das subclasses (Mestre de Batalha, Berserker,
  // Arquifada e Grande Antigo).
  parry:{icon:'🎲',label:'Aparar (manobra)',rangeM:0,
    feature:true,names:[]},
  retaliation:{icon:'🩸',label:'Retaliação',rangeM:0,
    feature:true,names:[]},
  nevoa:{icon:'🌫️',label:'Névoa de Fuga',rangeM:0,
    feature:true,names:[]},
  entropica:{icon:'🌀',label:'Proteção Entrópica',rangeM:0,
    feature:true,names:[]},
  riposte:{icon:'⚔️',label:'Responder (Riposte)',rangeM:0,
    feature:true,names:[]},
  // ETAPA 5: reações dos TALENTOS.
  duelist:{icon:'🤺',label:'Duelista Defensivo',rangeM:0,
    feature:true,names:[]},
  mageslayer:{icon:'🗡️',label:'Matador de Magos',rangeM:0,
    feature:true,names:[]},
  // ETAPA 4 RODADA 2: reações das subclasses das demais classes.
  cutting:{icon:'🎵',label:'Palavras Cortantes',rangeM:18,
    feature:true,names:[]},
  valorac:{icon:'🎵',label:'Inspiração em Combate (CA)',rangeM:0,
    feature:true,names:[]},
  clarao:{icon:'☀️',label:'Clarão Protetor',rangeM:9,
    feature:true,names:[]},
  wrathstorm:{icon:'🌩️',label:'Ira da Tempestade',rangeM:0,
    feature:true,names:[]},
  dampen:{icon:'🍃',label:'Amortecer Elementos',rangeM:9,
    feature:true,names:[]},
  ward:{icon:'🛡️',label:'Proteção Projetada',rangeM:9,
    feature:true,names:[]},
  'alma-vinganca':{icon:'⚔️',label:'Alma de Vingança',rangeM:0,
    feature:true,names:[]},
  gigante:{icon:'🗡️',label:'Matador de Gigantes',rangeM:0,
    feature:true,names:[]},
  oportunista:{icon:'🥋',label:'Oportunista',rangeM:0,
    feature:true,names:[]},
  'eu-ilusorio':{icon:'🎭',label:'Eu Ilusório',rangeM:0,
    feature:true,names:[]}};
const ABSORB_DMG_TYPES=['acido','gelido','fogo','relampago',
  'eletrico','trovejante','trovao'];
let reactionTimers={},reactionWindowTimer=null;
const dismissedReactionIds=new Set();
function reactionAuthority(){
  try{return isGM()||!(typeof FB!=='undefined'&&FB&&FB.connected)}
  catch(e){return true}}
function reactionSession(){try{return SESSION}catch(e){return null}}
function reactionTimeoutMs(opts){opts=opts||{};
  if(opts.timeoutMs>0)return Math.max(50,Math.min(300000,opts.timeoutMs));
  const s=S.settings&&+S.settings.reactionTimeoutSec;
  return (s>=5&&s<=120?s:30)*1000}
function pendingReactionList(){
  if(!Array.isArray(S.pendingReactions))S.pendingReactions=[];
  return S.pendingReactions}
function pendingReactionGroups(){
  if(!Array.isArray(S.pendingReactionGroups))S.pendingReactionGroups=[];
  return S.pendingReactionGroups}
function reactionKeyForSpell(spell){
  const n=normFxName(spell&&spell.name);
  for(const key of Object.keys(REACTION_DEFS))
    if(REACTION_DEFS[key].names.includes(n))return key;
  return null}
function findReactionSpell(c,key){
  if(!c||!REACTION_DEFS[key])return null;
  return (c.spells||[]).find(sp=>reactionKeyForSpell(sp)===key)||null}
function absorbTypeFor(dmgType){
  // Mantém o tipo normalizado da fonte (elétrico/trovão/gélido) p/
  // a resistência casar em modifyDamageAmount.
  const t=normDmgType(dmgType);
  return ABSORB_DMG_TYPES.includes(t)?t:null}
function isFallDamage(opts){opts=opts||{};
  return opts.sourceKind==='fall'
    ||normFxName(opts.source).includes('queda')
    ||normFxName(opts.dmgType).includes('queda')}
// O observador enxerga o alvo? Parede/porta, token oculto, névoa de
// guerra (p/ jogador), cego, invisível e escuridão/névoa mágica.
function reactionCanSee(obsChar,obsToken,tgtToken,tgtChar){
  if(!obsToken||!tgtToken)return false;
  if(obsToken.id===tgtToken.id)return true;
  if(!tgtToken.visible)return false;
  if(obsChar&&obsChar.kind==='player'
     &&typeof tokenInFog==='function'&&tokenInFog(tgtToken))return false;
  const oc=tokenCenterOf(obsToken),tc=tokenCenterOf(tgtToken);
  if(!hasLineOfSight(oc.x,oc.y,tc.x,tc.y,scene().walls||[]))return false;
  const traits=sightTraitsOf(obsChar);
  if(tokenConds(obsToken).includes('cego')&&!traits.blindsight)
    return false;
  if(tokenConds(tgtToken).includes('invisivel')
     &&!traits.blindsight&&!traits.truesight)return false;
  if(darknessAttackFactors(obsToken,tgtToken,obsChar,tgtChar).atkBlind)
    return false;
  return true}
// Elegibilidade completa: magia na ficha (conhecida/preparada/inata —
// nesta mesa magia na ficha é magia disponível), espaço livre, reação
// livre, consciente, sem efeito "sem reações", sem Silêncio p/
// componente verbal, distância e visão quando o gatilho pede.
function markReactionUsed(c,token){
  if(!S.combat.active)return false;
  const tk=token||findCharToken(c);
  const entry=tk?combatEntryForToken(tk):null;
  if(!entry)return false;
  entryEcon(entry).reactionUsed=true;return true}
// 🙌 Defletir Projéteis zerou o dano: o monge PODE gastar 1 ki p/
// devolver o projétil (botão no chat — só gasta se clicar).
function pendingDeflectList(){if(!Array.isArray(S.pendingDeflect))
  S.pendingDeflect=[];return S.pendingDeflect}
function offerDeflectThrow(c,rec,opts){opts=opts||{};
  if(!rec.deferredDamage||resourceLeft(c,'Ki')<=0)return null;
  const atkId=rec.deferredDamage.opts
    ?rec.deferredDamage.opts.attackerCharId:null;
  const atkTokId=rec.deferredDamage.opts
    ?rec.deferredDamage.opts.attackerTokenId:null;
  if(!atkId&&!atkTokId)return null;
  const pend={id:'deflect-'+uid(),monkId:c.id,
    attackerCharId:atkId,attackerTokenId:atkTokId,
    createdAt:Date.now()};
  pendingDeflectList().push(pend);
  actionChat('Sistema','🙌 <b>'+esc(c.name)+'</b> segurou o '
    +'projétil! Pode gastar <b>1 ki</b> p/ devolvê-lo como ataque: '
    +'<button class="chatbtn" data-chat-action="deflect-throw"'
    +' data-state-kind="deflect" data-state-id="'+pend.id+'"'
    +' title="Gastar 1 ki e jogar o projétil de volta no atacante">'
    +'↩️ Devolver projétil (1 ki)</button> '
    +'<span class="small">(alcance 6/18 m; se não clicar, nada é '
    +'gasto)</span>',opts);
  save();return pend}
function deflectThrowBack(pendingId,opts){opts=opts||{};
  const pend=pendingDeflectList().find(x=>x.id===pendingId);
  if(!pend)return null;
  S.pendingDeflect=pendingDeflectList().filter(x=>x.id!==pendingId);
  const c=S.chars.find(x=>x.id===pend.monkId);
  if(!c||!clsLv(c,'monge',3))return null;
  const atkChar=pend.attackerCharId
    ?S.chars.find(x=>x.id===pend.attackerCharId):null;
  const atkTok=pend.attackerTokenId
    ?tokenByIdAnyScene(pend.attackerTokenId)
    :(atkChar?findCharToken(atkChar):null);
  if(!atkTok||(atkChar&&!(atkChar.hp>0)))
    {actionChat('Sistema','🙌 O alvo do projétil devolvido por <b>'
      +esc(c.name)+'</b> não está mais de pé — nada gasto.',opts);
     save();return{ok:false,reason:'target'}}
  const myTok=findCharToken(c);
  const dist=myTok?tokenDistanceM(myTok,atkTok):null;
  if(dist!==null&&dist>18+1e-9)
    {actionChat('Sistema','🙌 <b>'+esc(c.name)+'</b> não devolve: '
      +'o atacante está a '+fmtM(dist)+' (máx. 18 m) — nada gasto.',
      opts);save();return{ok:false,reason:'range'}}
  const res=spendResource(c,'Ki');
  if(!res){actionChat('Sistema','🙌 <b>'+esc(c.name)
    +'</b> está sem ki p/ devolver o projétil.',opts);
    save();return{ok:false,reason:'ki'}}
  const un=(c.attacks||[]).find(a=>a.id==='desarmado');
  const bonus=un?+un.bonus||0:charProfBonus(c)
    +Math.max(modOf(c.attrs.FOR),modOf(c.attrs.DES));
  const dice=makeDice(opts);
  const mode=dist!==null&&dist>6?'dis':'normal';
  const roll=dice.d20(mode,bonus);
  const ac=atkChar?effectiveAcForChar(atkChar)
    :effectiveAcForToken(atkTok);
  const hit=roll.crit?true:roll.fail?false:roll.total>=ac;
  let html='🙌 <b>'+esc(c.name)+'</b> gasta <b>1 ki</b> e '
    +'<b>DEVOLVE o projétil</b> em <b>'
    +esc(atkChar?atkChar.name:atkTok.name)+'</b>: d20'
    +(mode==='dis'?' (desvantagem — distância): ['
      +roll.rolls.join(', ')+'] → '+roll.pick:' ['+roll.pick+']')
    +' '+fmtMod(bonus)+' = <b>'+roll.total+'</b> vs CA '+ac+' → '
    +(hit?'✅ <b>ACERTOU!</b>':'❌ <b>errou</b>')
    +' · Ki restante: <b>'+(res.total-res.used)+'/'+res.total+'</b>.';
  let dmgTotal=0;
  if(hit){const formula=un?un.dmgFormula:'1d4';
    const dmg=rollDiceFormula(formula,{crit:roll.crit,
      dieFn:dice.die});
    dmgTotal=Math.max(0,dmg.total);
    html+='<br>🩸 '+dmg.text+' = <b>'+dmgTotal+'</b> '
      +esc((un&&un.dmgType)||'contundente')+'.';
    const dOpts={dmgType:(un&&un.dmgType)||'contundente',
      source:'Defletir Projéteis (devolvido)',sourceKind:'weapon',
      melee:false,crit:roll.crit,attackerChar:c,attackerCharId:c.id,
      targetToken:atkTok};
    if(atkChar)damageChar(atkChar,dmgTotal,dOpts);
    else damageToken(atkTok,dmgTotal,dOpts)}
  actionChat(c.name,html,opts);
  save();renderChars();renderEditor();draw();
  return{ok:true,hit,damage:dmgTotal,rolls:dice.recorded}}
// Elegibilidade das reações de CARACTERÍSTICA (etapa2): sem
// magia — classe/nível certos, vivo, não incapacitado, reação
// livre no combate. Devolve {feature:true,token} no mesmo formato.
function featureReactionEligible(c,key,ctx){ctx=ctx||{};
  if(!c)return null;
  migrateCharStage3(c);
  if(key==='uncanny'&&!(clsLv(c,'ladino',5)
     // 🏹 Defesa do Caçador Superior (etapa4 rodada 2): a
     // escolha 'esquiva' do caçador nv 15 funciona como Esquiva
     // Sobrenatural.
     ||(clsLv(c,'patrulheiro',15)&&subclassKeyOf(c)==='cacador'
       &&c.choices&&c.choices.hunterSuperior==='esquiva')))
    return null;
  if(key==='deflect'&&!clsLv(c,'monge',3))return null;
  // ETAPA 4: elegibilidade das reações de subclasse.
  if(key==='parry'&&!(classKeyOfChar(c)==='guerreiro'
     &&subclassKeyOf(c)==='mestre-batalha'&&clsLv(c,'guerreiro',3)
     &&superiorityLeft(c)>0))return null;
  if(key==='retaliation'&&!(subclassKeyOf(c)==='berserker'
     &&clsLv(c,'barbaro',14)))return null;
  if(key==='nevoa'&&!(subclassKeyOf(c)==='arquifada'
     &&clsLv(c,'bruxo',6)
     &&resourceLeft(c,'Névoa de Fuga')>0))return null;
  if(key==='entropica'&&!(subclassKeyOf(c)==='grande-antigo'
     &&clsLv(c,'bruxo',6)
     &&resourceLeft(c,'Proteção Entrópica')>0))return null;
  if(key==='riposte'&&!(classKeyOfChar(c)==='guerreiro'
     &&subclassKeyOf(c)==='mestre-batalha'&&clsLv(c,'guerreiro',3)
     &&superiorityLeft(c)>0))return null;
  // ETAPA 5: Duelista Defensivo pede o talento + uma arma de
  // acuidade corpo a corpo na ficha (empunhada, na prática).
  if(key==='duelist'&&!(hasFeat(c,'Duelista Defensivo')
     &&(c.attacks||[]).some(a=>/acuidade/.test(a.props||'')
       &&(+a.rangeM||1.5)<=3)))return null;
  // ETAPA 5: Matador de Magos pede o talento + um ataque corpo
  // a corpo qualquer.
  if(key==='mageslayer'&&!(hasFeat(c,'Matador de Magos')
     &&firstMeleeAttack(c)))return null;
  // ETAPA 4 RODADA 2: reações das subclasses.
  if(key==='cutting'&&!(classKeyOfChar(c)==='bardo'
     &&subclassKeyOf(c)==='conhecimento'&&clsLv(c,'bardo',3)
     &&resourceLeft(c,'Inspiração de Bardo')>0))return null;
  if(key==='valorac'){
    // Quem decide é o DONO da inspiração (o aliado inspirado por
    // um bardo da Bravura); NÃO gasta a reação dele (o dado é que
    // se consome) — por isso retorna ANTES da trava genérica de
    // reação usada no fim desta função.
    const insp=effectsOfChar(c).find(e=>e.key==='inspiracao-bardo');
    const bard=insp?S.chars.find(x=>x.id===insp.casterCharId):null;
    if(!(bard&&classKeyOfChar(bard)==='bardo'
       &&subclassKeyOf(bard)==='bravura'&&clsLv(bard,'bardo',3)))
      return null;
    if(!(c.hp>0)||isIncapacitated(charConds(c)))return null;
    const vToken=ctx.token||findCharToken(c,ctx.tokenId);
    return{feature:true,token:vToken,noReactionCost:true,
      spell:{id:'',name:REACTION_DEFS[key].label},slotLevel:0}}
  if(key==='clarao'&&!(classKeyOfChar(c)==='clerigo'
     &&subclassKeyOf(c)==='luz'&&clsLv(c,'clerigo',1)
     &&resourceLeft(c,'Clarão Protetor')>0))return null;
  if(key==='wrathstorm'&&!(classKeyOfChar(c)==='clerigo'
     &&subclassKeyOf(c)==='tempestade'&&clsLv(c,'clerigo',1)
     &&resourceLeft(c,'Ira da Tempestade')>0))return null;
  if(key==='dampen'&&!(classKeyOfChar(c)==='clerigo'
     &&subclassKeyOf(c)==='natureza'&&clsLv(c,'clerigo',6)))
    return null;
  if(key==='ward'&&!(classKeyOfChar(c)==='mago'
     &&subclassKeyOf(c)==='abjuracao'&&clsLv(c,'mago',6)
     &&resourceLeft(c,'Proteção Arcana (PV do escudo)')>0))
    return null;
  if(key==='alma-vinganca'&&!(classKeyOfChar(c)==='paladino'
     &&subclassKeyOf(c)==='vinganca'&&clsLv(c,'paladino',15)
     &&firstMeleeAttack(c)))return null;
  if(key==='gigante'&&!(classKeyOfChar(c)==='patrulheiro'
     &&subclassKeyOf(c)==='cacador'&&clsLv(c,'patrulheiro',3)
     &&(c.choices&&c.choices.hunterPrey)==='gigantes'
     &&firstMeleeAttack(c)))return null;
  if(key==='oportunista'&&!(classKeyOfChar(c)==='monge'
     &&subclassKeyOf(c)==='sombra'&&clsLv(c,'monge',17)
     &&(c.attacks||[]).some(a=>a.id==='desarmado'
       ||/desarmado/i.test(a.name||''))))return null;
  if(key==='eu-ilusorio'&&!(classKeyOfChar(c)==='mago'
     &&subclassKeyOf(c)==='ilusao'&&clsLv(c,'mago',10)
     &&resourceLeft(c,'Eu Ilusório')>0))return null;
  if(!(c.hp>0))return null;
  if(isIncapacitated(charConds(c)))return null;
  if(effectsOfChar(c).some(e=>e.noReaction))return null;
  const token=ctx.token||findCharToken(c,ctx.tokenId);
  if(S.combat.active){
    const entry=token?combatEntryForToken(token):null;
    if(entry&&entryEcon(entry).reactionUsed)return null;
    if(!entry&&c.kind==='player')return null}
  return{feature:true,token,
    spell:{id:'',name:REACTION_DEFS[key].label},slotLevel:0}}
function reactionEligible(c,key,ctx){ctx=ctx||{};
  const def=REACTION_DEFS[key];if(!c||!def)return null;
  if(def.feature)return featureReactionEligible(c,key,ctx);
  migrateCharStage3(c);
  const spell=findReactionSpell(c,key);if(!spell)return null;
  if(!(c.hp>0))return null;
  if(isIncapacitated(charConds(c)))return null;
  if(effectsOfChar(c).some(e=>e.noReaction))return null;
  const token=ctx.token||findCharToken(c,ctx.tokenId);
  if(key==='shield'
     &&effectsOfChar(c).some(e=>e.key==='escudo-arcano'))return null;
  if(key==='absorb'&&ctx.resistType
     &&effectsOfChar(c).some(e=>e.key==='absorver-elementos'
       &&(e.resistTypes||[]).map(normDmgType)
         .includes(normDmgType(ctx.resistType))))return null;
  if(token&&tokenInAreaKind(token,['silence'])
     &&/\bV\b/.test(String(spell.components||'')))return null;
  if(!hasSlotFor(c,spell))return null;
  const slotLevel=chooseSlotLevel(c,spell,ctx.slotLevel);
  if(spell.level>0){const sl=slotInfo(c,slotLevel);
    if(!sl||sl.used>=sl.total)return null}
  if(S.combat.active){
    const entry=token?combatEntryForToken(token):null;
    if(entry&&entryEcon(entry).reactionUsed)return null;
    if(!entry&&c.kind==='player')return null}
  if(ctx.targetToken){
    if(!token)return null;
    if(def.rangeM&&token.id!==ctx.targetToken.id){
      const d=tokenDistanceM(token,ctx.targetToken,
        scene().metersPer||1.5);
      if(d>def.rangeM+1e-9)return null;
      if(ctx.requireVision!==false
         &&!reactionCanSee(c,token,ctx.targetToken,ctx.targetChar))
        return null}}
  return{spell,slotLevel,token}}
function reactionBtnAttrs(rec){
  return ' data-state-kind="reaction" data-state-id="'+rec.id+'"'
    +' data-rxn-kind="'+rec.kind+'" data-rxn-char="'+rec.charId+'"'
    +' data-rxn-char-name="'+esc(rec.charName)+'"'
    +' data-rxn-spell="'+rec.spellId+'"'
    +' data-rxn-spell-name="'+esc(rec.spellName)+'"'
    +' data-rxn-slot="'+rec.slotLevel+'"'
    +' data-rxn-target="'+(rec.targetTokenId||'')+'"'
    +' data-rxn-resist="'+esc(rec.resistType||'')+'"'
    +' data-rxn-pending="'+(rec.pendingDamageId||'')+'"'
    +' data-rxn-expires="'+rec.expiresAt+'"'}
function createReactionOffer(o){
  if(!reactionAuthority()||!o||!o.char||!o.elig)return null;
  const def=REACTION_DEFS[o.kind];if(!def)return null;
  // Uma janela por personagem/gatilho: dano repetido não empilha oferta.
  const dup=pendingReactionList().find(x=>x.charId===o.char.id
    &&x.kind===o.kind
    &&(o.kind==='hellish'||o.kind==='retaliation'
      ||o.kind==='riposte'||o.kind==='mageslayer'
      ||o.kind==='wrathstorm'||o.kind==='alma-vinganca'
      ||o.kind==='gigante'||o.kind==='oportunista'
      ?x.targetTokenId===(o.targetTokenId||null)
      :o.kind==='shield'||o.kind==='duelist'
        ||o.kind==='cutting'||o.kind==='valorac'
        ?x.pendingDamageId===(o.pendingDamageId||null)
      :o.kind==='absorb'||o.kind==='uncanny'||o.kind==='deflect'
        ||o.kind==='parry'||o.kind==='nevoa'||o.kind==='entropica'
        ||o.kind==='clarao'||o.kind==='dampen'||o.kind==='ward'
        ||o.kind==='eu-ilusorio'
        ?true
      :o.groupId?x.groupId===o.groupId:false));
  if(dup)return dup;
  const now=Date.now(),timeoutMs=reactionTimeoutMs(o);
  const rec={id:'rxn-'+uid(),kind:o.kind,groupId:o.groupId||null,
    charId:o.char.id,charName:o.char.name,spellId:o.elig.spell.id,
    spellName:o.elig.spell.name,slotLevel:o.elig.slotLevel,
    targetTokenId:o.targetTokenId||null,resistType:o.resistType||'',
    pendingDamageId:o.pendingDamageId||null,
    autoApplyPending:!!o.autoApplyPending,
    deferredDamage:o.deferredDamage||null,
    trigger:o.trigger||{},triggerText:o.triggerText||'',
    createdAt:now,expiresAt:now+timeoutMs,timeoutMs,
    secret:!!o.secret};
  pendingReactionList().push(rec);
  const secs=Math.max(1,Math.round(timeoutMs/1000));
  actionChat('Sistema','↩️ <b>Usar reação?</b> '+def.icon+' <b>'
    +esc(rec.charName)+'</b> pode '+(def.feature?'usar ':'conjurar ')
    +'<b>'+esc(rec.spellName)
    +'</b> '+rec.triggerText+' <span class="small">('
    +(def.feature?'só a reação, só se aceitar'
      :'espaço de nível '+rec.slotLevel+' + a reação, só se aceitar')
    +' · ⏳ '+secs
    +'s p/ decidir — Passar ou expirar não gasta nada e o jogo segue; '
    +'o mestre pode resolver)</span><br>'
    +'<button class="chatbtn" data-chat-action="reaction-use"'
    +reactionBtnAttrs(rec)+' title="'+(def.feature?'Usar '
      :'Conjurar ')+esc(rec.spellName)
    +' agora, gastando '+(def.feature?'a reação'
      :'o espaço de nível '+rec.slotLevel+' e a reação')
    +'">'+def.icon+' Usar reação</button>'
    +'<button class="chatbtn" data-chat-action="reaction-pass"'
    +reactionBtnAttrs(rec)
    +' title="Não conjurar: nada é gasto e o jogo segue">Passar</button>',
    {secret:rec.secret});
  armReactionTimer(rec);save();renderReactionWindow();
  return rec}
function armReactionTimer(rec){
  clearTimeout(reactionTimers[rec.id]);
  reactionTimers[rec.id]=setTimeout(()=>{
    if(reactionAuthority())
      resolveReactionOffer(rec.id,'expire',{system:true,
        reason:'tempo esgotado'})},
    Math.max(0,rec.expiresAt-Date.now()))}
function ensureReactionTimers(){
  if(!reactionAuthority()||!reactionSession())return;
  pendingReactionList().slice().forEach(rec=>{
    if(rec.expiresAt<=Date.now())
      resolveReactionOffer(rec.id,'expire',{system:true,
        reason:'tempo esgotado'});
    else if(!reactionTimers[rec.id])armReactionTimer(rec)})}
function takeReactionOffer(id){
  const rec=pendingReactionList().find(x=>x.id===id)||null;
  if(rec){S.pendingReactions=pendingReactionList()
      .filter(x=>x.id!==id);
    clearTimeout(reactionTimers[id]);delete reactionTimers[id]}
  return rec}
function markReactionResolved(rec,decision,noteHtml){
  S.reactionLog=[...(S.reactionLog||[]),
    {id:rec.id,charId:rec.charId,kind:rec.kind,decision,
     at:Date.now(),turnCount:combatTurnCount()}].slice(-30);
  actionChat('Sistema','<span data-rxn-resolved="'+rec.id
    +'" hidden></span>'+noteHtml,{secret:!!rec.secret})}
function cancelReactionOffer(id,reason){
  const rec=takeReactionOffer(id);if(!rec)return null;
  markReactionResolved(rec,'cancelled','↩️ Janela de <b>'
    +esc(rec.spellName)+'</b> de <b>'+esc(rec.charName)
    +'</b> fechada ('+esc(reason||'resolvido pelo mestre')
    +') — nada foi gasto.');
  save();renderReactionWindow();return rec}
function cancelReactionSiblings(rec,reason){
  if(!rec.groupId)return;
  pendingReactionList().filter(x=>x.groupId===rec.groupId
    &&x.id!==rec.id).map(x=>x.id)
    .forEach(id=>cancelReactionOffer(id,reason))}
// Dano que ficou esperando a decisão (Absorver/Queda): aplica agora,
// com os gatilhos seguintes liberados (ex.: Repreensão depois).
function applyDeferredReactionDamage(deferred,opts){opts=opts||{};
  if(!deferred)return null;
  const c=S.chars.find(x=>x.id===deferred.charId);if(!c)return null;
  const before=c.hp;
  const dmgOpts={...(deferred.opts||{}),
    reactionChecked:['absorb','feather','uncanny','deflect'],
    attackerToken:deferred.opts&&deferred.opts.attackerTokenId
      ?tokenByIdAnyScene(deferred.opts.attackerTokenId):null};
  damageChar(c,deferred.amount,dmgOpts);
  const final=dmgOpts._finalAmount!==undefined
    ?dmgOpts._finalAmount:deferred.amount;
  actionChat('Sistema','🩸 <b>'+final+'</b> de dano'
    +(deferred.opts&&deferred.opts.dmgType
      ?' ('+esc(deferred.opts.dmgType)+')':'')
    +' aplicado em <b>'+esc(c.name)+'</b> após a decisão de reação. '
    +hpPublicHtml(c,null,'PV: '+before+' → <b>'+c.hp+'</b>/'
      +effectiveHpMax(c))+'.',
    {secret:!!(deferred.opts&&deferred.opts.secret)});
  save();renderChars();renderEditor();draw();
  return{finalAmount:final,hp:c.hp}}
function reactionGroup(id){
  return pendingReactionGroups().find(g=>g.id===id)||null}
function takeReactionGroup(id){
  const g=reactionGroup(id);
  if(g)S.pendingReactionGroups=pendingReactionGroups()
    .filter(x=>x.id!==id);
  return g}
// Retoma a conjuração que estava esperando a janela de Contramágica.
function resumePendingCast(groupId){
  const g=takeReactionGroup(groupId);
  if(!g||!g.castRequest)return null;
  const req=g.castRequest;
  const caster=S.chars.find(x=>x.id===req.charId);if(!caster)return null;
  return performCast(caster,req.spellId,null,
    {...req.opts,counterspellChecked:true})}
// Conjuração interrompida: a ação e o espaço do conjurador são gastos
// (a magia falha), mas nenhum efeito acontece.
function spendInterruptedCast(group){
  const req=group&&group.castRequest;if(!req)return;
  const caster=S.chars.find(x=>x.id===req.charId);if(!caster)return;
  const spell=caster.spells.find(s=>s.id===req.spellId);
  if(spell&&spell.level>0&&req.opts.slotLevel>0){
    migrateCharStage3(caster);
    const sl=caster.spellSlots[req.opts.slotLevel];
    if(sl&&sl.used<sl.total)sl.used++}
  if(S.combat.active&&spell){
    const tk=findCharToken(caster,req.opts.attackerTokenId);
    const entry=tk?combatEntryForToken(tk):null;
    if(entry){const econ=entryEcon(entry),kind=spellActionKind(spell);
      markCastEcon(econ,spell,kind)}}
  [...effectsOfChar(caster)].filter(e=>e.endsOnAttackOrCast)
    .forEach(e=>endActiveEffect(e,'conjurou — invisibilidade acabou',
      {silent:true}))}
// Passar/expirar/indisponível: o jogo segue sem gastar nada do
// personagem da oferta (dano pendente/adicional e conjuração retomam).
function finishReactionPass(rec,decision,opts){
  opts=opts||{};
  const out={decision,offerId:rec.id,kind:rec.kind};
  if(rec.pendingDamageId){
    const pend=(S.pendingDamage||[])
      .find(x=>x.id===rec.pendingDamageId);
    if(pend&&rec.autoApplyPending){
      applyPendingRecord(pend,{secret:rec.secret,
        fromReactionResolution:true});
      out.appliedPendingId=pend.id}
    else if(pend)out.pendingDamageId=pend.id}
  if(rec.groupId){
    const siblings=pendingReactionList()
      .filter(x=>x.groupId===rec.groupId);
    if(siblings.length){out.waitingSiblings=siblings.length;return out}
    const g=reactionGroup(rec.groupId);
    if(g&&g.castRequest){out.resumedCast=resumePendingCast(g.id);
      return out}
    if(g&&g.deferredDamage){
      const deferred=g.deferredDamage;takeReactionGroup(g.id);
      out.deferred=applyDeferredReactionDamage(deferred,opts);
      return out}}
  if(rec.deferredDamage)
    out.deferred=applyDeferredReactionDamage(rec.deferredDamage,opts);
  return out}
function reactionRecheckCtx(rec,c){
  const targetToken=rec.targetTokenId
    ?tokenByIdAnyScene(rec.targetTokenId):null;
  const ctx={slotLevel:rec.slotLevel};
  if(rec.kind==='hellish'||rec.kind==='counterspell'
     ||rec.kind==='feather'||rec.kind==='retaliation'
     ||rec.kind==='entropica'||rec.kind==='riposte'
     ||rec.kind==='mageslayer'||rec.kind==='wrathstorm'
     ||rec.kind==='alma-vinganca'||rec.kind==='gigante'
     ||rec.kind==='oportunista'){
    ctx.targetToken=targetToken;
    ctx.targetChar=targetToken?charOfToken(targetToken):null}
  if(rec.kind==='absorb')ctx.resistType=rec.resistType;
  return ctx}
function executeReactionUse(rec,c,elig,opts){
  const castOpts={slotLevel:elig.slotLevel,
    actorRole:opts.fromRemote?'player':actorRoleOf(opts),
    actorUserId:opts.actorUserId,fromRemote:!!opts.fromRemote,
    reactionResolved:rec.id,counterspellChecked:true,
    secret:rec.secret};
  const out={decision:'use',offerId:rec.id,kind:rec.kind};
  if(rec.kind==='shield'){
    const r=performCast(c,elig.spell.id,null,
      {...castOpts,targetTokenId:elig.token?elig.token.id:null});
    out.cast=r;
    if(!r||!r.cast){
      out.noteHtml='🛡️ <b>'+esc(c.name)+'</b> tentou o <b>Escudo '
        +'Arcano</b>, mas não deu (nada gasto) — o dano segue.';
      Object.assign(out,finishReactionPass(rec,'unavailable',opts));
      return out}
    const pend=rec.pendingDamageId?(S.pendingDamage||[])
      .find(x=>x.id===rec.pendingDamageId):null;
    if(pend){
      const isMissile=!!(rec.trigger&&rec.trigger.isMissile)
        ||normFxName(pend.source).includes('missil magico');
      const crit=!!(rec.trigger&&rec.trigger.crit);
      if(!crit&&(isMissile||(pend.attackTotal!==null
          &&pend.attackTotal!==undefined
          &&pend.attackTotal<effectiveAcForChar(c)))){
        S.pendingDamage=(S.pendingDamage||[])
          .filter(x=>x.id!==pend.id);
        out.negated=true;
        out.noteHtml='🛡️ <b>Escudo Arcano</b> de <b>'+esc(c.name)
          +'</b> '+(isMissile?'bloqueou o Míssil Mágico'
            :'subiu a CA para <b>'+effectiveAcForChar(c)
              +'</b> e o ataque ('+pend.attackTotal
              +') <b>errou</b>')+' — dano cancelado.'}
      else if(rec.autoApplyPending){
        out.noteHtml='🛡️ <b>Escudo Arcano</b> de <b>'+esc(c.name)
          +'</b>: CA agora <b>'+effectiveAcForChar(c)+'</b>'
          +(crit?', mas crítico acerta mesmo assim':'')
          +' — o dano deste ataque entra.';
        applyPendingRecord(pend,{secret:rec.secret,
          fromReactionResolution:true});
        out.appliedPendingId=pend.id}
      else out.noteHtml='🛡️ <b>Escudo Arcano</b> de <b>'+esc(c.name)
        +'</b>: CA agora <b>'+effectiveAcForChar(c)
        +'</b> — dano segue pendente p/ o mestre confirmar.'}
    else out.noteHtml='🛡️ <b>'+esc(c.name)
      +'</b> conjurou <b>Escudo Arcano</b> (reação).';
    return out}
  if(rec.kind==='hellish'){
    const r=performCast(c,elig.spell.id,null,
      {...castOpts,targetTokenId:rec.targetTokenId,
       diceQueue:opts.diceQueue});
    out.cast=r;
    out.noteHtml=r&&r.cast
      ?'🔥 <b>'+esc(c.name)+'</b> aceitou e conjurou <b>'
        +esc(rec.spellName)+'</b> (reação + espaço gastos).'
      :'🔥 <b>'+esc(c.name)+'</b> tentou a <b>'+esc(rec.spellName)
        +'</b>, mas não deu (nada gasto).';
    return out}
  if(rec.kind==='absorb'){
    const r=performCast(c,elig.spell.id,null,
      {...castOpts,targetTokenId:elig.token?elig.token.id:null,
       resistType:rec.resistType});
    out.cast=r;
    out.noteHtml=r&&r.cast
      ?'🌀 <b>'+esc(c.name)+'</b> aceitou <b>Absorver Elementos</b>: '
        +'resistência a '+esc(rec.resistType)
        +' neste dano e dano extra no próximo ataque corpo a corpo.'
      :'🌀 <b>'+esc(c.name)+'</b> tentou <b>Absorver Elementos</b>, '
        +'mas não deu (nada gasto) — o dano entra cheio.';
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='feather'){
    const r=performCast(c,elig.spell.id,null,
      {...castOpts,targetTokenId:rec.targetTokenId});
    out.cast=r;
    if(rec.groupId)takeReactionGroup(rec.groupId);
    if(rec.pendingDamageId)
      S.pendingDamage=(S.pendingDamage||[])
        .filter(x=>x.id!==rec.pendingDamageId);
    out.noteHtml=r&&r.cast
      ?'🪂 <b>'+esc(c.name)+'</b> aceitou <b>Queda Suave</b> — '
        +'a queda não causa dano.'
      :'🪂 <b>'+esc(c.name)+'</b> tentou <b>Queda Suave</b>, mas '
        +'não deu (nada gasto).';
    if(!r||!r.cast)
      Object.assign(out,finishReactionPass(rec,'unavailable',opts));
    return out}
  if(rec.kind==='counterspell'){
    const g=reactionGroup(rec.groupId);
    const req=g&&g.castRequest;
    const r=performCast(c,elig.spell.id,null,
      {...castOpts,targetTokenId:rec.targetTokenId});
    out.cast=r;
    if(!r||!r.cast||!req){
      out.noteHtml='🛑 <b>'+esc(c.name)+'</b> tentou <b>Contramagia</b>'
        +', mas não deu (nada gasto) — a conjuração segue.';
      Object.assign(out,finishReactionPass(rec,'unavailable',opts));
      return out}
    const spellLevel=req.spellLevel||0;
    let interrupted,checkNote='';
    if(elig.slotLevel>=spellLevel){interrupted=true;
      checkNote='espaço de nível '+elig.slotLevel
        +' ≥ magia de nível '+spellLevel+' — interrupção automática'}
    else{
      const dice=opts.fromRemote?makeDice({}):makeDice(opts);
      const bonus=castingMod(c);
      const roll=dice.d20('normal',bonus);
      const dc=10+spellLevel;
      interrupted=roll.total>=dc;
      out.check={total:roll.total,dc,rolls:dice.recorded};
      checkNote='teste de conjuração '+fmtMod(bonus)+': ['
        +roll.pick+'] = <b>'+roll.total+'</b> vs CD '+dc}
    out.interrupted=interrupted;
    if(interrupted){
      spendInterruptedCast(g);takeReactionGroup(rec.groupId);
      out.noteHtml='🛑 <b>Contramagia</b> de <b>'+esc(c.name)
        +'</b> interrompeu <b>'+esc(req.spellName)+'</b> de <b>'
        +esc(req.casterName)+'</b> ('+checkNote
        +') — a magia falha e o espaço do conjurador é gasto.'}
    else{
      out.noteHtml='🛑 <b>Contramagia</b> de <b>'+esc(c.name)
        +'</b> não segurou <b>'+esc(req.spellName)+'</b> ('+checkNote
        +') — a conjuração segue.';
      out.resumedCast=resumePendingCast(rec.groupId)}
    return out}
  if(rec.kind==='duelist'){
    // 🤺 Duelista Defensivo (etapa5): reação soma a PROFICIÊNCIA
    // na CA contra ESTE ataque corpo a corpo — se o total do
    // ataque não alcança a nova CA, o dano é cancelado (mesmo
    // fluxo do Escudo Arcano, sem magia/espaço).
    markReactionUsed(c,elig.token);
    const prof=charProfBonus(c);
    const newAc=effectiveAcForChar(c)+prof;
    const pend=rec.pendingDamageId?(S.pendingDamage||[])
      .find(x=>x.id===rec.pendingDamageId):null;
    const atkTotal=rec.trigger?rec.trigger.attackTotal:null;
    const crit=!!(rec.trigger&&rec.trigger.crit);
    if(pend){
      if(!crit&&atkTotal!==null&&atkTotal!==undefined
         &&atkTotal<newAc){
        S.pendingDamage=(S.pendingDamage||[])
          .filter(x=>x.id!==pend.id);
        out.negated=true;
        out.noteHtml='🤺 <b>Duelista Defensivo</b>: <b>'
          +esc(c.name)+'</b> soma a proficiência (+'+prof
          +') na CA → <b>'+newAc+'</b> e o ataque ('+atkTotal
          +') <b>errou</b> — dano cancelado.'}
      else if(rec.autoApplyPending){
        out.noteHtml='🤺 <b>Duelista Defensivo</b>: CA de <b>'
          +esc(c.name)+'</b> sobe p/ <b>'+newAc+'</b>'
          +(crit?', mas crítico acerta mesmo assim':'')
          +' — o dano deste ataque entra.';
        applyPendingRecord(pend,{secret:rec.secret,
          fromReactionResolution:true});
        out.appliedPendingId=pend.id}
      else out.noteHtml='🤺 <b>Duelista Defensivo</b>: CA de '
        +'<b>'+esc(c.name)+'</b> sobe p/ <b>'+newAc
        +'</b> — dano segue pendente p/ o mestre confirmar.'}
    else out.noteHtml='🤺 <b>'+esc(c.name)+'</b> usa <b>Duelista '
      +'Defensivo</b> (reação): CA <b>'+newAc+'</b> contra este '
      +'ataque.';
    return out}
  if(rec.kind==='mageslayer'){
    // 🗡️ Matador de Magos (etapa5): reação ataca quem conjurou
    // adjacente (mesmo fluxo da Retaliação).
    const atk=firstMeleeAttack(c);
    if(!atk||!rec.targetTokenId){
      out.noteHtml='🗡️ <b>'+esc(c.name)+'</b> tentou o <b>'
        +'Matador de Magos</b>, mas não deu (sem ataque corpo a '
        +'corpo/alvo) — nada gasto.';
      Object.assign(out,finishReactionPass(rec,'unavailable',opts));
      return out}
    out.noteHtml='🗡️ <b>'+esc(c.name)+'</b> usa <b>Matador de '
      +'Magos</b> (reação) contra quem conjurou ao lado dele!';
    const r=performAttack(c,atk.id,null,
      {targetTokenId:rec.targetTokenId,reactionAttack:true,
       fromRemote:!!opts.fromRemote,diceQueue:opts.diceQueue,
       actorRole:opts.fromRemote?'player':actorRoleOf(opts)});
    out.attack=r;
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='uncanny'){
    // 🥷 Esquiva Sobrenatural: metade do dano do ataque (arred.
    // p/ baixo) — o dano adiado entra já cortado.
    markReactionUsed(c,elig.token);
    const orig=rec.deferredDamage?rec.deferredDamage.amount:0;
    const half=Math.floor(orig/2);
    if(rec.deferredDamage)rec.deferredDamage.amount=half;
    out.noteHtml='🥷 <b>'+esc(c.name)+'</b> usa <b>Esquiva '
      +'Sobrenatural</b> (reação): o dano deste ataque cai pela '
      +'metade ('+orig+' → <b>'+half+'</b>).';
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='deflect'){
    // 🙌 Defletir Projéteis: reduz 1d10 + mod. DES + nível de
    // monge do dano do ataque à distância com arma; zerou e tem
    // ki → botão p/ devolver o projétil (offerDeflectThrow).
    markReactionUsed(c,elig.token);
    const dice=makeDice(opts);
    const roll=dice.die(10);
    const desM=modOf(c.attrs.DES),lvM=Math.max(1,+c.level||1);
    const red=roll+desM+lvM;
    const orig=rec.deferredDamage?rec.deferredDamage.amount:0;
    const left=Math.max(0,orig-red);
    if(rec.deferredDamage)rec.deferredDamage.amount=left;
    out.noteHtml='🙌 <b>'+esc(c.name)+'</b> usa <b>Defletir '
      +'Projéteis</b> (reação): 1d10 ['+roll+'] + DES '
      +fmtMod(desM)+' + nv '+lvM+' = <b>−'+red+'</b> de dano ('
      +orig+' → <b>'+left+'</b>)'
      +(left===0&&orig>0?' — <b>projétil segurado!</b>':'')+'.';
    Object.assign(out,finishReactionPass(rec,'use',opts));
    if(left===0&&orig>0)offerDeflectThrow(c,rec,opts);
    return out}
  if(rec.kind==='parry'){
    // 🎲 Aparar (etapa4): gasta 1 dado de superioridade e reduz o
    // dano adiado em dado + mod. DES.
    markReactionUsed(c,elig.token);
    spendSuperiorityDie(c);
    const dice=makeDice(opts);
    const die=superiorityDie(c),roll=dice.die(die);
    const red=roll+modOf(c.attrs.DES);
    const orig=rec.deferredDamage?rec.deferredDamage.amount:0;
    const left=Math.max(0,orig-red);
    if(rec.deferredDamage)rec.deferredDamage.amount=left;
    out.noteHtml='🎲 <b>'+esc(c.name)+'</b> usa <b>Aparar</b> '
      +'(reação): 1d'+die+' ['+roll+'] + DES '
      +fmtMod(modOf(c.attrs.DES))+' = <b>−'+red+'</b> de dano ('
      +orig+' → <b>'+left+'</b>) · dados restantes: <b>'
      +superiorityLeft(c)+'</b>.';
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='riposte'){
    // ⚔️ Responder (etapa4): gasta a reação + 1 dado de
    // superioridade; ataca quem errou e o dado soma no dano.
    const atk=firstMeleeAttack(c);
    if(!atk||!rec.targetTokenId||!spendSuperiorityDie(c)){
      out.noteHtml='⚔️ <b>'+esc(c.name)+'</b> tentou <b>Responder'
        +'</b>, mas não deu (sem ataque/dado/alvo) — nada gasto.';
      Object.assign(out,finishReactionPass(rec,'unavailable',opts));
      return out}
    const die=superiorityDie(c);
    applyActiveEffect(c,elig.token||findCharToken(c),
      {key:'riposte-dado',name:'⚔️ Dado do Responder',icon:'⚔️',
       casterCharId:c.id,casterName:c.name,targetCharId:c.id,
       extraDmgFormula:'1d'+die,extraDmgOnce:true,
       manualDuration:true,durationLabel:'neste ataque',
       expiryLabel:'o ataque do Responder passou',
       note:'Ataque do Responder: +1d'+die+' de dano se acertar.'},
      opts);
    out.noteHtml='⚔️ <b>'+esc(c.name)+'</b> usa <b>Responder</b> '
      +'(reação + 1 dado d'+die+'; restam <b>'
      +superiorityLeft(c)+'</b>) contra quem errou o golpe!';
    const r=performAttack(c,atk.id,null,
      {targetTokenId:rec.targetTokenId,reactionAttack:true,
       fromRemote:!!opts.fromRemote,diceQueue:opts.diceQueue,
       actorRole:opts.fromRemote?'player':actorRoleOf(opts)});
    out.attack=r;
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='retaliation'){
    // 🩸 Retaliação (etapa4): o Berserker revida com um ataque
    // corpo a corpo no atacante adjacente (gasta a reação dele).
    const atk=firstMeleeAttack(c);
    if(!atk||!rec.targetTokenId){
      out.noteHtml='🩸 <b>'+esc(c.name)+'</b> tentou <b>Retaliar'
        +'</b>, mas não deu (sem ataque corpo a corpo/alvo) — '
        +'nada gasto.';
      Object.assign(out,finishReactionPass(rec,'unavailable',opts));
      return out}
    out.noteHtml='🩸 <b>'+esc(c.name)+'</b> usa <b>Retaliação</b> '
      +'(reação) contra quem o feriu!';
    const r=performAttack(c,atk.id,null,
      {targetTokenId:rec.targetTokenId,reactionAttack:true,
       fromRemote:!!opts.fromRemote,diceQueue:opts.diceQueue,
       actorRole:opts.fromRemote?'player':actorRoleOf(opts)});
    out.attack=r;
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='nevoa'){
    // 🌫️ Névoa de Fuga (etapa4): gasta o uso, fica invisível até
    // o início do próximo turno e teleporta (mira do mestre).
    markReactionUsed(c,elig.token);
    spendResource(c,'Névoa de Fuga');
    const tk=elig.token||findCharToken(c);
    const expN=expiryForEffect({expiry:'startNextTurnCaster'},
      tk,tk,{rounds:null,label:'até o início do próximo turno '
        +'do bruxo'});
    applyActiveEffect(c,tk,{key:'nevoa-fuga',
      name:'🌫️ Névoa de Fuga',icon:'🌫️',casterCharId:c.id,
      casterName:c.name,condition:'invisivel',
      durationLabel:'até o início do próximo turno',
      ...(expN||{manualDuration:true}),
      note:'Invisível pela Névoa de Fuga (reação da Arquifada).'},
      opts);
    out.noteHtml='🌫️ <b>'+esc(c.name)+'</b> usa <b>Névoa de '
      +'Fuga</b> (reação): fica <b>invisível</b> — agora o '
      +'mestre clica no destino do teleporte (até 18 m).';
    Object.assign(out,finishReactionPass(rec,'use',opts));
    startAimMode({kind:'destination',charId:c.id,
      featureKey:'nevoa-fuga',name:'Névoa de Fuga',rangeM:18,
      force:false});
    return out}
  if(rec.kind==='entropica'){
    // 🌀 Proteção Entrópica (etapa4): rerrola o d20 do ataque com
    // desvantagem; se o novo total não bate a CA, o dano some e
    // o bruxo ganha vantagem no próximo ataque contra ele.
    markReactionUsed(c,elig.token);
    spendResource(c,'Proteção Entrópica');
    const dice=makeDice(opts);
    const novo=dice.die(20);
    const pick=Math.min(rec.trigger.attackPick||20,novo);
    const total=(rec.trigger.attackTotal||0)
      -(rec.trigger.attackPick||0)+pick;
    const ca=effectiveAcForChar(c);
    const negou=pick===1||total<ca;
    if(negou&&rec.deferredDamage)rec.deferredDamage.amount=0;
    if(negou){
      const atkTok=rec.targetTokenId
        ?tokenByIdAnyScene(rec.targetTokenId):null;
      const atkChar=atkTok?charOfToken(atkTok):null;
      applyActiveEffect(c,elig.token||findCharToken(c),
        {key:'vantagem-entropica',name:'🌀 Proteção Entrópica',
         icon:'🌀',casterCharId:c.id,casterName:c.name,
         targetCharId:c.id,markCharId:atkChar?atkChar.id:null,
         markTokenId:atkTok?atkTok.id:null,manualDuration:true,
         durationLabel:'até o próximo ataque',
         expiryLabel:'a vantagem entrópica passou',
         note:'Vantagem no próximo ataque contra '
           +(atkTok?atkTok.name:'o atacante')+' (Proteção '
           +'Entrópica: ele errou por causa dela).'},opts)}
    out.noteHtml='🌀 <b>'+esc(c.name)+'</b> usa <b>Proteção '
      +'Entrópica</b> (reação): o ataque é rerrolado com '
      +'desvantagem — novo d20 ['+novo+'], total <b>'+total
      +'</b> vs CA '+ca+' → '+(negou
        ?'❌ <b>ERROU!</b> O dano some e o próximo ataque de '
          +esc(c.name)+' contra o atacante tem <b>vantagem</b>.'
        :'✅ ainda acertou — o dano segue.');
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  // ===== ETAPA 4 RODADA 2: execuções das reações novas =====
  if(rec.kind==='cutting'||rec.kind==='valorac'){
    // 🎵 Palavras Cortantes / Inspiração em Combate (CA): mexem
    // no total do ataque ou na CA do alvo do dano PENDENTE.
    const dice=makeDice(opts);
    let die=6,roll=0,inspFx=null,bardName='';
    if(rec.kind==='cutting'){
      markReactionUsed(c,elig.token);
      spendResource(c,'Inspiração de Bardo');
      die=bardicInspirationDieOf(c);roll=dice.die(die)}
    else{
      inspFx=effectsOfChar(c).find(e=>e.key==='inspiracao-bardo');
      const bard=inspFx?S.chars.find(x=>x.id===inspFx.casterCharId)
        :null;
      die=bardicInspirationDieOf(bard);roll=dice.die(die);
      bardName=bard?bard.name:''}
    const pend=rec.pendingDamageId?(S.pendingDamage||[])
      .find(x=>x.id===rec.pendingDamageId):null;
    if(pend&&pend.attackTotal!==null&&pend.attackTotal!==undefined){
      const tgtChar=pend.targetCharId?S.chars.find(
        x=>x.id===pend.targetCharId):null;
      const caBase=tgtChar?effectiveAcForChar(tgtChar):999;
      const negou=rec.kind==='cutting'
        ?(pend.attackTotal-roll<caBase)
        :(pend.attackTotal<caBase+roll);
      if(inspFx)endActiveEffect(inspFx,'inspiração usada na CA',
        {silent:true});
      if(negou){
        S.pendingDamage=(S.pendingDamage||[])
          .filter(x=>x.id!==pend.id);
        out.negated=true;
        out.noteHtml=rec.kind==='cutting'
          ?'🎵 <b>Palavras Cortantes</b> de <b>'+esc(c.name)
            +'</b>: −'+roll+' (d'+die+') no ataque → total <b>'
            +(pend.attackTotal-roll)+'</b> < CA '+caBase
            +' → ❌ <b>ERROU!</b> Dano cancelado.'
          :'🎵 <b>Inspiração em Combate</b>: <b>'+esc(c.name)
            +'</b> soma +'+roll+' (d'+die+') na CA → <b>'
            +(caBase+roll)+'</b> ≥ ataque '+pend.attackTotal
            +' → ❌ <b>ERROU!</b> Dano cancelado.'}
      else{
        out.noteHtml=rec.kind==='cutting'
          ?'🎵 <b>Palavras Cortantes</b> de <b>'+esc(c.name)
            +'</b>: −'+roll+' (d'+die+') → total <b>'
            +(pend.attackTotal-roll)+'</b>, ainda ≥ CA '+caBase
            +' — o dano segue.'
          :'🎵 <b>Inspiração em Combate</b>: CA de <b>'
            +esc(c.name)+'</b> sobe p/ <b>'+(caBase+roll)
            +'</b>, mas o ataque ('+pend.attackTotal
            +') ainda acerta — o dano segue.';
        if(rec.autoApplyPending){
          applyPendingRecord(pend,{secret:rec.secret,
            fromReactionResolution:true});
          out.appliedPendingId=pend.id}}}
    else out.noteHtml='🎵 <b>'+esc(rec.spellName)+'</b>: o dano '
      +'deste ataque já tinha sido resolvido — nada a mudar.';
    return out}
  if(rec.kind==='clarao'||rec.kind==='eu-ilusorio'){
    // ☀️ Clarão: rerrola o ataque com desvantagem contra o
    // protegido. 🎭 Eu Ilusório: o ataque acerta a ilusão (erra).
    markReactionUsed(c,elig.token);
    if(rec.kind==='clarao')spendResource(c,'Clarão Protetor');
    else spendResource(c,'Eu Ilusório');
    if(rec.kind==='eu-ilusorio'){
      if(rec.deferredDamage)rec.deferredDamage.amount=0;
      out.noteHtml='🎭 <b>'+esc(c.name)+'</b> interpõe o <b>Eu '
        +'Ilusório</b> (reação): o ataque acerta a ilusão e se '
        +'perde — <b>sem dano</b>.';
      Object.assign(out,finishReactionPass(rec,'use',opts));
      return out}
    const dice=makeDice(opts);
    const novo=dice.die(20);
    const pick=Math.min(rec.trigger.attackPick||20,novo);
    const total=(rec.trigger.attackTotal||0)
      -(rec.trigger.attackPick||0)+pick;
    const protChar=rec.trigger.protectedCharId
      ?S.chars.find(x=>x.id===rec.trigger.protectedCharId):c;
    const ca=protChar?effectiveAcForChar(protChar):999;
    const negou=pick===1||total<ca;
    if(negou&&rec.deferredDamage)rec.deferredDamage.amount=0;
    out.noteHtml='☀️ <b>'+esc(c.name)+'</b> ergue o <b>Clarão '
      +'Protetor</b> (reação): o ataque é rerrolado com '
      +'desvantagem — novo d20 ['+novo+'], total <b>'+total
      +'</b> vs CA '+ca+' de <b>'+esc(protChar?protChar.name:'')
      +'</b> → '+(negou?'❌ <b>ERROU!</b> O clarão cegou o '
        +'atacante e o dano some.'
        :'✅ ainda acertou — o dano segue.');
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='ward'){
    // 🛡️ Proteção Projetada: o escudo arcano do mago absorve o
    // dano do aliado (consome PV do escudo, não espaço).
    markReactionUsed(c,elig.token);
    const wr=ensureResource(c,'Proteção Arcana (PV do escudo)');
    const left=wr?Math.max(0,wr.total-wr.used):0;
    const orig=rec.deferredDamage?rec.deferredDamage.amount:0;
    const absorbed=Math.min(orig,left);
    if(wr)wr.used+=absorbed;
    if(rec.deferredDamage)rec.deferredDamage.amount=orig-absorbed;
    out.noteHtml='🛡️ <b>'+esc(c.name)+'</b> projeta a <b>Proteção '
      +'Arcana</b> (reação): o escudo absorve <b>'+absorbed
      +'</b> do dano do aliado (escudo: '
      +(wr?Math.max(0,wr.total-wr.used):0)+' PV restantes).';
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='dampen'){
    // 🍃 Amortecer Elementos: o aliado ganha resistência SÓ
    // neste dano elemental (metade).
    markReactionUsed(c,elig.token);
    const orig=rec.deferredDamage?rec.deferredDamage.amount:0;
    const half=Math.floor(orig/2);
    if(rec.deferredDamage)rec.deferredDamage.amount=half;
    out.noteHtml='🍃 <b>'+esc(c.name)+'</b> usa <b>Amortecer '
      +'Elementos</b> (reação): a natureza amortece o golpe — '
      +'dano cai de '+orig+' p/ <b>'+half+'</b>.';
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  if(rec.kind==='wrathstorm'){
    // 🌩️ Ira da Tempestade: quem bateu no clérigo toma 2d8 de
    // dano elétrico/trovejante (DES p/ metade).
    markReactionUsed(c,elig.token);
    spendResource(c,'Ira da Tempestade');
    const dice=makeDice(opts);
    const atkTok=rec.targetTokenId
      ?tokenByIdAnyScene(rec.targetTokenId):null;
    const atkChar=atkTok?charOfToken(atkTok):null;
    let note='';
    if(atkChar){
      const dc=spellSaveDC(c);
      const sr=saveRollForTarget(atkChar,atkTok,'DES',dice,{dc});
      const passed=sr.forcedPass||(!sr.autoFail
        &&sr.roll.total>=dc);
      const dr=rollDiceFormula('2d8',{dieFn:dice.die});
      const amount=passed?Math.floor(dr.total/2):dr.total;
      damageChar(atkChar,amount,{dmgType:'eletrico',
        sourceKind:'spell',source:'Ira da Tempestade',
        attackerChar:c,attackerCharId:c.id,
        attackerToken:elig.token||findCharToken(c),
        targetToken:atkTok});
      note=' <b>'+esc(atkChar.name)+'</b>: DES '+sr.roll.total
        +' vs CD '+dc+' → '+(passed?'passou (metade)':'falhou')
        +' e sofre <b>'+amount+'</b> de dano elétrico.'}
    out.noteHtml='🌩️ <b>'+esc(c.name)+'</b> responde com a '
      +'<b>Ira da Tempestade</b> (reação)!'+note;
    return out}
  if(rec.kind==='alma-vinganca'||rec.kind==='gigante'
     ||rec.kind==='oportunista'){
    // ⚔️ Ataques de reação das subclasses (mesmo fluxo do
    // Matador de Magos): Alma de Vingança, Matador de Gigantes
    // e Oportunista do monge das sombras.
    const label=rec.kind==='alma-vinganca'?'Alma de Vingança'
      :rec.kind==='gigante'?'Matador de Gigantes':'Oportunista';
    const atk=rec.kind==='oportunista'
      ?(c.attacks||[]).find(a=>a.id==='desarmado'
        ||/desarmado/i.test(a.name||''))||firstMeleeAttack(c)
      :firstMeleeAttack(c);
    if(!atk||!rec.targetTokenId){
      out.noteHtml='⚔️ <b>'+esc(c.name)+'</b> tentou <b>'+label
        +'</b>, mas não deu (sem ataque/alvo) — nada gasto.';
      Object.assign(out,finishReactionPass(rec,'unavailable',opts));
      return out}
    out.noteHtml='⚔️ <b>'+esc(c.name)+'</b> usa <b>'+label
      +'</b> (reação) e ataca!';
    const r=performAttack(c,atk.id,null,
      {targetTokenId:rec.targetTokenId,reactionAttack:true,
       fromRemote:!!opts.fromRemote,diceQueue:opts.diceQueue,
       actorRole:opts.fromRemote?'player':actorRoleOf(opts)});
    out.attack=r;
    Object.assign(out,finishReactionPass(rec,'use',opts));
    return out}
  const r=performCast(c,elig.spell.id,null,
    {...castOpts,targetTokenId:rec.targetTokenId,
     resistType:rec.resistType||null,diceQueue:opts.diceQueue});
  out.cast=r;
  out.noteHtml='↩️ <b>'+esc(c.name)+'</b> conjurou <b>'
    +esc(rec.spellName)+'</b> (reação).';
  return out}
// Decisão do jogador no cliente dele (sem autoridade): manda só
// offerId + use/pass pelo canal charAction kind:'reaction'; quem
// conjura/gasta/rola é o mestre, recalculando tudo na ficha dele.
// Nada é decidido nem gasto localmente.
function playerResolveReaction(id,decision,opts){
  opts=opts||{};
  const d=opts.btnDataset||{};
  const charId=d.rxnChar||opts.charId;
  const sess=reactionSession();
  if(sess&&sess.role!=='gm'&&sess.charId!==charId){
    showToast('↩️ Só o dono do personagem decide essa reação.');
    return null}
  dismissedReactionIds.add(id);renderReactionWindow();renderChat();
  const use=decision==='use';
  const slotLevel=+d.rxnSlot||+opts.slotLevel||undefined;
  sendCharAction({kind:'reaction',charId,offerId:id,
    decision:use?'use':'pass',slotLevel,rolls:[]});
  showToast(use?'↩️ Reação enviada ao mestre p/ validar.'
    :'↩️ Passou — decisão enviada ao mestre, nada gasto.');
  return{decision:use?'use':'pass',sent:true,offerId:id}}
function resolveReactionOffer(id,decision,opts){opts=opts||{};
  if(typeof viewAsPlayer!=='undefined'&&viewAsPlayer
     &&!opts.fromRemote&&!opts.system){
    showToast('👁️ Prévia como jogador: decisão de reação desativada.');
    return null}
  if(!reactionAuthority())return playerResolveReaction(id,decision,opts);
  const rec=pendingReactionList().find(x=>x.id===id);
  if(!rec){
    if(!opts.fromRemote&&!opts.system)
      showToast('↩️ Essa janela de reação já foi resolvida.');
    return null}
  if(opts.fromRemote&&opts.charId&&opts.charId!==rec.charId)
    return null;
  if(!opts.fromRemote&&decision!=='expire'&&!opts.system){
    const sess=reactionSession();
    if(sess&&sess.role!=='gm'&&sess.charId!==rec.charId){
      showToast('↩️ Só o dono de '+rec.charName
        +' (ou o mestre) decide essa reação.');
      return null}}
  takeReactionOffer(id);
  if(opts.slotLevel&&opts.slotLevel>rec.slotLevel)
    rec.slotLevel=opts.slotLevel; // upcast escolhido ao aceitar
  const c=S.chars.find(x=>x.id===rec.charId);
  let out;
  if(decision==='use'){
    const elig=c?reactionEligible(c,rec.kind,
      reactionRecheckCtx(rec,c)):null;
    if(!elig){
      markReactionResolved(rec,'unavailable','↩️ <b>'
        +esc(rec.charName)+'</b> não pôde usar <b>'
        +esc(rec.spellName)+'</b> agora (sem espaço/reação, '
        +'incapacitado ou fora de alcance/visão) — nada gasto, '
        +'o jogo segue.');
      out=finishReactionPass(rec,'unavailable',opts)}
    else{
      rec.slotLevel=elig.slotLevel;rec.spellId=elig.spell.id;
      cancelReactionSiblings(rec,'outra reação resolveu o gatilho');
      out=executeReactionUse(rec,c,elig,opts);
      markReactionResolved(rec,'use',out.noteHtml
        ||('↩️ <b>'+esc(rec.charName)+'</b> usou <b>'
          +esc(rec.spellName)+'</b>.'))}}
  else{
    markReactionResolved(rec,decision,'↩️ <b>'+esc(rec.charName)
      +'</b> '+(decision==='expire'
        ?'não respondeu a tempo':'passou')
      +' — <b>'+esc(rec.spellName)
      +'</b> não foi conjurada e nada foi gasto.');
    out=finishReactionPass(rec,decision,opts)}
  save();renderChars();renderEditor();renderCombat();draw();
  renderReactionWindow();
  return out}
// Mestre resolve um grupo inteiro de uma vez (ex.: ninguém respondeu
// à Contramágica e a conjuração precisa seguir agora).
function resolveReactionGroup(groupId,opts){opts=opts||{};
  if(!isGM()||viewAsPlayer){
    showToast('Só o mestre resolve a janela inteira.');return null}
  const offers=pendingReactionList()
    .filter(x=>x.groupId===groupId);
  let out=null;
  offers.forEach(rec=>{
    out=resolveReactionOffer(rec.id,'pass',
      {...opts,system:true})});
  return out}
// ----- Janela não-modal "Usar reação?" (injetada por este arquivo) --
function resolvedReactionIdsFromChat(){
  const out=new Set();
  (S.chat||[]).forEach(m=>{
    const html=String((m&&m.html)||'');
    let match;const re=/data-rxn-resolved="([^"]+)"/g;
    while((match=re.exec(html)))out.add(match[1])});
  return out}
function reactionOffersForViewer(){
  const sess=reactionSession();
  if(reactionAuthority()){
    const list=pendingReactionList();
    if(sess&&sess.role!=='gm'&&sess.charId)
      return list.filter(r=>r.charId===sess.charId);
    return list}
  const resolved=resolvedReactionIdsFromChat(),out=[],seen=new Set();
  // Fonte principal: pendingReactions do estado sincronizado.
  (Array.isArray(S.pendingReactions)?S.pendingReactions:[])
    .forEach(r=>{
      if(!r||!r.id||seen.has(r.id)||resolved.has(r.id)
         ||dismissedReactionIds.has(r.id))return;
      if(r.expiresAt&&r.expiresAt<Date.now())return;
      if(sess&&sess.role!=='gm'&&sess.charId!==r.charId)return;
      seen.add(r.id);
      out.push({...r,btnDataset:{rxnChar:r.charId,rxnKind:r.kind,
        rxnSpell:r.spellId,rxnSlot:String(r.slotLevel||''),
        rxnTarget:r.targetTokenId||'',rxnResist:r.resistType||'',
        rxnPending:r.pendingDamageId||''}})});
  // Reserva: botões do chat (mestre em versão antiga, sem a oferta
  // no estado) — mesmo formato de decisão.
  $$('#chatlog [data-chat-action="reaction-use"]').forEach(b=>{
    const d=b.dataset;
    if(seen.has(d.stateId)||resolved.has(d.stateId)
       ||dismissedReactionIds.has(d.stateId))return;
    if(+d.rxnExpires&&+d.rxnExpires<Date.now())return;
    if(sess&&sess.role!=='gm'&&sess.charId!==d.rxnChar)return;
    seen.add(d.stateId);
    out.push({id:d.stateId,kind:d.rxnKind,charId:d.rxnChar,
      charName:d.rxnCharName,spellId:d.rxnSpell,
      spellName:d.rxnSpellName,slotLevel:+d.rxnSlot,
      targetTokenId:d.rxnTarget||null,resistType:d.rxnResist||'',
      pendingDamageId:d.rxnPending||null,
      expiresAt:+d.rxnExpires||0,triggerText:'',
      btnDataset:{...d}})});
  return out}
function renderReactionWindow(){
  if(typeof document==='undefined'||!document.body)return;
  let el=document.getElementById('reactionWindow');
  if(typeof viewAsPlayer!=='undefined'&&viewAsPlayer){
    if(el)el.style.display='none';return}
  const offers=reactionOffersForViewer()
    .filter(r=>!dismissedReactionIds.has(r.id));
  if(!offers.length){
    if(el)el.style.display='none';
    if(reactionWindowTimer){clearInterval(reactionWindowTimer);
      reactionWindowTimer=null}
    return}
  if(!el){el=document.createElement('div');el.id='reactionWindow';
    el.setAttribute('role','dialog');
    el.setAttribute('aria-label','Usar reação?');
    el.style.cssText='position:fixed;left:50%;bottom:84px;'
      +'transform:translateX(-50%);z-index:9999;'
      +'width:min(560px,94vw);max-height:46vh;overflow:auto;'
      +'background:rgba(23,21,26,.98);color:var(--txt);'
      +'border:2px solid #7a2e1f;border-radius:14px;'
      +'padding:12px 14px;box-shadow:0 12px 40px rgba(0,0,0,.65);'
      +'font-size:15px';
    document.body.appendChild(el)}
  el.style.display='block';
  el.innerHTML='<div style="font-weight:700;font-size:17px;'
    +'margin-bottom:6px">↩️ Usar reação?</div>'
    +offers.map(rec=>{
      const def=REACTION_DEFS[rec.kind]||{icon:'↩️'};
      const secs=Math.max(0,Math.ceil(
        (rec.expiresAt-Date.now())/1000));
      const attrs=reactionAuthority()?reactionBtnAttrs(rec)
        :' data-state-kind="reaction" data-state-id="'+rec.id+'"';
      return '<div style="border-top:1px solid rgba(122,46,31,.6);'
        +'padding:8px 0"><div>'+def.icon+' <b>'+esc(rec.charName)
        +'</b> pode '+(def.feature?'usar ':'conjurar ')+'<b>'
        +esc(rec.spellName)+'</b> '
        +(rec.triggerText||'')+' <span style="opacity:.8">'
        +'('+(def.feature?'só a reação'
          :'espaço nv '+rec.slotLevel+' + reação')
        +', só se aceitar · '
        +'⏳ <span data-rxn-countdown="'+rec.id+'">'+secs
        +'</span>s — Passar/expirar não gasta nada)</span></div>'
        +'<div style="display:flex;gap:8px;margin-top:8px;'
        +'flex-wrap:wrap">'
        +'<button data-rxn-window-use="'+rec.id+'"'+attrs
        +' style="flex:1;min-height:44px;font-size:16px;'
        +'border-radius:10px;border:0;background:#7a2e1f;'
        +'color:#fff;cursor:pointer">'+def.icon
        +' Usar reação</button>'
        +'<button data-rxn-window-pass="'+rec.id+'"'+attrs
        +' style="flex:1;min-height:44px;font-size:16px;'
        +'border-radius:10px;border:1px solid #7a2e1f;'
        +'background:transparent;color:var(--acc);cursor:pointer">'
        +'Passar</button>'
        +(isGM()&&rec.groupId
          ?'<button data-rxn-window-resolve="'+rec.groupId+'"'
            +' style="min-height:44px;border-radius:10px;'
            +'border:1px solid #f59e0b;background:transparent;'
            +'color:#fbbf24;cursor:pointer" title="Mestre: fecha '
            +'todas as janelas deste gatilho e o jogo segue agora">'
            +'⏭ Resolver agora (mestre)</button>':'')
        +'</div></div>'}).join('');
  const byId=id=>offers.find(r=>r.id===id);
  el.querySelectorAll('[data-rxn-window-use]').forEach(b=>{
    b.onclick=()=>{const rec=byId(b.dataset.rxnWindowUse);
      resolveReactionOffer(b.dataset.rxnWindowUse,'use',
        {btnDataset:rec&&rec.btnDataset?rec.btnDataset:b.dataset})}});
  el.querySelectorAll('[data-rxn-window-pass]').forEach(b=>{
    b.onclick=()=>{const rec=byId(b.dataset.rxnWindowPass);
      resolveReactionOffer(b.dataset.rxnWindowPass,'pass',
        {btnDataset:rec&&rec.btnDataset?rec.btnDataset:b.dataset})}});
  el.querySelectorAll('[data-rxn-window-resolve]').forEach(b=>{
    b.onclick=()=>resolveReactionGroup(b.dataset.rxnWindowResolve)});
  if(!reactionWindowTimer){
    reactionWindowTimer=setInterval(()=>{
      const list=reactionOffersForViewer();
      if(!list.length){renderReactionWindow();return}
      let dirty=false;
      list.forEach(rec=>{
        const span=document.querySelector(
          '[data-rxn-countdown="'+rec.id+'"]');
        const secs=Math.max(0,Math.ceil(
          (rec.expiresAt-Date.now())/1000));
        if(span&&span.textContent!==String(secs))
          span.textContent=String(secs);
        if(secs<=0)dirty=true});
      if(dirty)renderReactionWindow()},250)}}
// Escudo Arcano: oferta (nunca automático). Só oferece quando o +5
// muda o resultado (acerto vira erro) ou bloqueia Míssil Mágico;
// em crítico oferece avisando que este dano entra mesmo assim.
function shieldOfferFor(targetChar,targetToken,attackTotal,isMissile,
    crit){
  if(!targetChar)return null;
  const elig=reactionEligible(targetChar,'shield',
    {token:targetToken});
  if(!elig)return null;
  if(!isMissile&&!crit&&attackTotal!==null
     &&attackTotal!==undefined
     &&attackTotal>=effectiveAcForChar(targetChar)+5)return null;
  return{charId:targetChar.id,spellId:elig.spell.id,
    slotLevel:elig.slotLevel,
    attackTotal:(attackTotal===undefined?null:attackTotal),
    isMissile:!!isMissile,crit:!!crit}}
// Cria a janela do Escudo p/ um dano pendente (ataque/magia/míssil).
function maybeOfferShieldForPending(rec,approval){
  if(!rec||!rec.shieldOffer||rec.reactionOfferId
     ||!reactionAuthority())return null;
  const c=S.chars.find(x=>x.id===rec.shieldOffer.charId);
  if(!c)return null;
  const elig=reactionEligible(c,'shield',
    {token:rec.targetTokenId
      ?tokenByIdAnyScene(rec.targetTokenId):null,
     slotLevel:rec.shieldOffer.slotLevel});
  if(!elig)return null;
  const offer=createReactionOffer({kind:'shield',char:c,elig,
    pendingDamageId:rec.id,autoApplyPending:!approval,
    targetTokenId:rec.targetTokenId,
    trigger:{attackTotal:rec.shieldOffer.attackTotal,
      isMissile:!!rec.shieldOffer.isMissile,
      crit:!!rec.shieldOffer.crit},
    secret:!!rec.secret&&c.kind!=='player',
    triggerText:rec.shieldOffer.isMissile
      ?'— foi alvo de <b>Míssil Mágico</b> e o Escudo bloqueia '
        +'os dardos antes do dano.'
      :'— foi atingido por <b>'+esc(rec.source||'um ataque')
        +'</b> e o +5 na CA vale antes do dano'
        +(rec.shieldOffer.crit
          ?' (crítico: este dano entra mesmo assim; o +5 protege '
            +'dos próximos ataques)':'')+'.'});
  if(offer){rec.reactionOfferId=offer.id;
    rec.autoApplyAfterReaction=!approval}
  return offer}
// ETAPA 5 — Duelista Defensivo: oferta calculada no dano
// pendente. Só existe quando a proficiência MUDA o resultado:
// ataque acertou, não é crítico e o total fica abaixo da CA +
// proficiência. (Crítico acerta sempre; total já ≥ CA+prof não
// muda nada.)
function duelistOfferFor(targetChar,targetToken,attackTotal,crit){
  if(!targetChar||crit||attackTotal===null
     ||attackTotal===undefined)return null;
  const elig=featureReactionEligible(targetChar,'duelist',
    {token:targetToken});
  if(!elig)return null;
  const ac=effectiveAcForChar(targetChar);
  if(attackTotal<ac)return null;
  if(attackTotal>=ac+charProfBonus(targetChar))return null;
  return{charId:targetChar.id,prof:charProfBonus(targetChar),
    attackTotal}}
function maybeOfferDuelistForPending(rec,approval){
  if(!rec||!rec.duelistOffer||rec.reactionOfferId
     ||rec.shieldOffer||!reactionAuthority())return null;
  const c=S.chars.find(x=>x.id===rec.duelistOffer.charId);
  if(!c)return null;
  const elig=featureReactionEligible(c,'duelist',
    {token:rec.targetTokenId
      ?tokenByIdAnyScene(rec.targetTokenId):null});
  if(!elig)return null;
  const offer=createReactionOffer({kind:'duelist',char:c,elig,
    pendingDamageId:rec.id,autoApplyPending:!approval,
    targetTokenId:rec.targetTokenId,
    trigger:{attackTotal:rec.duelistOffer.attackTotal,crit:false},
    secret:!!rec.secret&&c.kind!=='player',
    triggerText:'— foi atingido por <b>'+esc(rec.source||'um ataque')
      +'</b> ('+rec.duelistOffer.attackTotal+') e o <b>Duelista '
      +'Defensivo</b> soma a proficiência (+'
      +rec.duelistOffer.prof+') na CA antes do dano.'});
  if(offer){rec.reactionOfferId=offer.id;
    rec.autoApplyAfterReaction=!approval}
  return offer}
// ETAPA 4 RODADA 2 — Palavras Cortantes (bardo do Conhecimento):
// oferta calculada no dano pendente quando o dado de inspiração
// pode VIRAR o acerto em erro. O bardo precisa ver o atacante
// (18 m) e ter inspiração; não vale no próprio ataque dele.
function cuttingOfferFor(targetChar,targetToken,attackTotal,crit,
    attackerChar){
  if(!targetChar||crit||attackTotal===null
     ||attackTotal===undefined)return null;
  const ac=effectiveAcForChar(targetChar);
  if(attackTotal<ac)return null;
  const atkToken=attackerChar?findCharToken(attackerChar):null;
  const bard=S.chars.find(b=>{
    if(attackerChar&&b.id===attackerChar.id)return false;
    if(!featureReactionEligible(b,'cutting',
      {token:findCharToken(b)}))return false;
    const bt=findCharToken(b);
    if(atkToken&&bt&&tokenDistanceM(bt,atkToken,
      scene().metersPer||1.5)>18)return false;
    return attackTotal-bardicInspirationDieOf(b)<ac});
  if(!bard)return null;
  return{charId:bard.id,attackTotal,
    die:bardicInspirationDieOf(bard)}}
function maybeOfferCuttingForPending(rec,approval){
  if(!rec||!rec.cuttingOffer||rec.reactionOfferId
     ||rec.shieldOffer||rec.duelistOffer||!reactionAuthority())
    return null;
  const c=S.chars.find(x=>x.id===rec.cuttingOffer.charId);
  if(!c)return null;
  const elig=featureReactionEligible(c,'cutting',
    {token:findCharToken(c)});
  if(!elig)return null;
  const offer=createReactionOffer({kind:'cutting',char:c,elig,
    pendingDamageId:rec.id,autoApplyPending:!approval,
    targetTokenId:rec.targetTokenId,
    trigger:{attackTotal:rec.cuttingOffer.attackTotal},
    secret:!!rec.secret&&c.kind!=='player',
    triggerText:'— um ataque acertou <b>'+esc(rec.targetName)
      +'</b> ('+rec.cuttingOffer.attackTotal+') e as <b>Palavras '
      +'Cortantes</b> de <b>'+esc(c.name)+'</b> podem subtrair '
      +'1d'+rec.cuttingOffer.die+' do total antes do dano.'});
  if(offer){rec.reactionOfferId=offer.id;
    rec.autoApplyAfterReaction=!approval}
  return offer}
// ETAPA 4 RODADA 2 — Inspiração em Combate (CA): o inspirado por
// um bardo da Bravura soma o dado na CA contra ESTE ataque; só
// oferta quando o dado pode virar o acerto em erro.
function valorOfferFor(targetChar,targetToken,attackTotal,crit){
  if(!targetChar||crit||attackTotal===null
     ||attackTotal===undefined)return null;
  const elig=featureReactionEligible(targetChar,'valorac',
    {token:targetToken});
  if(!elig)return null;
  const insp=effectsOfChar(targetChar)
    .find(e=>e.key==='inspiracao-bardo');
  const bard=insp?S.chars.find(x=>x.id===insp.casterCharId):null;
  if(!bard)return null;
  const ac=effectiveAcForChar(targetChar);
  if(attackTotal<ac)return null;
  if(attackTotal>=ac+bardicInspirationDieOf(bard))return null;
  return{charId:targetChar.id,attackTotal,
    die:bardicInspirationDieOf(bard)}}
function maybeOfferValorForPending(rec,approval){
  if(!rec||!rec.valorOffer||rec.reactionOfferId
     ||rec.shieldOffer||rec.duelistOffer||rec.cuttingOffer
     ||!reactionAuthority())return null;
  const c=S.chars.find(x=>x.id===rec.valorOffer.charId);
  if(!c)return null;
  const elig=featureReactionEligible(c,'valorac',
    {token:rec.targetTokenId
      ?tokenByIdAnyScene(rec.targetTokenId):null});
  if(!elig)return null;
  const offer=createReactionOffer({kind:'valorac',char:c,elig,
    pendingDamageId:rec.id,autoApplyPending:!approval,
    targetTokenId:rec.targetTokenId,
    trigger:{attackTotal:rec.valorOffer.attackTotal},
    secret:!!rec.secret&&c.kind!=='player',
    triggerText:'— foi atingido por <b>'+esc(rec.source||'um ataque')
      +'</b> ('+rec.valorOffer.attackTotal+') e a <b>Inspiração '
      +'em Combate</b> pode somar 1d'+rec.valorOffer.die
      +' na CA dele antes do dano (não gasta a reação).'});
  if(offer){rec.reactionOfferId=offer.id;
    rec.autoApplyAfterReaction=!approval}
  return offer}
// Botão antigo do chat / clique do jogador: se há janela aberta, é a
// aceitação dela; sem janela (cliente do jogador), conjura e manda
// p/ o mestre validar como antes.
function reactWithShield(pendingId,opts){opts=opts||{};
  if(reactionAuthority()){
    const offer=pendingReactionList().find(x=>x.kind==='shield'
      &&(x.pendingDamageId===pendingId
        ||(opts.charId&&x.charId===opts.charId)));
    if(offer)return resolveReactionOffer(offer.id,'use',opts)}
  return optimisticWrap(()=>{
  let rec=(S.pendingDamage||[]).find(x=>x.id===pendingId);
  if(!rec&&opts.charId)rec=(S.pendingDamage||[])
    .find(x=>x.shieldOffer&&x.shieldOffer.charId===opts.charId);
  const c=rec&&rec.shieldOffer
    ?S.chars.find(x=>x.id===rec.shieldOffer.charId)
    :(opts.charId?S.chars.find(x=>x.id===opts.charId):null);
  if(!c)return null;
  if(!opts.fromRemote){const perm=charPermission(
      SESSION?SESSION.role:null,SESSION?SESSION.charId:null,c.id);
    if(!perm.roll){showToast('🛡️ Só o dono de '+c.name
      +' (ou o mestre) usa o Escudo Arcano dele.');return null}}
  const spell=c.spells.find(sp=>normFxName(sp.name)==='escudo arcano');
  if(!spell){showToast('🛡️ '+c.name+' não tem Escudo Arcano na ficha.');
    return null}
  const offer=rec?rec.shieldOffer:shieldOfferFor(c,
    findCharToken(c),null,true);
  if(!offer){showToast('🛡️ Sem espaço/reação p/ Escudo Arcano agora.');
    return null}
  const r=performCast(c,spell.id,null,{slotLevel:offer.slotLevel,
    actorRole:opts.fromRemote?'player':actorRoleOf(opts),
    actorUserId:opts.actorUserId,fromRemote:!!opts.fromRemote,
    shieldReaction:true,reactionResolved:pendingId,
    counterspellChecked:true});
  if(!r||!r.cast)return r;
  let negated=false;
  if(rec){
    const isMissile=normFxName(rec.source).includes('missil magico');
    if(isMissile||(rec.attackTotal!==null&&rec.attackTotal!==undefined
        &&rec.attackTotal<effectiveAcForChar(c))){
      S.pendingDamage=(S.pendingDamage||[]).filter(x=>x.id!==rec.id);
      negated=true;
      actionChat('Sistema','🛡️ <b>Escudo Arcano</b> de <b>'+esc(c.name)
        +'</b> '+(isMissile?'bloqueou o Míssil Mágico'
          :'subiu a CA para <b>'+effectiveAcForChar(c)+'</b> e o ataque ('
            +rec.attackTotal+') <b>errou</b>')
        +' — dano cancelado.',opts)}
    else actionChat('Sistema','🛡️ <b>Escudo Arcano</b> de <b>'
      +esc(c.name)+'</b>: CA agora <b>'+effectiveAcForChar(c)
      +'</b>, mas o ataque ('+rec.attackTotal
      +') ainda acerta — dano segue pendente p/ o mestre.',opts)}
  save();renderChars();renderEditor();renderChat();draw();
  sendCharAction({kind:'shieldReact',charId:c.id,pendingId,rolls:[]});
  return{cast:true,negated,ac:effectiveAcForChar(c)}})}
// Repreensão Infernal: oferecida depois do dano sofrido (sem desfazer).
// 🌩️ Ira da Tempestade (etapa4 rodada 2): oferta de reação ao
// clérigo da Tempestade que sofreu dano corpo a corpo com arma.
function maybeOfferWrathstorm(c,token,amount,opts){opts=opts||{};
  if(!reactionAuthority()||!(amount>0))return null;
  const elig=featureReactionEligible(c,'wrathstorm',{token});
  if(!elig)return null;
  const attackerChar=opts.attackerChar
    ||(opts.attackerCharId
      ?S.chars.find(x=>x.id===opts.attackerCharId):null);
  const attackerToken=opts.attackerToken
    ||(attackerChar?findCharToken(attackerChar):null);
  if(!attackerToken)return null;
  return createReactionOffer({kind:'wrathstorm',char:c,elig,
    targetTokenId:attackerToken.id,
    secret:!!opts.secret&&c.kind!=='player',
    trigger:{amount,attackerTokenId:attackerToken.id},
    triggerText:'— sofreu <b>'+amount+'</b> de dano corpo a '
      +'corpo e a <b>Ira da Tempestade</b> pode responder: '
      +'quem bateu testa DES ou sofre 2d8 de dano elétrico '
      +'(metade se passar).'})}
function maybeOfferHellish(c,token,amount,opts){
  if(!reactionAuthority()||!(amount>0))return null;
  const attackerChar=opts.attackerChar
    ||(opts.attackerCharId
      ?S.chars.find(x=>x.id===opts.attackerCharId):null);
  const attackerToken=opts.attackerToken
    ||(attackerChar?findCharToken(attackerChar):null);
  if(!attackerToken)return null;
  if(attackerChar&&attackerChar.id===c.id)return null;
  if(token&&attackerToken.id===token.id)return null;
  const elig=reactionEligible(c,'hellish',
    {token,targetToken:attackerToken,targetChar:attackerChar});
  if(!elig)return null;
  const attackerName=attackerChar?attackerChar.name:attackerToken.name;
  return createReactionOffer({kind:'hellish',char:c,elig,
    targetTokenId:attackerToken.id,
    trigger:{amount,attackerCharId:attackerChar?attackerChar.id:null,
      attackerTokenId:attackerToken.id},
    secret:!!opts.secret&&c.kind!=='player',
    triggerText:'— sofreu <b>'+amount+'</b> de dano'
      +(opts.secret&&c.kind==='player'
        ?' de uma criatura visível a até 18 m.'
        :' de <b>'+esc(attackerName)+'</b> (criatura visível a '
          +'até 18 m).')})}

// 🌫️ Névoa de Fuga (etapa4): Arquifada nv 6+ que SOFRE dano pode
// reagir ficando invisível e teleportando até 18 m (1×/descanso
// curto). Oferta depois do dano, como a Repreensão Infernal.
function maybeOfferNevoa(c,token,opts){opts=opts||{};
  if(!reactionAuthority())return null;
  if(subclassKeyOf(c)!=='arquifada'||!clsLv(c,'bruxo',6))return null;
  if(c.hp<=0)return null;
  const elig=featureReactionEligible(c,'nevoa',{token});
  if(!elig)return null;
  return createReactionOffer({kind:'nevoa',char:c,elig,
    targetTokenId:token?token.id:null,
    trigger:{amount:0},
    triggerText:'— sofreu dano e pode sumir na <b>Névoa de '
      +'Fuga</b>: fica <b>invisível</b> e teleporta até '
      +'<b>18 m</b> (o mestre clica no destino).'})}
// 🩸 Retaliação (etapa4): Berserker nv 14+ que sofre dano de
// ataque CORPO A CORPO de criatura ADJACENTE revida com um
// ataque corpo a corpo (reação). Oferta depois do dano.
function maybeOfferRetaliacao(c,token,opts){opts=opts||{};
  if(!reactionAuthority())return null;
  if(!opts.melee||opts.sourceKind!=='weapon')return null;
  if(subclassKeyOf(c)!=='berserker'||!clsLv(c,'barbaro',14))
    return null;
  if(c.hp<=0||!token)return null;
  const attackerChar=opts.attackerChar
    ||(opts.attackerCharId
      ?S.chars.find(x=>x.id===opts.attackerCharId):null);
  const attackerToken=opts.attackerToken
    ||(attackerChar?findCharToken(attackerChar):null);
  if(!attackerToken||attackerToken.id===token.id)return null;
  if(tokenDistanceM(token,attackerToken)>1.5+1e-9)return null;
  const elig=featureReactionEligible(c,'retaliation',
    {token,targetToken:attackerToken});
  if(!elig)return null;
  return createReactionOffer({kind:'retaliation',char:c,elig,
    targetTokenId:attackerToken.id,
    trigger:{amount:0,attackerCharId:attackerChar
        ?attackerChar.id:null,attackerTokenId:attackerToken.id},
    triggerText:'— sofreu dano corpo a corpo de <b>'
      +esc(attackerToken.name)+'</b> ao lado e pode <b>Retaliar'
      +'</b> com um ataque corpo a corpo (reação).'})}

function canManageEffect(c,effect){
  if(isGM())return true;
  if(!SESSION)return false;
  return SESSION.charId===c.id
    ||SESSION.charId===effect.casterCharId}
function endEffectById(charId,effectId,opts){opts=opts||{};
  return optimisticWrap(()=>{
  const found=allActiveEffects().find(({effect})=>effect.id===effectId);
  const c=S.chars.find(x=>x.id===charId)
    ||(found&&found.char)
    ||(found&&found.effect.targetCharId
      ?S.chars.find(x=>x.id===found.effect.targetCharId):null);
  if(!found||!c)return null;
  if(!opts.fromRemote&&!canManageEffect(c,found.effect)){
    showToast('✨ Só o dono do personagem, o conjurador ou o mestre '
      +'encerra este efeito.');return null}
  const wasConcentration=found.effect.concentration;
  const caster=found.effect.casterCharId
    ?S.chars.find(x=>x.id===found.effect.casterCharId):null;
  endActiveEffect(found.effect,opts.reason||'encerrado manualmente',opts);
  if(wasConcentration&&caster&&caster.concentratingOn
     &&!allActiveEffects().some(({effect})=>effect.concentration
        &&effect.casterCharId===caster.id)
     &&!(scene().spellAreas||[]).some(a=>a.concentration
        &&a.casterCharId===caster.id)){
    caster.concentratingOn='';syncConcentrationCondition(caster)}
  save();renderChars();renderEditor();draw();
  sendCharAction({kind:'endEffect',charId:c.id,effectId,rolls:[]});
  return{ended:true}})}
function attemptEscapeEffect(charId,effectId,opts){opts=opts||{};
  return optimisticWrap(()=>{
  const c=S.chars.find(x=>x.id===charId);if(!c)return null;
  const effect=effectsOfChar(c).find(e=>e.id===effectId);
  if(!effect||!effect.escapeAttr)return null;
  if(!opts.fromRemote){const perm=charPermission(
      SESSION?SESSION.role:null,SESSION?SESSION.charId:null,c.id);
    if(!perm.roll){showToast('🕸️ Só o dono de '+c.name
      +' (ou o mestre) tenta escapar por ele.');return null}}
  if(S.combat.active&&!opts.force){
    const tk=findCharToken(c),entry=tk?combatEntryForToken(tk):null;
    if(entry&&isTokenTurn(tk)&&entryEcon(entry).actionUsed){
      blockedAttempt(c.name,'Escapar de '+effect.name,
        '<b>'+esc(c.name)+'</b> já usou a ação neste turno',
        {...opts,code:'action'});return{blocked:true}}
    if(entry&&isTokenTurn(tk))entryEcon(entry).actionUsed=true}
  const dice=makeDice(opts);
  const bonus=modOf(c.attrs[effect.escapeAttr]);
  const roll=dice.d20('normal',bonus);
  const passed=roll.total>=effect.escapeDc;
  actionChat(c.name,'🕸️ <b>'+esc(c.name)+'</b> tenta escapar de <b>'
    +esc(effect.name)+'</b> (ação): teste de '+effect.escapeAttr+' '
    +fmtMod(bonus)+': ['+roll.pick+'] = <b>'+roll.total+'</b> vs CD '
    +effect.escapeDc+' → '+(passed?'✅ <b>escapou!</b>'
      :'❌ continua preso.'),opts);
  if(passed)endActiveEffect(effect,'escapou com teste de '
    +effect.escapeAttr,{...opts,silent:true});
  save();renderChars();renderEditor();draw();
  sendCharAction({kind:'escapeEffect',charId:c.id,effectId,
    rolls:dice.recorded});
  return{passed,total:roll.total,rolls:dice.recorded}})}
function swapBlindDeaf(charId,effectId,opts){opts=opts||{};
  return optimisticWrap(()=>{
  const c=S.chars.find(x=>x.id===charId);if(!c)return null;
  const effect=effectsOfChar(c).find(e=>e.id===effectId);
  if(!effect||normFxName(effect.sourceSpell)!=='cegueira/surdez')
    return null;
  if(!opts.fromRemote&&!canManageEffect(c,effect)){
    showToast('🙈 Só o conjurador, o dono ou o mestre troca '
      +'cego/surdo.');return null}
  const from=effect.condition,to=from==='cego'?'surdo':'cego';
  endingEffectGuard++;
  try{removeCharConditions(c,[from],{fromEffect:true})}finally{
    endingEffectGuard--}
  effect.condition=to;effect.icon=to==='cego'?'🙈':'🔇';
  addCharConditions(c,[to]);
  actionChat('Sistema','🙈 <b>'+esc(effect.name)+'</b> em <b>'
    +esc(c.name)+'</b>: agora está <b>'
    +esc((conditionDef(to)||[])[2]||to)+'</b> (escolha do conjurador).',
    opts);
  save();renderChars();draw();
  sendCharAction({kind:'swapBlindDeaf',charId:c.id,effectId,rolls:[]});
  return{condition:to}})}
function clearLongRestEffects(c,opts){
  const keep=['24 horas','7 dias','10 dias','30 dias','ate dissipar'];
  [...effectsOfChar(c)].forEach(e=>{
    if(keep.includes(normFxName(e.durationLabel)))return;
    endActiveEffect(e,'descanso longo',{...(opts||{}),silent:true})});
  if(c.concentratingOn){c.concentratingOn='';
    syncConcentrationCondition(c)}}

// ----- Ataque com arma -----
// Mestre em Armas Pesadas / Atirador de Elite: o jogador marca o
// ataque com "-5/+10" nas propriedades; com o talento, a jogada
// perde 5 e o dano ganha 10 (corpo a corpo pesada / à distância).
function powerAttackFor(c,atk){
  if(!atk||!/-5\s*\/\s*\+10|−5\s*\/\s*\+10/.test(atk.props||''))return null;
  const feats=c.feats||[];
  if(atk.rangeM<=3&&/pesada/.test(atk.props||'')
     &&feats.includes('Mestre em Armas Pesadas'))return'gwm';
  if(atk.rangeM>3&&feats.includes('Atirador de Elite'))return'sharpshooter';
  return null}
function performAttack(c,attackId,ev,opts){opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  const atk=c.attacks.find(a=>a.id===attackId);
  if(!atk)return blockedAttempt(c.name,'Ataque',
    'este ataque <b>não existe mais na ficha</b> (removido/renomeado) — '
    +'abra a ficha e tente pelo botão atual',{...opts,code:'missing'});
  // 🗡️🗡️ 2ª arma (etapa3): a fórmula SEM o modificador entra
  // DEPOIS do migrate acima (ele recalcula as fórmulas do
  // catálogo e desfaria a troca) e é restaurada antes do save()
  // final — a ficha nunca guarda a fórmula trocada.
  let offhandOrigFormula=null;
  if(opts.offhand&&typeof opts.offhandFormula==='string'){
    offhandOrigFormula=atk.dmgFormula;
    atk.dmgFormula=opts.offhandFormula}
  // 🔋 ETAPA 6 — RECARGA: habilidade usada fica bloqueada até
  // rolar a recarga no início do turno do monstro.
  const rechMin=typeof monsterRechargeMin==='function'
    ?monsterRechargeMin(c,atk):0;
  if(rechMin&&!rechargeAvailable(c,atk))
    return blockedAttempt(c.name,c.name+' — '+atk.name,
      '<b>'+esc(atk.name)+'</b> está em <b>RECARGA</b> — só '
      +'volta se rolar <b>'+rechMin+'-6</b> no início do turno '
      +'de <b>'+esc(c.name)+'</b>.',{...opts,code:'recharge'});
  if(!opts.fromRemote){const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
    if(!perm.roll)return blockedAttempt(c.name,atk.name,
      'você não controla <b>'+esc(c.name)+'</b> — só o dono da ficha '
      +'ou o mestre ataca com ele',{...opts,code:'permission'})}
  const preBlock=attackBlockReason(c,opts);
  if(preBlock){
    // ETAPA 3: ataque fora do turno sem gatilho — a recusa vai
    // pelo blockedAction (botão ⚡ Forçar = liberação do mestre
    // naquele momento) e o pedido viaja ao mestre, que reexecuta
    // e cria o pendingForce AUTORITATIVO no cliente dele (mesmo
    // caminho dos bloqueios de alcance/visão).
    if(preBlock.code==='offturn'){
      const tgt=opts.targetTokenId
        ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
      const r=blockedAction(c,c.name+' — '+atk.name,preBlock.reason,
        {kind:opts.offhand?'offhand':'attack',attackId,
         targetTokenId:tgt?tgt.id:null,mode:opts.mode||null},
        {...opts,secret:!!opts.secret});
      sendCharAction({kind:'attack',charId:c.id,attackId,
        targetTokenId:tgt?tgt.id:null,mode:opts.mode||null,rolls:[]});
      return{...r,blockedReasons:['offturn']}}
    return blockedAttempt(c.name,c.name+' — '+atk.name,
      preBlock.reason,{...opts,code:preBlock.code})}
  // 🎲 Desarmado pela manobra (etapa4): a arma caiu — ataques COM
  // ARMA ficam bloqueados até o início do turno dele (ele a
  // recolhe); golpe desarmado continua valendo.
  if(attackId!=='desarmado'
     &&effectsOfChar(c).some(e=>e.key==='desarmado-manobra'))
    return blockedAttempt(c.name,c.name+' — '+atk.name,
      '<b>'+esc(c.name)+'</b> foi <b>desarmado</b> (manobra do '
      +'Mestre de Batalha) — a arma está no chão até o início do '
      +'turno dele; até lá, só <b>golpe desarmado</b>',
      {...opts,code:'disarmed'});
  let mode=opts.mode||rollModeFor(c,ev);
  // ETAPA 4: manobra armada do Mestre de Batalha (a Estocada soma
  // alcance neste ataque) — lida antes do alcance.
  const armedMnvKey=armedManeuverKey(c);
  const info=reachInfo(c,'m',
    atk.rangeM+(armedMnvKey==='estocada'?1.5:0),opts);
  // Atacar revela quem estava escondido (Esconder-se).
  // 🥷 Furtivo (etapa5): ataque À DISTÂNCIA que ERRA não revela.
  const stealthBefore=info.attackerToken
    ?info.attackerToken.stealthHidden:null;
  if(info.attackerToken&&info.attackerToken.stealthHidden)
    info.attackerToken.stealthHidden=null;
  const darkFactors=darknessAttackFactors(info.attackerToken,
    info.targetToken,c,info.targetChar);
  const extraFactors={adv:[...darkFactors.adv],dis:[...darkFactors.dis]};
  if(info.targetChar&&effectsOfChar(info.targetChar)
      .some(e=>e.attackersDisadvantage)
      &&!sightTraitsOf(c).blindsight)
    extraFactors.dis.push('alvo borrado (Borrar)');
  if(info.targetChar&&effectsOfChar(info.targetChar)
      .some(e=>e.attackAdvantage))
    extraFactors.adv.push('alvo brilhando (Fogo das Fadas)');
  if(effectsOfChar(c).some(e=>e.key==='ataque-certeiro'))
    extraFactors.adv.push('Ataque Certeiro');
  // 🪓 Ataque Descuidado do bárbaro (anim12): vantagem nos próprios
  // ataques corpo a corpo de FOR enquanto o efeito dura; em troca,
  // quem ataca ELE tem vantagem (checado no alvo, abaixo).
  const meleePrelim=atk.rangeM<=1.5+1e-9
    ||(info.distanceM!==null&&info.distanceM<=1.5+1e-9);
  if(meleePrelim&&isStrMeleeAttack(c,atk,info)
     &&effectsOfChar(c).some(e=>e.key==='descuidado'))
    extraFactors.adv.push('Ataque Descuidado');
  if(info.targetChar
     &&effectsOfChar(info.targetChar).some(e=>e.key==='descuidado'))
    extraFactors.adv.push('alvo descuidado (Ataque Descuidado)');
  if(effectsOfChar(c).some(e=>e.atkDisadvantageNext))
    extraFactors.dis.push('desvantagem neste ataque (efeito ativo)');
  // ===== ETAPA 4: fatores das subclasses =====
  const tgtChId=info.targetChar?info.targetChar.id:null;
  const tgtTkId=info.targetToken?info.targetToken.id:null;
  const markHit=e=>!!e&&(tgtChId&&e.markCharId===tgtChId
    ||tgtTkId&&e.markTokenId===tgtTkId);
  // 🎭 Finta: vantagem contra a criatura fintada.
  if(effectsOfChar(c).some(e=>e.key==='finta'&&markHit(e)))
    extraFactors.adv.push('Finta (Mestre de Batalha)');
  // 🌀 Proteção Entrópica: vantagem contra quem te atacou.
  if(effectsOfChar(c).some(e=>e.key==='vantagem-entropica'
      &&markHit(e)))
    extraFactors.adv.push('Proteção Entrópica');
  // ⚔️ Voto de Inimizade (etapa4 rodada 2): vantagem contra o
  // alvo do juramento do paladino da Vingança.
  if(effectsOfChar(c).some(e=>e.key==='voto-inimizade'&&markHit(e)))
    extraFactors.adv.push('Voto de Inimizade');
  // 🌑 Passo das Sombras (etapa4 rodada 2): vantagem no primeiro
  // ataque depois do salto entre sombras.
  if(effectsOfChar(c).some(e=>e.key==='vantagem-passo'))
    extraFactors.adv.push('Passo das Sombras');
  // 🏃 Fuga da Horda (etapa4 rodada 2): ataque de oportunidade
  // contra o caçador que a escolheu tem desvantagem.
  if(opts.opportunity&&info.targetChar
     &&subclassKeyOf(info.targetChar)==='cacador'
     &&clsLv(info.targetChar,'patrulheiro',7)
     &&info.targetChar.choices
     &&info.targetChar.choices.hunterDefense==='fuga')
    extraFactors.dis.push('Fuga da Horda');
  // 😤 Provocado (manobra): desvantagem contra quem NÃO é a marca.
  if(tgtChId&&effectsOfChar(c).some(e=>e.key==='provocado'
      &&e.markCharId&&e.markCharId!==tgtChId))
    extraFactors.dis.push('provocado pelo Mestre de Batalha');
  // 🗡️ Assassinar: vantagem contra quem ainda não agiu no combate.
  if(clsLv(c,'ladino',3)&&subclassKeyOf(c)==='assassino'
     &&info.targetToken&&S.combat.active
     &&!targetHasActed(info.targetToken))
    extraFactors.adv.push('Assassinar (alvo ainda não agiu)');
  // 🐺 Totem do Lobo: aliados do bárbaro em fúria têm vantagem
  // corpo a corpo contra inimigos a 1,5 m dele.
  if(meleePrelim&&info.targetToken){
    const lobo=S.chars.find(x=>x.id!==c.id
      &&subclassKeyOf(x)==='totem'
      &&x.choices&&x.choices.totem3==='lobo'
      &&clsLv(x,'barbaro',3)&&isRaging(x)
      &&(!tgtChId||x.id!==tgtChId));
    if(lobo){const ltk=findCharToken(lobo);
      if(ltk&&tokenDistanceM(ltk,info.targetToken)<=1.5+1e-9)
        extraFactors.adv.push('Totem do Lobo de '+lobo.name)}}
  // 🦅 Totem da Águia: oportunidade contra o bárbaro em fúria
  // tem desvantagem.
  if(opts.opportunity&&info.targetChar
     &&subclassKeyOf(info.targetChar)==='totem'
     &&info.targetChar.choices
     &&info.targetChar.choices.totem3==='aguia'
     &&clsLv(info.targetChar,'barbaro',3)
     &&isRaging(info.targetChar))
    extraFactors.dis.push('Totem da Águia');
  // 🐻 Sintonia do Urso: quem está a 1,5 m do bárbaro em fúria
  // tem desvantagem p/ atacar OUTRO que não ele.
  if(info.attackerToken&&info.targetChar){
    const urso=S.chars.find(x=>x.id!==c.id
      &&tgtChId&&x.id!==tgtChId
      &&subclassKeyOf(x)==='totem'
      &&x.choices&&x.choices.totem14==='urso'
      &&clsLv(x,'barbaro',14)&&isRaging(x));
    if(urso){const utk=findCharToken(urso);
      if(utk&&tokenDistanceM(utk,info.attackerToken)<=1.5+1e-9)
        extraFactors.dis.push('Sintonia do Urso de '+urso.name)}}
  if(effectsOfChar(c).some(e=>e.noReaction)
     &&S.combat.active&&!isTokenTurn(info.attackerToken))
    extraFactors.dis.push('sem reações (efeito ativo)');
  // 🤝 Ajudar (D13): marca ativa sobre este alvo dá vantagem ao
  // próximo atacante que não seja o ajudante — e é CONSUMIDA aqui.
  // Vale até o início do próximo turno do ajudante (aproximado por
  // turnCount: expira após uma volta completa da iniciativa).
  if(S.combat.active&&info.targetToken
     &&Array.isArray(S.combat.helpMarks)&&S.combat.helpMarks.length){
    const T=combatTurnCount(),span=Math.max(1,S.combat.list.length);
    const mi=S.combat.helpMarks.findIndex(mk=>
      mk.enemyTokenId===info.targetToken.id
      &&mk.byCharId!==c.id
      &&(!info.attackerToken||mk.byTokenId!==info.attackerToken.id)
      &&T-mk.turnCount<=span);
    if(mi>=0){const mk=S.combat.helpMarks[mi];
      S.combat.helpMarks.splice(mi,1);
      const helper=mk.byCharId
        ?S.chars.find(x=>x.id===mk.byCharId):null;
      extraFactors.adv.push('ajudado por '
        +(helper?helper.name:'aliado'))}}
  // ETAPA 5 (talentos) — fatores de vantagem/desvantagem:
  if(info.targetToken&&info.attackerToken){
    const tgtFx=info.targetChar?effectsOfChar(info.targetChar)
      :effectsOfToken(info.targetToken);
    // 🤼 Agarrador: vantagem contra quem VOCÊ está agarrando.
    if(hasFeat(c,'Agarrador')&&tgtFx.some(e=>e.key==='agarrado'
       &&(e.grapplerTokenId===info.attackerToken.id
         ||e.casterCharId===c.id)))
      extraFactors.adv.push('agarrador (alvo agarrado por você)');
    // 👁️ Alerta: atacante invisível não ganha vantagem contra
    // quem tem o talento (a desvantagem aqui anula a vantagem
    // da invisibilidade no attackModeFromConditions).
    if(info.targetChar&&hasFeat(info.targetChar,'Alerta')
       &&(charConds(c).includes('invisivel')
         ||effectsOfChar(c).some(e=>e.invisible||e.greaterInvisible)))
      extraFactors.dis.push('alerta (invisível não ganha '
        +'vantagem contra ele)');
    // 🪓 Cortante/Esmagador (críticos): quem sofreu o crítico
    // fica marcado até o próximo turno de quem bateu.
    if(tgtFx.some(e=>e.key==='esmagador-crit'))
      extraFactors.adv.push('esmagador (crítico contundente)');
    if(effectsOfChar(c).some(e=>e.key==='cortante-crit'))
      extraFactors.dis.push('cortante (crítico cortante sofrido)');
    // 🏹 Ataque à distância com inimigo colado: desvantagem —
    // Especialista em Besta ignora (a regra base não existia no
    // motor; entra agora junto do talento que a dispensa).
    const rangedAtk=info.distanceM!==null&&info.distanceM!==undefined
      ?info.distanceM>1.5+1e-9:(+atk.rangeM||1.5)>1.5;
    if(rangedAtk&&!hasFeat(c,'Especialista em Besta')){
      const mySide=c.kind==='player'?'player':'npc';
      const stuck=scene().tokens.some(e=>{
        if(e.id===info.attackerToken.id||!e.visible)return false;
        const ec=charOfToken(e);if(!ec||!(ec.hp>0))return false;
        if(isIncapacitated(tokenConds(e)))return false;
        const eSide=ec.kind==='player'?'player':'npc';
        if(!(mySide!==eSide||mySide==='npc'))return false;
        return tokenDistanceM(info.attackerToken,e)<=1.5+1e-9});
      if(stuck)extraFactors.dis.push('inimigo colado (ataque à '
        +'distância com desvantagem)')}}
  const modeInfo=attackModeFromConditions(charConds(c),
    info.targetToken?tokenConds(info.targetToken):[],
    info.distanceM,mode,c.exhaustion,extraFactors);
  mode=modeInfo.mode;
  // 🌊 Maré do Caos (etapa4 rodada 2): a vantagem armada do
  // feiticeiro selvagem entra neste ataque e se consome.
  let sub2AtkNote='';
  const chaosFx=effectsOfChar(c).find(e=>e.key==='mare-caos');
  if(chaosFx&&mode==='normal'){mode='adv';
    endActiveEffect(chaosFx,'maré usada no ataque',
      {silent:true,keepTemp:true});
    sub2AtkNote='🌊 <b>Maré do Caos</b>: vantagem neste ataque.'}
  // 👁️ Elusivo (etapa2): ladino nv 18+ — nenhum ataque contra ele
  // tem vantagem (vantagem vira rolagem normal).
  let elusiveNote='';
  if(mode==='adv'&&info.targetChar
     &&clsLv(info.targetChar,'ladino',18)){
    mode='normal';
    elusiveNote='<br>👁️ <b>Elusivo</b>: a vantagem contra <b>'
      +esc(info.targetChar.name)+'</b> (ladino nv 18) é anulada.'}
  if(!opts.fromRemote){const insp=consumeArmedInspiration(c,mode);
    mode=insp.mode;if(insp.used)syncCharPatch(c,{inspirationArmed:false})}
  if(info.targetToken&&info.attackerToken
     &&info.targetToken.id===info.attackerToken.id&&!opts.force){
    const r=blockedAction(c,c.name+' — '+atk.name,
      '🚫 <b>Alvo é o próprio token</b> — marque outro alvo (🎯) ou '
      +'clique no inimigo na mira',
      {kind:opts.offhand?'offhand':'attack',attackId,
       targetTokenId:info.targetToken.id,mode},
      {...opts,secret:!!opts.secret});
    sendCharAction({kind:opts.offhand?'offhand':'attack',
      charId:c.id,attackId,
      targetTokenId:info.targetToken.id,mode,rolls:[]});
    return{...r,blockedReasons:['self-target']}}
  if(info.targetToken&&actorRoleOf(opts)==='player'&&!opts.force
     &&(!info.targetToken.visible||tokenInFog(info.targetToken))){
    return blockedAttempt(c.name,c.name+' — '+atk.name,
      'o alvo marcado <b>não está visível p/ você</b> (oculto ou na '
      +'névoa) — marque um alvo que você enxerga',
      {...opts,code:'target-hidden'})}
  const secret=!!opts.secret||isSecretRoll();
  if(info.blocked.length&&!opts.force
     &&!(opts.opportunity&&info.blocked.every(b=>b==='range'))){
    const r=blockedAction(c,c.name+' — '+atk.name,
      blockedReasonsHtml(info,'m'),
      {kind:opts.offhand?'offhand':'attack',attackId,
       targetTokenId:info.targetToken?info.targetToken.id:null,mode},
      {...opts,secret});
    sendCharAction({kind:opts.offhand?'offhand':'attack',
      charId:c.id,attackId,
      targetTokenId:info.targetToken?info.targetToken.id:null,mode,rolls:[]});
    return{...r,distanceM:info.distanceM,effectiveRangeM:info.effectiveRangeM,
      blockedReasons:info.blocked}}
  // 🏹 MUNIÇÃO (etapa8/9): arco/besta/funda sem munição no
  // inventário NÃO dispara — bloqueio com o motivo, antes de
  // gastar ação/recarga. O consumo é depois dos bloqueios.
  const ammoBlock=(typeof ammoBlockForAttack==='function')
    ?ammoBlockForAttack(c,atk):null;
  if(ammoBlock&&!opts.force)
    return blockedAttempt(c.name,c.name+' — '+atk.name,
      ammoBlock.reason,{...opts,code:ammoBlock.code});
  // 🔫 Recarga (etapa5): arma com a propriedade recarga dispara
  // UMA vez por turno, não importa quantos ataques a ação dê —
  // Especialista em Besta ignora isso com bestas.
  if(S.combat.active&&weaponHasLoading(atk)&&!ignoresLoading(c,atk)
     &&!opts.force){
    const tkL=info.attackerToken||findCharToken(c,opts.attackerTokenId);
    const entryL=tkL?combatEntryForToken(tkL):null;
    if(entryL&&entryEcon(entryL).loadedAtkIds.includes(atk.id))
      return blockedAttempt(c.name,c.name+' — '+atk.name,
        '🔫 <b>'+esc(atk.name)+'</b> tem <b>recarga</b>: só um '
        +'disparo por turno (o talento <b>Especialista em Besta</b> '
        +'ignora isso)',{...opts,code:'loading'})}
  let reactionNote='';
  if(S.combat.active&&!opts.force){
    const tk=info.attackerToken||findCharToken(c,opts.attackerTokenId);
    const entry=tk?combatEntryForToken(tk):null;
    if(entry){const econ=entryEcon(entry);
      if(weaponHasLoading(atk)&&!econ.loadedAtkIds.includes(atk.id))
        econ.loadedAtkIds.push(atk.id);
      if(opts.opportunity){econ.reactionUsed=true;
        reactionNote=' <span class="small">(reação — ataque de '
          +'oportunidade)</span>'}
      else if(opts.reactionAttack){econ.reactionUsed=true;
        reactionNote=' <span class="small">(reação — '
          +'característica de classe)</span>'}
      else if(opts.bonusAttack){econ.bonusUsed=true;
        reactionNote=opts.offhand
          ?' <span class="small">(ação bônus — 🗡️🗡️ luta com '
            +'duas armas)</span>'
          :' <span class="small">(ação bônus — '
            +'característica de classe)</span>'}
      else if(isTokenTurn(tk)){econ.actionUsed=true;econ.attacksUsed++}
      else if(econ.readied){econ.reactionUsed=true;econ.readied=null;
        reactionNote=' <span class="small">(⏳ ação preparada '
          +'disparou — reação)</span>'}
      // ETAPA 3: mestre atacando fora do turno não gasta a reação
      // de ninguém (ele está pilotando/corrigindo a mesa).
      else if(actorRoleOf(opts)==='gm'){
        reactionNote=' <span class="small">(fora do turno — '
          +'mestre)</span>'}
      else{econ.reactionUsed=true;
        reactionNote=' <span class="small">(reação — ataque de '
          +'oportunidade, fora do turno)</span>'}}}
  // 🏹 MUNIÇÃO: o disparo passou por todos os bloqueios —
  // consome 1 agora (acerto ou erro, o tiro saiu).
  let ammoNote='';
  if(typeof consumeAttackAmmo==='function'){
    const am=consumeAttackAmmo(c,atk,opts);
    if(am&&am.note)ammoNote=am.note}
  const dice=makeDice(opts);
  const powerAtk=powerAttackFor(c,atk);
  const atkBonusEff=atk.bonus+(powerAtk?-5:0)+sub2AttackBonus(c);
  const roll=dice.d20(mode,atkBonusEff);
  // 🔮 Presságio (etapa4 rodada 2): o dado guardado do adivinho
  // SUBSTITUI a rolagem deste ataque.
  const portentFx=effectsOfChar(c)
    .find(e=>e.key==='pressagio'&&e.markDie>0);
  if(portentFx){
    roll.rolls=[portentFx.markDie];roll.pick=portentFx.markDie;
    roll.total=portentFx.markDie+atkBonusEff;
    roll.crit=portentFx.markDie===20;
    roll.fail=portentFx.markDie===1;
    const diviner=S.chars.find(x=>x.id===portentFx.casterCharId);
    if(diviner)sub2Spend(diviner,'Dados de Presságio',1);
    endActiveEffect(portentFx,'presságio cumprido',
      {silent:true,keepTemp:true});
    sub2AtkNote+=(sub2AtkNote?' ':'')
      +'🔮 <b>Presságio</b>: a rolagem foi substituída pelo dado '
      +'guardado ('+roll.pick+').'}
  let critAt=critThresholdFor(c);
  // 🗡️ Maldição da Lâmina Maldita (etapa4): contra o amaldiçoado,
  // o crítico do bruxo sai no 19–20.
  const curseFx=info.targetChar?curseEffectOn(c,info.targetChar):null;
  if(curseFx)critAt=Math.min(critAt,19);
  if(roll.pick>=critAt&&roll.pick>1)roll.crit=true; // Crítico Aprimorado
  const blessAtk=blessRollBonus(charConds(c),dice.die);
  if(blessAtk.value)roll.total+=blessAtk.value;
  const inspAtk=consumeBardicInspiration(c,dice.die);
  if(inspAtk.value)roll.total+=inspAtk.value;
  // ETAPA 4: bônus guardados que somam NESTA jogada de ataque.
  let etapa4AtkNote='';
  if(sub2AtkNote)etapa4AtkNote+=sub2AtkNote;
  // 🎯 Precisão do Líder: bônus já rolado pelo Mestre de Batalha.
  const plFx=effectsOfChar(c).find(e=>e.atkBonusNext>0);
  if(plFx){roll.total+=plFx.atkBonusNext;
    etapa4AtkNote+='<br>🎯 <b>Precisão do Líder</b>: +'
      +plFx.atkBonusNext+' neste ataque.';
    endActiveEffect(plFx,'usada no ataque',
      {silent:true,keepTemp:true})}
  // 🎲 Ataque Preciso (manobra armada): rola o dado de
  // superioridade e soma no ataque — gasta o dado mesmo errando.
  if(armedMnvKey==='ataque-preciso'){
    if(spendSuperiorityDie(c)){
      const die=superiorityDie(c),v=dice.die(die);
      roll.total+=v;
      etapa4AtkNote+='<br>🎲 <b>Ataque Preciso</b>: +1d'+die
        +' ['+v+'] neste ataque (dado gasto; restam '
        +superiorityLeft(c)+').'}
    clearArmedManeuver(c)}
  // 🌀 Proteção Entrópica valeu neste ataque: consome o efeito.
  [...effectsOfChar(c)].filter(e=>e.key==='vantagem-entropica'
      &&markHit(e))
    .forEach(e=>endActiveEffect(e,'vantagem usada no ataque',
      {silent:true,keepTemp:true}));
  // 🌑 Passo das Sombras valeu neste ataque: consome o efeito.
  [...effectsOfChar(c)].filter(e=>e.key==='vantagem-passo')
    .forEach(e=>endActiveEffect(e,'vantagem usada no ataque',
      {silent:true,keepTemp:true}));
  const targetCA=info.targetChar?effectiveAcForChar(info.targetChar)
    :(info.targetToken?effectiveAcForToken(info.targetToken):null);
  let hit=targetCA===null?null:(roll.crit?true:roll.fail?false:roll.total>=targetCA);
  // Santuário: atacante testa SAB ou não consegue atacar o alvo.
  let sanctuaryNote='';
  const sanctuaryFx=info.targetChar?effectsOfChar(info.targetChar)
    .find(e=>e.key==='santuario'):null;
  if(sanctuaryFx&&hit){
    const svBonus=saveBonus(c,'SAB');
    const sv=dice.d20('normal',svBonus);
    const svPassed=sv.total>=sanctuaryFx.repeatSaveDc;
    sanctuaryNote='<br>🕊️ <b>Santuário</b>: '+esc(c.name)
      +' testa SAB '+fmtMod(svBonus)+': ['+sv.pick+'] = <b>'+sv.total
      +'</b> vs CD '+sanctuaryFx.repeatSaveDc+' → '
      +(svPassed?'✅ passou, pode atacar':'❌ falhou — não consegue atacar '
        +esc(info.targetChar.name)+' neste turno (escolha outro alvo)');
    if(!svPassed)hit=false}
  // 🛡️ Armadura de Maldições (etapa4): quem está amaldiçoado
  // pelo bruxo tem 50% de chance de errar o golpe nele (d6: 4+).
  let hexArmorNote='';
  if(hit&&info.targetChar&&clsLv(info.targetChar,'bruxo',10)
     &&subclassKeyOf(info.targetChar)==='hexblade'
     &&curseEffectOn(info.targetChar,c)){
    const d6=dice.die(6);
    if(d6>=4){hit=false;
      hexArmorNote='<br>🛡️ <b>Armadura de Maldições</b>: d6 ['
        +d6+'] ≥ 4 — o ataque se perde na maldição!'}
    else hexArmorNote='<br>🛡️ <b>Armadura de Maldições</b>: d6 ['
      +d6+'] — a maldição não desviou o golpe.'}
  const autoCrit=!!(hit&&info.targetToken&&info.distanceM!==null
    &&info.distanceM<=1.5+1e-9
    &&tokenConds(info.targetToken).some(k=>k==='paralisado'||k==='inconsciente'));
  if(autoCrit)roll.crit=true;
  // 🗡️ Assassinar (etapa4): acerto do Assassino em alvo SURPRESO
  // (condição 😲 Surpreso) é crítico automático.
  const assassinoCrit=!!(hit&&clsLv(c,'ladino',3)
    &&subclassKeyOf(c)==='assassino'&&info.targetToken
    &&tokenConds(info.targetToken).includes('surpreso'));
  if(assassinoCrit)roll.crit=true;
  // 🎭 Finta mirando ESTE alvo (o dado de dano entra no acerto;
  // o efeito encerra após este ataque, acertando ou errando).
  const feintFx=hit!==null
    ?effectsOfChar(c).find(e=>e.key==='finta'&&markHit(e)):null;
  // ETAPA 5: marcas do turno dos talentos (Atacar feito, arma de
  // uma mão, desarmado acertou, alvos corpo a corpo — ver
  // markFeatAttackFlags).
  markFeatAttackFlags(c,atk,info,hit===true,opts);
  // 🥷 Furtivo (etapa5): errou o ataque à distância escondido →
  // continua escondido (a revelação acima é desfeita).
  if(hit===false&&stealthBefore&&hasFeat(c,'Furtivo')
     &&info.attackerToken
     &&(info.distanceM!==null?info.distanceM>1.5+1e-9
       :(+atk.rangeM||1.5)>1.5)){
    info.attackerToken.stealthHidden=stealthBefore}
  let dmg=null,amount=0;
  let extraDmgNote='';
  // 🗡️🗡️ Luta com Duas Armas (etapa3): a fórmula da 2ª arma já
  // chega SEM o modificador de atributo (performOffhandAttack
  // troca antes de chamar); com o estilo, o modificador soma.
  if(opts.offhand)extraDmgNote+='<br>🗡️🗡️ <b>Luta com Duas '
    +'Armas</b>: '+(opts.offhandStyle
      ?'estilo <b>Combate com Duas Armas</b> — o modificador de '
        +'atributo SOMA neste dano.'
      :'dano <b>sem</b> o modificador de atributo (regra da '
        +'luta com duas armas).');
  if(hit!==false){dmg=rollDiceFormula(atk.dmgFormula,
      {crit:roll.crit,dieFn:dice.die});
    amount=Math.max(0,dmg.total);
    // ⚔️ Estilo Armas Grandes (etapa2): rerrola 1–2 nos dados de
    // dano da arma de duas mãos (versátil conta como duas mãos —
    // a ficha não registra a empunhadura), 1× por dado.
    if(hit&&!roll.crit&&hasFightingStyle(c,'armas-grandes')
       &&/duas m[ãa]os|vers[áa]til/.test(atk.props||'')
       &&Array.isArray(dmg.rolls)){
      let gwfNote='',gwfDelta=0;
      dmg.rolls.forEach(g=>{(g.values||[]).forEach((v,i)=>{
        if(v<=2){const nv=dice.die(g.sides);g.values[i]=nv;
          gwfDelta+=(nv-v)*(g.sign<0?-1:1);
          gwfNote+=' '+v+'→'+nv}})});
      if(gwfNote){amount=Math.max(0,amount+gwfDelta);
        dmg.total+=gwfDelta;
        dmg.text=dmg.rolls.map(r=>(r.sign<0?'− ':'')+r.qty+'d'
          +r.sides+' ['+r.values.join(', ')+']').join(' + ')
          +(dmg.modifier?(dmg.modifier>0?' + ':' − ')
            +Math.abs(dmg.modifier):'');
        extraDmgNote+='<br>⚔️ <b>Armas Grandes</b>: dados 1–2 '
          +'rerrolados ('+gwfNote.trim()+').'}}
    // 🦁 Atacante Selvagem (etapa5): 1×/turno, ao acertar com
    // arma corpo a corpo, rola os dados de dano da arma DE NOVO
    // e usa o MAIOR total (automático, registrado aqui).
    const meleeWpn=info.distanceM!==null&&info.distanceM!==undefined
      ?info.distanceM<=1.5+1e-9:(+atk.rangeM||1.5)<=1.5;
    if(hit&&meleeWpn&&hasFeat(c,'Atacante Selvagem')){
      const fe=featEconOf(c,opts);
      if(!fe.econ||!fe.econ.savageUsed){
        if(fe.econ)fe.econ.savageUsed=true;
        const alt=rollDiceFormula(atk.dmgFormula,
          {crit:roll.crit,dieFn:dice.die});
        if(alt.total>dmg.total){
          extraDmgNote+='<br>🦁 <b>Atacante Selvagem</b>: dano '
            +'rolado 2× ('+dmg.total+' × '+alt.total+') — fica o '
            +'maior: <b>'+alt.total+'</b>.';
          dmg=alt;amount=Math.max(0,alt.total)}
        else extraDmgNote+='<br>🦁 <b>Atacante Selvagem</b>: '
          +'dano rolado 2× ('+dmg.total+' × '+alt.total+') — '
          +'fica o primeiro.'}}
    // 🗡️ Perfurante (etapa5): 1×/turno rerrola UM dado de dano
    // perfurante (vale o novo); em crítico, soma UM dado extra
    // da arma.
    if(hit&&normDmgType(atk.dmgType)==='perfurante'
       &&hasFeat(c,'Perfurante')&&Array.isArray(dmg.rolls)){
      const fe=featEconOf(c,opts);
      const rebuildText=()=>{dmg.text=dmg.rolls
        .map(r=>(r.sign<0?'− ':'')+r.qty+'d'+r.sides+' ['
          +r.values.join(', ')+']').join(' + ')
        +(dmg.modifier?(dmg.modifier>0?' + ':' − ')
          +Math.abs(dmg.modifier):'')};
      if(roll.crit){
        const g0=dmg.rolls.find(g=>g.sign>=0&&g.values.length);
        if(g0){const extra=dice.die(g0.sides);
          g0.qty=(g0.qty||g0.values.length)+1;
          g0.values.push(extra);
          dmg.total+=extra;amount+=extra;rebuildText();
          extraDmgNote+='<br>🗡️ <b>Perfurante</b>: crítico soma '
            +'1 dado extra da arma (+'+extra+').'}}
      if(!fe.econ||!fe.econ.piercerUsed){
        let lowG=null,lowI=-1,lowV=Infinity;
        dmg.rolls.forEach(g=>{if(g.sign<0)return;
          (g.values||[]).forEach((v,i)=>{
            if(v<lowV){lowV=v;lowG=g;lowI=i}})});
        if(lowG&&lowV<lowG.sides){
          if(fe.econ)fe.econ.piercerUsed=true;
          const nv=dice.die(lowG.sides);
          lowG.values[lowI]=nv;
          dmg.total+=(nv-lowV);amount+=(nv-lowV);rebuildText();
          extraDmgNote+='<br>🗡️ <b>Perfurante</b>: um dado '
            +'rerrolado ('+lowV+' → '+nv+'; vale o novo).'}}}
    if(powerAtk&&hit){amount+=10;
      extraDmgNote+='<br>💥 <b>'
        +(powerAtk==='gwm'?'Mestre em Armas Pesadas':'Atirador de Elite')
        +'</b>: +<b>10</b> de dano (ataque −5/+10).'}
    if(hit){
      // 🔥 FÚRIA (anim12): +dano de fúria em ataque corpo a corpo de
      // FOR enquanto o efeito Fúria está ativo no atacante.
      const meleeHit=info.distanceM!==null
        ?info.distanceM<=1.5+1e-9:atk.rangeM<=1.5;
      if(isRaging(c)&&meleeHit&&isStrMeleeAttack(c,atk,info)){
        const rb=rageDamageBonus(c);amount+=rb;
        extraDmgNote+='<br>🔥 <b>Fúria</b>: +<b>'+rb+'</b> de dano.'}
      // 💥 Crítico Brutal (anim12): crítico corpo a corpo do bárbaro
      // soma dados extras da arma (1 no nv 9, 2 no 13, 3 no 17).
      if(roll.crit&&meleeHit
         &&typeof classKeyOfChar==='function'
         &&classKeyOfChar(c)==='barbaro'&&(+c.level||1)>=9){
        const dieTerm=(String(atk.dmgFormula||'').match(/(\d+)d(\d+)/)||[])[2];
        if(dieTerm){const nB=(+c.level>=17)?3:(+c.level>=13)?2:1;
          let extraB=0;const rollsB=[];
          for(let i=0;i<nB;i++){const v=dice.die(+dieTerm);
            rollsB.push(v);extraB+=v}
          amount+=extraB;
          extraDmgNote+='<br>💥 <b>Crítico Brutal</b>: +'+nB+'d'
            +dieTerm+' ['+rollsB.join(', ')+'] = +<b>'+extraB+'</b>.'}}
      // 🗡️ Ataque Furtivo (anim12): 1×/turno, com vantagem OU aliado
      // adjacente ao alvo, arma de acuidade ou à distância.
      if(typeof classKeyOfChar==='function'
         &&classKeyOfChar(c)==='ladino'&&info.targetToken){
        const tkS=info.attackerToken||findCharToken(c,opts.attackerTokenId);
        const enS=tkS?combatEntryForToken(tkS):null;
        const ecS=enS?entryEcon(enS):null;
        const finesse=/acuidade/.test(atk.props||'');
        const ranged=atk.rangeM>1.5;
        if((finesse||ranged)&&(!S.combat.active||!ecS||!ecS.sneakUsed)){
          const allyAdj=!modeInfo||mode!=='adv'
            ?allyAdjacentToTarget(c,info):false;
          if(mode==='adv'||allyAdj){
            const nD=Math.ceil(Math.max(1,+c.level||1)/2);
            const diceN=roll.crit?nD*2:nD;
            let sTot=0;const sRolls=[];
            for(let i=0;i<diceN;i++){const v=dice.die(6);
              sRolls.push(v);sTot+=v}
            amount+=sTot;if(ecS)ecS.sneakUsed=true;
            extraDmgNote+='<br>🗡️ <b>Ataque Furtivo</b>: +'+diceN
              +'d6 ['+sRolls.join(', ')+'] = +<b>'+sTot+'</b>'
              +(mode==='adv'?' (vantagem)':' (aliado adjacente ao alvo)')
              +(roll.crit?' · dados dobrados no crítico':'')+'.'}}}
      // 🔥 Fúria se mantém: atacar criatura hostil neste turno conta
      // p/ a fúria não acabar no fim do turno (regra dos 5e).
      if(meleeHit&&isRaging(c)&&info.targetToken)
        markRageActivity(c,'attacked')}
    if(hit){
      // Dano extra de efeito no alvo (Bruxaria/Marca) ou no atacante
      // (Favor Divino), so quando o conjurador do efeito e quem ataca
      // ou o efeito mora no atacante.
      const tgtFx=info.targetToken?effectsOfToken(info.targetToken):[];
      [...tgtFx.filter(e=>e.extraDmgFormula&&e.casterCharId===c.id),
       ...effectsOfChar(c).filter(e=>e.extraDmgFormula
         &&e.targetCharId===c.id
         &&e.key!=='absorver-elementos')].forEach(e=>{
        const r=rollDiceFormula(e.extraDmgFormula,
          {crit:roll.crit,dieFn:dice.die});
        amount+=Math.max(0,r.total);
        extraDmgNote+='<br>✨ <b>'+esc(e.name)+'</b>: +<b>'+r.total
          +'</b>'+(e.extraDmgType?' '+esc(e.extraDmgType):'')
          +' de dano extra.'
          +(e.extraDmgOnce?' <b>(consumido — só no 1º acerto)</b>':'');
        // Golpes/Marca da Punição (etapa1b): o dano extra vale SÓ no
        // próximo acerto e é consumido aqui; o efeito/concentração
        // permanece (condição/dano recorrente seguem com o mestre).
        // Favor Divino NÃO tem extraDmgOnce: soma em todos os acertos.
        if(e.extraDmgOnce)e.extraDmgFormula=''});
      // Absorver Elementos: dano extra só no próximo acerto corpo a
      // corpo, consumindo o extra (a resistência continua).
      const absorbFx=effectsOfChar(c).find(e=>
        e.key==='absorver-elementos'&&e.extraDmgFormula);
      const meleeAtk=info.distanceM!==null
        ?info.distanceM<=1.5+1e-9:atk.rangeM<=1.5;
      if(absorbFx&&meleeAtk){
        const r=rollDiceFormula(absorbFx.extraDmgFormula,
          {crit:roll.crit,dieFn:dice.die});
        amount+=Math.max(0,r.total);
        extraDmgNote+='<br>🌀 <b>Absorver Elementos</b>: +<b>'
          +r.total+'</b> '+esc(absorbFx.extraDmgType||'')
          +' de dano extra (consumido).';
        absorbFx.extraDmgFormula=''}
      // Devorador de Vidas (invocação): +CAR de dano necrótico
      // com a arma do pacto, 1× por turno.
      if(/arma do pacto/.test(atk.props||'')
         &&((c.choices||{}).invocations||[]).includes('devorador-vidas')){
        const tkL=findCharToken(c,opts.attackerTokenId);
        const enL=tkL?combatEntryForToken(tkL):null;
        const ecL=enL?entryEcon(enL):null;
        if(!S.combat.active||(ecL&&!ecL.lifedrinkerUsed)){
          if(ecL)ecL.lifedrinkerUsed=true;
          const chaL=modOf(c.attrs.CAR||10);
          if(chaL>0){amount+=chaL;
            extraDmgNote+='<br>💀 <b>Devorador de Vidas</b>: +<b>'
              +chaL+'</b> de dano necrótico.'}}}
      // Sentinela: acerto de oportunidade zera o deslocamento
      // do alvo até o fim do próximo turno dele.
      if(reactionNote.includes('oportunidade')&&info.targetChar
         &&(c.feats||[]).includes('Sentinela')){
        applySpeedCut(info.targetChar,
          Math.max(0,Number(info.targetChar.speedM)||9),
          {onTurnOfCharId:info.targetChar.id,skip:1});
        extraDmgNote+='<br>🛡️ <b>Sentinela</b>: deslocamento de '
          +esc(info.targetChar.name)+' vira <b>0</b> até o fim do '
          +'próximo turno dele.'}
      // 🤺 Estilo Duelo (etapa2): +2 no dano com arma corpo a
      // corpo de UMA mão (sem 'duas mãos' nas propriedades e sem
      // ser o próprio punho — Artes Marciais tem regra própria).
      if(meleeAtk&&hasFightingStyle(c,'duelo')&&!opts.offhand
         &&!/duas m[ãa]os/.test(atk.props||'')
         &&atk.id!=='desarmado'){
        amount+=2;
        extraDmgNote+='<br>🤺 <b>Duelo</b>: +<b>2</b> de dano '
          +'(arma de uma mão).'}
      // 🌟 Destruição Divina Aprimorada (etapa2): paladino nv 11+
      // soma 1d8 radiante em TODO acerto corpo a corpo (2d8 no
      // crítico — entra no dano da arma, limitação anotada).
      if(meleeAtk&&clsLv(c,'paladino',11)){
        const nI=roll.crit?2:1;let totI=0;const rollsI=[];
        for(let i=0;i<nI;i++){const v=dice.die(8);
          rollsI.push(v);totI+=v}
        amount+=totI;
        extraDmgNote+='<br>🌟 <b>Destruição Divina Aprimorada</b>: +'
          +nI+'d8 ['+rollsI.join(', ')+'] = +<b>'+totI+'</b> '
          +'radiante.'}
      // 💫 Golpe Atordoante (etapa2): com o golpe ARMADO (botão do
      // monge), o 1º acerto corpo a corpo gasta 1 ki e o alvo faz
      // resistência de CON (CD do ki) ou fica Atordoado até o fim
      // do próximo turno do monge.
      if(meleeAtk&&clsLv(c,'monge',5)&&info.targetChar
         &&effectsOfChar(c).some(e=>e.key==='atordoante-armado')){
        const armedFx=effectsOfChar(c)
          .find(e=>e.key==='atordoante-armado');
        endActiveEffect(armedFx,'golpe atordoante disparou',
          {silent:true});
        if(resourceLeft(c,'Ki')>0){
          spendResource(c,'Ki');
          const dcStun=kiSaveDC(c);
          const srStun=saveRollForTarget(info.targetChar,
            info.targetToken,'CON',dice,null);
          const passedStun=!srStun.autoFail
            &&srStun.roll.total>=dcStun;
          recordSaveRoll(info.targetChar,{attr:'CON',
            total:srStun.roll.total,dc:dcStun,passed:passedStun,
            source:'Golpe Atordoante'});
          extraDmgNote+='<br>💫 <b>GOLPE ATORDOANTE</b> (−1 ki): '
            +esc(info.targetChar.name)+' resiste CON '
            +fmtMod(saveBonus(info.targetChar,'CON'))+': ['
            +srStun.roll.pick+'] = <b>'+srStun.roll.total
            +'</b> vs CD '+dcStun+' → '+(passedStun
              ?'✅ resistiu'
              :'❌ <b>ATORDOADO</b> até o fim do próximo turno de '
                +esc(c.name)+'!');
          if(!passedStun){
            const expStun=expiryForEffect(
              {expiry:'endNextTurnCaster'},
              info.attackerToken||findCharToken(c),
              info.targetToken,{rounds:null,
               label:'até o fim do próximo turno do monge'});
            applyActiveEffect(info.targetChar,info.targetToken,{
              key:'atordoado-golpe',name:'Atordoado (Golpe)',
              icon:'💫',condition:'atordoado',
              sourceSpell:'',casterCharId:c.id,casterName:c.name,
              ...expStun},opts)}}
        else extraDmgNote+='<br>💫 <b>Golpe Atordoante</b> estava '
          +'armado, mas <b>'+esc(c.name)+'</b> está sem ki — nada '
          +'aconteceu.'}
      // ===== ETAPA 4 RODADA 2: resolução no acerto =====
      // ✨ Golpe Divino (clérigo nv 8+): 1×/turno, o acerto com
      // arma soma 1d8 do tipo do domínio (2d8 no nv 14; o tipo
      // entra somado no dano da arma, como a Destruição Divina
      // Aprimorada do paladino).
      if(clsLv(c,'clerigo',8)&&SUB2_DIVINE_STRIKE[c.subclass]
         &&!sub2TurnMark(c,'golpe-divino')){
        const nD=(((+c.level||1)>=14)?2:1)*(roll.crit?2:1);let totD=0;
        const rollsD=[];for(let i=0;i<nD;i++){const v=dice.die(8);
          rollsD.push(v);totD+=v}
        amount+=totD;
        extraDmgNote+='<br>✨ <b>Golpe Divino</b>: +'+nD+'d8 ['
          +rollsD.join(', ')+'] = +<b>'+totD+'</b> de dano '
          +SUB2_DIVINE_STRIKE[c.subclass]+' (1×/turno).'}
      // 🏹 Matador de Colossos (caçador): +1d8 1×/turno contra
      // alvo que já perdeu PV.
      if(clsLv(c,'patrulheiro',3)&&subclassKeyOf(c)==='cacador'
         &&c.choices&&c.choices.hunterPrey==='colossos'
         &&info.targetChar
         &&(info.targetChar.hp<effectiveHpMax(info.targetChar)
           ||(info.targetToken&&info.targetToken.hp
             <info.targetToken.hpMax))
         &&!sub2TurnMark(c,'colossos')){
        const nC=roll.crit?2:1;let totC=0;const rollsC=[];
        for(let i=0;i<nC;i++){const v=dice.die(8);
          rollsC.push(v);totC+=v}
        amount+=totC;
        extraDmgNote+='<br>🏹 <b>Matador de Colossos</b>: +'
          +nC+'d8 ['+rollsC.join(', ')+'] = +<b>'+totC
          +'</b> (alvo já ferido, 1×/turno).'}
      // 🏹 Quebrador de Hordas: acertou e há OUTRO hostil a
      // 1,5 m do alvo → o ataque extra fica no botão.
      if(clsLv(c,'patrulheiro',3)&&subclassKeyOf(c)==='cacador'
         &&c.choices&&c.choices.hunterPrey==='hordas'
         &&info.targetToken&&!sub2TurnMark(c,'hordas')){
        const vizinho=scene().tokens.find(t=>
          t.id!==info.targetToken.id
          &&(!info.attackerToken||t.id!==info.attackerToken.id)
          &&charOfToken(t)&&charOfToken(t).kind!==c.kind
          &&!(charOfToken(t).conditions||[]).includes('morto')
          &&tokenDistanceM(info.targetToken,t)<=2.2);
        if(vizinho){c.hordeReadyFor=vizinho.id;
          extraDmgNote+='<br>🏹 <b>Quebrador de Hordas</b>: '
            +'ataque extra liberado contra <b>'
            +esc(vizinho.name)+'</b> (botão na barra de ações).'}}
      // 🥋 Técnica da Mão Aberta: no acerto DESARMADO com a
      // técnica armada (botão), aplica e consome.
      if(meleeAtk&&atk.id==='desarmado'&&info.targetChar
         &&clsLv(c,'monge',3)&&subclassKeyOf(c)==='mao-aberta'){
        const maoFx=effectsOfChar(c).find(e=>e.key==='mao-aberta');
        if(maoFx){
          endActiveEffect(maoFx,'técnica aplicada no acerto',
            {silent:true});
          const dcMao=sub2KiDc(c),modo=c._maoModo||'derrubar';
          if(modo==='sem-reacao'){
            applyActiveEffect(info.targetChar,info.targetToken,{
              key:'sem-reacao-mao',name:'🥋 Sem reação (Mão Aberta)',
              icon:'🥋',casterCharId:c.id,casterName:c.name,
              noReaction:true,manualDuration:true,
              durationLabel:'até o fim do próximo turno dele',
              note:'Não pode usar reações (Técnica da Mão '
                +'Aberta).'},opts);
            extraDmgNote+='<br>🥋 <b>Técnica da Mão Aberta</b>: '
              +esc(info.targetChar.name)+' <b>perde a reação</b> '
              +'até o fim do próximo turno dele.'}
          else{
            const attrMao=modo==='derrubar'?'DES':'FOR';
            const srMao=saveRollForTarget(info.targetChar,
              info.targetToken,attrMao,dice,null);
            const passMao=!srMao.autoFail
              &&srMao.roll.total>=dcMao;
            extraDmgNote+='<br>🥋 <b>Técnica da Mão Aberta</b> ('
              +modo+'): '+esc(info.targetChar.name)+' resiste '
              +attrMao+' ['+srMao.roll.pick+'] = <b>'
              +srMao.roll.total+'</b> vs CD '+dcMao+' → '
              +(passMao?'✅ resistiu':'❌ falhou');
            if(!passMao){
              if(modo==='derrubar'){
                addCharConditions(info.targetChar,['caido']);
                extraDmgNote+=' e <b>CAIU</b>.'}
              else{const pr=pushToken(info.targetToken,
                  info.attackerToken||findCharToken(c),4.5,opts);
                extraDmgNote+=' — <b>empurrado '
                  +(pr&&pr.movedM?fmtM1(pr.movedM):'4,5 m')
                  +'</b>.'}}}}
        // 🫨 Palma Vibrante: planta a vibração no acerto.
        const palmaFx=effectsOfChar(c)
          .find(e=>e.key==='palma-vibrante');
        if(palmaFx){
          endActiveEffect(palmaFx,'vibração plantada',
            {silent:true});
          applyActiveEffect(info.targetChar,info.targetToken,{
            key:'vibracao',name:'🫨 Vibração (Palma Vibrante)',
            icon:'🫨',casterCharId:c.id,casterName:c.name,
            manualDuration:true,durationLabel:'até o monge liberar',
            note:'Vibração plantada pela Palma Vibrante: o monge '
              +'pode liberá-la com uma ação (CON ou cai a 0 PV).'},
            opts);
          extraDmgNote+='<br>🫨 <b>Palma Vibrante</b>: a '
            +'vibração foi plantada em <b>'
            +esc(info.targetChar.name)+'</b>.'}}
      // ===== ETAPA 4: resolução no acerto =====
      // 🗡️ Golpe Místico (Cavaleiro Arcano nv 10): o alvo acertado
      // tem desvantagem na próxima resistência contra a magia
      // do guerreiro (efeito consumido em etapa4SaveMeta).
      if(clsLv(c,'guerreiro',10)
         &&subclassKeyOf(c)==='cavaleiro-arcano'&&info.targetChar){
        applyActiveEffect(info.targetChar,info.targetToken,
          {key:'golpe-mistico',name:'🗡️ Golpe Místico',icon:'🗡️',
           casterCharId:c.id,casterName:c.name,
           markCharId:c.id,manualDuration:true,
           durationLabel:'até a próxima resistência contra '
             +'a magia de '+c.name,
           expiryLabel:'o golpe místico passou',
           note:'Desvantagem na próxima resistência contra '
             +'magia de '+c.name+' (Golpe Místico).'},opts);
        extraDmgNote+='<br>🗡️ <b>Golpe Místico</b>: <b>'
          +esc(info.targetChar.name)+'</b> tem <b>desvantagem</b> '
          +'na próxima resistência contra a magia de '
          +esc(c.name)+'.'}
      // 🗡️ Maldição da Lâmina Maldita: +proficiência no dano
      // contra o alvo amaldiçoado.
      if(curseFx){
        amount+=charProfBonus(c);
        extraDmgNote+='<br>🗡️ <b>Maldição da Lâmina Maldita</b>: +'
          +charProfBonus(c)+' (proficiência) de dano.'}
      // 🎭 Finta: o dado entra no dano contra a criatura fintada.
      if(feintFx){
        const fv=dice.die(feintFx.markDie||8);
        amount+=fv;
        extraDmgNote+='<br>🎭 <b>Finta</b>: +1d'
          +(feintFx.markDie||8)+' ['+fv+'] = +<b>'+fv+'</b> de dano.'}
      // 🎲 Manobras de acerto ARMADAS (Mestre de Batalha): gastam
      // 1 dado, somam no dano e disparam o efeito da manobra.
      const MNVR_HIT=['derrubar','desarmar','empurrar',
        'golpe-ameacador','golpe-provocador','golpe-distracao',
        'ataque-varredura','manobra-aliado','estocada'];
      if(armedMnvKey&&MNVR_HIT.includes(armedMnvKey)){
        if(spendSuperiorityDie(c)){
          const dieS=superiorityDie(c),dv=dice.die(dieS);
          amount+=dv;
          const dcM=maneuverDc(c);
          const tCh=info.targetChar,tTk=info.targetToken;
          extraDmgNote+='<br>🎲 <b>'+esc(maneuverName(armedMnvKey))
            +'</b>: +1d'+dieS+' ['+dv+'] = +<b>'+dv+'</b> de dano '
            +'(dados restantes: '+superiorityLeft(c)+').';
          const saveMnv=(attr)=>{
            const sr=saveRollForTarget(tCh,tTk,attr,dice,null);
            return{sr,passed:!sr.autoFail&&sr.roll.total>=dcM}};
          const applyCondMnv=(cond,extraData)=>{
            if(tCh)applyActiveEffect(tCh,tTk,{key:'manobra-'+armedMnvKey,
              name:'🎲 '+maneuverName(armedMnvKey),icon:'🎲',
              casterCharId:c.id,casterName:c.name,
              condition:cond,manualDuration:true,
              ...(extraData||{})},opts);
            else if(tTk&&!tokenConds(tTk).includes(cond))
              tTk.conditions=[...tokenConds(tTk),cond]};
          if(armedMnvKey==='derrubar'){
            const aCells=Math.max(1,Math.round(
              (info.attackerToken||{}).size||1));
            const tCells=Math.max(1,Math.round((tTk||{}).size||1));
            if(tCells-aCells>1)
              extraDmgNote+='<br>🎲 <b>Derrubar</b>: o alvo é '
                +'grande demais p/ a manobra (máx. 1 categoria '
                +'acima) — só o dano entrou.';
            else{const{sr,passed}=saveMnv('FOR');
              extraDmgNote+='<br>🎲 <b>Derrubar</b>: '+esc(tTk.name)
                +' resiste FOR: ['+sr.roll.pick+'] = <b>'
                +sr.roll.total+'</b> vs CD '+dcM+' → '
                +(passed?'✅ resistiu':'❌ <b>CAÍDO</b>!');
              if(!passed)applyCondMnv('caido',{})}}
          if(armedMnvKey==='desarmar'){
            // 🗡️ Arma vinculada do Cavaleiro Arcano NÃO cai.
            const bonded=tCh&&subclassKeyOf(tCh)==='cavaleiro-arcano'
              &&tCh.choices&&Array.isArray(tCh.choices.armasVinculadas)
              &&tCh.choices.armasVinculadas.includes(atk.name);
            if(bonded)
              extraDmgNote+='<br>🎲 <b>Desarmar</b>: a arma de '
                +esc(tCh.name)+' é <b>vinculada</b> (Cavaleiro '
                +'Arcano) — não pode ser desarmada!';
            else{const{sr,passed}=saveMnv('FOR');
              extraDmgNote+='<br>🎲 <b>Desarmar</b>: '+esc(tTk.name)
                +' resiste FOR: ['+sr.roll.pick+'] = <b>'
                +sr.roll.total+'</b> vs CD '+dcM+' → '
                +(passed?'✅ segurou a arma':'❌ <b>a arma caiu</b> '
                  +'— sem ataques com ela até o início do turno '
                  +'dele (ele a recolhe)');
              if(!passed){
                // Expira no INÍCIO do próximo turno do ALVO (ele
                // recolhe a arma): o token do "ator" do cálculo
                // é o do próprio alvo.
                const expD=expiryForEffect(
                  {expiry:'startNextTurnCaster'},tTk,tTk,
                  {rounds:null,label:'até o início do próximo '
                    +'turno do alvo'});
                if(tCh)applyActiveEffect(tCh,tTk,
                  {key:'desarmado-manobra',name:'🎲 Desarmado '
                    +'(manobra)',icon:'🎲',casterCharId:c.id,
                   casterName:c.name,...(expD||{manualDuration:true}),
                   note:'A arma caiu (manobra Desarmar): ataques '
                     +'com arma bloqueados até o início do turno '
                     +'dele, quando a recolhe do chão.'},opts);
                else extraDmgNote+='<br><span class="small">📖 '
                  +'Monstro desarmado: o mestre conduz a arma no '
                  +'chão.</span>'}}}
          if(armedMnvKey==='empurrar'){
            const{sr,passed}=saveMnv('FOR');
            extraDmgNote+='<br>🎲 <b>Empurrar</b>: '+esc(tTk.name)
              +' resiste FOR: ['+sr.roll.pick+'] = <b>'+sr.roll.total
              +'</b> vs CD '+dcM+' → '+(passed?'✅ resistiu'
                :'❌ <b>empurrado</b>');
            if(!passed&&tTk&&info.attackerToken)
              extraDmgNote+=pushToken(tTk,info.attackerToken,4.5,
                {...opts})}
          if(armedMnvKey==='golpe-ameacador'
             ||armedMnvKey==='golpe-provocador'){
            const{sr,passed}=saveMnv('SAB');
            const ameaca=armedMnvKey==='golpe-ameacador';
            extraDmgNote+='<br>🎲 <b>'+(ameaca?'Golpe Ameaçador'
              :'Golpe Provocador')+'</b>: '+esc(tTk.name)
              +' resiste SAB: ['+sr.roll.pick+'] = <b>'+sr.roll.total
              +'</b> vs CD '+dcM+' → '+(passed?'✅ resistiu'
                :(ameaca?'❌ <b>amedrontado</b> até o fim do próximo '
                    +'turno de '+esc(c.name)
                  :'❌ <b>provocado</b>: desvantagem contra todos '
                    +'menos '+esc(c.name)+' até o fim do próximo '
                    +'turno dela'));
            if(!passed){
              const expM=expiryForEffect(
                {expiry:'endNextTurnCaster'},
                info.attackerToken||findCharToken(c),tTk,
                {rounds:null,label:'até o fim do próximo turno '
                  +'do Mestre de Batalha'});
              if(ameaca&&tCh)applyActiveEffect(tCh,tTk,
                {key:'manobra-ameacador',name:'🎲 Amedrontado '
                  +'(Golpe Ameaçador)',icon:'🎲',condition:'amedrontado',
                 casterCharId:c.id,casterName:c.name,
                 ...(expM||{manualDuration:true})},opts);
              else if(ameaca&&tTk
                      &&!tokenConds(tTk).includes('amedrontado'))
                tTk.conditions=[...tokenConds(tTk),'amedrontado'];
              else if(!ameaca&&tCh)applyActiveEffect(tCh,tTk,
                {key:'provocado',name:'🎲 Provocado',icon:'🎲',
                 casterCharId:c.id,casterName:c.name,
                 markCharId:c.id,
                 ...(expM||{manualDuration:true}),
                 note:'Provocado por '+c.name+': desvantagem em '
                   +'ataques contra qualquer outro até o fim do '
                   +'próximo turno dela.'},opts);
              else if(!ameaca)
                extraDmgNote+='<br><span class="small">📖 Provocado '
                  +'em monstro: o mestre aplica a desvantagem '
                  +'contra outros.</span>'}}
          if(armedMnvKey==='golpe-distracao'&&S.combat.active){
            S.combat.helpMarks=S.combat.helpMarks||[];
            S.combat.helpMarks.push({byCharId:c.id,
              byTokenId:info.attackerToken?info.attackerToken.id:null,
              enemyTokenId:tTk.id,round:S.combat.round,
              turnCount:combatTurnCount()});
            extraDmgNote+='<br>🎲 <b>Golpe Distraente</b>: o '
              +'próximo aliado que atacar <b>'+esc(tTk.name)
              +'</b> tem <b>vantagem</b>.'}
          if(armedMnvKey==='ataque-varredura'&&tTk){
            const outro=scene().tokens
              .filter(x=>x.id!==tTk.id
                &&(!info.attackerToken||x.id!==info.attackerToken.id)
                &&tokenDistanceM(tTk,x)<=1.5+1e-9
                &&(x.hp===undefined||x.hp>0))
              .sort((a,b)=>tokenDistanceM(tTk,a)
                -tokenDistanceM(tTk,b))[0];
            if(outro){
              const acO=charOfToken(outro)
                ?effectiveAcForChar(charOfToken(outro))
                :effectiveAcForToken(outro);
              if(acO!==null&&roll.total>=acO){
                extraDmgNote+='<br>🎲 <b>Varredura</b>: a mesma '
                  +'jogada ('+roll.total+') também acerta <b>'
                  +esc(outro.name)+'</b> (CA '+acO+') — ele sofre '
                  +'o dado (<b>'+dv+'</b>) de dano.';
                damageChar(outro,dv,atk.dmgType,
                  {sourceName:'Varredura de '+c.name,
                   sourceKind:'weapon',melee:true,
                   attackerTokenId:info.attackerToken
                     ?info.attackerToken.id:null,
                   attackerCharId:c.id,...opts})}
              else extraDmgNote+='<br>🎲 <b>Varredura</b>: a '
                +'jogada ('+roll.total+') não acerta <b>'
                +esc(outro.name)+'</b> (CA '+acO+') — sem dano '
                +'nele.'}
            else extraDmgNote+='<br>🎲 <b>Varredura</b>: nenhuma '
              +'outra criatura a 1,5 m do alvo — só o dano '
              +'principal entrou.'}
          if(armedMnvKey==='manobra-aliado'){
            const aliado=S.chars.filter(x=>x.id!==c.id&&x.hp>0
                &&(!tCh||x.id!==tCh.id))
              .map(x=>({ch:x,tk:findCharToken(x)}))
              .filter(a=>a.tk&&info.attackerToken
                &&tokenDistanceM(info.attackerToken,a.tk)<=9+1e-9)
              .sort((a,b)=>tokenDistanceM(info.attackerToken,a.tk)
                -tokenDistanceM(info.attackerToken,b.tk))[0];
            if(aliado){
              const eA=combatEntryForToken(aliado.tk);
              if(eA){const econA=entryEcon(eA);
                econA.disengaged=true;
                const metade=Math.floor(tokenSpeedM(aliado.tk)/2);
                econA.moveUsedM=Math.max(0,econA.moveUsedM-metade);
                extraDmgNote+='<br>🎲 <b>Manobra de Posicionamento'
                  +'</b>: <b>'+esc(aliado.ch.name)+'</b> pode se '
                  +'mover até <b>'+fmtM1(metade)+'</b> AGORA sem '
                  +'provocar ataques de oportunidade (arrasta o '
                  +'token dele).'}}
            else extraDmgNote+='<br>🎲 <b>Manobra de '
              +'Posicionamento</b>: nenhum aliado a até 9 m — só '
              +'o dano entrou.'}
        }
        clearArmedManeuver(c)}
      // 🐺 Sintonia do Lobo (etapa4): acerto derruba (armado).
      if(meleeAtk&&effectsOfChar(c)
          .some(e=>e.key==='totem-derrubar-armado')){
        const fxW=effectsOfChar(c)
          .find(e=>e.key==='totem-derrubar-armado');
        endActiveEffect(fxW,'derrubar do lobo disparou',
          {silent:true,keepTemp:true});
        const tCellsW=Math.max(1,Math.round(
          (info.targetToken||{}).size||1));
        if(tCellsW>2)
          extraDmgNote+='<br>🐺 <b>Totem do Lobo</b>: o alvo é '
            +'maior que Grande — não dá p/ derrubar.';
        else{
          const dcW=8+charProfBonus(c)+modOf(c.attrs.FOR);
          const srW=saveRollForTarget(info.targetChar,
            info.targetToken,'FOR',dice,null);
          const passedW=!srW.autoFail&&srW.roll.total>=dcW;
          extraDmgNote+='<br>🐺 <b>Totem do Lobo</b>: '
            +esc(info.targetToken.name)+' resiste FOR: ['
            +srW.roll.pick+'] = <b>'+srW.roll.total+'</b> vs CD '
            +dcW+' → '+(passedW?'✅ resistiu':'❌ <b>CAÍDO</b>!');
          if(!passedW){
            if(info.targetChar)
              addCharConditions(info.targetChar,['caido']);
            else if(info.targetToken
                    &&!tokenConds(info.targetToken).includes('caido'))
              info.targetToken.conditions=
                [...tokenConds(info.targetToken),'caido']}}}
      // 🔥 Lançar no Inferno (etapa4): acerto some com o alvo.
      if(effectsOfChar(c).some(e=>e.key==='lancar-inferno-armado')){
        const fxH=effectsOfChar(c)
          .find(e=>e.key==='lancar-inferno-armado');
        endActiveEffect(fxH,'lançar no inferno disparou',
          {silent:true,keepTemp:true});
        if(spendResource(c,'Lançar no Inferno')){
          const expH=expiryForEffect(
            {expiry:'endNextTurnCaster'},
            info.attackerToken||findCharToken(c),info.targetToken,
            {rounds:null,label:'até o fim do próximo turno '
              +'do bruxo'});
          const dataH={key:'lancado-inferno',
            name:'🔥 Lançado no Inferno',icon:'🔥',
            casterCharId:c.id,casterName:c.name,
            conditions:['incapacitado'],
            ...(expH||{manualDuration:true}),
            note:'Banido no Inferno por '+c.name+': some da '
              +'batalha até o fim do próximo turno dela; ao '
              +'voltar, sofre 10d10 de dano psíquico (demônios '
              +'são imunes).'};
          if(info.targetChar)
            applyActiveEffect(info.targetChar,info.targetToken,
              dataH,opts);
          else if(info.targetToken){
            info.targetToken.activeEffects=
              [...(info.targetToken.activeEffects||[]),
               sanitizeActiveEffect({...dataH,
                 targetTokenId:info.targetToken.id})];
            if(!tokenConds(info.targetToken).includes('incapacitado'))
              info.targetToken.conditions=
                [...tokenConds(info.targetToken),'incapacitado']}
          extraDmgNote+='<br>🔥 <b>LANÇAR NO INFERNO</b>: <b>'
            +esc(info.targetToken.name)+'</b> some da batalha '
            +'até o fim do próximo turno de '+esc(c.name)
            +' — e volta sofrendo <b>10d10 psíquico</b>.'}
        else extraDmgNote+='<br>🔥 <b>Lançar no Inferno</b> '
          +'estava armado, mas <b>'+esc(c.name)+'</b> está sem '
          +'usos — nada aconteceu.'}
      // 💀 Golpe Mortal (etapa4): Assassino nv 17 — alvo surpreso
      // resiste CON ou o dano DOBRA.
      if(assassinoCrit&&clsLv(c,'ladino',17)&&info.targetToken){
        const dcD=rogueSaveDc(c);
        const srD=saveRollForTarget(info.targetChar,
          info.targetToken,'CON',dice,null);
        const passedD=!srD.autoFail&&srD.roll.total>=dcD;
        extraDmgNote+='<br>💀 <b>GOLPE MORTAL</b>: '
          +esc(info.targetToken.name)+' resiste CON: ['
          +srD.roll.pick+'] = <b>'+srD.roll.total+'</b> vs CD '
          +dcD+' → '+(passedD?'✅ resistiu ao golpe mortal'
            :'❌ <b>falhou — o dano DOBRA</b>: '+amount+' → <b>'
              +(amount*2)+'</b>!');
        if(!passedD)amount*=2}
      if(effectsOfChar(c).some(e=>e.halfWeaponDamage)){
        const half=Math.floor(amount/2);
        extraDmgNote+='<br>💀 <b>Raio do Enfraquecimento</b>: dano '
          +'com arma de Força pela metade: '+amount+' → <b>'+half+'</b>.';
        amount=half}}}
  // 🎭 A Finta se encerra após o ataque contra a marca (acertando
  // ou errando) — o dado já entrou acima, se acertou.
  if(feintFx)endActiveEffect(feintFx,'a finta passou neste ataque',
    {silent:true,keepTemp:true});
  const approval=needsDamageApproval(opts);
  let pending=null,direct=null;
  const shieldOffer=hit?shieldOfferFor(info.targetChar,
    info.targetToken,roll.total,false,roll.crit):null;
  if(hit&&info.targetToken&&amount>0){
    const rec=createPendingDamage({kind:'damage',amount,crit:roll.crit,
      targetToken:info.targetToken,targetChar:info.targetChar,
      attackerChar:c,attackerToken:info.attackerToken,
      source:atk.name,dmgType:atk.dmgType,secret,
      sourceKind:'weapon',
      melee:info.distanceM!==null?info.distanceM<=1.5+1e-9:atk.rangeM<=1.5,
      attackTotal:roll.total,attackPick:roll.pick,shieldOffer});
    if(approval||shieldOffer||rec.duelistOffer||rec.cuttingOffer
       ||rec.valorOffer)pending=rec;
    else direct=rec}
  const distNote=info.targetToken&&info.distanceM!==null
    ?' <span class="small">(alvo a '+fmtM(info.distanceM)
      +' · alcance '+fmtM(atk.rangeM)+')</span>'
    :(!info.targetToken?' <span class="small">(sem alvo marcado 🎯 — sem checagem de alcance/CA)</span>'
      :' <span class="small">(sem token do atacante na cena — sem checagem de alcance)</span>');
  let html=(secret?'🤫 <span class="small">(rolagem secreta — só você vê)</span><br>':'')
    +'⚔️ <b>'+esc(atk.name)+'</b>'+reactionNote+distNote+'<br>'
    +'d20'+(mode!=='normal'?' ('+(mode==='adv'?'vantagem':'desvantagem')
      +'): ['+roll.rolls.join(', ')+'] → '+roll.pick:' ['+roll.pick+']')
    +' '+fmtMod(atkBonusEff).replace('+','+ ').replace('−','− ')
    +' = <span class="big '+(roll.crit?'crit':roll.fail?'fail':'')+'">'
    +roll.total+'</span>'
    +(powerAtk?'<br><span class="small">💥 '
      +(powerAtk==='gwm'?'Mestre em Armas Pesadas':'Atirador de Elite')
      +': −5 no ataque, +10 no dano se acertar</span>':'')
    +(roll.crit?' 🌟 <b>CRÍTICO!</b>'+(roll.pick<20
      ?' <span class="small">(Crítico '+(critAt===18?'Superior':'Aprimorado')
        +' '+critAt+'–20 do Campeão)</span>':'')
      :roll.fail?' 💀 <b>FALHA CRÍTICA!</b>':'')
    +(modeInfo.note?'<br><span class="small">🎲 '+esc(modeInfo.note)+'</span>':'')
    +(blessAtk.note?'<br><span class="small">'+esc(blessAtk.note)
      +' no ataque</span>':'')
    +(inspAtk.note?'<br><span class="small">'+esc(inspAtk.note)
      +' no ataque</span>':'')
    +(etapa4AtkNote||'');
  if(info.targetToken&&targetCA!==null)
    html+='<br>Contra <b>'+esc(info.targetChar?info.targetChar.name:info.targetToken.name)
      +'</b> (CA '+targetCA+'): '+(hit?'✅ <b>ACERTOU!</b>':'❌ <b>ERROU</b>');
  if(ammoNote)html+=ammoNote;
  if(sanctuaryNote)html+=sanctuaryNote;
  if(hexArmorNote)html+=hexArmorNote;
  if(elusiveNote)html+=elusiveNote;
  if(dmg&&hit!==false)html+='<br>🩸 Dano: '+dmg.text+' = <b>'+amount+'</b>'
    +(atk.dmgType?' '+esc(atk.dmgType):'')
    +(roll.crit?' <span class="small">(dados dobrados no crítico)</span>':'')
    +extraDmgNote;
  if(shieldOffer)html+='<br>🛡️ <b>'+esc(info.targetChar.name)
    +'</b> pode reagir com <b>Escudo Arcano</b> (+5 CA) antes do dano:';
  if(pending)html+='<br>'+pendingButtonHtml(pending);
  if(direct)html+='<br><span class="small">Aplicando o dano…</span>';
  // Dano de MONSTRO: público só vê acerto + TOTAL; fórmula/dados e
  // notas de dano extra ficam na versão do mestre (gmHtml).
  const npcAtk=isNpcSide(c,null);
  let pubHtmlAtk=html;
  if(npcAtk&&dmg&&hit!==false){
    pubHtmlAtk=html.replace('🩸 Dano: '+dmg.text+' = <b>'+amount+'</b>',
      '🩸 Dano: <b>'+amount+'</b>');
    if(extraDmgNote)pubHtmlAtk=pubHtmlAtk.replace(extraDmgNote,'')}
  if(!opts.fromRemote&&typeof emitAttackFx==='function')
    emitAttackFx(c,atk,{info,hit,crit:roll.crit});
  const atkDiceGroups=[{sides:20,values:[...roll.rolls]}];
  if(dmg&&hit!==false)(dmg.rolls||[]).forEach(r=>
    atkDiceGroups.push({sides:r.sides,values:[...r.values],
      secret:npcAtk}));
  const msg=actionChat(c.name,pubHtmlAtk,{secret,
    gmHtml:pubHtmlAtk!==html?html:undefined,
    dice:{rolls:atkDiceGroups,total:roll.total,
      dmgTotal:hit&&amount>0?amount:undefined,
      crit:roll.crit,fail:roll.fail,label:atk.name}});
  if(pending){pending.msgId=msg.id;
    maybeOfferShieldForPending(pending,approval);
    maybeOfferDuelistForPending(pending,approval);
    maybeOfferCuttingForPending(pending,approval);
    maybeOfferValorForPending(pending,approval)}
  if(direct)applyPendingRecord(direct,{secret});
  // ETAPA 5 — efeitos de talento NO ACERTO (veneno aplicado,
  // Esmagador, Cortante e o ataque bônus do Mestre em Armas
  // Pesadas). Rodam com o acerto confirmado; o dano em si pode
  // estar pendente de aprovação, mas empurrar/marcar é do golpe.
  if(hit&&info.targetToken&&amount>0)
    featOnHitEffects(c,atk,info,roll.crit,amount,opts);
  // 🔋 ETAPA 6 — usou habilidade de recarga: entra em recarga
  // (acertando ou não — a habilidade foi gasta).
  if(rechMin){c.rechargeUsed=c.rechargeUsed||{};
    c.rechargeUsed[atk.name]=true}
  // 👹 ETAPA 6 — condições do ataque do monstro (paralisar,
  // agarrar, derrubar, envenenar) com resistência automática.
  if(hit&&info.targetToken)
    monsterRiderOnHit(c,atk,info,dice,opts);
  // 💥 Mestre em Armas Pesadas: crítico OU derrubar criatura com
  // arma pesada corpo a corpo libera o ataque bônus (botão na
  // barra de ações).
  if(hit&&hasFeat(c,'Mestre em Armas Pesadas')
     &&/pesada/.test(String(atk.props||''))
     &&(info.distanceM!==null?info.distanceM<=1.5+1e-9
       :atk.rangeM<=1.5)){
    const killed=!!(direct&&info.targetChar
      &&info.targetChar.hp<=0);
    if(roll.crit||killed){
      const fe=featEconOf(c,opts);
      if(fe.econ&&isTokenTurn(fe.token)){
        fe.econ.gwmBonusReady=true;
        actionChat(c.name,'💥 <b>Mestre em Armas Pesadas</b>: '
          +(roll.crit?'crítico':'criatura derrubada')
          +' com arma pesada — <b>'+esc(c.name)+'</b> pode fazer '
          +'<b>um ataque corpo a corpo como ação bônus</b> '
          +'(botão na barra de ações).',{secret})}}}
  // ⚡ Castigo Divino (etapa2): acertou corpo a corpo → o app
  // PERGUNTA (botões no chat). Só cria na autoridade (mestre);
  // nada é gasto até o paladino escolher o espaço.
  if(hit&&info.targetToken&&(info.distanceM!==null
      ?info.distanceM<=1.5+1e-9:atk.rangeM<=1.5))
    createSmiteOffer({char:c,targetToken:info.targetToken,
      targetChar:info.targetChar,crit:roll.crit,secret});
  // 🎲 Responder/Riposte (etapa4): erraram o Mestre de Batalha
  // corpo a corpo → ele pode gastar reação + 1 dado p/ atacar
  // quem errou (o dado soma no dano se acertar).
  if(hit===false&&info.targetChar&&info.attackerToken
     &&(info.distanceM!==null?info.distanceM<=1.5+1e-9
       :atk.rangeM<=1.5)
     &&classKeyOfChar(info.targetChar)==='guerreiro'
     &&subclassKeyOf(info.targetChar)==='mestre-batalha'
     &&clsLv(info.targetChar,'guerreiro',3)
     &&maneuversKnown(info.targetChar).includes('riposte')
     &&superiorityLeft(info.targetChar)>0
     &&info.targetChar.hp>0){
    const defender=info.targetChar;
    const eligR=featureReactionEligible(defender,'riposte',
      {token:info.targetToken});
    if(eligR)createReactionOffer({kind:'riposte',char:defender,
      elig:eligR,targetTokenId:info.attackerToken.id,
      trigger:{amount:0,attackerTokenId:info.attackerToken.id},
      triggerText:'— <b>'+esc(c.name)+'</b> ERROU o ataque '
        +'corpo a corpo e o Mestre de Batalha pode <b>Responder'
        +'</b>: gasta a reação + 1 dado de superioridade p/ '
        +'atacar de volta (o dado soma no dano).'})}
  // ===== ETAPA 4 RODADA 2: ofertas depois do ataque =====
  // 🗡️ Matador de Gigantes: criatura Grande+ atacou o caçador
  // (acertando ou errando) → reação p/ atacar de volta.
  if(info.targetChar&&info.attackerToken
     &&(info.attackerToken.size||1)>=2
     &&classKeyOfChar(info.targetChar)==='patrulheiro'
     &&subclassKeyOf(info.targetChar)==='cacador'
     &&clsLv(info.targetChar,'patrulheiro',3)
     &&info.targetChar.choices
     &&info.targetChar.choices.hunterPrey==='gigantes'
     &&info.targetChar.hp>0
     &&(info.distanceM!==null?info.distanceM<=2.2
       :atk.rangeM<=1.5)){
    const eligG=featureReactionEligible(info.targetChar,'gigante',
      {token:info.targetToken});
    if(eligG)createReactionOffer({kind:'gigante',
      char:info.targetChar,elig:eligG,
      targetTokenId:info.attackerToken.id,
      trigger:{amount:0,attackerTokenId:info.attackerToken.id},
      triggerText:'— <b>'+esc(c.name)+'</b> (Grande ou maior) '
        +'atacou o caçador e o <b>Matador de Gigantes</b> pode '
        +'revidar com a reação.'})}
  // ⚔️ Alma de Vingança: a criatura sob o Voto de Inimizade de
  // um paladino nv 15+ fez um ataque → ele revida com a reação
  // se estiver ao alcance corpo a corpo dela.
  if(info.attackerToken&&!opts.reactionAttack){
    const pal=S.chars.find(p=>p.id!==c.id
      &&classKeyOfChar(p)==='paladino'
      &&subclassKeyOf(p)==='vinganca'&&clsLv(p,'paladino',15)
      &&p.hp>0&&effectsOfChar(p).some(e=>e.key==='voto-inimizade'
        &&(e.markCharId===c.id
          ||(info.attackerToken
            &&e.markTokenId===info.attackerToken.id))));
    if(pal){const ptok=findCharToken(pal);
      if(ptok&&tokenDistanceM(ptok,info.attackerToken)<=2.2){
        const eligA=featureReactionEligible(pal,'alma-vinganca',
          {token:ptok});
        if(eligA)createReactionOffer({kind:'alma-vinganca',
          char:pal,elig:eligA,
          targetTokenId:info.attackerToken.id,
          trigger:{amount:0,attackerTokenId:info.attackerToken.id},
          triggerText:'— <b>'+esc(c.name)+'</b>, sob o <b>Voto '
            +'de Inimizade</b> de <b>'+esc(pal.name)+'</b>, fez '
            +'um ataque: a <b>Alma de Vingança</b> permite '
            +'revidar com a reação.'})}}
    // 🥋 Oportunista (monge das sombras nv 17): um ALIADO
    // acertou uma criatura a 1,5 m do monge → ele ataca com a
    // reação (golpe desarmado).
    if(hit&&info.targetToken){
      const monk=S.chars.find(m=>m.id!==c.id
        &&classKeyOfChar(m)==='monge'
        &&subclassKeyOf(m)==='sombra'&&clsLv(m,'monge',17)
        &&m.hp>0&&(!info.targetChar||m.id!==info.targetChar.id)
        &&((m.kind==='player')===(c.kind==='player')));
      if(monk){const mtok=findCharToken(monk);
        if(mtok&&tokenDistanceM(mtok,info.targetToken)<=2.2){
          const eligO=featureReactionEligible(monk,'oportunista',
            {token:mtok});
          if(eligO)createReactionOffer({kind:'oportunista',
            char:monk,elig:eligO,
            targetTokenId:info.targetToken.id,
            trigger:{amount:0,attackerTokenId:info.attackerToken.id},
            triggerText:'— <b>'+esc(c.name)+'</b> acertou uma '
              +'criatura ao alcance de <b>'+esc(monk.name)
              +'</b>: o <b>Oportunista</b> pode golpear com a '
              +'reação.'})}}}}
  [...effectsOfChar(c)].forEach(e=>{
    if(e.endsOnAttackOrCast)
      endActiveEffect(e,'atacou — invisibilidade acabou',{secret});
    else if(e.key==='santuario')
      endActiveEffect(e,'atacou — santuário acabou',{secret});
    else if(e.key==='ataque-certeiro')
      endActiveEffect(e,'ataque realizado',{silent:true});
    else if(e.atkDisadvantageNext)
      endActiveEffect(e,'desvantagem consumida no ataque',{silent:true})});
  // Ataque RESOLVIDO (passou de todos os bloqueios acima): a marca
  // 🎯 sobre o alvo atacado é de um uso só — limpa p/ o próximo
  // ataque pedir alvo de novo (anim10).
  clearResolvedTargetMark([info.targetToken?info.targetToken.id:null],opts);
  if(offhandOrigFormula!==null)atk.dmgFormula=offhandOrigFormula;
  save();renderChars();renderEditor();draw();
  sendCharAction({kind:opts.offhand?'offhand':'attack',
    charId:c.id,attackId,
    targetTokenId:info.targetToken?info.targetToken.id:null,mode,
    rolls:dice.recorded,force:!!opts.force});
  return{hit,crit:roll.crit,fail:roll.fail,total:roll.total,damage:amount,
    distanceM:info.distanceM,targetCA,pendingId:pending?pending.id:null,
    rolls:dice.recorded}})}

// ============================================================
// ETAPA 3 — AGARRAR, EMPURRAR e LUTA COM DUAS ARMAS
// Agarrar/Empurrar (PHB 2014): substituem UM ataque da ação
// Atacar (quem tem Ataque Extra troca só um). Teste DISPUTADO:
// Atletismo do atacante × Atletismo ou Acrobacia do alvo — o
// alvo ESCOLHE: NPC/monstro usa a melhor das duas (anotado no
// log); alvo de OUTRO jogador recebe a pergunta no chat (botões,
// igual ao Castigo Divino) e o dono decide; o mestre revalida a
// oferta e o dono em resolveGrappleDefense (canal charAction
// kind:'grappleDef'). Empate = nada muda (regra do disputado).
// Agarrado é EFEITO de verdade (condição agarrado → deslocamento
// 0 por SPEED_ZERO_CONDS) com o agarrador guardado no efeito
// (casterCharId + grapplerTokenId): termina se o agarrador ficar
// incapacitado (gancho em addCharConditions), se o alvo sair do
// alcance (gancho em tryMoveToken → checkGrappleBreaks), se o
// alvo escapar (ação, mesmo disputado) ou se o agarrador soltar
// (ação livre). Empurrar usa o pushToken existente (parede
// bloqueia pelo tryMoveToken) ou aplica Caído, à escolha de
// quem empurra ANTES de rolar (botões separados na barra).
// Luta com duas armas: par = 1ª arma corpo a corpo de uma mão
// (principal) + 2ª (secundária), as duas LEVES — o talento
// Ambidextro (Dual Wielder) dispensa o "leve" e dá +1 de CA
// (derivedArmorClass, js/05). O ataque da 2ª arma cobra a AÇÃO
// BÔNUS (opts.bonusAttack, mesmo portão do monge) e o dano NÃO
// soma o modificador de atributo — salvo o estilo Combate com
// Duas Armas. Sem estado de "arma empunhada" no VTT: principal
// = primeira arma leve elegível da ficha, secundária = segunda
// (decisão documentada no relatório da etapa).
// ============================================================
const GRAPPLE_MODES={
  grapple:{label:'🤼 Agarrar'},
  'shove-push':{label:'🫸 Empurrar (1,5 m)'},
  'shove-prone':{label:'🦵 Derrubar'}};
function grappleModeLabel(mode){
  return (GRAPPLE_MODES[mode]||GRAPPLE_MODES.grapple).label}
function grappleReachM(c){let r=1.5;
  (c&&c.attacks||[]).forEach(a=>{
    if((+a.rangeM||1.5)<=3)r=Math.max(r,+a.rangeM||1.5)});
  return r}
const SIZE_RANK_LABELS={'minusculo':0,'pequeno':1,'medio':2,
  'grande':3,'enorme':4,'imenso':5,'colossal':5};
function creatureSizeRank(c,t){
  const lbl=c&&typeof c.size==='string'?normFxName(c.size):'';
  if(lbl&&SIZE_RANK_LABELS[lbl]!==undefined)
    return SIZE_RANK_LABELS[lbl];
  const cells=t?Math.max(1,Math.round(t.size||1)):1;
  return cells>=3?4:cells===2?3:2}
// Rolagem de perícia p/ teste DISPUTADO, com os mesmos ajustes
// das rolagens da ficha: Fúria dá vantagem em FOR, Talento
// Confiável levanta o d20 p/ 10, Força Indomável põe o piso.
function contestedSkillRoll(c,skillKey,dice){
  const bonus=skillBonus(c,skillKey);
  const sk=skillByKey(skillKey);
  let mode='normal';const notes=[];
  if(typeof isRaging==='function'&&isRaging(c)&&sk&&sk[2]==='FOR'){
    mode='adv';notes.push('🔥 Fúria: vantagem em FOR')}
  const roll=dice.d20(mode,bonus);
  let pick=roll.pick,total=roll.total;
  if(typeof clsLv==='function'&&clsLv(c,'ladino',11)
     &&typeof skillProfLevel==='function'
     &&skillProfLevel(c,skillKey)>=1&&pick<10){
    total+=10-pick;pick=10;
    notes.push('🗡️ Talento Confiável: d20 vira 10')}
  if(typeof clsLv==='function'&&clsLv(c,'barbaro',18)
     &&sk&&sk[2]==='FOR'&&total<(+c.attrs.FOR||10)){
    total=+c.attrs.FOR;
    notes.push('💪 Força Indomável: total = FOR '+total)}
  return{pick,total,rolls:roll.rolls,bonus,mode,notes}}
function plainContestRoll(dice,bonus){
  const roll=dice.d20('normal',bonus||0);
  return{pick:roll.pick,total:roll.total,rolls:roll.rolls,
    bonus:bonus||0,mode:'normal',notes:[]}}
function bestDefenseSkill(tc){
  if(!tc)return'atletismo';
  return skillBonus(tc,'atletismo')>=skillBonus(tc,'acrobacia')
    ?'atletismo':'acrobacia'}
function contestLine(emoji,skillLabel,who,r){
  return emoji+' '+skillLabel+' de <b>'+esc(who)+'</b>: ['
    +r.pick+'] '+fmtMod(r.bonus)+' = <b>'+r.total+'</b>'
    +(r.notes&&r.notes.length
      ?' <span class="small">('+r.notes.join(' · ')+')</span>':'')}
// Portão de economia do agarrar/empurrar/escapar: em combate,
// jogador só no PRÓPRIO turno (substitui um ataque; escapar
// gasta a ação). Mestre é livre (o gasto é marcado se for o
// turno do token dele). Fora de combate, livre.
function grappleBlockReason(c,opts){opts=opts||{};
  if(opts.force)return null;
  if(S.paused&&actorRoleOf(opts)!=='gm')
    return{code:'paused',reason:'o jogo está <b>pausado</b> '
      +'pelo mestre — espera ele despausar'};
  if(isIncapacitated(charConds(c)))
    return{code:'incapacitated',reason:'<b>'+esc(c.name)
      +'</b> está incapacitado — não pode '
      +(opts.escape?'se soltar':'agarrar/empurrar')};
  if(!S.combat.active)return null;
  const tk=findCharToken(c,opts.attackerTokenId);
  const entry=tk?combatEntryForToken(tk):null;
  if(!entry){
    if(actorRoleOf(opts)==='player')
      return{code:'initiative',reason:'combate ativo e <b>'
        +esc(c.name)+'</b> não está na iniciativa — pede p/ o '
        +'mestre adicionar/rolar'};
    return null}
  if(actorRoleOf(opts)==='gm')return null;
  const econ=entryEcon(entry);
  if(!isTokenTurn(tk))
    return{code:'turn',reason:'não é o turno de <b>'+esc(c.name)
      +'</b> (é o de '+esc(turnNameNow())+') — '
      +(opts.escape?'soltar-se gasta a <b>ação</b> dele'
        :'agarrar/empurrar substitui <b>um ataque</b> da ação '
          +'Atacar')+', só na vez dele'};
  if(opts.escape){
    if(econ.actionUsed)
      return{code:'action',reason:'<b>'+esc(c.name)+'</b> já '
        +'usou a <b>ação</b> neste turno — soltar-se gasta a ação'};
    return null}
  // ETAPA 5: empurrar/agarrar de TALENTO (escudo, Investida,
  // Brigão) gasta a AÇÃO BÔNUS, não um ataque da ação Atacar.
  if(opts.bonusUse){
    if(econ.bonusUsed)
      return{code:'bonus',reason:'<b>'+esc(c.name)+'</b> já usou '
        +'a <b>ação bônus</b> neste turno'};
    return null}
  const per=c.attacksPerAction||1;
  if(econ.attacksUsed>=per||(econ.actionUsed&&econ.attacksUsed===0))
    return{code:'action',reason:'<b>'+esc(c.name)+'</b> já usou '
      +'a ação neste turno'
      +(per>1?' ('+econ.attacksUsed+'/'+per+' ataques)':'')
      +' — agarrar/empurrar substitui <b>um</b> ataque da ação '
      +'Atacar'};
  return null}
function grappleMarkEcon(c,opts){opts=opts||{};
  if(!S.combat.active||opts.force)return;
  const tk=findCharToken(c,opts.attackerTokenId);
  const entry=tk?combatEntryForToken(tk):null;
  if(!entry||!isTokenTurn(tk))return;
  const econ=entryEcon(entry);
  if(opts.escape){econ.actionUsed=true;return}
  if(opts.bonusUse){econ.bonusUsed=true;return}
  econ.actionUsed=true;econ.attacksUsed++}
let grappleTimers={};const dismissedGrappleIds=new Set();
function pendingGrappleList(){
  if(!Array.isArray(S.pendingGrapple))S.pendingGrapple=[];
  return S.pendingGrapple}
function takeGrappleOffer(id){
  const rec=pendingGrappleList().find(x=>x.id===id)||null;
  if(rec){S.pendingGrapple=pendingGrappleList()
      .filter(x=>x.id!==id);
    clearTimeout(grappleTimers[id]);delete grappleTimers[id]}
  return rec}
// ETAPA 5: o empurrar/agarrar como AÇÃO BÔNUS só vale com o
// talento certo E a pré-condição do turno cumprida — conferido
// aqui de novo (o pedido remoto do jogador não forja bônus).
function grappleBonusLegit(c,opts){
  const{entry,econ}=featEconOf(c,opts);
  if(opts.mode==='shove-push'&&hasFeat(c,'Mestre em Escudo')
     &&equipmentOf(c).shield
     &&(!entry||(econ&&econ.attackedThisTurn)))return true;
  if(opts.mode==='shove-push'&&hasFeat(c,'Investida')
     &&entry&&econ&&econ.dashCount>0&&econ.moveUsedM>=3)return true;
  if(opts.mode==='grapple'&&hasFeat(c,'Brigão de Taverna')
     &&(!entry||(econ&&econ.unarmedHit)))return true;
  return false}
function performGrapple(c,opts){opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  if(opts.bonusUse&&!grappleBonusLegit(c,opts))
    opts={...opts,bonusUse:false,pushM:0};
  const mode=GRAPPLE_MODES[opts.mode]?opts.mode:'grapple';
  const label=grappleModeLabel(mode);
  if(!opts.fromRemote){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    if(!perm.roll)return blockedAttempt(c.name,label,
      'você não controla <b>'+esc(c.name)+'</b> — só o dono da '
      +'ficha ou o mestre',{...opts,code:'permission'})}
  const atkTok=findCharToken(c,opts.attackerTokenId);
  const targetToken=opts.targetTokenId
    ?tokenByIdAnyScene(opts.targetTokenId):currentTargetToken(opts);
  if(!atkTok)return blockedAttempt(c.name,label,'<b>'+esc(c.name)
    +'</b> não tem token nesta cena',{...opts,code:'no-token'});
  if(!targetToken)return blockedAttempt(c.name,label,
    'marque um alvo (🎯) ou clique no alvo pela mira',
    {...opts,code:'no-target'});
  if(targetToken.id===atkTok.id)return blockedAttempt(c.name,label,
    'o alvo é o próprio token',{...opts,code:'self'});
  const preBlock=grappleBlockReason(c,{...opts,mode});
  if(preBlock)return blockedAttempt(c.name,c.name+' — '+label,
    preBlock.reason,{...opts,code:preBlock.code});
  const info=reachInfo(c,'m',grappleReachM(c),
    {...opts,targetTokenId:targetToken.id});
  if(info.blocked.includes('range'))
    return blockedAttempt(c.name,c.name+' — '+label,
      '🚫 <b>Alvo a '+fmtM(info.distanceM)+' — alcance é '
      +fmtM(info.effectiveRangeM)+'</b> (agarrar/empurrar é '
      +'contato, borda a borda)',{...opts,code:'range'});
  const targetChar=charOfToken(targetToken);
  const aRank=creatureSizeRank(c,atkTok),
    tRank=creatureSizeRank(targetChar,targetToken);
  if(tRank>aRank+1)
    return blockedAttempt(c.name,c.name+' — '+label,
      '🚫 <b>'+esc(targetToken.name)+'</b> é grande demais p/ '
      +'<b>'+esc(c.name)+'</b> (máx. <b>um tamanho maior</b> '
      +'que o atacante)',{...opts,code:'size'});
  // Jogador sem autoridade não resolve: o mestre executa.
  if(!opts.fromRemote&&!reactionAuthority()){
    sendCharAction({kind:'grapple',charId:c.id,
      targetTokenId:targetToken.id,grappleMode:mode,
      bonusUse:!!opts.bonusUse,pushM:opts.pushM||0,rolls:[]});
    showToast(label+' enviado ao mestre p/ validar.');
    return{sent:true}}
  grappleMarkEcon(c,{...opts,mode});
  const dice=makeDice(opts);
  const atkRoll=contestedSkillRoll(c,'atletismo',dice);
  const rec={id:'grp-'+uid(),mode,charId:c.id,charName:c.name,
    pushM:Math.max(0,+opts.pushM||0),
    attackerTokenId:atkTok.id,targetTokenId:targetToken.id,
    targetCharId:targetChar?targetChar.id:null,
    targetName:targetChar?targetChar.name:targetToken.name,
    atkTotal:atkRoll.total,atkPick:atkRoll.pick,
    atkBonus:atkRoll.bonus,atkRolls:atkRoll.rolls,
    atkNotes:atkRoll.notes,
    secret:!!opts.secret||isSecretRoll(),createdAt:Date.now()};
  // Alvo de OUTRO jogador: ele ESCOLHE a perícia de defesa
  // (pergunta no chat, como o Castigo Divino). O ataque já foi
  // gasto; a defesa decide quando ele responder (ou expirar —
  // aí usa a melhor perícia dele, anotado).
  const needsChoice=!!(targetChar&&targetChar.kind==='player'
    &&targetChar.ownerUserId&&c.ownerUserId!==targetChar.ownerUserId);
  if(needsChoice&&!opts.defSkill){
    rec.expiresAt=Date.now()+reactionTimeoutMs(opts);
    pendingGrappleList().push(rec);
    actionChat('Sistema','🤼 <b>'+esc(c.name)+'</b> tenta '
      +(mode==='grapple'?'<b>AGARRAR</b>'
        :mode==='shove-push'?'<b>EMPURRAR</b>':'<b>DERRUBAR</b>')
      +' <b>'+esc(rec.targetName)+'</b>! '
      +contestLine('💪','Atletismo',c.name,atkRoll)
      +'<br><b>'+esc(rec.targetName)+'</b>, defenda-se com: '
      +'<button class="chatbtn" data-chat-action="grapple-def" '
      +'data-state-kind="grapple" data-state-id="'+rec.id+'" '
      +'data-grapple-skill="atletismo">💪 Atletismo ('
      +fmtMod(skillBonus(targetChar,'atletismo'))+')</button> '
      +'<button class="chatbtn" data-chat-action="grapple-def" '
      +'data-state-kind="grapple" data-state-id="'+rec.id+'" '
      +'data-grapple-skill="acrobacia">🤸 Acrobacia ('
      +fmtMod(skillBonus(targetChar,'acrobacia'))+')</button>'
      +' <span class="small">(⏳ '
      +Math.max(1,Math.round((rec.expiresAt-rec.createdAt)/1000))
      +'s — sem resposta, vale a melhor perícia dele)</span>',
      {secret:rec.secret});
    clearTimeout(grappleTimers[rec.id]);
    grappleTimers[rec.id]=setTimeout(()=>{
      if(pendingGrappleList().some(x=>x.id===rec.id))
        resolveGrappleDefense(rec.id,
          bestDefenseSkill(S.chars.find(x=>x.id===rec.targetCharId)),
          {system:true,reason:'tempo esgotado'})},
      Math.max(0,rec.expiresAt-Date.now()));
    save();renderCombat();renderActionBar();draw();
    return{pending:true,offerId:rec.id,atkTotal:rec.atkTotal}}
  const defSkill=opts.defSkill||bestDefenseSkill(targetChar);
  const defRoll=targetChar
    ?contestedSkillRoll(targetChar,defSkill,makeDice({}))
    :plainContestRoll(makeDice({}),0);
  return finishGrappleContest(rec,defSkill,defRoll,opts)})}
function finishGrappleContest(rec,defSkill,defRoll,opts){
  opts=opts||{};
  const c=S.chars.find(x=>x.id===rec.charId);
  const targetToken=tokenByIdAnyScene(rec.targetTokenId);
  const targetChar=rec.targetCharId
    ?S.chars.find(x=>x.id===rec.targetCharId)
    :(targetToken?charOfToken(targetToken):null);
  const success=rec.atkTotal>defRoll.total;
  const atkR={pick:rec.atkPick,bonus:rec.atkBonus,
    total:rec.atkTotal,notes:rec.atkNotes||[]};
  let resultHtml='';
  if(success&&rec.mode==='grapple'){
    applyActiveEffect(targetChar,targetToken,{key:'agarrado',
      name:'Agarrado',icon:'✊',condition:'agarrado',
      casterCharId:rec.charId,casterName:rec.charName,
      grapplerTokenId:rec.attackerTokenId,
      durationLabel:'até escapar/soltar',manualDuration:true,
      note:'Agarrado por '+rec.charName+': deslocamento 0. '
        +'Escapar = ação (Atletismo/Acrobacia × Atletismo de '
        +'quem agarra). Termina se quem agarra ficar '
        +'incapacitado ou o alvo sair do alcance.'},
      {silent:true});
    resultHtml='✊ <b>'+esc(rec.targetName)+'</b> ficou '
      +'<b>AGARRADO</b> — deslocamento <b>0</b>!'}
  else if(success&&rec.mode==='shove-push'){
    const atkTok=tokenByIdAnyScene(rec.attackerTokenId);
    if(targetToken&&atkTok)
      resultHtml=pushToken(targetToken,atkTok,rec.pushM||1.5,opts)}
  else if(success&&rec.mode==='shove-prone'){
    if(targetChar)addCharConditions(targetChar,['caido']);
    else if(targetToken
       &&!tokenConds(targetToken).includes('caido'))
      targetToken.conditions=[...tokenConds(targetToken),'caido'];
    resultHtml='🦵 <b>'+esc(rec.targetName)+'</b> foi '
      +'<b>DERRUBADO</b> (condição Caído)!'}
  const title=rec.mode==='grapple'?'🤼 <b>AGARRAR</b>'
    :rec.mode==='shove-push'?'🫸 <b>EMPURRAR</b>'
    :'🦵 <b>DERRUBAR</b>';
  actionChat(rec.charName,title+': '
    +contestLine('💪','Atletismo',rec.charName,atkR)+' × '
    +contestLine(defSkill==='atletismo'?'💪':'🤸',
      defSkill==='atletismo'?'Atletismo':'Acrobacia',
      rec.targetName,defRoll)
    +' → '+(success?'✅ <b>'+esc(rec.charName)+' venceu!</b> '
      :'❌ <b>'+esc(rec.targetName)+' resistiu</b> '
        +'(defesa: '+defSkill+'). ')
    +resultHtml,{secret:rec.secret});
  save();renderChars();renderEditor();renderCombat();
  renderActionBar();draw();
  return{success,atkTotal:rec.atkTotal,defTotal:defRoll.total,
    defSkill}}
function playerResolveGrappleDefense(id,skill){
  const rec=pendingGrappleList().find(x=>x.id===id);
  dismissedGrappleIds.add(id);renderChat();
  sendCharAction({kind:'grappleDef',
    charId:rec?rec.targetCharId:(SESSION?SESSION.charId:null),
    offerId:id,skill,rolls:[]});
  showToast('🛡️ Defesa enviada ao mestre p/ validar.');
  return{sent:true,offerId:id}}
function resolveGrappleDefense(id,skill,opts){opts=opts||{};
  if(!['atletismo','acrobacia'].includes(skill))
    skill='atletismo';
  if(typeof reactionAuthority==='function'&&!reactionAuthority()
     &&!opts.fromRemote)
    return playerResolveGrappleDefense(id,skill);
  // Decisão remota só vale do DONO do alvo (o defensor).
  const peek=pendingGrappleList().find(x=>x.id===id);
  if(opts.fromRemote&&opts.charId&&peek
     &&peek.targetCharId!==opts.charId)return null;
  const rec=takeGrappleOffer(id);if(!rec)return null;
  const targetChar=rec.targetCharId
    ?S.chars.find(x=>x.id===rec.targetCharId):null;
  const defRoll=targetChar
    ?contestedSkillRoll(targetChar,skill,makeDice(opts))
    :plainContestRoll(makeDice(opts),0);
  return finishGrappleContest(rec,skill,defRoll,opts)}
function grappleEffectOn(c){
  if(!c)return null;
  return effectsOfChar(c).find(e=>e.key==='agarrado')||null}
function grapplesHeldBy(c){
  if(!c)return[];
  return allActiveEffects()
    .filter(({effect})=>effect.key==='agarrado'
      &&effect.casterCharId===c.id)
    .map(({effect})=>effect)}
// Escapar do agarrão: gasta a AÇÃO de quem está agarrado;
// disputado Atletismo/Acrobacia dele (ele escolhe — sem
// escolha expressa, a melhor) × Atletismo de quem agarra.
function performEscapeGrapple(c,opts){opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  if(!opts.fromRemote){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    if(!perm.roll)return blockedAttempt(c.name,'Soltar-se',
      'você não controla <b>'+esc(c.name)+'</b> — só o dono da '
      +'ficha ou o mestre',{...opts,code:'permission'})}
  const fx=grappleEffectOn(c);
  if(!fx)return blockedAttempt(c.name,'Soltar-se',
    '<b>'+esc(c.name)+'</b> não está agarrado',
    {...opts,code:'not-grappled'});
  const preBlock=grappleBlockReason(c,{...opts,escape:true});
  if(preBlock)return blockedAttempt(c.name,c.name+' — Soltar-se',
    preBlock.reason,{...opts,code:preBlock.code});
  if(!opts.fromRemote&&!reactionAuthority()){
    sendCharAction({kind:'escape',charId:c.id,
      skill:['atletismo','acrobacia'].includes(opts.skill)
        ?opts.skill:null,rolls:[]});
    showToast('🔓 Soltar-se enviado ao mestre p/ validar.');
    return{sent:true}}
  grappleMarkEcon(c,{...opts,escape:true});
  const skill=['atletismo','acrobacia'].includes(opts.skill)
    ?opts.skill:bestDefenseSkill(c);
  const dice=makeDice(opts);
  const myRoll=contestedSkillRoll(c,skill,dice);
  const grpChar=fx.casterCharId
    ?S.chars.find(x=>x.id===fx.casterCharId):null;
  const grpRoll=grpChar
    ?contestedSkillRoll(grpChar,'atletismo',makeDice({}))
    :plainContestRoll(makeDice({}),0);
  const grpName=fx.casterName||(grpChar?grpChar.name:'quem agarra');
  const success=myRoll.total>grpRoll.total;
  if(success)endActiveEffect(fx,'escapou do agarrão',
    {silent:true});
  actionChat(c.name,'🔓 <b>SOLTAR-SE</b>: '
    +contestLine(skill==='atletismo'?'💪':'🤸',
      skill==='atletismo'?'Atletismo':'Acrobacia',c.name,myRoll)
    +' × '+contestLine('💪','Atletismo',grpName,grpRoll)
    +' → '+(success?'✅ <b>escapou!</b> Não está mais agarrado.'
      :'❌ continua <b>agarrado</b>.')
    +' <span class="small">(gastou a ação)</span>',
    {secret:!!opts.secret});
  save();renderChars();renderEditor();renderCombat();
  renderActionBar();draw();
  return{success,total:myRoll.total,grpTotal:grpRoll.total}})}
// Soltar quem você agarra: ação LIVRE, a qualquer momento.
function releaseGrapples(c,opts){opts=opts||{};
  const held=grapplesHeldBy(c);
  if(!held.length)return{released:0};
  if(!opts.fromRemote&&!reactionAuthority()){
    sendCharAction({kind:'releaseGrapple',charId:c.id,rolls:[]});
    showToast('✋ Soltar enviado ao mestre p/ validar.');
    return{sent:true}}
  const names=held.map(fx=>effectTargetName(fx));
  held.forEach(fx=>endActiveEffect(fx,
    'solto por quem agarrava',{silent:true}));
  actionChat(c.name,'✋ <b>'+esc(c.name)+'</b> soltou '
    +names.map(n=>'<b>'+esc(n)+'</b>').join(', ')
    +'. <span class="small">(ação livre)</span>',opts);
  save();renderChars();renderEditor();renderCombat();
  renderActionBar();draw();
  return{released:held.length}}
// Fim do agarrão por distância: chamado de tryMoveToken quando
// um token se move — se o alvo saiu do alcance de quem agarra
// (ou quem agarra se afastou), o agarrão termina.
function checkGrappleBreaks(movedToken){
  if(!movedToken||typeof allActiveEffects!=='function')return;
  const list=allActiveEffects()
    .filter(({effect})=>effect.key==='agarrado');
  list.forEach(({effect})=>{
    const tgtTok=effect.targetTokenId
      ?tokenByIdAnyScene(effect.targetTokenId):null;
    const grpChar=effect.casterCharId
      ?S.chars.find(x=>x.id===effect.casterCharId):null;
    const grpTok=effect.grapplerTokenId
      ?tokenByIdAnyScene(effect.grapplerTokenId)
      :(grpChar?findCharToken(grpChar):null);
    if(!tgtTok||!grpTok)return;
    if(tgtTok.id!==movedToken.id&&grpTok.id!==movedToken.id)return;
    const reach=Math.max(1.5,grpChar?grappleReachM(grpChar):1.5);
    const sc=scene();
    const d=tokenDistanceM(grpTok,tgtTok,sc?sc.metersPer||1.5:1.5);
    if(d>reach+1e-9)
      endActiveEffect(effect,
        'o alvo saiu do alcance de quem agarrava',{})})}
function requestGrapple(c,mode,ev,opts){opts=opts||{};
  if(!c)return null;
  migrateCharStage3(c);
  const label=grappleModeLabel(mode);
  if(aimMode&&aimMode.kind==='grapple'&&aimMode.charId===c.id
     &&aimMode.grappleMode===mode){
    cancelAimMode();return{aimCancelled:true}}
  const preBlock=grappleBlockReason(c,{...opts,mode});
  if(preBlock)return blockedAttempt(c.name,c.name+' — '+label,
    preBlock.reason,{...opts,code:preBlock.code});
  if(!opts.targetTokenId&&!currentTargetToken(opts))
    return startAimMode({kind:'grapple',grappleMode:mode,
      charId:c.id,name:label,mode:null,force:false});
  return performGrapple(c,{...opts,mode,
    targetTokenId:opts.targetTokenId
      ||(currentTargetToken(opts)||{}).id||null})}
// ----- 🗡️🗡️ LUTA COM DUAS ARMAS -----
function weaponPropsOf(c,a){
  let ref=a.weaponRef;
  if(!ref&&!a.customAtk&&typeof WEAPONS!=='undefined'
     &&WEAPONS[a.name])ref=a.name;
  const wp=ref&&typeof WEAPONS!=='undefined'?WEAPONS[ref]:null;
  return String(a.props||'')+(wp&&wp[4]?', '+wp[4]:'')}
function isMeleeWeaponAttack(c,a){
  if(!a||a.id==='desarmado')return false;
  let ref=a.weaponRef;
  if(!ref&&!a.customAtk&&typeof WEAPONS!=='undefined'
     &&WEAPONS[a.name])ref=a.name;
  if(ref&&typeof WEAPONS!=='undefined'&&WEAPONS[ref]
     &&/muni[çc][ãa]o/.test(WEAPONS[ref][4]||''))return false;
  if(/muni[çc][ãa]o/.test(a.props||''))return false;
  return true}
function isOneHandedWeapon(c,a){
  return !/duas m[ãa]os/.test(weaponPropsOf(c,a))}
function twoWeaponPair(c){
  if(!c||!Array.isArray(c.attacks))return null;
  const dual=(c.feats||[]).includes('Ambidextro');
  const lightOk=a=>dual||/leve/.test(weaponPropsOf(c,a));
  const melee=c.attacks.filter(a=>isMeleeWeaponAttack(c,a)
    &&isOneHandedWeapon(c,a));
  const main=melee.find(lightOk);if(!main)return null;
  const off=melee.find(a=>a.id!==main.id&&lightOk(a));
  if(!off)return null;
  return{main,off,dual}}
function attackAbilityMod(c,a){
  const forM=modOf(c.attrs.FOR||10),desM=modOf(c.attrs.DES||10);
  let ref=a.weaponRef;
  if(!ref&&!a.customAtk&&typeof WEAPONS!=='undefined'
     &&WEAPONS[a.name])ref=a.name;
  if(ref&&typeof WEAPONS!=='undefined'&&WEAPONS[ref]){
    const wp=WEAPONS[ref];
    let mod=modOf(c.attrs[wp[0]]||10);
    const finesse=/acuidade/.test(wp[4]||'')
      ||/acuidade/.test(a.props||'');
    const monkMelee=typeof classKeyOfChar==='function'
      &&classKeyOfChar(c)==='monge'&&wp[0]==='FOR'
      &&(a.rangeM||1.5)<=6;
    if(finesse||monkMelee)mod=Math.max(forM,desM);
    if(/arma do pacto/.test(a.props||''))mod=modOf(c.attrs.CAR||10);
    return mod}
  if(/artes marciais/.test(a.props||''))
    return Math.max(forM,desM);
  return /acuidade/.test(a.props||'')?Math.max(forM,desM):forM}
function splitDiceFormula(f){
  const s=String(f||'').replace(/\s+/g,'');
  const m=s.match(/^(\d*d\d+(?:[+\-]\d*d\d+)*)([+\-]\d+)?$/i);
  if(!m)return null;
  return{dice:m[1],flat:m[2]?parseInt(m[2],10):0}}
// Dano da 2ª arma: dados + parte fixa SEM o modificador de
// atributo (mod. negativo continua, pela regra). Com o estilo
// Combate com Duas Armas, o modificador soma normal.
function offhandDamageFormula(c,a){
  const f=String(a.dmgFormula||'');
  if(hasFightingStyle(c,'duas-armas'))
    return{formula:f,stripped:false,mod:0,style:true};
  const sp=splitDiceFormula(f);
  if(!sp)return{formula:f,stripped:false,mod:0,style:false};
  const mod=attackAbilityMod(c,a);
  const flat=sp.flat-mod+Math.min(mod,0);
  return{formula:sp.dice+(flat>0?'+'+flat:flat<0?String(flat):''),
    stripped:mod>0,mod,style:false}}
function performOffhandAttack(c,attackId,ev,opts){opts=opts||{};
  migrateCharStage3(c);
  const atk=c.attacks.find(a=>a.id===attackId);
  if(!atk)return blockedAttempt(c.name,'Luta com Duas Armas',
    'este ataque <b>não existe mais na ficha</b> — abra a ficha '
    +'e tente pelo botão atual',{...opts,code:'missing'});
  if(!opts.fromRemote){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    if(!perm.roll)return blockedAttempt(c.name,atk.name,
      'você não controla <b>'+esc(c.name)+'</b> — só o dono da '
      +'ficha ou o mestre ataca com ele',{...opts,code:'permission'})}
  const pair=twoWeaponPair(c);
  if(!pair)return blockedAttempt(c.name,'Luta com Duas Armas',
    '<b>'+esc(c.name)+'</b> precisa de <b>duas armas corpo a '
    +'corpo de uma mão</b>'
    +((c.feats||[]).includes('Ambidextro')
      ?' (Ambidextro dispensa o leve)'
      :' <b>leves</b> — ou o talento <b>Ambidextro</b>'),
    {...opts,code:'no-pair'});
  if(pair.off.id!==attackId)
    return blockedAttempt(c.name,'Luta com Duas Armas',
      'a arma secundária de <b>'+esc(c.name)+'</b> é <b>'
      +esc(pair.off.name)+'</b> (principal: '+esc(pair.main.name)
      +') — use o botão 🗡️🗡️ dela',{...opts,code:'not-offhand'});
  const preBlock=attackBlockReason(c,{...opts,bonusAttack:true});
  if(preBlock)return blockedAttempt(c.name,
    c.name+' — '+atk.name+' (2ª arma)',preBlock.reason,
    {...opts,code:preBlock.code});
  const od=offhandDamageFormula(c,atk);
  // A troca da fórmula acontece DENTRO do performAttack, depois
  // do migrateCharStage3 dele (que recalcula as fórmulas do
  // catálogo) — aqui só passamos a fórmula pronta.
  return performAttack(c,attackId,ev,
    {...opts,bonusAttack:true,offhand:true,
     offhandFormula:od.formula,
     offhandStyle:!!od.style,offhandStripped:!!od.stripped})}
function requestOffhand(c,attackId,ev,opts){opts=opts||{};
  migrateCharStage3(c);
  const atk=c.attacks.find(a=>a.id===attackId);
  if(!atk)return blockedAttempt(c.name,'Luta com Duas Armas',
    'este ataque <b>não existe mais na ficha</b>',
    {...opts,code:'missing'});
  if(aimMode&&aimMode.kind==='offhand'&&aimMode.charId===c.id
     &&aimMode.attackId===attackId){
    cancelAimMode();return{aimCancelled:true}}
  const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
  if(!perm.roll&&!opts.force)
    return performOffhandAttack(c,attackId,ev,opts);
  const preBlock=attackBlockReason(c,{...opts,bonusAttack:true});
  if(preBlock)return blockedAttempt(c.name,
    c.name+' — '+atk.name+' (2ª arma)',preBlock.reason,
    {...opts,code:preBlock.code});
  if(!opts.targetTokenId&&!currentTargetToken(opts))
    return startAimMode({kind:'offhand',charId:c.id,attackId,
      name:atk.name+' (2ª arma)',mode:rollModeFor(c,ev),
      force:!!opts.force});
  return performOffhandAttack(c,attackId,ev,opts)}

// ----- Magias -----
function slotInfo(c,lv){migrateCharStage3(c);
  return lv===0?{total:Infinity,used:0}:c.spellSlots[lv]}
// ETAPA 7: Magia de Pacto SEPARADA na conjuração. O pool de pacto
// (nível fixo) serve p/ qualquer magia conhecida de nível <= o
// dele. Ordem padrão: espaços combinados primeiro; o pacto entra
// como transbordo no mesmo nível (ou pela escolha explícita
// slotSource:'pact' no seletor da ficha).
function pactSlotUsable(c,spell){
  if(!spell||spell.level===0)return false;
  if(typeof pactSeparate!=='function'||!pactSeparate(c))return false;
  const p=c.pactSlots;if(!p||p.total<=0)return false;
  return spell.level<=p.level&&p.used<p.total}
function slotFreeForCast(c,spell,slotLevel,source){
  if(source==='pact')return pactSlotUsable(c,spell);
  const sl=slotInfo(c,slotLevel);
  if(sl&&sl.used<sl.total)return true;
  if(c.pactSlots&&slotLevel===c.pactSlots.level)
    return pactSlotUsable(c,spell);
  return false}
function spendCastSlot(c,spell,slotLevel,source){
  if(source==='pact'&&pactSlotUsable(c,spell)){
    c.pactSlots.used++;return 'pact'}
  const sl=c.spellSlots[slotLevel];
  if(sl&&sl.used<sl.total){sl.used++;return 'slot'}
  if(c.pactSlots&&slotLevel===c.pactSlots.level
     &&pactSlotUsable(c,spell)){c.pactSlots.used++;return 'pact'}
  if(sl)sl.used++;
  return 'slot'}
// Espaço que será gasto: o pedido (seletor/macro), se houver livre; senão o
// menor espaço livre de nível >= nível da magia (upcast automático — é assim
// que o Bruxo conjura magia de 1º nível com pacto de 2º, e o efeito escala
// pelo nível do espaço). Sem nenhum espaço suficiente, devolve o pedido (ou
// o nível da magia) para a mensagem de bloqueio/force do mestre.
function chooseSlotLevel(c,spell,requested){
  if(!spell||spell.level===0)return 0;
  migrateCharStage3(c);
  const req=requested==null?null
    :clamp(Math.round(requested),spell.level,9);
  const free=lv=>{const sl=c.spellSlots[lv];return sl&&sl.used<sl.total};
  if(req!==null&&free(req))return req;
  const floor=req===null?spell.level:req;
  for(let lv=floor;lv<=9;lv++)if(free(lv))return lv;
  for(let lv=spell.level;lv<floor;lv++)if(free(lv))return lv;
  if(pactSlotUsable(c,spell))return c.pactSlots.level;
  return req===null?spell.level:req}
function hasSlotFor(c,spell){
  if(!spell||spell.level===0)return true;
  if(spell.invocationFree)return true;
  if(spell.invocationResource){
    const r=(c.resources||[]).find(x=>x.name===spell.invocationResource);
    return!r||r.used<r.total}
  const lv=chooseSlotLevel(c,spell,null);
  return slotFreeForCast(c,spell,lv,null)}
let diceFxCollect=null; // grupos de dados da conjuração p/ a tela
function collectDiceGroups(rolls){
  if(!diceFxCollect||!Array.isArray(rolls))return;
  rolls.forEach(r=>{if(r&&r.sides&&Array.isArray(r.values)&&r.values.length)
    diceFxCollect.push({sides:r.sides,values:[...r.values]})})}
function spellDamageRoll(c,spell,slotLevel,dice,crit){
  // 🌟 ESCALA DE TRUQUE (correção final 2): truque de dano soma
  // dados nos níveis 5/11/17 do PERSONAGEM (nível total). ANTES
  // a fórmula rolava plana em qualquer nível (Raio de Fogo nv 17
  // rolava 1d10). Rajada Mística fica FORA daqui: ela escala por
  // FEIXES (eldritchBeams), 1d10 por feixe. Bordão Místico não
  // tem dmgFormula (é dano de arma) — nada a escalar, correto.
  let dmgFormula=spell.dmgFormula,cantripNote='';
  if(spell.level===0&&dmgFormula&&!isEldritchBlast(spell)){
    const tier=cantripTierOf(c);
    if(tier>0){const scaled=scaleCantripFormula(dmgFormula,tier);
      if(scaled!==dmgFormula){dmgFormula=scaled;
        cantripNote=' <span class="small">(🌟 truque escalado: nível '
          +(+c.level||1)+' do personagem, '+esc(spell.dmgFormula)
          +' → '+esc(scaled)+')</span>'}}}
  const base=rollDiceFormula(dmgFormula,{crit,dieFn:dice.die});
  collectDiceGroups(base.rolls);
  let total=base.total,text=base.text;
  if(cantripNote)text+=cantripNote;
  const above=Math.max(0,slotLevel-spell.level);
  let extraRolls=[];
  if(above>0&&spell.upcastFormula){
    const extra=rollDiceFormula(spell.upcastFormula,
      {crit,times:above,dieFn:dice.die});
    collectDiceGroups(extra.rolls);
    extraRolls=extra.rolls;
    total+=extra.total;
    text+=(text?' + ':'')+extra.text+' <span class="small">(espaço de nível '
      +slotLevel+')</span>'}
  // 🔮 Metamagia Potencializada/Intensificada (anim13): rerrola
  // até mod. de CAR dados de dano, do menor p/ o maior, e usa o
  // novo valor (vale p/ os dados da base e do espaço ampliado).
  if(spell._metaEmpowered){
    const pool=[...(base.rolls||[]),...extraRolls]
      .filter(r=>r&&r.sides>1);
    const maxReroll=Math.max(1,modOf(c.attrs.CAR));
    const sorted=[...pool].sort((a,b)=>
      Math.min(...a.values)-Math.min(...b.values));
    let rerolled=0;
    for(const grp of sorted){
      if(rerolled>=maxReroll)break;
      const idx=grp.values.indexOf(Math.min(...grp.values));
      if(idx<0)continue;
      const old=grp.values[idx];
      const nv=dice.die(grp.sides);
      grp.values[idx]=nv;total+=nv-old;rerolled++;
      text+=' <span class="small">(🔮 Potencializada: d'+grp.sides
        +' '+old+' → '+nv+')</span>'}
    collectDiceGroups(pool)}
  // 🔥 Adepto Elemental (etapa5): nos dados de dano DESTE tipo,
  // todo 1 vira 2 (só magias — dano de arma não entra aqui).
  if(spell.dmgType&&hasFeat(c,'Adepto Elemental')){
    const ch=(c.featChoices||{})['Adepto Elemental'];
    if(ch&&ch.dmgType
       &&normDmgType(ch.dmgType)===normDmgType(spell.dmgType)){
      let turned=0;
      [...(base.rolls||[]),...extraRolls].forEach(grp=>{
        if(!grp||!(grp.sides>1))return;
        grp.values=grp.values.map(v=>{if(v===1){turned++;return 2}
          return v})});
      if(turned>0){ // cada 1 → 2 soma exatamente +1 no total
        total+=turned;
        text+=' <span class="small">(🔥 Adepto Elemental: '
          +turned+' dado(s) 1 → 2)</span>'}}}
  if(spell.addMod){const m=castingMod(c);total+=m;
    text+=(text?' ':'')+(m>=0?'+ ':'− ')+Math.abs(m)
      +' <span class="small">(mod. '+c.spellcasting.attr+')</span>'}
  const lifeBonus=healBonusFor(c,spell,slotLevel);
  if(lifeBonus){total+=lifeBonus;
    text+=(text?' ':'')+'+ '+lifeBonus
      +' <span class="small">(Discípulo da Vida)</span>'}
  if(spell.name==='Rajada Mística'
     &&((c.choices||{}).invocations||[]).includes('rajada-agonizante')){
    const m=modOf(c.attrs.CAR);total+=m;
    text+=(text?' ':'')+(m>=0?'+ ':'− ')+Math.abs(m)
      +' <span class="small">(Rajada Agonizante)</span>'}
  // ===== ETAPA 4 RODADA 2: ganchos das subclasses no dano =====
  const sub2Type=normDmgType(spell.dmgType||'');
  // 💥 Maximizar: Ira Destrutiva (trovão/raio), Cura Suprema
  // (curas do Vida nv 17) e Sobrecarga (Evocação nv 14).
  const wrathFx=effectsOfChar(c).find(e=>e.key==='ira-destrutiva');
  const wrathHit=!!wrathFx&&['eletrico','trovejante']
    .includes(sub2Type);
  const supremeHeal=spell.effect==='cura'
    &&subclassKeyOf(c)==='vida'&&clsLv(c,'clerigo',17);
  const overFx=effectsOfChar(c).find(e=>e.key==='sobrecarga');
  const overHit=!!overFx&&spell.school==='Evocação'
    &&spell.level>=1;
  if(wrathHit||supremeHeal||overHit){
    let gain=0;
    [...(base.rolls||[]),...extraRolls].forEach(grp=>{
      if(!grp||!(grp.sides>1))return;
      grp.values=grp.values.map(v=>{gain+=grp.sides-v;
        return grp.sides})});
    total+=gain;
    if(wrathHit){endActiveEffect(wrathFx,
      'ira destrutiva descarregada',{silent:true});
      text+=' <span class="small">(🌩️ <b>Ira Destrutiva</b>: '
        +'dano MÁXIMO em vez de rolar)</span>'}
    if(supremeHeal)text+=' <span class="small">(☀️ <b>Cura '
      +'Suprema</b>: cura MÁXIMA em vez de rolar)</span>';
    if(overHit){endActiveEffect(overFx,'sobrecarga descarregada',
      {silent:true});
      text+=' <span class="small">(💥 <b>Sobrecarga</b>: dano '
        +'MÁXIMO)</span>';
      if(c._sobrecargaBacklash){
        c._sobrecargaBacklash=false;
        const back=rollDiceFormula((2*Math.max(1,slotLevel))
          +'d12',dice);
        text+=' <span class="small">(💥 a Sobrecarga cobra '
          +back.total+' de dano necrótico do próprio mago)'
          +'</span>';
        damageChar(c,back.total,{dmgType:'necrótico',
          sourceKind:'spell',source:'Sobrecarga (retorno)',
          noRetaliation:true,noReactionOffers:true,
          quietNotes:true})}}}
  // 🐉 Afinidade Elemental (Dracônica nv 6): + mod. CAR numa
  // rolagem de dano do tipo do dragão ancestral.
  if(subclassKeyOf(c)==='draconica'&&clsLv(c,'feiticeiro',6)
     &&sub2Type&&sub2Type===sub2DragonType(c)
     &&spell.effect!=='cura'){
    const mA=modOf(c.attrs.CAR||10);
    if(mA>0){total+=mA;
      text+=' <span class="small">(🐉 Afinidade Elemental +'
        +mA+')</span>'}}
  // 🔥 Evocação Potente (Evocação nv 10): + mod. INT no dano
  // das magias de Evocação.
  if(subclassKeyOf(c)==='evocacao'&&clsLv(c,'mago',10)
     &&spell.school==='Evocação'&&spell.effect!=='cura'){
    const mE=modOf(c.attrs.INT||10);
    if(mE>0){total+=mE;
      text+=' <span class="small">(🔥 Evocação Potente +'
        +mE+')</span>'}}
  // ✨ Conjuração Potente (Luz/Conhecimento nv 8): + mod. SAB
  // no dano dos truques de clérigo.
  if(classKeyOfChar(c)==='clerigo'&&clsLv(c,'clerigo',8)
     &&['luz','conhecimento'].includes(subclassKeyOf(c))
     &&spell.level===0&&spell.effect!=='cura'&&spell.dmgType){
    const mP=modOf(c.attrs.SAB||10);
    if(mP>0){total+=mP;
      text+=' <span class="small">(✨ Conjuração Potente +'
        +mP+')</span>'}}
  return{total:Math.max(0,total),text}}
function startAreaMode(c,spell,slotLevel,opts){opts=opts||{};
  const attackerToken=findCharToken(c,opts.attackerTokenId);
  if(!attackerToken){showToast('Coloque o token de '+c.name+' na cena para posicionar a área.');
    actionChat(c.name,'⛔ <b>'+esc(spell.name)+'</b>: sem token na cena para posicionar a área.',opts);
    return{blocked:true,reason:'sem token'}}
  const center=tokenCenterOf(attackerToken);
  areaMode={charId:c.id,spellId:spell.id,slotLevel,
    originTokenId:attackerToken.id,center:{...center},angle:0,
    actorRole:actorRoleOf(opts),actorUserId:actorUserIdOf(opts),
    force:!!opts.force,secret:!!opts.secret,
    metamagic:opts.metamagic||null};
  // Aparência unificada com a mira de alvo (anim9): mesmo cursor
  // de mira e mesmo bloqueio de painéis (map-picking) ao posicionar.
  cv.classList.add('aiming');
  renderAreaBar();draw();syncMapPicking();
  showToast('Posicione o molde de '+spell.name+' no mapa e confirme (Esc cancela).');
  return{areaMode:true}}
function areaFromMode(){if(!areaMode)return null;
  const c=S.chars.find(x=>x.id===areaMode.charId);
  const spell=c&&c.spells.find(s=>s.id===areaMode.spellId);
  const originToken=scene().tokens.find(t=>t.id===areaMode.originTokenId);
  if(!c||!spell||!originToken)return null;
  return{type:spell.areaType,sizeM:spell.areaSizeM,widthM:spell.areaWidthM,
    origin:tokenCenterOf(originToken),center:areaMode.center,
    angle:areaMode.angle,metersPer:scene().metersPer||1.5,c,spell,originToken}}
function areaAffected(area,actorRole){
  const exclude=(area.type==='cone'||area.type==='linha')
    ?area.originToken.id:null;
  let list=tokensInArea(scene().tokens,area,exclude)
    .filter(t=>t.visible); // token oculto não vaza no chat da área
  if(actorRole!=='gm')
    list=list.filter(t=>!tokenInFog(t));
  return list}
function renderAreaBar(){const el=$('#areaBar');if(!el)return;
  if(!areaMode){el.style.display='none';el.innerHTML='';return}
  const area=areaFromMode();if(!area){el.style.display='none';return}
  const affected=areaAffected(area,areaMode.actorRole);
  const names=affected.map(t=>t.name).join(', ')||'ninguém';
  const selfIn=affected.some(t=>t.id===area.originToken.id);
  const allyIn=affected.some(t=>{const ch=charOfToken(t);
    return ch&&ch.kind==='player'&&t.id!==area.originToken.id});
  el.style.display='flex';
  el.innerHTML='<span id="areaInfo">🎯 <b>'+esc(area.spell.name)+'</b> — '
    +AREA_LABELS[area.type]+' '+fmtM(area.sizeM)
    +'<br><span class="small">Dentro: '+esc(names)
    +(selfIn?' · ⚠️ <b>você está dentro!</b>':'')
    +(allyIn?' · ⚠️ aliado dentro!':'')
    +'<br>Mova o mouse/toque no mapa; clique ou Confirmar conjura; Esc cancela.</span></span>'
    +'<button id="areaConfirm" title="Conjurar com o molde nesta posição">✅ Confirmar</button>'
    +'<button id="areaCancel" title="Cancelar a magia (não gasta espaço)">✕ Cancelar</button>';
  el.querySelector('#areaConfirm').onclick=()=>confirmAreaMode();
  el.querySelector('#areaCancel').onclick=()=>cancelAreaMode()}
function cancelAreaMode(){if(!areaMode)return;
  const c=S.chars.find(x=>x.id===areaMode.charId);
  areaMode=null;cv.classList.remove('aiming');
  renderAreaBar();draw();syncMapPicking();
  showToast('Magia cancelada — nenhum espaço gasto.');
  if(c)addChat(c.name,'✕ Conjuração cancelada ao posicionar a área (sem gastar espaço).')}
function confirmAreaMode(){if(!areaMode)return null;
  const m=areaMode;areaMode=null;cv.classList.remove('aiming');
  renderAreaBar();syncMapPicking();
  const c=S.chars.find(x=>x.id===m.charId);if(!c)return null;
  return performCast(c,m.spellId,null,{slotLevel:m.slotLevel,
    areaConfirmed:true,areaCenter:m.center,areaAngle:m.angle,
    actorRole:m.actorRole,actorUserId:m.actorUserId,force:m.force,
    secret:m.secret,attackerTokenId:m.originTokenId,
    metamagic:m.metamagic||null})}

// ----- Modo de mira: clicar no alvo no mapa -----
function normName(x){return String(x||'').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function isMagicMissile(spell){return !!spell
  &&normName(spell.name).includes('missil magico')}
function magicMissileDarts(slotLevel){
  return 3+Math.max(0,(+slotLevel||1)-1)}
// ===== CORREÇÃO FINAL 2 (29/12/2026): escala de truques =====
// Regra oficial: truque escala pelo nível TOTAL do PERSONAGEM
// (não o da classe — multiclasse usa o total): +1 patamar nos
// níveis 5, 11 e 17. Truque de DANO ganha DADOS (a contagem da
// fórmula multiplica); a Rajada Mística ganha FEIXES.
function cantripTierOf(c){const lv=+((c&&c.level)||1);
  return (lv>=5?1:0)+(lv>=11?1:0)+(lv>=17?1:0)}
function scaleCantripFormula(formula,tier){
  const m=/^(\d+)d(\d+)([\s\S]*)$/.exec(String(formula||'').trim());
  if(!m||!(tier>0))return formula;
  return (+m[1]*(1+tier))+'d'+m[2]+(m[3]||'')}
function isEldritchBlast(spell){
  return !!spell&&normName(spell.name)==='rajada mistica'}
function eldritchBeams(c){return 1+cantripTierOf(c)}
function eldritchRangeM(c,spell){
  return ((c.choices||{}).invocations||[])
    .includes('lanca-sobrenatural')?90:(spell.rangeM||36)}
function spellMultiMax(spell,slotLevel){
  if(!spell||(spell.areaType&&spell.areaSizeM>0))return 0;
  let base=+spell.targetsMax||1,up=+spell.targetsUpcast||0;
  if(base<=1&&!up&&typeof COMPENDIUM_SPELLS!=='undefined'){
    const b=COMPENDIUM_SPELLS.find(x=>x.name===spell.name);
    if(b){base=+b.targetsMax||1;up=+b.targetsUpcast||0}}
  if(base<=1&&!up)return 0;
  const above=Math.max(0,(+slotLevel||spell.level)-spell.level);
  const max=base+above*up;
  return max>1?max:0}
// Utilidade sem token-alvo (objeto/ponto/efeito no conjurador): conjura direto.
const NO_AIM_UTILITY=['Mãos Mágicas','Taumaturgia','Prestidigitação',
 'Ilusão Menor','Druidismo','Consertar','Identificação','Boas Bagas',
 'Produzir Chama','Encontrar Familiar','Servo Invisível','Disco Flutuante de Tenser'];
function spellNeedsAim(spell){return !!spell
  &&!(spell.areaType&&spell.areaSizeM>0)
  &&spell.rangeKind!=='pessoal'
  &&(['ataque','resistencia','dano','cura'].includes(spell.effect)
     ||(spell.effect==='utilidade'
        &&!NO_AIM_UTILITY.includes(spell.name)))}
function aimRangeM(aim,spell,atk){if(atk)return atk.rangeM;
  if(!spell)return 0;
  if(isTeleportSpell(spell))return teleportRangeM(spell);
  return spell.rangeKind==='toque'
    ?Math.max(1.5,scene().metersPer||1.5):spell.rangeM||0}
// ----- Mira (anim9): quem está no alcance fica DESTACADO -----
// Pedido do Nathan: nada de ficar marcando/desmarcando alvo 🎯 —
// clicar no ataque/magia entra em modo de mira e o MAPA mostra
// quem dá para atingir: token DENTRO do alcance ganha anel lima
// brilhante (diferente da seleção ciano, do alvo 🎯 vermelho e do
// turno âmbar); FORA do alcance esmaece. Clicar num destacado
// executa na hora (aimPickToken); Esc/botão direito cancela sem
// gastar nada. A mira é LOCAL (não entra no sync): só o ataque
// resolvido sincroniza, como sempre. Jogador só vê destacado o
// que ele pode ver (tokenVisibleToViewer já corta oculto/névoa).
function aimTargetsInfo(){
  if(!aimMode||aimMode.kind==='destination')return null;
  const c=S.chars.find(x=>x.id===aimMode.charId);
  if(!c)return null;
  const caster=findCharToken(c,aimMode.attackerTokenId);
  if(!caster)return null;
  let rangeM=0;
  if(aimMode.kind==='attack'||aimMode.kind==='offhand'){
    const atk=c.attacks.find(a=>a.id===aimMode.attackId);
    rangeM=atk?(+atk.rangeM||0):0}
  else if(aimMode.kind==='grapple')rangeM=grappleReachM(c);
  else if(aimMode.kind==='multiattack')rangeM=+aimMode.rangeM||1.5;
  else if(aimMode.kind==='missiles'||aimMode.kind==='multi'
    ||aimMode.kind==='beams')
    rangeM=+aimMode.rangeM||0;
  else if(aimMode.kind==='spell'){
    const spell=c.spells.find(s=>s.id===aimMode.spellId);
    rangeM=spell?aimRangeM(aimMode,spell,null):0}
  else return null;
  const mp=scene().metersPer||1.5;
  const inRange=new Set(),outRange=new Set();
  scene().tokens.forEach(t=>{
    if(t.id===caster.id)return;
    if(!tokenVisibleToViewer(t))return;
    // Sem alcance numérico (0): não esmaece ninguém — o clique
    // resolve e a validação normal responde, como antes da anim9.
    if(rangeM>0&&tokenDistanceM(caster,t,mp)>rangeM+1e-9)
      outRange.add(t.id);
    else inRange.add(t.id)});
  return{casterId:caster.id,rangeM,inRange,outRange}}
function syncMapPicking(){
  document.body.classList.toggle('map-picking',!!(aimMode||areaMode))}
function aimEconHint(c){
  if(!c||!S.combat.active)return '';
  const tk=findCharToken(c),entry=tk?combatEntryForToken(tk):null;
  if(!entry)return isGM()?' · <span class="small">fora da iniciativa (mestre livre)</span>'
    :' · <span class="small">⚠️ fora da iniciativa</span>';
  if(isTokenTurn(tk))return ' · <span class="small">seu turno</span>';
  const econ=entryEcon(entry);
  // ETAPA 3: fora do turno só com gatilho (oportunidade pela
  // janela, ⏳ ação preparada ou 🔓 liberação do mestre).
  if(econ.readied&&!econ.reactionUsed)
    return ' · <span class="small">⏳ ação preparada pronta: '
      +'atacar agora dispara ela (gasta a reação)</span>';
  if(isGM())return ' · <span class="small">fora do turno '
    +'(mestre livre)</span>';
  return ' · <span class="small">⚠️ fora do turno: só ataque de '
    +'oportunidade, ⏳ ação preparada ou 🔓 liberação do '
    +'mestre</span>'}
function startAimMode(aim){
  if(areaMode){areaMode=null;renderAreaBar()}
  aimMode=aim;cv.classList.add('aiming');syncMapPicking();
  const c=S.chars.find(x=>x.id===aim.charId);
  const spell=c&&aim.spellId?c.spells.find(x=>x.id===aim.spellId):null;
  const atk=c&&aim.attackId?c.attacks.find(x=>x.id===aim.attackId):null;
  const rangeM=aimRangeM(aim,spell,atk);
  if(c&&rangeM>0&&findCharToken(c))
    showRangePreview(c,rangeM,aim.name,true);
  renderAimBar();draw();
  return{aimMode:true,kind:aim.kind}}
function cancelAimMode(silent){if(!aimMode)return false;
  aimMode=null;cv.classList.remove('aiming');syncMapPicking();
  clearRangePreview(true);renderAimBar();draw();
  if(!silent)showToast('🎯 Mira cancelada — nada foi gasto.');
  return true}
function renderAimBar(){const el=$('#aimBar');if(!el)return;
  if(!aimMode){el.style.display='none';el.innerHTML='';return}
  el.style.display='flex';
  if(aimMode.kind==='missiles'){
    const left=aimMode.dartsTotal-aimMode.picks.length;
    const counts={};aimMode.picks.forEach(id=>counts[id]=(counts[id]||0)+1);
    const chosen=Object.entries(counts).map(([id,n])=>{
      const t=scene().tokens.find(x=>x.id===id);
      return esc(t?t.name:'?')+' ✨×'+n}).join(', ')||'nenhum ainda';
    el.innerHTML='<span>✨ <b>'+esc(aimMode.name)+'</b> — clique nos alvos '
      +'para distribuir os dardos (pode repetir no mesmo alvo).<br>'
      +'<span class="small">Restam <b>'+left+'</b> de '+aimMode.dartsTotal
      +' dardo(s) · escolhidos: '+chosen
      +' · alcance '+fmtM(aimMode.rangeM)+' · Esc cancela sem gastar espaço.</span></span>'
      +'<button id="aimUndo" '+(aimMode.picks.length?'':'disabled')
      +' title="Tirar o último dardo escolhido">↩️ Desfazer</button>'
      +'<button id="aimConfirm" '+(left===0?'':'disabled')
      +' title="Conjurar com os dardos distribuídos assim">✅ Confirmar</button>'
      +'<button id="aimCancel" title="Cancelar (não gasta espaço)">✕ Cancelar</button>';
    el.querySelector('#aimUndo').onclick=()=>{aimMode.picks.pop();
      renderAimBar();draw()};
    el.querySelector('#aimConfirm').onclick=()=>confirmMissiles();
  }else if(aimMode.kind==='beams'){
    const left=aimMode.beamsTotal-aimMode.picks.length;
    const counts={};aimMode.picks.forEach(id=>counts[id]=(counts[id]||0)+1);
    const chosen=Object.entries(counts).map(([id,n])=>{
      const t=scene().tokens.find(x=>x.id===id);
      return esc(t?t.name:'?')+' 🔆×'+n}).join(', ')||'nenhum ainda';
    el.innerHTML='<span>🔆 <b>'+esc(aimMode.name)+'</b> — clique nos alvos '
      +'para distribuir os feixes (pode repetir no mesmo alvo; cada '
      +'feixe rola o próprio ataque e dano).<br>'
      +'<span class="small">Restam <b>'+left+'</b> de '+aimMode.beamsTotal
      +' feixe(s) · escolhidos: '+chosen
      +' · alcance '+fmtM(aimMode.rangeM)+' · Esc cancela sem gastar nada.</span></span>'
      +'<button id="aimUndo" '+(aimMode.picks.length?'':'disabled')
      +' title="Tirar o último feixe escolhido">↩️ Desfazer</button>'
      +'<button id="aimConfirm" '+(left===0?'':'disabled')
      +' title="Conjurar com os feixes distribuídos assim">✅ Confirmar</button>'
      +'<button id="aimCancel" title="Cancelar (não gasta nada)">✕ Cancelar</button>';
    el.querySelector('#aimUndo').onclick=()=>{aimMode.picks.pop();
      renderAimBar();draw()};
    el.querySelector('#aimConfirm').onclick=()=>confirmBeams();
  }else if(aimMode.kind==='multi'){
    const chosen=aimMode.picks.map(id=>{
      const t=scene().tokens.find(x=>x.id===id);
      return esc(t?t.name:'?')}).join(', ')||'nenhum ainda';
    el.innerHTML='<span>🎯 <b>'+esc(aimMode.name)+'</b> — clique nos alvos '
      +'(clique de novo para desmarcar).<br>'
      +'<span class="small">Alvos: <b>'+aimMode.picks.length+'</b> de até '
      +aimMode.maxTargets+' · escolhidos: '+chosen
      +' · alcance '+fmtM(aimMode.rangeM)
      +' · Esc cancela sem gastar espaço.</span></span>'
      +'<button id="aimConfirm" '+(aimMode.picks.length?'':'disabled')
      +' title="Conjurar nos alvos escolhidos">✅ Confirmar</button>'
      +'<button id="aimCancel" title="Cancelar (não gasta espaço)">✕ Cancelar</button>';
    el.querySelector('#aimConfirm').onclick=()=>confirmMultiTargets();
  }else if(aimMode.kind==='multiattack'){
    const cAim=S.chars.find(x=>x.id===aimMode.charId);
    const seq=cAim?effectiveMultiattack(cAim):null;
    el.innerHTML='<span>🔁 <b>Multiataque</b> — clique no alvo no mapa'
      +(seq?' ('+seq.steps.map(s=>s.times+'× '+esc(s.attackName)).join(' + ')
        +')':'')
      +aimEconHint(cAim)
      +' <span class="small">os tokens <b>no alcance estão destacados</b> '
      +'no mapa — clique num deles e a sequência inteira executa nele. '
      +'Esc/botão direito cancela, sem gastar nada.</span></span>'
      +'<button id="aimCancel" title="Cancelar a mira">✕ Cancelar</button>';
  }else if(aimMode.kind==='grapple'){
    const cAim=S.chars.find(x=>x.id===aimMode.charId);
    el.innerHTML='<span>'+esc(aimMode.name||'🤼 Agarrar')
      +' — clique no alvo <b>adjacente</b> no mapa'
      +' <span class="small">(substitui <b>um ataque</b> da ação '
      +'Atacar · teste disputado de Atletismo · os tokens no '
      +'alcance estão destacados; Esc/botão direito cancela, sem '
      +'gastar nada)</span></span>'
      +'<button id="aimCancel" title="Cancelar a mira">✕ Cancelar</button>';
  }else if(aimMode.kind==='offhand'){
    const cAim=S.chars.find(x=>x.id===aimMode.charId);
    el.innerHTML='<span>🗡️🗡️ <b>'+esc(aimMode.name)
      +'</b> — clique no alvo no mapa'
      +' <span class="small">(gasta a <b>ação bônus</b> · dano '
      +'sem o modificador de atributo, salvo o estilo Combate '
      +'com Duas Armas · Esc cancela sem gastar nada)</span></span>'
      +'<button id="aimCancel" title="Cancelar a mira">✕ Cancelar</button>';
  }else if(aimMode.kind==='destination'){
    el.innerHTML='<span>🌀 <b>'+esc(aimMode.name)+'</b> — clique no '
      +'<b>ponto de destino</b> no mapa (alcance <b>'
      +fmtM(aimMode.rangeM)+'</b>, espaço visível e desocupado).<br>'
      +'<span class="small">Destino longe, ocupado ou sem visão é '
      +'recusado com o motivo e a mira continua aberta. '
      +'Esc cancela sem gastar espaço.</span></span>'
      +'<button id="aimCancel" title="Cancelar o teleporte">✕ Cancelar</button>';
  }else{
    const cAim=S.chars.find(x=>x.id===aimMode.charId);
    el.innerHTML='<span>🎯 Clique no alvo de <b>'+esc(aimMode.name)
      +'</b>'+aimEconHint(cAim)
      +' <span class="small">(os tokens <b>no alcance estão destacados</b> '
      +'no mapa; clique vai p/ o mapa, mesmo sobre a ficha; '
      +'Esc/botão direito cancela, sem gastar nada)</span></span>'
      +'<button id="aimCancel" title="Cancelar a mira">✕ Cancelar</button>'}
  el.querySelector('#aimCancel').onclick=()=>cancelAimMode()}
function aimPickToken(t){if(!aimMode||!t)return false;
  const c=S.chars.find(x=>x.id===aimMode.charId);if(!c){cancelAimMode(true);return false}
  if(aimMode.kind==='beams'){
    if(aimMode.picks.length>=aimMode.beamsTotal){
      showToast('🔆 Todos os feixes já foram distribuídos — clique em Confirmar.');
      return false}
    const spellB=c.spells.find(x=>x.id===aimMode.spellId);
    const casterB=findCharToken(c,aimMode.attackerTokenId);
    if(casterB&&spellB){
      const distB=tokenDistanceM(casterB,t,scene().metersPer||1.5);
      const caB=tokenCenterOf(casterB),ctB=tokenCenterOf(t);
      const rangeB=+aimMode.rangeM||36;
      if(distB>rangeB+1e-9){
        showToast('🚫 '+t.name+' a '+fmtM(distB)+' — alcance da '
          +spellB.name+' é '+fmtM(rangeB)+'. Feixe não atribuído.');
        return false}
      if(!hasLineOfSight(caB.x,caB.y,ctB.x,ctB.y,scene().walls||[])){
        showToast('🚫 Sem linha de visão para '+t.name
          +' (parede ou porta fechada). Feixe não atribuído.');
        return false}}
    aimMode.picks.push(t.id);renderAimBar();draw();return true}
  if(aimMode.kind==='missiles'){
    if(aimMode.picks.length>=aimMode.dartsTotal){
      showToast('✨ Todos os dardos já foram distribuídos — clique em Confirmar.');
      return false}
    const spell=c.spells.find(x=>x.id===aimMode.spellId);
    const caster=findCharToken(c,aimMode.attackerTokenId);
    if(caster&&spell){
      const dist=tokenDistanceM(caster,t,scene().metersPer||1.5);
      const ca=tokenCenterOf(caster),ct=tokenCenterOf(t);
      const los=hasLineOfSight(ca.x,ca.y,ct.x,ct.y,scene().walls||[]);
      if(dist>(spell.rangeM||36)+1e-9){
        showToast('🚫 '+t.name+' a '+fmtM(dist)+' — alcance do '
          +spell.name+' é '+fmtM(spell.rangeM||36)+'. Dardo não atribuído.');
        return false}
      if(!los){
        showToast('🚫 Sem linha de visão para '+t.name
          +' (parede ou porta fechada). Dardo não atribuído.');
        return false}}
    aimMode.picks.push(t.id);renderAimBar();draw();return true}
  if(aimMode.kind==='multi'){
    const ix=aimMode.picks.indexOf(t.id);
    if(ix>=0){aimMode.picks.splice(ix,1);renderAimBar();draw();return true}
    if(aimMode.picks.length>=aimMode.maxTargets){
      showToast('🎯 '+aimMode.name+' aceita até '+aimMode.maxTargets
        +' alvo(s) neste espaço — desmarque um ou confirme.');
      return false}
    const spell=c.spells.find(x=>x.id===aimMode.spellId);
    const caster=findCharToken(c,aimMode.attackerTokenId);
    if(caster&&spell&&spell.rangeKind!=='pessoal'){
      const dist=tokenDistanceM(caster,t,scene().metersPer||1.5);
      const rangeM=aimRangeM(aimMode,spell,null);
      const ca=tokenCenterOf(caster),ct=tokenCenterOf(t);
      if(dist>rangeM+1e-9){
        showToast('🚫 '+t.name+' a '+fmtM(dist)+' — alcance é '
          +fmtM(rangeM)+'. Alvo não marcado.');
        return false}
      if(!hasLineOfSight(ca.x,ca.y,ct.x,ct.y,scene().walls||[])){
        showToast('🚫 Sem linha de visão para '+t.name
          +'. Alvo não marcado.');
        return false}}
    aimMode.picks.push(t.id);renderAimBar();draw();return true}
  if(aimMode.kind==='attack'||aimMode.kind==='multiattack'
     ||aimMode.kind==='grapple'||aimMode.kind==='offhand'){
    const atkTok=findCharToken(c);
    if(atkTok&&t.id===atkTok.id){
      showToast('🎯 Esse é o próprio token de '+c.name
        +' — clique no alvo inimigo (Esc cancela).');
      return false}}
  const aim=aimMode;aimMode=null;cv.classList.remove('aiming');
  syncMapPicking();clearRangePreview(true);renderAimBar();
  setUserTarget(t.id); // marca o alvo (mira vermelha) e executa
  if(aim.kind==='attack')
    performAttack(c,aim.attackId,null,{targetTokenId:t.id,
      mode:aim.mode||null,force:!!aim.force});
  else if(aim.kind==='grapple')
    performGrapple(c,{mode:aim.grappleMode||'grapple',
      targetTokenId:t.id});
  else if(aim.kind==='offhand')
    performOffhandAttack(c,aim.attackId,null,{targetTokenId:t.id,
      mode:aim.mode||null,force:!!aim.force});
  else if(aim.kind==='multiattack')
    performMultiattack(c,{targetTokenId:t.id,force:!!aim.force});
  else
    performCast(c,aim.spellId,null,{targetTokenId:t.id,
      slotLevel:aim.slotLevel,mode:aim.mode||null,force:!!aim.force,
      metamagic:aim.metamagic||null});
  renderActionBar();renderCombat();draw();return true}
function confirmMissiles(){if(!aimMode||aimMode.kind!=='missiles')return null;
  if(aimMode.picks.length<aimMode.dartsTotal)return null;
  const aim=aimMode;aimMode=null;cv.classList.remove('aiming');
  syncMapPicking();clearRangePreview(true);renderAimBar();
  const c=S.chars.find(x=>x.id===aim.charId);if(!c)return null;
  const r=performCast(c,aim.spellId,null,{slotLevel:aim.slotLevel,
    missileTargets:[...aim.picks],force:!!aim.force,
    metamagic:aim.metamagic||null});
  renderActionBar();renderCombat();draw();return r}
function confirmBeams(){if(!aimMode||aimMode.kind!=='beams')return null;
  if(aimMode.picks.length<aimMode.beamsTotal)return null;
  const aim=aimMode;aimMode=null;cv.classList.remove('aiming');
  syncMapPicking();clearRangePreview(true);renderAimBar();
  const c=S.chars.find(x=>x.id===aim.charId);if(!c)return null;
  const r=performCast(c,aim.spellId,null,{slotLevel:aim.slotLevel,
    beamTargets:[...aim.picks],force:!!aim.force,
    metamagic:aim.metamagic||null});
  renderActionBar();renderCombat();draw();return r}
function confirmMultiTargets(){
  if(!aimMode||aimMode.kind!=='multi'||!aimMode.picks.length)return null;
  const aim=aimMode;aimMode=null;cv.classList.remove('aiming');
  syncMapPicking();clearRangePreview(true);renderAimBar();
  const c=S.chars.find(x=>x.id===aim.charId);if(!c)return null;
  const r=performCast(c,aim.spellId,null,{slotLevel:aim.slotLevel,
    multiTargets:[...aim.picks],force:!!aim.force,
    metamagic:aim.metamagic||null});
  renderActionBar();renderCombat();draw();return r}
// Botao de ataque: sem alvo marcado -> mira; com alvo -> direto (como antes).
function requestAttack(c,attackId,ev,opts){opts=opts||{};
  migrateCharStage3(c);
  const atk=c.attacks.find(a=>a.id===attackId);
  if(!atk)return blockedAttempt(c.name,'Ataque',
    'este ataque <b>não existe mais na ficha</b> (macro/botão antigo) — '
    +'abra a ficha e tente pelo botão atual',{...opts,code:'missing'});
  if(aimMode&&aimMode.kind==='attack'&&aimMode.charId===c.id
     &&aimMode.attackId===attackId){cancelAimMode();return{aimCancelled:true}}
  const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
  if(!perm.roll&&!opts.force)return performAttack(c,attackId,ev,opts);
  // Não entra na mira p/ só descobrir no clique que não pode atacar.
  const preBlock=attackBlockReason(c,opts);
  if(preBlock){
    // ETAPA 3: fora do turno sem gatilho, quem responde é o
    // performAttack — ele publica a recusa com o botão ⚡ Forçar
    // (liberação do mestre) e envia o pedido p/ o mestre criar o
    // pendingForce dele. Os outros bloqueios param aqui mesmo.
    if(preBlock.code==='offturn')return performAttack(c,attackId,ev,opts);
    return blockedAttempt(c.name,c.name+' — '+atk.name,
      preBlock.reason,{...opts,code:preBlock.code})}
  if(!opts.targetTokenId&&!currentTargetToken(opts))
    return startAimMode({kind:'attack',charId:c.id,attackId,
      name:atk.name,mode:rollModeFor(c,ev),force:!!opts.force});
  return performAttack(c,attackId,ev,opts)}
// ===== 🔮 METAMAGIA do Feiticeiro (auditoria anim13) =====
// Antes a metamagia era só ESCOLHA de criação salva na ficha —
// nada acontecia ao conjurar. Agora cada opção tem custo em
// Pontos de Feitiçaria e efeito mecânico real na conjuração.
// A escolha vale p/ a PRÓXIMA conjuração: seletor na ficha e na
// barra de ações (metamagicNext) ou opts.metamagic direto.
const METAMAGIC_DEFS={
  acelerada:{name:'Magia Acelerada',cost:2,
    desc:'magia de 1 ação vira AÇÃO BÔNUS'},
  sutil:{name:'Magia Sutil',cost:1,
    desc:'sem componentes V/S — não pode ser contramagicada'},
  distante:{name:'Magia Distante',cost:1,
    desc:'alcance dobrado (toque vira 9 m)'},
  gemea:{name:'Magia Duplicada',cost:'level',
    desc:'segundo alvo (custo = nível da magia, mín. 1)'},
  potencializada:{name:'Magia Intensificada',cost:1,
    desc:'rerrola até mod. de CAR dados de dano (do menor)'},
  cuidadosa:{name:'Magia Cuidadosa',cost:1,
    desc:'aliados (personagens) passam no save automaticamente'},
  estendida:{name:'Magia Prolongada',cost:1,
    desc:'duração dobrada (teto 24 h)'},
  elevada:{name:'Magia Elevada',cost:3,
    desc:'primeiro alvo com desvantagem no save'}};
const metamagicNext={};
function metamagicKeysOf(c){
  return((c&&c.choices&&c.choices.metamagic)||[])
    .filter(k=>METAMAGIC_DEFS[k])}
function metamagicCost(key,spell){
  const def=METAMAGIC_DEFS[key];if(!def)return 0;
  return def.cost==='level'?Math.max(1,spell.level):def.cost}
function metamagicPlan(c,spell,opts){
  opts=opts||{};
  const key=opts.metamagic?String(opts.metamagic):'';
  if(!key)return{ok:true,key:'',cost:0,spell};
  const def=METAMAGIC_DEFS[key];
  if(!def)return{ok:false,key,reason:'metamagia desconhecida: '+esc(key)};
  if(!metamagicKeysOf(c).includes(key))
    return{ok:false,key,reason:'<b>'+esc(c.name)+'</b> não conhece a '
      +'metamagia <b>'+esc(def.name)+'</b>'};
  const fail=reason=>({ok:false,key,reason});
  const clone={...spell};
  if(key==='acelerada'){
    if(spell.level===0)return fail('Magia Acelerada não vale p/ truques');
    if(spellActionKind(spell)!=='action')
      return fail('Magia Acelerada só vale p/ magia de <b>1 ação</b>');
    clone.castTime='Ação bônus (Metamagia Acelerada)'}
  if(key==='sutil'){
    if(!/[VS]/.test(String(spell.components||'')))
      return fail('Magia Sutil não muda nada: <b>'+esc(spell.name)
        +'</b> não tem componente verbal nem somático')}
  if(key==='distante'){
    if(spell.rangeKind==='toque'){clone.rangeKind='m';clone.rangeM=9}
    else if(spell.rangeKind==='m'&&spell.rangeM>0)
      clone.rangeM=spell.rangeM*2;
    else return fail('Magia Distante não muda nada: o alcance de <b>'
      +esc(spell.name)+'</b> não é em metros nem toque')}
  if(key==='gemea'){
    if(spell.areaType&&spell.areaSizeM>0)
      return fail('Magia Duplicada não vale p/ magia de área');
    if(isMagicMissile(spell))
      return fail('Magia Duplicada não vale p/ Míssil Mágico');
    if(spell.rangeKind==='pessoal')
      return fail('Magia Duplicada não vale p/ magia pessoal');
    if(!['ataque','resistencia','dano','cura','utilidade']
        .includes(spell.effect))
      return fail('Magia Duplicada não se aplica a <b>'
        +esc(spell.name)+'</b>');
    if(spellMultiMax(spell,opts.slotLevel||spell.level)>1)
      return fail('<b>'+esc(spell.name)+'</b> já aceita vários alvos '
        +'— Duplicada não se aplica')}
  if(key==='potencializada'){
    if(!spell.dmgFormula)
      return fail('Magia Intensificada só vale p/ magia com dados '
        +'de dano');
    clone._metaEmpowered=true}
  if(key==='cuidadosa'||key==='elevada'){
    if(spell.effect!=='resistencia')
      return fail('esta metamagia só vale p/ magia com resistência')}
  if(key==='estendida'){
    const dur=parseSpellDuration(spell);
    if(dur.instant||!(dur.rounds>0))
      return fail('Magia Prolongada só vale p/ magia com duração '
        +'(não instantânea)');
    clone._metaExtended=true}
  const cost=metamagicCost(key,spell);
  const res=ensureResource(c,'Pontos de Feitiçaria');
  const left=res?res.total-res.used:0;
  if(!res||left<cost)return fail('<b>Pontos de Feitiçaria</b> '
    +'insuficientes: '+def.name+' custa '+cost+' e restam '+left);
  return{ok:true,key,cost,spell:clone}}
function metamagicSelectHtml(c){
  if(!c||typeof classKeyOfChar!=='function'
     ||classKeyOfChar(c)!=='feiticeiro')return'';
  const keys=metamagicKeysOf(c);
  if(!keys.length)return'';
  const cur=metamagicNext[c.id]||'';
  const res=ensureResource(c,'Pontos de Feitiçaria');
  const left=res?res.total-res.used:0;
  return '<label>🔮 Metamagia da próxima conjuração '
    +'<span class="small">(Pontos de Feitiçaria: '+left
    +(res?'/'+res.total:'')+')</span></label>'
    +'<select class="c-metamagic" data-char="'+c.id+'" '
    +'title="Vale p/ a PRÓXIMA conjuração deste feiticeiro; os '
    +'pontos são gastos ao conjurar (se for contramagicada, nada '
    +'é gasto)">'
    +'<option value=""'+(cur===''?' selected':'')+'>(nenhuma)</option>'
    +keys.map(k=>{const d=METAMAGIC_DEFS[k];
      return '<option value="'+k+'"'+(cur===k?' selected':'')+'>'
        +esc(d.name)+' — '+esc(d.desc)+'</option>'}).join('')
    +'</select>'}
// Botao de magia: area -> molde (como antes); Missil Magico -> distribuir
// dardos; alvo unico sem alvo marcado -> mira; resto -> direto.
function requestCast(c,spellId,ev,opts){opts=opts||{};
  migrateCharStage3(c);
  const spell=c.spells.find(s=>s.id===spellId);
  if(!spell)return blockedAttempt(c.name,'Magia',
    'esta magia <b>não existe mais na ficha</b> (macro/botão antigo) — '
    +'abra a ficha e tente pelo botão atual',{...opts,code:'missing'});
  const slotLevel=chooseSlotLevel(c,spell,opts.slotLevel);
  // 🔮 Metamagia (anim13): resolve a escolha (opts ou seletor da
  // ficha/barra) e valida ANTES da mira — inválida bloqueia com o
  // motivo, sem gastar nada.
  const metaKey=opts.metamagic||metamagicNext[c.id]||'';
  let metaSpell=spell;
  if(metaKey){
    const plan=metamagicPlan(c,spell,{...opts,slotLevel,
      metamagic:metaKey});
    if(!plan.ok)return blockedAttempt(c.name,c.name+' — '+spell.name,
      '🔮 '+plan.reason,{...opts,code:'metamagic'});
    metaSpell=plan.spell;opts={...opts,metamagic:metaKey}}
  if(aimMode&&aimMode.charId===c.id&&aimMode.spellId===spellId
     &&['spell','missiles','multi','destination','beams']
       .includes(aimMode.kind)){
    cancelAimMode();return{aimCancelled:true}}
  const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
  if(!perm.roll&&actorRoleOf(opts)!=='gm'&&!opts.force)
    return performCast(c,spellId,ev,{...opts,slotLevel});
  // Não entra na mira/área p/ só descobrir no clique que não pode conjurar.
  // (usa a magia JÁ transformada pela metamagia: Acelerada vira
  // ação bônus também nesta pré-checagem — anim13)
  const preBlock=castBlockReason(c,metaSpell,opts);
  if(preBlock)return blockedAttempt(c.name,c.name+' — '+spell.name,
    preBlock.reason,{...opts,code:preBlock.code});
  const slot=slotInfo(c,slotLevel);
  const semEspaco=spell.level>0&&slot.used>=slot.total&&!opts.force;
  if(isMagicMissile(spell)&&!opts.missileTargets&&!semEspaco)
    return startAimMode({kind:'missiles',charId:c.id,spellId,slotLevel,
      name:spell.name,dartsTotal:magicMissileDarts(slotLevel),picks:[],
      rangeM:metaSpell.rangeM||36,force:!!opts.force,
      metamagic:metaKey||null});
  if(isTeleportSpell(spell)&&!opts.destCell&&!semEspaco)
    return startAimMode({kind:'destination',charId:c.id,spellId,
      slotLevel,name:spell.name,rangeM:teleportRangeM(spell),
      force:!!opts.force,metamagic:metaKey||null});
  // 🔆 RAJADA MÍSTICA com 2+ feixes (correção final 2): sem alvo
  // marcado, abre a DISTRIBUIÇÃO de feixes (padrão do Míssil
  // Mágico): cada feixe pode ir num alvo diferente, com ataque e
  // dano próprios. Com alvo 🎯 marcado, o caminho direto dispara
  // todos os feixes nele (ramo de feixes do performCast).
  if(isEldritchBlast(spell)&&eldritchBeams(c)>1
     &&!opts.beamTargets&&!opts.targetTokenId
     &&!currentTargetToken(opts)&&!semEspaco)
    return startAimMode({kind:'beams',charId:c.id,spellId,slotLevel,
      name:spell.name,beamsTotal:eldritchBeams(c),picks:[],
      rangeM:eldritchRangeM(c,spell),force:!!opts.force,
      metamagic:metaKey||null});
  let multiMax=spellMultiMax(metaSpell,slotLevel);
  if(metaKey==='gemea')multiMax=2;
  if(multiMax>1&&!opts.multiTargets&&!semEspaco
     &&metaSpell.rangeKind!=='pessoal')
    return startAimMode({kind:'multi',charId:c.id,spellId,slotLevel,
      name:spell.name,maxTargets:multiMax,picks:[],
      rangeM:aimRangeM({},metaSpell,null),force:!!opts.force,
      metamagic:metaKey||null});
  if(spellNeedsAim(spell)&&!opts.targetTokenId
     &&!currentTargetToken(opts)&&!semEspaco)
    return startAimMode({kind:'spell',charId:c.id,spellId,slotLevel,
      name:spell.name,mode:rollModeFor(c,ev),force:!!opts.force,
      metamagic:metaKey||null});
  return performCast(c,spellId,ev,{...opts,slotLevel})}

function validateTeleportDest(casterToken,destCell,rangeM,opts){opts=opts||{};
  const sc=scene(),mp=sc.metersPer||1.5,reasons=[];
  if(!casterToken)return{ok:false,reasons:['sem token do conjurador na cena']};
  if(!destCell||!isFinite(destCell.x)||!isFinite(destCell.y))
    return{ok:false,reasons:['destino não escolhido']};
  const size=casterToken.size||1;
  const dest={x:Math.round(destCell.x),y:Math.round(destCell.y)};
  const bounds=mapBoundsCells();
  if(dest.x<0||dest.y<0||dest.x+size>bounds.x1+1e-9
     ||dest.y+size>bounds.y1+1e-9)
    reasons.push('destino fora do mapa');
  const from=tokenCenterOf(casterToken);
  const to={x:dest.x+size/2,y:dest.y+size/2};
  const distM=distanceCellsM(from.x,from.y,to.x,to.y,mp);
  if(distM>rangeM+1e-9)
    reasons.push('destino a '+fmtM(distM)+' — alcance é '+fmtM(rangeM));
  const occupant=sc.tokens.find(t=>t.id!==casterToken.id
    &&dest.x<t.x+(t.size||1)&&dest.x+size>t.x
    &&dest.y<t.y+(t.size||1)&&dest.y+size>t.y);
  if(occupant)reasons.push('espaço ocupado'
    +((occupant.visible&&!tokenInFog(occupant))||isGM()
      ?' por '+occupant.name:''));
  if(!hasLineOfSight(from.x,from.y,to.x,to.y,sc.walls||[]))
    reasons.push('destino sem linha de visão (parede/porta fechada)');
  const casterChar=charOfToken(casterToken);
  const darkAreas=areasAtPoint(sc,to.x,to.y,['darkness','fog'])
    .filter(a=>!canSeeThroughAreaKind(casterChar,a.kind));
  if(darkAreas.length)
    reasons.push('destino dentro de '
      +(darkAreas[0].kind==='darkness'?'escuridão mágica':'névoa densa')
      +' — não é espaço visível p/ o conjurador');
  if(actorRoleOf(opts)==='player'
     &&sc.fog[Math.floor(to.x)+','+Math.floor(to.y)])
    reasons.push('destino na névoa de guerra (não visível)');
  return{ok:!reasons.length,reasons,dest,distM}}
function aimPickDestination(destCell){
  if(!aimMode||aimMode.kind!=='destination')return null;
  const c=S.chars.find(x=>x.id===aimMode.charId);
  if(!c){cancelAimMode(true);return null}
  const casterToken=findCharToken(c,aimMode.attackerTokenId);
  const v=validateTeleportDest(casterToken,destCell,aimMode.rangeM,{});
  if(!v.ok&&!aimMode.force){
    showToast('🚫 '+aimMode.name+': '+v.reasons.join(' · ')
      +'. Escolha outro destino (Esc cancela).');
    return{blocked:true,reasons:v.reasons,dest:v.dest,distM:v.distM}}
  const aim=aimMode;aimMode=null;cv.classList.remove('aiming');
  syncMapPicking();clearRangePreview(true);renderAimBar();
  // ETAPA 4: destino de CARACTERÍSTICA (Névoa de Fuga/Investida
  // Arcana) — move o token direto, sem conjuração.
  if(aim.featureKey==='nevoa-fuga'||aim.featureKey==='investida-arcana'
     ||aim.featureKey==='transposicao-benigna'
     ||aim.featureKey==='passo-sombras'){
    const tk=findCharToken(c);
    if(tk){tk.x=v.dest.x;tk.y=v.dest.y;
      actionChat(c.name,'🌀 <b>'+esc(c.name)+'</b> se teleporta '
        +'com <b>'+esc(aim.name)+'</b> e reaparece a '
        +fmtM1(v.distM||0)+' daí'
        +(aim.featureKey==='nevoa-fuga'
          ?' (invisível até o início do próximo turno dela)':'')
        +'.');
      // ETAPA 4 RODADA 2: custos/efeitos na chegada.
      if(aim.featureKey==='transposicao-benigna')
        spendResource(c,'Transposição Benigna');
      if(aim.featureKey==='passo-sombras')
        applyActiveEffect(c,tk,{key:'vantagem-passo',
          name:'🌑 Passo das Sombras',icon:'🌑',casterCharId:c.id,
          casterName:c.name,manualDuration:true,
          durationLabel:'no próximo ataque',
          note:'Vantagem no próximo ataque (Passo das Sombras).'},
          {});
      save();draw()}
    renderActionBar();renderCombat();
    return{ok:true,feature:aim.featureKey}}
  const r=performCast(c,aim.spellId,null,{slotLevel:aim.slotLevel,
    destCell:v.dest,force:!!aim.force,metamagic:aim.metamagic||null});
  renderActionBar();renderCombat();draw();
  return r}
// Monta e aplica o efeito persistente de uma magia num alvo.
// Retorna nota HTML p/ o chat ('' se a magia não deixa efeito).
function applySpellEffectToTarget(c,spell,slotLevel,targetChar,
    targetToken,opts,dice){opts=opts||{};
  const rule=spellRuleFor(spell)||{};
  const duration=parseSpellDuration(spell);
  if(spell._metaExtended&&duration.rounds>0){
    duration.rounds=Math.min(14400,duration.rounds*2);
    duration.label=duration.label+' ×2 (Prolongada)'}
  const casterToken=findCharToken(c,opts.attackerTokenId);
  const expiry=expiryForEffect(rule,casterToken,targetToken,duration);
  const key=normFxName(spell.name).replace(/[^a-z0-9]+/g,'-');
  const data={key,name:spell.name,icon:rule.icon||'✨',
    sourceSpell:spell.name,casterCharId:c.id,casterName:c.name,
    concentration:!!spell.concentration,slotLevel,
    durationLabel:duration.label,durationRounds:duration.rounds,
    ...expiry,
    condition:rule.condition||spell.applyCondition||'',
    conditions:rule.conditions||[],
    repeatSaveAttr:(rule.repeatSave||rule.escapeAttr)?spell.saveAttr:'',
    repeatSaveDc:spellSaveDC(c),
    repeatWhen:rule.repeatSave==='endTurn'?'endTurn'
      :rule.repeatSave==='endTurnNoLos'?'endTurnNoLos'
      :rule.repeatSave==='damage'?'damage':'',
    escapeAttr:rule.escapeAttr||'',escapeDc:spellSaveDC(c),
    acBonus:rule.acBonus||0,acBaseDex:rule.acBaseDex||0,
    acMin:rule.acMin||0,resistWeapon:!!rule.resistWeapon,
    resistTypes:rule.resistChoice?[opts.resistType||'fogo']
      :(rule.resistTypes||[]),
    immuneConds:rule.immuneConds||[],
    guidance:!!rule.guidance,saveDie:!!rule.saveDie,
    invisible:!!rule.invisible,greaterInvisible:!!rule.greaterInvisible,
    endsOnDamage:!!rule.endsOnDamage,
    endsOnAttackOrCast:!!rule.endsOnAttackOrCast,
    speedBonusM:rule.speedBonusM||0,
    speedMult:rule.speedMult===undefined?null:rule.speedMult,
    speedZero:!!rule.speedZero,darkvisionM:rule.darkvisionM||0,
    flySpeedM:rule.flySpeedM||0,
    attackersDisadvantage:!!rule.attackersDisadvantage,
    attackAdvantage:!!rule.attackAdvantage,
    saveAdvantageAttr:rule.saveAdvantageAttr||'',
    retaliationFormula:rule.retaliationFormula||'',
    retaliationType:rule.retaliationType||'',
    resistAll:!!rule.resistAll,immuneTypes:rule.immuneTypes||[],
    atkDisadvantageNext:!!rule.atkDisadvantageNext,
    noReaction:!!rule.noReaction,noHeal:!!rule.noHeal,
    halfWeaponDamage:!!rule.halfWeaponDamage,
    extraDmgFormula:rule.extraDmgFormula||'',
    extraDmgType:rule.extraDmgType||'',
    extraDmgOnce:!!rule.extraDmgOnce,
    formHp:rule.formHp||0,formName:rule.formName||'',
    regenPerTurn:rule.regenPerTurn||0,deathWard:!!rule.deathWard,
    sanctuaryDc:(rule.sanctuary||rule.sanctuaryDc)?spellSaveDC(c):0,
    saveBonusAll:rule.saveBonusAll||0,atkBonusAll:rule.atkBonusAll||0,
    checkAdvAttr:rule.checkAdvAttr||'',checkDisAttr:rule.checkDisAttr||'',
    chaFloor:rule.chaFloor||0,ignoreDifficult:!!rule.ignoreDifficult,
    vulnerableTypes:rule.vulnerableTypes||[],
    dotFormula:rule.dot?rule.dot.formula:'',
    dotType:rule.dot?rule.dot.type||'':'',
    dotWhen:rule.dot?rule.dot.when||'start':'',
    dotSaveAttr:rule.dot?rule.dot.save||'':'',
    dotDc:spellSaveDC(c),dotHalf:!!(rule.dot&&rule.dot.half),
    note:rule.note||spell.desc||''};
  let tempNote='';
  if(rule.tempHp==='agathys'){
    data.agathysAmount=5*Math.max(1,slotLevel);
    data.tempHpAmount=data.agathysAmount}
  if(rule.aid)data.aidHp=5+5*Math.max(0,slotLevel-2);
  if(rule.heroism)data.heroismMod=Math.max(0,castingMod(c));
  if(normFxName(spell.name)==='absorver elementos'){
    data.extraDmgFormula=Math.max(1,slotLevel||1)+'d6';
    data.extraDmgType=opts.resistType||'fogo';
    if(!data.resistTypes.length)
      data.resistTypes=[data.extraDmgType]}
  const hasMechanics=data.condition||data.conditions.length
    ||data.acBonus||data.acBaseDex||data.acMin||data.resistWeapon
    ||data.resistTypes.length||data.aidHp||data.agathysAmount
    ||data.guidance||data.saveDie||data.invisible||data.heroismMod
    ||data.speedBonusM||data.speedMult!==null||data.speedZero
    ||data.darkvisionM||data.flySpeedM||data.attackersDisadvantage
    ||data.attackAdvantage||data.retaliationFormula
    ||data.resistAll||data.immuneTypes.length
    ||data.atkDisadvantageNext||data.noReaction||data.noHeal
    ||data.halfWeaponDamage||data.extraDmgFormula||data.formHp
    ||data.regenPerTurn||data.deathWard||data.sanctuaryDc
    ||data.saveBonusAll||data.atkBonusAll||data.checkAdvAttr
    ||data.checkDisAttr||data.chaFloor||data.ignoreDifficult
    ||data.vulnerableTypes.length||data.dotFormula
    ||rule.featherFall||rule.tempHp==='falseLife';
  if(rule.narrative)return '<br>📖 <b>Efeito narrativo — mestre conduz:</b> '
    +esc(rule.note||spell.desc||'');
  if(!hasMechanics&&duration.instant)
    return '<br>📖 <b>Efeito narrativo — mestre conduz:</b> '
      +esc(spell.desc||'');
  const effect=applyActiveEffect(targetChar,targetToken,data,opts);
  if(!effect)return'';
  if(rule.tempHp==='agathys'){
    const g=targetChar?gainTempHp(targetChar,data.agathysAmount,spell.name)
      :gainTempHpToken(targetToken,data.agathysAmount,spell.name);
    tempNote=' '+esc(g.note)}
  if(rule.tempHp==='falseLife'&&dice){
    const roll=dice.die(4)+4;effect.tempHpAmount=roll;
    const g=targetChar?gainTempHp(targetChar,roll,spell.name)
      :gainTempHpToken(targetToken,roll,spell.name);
    tempNote=' 1d4+4 = <b>'+roll+'</b>. '+esc(g.note)}
  if(rule.aid)tempNote=' PV máximo e atual <b>+'+data.aidHp+'</b>'
    +(targetChar&&targetChar.kind==='player'
      ?' (agora '+targetChar.hp+'/'+effectiveHpMax(targetChar)+')':'')+'.';
  if(rule.heroism)tempNote=' PV temporário <b>'+data.heroismMod
    +'</b> no início de cada turno dele.';
  if(normFxName(spell.name)==='armadura de mago'&&targetChar
     &&wearingArmor(targetChar))
    tempNote=' ⚠️ Alvo está de armadura (inventário): a CA base '
      +'13+DES <b>não vale</b> enquanto usar armadura.';
  return '<br>'+(rule.icon||'✨')+' <b>Efeito ativo:</b> '
    +esc(spell.name)+' em <b>'
    +esc(targetChar?targetChar.name:(targetToken?targetToken.name:'alvo'))
    +'</b> — '+esc(rule.note||spell.desc||'')
    +' <span class="small">(duração: '+esc(duration.label)
    +(spell.concentration?', concentração de '+esc(c.name):'')
    +(expiry.expiryLabel?' · '+esc(expiry.expiryLabel):'')
    +'; encerra na ficha, no selo do token ou ao perder a concentração)</span>'
    +tempNote}


// ETAPA 4: ajustes de resistência contra magias DESTE conjurador.
// 🥷 Emboscada Mágica (Trapaceiro Arcano nv 9): escondido do
// alvo, o alvo tem DESVANTAGEM na resistência contra a magia do
// ladino. 🗡️ Golpe Místico (Cavaleiro Arcano nv 10): quem o
// guerreiro acertou com arma tem desvantagem na próxima
// resistência contra a magia DELE (consome o efeito).
function etapa4SaveMeta(caster,targetChar,targetToken,ms){
  if(!caster||!ms)return ms;
  if(clsLv(caster,'ladino',9)
     &&subclassKeyOf(caster)==='trapaceiro-arcano'
     &&targetToken&&isHiddenFrom(caster,targetToken))
    ms.dis=true;
  if(targetChar){
    const gm=effectsOfChar(targetChar).find(e=>
      e.key==='golpe-mistico'&&e.markCharId===caster.id);
    if(gm){ms.dis=true;
      endActiveEffect(gm,'resistência contra a magia do '
        +'Cavaleiro Arcano',{silent:true,keepTemp:true})}
    // 🗡️ Matador de Magos (etapa5): quem tem o talento resiste
    // com VANTAGEM contra magia de conjurador ADJACENTE.
    if(hasFeat(targetChar,'Matador de Magos')&&targetToken){
      const cTok=findCharToken(caster);
      if(cTok&&tokenDistanceM(cTok,targetToken)<=1.5+1e-9)
        ms.adv='matador de magos (conjurador adjacente)'}}
  return ms}
function saveRollForTarget(tc,t,attr,dice,metaSave){
  const bonus=tc?saveBonus(tc,attr):0;
  const conds=tokenConds(t);
  const autoFail=saveAutoFail(conds,attr);
  const adv=[],dis=[];
  const fx=tc?effectsOfChar(tc):effectsOfToken(t);
  if(fx.some(e=>e.saveAdvantageAttr===attr))adv.push('efeito ativo');
  if(tc&&attr==='FOR'&&typeof isRaging==='function'&&isRaging(tc))
    adv.push('fúria');
  if(attr==='DES'&&conds.includes('esquivando'))adv.push('esquivando');
  if(attr==='DES'&&conds.includes('contido'))dis.push('contido');
  // ⚠️ Sentido de Perigo (etapa2): bárbaro nv 2+ tem vantagem em
  // resistência de DES contra efeitos que pode VER — o motor não
  // sabe a origem do efeito, então a vantagem entra com o nome na
  // nota e o mestre confere ( some se cego/surdo/incapacitado).
  if(tc&&attr==='DES'&&clsLv(tc,'barbaro',2)
     &&!conds.some(k=>['cego','surdo','incapacitado','inconsciente',
       'paralisado','petrificado'].includes(k)))
    adv.push('sentido de perigo — efeito visível, mestre confirma');
  // 🎶 Contra-encantamento (etapa2): vantagem contra ser
  // amedrontado/enfeitiçado enquanto o efeito do bardo durar.
  if(tc&&metaSave&&metaSave.vsCondition
     &&['amedrontado','enfeitiçado'].includes(metaSave.vsCondition)
     &&fx.some(e=>e.key==='contra-encantamento'))
    adv.push('contra-encantamento');
  // 🌊 Maré do Caos (etapa4 rodada 2): a vantagem armada do
  // feiticeiro selvagem entra nesta resistência.
  if(tc&&fx.some(e=>e.key==='mare-caos')){
    const chaosSv=fx.find(e=>e.key==='mare-caos');
    adv.push('maré do caos');
    endActiveEffect(chaosSv,'maré usada na resistência',
      {silent:true,keepTemp:true})}
  // 🏹 Vontade de Aço (etapa4 rodada 2): o caçador que a
  // escolheu tem vantagem em resistências contra o medo.
  if(tc&&metaSave&&metaSave.vsCondition==='amedrontado'
     &&subclassKeyOf(tc)==='cacador'&&clsLv(tc,'patrulheiro',7)
     &&tc.choices&&tc.choices.hunterDefense==='vontade')
    adv.push('vontade de aço');
  if(tc&&clampExhaustion(tc.exhaustion)>=3)dis.push('exaustão 3+');
  if(metaSave&&metaSave.adv)adv.push(String(metaSave.adv));
  const mode=adv.length&&dis.length?'normal'
    :adv.length?'adv':dis.length?'dis':'normal';
  const roll=dice.d20(mode,bonus);
  // 🔮 Presságio (etapa4 rodada 2): o dado guardado do adivinho
  // SUBSTITUI a rolagem desta resistência.
  const portentSv=tc?effectsOfChar(tc)
    .find(e=>e.key==='pressagio'&&e.markDie>0):null;
  if(portentSv){
    roll.rolls=[portentSv.markDie];roll.pick=portentSv.markDie;
    roll.total=portentSv.markDie+bonus;
    roll.crit=portentSv.markDie===20;
    roll.fail=portentSv.markDie===1;
    const divinerSv=S.chars.find(x=>x.id===portentSv.casterCharId);
    if(divinerSv)sub2Spend(divinerSv,'Dados de Presságio',1);
    endActiveEffect(portentSv,'presságio cumprido',
      {silent:true,keepTemp:true})}
  // 🔮 Metamagia Elevada (anim13): desvantagem NESTA resistência —
  // rola um segundo d20 e fica com o menor (se já havia
  // desvantagem, o modo 'dis' já cobre).
  let metaDisNote='';
  if(metaSave&&metaSave.dis&&mode!=='dis'&&!autoFail){
    const extra=dice.d20('normal',bonus);
    roll.rolls.push(extra.rolls[0]);
    if(extra.pick<roll.pick){roll.pick=extra.pick;
      roll.total=roll.pick+bonus;roll.crit=false;
      roll.fail=roll.pick===1}
    metaDisNote='desvantagem (Metamagia Elevada)'}
  const blessSv=blessRollBonus(conds,dice.die);
  if(blessSv.value)roll.total+=blessSv.value;
  const sd=consumeSaveDie(tc,t,dice.die);
  if(sd.value)roll.total+=sd.value;
  const inspSv=consumeBardicInspiration(tc,dice.die);
  if(inspSv.value)roll.total+=inspSv.value;
  // 🛡️ Aura de Proteção (etapa2): soma o mod. de CAR do paladino
  // (ele ou aliado no alcance) em TODA resistência rolada aqui.
  const auraSv=tc?auraProtectionBonus(tc,t):0;
  if(auraSv>0)roll.total+=auraSv;
  // 🛡️ ETAPA 6 — Resistência Lendária: se a ficha tem usos e a
  // rolagem FALHOU contra a CD informada (metaSave.dc), um uso
  // é gasto e a resistência vira SUCESSO (forcedPass). Automá-
  // tico na autoridade (mestre), com o gasto anunciado na nota
  // da rolagem e no chat da mesa — o mestre vê e confere.
  let legendaryUsed=false,legendaryNote='';
  if(tc&&metaSave&&metaSave.dc&&!autoFail
     &&!(metaSave&&metaSave.autoPass)
     &&roll.total<metaSave.dc
     &&typeof legendaryResistLeft==='function'
     &&legendaryResistLeft(tc)>0
     &&(typeof reactionAuthority!=='function'
       ||reactionAuthority())){
    tc.legendaryResistUsed=(+tc.legendaryResistUsed||0)+1;
    legendaryUsed=true;
    legendaryNote='🛡️ Resistência Lendária usada (restam '
      +legendaryResistLeft(tc)+')'}
  const note=[mode!=='normal'?(mode==='adv'?'vantagem':'desvantagem')
      +' ('+[...adv,...dis].join(', ')+'): ['
      +roll.rolls.join(', ')+'] → '+roll.pick:'',
    metaDisNote,blessSv.note,sd.note,inspSv.note,
    auraSv>0?'🛡️ aura de proteção +'+auraSv:'',legendaryNote]
    .filter(Boolean).join(' · ');
  // 🔮 Metamagia Cuidadosa (anim13): aliado escolhido PASSA
  // automaticamente nesta resistência (quem chama decide quem é
  // protegido e sinaliza via metaSave.autoPass).
  return{bonus,autoFail,roll,note,legendaryUsed,
    forcedPass:!!(metaSave&&metaSave.autoPass)||legendaryUsed}}
function saveLineHtml(attr,sr,dc,passed,amount,halfOnSave,dmgTotal){
  return ' — resistência de '+attr+' '+fmtMod(sr.bonus)+': ['
    +sr.roll.pick+'] = <b>'+sr.roll.total+'</b> vs CD '+dc+' → '
    +(sr.autoFail?'❌ falha automática (condição)'
      :passed?'✅ passou':'❌ falhou')
    +(dmgTotal>0?' · sofre <b>'+amount+'</b>'
      +(passed&&halfOnSave?' (metade)':''):'')
    +(sr.note?' <span class="small">'+esc(sr.note)+'</span>':'')}

function performCast(c,spellId,ev,opts){opts=opts||{};
  return optimisticWrap(()=>{
  const prevDiceCollect=diceFxCollect;diceFxCollect=[];
  migrateCharStage3(c);
  let spell=c.spells.find(s=>s.id===spellId);
  if(!spell)return blockedAttempt(c.name,'Magia',
    'esta magia <b>não existe mais na ficha</b> — abra a ficha e tente '
    +'pelo botão atual',{...opts,code:'missing'});
  // Magia de reação conjurada com janela aberta = aceitação da
  // janela (é assim que a decisão do jogador chega ao mestre).
  // Passou/expirou há pouco: jogador não contorna a janela conjurando
  // na mão logo depois (mestre forçando/manual continua livre).
  const reactionKey=reactionKeyForSpell(spell);
  if(reactionKey&&reactionAuthority()&&!opts.reactionResolved){
    const offer=pendingReactionList().find(x=>x.charId===c.id
      &&x.kind===reactionKey
      &&(!opts.targetTokenId||!x.targetTokenId
        ||x.targetTokenId===opts.targetTokenId
        ||reactionKey==='shield'||reactionKey==='absorb'));
    if(offer)return resolveReactionOffer(offer.id,'use',
      {fromRemote:!!opts.fromRemote,charId:c.id,
       actorUserId:opts.actorUserId,diceQueue:opts.diceQueue,
       slotLevel:opts.slotLevel,secret:opts.secret});
    const recent=(S.reactionLog||[]).slice().reverse()
      .find(x=>x.charId===c.id&&x.kind===reactionKey
        &&['pass','expire'].includes(x.decision)
        &&Date.now()-x.at<60000);
    if(recent&&actorRoleOf(opts)==='player'&&!opts.force)
      return blockedAttempt(c.name,c.name+' — '+spell.name,
        'a janela de reação de <b>'+esc(spell.name)
        +'</b> já foi '+(recent.decision==='expire'
          ?'expirada sem resposta':'passada')
        +' — nada foi gasto; espera o próximo gatilho ou pede '
        +'p/ o mestre forçar',{...opts,code:'reaction-window'})}
  // 🔮 Metamagia (anim13): valida e troca a magia pelo clone
  // transformado. Os PONTOS só são gastos depois da janela de
  // Contramágica, junto do espaço — se for contramagicada ou
  // bloqueada, nada é gasto. O mestre roda esta mesma função ao
  // receber a ação do jogador: a validação é anti-forja.
  let meta=null,metaActive=false;
  if(opts.metamagic){
    const plan=metamagicPlan(c,spell,opts);
    if(!plan.ok)return blockedAttempt(c.name,c.name+' — '+spell.name,
      '🔮 '+plan.reason,{...opts,code:'metamagic'});
    meta=plan;spell=plan.spell}
  // 🎯 Franco-atirador (etapa5): o alcance das magias de ATAQUE
  // à distância de quem tem o talento DOBRA (clone local — a
  // ficha não muda).
  if(hasFeat(c,'Franco-atirador Arcano')&&spell.effect==='ataque'
     &&spell.rangeKind==='m'&&(+spell.rangeM||0)>1.5)
    spell={...spell,rangeM:(+spell.rangeM)*2};
  if(!opts.fromRemote&&!opts.areaConfirmed){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    if(!perm.roll&&actorRoleOf(opts)!=='gm')
      return blockedAttempt(c.name,spell.name,
        'você não controla <b>'+esc(c.name)+'</b> — só o dono da ficha '
        +'ou o mestre conjura com ele',{...opts,code:'permission'})}
  const slotLevel=chooseSlotLevel(c,spell,opts.slotLevel);
  const ritualCast=!!opts.ritual;
  const preBlock=castBlockReason(c,spell,opts);
  if(preBlock)return blockedAttempt(c.name,c.name+' — '+spell.name,
    preBlock.reason,{...opts,code:preBlock.code});
  const secret=!!opts.secret||isSecretRoll();
  const isTeleport=isTeleportSpell(spell);
  if(isTeleport&&!opts.destCell&&!opts.fromRemote&&!opts.force){
    const slotT=slotInfo(c,slotLevel);
    if(spell.level>0&&!slotFreeForCast(c,spell,slotLevel,
       opts.slotSource)&&!ritualCast&&!spell.invocationResource){
      const r=blockedAction(c,c.name+' — '+spell.name,
        '🚫 <b>Sem espaço de magia de nível '+spell.level
        +' ou maior</b> (tentou nível '+slotLevel+': '
        +slotT.used+'/'+slotT.total+' usados)',
        {kind:'spell',spellId,slotLevel,targetTokenId:null},{...opts,secret});
      sendCharAction({kind:'spell',charId:c.id,spellId,slotLevel,rolls:[]});
      return{...r,blockedReasons:['slot']}}
    return startAimMode({kind:'destination',charId:c.id,spellId,
      slotLevel,name:spell.name,rangeM:teleportRangeM(spell),
      force:!!opts.force})}
  const spellAreaRule=areaRuleFor(spell);
  const isArea=!isTeleport&&((!!spell.areaType&&spell.areaSizeM>0)
    ||!!spellAreaRule);
  // Área: primeiro posiciona o molde (sem gastar espaço ainda).
  if(isArea&&!opts.areaConfirmed&&!opts.fromRemote){
    const slot=slotInfo(c,slotLevel);
    if(spell.level>0&&!slotFreeForCast(c,spell,slotLevel,
       opts.slotSource)&&!opts.force
       &&!ritualCast&&!spell.invocationResource){
      const r=blockedAction(c,c.name+' — '+spell.name,
        '🚫 <b>Sem espaço de magia de nível '+spell.level
        +' ou maior</b> (tentou nível '+slotLevel+': '
        +slot.used+'/'+slot.total+' usados)',
        {kind:'spell',spellId,slotLevel,targetTokenId:null},{...opts,secret});
      sendCharAction({kind:'spell',charId:c.id,spellId,slotLevel,rolls:[]});
      return{...r,blockedReasons:['slot']}}
    return startAreaMode(c,spell,slotLevel,{...opts,secret})}
  const isMissiles=isMagicMissile(spell)
    &&Array.isArray(opts.missileTargets)&&opts.missileTargets.length>0;
  const missilePicks=isMissiles
    ?opts.missileTargets.slice(0,magicMissileDarts(slotLevel)):[];
  // 🔆 Rajada Mística distribuída (correção final 2): feixes
  // escolhidos um a um na mira (beamTargets, com repetição).
  const isBeams=isEldritchBlast(spell)
    &&Array.isArray(opts.beamTargets)&&opts.beamTargets.length>0;
  const beamPicks=isBeams
    ?opts.beamTargets.slice(0,eldritchBeams(c)):[];
  const multiMax=meta&&meta.key==='gemea'?2
    :spellMultiMax(spell,slotLevel);
  const isMulti=!isArea&&!isMissiles&&!isBeams
    &&Array.isArray(opts.multiTargets)
    &&opts.multiTargets.length>0;
  const multiPicks=isMulti
    ?[...new Set(opts.multiTargets)].slice(0,Math.max(1,multiMax||12)):[];
  const info=(isArea||isMissiles||isMulti||isTeleport||isBeams)
    ?{attackerToken:findCharToken(c,opts.attackerTokenId),
      targetToken:null,targetChar:null,distanceM:null,blocked:[],
      noTarget:true}
    :reachInfo(c,spell.rangeKind,
      spell.name==='Rajada Mística'
      &&((c.choices||{}).invocations||[]).includes('lanca-sobrenatural')
      ?90:spell.rangeM,opts);
  // Míssil Mágico: confere alcance/visão de cada alvo dos dardos.
  let missileBlockHtml='';
  if(isMissiles&&info.attackerToken){
    const bad=[];
    [...new Set(missilePicks)].forEach(id=>{
      const t=scene().tokens.find(x=>x.id===id);
      if(!t){bad.push('alvo não está mais na cena');return}
      const dist=tokenDistanceM(info.attackerToken,t,scene().metersPer||1.5);
      const ca=tokenCenterOf(info.attackerToken),ct=tokenCenterOf(t);
      if(dist>(spell.rangeM||36)+1e-9)
        bad.push(esc(t.name)+' a '+fmtM(dist)+' (alcance '
          +fmtM(spell.rangeM||36)+')');
      else if(!hasLineOfSight(ca.x,ca.y,ct.x,ct.y,scene().walls||[]))
        bad.push(esc(t.name)+' sem linha de visão')});
    if(bad.length)missileBlockHtml='🚫 <b>Dardo fora do alcance/visão:</b> '
      +bad.join(' · ')}
  // Rajada Mística distribuída: alcance/visão de cada alvo dos feixes.
  let beamBlockHtml='';
  if(isBeams&&info.attackerToken){
    const badB=[],rangeB=eldritchRangeM(c,spell);
    [...new Set(beamPicks)].forEach(id=>{
      const t=scene().tokens.find(x=>x.id===id);
      if(!t){badB.push('alvo não está mais na cena');return}
      const dist=tokenDistanceM(info.attackerToken,t,scene().metersPer||1.5);
      const ca=tokenCenterOf(info.attackerToken),ct=tokenCenterOf(t);
      if(dist>rangeB+1e-9)
        badB.push(esc(t.name)+' a '+fmtM(dist)+' (alcance '
          +fmtM(rangeB)+')');
      else if(!hasLineOfSight(ca.x,ca.y,ct.x,ct.y,scene().walls||[]))
        badB.push(esc(t.name)+' sem linha de visão')});
    if(badB.length)beamBlockHtml='🚫 <b>Feixe fora do alcance/visão:</b> '
      +badB.join(' · ')}
  // Checagens: espaço, alcance, linha de visão (área: distância ao centro).
  const blockedHtml=[];
  const slot=slotInfo(c,slotLevel);
  // Magia com recurso próprio (invocação/talento) não pede espaço:
  // o gasto é do recurso, tratado no bloco de gasto abaixo.
  if(spell.level>0&&!slotFreeForCast(c,spell,slotLevel,
     opts.slotSource)&&!ritualCast&&!spell.invocationResource)
    blockedHtml.push('slot');
  if(isArea&&(spell.areaType==='circulo'||spell.areaType==='cubo')
     &&spell.rangeKind==='m'&&info.attackerToken&&opts.areaCenter){
    const oc=tokenCenterOf(info.attackerToken);
    const d=distanceCellsM(oc.x,oc.y,opts.areaCenter.x,opts.areaCenter.y,
      scene().metersPer||1.5);
    info.distanceM=d;info.effectiveRangeM=spell.rangeM;
    if(d>spell.rangeM+1e-9)blockedHtml.push('range')}
  else if(!isArea&&!isMissiles&&!isMulti&&info.blocked.length)
    blockedHtml.push(...info.blocked);
  let multiBlockHtml='';
  if(isMulti&&info.attackerToken&&spell.rangeKind!=='pessoal'){
    const bad=[],rangeM=spell.rangeKind==='toque'
      ?Math.max(1.5,scene().metersPer||1.5):spell.rangeM||0;
    multiPicks.forEach(id=>{
      const t=scene().tokens.find(x=>x.id===id);
      if(!t){bad.push('alvo não está mais na cena');return}
      const dist=tokenDistanceM(info.attackerToken,t,scene().metersPer||1.5);
      const ca=tokenCenterOf(info.attackerToken),ct=tokenCenterOf(t);
      if(dist>rangeM+1e-9)bad.push(esc(t.name)+' a '+fmtM(dist)
        +' (alcance '+fmtM(rangeM)+')');
      else if(!hasLineOfSight(ca.x,ca.y,ct.x,ct.y,scene().walls||[]))
        bad.push(esc(t.name)+' sem linha de visão')});
    if(bad.length)multiBlockHtml='🚫 <b>Alvo fora do alcance/visão:</b> '
      +bad.join(' · ')}
  if(multiBlockHtml)blockedHtml.push('multi');
  if(missileBlockHtml)blockedHtml.push('missiles');
  if(beamBlockHtml)blockedHtml.push('beams');
  let teleportCheck=null;
  if(isTeleport){
    teleportCheck=validateTeleportDest(info.attackerToken,
      opts.destCell,teleportRangeM(spell),opts);
    if(!teleportCheck.ok)blockedHtml.push('teleport')}
  if(blockedHtml.length&&!opts.force){
    const reasons=blockedHtml.map(b=>b==='slot'
      ?'🚫 <b>Sem espaço de magia de nível '+spell.level
        +' ou maior</b> (tentou nível '+slotLevel+': '
        +slot.used+'/'+slot.total+' usados)'
      :b==='range'&&isArea
        ?'🚫 <b>Centro da área a '+fmtM(info.distanceM)
          +' — alcance é '+fmtM(spell.rangeM)+'</b>'
        :b==='missiles'?missileBlockHtml
        :b==='beams'?beamBlockHtml
        :b==='multi'?multiBlockHtml
        :b==='teleport'?'🚫 <b>Destino inválido:</b> '
          +teleportCheck.reasons.map(esc).join(' · ')
        :blockedReasonsHtml(info,spell.rangeKind)).join('<br>');
    const r=blockedAction(c,c.name+' — '+spell.name,reasons,
      {kind:'spell',spellId,slotLevel,
       targetTokenId:info.targetToken?info.targetToken.id:null,
       missileTargets:isMissiles?missilePicks:null,
       beamTargets:isBeams?beamPicks:null,
       multiTargets:isMulti?multiPicks:null,
       areaCenter:opts.areaCenter||null,areaAngle:opts.areaAngle||0,
       destCell:opts.destCell||null},
      {...opts,secret});
    sendCharAction({kind:'spell',charId:c.id,spellId,slotLevel,
      targetTokenId:info.targetToken?info.targetToken.id:null,
      missileTargets:isMissiles?missilePicks:null,
       beamTargets:isBeams?beamPicks:null,
       multiTargets:isMulti?multiPicks:null,
      areaCenter:opts.areaCenter||null,areaAngle:opts.areaAngle||0,
      destCell:opts.destCell||null,rolls:[],
      metamagic:opts.metamagic||null});
    return{...r,distanceM:info.distanceM,blockedReasons:blockedHtml}}
  // Contramágica: pausa ANTES de gastar ação/espaço e de resolver.
  // Quem vê o conjurador a até 18 m e pode reagir recebe a janela;
  // Passar/expirar/todos passarem retoma a conjuração como estava.
  if(reactionAuthority()&&!opts.counterspellChecked&&!opts.force
     &&!reactionKey&&spellActionKind(spell)!=='reaction'
     &&!(meta&&meta.key==='sutil')
     &&info.attackerToken){
    const counters=S.chars.filter(x=>x.id!==c.id).map(x=>({char:x,
      elig:reactionEligible(x,'counterspell',
        {targetToken:info.attackerToken,targetChar:c})}))
      .filter(x=>x.elig);
    if(counters.length){
      const group={id:'rxg-'+uid(),kind:'counterspell',
        castRequest:{charId:c.id,casterName:c.name,spellId,
          spellName:spell.name,spellLevel:spell.level,
          opts:{slotLevel,
            targetTokenId:opts.targetTokenId
              ||(info.targetToken?info.targetToken.id:null),
            missileTargets:isMissiles?missilePicks:null,
            beamTargets:isBeams?beamPicks:null,
            multiTargets:isMulti?multiPicks:null,
            areaConfirmed:!!opts.areaConfirmed,
            areaCenter:opts.areaCenter||null,
            areaAngle:opts.areaAngle||0,
            destCell:opts.destCell||null,
            resistType:opts.resistType||null,mode:opts.mode||null,
            actorRole:actorRoleOf(opts),
            actorUserId:actorUserIdOf(opts),
            fromRemote:!!opts.fromRemote,secret,
            attackerTokenId:opts.attackerTokenId||null,
            metamagic:opts.metamagic||null,
            diceQueue:opts.diceQueue||null}}};
      pendingReactionGroups().push(group);
      actionChat('Sistema','🛑 <b>'+esc(c.name)
        +'</b> está conjurando <b>'+esc(spell.name)+'</b> ('
        +(spell.level===0?'truque':'nível '+spell.level)
        +') — janela de <b>Contramagia</b> aberta; a magia ainda '
        +'não resolveu e nada foi gasto. '
        +'<button class="chatbtn gm-chat-btn" '
        +'data-chat-action="reaction-resolve-cast" '
        +'data-state-kind="reaction-group" data-state-id="'
        +group.id+'" title="Mestre: fecha as janelas de '
        +'Contramágica e a conjuração segue agora">'
        +'⏭ Resolver conjuração agora (mestre)</button>',
        {secret:secret&&counters.every(x=>x.char.kind!=='player')});
      const offerIds=counters.map(({char:x,elig})=>{
        const offer=createReactionOffer({kind:'counterspell',
          char:x,elig,groupId:group.id,
          targetTokenId:info.attackerToken.id,
          secret:secret&&x.kind!=='player',
          trigger:{casterCharId:c.id,spellName:spell.name,
            spellLevel:spell.level},
          triggerText:'— vê <b>'+esc(c.name)+'</b> conjurando <b>'
            +esc(spell.name)+'</b> ('
            +(spell.level===0?'truque':'nível '+spell.level)
            +') a até 18 m, antes de a magia resolver.'});
        return offer?offer.id:null}).filter(Boolean);
      save();renderChars();draw();
      return{cast:false,awaitingReaction:true,
        pendingCastId:group.id,offerIds,slotLevel}}}
  if(S.combat.active&&!opts.force){
    const tk=info.attackerToken||findCharToken(c,opts.attackerTokenId);
    const entry=tk?combatEntryForToken(tk):null,kind=spellActionKind(spell);
    if(entry){const econ=entryEcon(entry);
      if(kind!=='reaction'&&!isTokenTurn(tk)&&econ.readied){
        // ⏳ Disparo da ação preparada: gasta a REAÇÃO, não a
        // ação/bônus do turno (já gastos ao Preparar), e limpa o readied.
        econ.reactionUsed=true;econ.readied=null;
        actionChat(c.name,'⏳ <b>Ação preparada disparou</b> — '
          +esc(c.name)+' conjura <b>'+esc(spell.name)
          +'</b> gastando a reação.',opts)}
      else markCastEcon(econ,spell,kind)}}
  // Gasta o espaço (truque não gasta) e trata concentração.
  // Magia de INVOCAÇÃO: à vontade não gasta nada; limitada gasta o
  // recurso próprio (1×/descanso), nunca o espaço de magia.
  if(spell.invocationFree){/* sem gasto */}
  else if(spell.invocationResource){
    const r=(c.resources||[]).find(x=>x.name===spell.invocationResource);
    if(r&&r.used<r.total)r.used++}
  else if(ritualCast){/* 🕯️ ritual (etapa5): +10 min, SEM gasto */}
  else if(spell.level>0)spendCastSlot(c,spell,slotLevel,
    opts.slotSource);
  // ETAPA 8: magia vinda de ITEM consome o item neste mesmo ponto
  // (pergaminho some; varinha perde a carga e pode quebrar na
  // última). Fica DEPOIS da janela de Contramágica: magia
  // contramagicada NÃO consome o item. Vale local e no mestre.
  if(spell.itemCast&&typeof consumeItemCast==='function')
    consumeItemCast(c,spell,opts);
  // ===== ETAPA 4 RODADA 2: ganchos no gasto do espaço =====
  const castWithSlot=spell.level>0&&!spell.invocationFree
    &&!spell.invocationResource&&!ritualCast;
  // 🛡️ Proteção Arcana se repõe: conjurar Abjuração de nível
  // 1+ devolve 2 × nível da magia ao escudo do abjurador.
  if(castWithSlot&&subclassKeyOf(c)==='abjuracao'
     &&clsLv(c,'mago',2)&&spell.school==='Abjuração'){
    const wr2=ensureResource(c,'Proteção Arcana (PV do escudo)');
    if(wr2&&wr2.used>0){const back=Math.min(wr2.used,
        2*spell.level);wr2.used-=back;
      actionChat('Sistema','🛡️ <b>Proteção Arcana</b>: conjurar '
        +'<b>'+esc(spell.name)+'</b> repõe <b>'+back+'</b> PV '
        +'do escudo de <b>'+esc(c.name)+'</b> ('
        +Math.max(0,wr2.total-wr2.used)+' PV agora).',opts)}}
  // 📚 Adivinhação Especializada (nv 6): conjurar Adivinhação
  // de nível 2+ recupera um espaço de nível MENOR já gasto.
  if(castWithSlot&&subclassKeyOf(c)==='adivinhacao'
     &&clsLv(c,'mago',6)&&spell.school==='Adivinhação'
     &&slotLevel>=2){
    for(let l=slotLevel-1;l>=1;l--){
      const s=c.spellSlots&&c.spellSlots[l];
      if(s&&s.used>0){s.used--;
        actionChat('Sistema','📚 <b>Adivinhação '
          +'Especializada</b>: <b>'+esc(c.name)+'</b> recupera '
          +'um espaço de nível '+l+' ao conjurar <b>'
          +esc(spell.name)+'</b>.',opts);break}}}
  // 🎵 Magia de Batalha (Bravura nv 14): conjurou magia de
  // bardo com a ação → o ataque bônus fica liberado no botão.
  if(subclassKeyOf(c)==='bravura'&&clsLv(c,'bardo',14)
     &&/a[çc][ãa]o/i.test(spell.castTime||'')
     &&!/b[ôo]nus/i.test(spell.castTime||''))
    c.battleMagicReady=true;
  // 🌊 Surto de Magia Selvagem (nv 1): magia de nível 1+ com
  // espaço → rola 1d20; no 1, o surto sorteia um efeito da
  // tabela resumida do PHB e recarrega as Marés do Caos.
  if(castWithSlot&&subclassKeyOf(c)==='selvagem'
     &&clsLv(c,'feiticeiro',1)
     &&(typeof reactionAuthority!=='function'
       ||reactionAuthority())){
    const surgeDice=makeDice(opts);
    if(surgeDice.die(20)===1){
      const tides=ensureResource(c,'Marés do Caos');
      if(tides)tides.used=0;
      const tableRoll=surgeDice.die(8);
      let surgeNote='';
      const foesNear=()=>sub2HostilesIn(c,
        findCharToken(c),3);
      if(tableRoll===1){
        let tot=0;foesNear().forEach(({token:t,char:tc})=>{
          const dr=rollDiceFormula('2d6',surgeDice);
          damageChar(tc,dr.total,{dmgType:'força',
            sourceKind:'spell',source:'Surto de Magia Selvagem',
            attackerChar:c,attackerCharId:c.id,
            attackerToken:findCharToken(c),targetToken:t});
          tot+=dr.total});
        surgeNote='💥 <b>Explosão de energia</b>: hostis a até '
          +'3 m sofrem 2d6 de dano de força (total '+tot+').'}
      else if(tableRoll===2){
        const dr=rollDiceFormula('2d10',surgeDice);
        c.hpTemp=Math.max(c.hpTemp||0,dr.total);syncTokenHp(c);
        surgeNote='🛡️ <b>Escudo selvagem</b>: '+dr.total
          +' PV temporários p/ o feiticeiro.'}
      else if(tableRoll===3){
        applyActiveEffect(c,findCharToken(c),
          {key:'surto-invisivel',name:'✨ Invisível (Surto)',
           icon:'✨',casterCharId:c.id,casterName:c.name,
           condition:'invisivel',manualDuration:true,
           durationLabel:'1 minuto',
           note:'Invisível pelo Surto de Magia Selvagem.'},opts);
        surgeNote='👁️ O feiticeiro fica <b>invisível</b> por '
          +'1 minuto.'}
      else if(tableRoll===4){
        const s=c.spellSlots&&c.spellSlots[slotLevel];
        if(s&&s.used>0)s.used--;
        surgeNote='🔋 <b>O espaço gasto volta</b> (nível '
          +slotLevel+').'}
      else if(tableRoll===5){
        if(!effectsOfChar(c).some(e=>e.key==='mare-caos'))
          applyActiveEffect(c,findCharToken(c),
            {key:'mare-caos',name:'🌊 Maré do Caos',icon:'🌊',
             casterCharId:c.id,casterName:c.name,
             manualDuration:true,durationLabel:'na próxima jogada',
             note:'Vantagem na próxima jogada (Surto).'},opts);
        surgeNote='🌟 A <b>Maré do Caos</b> se arma de novo.'}
      else if(tableRoll===6){
        const dr=rollDiceFormula('2d10',surgeDice);
        healChar(c,dr.total,opts);
        surgeNote='💚 <b>Energia vital</b>: o feiticeiro '
          +'recupera '+dr.total+' PV.'}
      else if(tableRoll===7){
        const near=foesNear()[0];
        if(near){const dr=rollDiceFormula('2d6',surgeDice);
          damageChar(near.char,dr.total,{dmgType:'eletrico',
            sourceKind:'spell',source:'Surto de Magia Selvagem',
            attackerChar:c,attackerCharId:c.id,
            attackerToken:findCharToken(c),
            targetToken:near.token});
          surgeNote='⚡ Um arco elétrico atinge <b>'
            +esc(near.char.name)+'</b>: '+dr.total
            +' de dano elétrico.'}
        else surgeNote='⚡ Um arco elétrico estala no vazio '
          +'(nenhum hostil perto).'}
      else{
        const dr=rollDiceFormula('1d10',surgeDice);
        c.hpTemp=Math.max(c.hpTemp||0,dr.total);syncTokenHp(c);
        surgeNote='🎲 Caos benigno: '+dr.total
          +' PV temporários e as Marés recarregadas.'}
      actionChat('Sistema','🌊 <b>SURTO DE MAGIA SELVAGEM!</b> '
        +'<b>'+esc(c.name)+'</b> conjurou <b>'+esc(spell.name)
        +'</b> e o caos respondeu (tabela: '+tableRoll+'): '
        +surgeNote+' <span class="small">(As Marés do Caos '
        +'recarregam.)</span>',opts)}}
  // 🔮 Metamagia: pontos gastos JUNTO do espaço (depois da janela
  // de Contramágica). Duplicada sem 2º alvo de verdade não cobra.
  let metaNote='';
  if(meta){
    metaActive=!(meta.key==='gemea')
      ||(isMulti&&multiPicks.length>=2);
    if(metaActive){
      const res=ensureResource(c,'Pontos de Feitiçaria');
      if(res)res.used+=meta.cost;
      if(!opts.fromRemote)delete metamagicNext[c.id];
      metaNote='<br><span class="small">🔮 <b>'
        +esc(METAMAGIC_DEFS[meta.key].name)+'</b> ('+meta.cost
        +' ponto(s) de feitiçaria): '
        +esc(METAMAGIC_DEFS[meta.key].desc)+'</span>'}
    else metaNote='<br><span class="small">🔮 Magia Duplicada sem '
      +'2º alvo — pontos NÃO gastos.</span>'}
  // Daqui em diante a magia RESOLVE (espaço gasto; os bloqueios e a
  // espera de Contramágica retornam ANTES deste ponto): a marca 🎯
  // sobre o(s) alvo(s) atingido(s) é de um uso só — limpa ao fim da
  // resolução (anim10). Área/teleporte não têm token-alvo: nada limpa.
  clearResolvedTargetMark([info.targetToken?info.targetToken.id:null,
    ...(isMissiles?missilePicks:[]),
    ...(isMulti?multiPicks:[])],opts);
  let concNote='';
  if(spell.concentration){
    if(c.concentratingOn&&c.concentratingOn!==spell.name){
      endConcentrationEffects(c,'nova concentração em '+spell.name,
        {silent:true});
      concNote='<br>🧠 Concentração trocada: saiu de <b>'
        +esc(c.concentratingOn)+'</b> para <b>'+esc(spell.name)
        +'</b> — efeitos da anterior encerraram.'}
    else if(c.concentratingOn===spell.name){
      endEffectsWhere(e=>e.concentration&&e.casterCharId===c.id
        &&normFxName(e.sourceSpell)===normFxName(spell.name),
        'renovada',{silent:true,keepTemp:true});
      concNote='<br>🧠 Já concentrava em <b>'+esc(spell.name)+'</b> — renovada.'}
    c.concentratingOn=spell.name;syncConcentrationCondition(c)}
  // Invisibilidade comum cai ao conjurar (a nova, se for ela, entra depois).
  const invisibilityBefore=[...effectsOfChar(c)]
    .filter(e=>e.endsOnAttackOrCast);
  // ETAPA 4: conjurar revela quem estava escondido (Esconder-se)
  // — mas a Emboscada Mágica compara o retrato guardado aqui.
  const casterTokH=findCharToken(c,opts.attackerTokenId);
  c._stealthSnapshot=casterTokH?casterTokH.stealthHidden:null;
  if(casterTokH&&casterTokH.stealthHidden)
    casterTokH.stealthHidden=null;
  // 🗡️ Matador de Magos (etapa5): inimigo adjacente com o
  // talento recebe a janela de reação p/ atacar o conjurador.
  // A magia já foi gasta/resolvida — a oferta NÃO pausa nada
  // (mesmo padrão da Repreensão Infernal).
  if(casterTokH&&reactionAuthority()){
    const casterSide=c.kind==='player'?'player':'npc';
    S.chars.forEach(e=>{
      if(e.id===c.id||!(e.hp>0))return;
      const eSide=e.kind==='player'?'player':'npc';
      if(!(casterSide!==eSide||casterSide==='npc'))return;
      const eTok=findCharToken(e);
      if(!eTok||tokenDistanceM(eTok,casterTokH)>1.5+1e-9)return;
      const elig=featureReactionEligible(e,'mageslayer',
        {token:eTok});
      if(!elig)return;
      createReactionOffer({kind:'mageslayer',char:e,elig,
        targetTokenId:casterTokH.id,
        trigger:{casterCharId:c.id,spellName:spell.name,
          spellLevel:spell.level},
        secret:!!opts.secret,
        triggerText:'— <b>'+esc(c.name)+'</b> conjurou <b>'
          +esc(spell.name)+'</b> colado em <b>'+esc(e.name)
          +'</b>, que pode atacá-lo com a reação (Matador de '
          +'Magos).'})})}
  if(!opts.fromRemote)emitSpellFx(c,spell,{info,isArea,isMissiles,missilePicks,
    isMulti,multiPicks,opts});
  const dice=makeDice(opts);
  // ETAPA 8: pergaminho conjura com a CD/acerto DELE (dcOverride/
  // atkOverride na magia do item); varinha e magia comum usam os
  // do conjurador.
  const dc=spell.dcOverride?spell.dcOverride:spellSaveDC(c),
    atkBonus=spell.atkOverride?spell.atkOverride:spellAtkBonus(c);
  const approval=needsDamageApproval(opts);
  const groupId=uid();
  const pendings=[],directs=[];
  const meleeSpell=spell.rangeKind==='toque'
    ||['toque chocante','infligir ferimentos','toque vampirico',
      'chicote de espinhos','lamina flamejante']
      .includes(normFxName(spell.name));
  const queueAmount=(targetToken,targetChar,amount,kind,crit,extra)=>{
    if(!(amount>0)||!targetToken)return;
    extra=extra||{};
    const rec=createPendingDamage({kind,amount,crit:!!crit,targetToken,
      targetChar,attackerChar:c,attackerToken:info.attackerToken,
      source:spell.name,dmgType:spell.dmgType,groupId,secret,
      sourceKind:'spell',melee:meleeSpell,
      attackTotal:extra.attackTotal===undefined?null:extra.attackTotal,
      shieldOffer:extra.shieldOffer||null});
    if(approval||extra.shieldOffer||rec.duelistOffer
       ||rec.cuttingOffer||rec.valorOffer)
      pendings.push(rec);
    else directs.push(rec)};
  let html=(secret?'🤫 <span class="small">(rolagem secreta — só você vê)</span><br>':'')
    +'✨ <b>'+esc(spell.name)+'</b> <span class="small">('
    +spellMetaLabel(spell)
    +(ritualCast?' · 🕯️ <b>ritual</b> (+10 min de conjuração, '
      +'sem gastar espaço)'
      :spell.level>0?' · espaço de nível '+slotLevel+' gasto'
      +(slotLevel>spell.level?' (ampliada)':'')
      :' · truque, sem gastar espaço')
    +' · CD '+dc+' · ataque mágico '+fmtMod(atkBonus)+')</span>'
    +concNote+metaNote;
  if(spell.desc)html+='<br><span class="small">'+esc(spell.desc)+'</span>';
  if(reactionKey&&!opts.reactionResolved)
    html+='<br><span class="small">↩️ Conjuração <b>manual</b> de '
      +'magia de reação (sem janela/gatilho automático).</span>';
  let result={cast:true,slotLevel,damage:0,affected:[]};
  if(isTeleport){
    const tk=info.attackerToken;
    const dest=teleportCheck&&teleportCheck.dest
      ?teleportCheck.dest:opts.destCell;
    if(tk&&dest){
      const allyId=opts.allyTokenId
        ||(normFxName(spell.name)==='porta dimensional'
          &&currentTargetToken(opts)
          &&currentTargetToken(opts).id!==tk.id
          &&tokenDistanceM(tk,currentTargetToken(opts),
            scene().metersPer||1.5)<=1.5+1e-9
          ?currentTargetToken(opts).id:null);
      const ally=allyId?scene().tokens.find(t=>t.id===allyId):null;
      tk.x=dest.x;tk.y=dest.y;invalidateVision();
      result.teleported=true;result.destCell={...dest};
      result.distM=teleportCheck?teleportCheck.distM:null;
      html+='<br>🌀 <b>'+esc(c.name)+'</b> teleportou '
        +fmtM(result.distM||0)+' para o quadrado ('+dest.x+', '+dest.y
        +') — '+econKindLabel(spellActionKind(spell))
        +' e espaço gastos.';
      if(ally){
        let placed=false;
        for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
          const cell={x:dest.x+dx,y:dest.y+dy};
          const occupied=scene().tokens.some(t=>t.id!==ally.id
            &&cell.x<t.x+(t.size||1)&&cell.x+(ally.size||1)>t.x
            &&cell.y<t.y+(t.size||1)&&cell.y+(ally.size||1)>t.y);
          if(!occupied&&cell.x>=0&&cell.y>=0){
            ally.x=cell.x;ally.y=cell.y;placed=true;break}}
        html+='<br>👥 <b>'+esc(ally.name)+'</b> foi junto'
          +(placed?' (quadrado ao lado do destino).'
            :' — sem quadrado livre ao lado; mestre posiciona.');
        result.allyTokenId=ally.id}
      selId=tk.id}
  }else if(isArea){
    const originToken=info.attackerToken;
    const area={type:spell.areaType
        ||(spellAreaRule&&spellAreaRule.shape)||'circulo',
      sizeM:spell.areaSizeM
        ||(spellAreaRule&&spellAreaRule.sizeM)||3,
      widthM:spell.areaWidthM,
      origin:originToken?tokenCenterOf(originToken):opts.areaCenter,
      center:opts.areaCenter||(originToken?tokenCenterOf(originToken):{x:0,y:0}),
      angle:opts.areaAngle||0,metersPer:scene().metersPer||1.5,
      originToken};
    let affected=areaAffected(area,actorRoleOf(opts));
    let protectedByWall=[];
    if(originToken&&!opts.force){
      const oc=tokenCenterOf(originToken);
      protectedByWall=affected.filter(t=>{const tc=tokenCenterOf(t);
        return !hasLineOfSight(oc.x,oc.y,tc.x,tc.y,scene().walls||[])});
      affected=affected.filter(t=>!protectedByWall.includes(t))}
    result.affected=affected.map(t=>t.id);
    const areaRule=spellRuleFor(spell)||{};
    const areaDuration=parseSpellDuration(spell);
    if(spell._metaExtended&&areaDuration.rounds>0)
      areaDuration.rounds=Math.min(14400,areaDuration.rounds*2);
    let persistentArea=null;
    const persistRule=spellAreaRule
      ||(areaRule.areaKind?{kind:areaRule.areaKind}:null);
    if(persistRule&&['circulo','cubo'].includes(area.type)){
      const expiryA=expiryForEffect(areaRule,originToken,originToken,
        areaDuration);
      const hookFields={};
      ['start','end','enter'].forEach(w=>{
        const h=persistRule[w];if(!h)return;
        hookFields[w+'Formula']=scaleAreaFormula(h.formula,spell,
          slotLevel,persistRule);
        hookFields[w+'Type']=h.type||'';
        hookFields[w+'SaveAttr']=h.save||'';
        hookFields[w+'Half']=!!h.half});
      if(persistRule.move){
        hookFields.moveFormula=persistRule.move.formula;
        hookFields.moveType=persistRule.move.type||''}
      persistentArea=addSpellArea(scene(),{
        kind:persistRule.kind||areaRule.areaKind||'generic',
        name:spell.name,
        icon:areaRule.icon||'✨',shape:area.type,
        x:area.center.x,y:area.center.y,
        radiusM:area.type==='circulo'?area.sizeM:0,
        sizeM:area.type==='cubo'?area.sizeM:0,
        casterCharId:c.id,casterName:c.name,sourceSpell:spell.name,
        concentration:!!spell.concentration,
        durationLabel:areaDuration.label,...expiryA,
        difficult:!!persistRule.difficult,
        obscure:persistRule.obscure||'',
        dc,slotLevel,
        followTokenId:persistRule.followCaster&&originToken
          ?originToken.id:null,
        excludeCaster:!!persistRule.excludeCaster,
        ...hookFields,
        note:areaRule.note||spell.desc||''});
      result.areaId=persistentArea.id;
      // Espelho na ficha do conjurador: visível, com botão de encerrar.
      applyActiveEffect(c,originToken,{
        key:normFxName(spell.name).replace(/[^a-z0-9]+/g,'-')+'-area',
        name:spell.name+' (área)',icon:areaRule.icon||'✨',
        sourceSpell:spell.name,casterCharId:c.id,casterName:c.name,
        concentration:!!spell.concentration,slotLevel,
        durationLabel:areaDuration.label,
        durationRounds:areaDuration.rounds,...expiryA,
        sceneId:scene().id,areaId:persistentArea.id,
        note:areaRule.note||''},opts);
      html+='<br>'+(areaRule.icon||'✨')+' <b>Área persistente</b> de '
        +esc(spell.name)+' desenhada no mapa ('
        +(area.type==='circulo'?'raio ':'lado ')
        +fmtM(area.sizeM)+', duração '+esc(areaDuration.label)
        +(spell.concentration?', concentração de '+esc(c.name):'')
        +'). '+esc(areaRule.note||'')}
    const noCastDamage=spellAreaRule&&spellAreaRule.castDamage===false;
    const dmg=(noCastDamage
      ||(spell.effect==='utilidade'&&!spell.dmgFormula))
      ?{total:0,text:''}
      :spellDamageRoll(c,spell,slotLevel,dice,false);
    result.damage=dmg.total;
    html+='<br>🎯 Área: '+AREA_LABELS[area.type]+' '+fmtM(area.sizeM)
      +(info.distanceM!==null?' · centro a '+fmtM(info.distanceM):'')
      +(dmg.text?'<br>'+(spell.effect==='cura'?'💚 Cura':'🩸 Dano')
        +' (rolado uma vez): '+dmg.text+' = <b>'+dmg.total+'</b>'
        +(spell.dmgType?' '+esc(spell.dmgType):''):'');
    if(!affected.length)html+='<br>Nenhum token dentro da área.';
    let sleepHandled=false;
    if(areaRule.sleep&&affected.length){
      sleepHandled=true;
      const isSono=normFxName(spell.name)==='sono';
      const formula=isSono?'5d8':'6d10';
      const poolRoll=rollDiceFormula(formula,{dieFn:dice.die});
      let pool=poolRoll.total;
      if(isSono&&slotLevel>spell.level){
        const extra=rollDiceFormula('2d8',
          {times:slotLevel-spell.level,dieFn:dice.die});
        pool+=extra.total}
      result.damage=0;result.sleepPool=pool;
      html+='<br>'+(areaRule.icon||'😴')+' <b>'+esc(spell.name)
        +'</b>: total de <b>'+pool+' PV</b> ('+poolRoll.text
        +(isSono&&slotLevel>spell.level?' + espaço ampliado':'')
        +'), começando por quem tem menos PV atual.';
      const ordered=[...affected].sort((a,b)=>(a.hp||0)-(b.hp||0));
      let remaining=pool;
      ordered.forEach(t=>{
        const tc=charOfToken(t),hpNow=Math.max(0,t.hp||0);
        // NPC/monstro: mostra a faixa, não o PV atual exato.
        const hpShown=isNpcSide(tc,t)?hpBandLabel(tc,t):hpNow+' PV';
        if(hpNow<=remaining){
          remaining-=hpNow;
          html+='<br>• <b>'+esc(tc?tc.name:t.name)+'</b> ('+hpShown
            +') — '+(isSono?'😴 <b>dormiu</b> (inconsciente)'
              :'🙈 <b>cego</b>')+'. Restam '+remaining+' PV do total.';
          html+=applySpellEffectToTarget(c,spell,slotLevel,tc,t,opts,dice)}
        else html+='<br>• <b>'+esc(tc?tc.name:t.name)+'</b> ('+hpShown
          +') — não coube no total restante ('+remaining
          +' PV), sem efeito.'})}
    let metaSaveUsed=false;
    // 🛡️ Esculpir Magias (etapa4 rodada 2): o mago de Evocação
    // protege 1 + nível da magia aliados na área — sucesso
    // automático e NENHUM dano neles.
    let sculptLeft=(subclassKeyOf(c)==='evocacao'
      &&clsLv(c,'mago',2)&&spell.school==='Evocação')
      ?1+Math.max(spell.level,slotLevel||0):0;
    if(!sleepHandled)affected.forEach(t=>{
      const tc=charOfToken(t);
      const selfNote=originToken&&t.id===originToken.id?' ⚠️ <b>(o próprio conjurador!)</b>'
        :(tc&&tc.kind==='player'?' ⚠️ <b>(aliado!)</b>':'');
      html+='<br>• <b>'+esc(tc?tc.name:t.name)+'</b>'+selfNote;
      if(noCastDamage){
        const blindArea=persistentArea&&areaObscureKind(persistentArea)
          &&tokenBlindedByArea(t);
        if(blindArea)html+=' — 🙈 <b>cego dentro da área</b> '
          +'(não enxerga para fora nem quem está fora o enxerga; '
          +'sai da área e volta a enxergar)';
        if(spellAreaRule.castSaveCondition){
          const msA=Object.assign({},(meta&&metaActive?{autoPass:
            meta.key==='cuidadosa'&&!!tc&&tc.kind==='player',
            dis:meta.key==='elevada'&&!metaSaveUsed}:null)||{},
            {vsCondition:(spellRuleFor(spell)||{}).condition
              ||spell.applyCondition||null});
          if(msA.dis)metaSaveUsed=true;
          etapa4SaveMeta(c,tc,t,msA);
          msA.dc=dc; // ETAPA 6: CD p/ a Resistência Lendária
          const sr=saveRollForTarget(tc,t,spell.saveAttr,dice,msA);
          const passed=sr.forcedPass
            ||(!sr.autoFail&&sr.roll.total>=dc);
          if(tc)recordSaveRoll(tc,{attr:spell.saveAttr,
            total:sr.roll.total,dc,passed,source:spell.name});
          html+=saveLineHtml(spell.saveAttr,sr,dc,passed,0,false,0);
          if(!passed&&(spellRuleFor(spell)||spell.applyCondition))
            html+=applySpellEffectToTarget(c,spell,slotLevel,tc,t,opts,dice);
          else if(!passed&&normFxName(spell.name)==='zona da verdade')
            html+=' — <b>não consegue mentir</b> enquanto estiver na área.'}
        else if(persistentArea&&!blindArea)
          html+=' — dentro da área de '+esc(spell.name)+'.'}
      else if(spell.effect==='resistencia'){
        // 🛡️ Esculpir Magias: aliado protegido nem rola.
        if(sculptLeft>0&&tc&&tc.id!==c.id
           &&(tc.kind==='player'||tc.companionOf)){
          sculptLeft--;
          html+=' — 🛡️ <b>Esculpir Magias</b>: o mago molda a '
            +'explosão ao redor dele — sucesso automático, '
            +'<b>sem dano</b>.';
          return}
        const msA=Object.assign({},(meta&&metaActive?{autoPass:
          meta.key==='cuidadosa'&&!!tc&&tc.kind==='player',
          dis:meta.key==='elevada'&&!metaSaveUsed}:null)||{},
          {vsCondition:(spellRuleFor(spell)||{}).condition
            ||spell.applyCondition||null});
        if(msA.dis)metaSaveUsed=true;
        etapa4SaveMeta(c,tc,t,msA);
        msA.dc=dc; // ETAPA 6: CD p/ a Resistência Lendária
        const sr=saveRollForTarget(tc,t,spell.saveAttr,dice,msA);
        const passed=sr.forcedPass
          ||(!sr.autoFail&&sr.roll.total>=dc);
        let amount=passed?(spell.halfOnSave?Math.floor(dmg.total/2):0)
          :dmg.total;
        // 🌀 Evasão (etapa2) + registro p/ Indomável.
        const evA=tc?evasionAdjust(tc,spell.saveAttr,passed,amount)
          :null;
        if(evA)amount=evA.amount;
        // 🔥 Truque Potente (etapa4 rodada 2): quem PASSA na
        // resistência contra um TRUQUE do evocador ainda sofre
        // metade do dano (Evasão continua anulando).
        if(passed&&amount===0&&dmg.total>0&&spell.level===0
           &&subclassKeyOf(c)==='evocacao'&&clsLv(c,'mago',6)
           &&!(tc&&hasEvasion(tc))){
          amount=Math.floor(dmg.total/2);
          html+='<br>🔥 <b>Truque Potente</b>: mesmo passando '
            +'na resistência, o truque queima pela metade ('+amount+').'}
        if(tc)recordSaveRoll(tc,{attr:spell.saveAttr,
          total:sr.roll.total,dc,passed,source:spell.name});
        html+=saveLineHtml(spell.saveAttr,sr,dc,passed,amount,
          spell.halfOnSave,dmg.total);
        if(evA&&evA.note)html+='<br>'+evA.note;
        if(!passed&&(spellRuleFor(spell)||spell.applyCondition))
          html+=applySpellEffectToTarget(c,spell,slotLevel,tc,t,opts,dice);
        if(!passed&&(spellRuleFor(spell)||{}).pushM&&originToken)
          html+=pushToken(t,originToken,spellRuleFor(spell).pushM,opts);
        queueAmount(t,tc,amount,'damage',false)}
      else if(spell.effect==='cura'){
        html+=' — cura <b>'+dmg.total+'</b>';
        queueAmount(t,tc,dmg.total,'heal',false)}
      else if(dmg.total>0){html+=' — sofre <b>'+dmg.total+'</b>';
        queueAmount(t,tc,dmg.total,'damage',false)}
      else if(persistentArea)
        html+=' — dentro da área de '+esc(spell.name)+'.'});
    if(protectedByWall.length)
      html+='<br><span class="small">🧱 Fora por linha de visão (parede/porta fechada): '
        +protectedByWall.map(t=>esc(t.name)).join(', ')+'</span>';
  }else if(isMissiles){
    // Cada dardo: 1d4+1 de força, acerto automático, no alvo escolhido.
    const perTarget={};let totalDmg=0;const dartLines=[];
    missilePicks.forEach((id,i)=>{
      const t=scene().tokens.find(x=>x.id===id);if(!t)return;
      const tc=charOfToken(t);
      const amount=dice.die(4)+1;totalDmg+=amount;
      dartLines.push('✨ Dardo '+(i+1)+' em <b>'
        +esc(tc?tc.name:t.name)+'</b>: 1d4+1 = <b>'+amount+'</b> '
        +esc(spell.dmgType||'força')+' (acerto automático)');
      if(!perTarget[id])perTarget[id]={t,tc,amount:0,darts:0};
      perTarget[id].amount+=amount;perTarget[id].darts++});
    result.damage=totalDmg;result.missileTargets=missilePicks;
    result.darts=Object.values(perTarget)
      .map(x=>({targetTokenId:x.t.id,amount:x.amount,darts:x.darts}));
    html+='<br>'+dartLines.join('<br>')
      +'<br>🩸 Total: <b>'+totalDmg+'</b> '+esc(spell.dmgType||'força');
    Object.values(perTarget).forEach(x=>{
      const offer=shieldOfferFor(x.tc,x.t,null,true);
      if(offer)html+='<br>🛡️ <b>'+esc(x.tc.name)
        +'</b> pode reagir com <b>Escudo Arcano</b> e bloquear os dardos:';
      queueAmount(x.t,x.tc,x.amount,'damage',false,
        {shieldOffer:offer})});
  }else if(isBeams){
    // 🔆 RAJADA MÍSTICA DISTRIBUÍDA (correção final 2): cada
    // feixe tem ataque e dano PRÓPRIOS contra o alvo escolhido
    // pra ele na mira. Invocações valem POR FEIXE: Agonizante
    // soma CAR em cada dano (dentro de spellDamageRoll),
    // Repulsora empurra 3 m por acerto; Garra de Hadar puxa
    // 3 m 1×/turno; Lança da Letargia corta 3 m 1× se acertar.
    result.beamTargets=beamPicks;
    const invsB=(c.choices||{}).invocations||[];
    html+='<br>🔆 <b>'+beamPicks.length+' feixe(s)</b> distribuídos'
      +(invsB.includes('rajada-agonizante')
        ?' <span class="small">(Rajada Agonizante: +CAR em cada feixe)</span>':'');
    let pulledB=false,totalB=0,anyHitB=false;
    const shieldOfferedB=new Set(),hitTargetsB=[];
    beamPicks.forEach((id,b)=>{
      const t=scene().tokens.find(x=>x.id===id);if(!t)return;
      const tc=charOfToken(t),tName=tc?tc.name:t.name;
      const distB=info.attackerToken
        ?tokenDistanceM(info.attackerToken,t,scene().metersPer||1.5):null;
      let modeB=opts.mode||rollModeFor(c,ev);
      const darkB=darknessAttackFactors(info.attackerToken,t,c,tc);
      const extraB={adv:[...darkB.adv],dis:[...darkB.dis]};
      if(tc&&effectsOfChar(tc).some(e=>e.attackersDisadvantage)
          &&!sightTraitsOf(c).blindsight)
        extraB.dis.push('alvo borrado (Borrar)');
      if(tc&&effectsOfChar(tc).some(e=>e.attackAdvantage))
        extraB.adv.push('alvo brilhando (Fogo das Fadas)');
      modeB=attackModeFromConditions(charConds(c),tokenConds(t),
        distB,modeB,c.exhaustion,extraB).mode;
      const rollB=dice.d20(modeB,atkBonus);
      const blessB=blessRollBonus(charConds(c),dice.die);
      if(blessB.value)rollB.total+=blessB.value;
      if(b===0){const inspB=consumeBardicInspiration(c,dice.die);
        if(inspB.value)rollB.total+=inspB.value}
      const caB=tc?effectiveAcForChar(tc):effectiveAcForToken(t);
      const hitB=caB===null?null
        :(rollB.crit?true:rollB.fail?false:rollB.total>=caB);
      html+='<br>🔆 Feixe '+(b+1)+' em <b>'+esc(tName)+'</b>: d20 ['
        +rollB.rolls.join(', ')+'] → '+rollB.pick+' '
        +fmtMod(atkBonus)+'= <b>'+rollB.total+'</b>'
        +(rollB.crit?' 🌟 CRÍTICO!':rollB.fail?' 💀 falha crítica':'')
        +(caB!==null?' vs CA '+caB+': '
          +(hitB?'✅ ACERTOU':'❌ errou'):'');
      if(b===0){result.hit=hitB;result.crit=rollB.crit;
        result.total=rollB.total}
      if(hitB){anyHitB=true;
        if(!hitTargetsB.includes(t))hitTargetsB.push(t);
        const dmgB=spellDamageRoll(c,spell,slotLevel,dice,rollB.crit);
        totalB+=dmgB.total;
        html+=' · 🩸 '+dmgB.text+' = <b>'+dmgB.total+'</b> de dano '
          +'de força'
          +(rollB.crit?' <span class="small">(dados dobrados)</span>':'');
        const offerB=(tc&&!shieldOfferedB.has(t.id))
          ?shieldOfferFor(tc,t,rollB.total,false,rollB.crit):null;
        if(offerB){shieldOfferedB.add(t.id);
          html+='<br>🛡️ <b>'+esc(tc.name)+'</b> pode reagir com '
            +'<b>Escudo Arcano</b> (+5 CA):'}
        queueAmount(t,tc,dmgB.total,'damage',rollB.crit,
          {attackTotal:rollB.total,shieldOffer:offerB});
        if(info.attackerToken){
          if(invsB.includes('rajada-repulsora'))
            html+=pushToken(t,info.attackerToken,3,opts);
          if(invsB.includes('garra-hadar')&&!pulledB){pulledB=true;
            html+=pushToken(t,info.attackerToken,-3,opts)}}}});
    result.damage=totalB;
    if(anyHitB&&invsB.includes('lanca-letargia'))
      hitTargetsB.forEach(t=>{const tc=charOfToken(t);
        if(tc){applySpeedCut(tc,3,{onTurnOfCharId:c.id,skip:0});
          html+='<br>🐌 <b>Lança da Letargia</b>: deslocamento de '
            +esc(tc.name)+' −3 m até o próximo turno de '
            +esc(c.name)+'.'}});
  }else if(isMulti){
    result.multiTargets=multiPicks;
    const dmg=((spell.effect==='utilidade'&&!spell.dmgFormula)
      ||spell.effect==='ataque')
      ?{total:0,text:''}:spellDamageRoll(c,spell,slotLevel,dice,false);
    result.damage=dmg.total;
    html+='<br>🎯 Alvos ('+multiPicks.length+'): '
      +multiPicks.map(id=>{const t=scene().tokens.find(x=>x.id===id);
        const tc=t?charOfToken(t):null;
        return '<b>'+esc(tc?tc.name:(t?t.name:'?'))+'</b>'}).join(', ')
      +(dmg.text?'<br>'+(spell.effect==='cura'?'💚 Cura':'🩸 Dano')
        +': '+dmg.text+' = <b>'+dmg.total+'</b>'
        +(spell.dmgType?' '+esc(spell.dmgType):''):'');
    multiPicks.forEach((id,mi)=>{
      const t=scene().tokens.find(x=>x.id===id);if(!t)return;
      const tc=charOfToken(t),tName=tc?tc.name:t.name;
      if(spell.effect==='resistencia'){
        const msM=Object.assign({},(meta&&metaActive?{autoPass:
          meta.key==='cuidadosa'&&!!tc&&tc.kind==='player',
          dis:meta.key==='elevada'&&mi===0}:null)||{},
          {vsCondition:(spellRuleFor(spell)||{}).condition
            ||spell.applyCondition||null});
        etapa4SaveMeta(c,tc,t,msM);
        const sr=saveRollForTarget(tc,t,spell.saveAttr,dice,msM);
        const passed=sr.forcedPass
          ||(!sr.autoFail&&sr.roll.total>=dc);
        let amount=passed?(spell.halfOnSave?Math.floor(dmg.total/2):0)
          :dmg.total;
        // 🌀 Evasão (etapa2) + registro p/ Indomável.
        const evM=tc?evasionAdjust(tc,spell.saveAttr,passed,amount)
          :null;
        if(evM)amount=evM.amount;
        if(tc)recordSaveRoll(tc,{attr:spell.saveAttr,
          total:sr.roll.total,dc,passed,source:spell.name});
        html+='<br>• <b>'+esc(tName)+'</b>'
          +saveLineHtml(spell.saveAttr,sr,dc,passed,amount,
            spell.halfOnSave,dmg.total)
          +(evM&&evM.note?'<br>'+evM.note:'');
        if(!passed&&(spellRuleFor(spell)||spell.applyCondition))
          html+=applySpellEffectToTarget(c,spell,slotLevel,tc,t,opts,dice);
        queueAmount(t,tc,amount,'damage',false)}
      else if(spell.effect==='ataque'){
        // 🔮 Duplicada (anim13): ataque mágico separado por alvo
        // (o ramo multi antes só tratava save/cura/dano direto).
        const tcaM=tc?effectiveAcForChar(tc):effectiveAcForToken(t);
        const darkM=darknessAttackFactors(info.attackerToken,t,c,tc);
        const extraM={adv:[...darkM.adv],dis:[...darkM.dis]};
        if(tc&&effectsOfChar(tc).some(e=>e.attackersDisadvantage)
            &&!sightTraitsOf(c).blindsight)
          extraM.dis.push('alvo borrado (Borrar)');
        if(tc&&effectsOfChar(tc).some(e=>e.attackAdvantage))
          extraM.adv.push('alvo brilhando (Fogo das Fadas)');
        const modeM=attackModeFromConditions(charConds(c),
          tokenConds(t),null,opts.mode||rollModeFor(c,ev),
          c.exhaustion,extraM).mode;
        const rollM=dice.d20(modeM,atkBonus);
        if(rollM.pick>=critThresholdFor(c)&&rollM.pick>1)rollM.crit=true;
        const blessM=blessRollBonus(charConds(c),dice.die);
        if(blessM.value)rollM.total+=blessM.value;
        const inspM=consumeBardicInspiration(c,dice.die);
        if(inspM.value)rollM.total+=inspM.value;
        const hitM=tcaM===null?null
          :(rollM.crit?true:rollM.fail?false:rollM.total>=tcaM);
        html+='<br>• <b>'+esc(tName)+'</b> — 🎯 ataque mágico: d20 ['
          +rollM.rolls.join(', ')+'] → '+rollM.pick+' '
          +fmtMod(atkBonus)+' = <b>'+rollM.total+'</b>'
          +(tcaM!==null?' vs CA '+tcaM+': '
            +(hitM?'✅ <b>ACERTOU!</b>':'❌ <b>ERROU</b>'):'');
        if(hitM){const dmgM=spellDamageRoll(c,spell,slotLevel,dice,
            rollM.crit);
          result.damage+=dmgM.total;
          html+=' · 🩸 '+dmgM.text+' = <b>'+dmgM.total+'</b>'
            +(spell.dmgType?' '+esc(spell.dmgType):'');
          queueAmount(t,tc,dmgM.total,'damage',rollM.crit,
            {attackTotal:rollM.total})}}
      else if(spell.effect==='cura'){
        html+='<br>• <b>'+esc(tName)+'</b> — cura <b>'+dmg.total+'</b>';
        queueAmount(t,tc,dmg.total,'heal',false)}
      else if(spell.effect==='dano'&&dmg.total>0){
        html+='<br>• <b>'+esc(tName)+'</b> — sofre <b>'+dmg.total+'</b>';
        queueAmount(t,tc,dmg.total,'damage',false)}
      else{
        if(spell.name==='Luz'||spell.name==='Chama Contínua'){
          t.lightBrightM=6;t.lightDimM=6;t.lightKind='luz';t.lightOn=true;
          invalidateVision();
          html+='<br>• 🔦 <b>'+esc(tName)+'</b> agora emite luz clara 6 m + penumbra 6 m.'}
        const fxNote=applySpellEffectToTarget(c,spell,slotLevel,tc,t,
          opts,dice);
        html+=fxNote||'<br>• <b>'+esc(tName)
          +'</b> — efeito aplicado (mestre conduz).'}});
  }else{
    const targetToken=info.targetToken,targetChar=info.targetChar;
    const distNote=targetToken&&info.distanceM!==null
      ?'<br><span class="small">Alvo: <b>'
        +esc(targetChar?targetChar.name:targetToken.name)+'</b> a '
        +fmtM(info.distanceM)+' · alcance '+spellRangeLabel(spell)+'</span>'
      :'<br><span class="small">(sem alvo marcado 🎯 — conjurada sem checagem de alcance)</span>';
    html+=distNote;
    if(spell.effect==='ataque'&&spell.name==='Rajada Mística'){
      // RAJADA MÍSTICA por feixes (regra oficial): 1 feixe, +1 nos
      // níveis 5/11/17 do PERSONAGEM; ataque separado por feixe,
      // todos no alvo marcado 🎯. Rajada Agonizante soma CAR em
      // CADA feixe (spellDamageRoll já soma 1× por chamada);
      // Repulsora empurra 3 m por acerto; Garra de Hadar puxa 3 m
      // 1×/turno; Lança da Letargia corta 3 m até o próximo turno
      // do bruxo; Lança Sobrenatural já valeu no alcance (90 m).
      const invsEB=(c.choices||{}).invocations||[];
      const beams=1+(c.level>=5?1:0)+(c.level>=11?1:0)+(c.level>=17?1:0);
      let modeEB=opts.mode||rollModeFor(c,ev);
      const darkEB=darknessAttackFactors(info.attackerToken,targetToken,
        c,targetChar);
      const extraEB={adv:[...darkEB.adv],dis:[...darkEB.dis]};
      if(targetChar&&effectsOfChar(targetChar)
          .some(e=>e.attackersDisadvantage)
          &&!sightTraitsOf(c).blindsight)
        extraEB.dis.push('alvo borrado (Borrar)');
      if(targetChar&&effectsOfChar(targetChar)
          .some(e=>e.attackAdvantage))
        extraEB.adv.push('alvo brilhando (Fogo das Fadas)');
      const modeInfoEB=attackModeFromConditions(charConds(c),
        targetToken?tokenConds(targetToken):[],info.distanceM,modeEB,
        c.exhaustion,extraEB);
      modeEB=modeInfoEB.mode;
      if(!opts.fromRemote){const insp=consumeArmedInspiration(c,modeEB);
        modeEB=insp.mode;
        if(insp.used)syncCharPatch(c,{inspirationArmed:false})}
      const targetCAEB=targetChar?effectiveAcForChar(targetChar)
        :(targetToken?effectiveAcForToken(targetToken):null);
      html+='<br>✨ <b>'+beams+' feixe'+(beams>1?'s':'')+'</b>'
        +(invsEB.includes('rajada-agonizante')
          ?' <span class="small">(Rajada Agonizante: +CAR em cada feixe)</span>':'')
        +(modeInfoEB.note?'<br><span class="small">🎲 '
          +esc(modeInfoEB.note)+'</span>':'');
      let pulledEB=false,totalEB=0,hitsEB=0;
      for(let b=0;b<beams;b++){
        const roll=dice.d20(modeEB,atkBonus);
        const blessEB=blessRollBonus(charConds(c),dice.die);
        if(blessEB.value)roll.total+=blessEB.value;
        if(b===0){const inspEB=consumeBardicInspiration(c,dice.die);
          if(inspEB.value)roll.total+=inspEB.value}
        const hit=targetCAEB===null?null
          :(roll.crit?true:roll.fail?false:roll.total>=targetCAEB);
        html+='<br>🎯 Feixe '+(b+1)+': d20 ['+roll.rolls.join(', ')
          +'] → '+roll.pick+' '+fmtMod(atkBonus)+'= <b>'+roll.total+'</b>'
          +(roll.crit?' 🌟 CRÍTICO!':roll.fail?' 💀 falha crítica':'')
          +(targetCAEB!==null?' vs CA '+targetCAEB+': '
            +(hit?'✅ ACERTOU':'❌ errou'):'');
        if(b===0){result.hit=hit;result.crit=roll.crit;
          result.total=roll.total}
        if(hit){hitsEB++;
          const dmg=spellDamageRoll(c,spell,slotLevel,dice,roll.crit);
          totalEB+=dmg.total;
          html+='<br>🩸 Feixe '+(b+1)+': '+dmg.text+' = <b>'
            +dmg.total+'</b> de dano de força'
            +(roll.crit?' <span class="small">(dados dobrados)</span>':'');
          const offerEB=b===0?shieldOfferFor(targetChar,targetToken,
            roll.total,false,roll.crit):null;
          if(offerEB)html+='<br>🛡️ <b>'+esc(targetChar.name)
            +'</b> pode reagir com <b>Escudo Arcano</b> (+5 CA):';
          queueAmount(targetToken,targetChar,dmg.total,'damage',
            roll.crit,{attackTotal:roll.total,shieldOffer:offerEB});
          if(targetToken&&info.attackerToken){
            if(invsEB.includes('rajada-repulsora'))
              html+=pushToken(targetToken,info.attackerToken,3,opts);
            if(invsEB.includes('garra-hadar')&&!pulledEB){pulledEB=true;
              html+=pushToken(targetToken,info.attackerToken,-3,opts)}}}}
      result.damage=totalEB;
      if(hitsEB&&targetChar&&invsEB.includes('lanca-letargia')){
        applySpeedCut(targetChar,3,{onTurnOfCharId:c.id,skip:0});
        html+='<br>🐌 <b>Lança da Letargia</b>: deslocamento de '
          +esc(targetChar.name)+' −3 m até o próximo turno de '
          +esc(c.name)+'.'}}
    else if(spell.effect==='ataque'){
      let mode=opts.mode||rollModeFor(c,ev);
      const darkF=darknessAttackFactors(info.attackerToken,targetToken,
        c,targetChar);
      const extraF={adv:[...darkF.adv],dis:[...darkF.dis]};
      if(targetChar&&effectsOfChar(targetChar)
          .some(e=>e.attackersDisadvantage)
          &&!sightTraitsOf(c).blindsight)
        extraF.dis.push('alvo borrado (Borrar)');
      if(targetChar&&effectsOfChar(targetChar)
          .some(e=>e.attackAdvantage))
        extraF.adv.push('alvo brilhando (Fogo das Fadas)');
      const modeInfo=attackModeFromConditions(charConds(c),
        targetToken?tokenConds(targetToken):[],info.distanceM,mode,
        c.exhaustion,extraF);
      mode=modeInfo.mode;
      if(!opts.fromRemote){const insp=consumeArmedInspiration(c,mode);
        mode=insp.mode;if(insp.used)syncCharPatch(c,{inspirationArmed:false})}
      const roll=dice.d20(mode,atkBonus);
      const blessSp=blessRollBonus(charConds(c),dice.die);
      if(blessSp.value)roll.total+=blessSp.value;
      const inspSp=consumeBardicInspiration(c,dice.die);
      if(inspSp.value)roll.total+=inspSp.value;
      const targetCA=targetChar?effectiveAcForChar(targetChar)
        :(targetToken?effectiveAcForToken(targetToken):null);
      const hit=targetCA===null?null
        :(roll.crit?true:roll.fail?false:roll.total>=targetCA);
      html+='<br>🎯 Ataque mágico: d20 ['+roll.rolls.join(', ')+'] → '
        +roll.pick+' '+fmtMod(atkBonus).replace('+','+ ').replace('−','− ')
        +' = <span class="big '+(roll.crit?'crit':roll.fail?'fail':'')+'">'
        +roll.total+'</span>'
        +(roll.crit?' 🌟 <b>CRÍTICO!</b>':roll.fail?' 💀 <b>FALHA CRÍTICA!</b>':'')
        +(targetCA!==null?'<br>Contra CA '+targetCA+': '
          +(hit?'✅ <b>ACERTOU!</b>':'❌ <b>ERROU</b>'):'')
        +(modeInfo.note?'<br><span class="small">🎲 '+esc(modeInfo.note)+'</span>':'');
      result.hit=hit;result.crit=roll.crit;result.total=roll.total;
      if(hit!==false){const dmg=spellDamageRoll(c,spell,slotLevel,dice,roll.crit);
        result.damage=dmg.total;
        html+='<br>🩸 Dano: '+dmg.text+' = <b>'+dmg.total+'</b>'
          +(spell.dmgType?' '+esc(spell.dmgType):'')
          +(roll.crit?' <span class="small">(dados dobrados no crítico)</span>':'');
        if(hit){
          // Absorver Elementos: extra no próximo acerto corpo a corpo.
          const absorbFx=meleeSpell?effectsOfChar(c).find(e=>
            e.key==='absorver-elementos'&&e.extraDmgFormula):null;
          if(absorbFx){
            const r=rollDiceFormula(absorbFx.extraDmgFormula,
              {crit:roll.crit,dieFn:dice.die});
            dmg.total+=Math.max(0,r.total);result.damage=dmg.total;
            html+='<br>🌀 <b>Absorver Elementos</b>: +<b>'+r.total
              +'</b> '+esc(absorbFx.extraDmgType||'')
              +' de dano extra (consumido) — total <b>'
              +dmg.total+'</b>.';
            absorbFx.extraDmgFormula=''}
          const offer=shieldOfferFor(targetChar,targetToken,
            roll.total,false,roll.crit);
          if(offer)html+='<br>🛡️ <b>'+esc(targetChar.name)
            +'</b> pode reagir com <b>Escudo Arcano</b> (+5 CA):';
          queueAmount(targetToken,targetChar,dmg.total,'damage',
            roll.crit,{attackTotal:roll.total,shieldOffer:offer});
          if(normFxName(spell.name)==='toque vampirico'
             &&info.attackerToken){
            const cura=Math.floor(dmg.total/2);
            html+='<br>🧛 <b>'+esc(c.name)+'</b> recupera <b>'+cura
              +'</b> PV (metade do dano).';
            queueAmount(info.attackerToken,c,cura,'heal',false)}
          if(spellRuleFor(spell))
            html+=applySpellEffectToTarget(c,spell,slotLevel,
              targetChar,targetToken,opts,dice)}}}
    else if(spell.effect==='resistencia'){
      const dmg=spellDamageRoll(c,spell,slotLevel,dice,false);
      result.damage=dmg.total;
      html+='<br>🩸 Dano: '+dmg.text+' = <b>'+dmg.total+'</b>'
        +(spell.dmgType?' '+esc(spell.dmgType):'');
      if(targetToken){
        const msS=Object.assign({},(meta&&metaActive?{autoPass:
          meta.key==='cuidadosa'
          &&!!targetChar&&targetChar.kind==='player',
          dis:meta.key==='elevada'}:null)||{},
          {vsCondition:(spellRuleFor(spell)||{}).condition
            ||spell.applyCondition||null});
        etapa4SaveMeta(c,targetChar,targetToken,msS);
        const sr=saveRollForTarget(targetChar,targetToken,
          spell.saveAttr,dice,msS);
        const passed=sr.forcedPass
          ||(!sr.autoFail&&sr.roll.total>=dc);
        let amount=passed?(spell.halfOnSave?Math.floor(dmg.total/2):0):dmg.total;
        // 🌀 Evasão (etapa2) + registro p/ Indomável.
        const evS=targetChar?evasionAdjust(targetChar,spell.saveAttr,
          passed,amount):null;
        if(evS)amount=evS.amount;
        if(targetChar)recordSaveRoll(targetChar,
          {attr:spell.saveAttr,total:sr.roll.total,dc,passed,
           source:spell.name});
        html+='<br>🛡️ <b>'
          +esc(targetChar?targetChar.name:targetToken.name)+'</b>'
          +saveLineHtml(spell.saveAttr,sr,dc,passed,amount,
            spell.halfOnSave,dmg.total)
          +(evS&&evS.note?'<br>'+evS.note:'');
        if(!passed&&(spellRuleFor(spell)||spell.applyCondition))
          html+=applySpellEffectToTarget(c,spell,slotLevel,
            targetChar,targetToken,opts,dice);
        result.savePassed=passed;result.saveTotal=sr.roll.total;
        if(!passed&&(spellRuleFor(spell)||{}).pushM&&info.attackerToken)
          html+=pushToken(targetToken,info.attackerToken,
            spellRuleFor(spell).pushM,opts);
        const pw=(spellRuleFor(spell)||{}).powerWord;
        if(pw==='harm'&&amount>0){
          const hpNow=targetChar?targetChar.hp:targetToken.hp;
          if(amount>=hpNow){amount=Math.max(0,hpNow-1);
            html+='<br>💥 <b>Dano</b> não mata: deixa <b>'+esc(
              targetChar?targetChar.name:targetToken.name)
              +'</b> com 1 PV e reduz o PV máximo dele (mestre ajusta).'}}
        if(pw==='disintegrate'&&amount>0){
          const hpNow=targetChar?targetChar.hp:targetToken.hp;
          if(amount>=hpNow)html+='<br>☄️ <b>'
            +esc(targetChar?targetChar.name:targetToken.name)
            +'</b> cai a 0 PV e <b>vira pó</b> (só Ressurreição '
            +'Verdadeira ou Desejo traz de volta).'}
        queueAmount(targetToken,targetChar,amount,'damage',false)}}
    else if(spell.effect==='dano'){
      const dmg=spellDamageRoll(c,spell,slotLevel,dice,false);
      result.damage=dmg.total;
      html+='<br>🩸 Dano: '+dmg.text+' = <b>'+dmg.total+'</b>'
        +(spell.dmgType?' '+esc(spell.dmgType):'');
      if(targetToken)queueAmount(targetToken,targetChar,dmg.total,'damage',false)}
    else if(spell.effect==='cura'){
      const heal=spellDamageRoll(c,spell,slotLevel,dice,false);
      result.damage=heal.total;
      const healToken=targetToken||info.attackerToken;
      const healChar=targetChar||(healToken?c:null);
      html+='<br>💚 Cura: '+heal.text+' = <b>'+heal.total+'</b>'
        +(healToken?' em <b>'+esc(healChar?healChar.name:healToken.name)+'</b>'
          +(!targetToken?' <span class="small">(sem alvo: no próprio conjurador)</span>':''):'');
      if(healToken)queueAmount(healToken,healChar,heal.total,'heal',false);
      if((spellRuleFor(spell)||{}).powerWord==='healCleanse'&&healToken)
        html+=applyPowerWord(c,spell,spellRuleFor(spell),healChar,
          healToken,opts);
      if(spellRuleFor(spell)&&healToken
         &&!parseSpellDuration(spell).instant)
        html+=applySpellEffectToTarget(c,spell,slotLevel,healChar,
          healToken,opts,dice)}
    else{ // utilidade: efeito persistente de verdade ou especial
      const utilToken=targetToken||info.attackerToken;
      const uc=utilToken?charOfToken(utilToken):c;
      const spellKey=normFxName(spell.name);
      if((spell.name==='Luz'||spell.name==='Chama Contínua'
          ||spell.name==='Luz do Dia')&&utilToken){
        const raio=spell.name==='Luz do Dia'?18:6;
        utilToken.lightBrightM=raio;utilToken.lightDimM=raio;
        utilToken.lightKind='luz';utilToken.lightOn=true;invalidateVision();
        html+='<br>🔦 <b>'+esc(utilToken.name)+'</b> agora emite luz clara '
          +raio+' m + penumbra '+raio+' m.';
        if(spell.name==='Luz do Dia'){
          const antes=(scene().spellAreas||[]).length;
          scene().spellAreas=(scene().spellAreas||[]).filter(a=>
            !(areaObscureKind(a)==='darkness'
              &&(a.slotLevel||0)<=slotLevel));
          if(scene().spellAreas.length<antes)
            html+='<br>☀️ Escuridão mágica de nível menor dissipada.'}}
      if(spellKey==='dissipar magia'&&uc){
        const targetsFx=[...effectsOfChar(uc)];
        if(!targetsFx.length)
          html+='<br>✨ Nenhum efeito de magia ativo em <b>'
            +esc(uc.name)+'</b> para dissipar.';
        targetsFx.forEach(e=>{
          const lvl=e.slotLevel||0;
          if(lvl<=Math.max(3,slotLevel)){
            endActiveEffect(e,'dissipado',{silent:true});
            html+='<br>✨ <b>'+esc(e.name)+'</b> em <b>'+esc(uc.name)
              +'</b> dissipado (nível '+lvl+').'}
          else{const check=dice.d20('normal',
              charProfBonus(c)+castingMod(c));
            const okCheck=check.total>=10+lvl;
            html+='<br>✨ <b>'+esc(e.name)+'</b> (nível '+lvl
              +'): teste de conjuração ['+check.pick+'] = <b>'
              +check.total+'</b> vs CD '+(10+lvl)+' → '
              +(okCheck?'✅ dissipado':'❌ continua');
            if(okCheck)endActiveEffect(e,'dissipado',{silent:true})}})}
      else if(spellKey==='restauracao menor'&&uc){
        const removable=['cego','surdo','paralisado','envenenado'];
        const found=removable.find(k=>(uc.conditions||[]).includes(k));
        if(found){removeCharConditions(uc,[found]);
          html+='<br>💚 <b>'+esc(uc.name)+'</b> não está mais <b>'
            +esc((conditionDef(found)||[])[2]||found)+'</b>.'}
        else html+='<br>💚 Nenhuma condição removível (cego, surdo, '
          +'paralisado, envenenado) em <b>'+esc(uc.name)+'</b>.'}
      else if((spellKey==='remover maldicao'
          ||spellKey==='restauracao maior')&&uc){
        const cursed=[...effectsOfChar(uc)].filter(e=>
          normFxName(e.sourceSpell).includes('maldicao')
          ||e.condition==='enfeiticado'||e.condition==='petrificado');
        cursed.forEach(e=>endActiveEffect(e,'removido por '+spell.name,
          {silent:true}));
        if(uc.exhaustion>0)uc.exhaustion=clampExhaustion(uc.exhaustion-1);
        html+='<br>💚 <b>'+esc(spell.name)+'</b> em <b>'+esc(uc.name)
          +'</b>: '+cursed.length+' efeito(s) encerrado(s)'
          +(spellKey==='restauracao maior'
            ?' e exaustão reduzida em 1 (agora '+uc.exhaustion+')':'')
          +'.'}
      else if(spellKey==='estabilizar'&&uc){
        migrateCharStage3(uc);
        if(uc.hp<=0&&!uc.deathSaves.dead){
          uc.deathSaves.stable=true;
          html+='<br>💚 <b>'+esc(uc.name)+'</b> estabilizado (0 PV, '
            +'sem testes de morte).'}
        else html+='<br>💚 <b>'+esc(uc.name)+'</b> não precisa '
          +'estabilizar agora.'}
      else if((spellRuleFor(spell)||{}).summon){
        html+=summonCreature(c,spell,spellRuleFor(spell).summon,opts)}
      else if((spellRuleFor(spell)||{}).powerWord){
        html+=applyPowerWord(c,spell,spellRuleFor(spell),uc,utilToken,
          opts)}
      else if(utilToken){
        const fxNote=applySpellEffectToTarget(c,spell,slotLevel,uc,
          utilToken,opts,dice);
        html+=fxNote||'<br><span class="small">Efeito conduzido pelo '
          +'mestre (sem efeito mecânico persistente nesta magia).</span>'}}}
  if(pendings.length){
    html+='<br>'+pendings.map(pendingButtonHtml).join('<br>');
    if(pendings.length>1)
      html+='<br><button class="chatbtn gm-chat-btn" data-chat-action="apply-all" data-state-kind="group" data-state-id="'+groupId+'">🩸 Aplicar todos ('+pendings.length+')</button>'}
  if(directs.length)html+='<br><span class="small">Aplicando…</span>';
  const npcCast=isNpcSide(c,null);
  const castDiceGroups=diceFxCollect||[];diceFxCollect=prevDiceCollect;
  const pubHtmlCast=npcCast?maskMonsterDamageHtml(html):html;
  const msg=actionChat(c.name,pubHtmlCast,{secret,
    gmHtml:pubHtmlCast!==html?html:undefined,
    dice:castDiceGroups.length?{rolls:castDiceGroups.map(g=>(
      {...g,secret:npcCast&&spell.effect!=='cura'})),
      dmgTotal:result.damage>0?result.damage:undefined,
      label:spell.name}:undefined});
  pendings.forEach(rec=>{rec.msgId=msg.id;
    maybeOfferShieldForPending(rec,approval);
    maybeOfferDuelistForPending(rec,approval)});
  directs.forEach(rec=>applyPendingRecord(rec,{secret}));
  invisibilityBefore.forEach(e=>{
    if(allActiveEffects().some(({effect:x})=>x.id===e.id))
      endActiveEffect(e,'conjurou '+spell.name
        +' — invisibilidade acabou',{secret})});
  if(['ataque','resistencia','dano'].includes(spell.effect))
    [...effectsOfChar(c)].filter(e=>e.key==='santuario')
      .forEach(e=>endActiveEffect(e,
        'conjurou magia nociva — santuário acabou',{secret}));
  save();renderChars();renderEditor();draw();
  sendCharAction({kind:'spell',charId:c.id,spellId,slotLevel,
    targetTokenId:info.targetToken?info.targetToken.id:null,
    missileTargets:isMissiles?missilePicks:null,
       beamTargets:isBeams?beamPicks:null,
       multiTargets:isMulti?multiPicks:null,
    areaCenter:opts.areaCenter||null,areaAngle:opts.areaAngle||0,
    destCell:opts.destCell||null,resistType:opts.resistType||null,
    mode:opts.mode||null,rolls:dice.recorded,force:!!opts.force,
    metamagic:opts.metamagic||null});
  // 💚 Curandeiro Abençoado (etapa4 rodada 2): o clérigo da
  // Vida nv 6+ que cura OUTRA criatura com uma magia recupera
  // 2 + nível da magia em PV.
  if(spell.effect==='cura'&&spell.level>=1
     &&subclassKeyOf(c)==='vida'&&clsLv(c,'clerigo',6)){
    const healedOther=[...pendings,...directs].some(r=>
      r.kind==='heal'&&r.targetCharId&&r.targetCharId!==c.id);
    if(healedOther){const backH=2+spell.level;
      healChar(c,backH,opts);
      actionChat('Sistema','💚 <b>Curandeiro Abençoado</b>: '
        +'<b>'+esc(c.name)+'</b> recupera <b>'+backH+' PV</b> '
        +'por curar outra criatura com <b>'+esc(spell.name)
        +'</b>.',opts)}}
  result.pendingIds=pendings.map(r=>r.id);
  result.rolls=dice.recorded;
  return result})}
// ----- Descansos, testes de morte, concentração -----
function performRest(c,kind,opts){opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  if(!opts.fromRemote){const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);if(!perm.edit)return null}
  let html;
  if(kind==='longo'){const r=longRestChar(c);syncTokenHp(c);
    // 🙏 Intervenção Divina (etapa2): o sucesso trava por 7 DIAS
    // — o descanso longo não devolve o uso dentro da janela.
    if(c.divineInterventionSuccessAt
       &&Date.now()-c.divineInterventionSuccessAt<7*24*3600*1000){
      const idr=findResource(c,'Intervenção Divina');
      if(idr)idr.used=idr.total}
    clearLongRestEffects(c,opts);
    syncConcentrationCondition(c);
    removeCharConditions(c,['caido','inconsciente','morto']);
    html='🌙 <b>'+esc(c.name)+'</b> fez <b>descanso longo</b>: PV cheio ('
      +c.hp+'/'+effectiveHpMax(c)+'), PV temporário zerado, espaços de magia de volta, +'
      +r.diceBack+' dado(s) de vida ('+hitDiceSummary(c)
      +'), testes de morte zerados, inspiração mantida'
      +(r.restored.length?'. Recursos de volta: '+r.restored.map(esc).join(', '):'')+'.'}
  else{const r=shortRestChar(c);
    // 🔮 Restauração Feiticeira (etapa2): feiticeiro nv 20 repõe
    // 4 pontos de feitiçaria a cada descanso curto.
    let sorcNote='';
    if(clsLv(c,'feiticeiro',20)){
      const pr=findResource(c,'Pontos de Feitiçaria');
      if(pr&&pr.used>0){const back=Math.min(4,pr.used);pr.used-=back;
        sorcNote=' 🔮 <b>Restauração Feiticeira</b>: +'+back
          +' pontos de feitiçaria.'}}
    html='☀️ <b>'+esc(c.name)+'</b> fez <b>descanso curto</b>: dados de vida '
      +hitDiceSummary(c)+' restantes (gaste na ficha para curar)'
      +(r.restored.length?'. Recursos de descanso curto de volta: '
        +r.restored.map(esc).join(', '):'')+'.'+sorcNote}
  actionChat(c.name,html,opts);
  save();renderChars();renderEditor();draw();
  sendCharAction({kind:'rest',charId:c.id,restKind:kind,rolls:[]});
  return{rest:kind}})}
function groupLongRest(){if(!isGM())return;
  const players=S.chars.filter(c=>c.kind==='player');
  players.forEach(c=>{longRestChar(c);syncTokenHp(c);
    clearLongRestEffects(c,{});
    syncConcentrationCondition(c);
    removeCharConditions(c,['caido','inconsciente','morto'])});
  addChat('Sistema','🌙 <b>Descanso longo do grupo!</b> '
    +players.map(c=>'<b>'+esc(c.name)+'</b> PV '+c.hp+'/'+effectiveHpMax(c)
      +' · dados de vida '+hitDiceSummary(c)).join(' · ')
    +'. Espaços de magia de volta, PV temporário zerado, testes de morte zerados.');
  save();renderChars();renderEditor();draw()}
function performDeathSave(c,opts){opts=opts||{};
  return optimisticWrap(()=>{
  migrateCharStage3(c);
  if(c.kind!=='player'||c.hp>0||c.deathSaves.dead||c.deathSaves.stable){
    showToast(c.name+' não está fazendo testes de morte agora.');return null}
  if(!opts.fromRemote){const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);if(!perm.roll)return null}
  const dice=makeDice(opts);const roll=dice.die(20);
  const r=applyDeathSaveRoll(c,roll);
  const ds=c.deathSaves;
  let html='💀 <b>Teste de morte</b> de <b>'+esc(c.name)+'</b>: d20 ['
    +roll+'] → ';
  if(r.outcome==='revived')html+='🌟 <b>20 natural! Volta com 1 PV!</b>';
  else if(r.outcome==='dead')html+='☠️ <b>'+esc(c.name)+' morreu</b> ('
    +ds.fail+'/3 falhas).';
  else if(r.outcome==='stable')html+='✅ <b>Estabilizou</b> (3 sucessos) — '
    +'inconsciente, mas fora de perigo.';
  else html+=(r.outcome==='success'?'✅ sucesso':'❌ falha'
    +(roll===1?' (1 natural = 2 falhas!)':''))
    +' — sucessos '+ds.success+'/3 · falhas '+ds.fail+'/3.';
  if(r.outcome==='revived'){syncTokenHp(c);
    removeCharConditions(c,['caido','inconsciente','morto'])}
  if(r.outcome==='dead')addCharConditions(c,['morto','caido','inconsciente']);
  actionChat(c.name,html,opts);
  save();renderChars();renderEditor();draw();
  sendCharAction({kind:'deathSave',charId:c.id,rolls:dice.recorded});
  return{roll,outcome:r.outcome,success:ds.success,fail:ds.fail}})}
function performConcSave(pendingId,opts){opts=opts||{};
  // Transporte do "Passar" do jogador (ver bloco de reações): id de
  // oferta 'rxn-' nunca é teste de concentração.
  if(typeof pendingId==='string'&&pendingId.startsWith('rxn-')){
    if(reactionAuthority()
       &&pendingReactionList().some(x=>x.id===pendingId))
      return resolveReactionOffer(pendingId,'pass',opts);
    return null}
  return optimisticWrap(()=>{
  let rec=(S.pendingConc||[]).find(x=>x.id===pendingId);
  if(!rec&&opts.charId)rec=(S.pendingConc||[])
    .find(x=>x.charId===opts.charId&&x.dc===opts.dc);
  const c=rec?S.chars.find(x=>x.id===rec.charId)
    :(opts.charId?S.chars.find(x=>x.id===opts.charId):null);
  if(!c)return null;
  const dc=rec?rec.dc:opts.dc;
  if(!opts.fromRemote){const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);if(!perm.roll)return null}
  if(rec)S.pendingConc=S.pendingConc.filter(x=>x.id!==rec.id);
  const dice=makeDice(opts);
  // 🛡️ Aura de Proteção (etapa2) entra no bônus de concentração.
  const auraCS=auraProtectionBonus(c,null);
  const bonus=saveBonus(c,'CON')+auraCS;
  const warCaster=(c.feats||[]).includes('Conjurador de Guerra')
    ||((c.choices||{}).invocations||[]).includes('mente-mistica');
  // 🗡️ Matador de Magos (etapa5): o dano que quebrou a
  // concentração veio de um Matador de Magos → DESVANTAGEM
  // (vantagem do Conjurador de Guerra anula, como sempre).
  const msDis=!!(rec&&rec.mageSlayer);
  const roll=dice.d20(warCaster&&msDis?'normal'
    :warCaster?'adv':msDis?'dis':'normal',bonus);
  const passed=roll.total>=dc;
  actionChat(c.name,'🧠 <b>Concentração</b> de <b>'+esc(c.name)
    +'</b>: resistência de CON '+fmtMod(bonus)
    +(auraCS>0?' (com 🛡️ aura de proteção +'+auraCS+')':'')
    +' ['+roll.rolls.join(', ')+'] → '+roll.pick+' = <b>'
    +roll.total+'</b> vs CD '+dc
    +(msDis?' (desvantagem: dano de Matador de Magos'
      +(warCaster?', anulada pela vantagem do Conjurador de '
        +'Guerra':'')+')':'')
    +(!msDis&&warCaster?' (vantagem do Conjurador de Guerra)':'')
    +' → '
    +(passed?'✅ <b>manteve</b> a concentração em <b>'
        +esc(c.concentratingOn||(rec?rec.spell:''))+'</b>.'
      :'❌ <b>perdeu</b> a concentração.'),{secret:!!opts.secret});
  recordSaveRoll(c,{attr:'CON',total:roll.total,dc,passed,
    source:'concentração',
    concSpell:c.concentratingOn||(rec?rec.spell:'')});
  if(!passed){
    // ⚔️/💎 Indomável/Alma de Diamante (etapa2): se ele pode
    // rerrolar, a concentração NÃO cai na hora — fica pendente
    // até ele clicar no botão (ou o próximo turno dele começar).
    if(typeof indomitableAvailable==='function'
       &&(indomitableAvailable(c)||diamondSoulAvailable(c))){
      c.pendingConcReroll={spell:c.concentratingOn
        ||(rec?rec.spell:''),dc};
      actionChat('Sistema','⏸️ <b>'+esc(c.name)+'</b> pode '
        +'rerrolar esta resistência ('+(indomitableAvailable(c)
          ?'Indomável':'Alma de Diamante, 1 ki')
        +') — a concentração fica <b>suspensa</b> até ele decidir '
        +'(botão na barra de ações; se o turno dele começar sem '
        +'decidir, ela cai).',{secret:!!opts.secret})}
    else endConcentration(c,'falhou no teste de CON',{secret:!!opts.secret})}
  save();renderChars();draw();
  sendCharAction({kind:'concSave',charId:c.id,pendingId,dc,
    rolls:dice.recorded});
  return{passed,total:roll.total,dc}})}
function forcePendingAction(id){if(!isGM()||viewAsPlayer){
    showToast('Só o mestre pode forçar.');return null}
  const rec=(S.pendingForce||[]).find(x=>x.id===id);
  if(!rec){showToast('Essa ação forçada já foi resolvida.');return null}
  S.pendingForce=S.pendingForce.filter(x=>x.id!==id);
  const c=S.chars.find(x=>x.id===rec.charId);if(!c)return null;
  const opts={force:true,actorRole:rec.actorRole,actorUserId:rec.actorUserId,
    targetTokenId:rec.targetTokenId,secret:rec.secret,fromRemote:true};
  if(rec.kind==='attack')return performAttack(c,rec.attackId,null,
    {...opts,mode:rec.mode});
  // 🗡️🗡️ Forçar um ataque de 2ª arma (etapa3): reexecuta pelo
  // performOffhandAttack (par, bônus e dano sem atributo valem
  // de novo na liberação).
  if(rec.kind==='offhand')return performOffhandAttack(c,
    rec.attackId,null,{...opts,mode:rec.mode});
  if(rec.kind==='spell'){
    const spell=c.spells.find(s=>s.id===rec.spellId);
    if(spell&&isTeleportSpell(spell)&&!rec.destCell)
      return requestCast(c,rec.spellId,null,
        {slotLevel:rec.slotLevel,force:true});
    if(spell&&spell.areaType&&spell.areaSizeM>0&&!rec.areaCenter)
      return startAreaMode(c,spell,rec.slotLevel,opts);
    if(spell&&isMagicMissile(spell)&&!rec.missileTargets)
      return requestCast(c,rec.spellId,null,
        {slotLevel:rec.slotLevel,force:true});
    return performCast(c,rec.spellId,null,{...opts,slotLevel:rec.slotLevel,
      missileTargets:rec.missileTargets||null,
      beamTargets:rec.beamTargets||null,
      multiTargets:rec.multiTargets||null,
      areaConfirmed:!!rec.areaCenter,areaCenter:rec.areaCenter,
      areaAngle:rec.areaAngle||0,destCell:rec.destCell||null})}
  return null}
function handleChatAction(action,id,btn){
  if(action==='grapple-def'){
    // 🤼 Defesa do agarrão/empurrão (etapa3): o DONO do alvo
    // escolhe Atletismo ou Acrobacia; o mestre revalida a oferta
    // e o dono em resolveGrappleDefense.
    resolveGrappleDefense(id,btn?btn.dataset.grappleSkill:null,{});
    renderChat();return}
  if(action==='smite-use'||action==='smite-pass'){
    // ⚡ Castigo Divino (etapa2): o botão traz o nível do espaço
    // em data-smite-slot; Passar = slot 0 (nada gasto).
    resolveSmite(id,action==='smite-use'
      ?(btn?+btn.dataset.smiteSlot||1:1):0,{});
    renderChat();return}
  if(action==='deflect-throw'){
    // 🙌 Devolver projétil (etapa2): a pendência mora no estado
    // do mestre — o clique do jogador viaja pelo canal de
    // característica e o mestre executa (deflectThrowBack).
    if(typeof reactionAuthority==='function'&&reactionAuthority())
      deflectThrowBack(id,{});
    else if(SESSION&&SESSION.charId){
      sendCharAction({kind:'feature',charId:SESSION.charId,
        featureKey:'defletir-devolver',pendingId:id,rolls:[]});
      showToast('🙌 Devolução enviada ao mestre p/ validar.')}
    renderChat();return}
  if(action==='reaction-use'||action==='reaction-pass'){
    resolveReactionOffer(id,
      action==='reaction-use'?'use':'pass',
      {btnDataset:btn?btn.dataset:null});
    renderChat();return}
  if(action==='reaction-resolve-cast'){
    resolveReactionGroup(id);renderChat();return}
  if(action==='apply-pending'||action==='reject-pending'
     ||action==='apply-all'||action==='force'){
    if(!isGM()||viewAsPlayer){showToast('Só o mestre confirma/força isso.');return}
    if(action==='force'){forcePendingAction(id);renderChat();return}
    if(action==='reject-pending'){rejectPending(id);return}
    if(action==='apply-all'){applyAllPending(id);renderChat();return}
    const rec=(S.pendingDamage||[]).find(x=>x.id===id);
    if(!rec){showToast('Esse dano já foi aplicado ou recusado.');renderChat();return}
    applyPendingRecord(rec,{});renderChat();return}
  if(action==='oa-use'||action==='oa-pass'){
    resolveOA(id,action==='oa-use'?'use':'pass',{});
    renderChat();return}
  if(action==='levelup-confirm'){confirmPendingLevelUp(id);return}
  if(action==='levelup-reject'){rejectPendingLevelUp(id);return}
  if(action==='conc-save'){performConcSave(id,{});renderChat();return}
  if(action==='shield-react'){reactWithShield(id,{});renderChat();return}
  if(action==='death-save'){const c=S.chars.find(x=>x.id===id);
    if(c)performDeathSave(c,{});renderChat()}}
// ----- Ataque de oportunidade: OFERTA, nunca automático -----
// Sair do alcance corpo a corpo de um inimigo (sem Desengajar)
// OFERECE o ataque a quem tem direito: janela Usar/Passar igual à
// das reações (chat + janela flutuante), 30 s, gastar a reação só
// se aceitar. Detecção no movimento local (arrastar/WASD passam por
// tryMoveToken) e, no multiplayer, o mestre revalida no tokenMove
// remoto (06) chamando maybeOfferOpportunity — o cliente do jogador
// nunca cria oferta sozinho (reactionAuthority).
function pendingOAList(){if(!Array.isArray(S.pendingOA))S.pendingOA=[];
  return S.pendingOA}
function oaMeleeReach(char){
  let r=0;(char&&char.attacks||[]).forEach(a=>{
    if((+a.rangeM||1.5)<=3)r=Math.max(r,+a.rangeM||1.5)});return r}
// Varredura ÚNICA do OA (anim7): a mesma medida de alcance borda a
// borda (tokenGridDistanceCells) decide a oferta E o diagnóstico —
// nada de conta paralela. Retorna {offers, blocks}: blocks traz,
// para cada criatura de quem o mover SAIU do alcance sem ganhar
// oferta, o MOTIVO exato do bloqueio (reação gasta, Desengajar,
// sem ficha, incapacitado, sem ataque corpo a corpo, altitude,
// aliado). Silêncio nunca mais: maybeOfferOpportunity mostra o
// motivo no chat do mestre (mensagem secreta) e guarda em oaDiagLog.
// HOSTILIDADE sem sistema de facção: lados diferentes (jogador x
// NPC) são inimigos; NPC x NPC TAMBÉM pode oferecer — monstros
// lutam entre si e quem decide é o mestre, que pilota os dois
// (era o cenário real do Nathan: Bugbear x Mantícora, os dois NPC,
// e o filtro antigo de "mesmo lado" matava TODAS as ofertas em
// silêncio). Jogador x jogador continua aliado: sem oferta.
let oaDiagLog=[];const oaDiagDedupe=new Map();
function oaScanEnemies(mover,fromCx,fromCy){
  const res={offers:[],blocks:[]};
  if(!mover||!S.combat.active)return res;
  const sc=scene(),mp=sc.metersPer||1.5;
  const moverChar=charOfToken(mover);
  const moverSide=moverChar?(moverChar.kind==='player'?'player':'npc')
    :null;
  const moverEntry=combatEntryForToken(mover);
  const disengaged=!!(moverEntry&&entryEcon(moverEntry).disengaged);
  const moverSize=mover.size||1;
  const rectAt=(cx,cy)=>({x:cx-moverSize/2,y:cy-moverSize/2,
    size:moverSize});
  const curC=tokenCenterOf(mover);
  sc.tokens.forEach(e=>{
    if(e.id===mover.id||!e.visible)return;
    const ec=charOfToken(e);
    const reach=ec?oaMeleeReach(ec):0;
    const effReach=reach||1.5; // geometria: token sem ficha usa 1,5
    const dAlt=tokenAltitudeM(mover)-tokenAltitudeM(e);
    const flatFrom=tokenGridDistanceCells(rectAt(fromCx,fromCy),e)*mp;
    const flatNow=tokenGridDistanceCells(rectAt(curC.x,curC.y),e)*mp;
    const wasNear=flatFrom<=effReach+1e-9;
    const nowNear=flatNow<=effReach+1e-9;
    if(!wasNear||nowNear)return; // não saiu do alcance desta criatura
    // SAIU do alcance: ou vira oferta, ou ganha motivo registrado.
    const block=(reason,detail)=>res.blocks.push(
      {token:e,char:ec,reason,detail});
    if(!ec)return block('sem-ficha','o token de <b>'+esc(e.name)
      +'</b> não tem ficha vinculada (token genérico) — sem ataques, '
      +'não pode fazer ataque de oportunidade. Vincule uma ficha a ele.');
    const eSide=ec.kind==='player'?'player':'npc';
    const hostile=!moverSide||moverSide!==eSide
      ||(moverSide==='npc'&&eSide==='npc');
    if(!hostile)return block('mesmo-lado','<b>'+esc(ec.name)
      +'</b> é aliado de <b>'+esc(mover.name)+'</b> (dois personagens '
      +'de jogador) — ataque de oportunidade é só contra inimigo.');
    if(!(ec.hp>0))return block('fora-de-combate','<b>'+esc(ec.name)
      +'</b> está caído/morto e não pode reagir.');
    if(isIncapacitated(tokenConds(e)))return block('incapacitado',
      '<b>'+esc(ec.name)+'</b> está incapacitado ('
      +tokenConds(e).join(', ')+') e não pode usar reações.');
    const entry=combatEntryForToken(e);
    if(entry&&entryEcon(entry).reactionUsed)
      return block('reacao-gasta','a reação de <b>'+esc(ec.name)
        +'</b> já foi gasta nesta rodada.');
    if(disengaged&&!(ec.feats||[]).includes('Sentinela'))
      return block('desengajar','<b>'+esc(mover.name)
        +'</b> usou <b>Desengajar</b> — não provoca ataque de '
        +'oportunidade de <b>'+esc(ec.name)+'</b> (só provocaria se '
        +'ele tivesse o talento Sentinela).');
    // 🏃 Móvel (etapa5): quem ATACOU esta criatura corpo a corpo
    // neste turno não provoca OA DELA ao se afastar.
    if(moverEntry&&(moverEntry&&entryEcon(moverEntry)
        .meleeAttackedIds||[]).includes(ec.id)
       &&moverChar&&(moverChar.feats||[]).includes('Móvel'))
      return block('movel','<b>'+esc(mover.name)+'</b> atacou '
        +'<b>'+esc(ec.name)+'</b> corpo a corpo neste turno e tem '
        +'o talento <b>Móvel</b> — não provoca ataque de '
        +'oportunidade dela ao se afastar.');
    if(!reach)return block('sem-ataque-corpo','<b>'+esc(ec.name)
      +'</b> não tem ataque corpo a corpo (alcance até 3 m) na ficha.');
    if(Math.abs(dAlt)>reach+1e-9)return block('altitude',
      'a diferença de altitude ('+fmtM(Math.abs(dAlt))
      +') passa do alcance corpo a corpo de <b>'+esc(ec.name)+'</b>.');
    const atk=ec.attacks.find(a=>(+a.rangeM||1.5)===reach)
      ||ec.attacks.find(a=>(+a.rangeM||1.5)<=3);
    if(!atk)return block('sem-ataque-corpo','<b>'+esc(ec.name)
      +'</b> não tem ataque corpo a corpo (alcance até 3 m) na ficha.');
    res.offers.push({token:e,char:ec,attack:atk,reach})});
  return res}
function oaEligibleEnemies(mover,fromCx,fromCy){
  return oaScanEnemies(mover,fromCx,fromCy).offers}
// Diagnóstico visível: 1 aviso por (mover, criatura, motivo) a cada
// 8 s no máximo — a detecção roda a cada passo do arrastar e o chat
// não pode virar enxurrada. Mensagem secreta = só o mestre vê.
function oaDiagnose(mover,blocks){
  if(!blocks||!blocks.length)return;
  const now=Date.now();
  blocks.forEach(b=>{
    const key=mover.id+'|'+b.token.id+'|'+b.reason;
    if(now-(oaDiagDedupe.get(key)||0)<8000)return;
    oaDiagDedupe.set(key,now);
    oaDiagLog.push({at:now,moverId:mover.id,moverName:mover.name,
      enemyId:b.token.id,enemyName:b.token.name,reason:b.reason});
    if(oaDiagLog.length>30)oaDiagLog=oaDiagLog.slice(-30);
    if(typeof actionChat==='function')
      actionChat('Sistema','🕵️ <b>Ataque de oportunidade não '
        +'oferecido</b>: <b>'+esc(mover.name)+'</b> saiu do alcance '
        +'de <b>'+esc(b.token.name)+'</b>, mas '+b.detail,
        {secret:true})})}
// ETAPA 5 — Mestre em Armas de Haste: OA quando o inimigo ENTRA
// no alcance da arma de haste (o inverso da varredura de saída).
// Reusa pendingOAList/resolveOA com pam:true no registro.
function maybeOfferPolearmEntry(mover,fromCx,fromCy,opts){
  opts=opts||{};
  if(!mover||!S.combat||!S.combat.active)return[];
  if(opts.forceMove||opts.spellPush)return[];
  if(!reactionAuthority())return[];
  const sc=scene(),mp=sc.metersPer||1.5;
  const moverChar=charOfToken(mover);
  const moverSide=moverChar?(moverChar.kind==='player'?'player':'npc')
    :null;
  const moverEntry=combatEntryForToken(mover);
  const disengaged=!!(moverEntry&&entryEcon(moverEntry).disengaged);
  const moverSize=mover.size||1;
  const rectAt=(cx,cy)=>({x:cx-moverSize/2,y:cy-moverSize/2,
    size:moverSize});
  const curC=tokenCenterOf(mover);
  const created=[];
  sc.tokens.forEach(e=>{
    if(e.id===mover.id||!e.visible)return;
    const ec=charOfToken(e);
    if(!ec||!hasFeat(ec,'Mestre em Armas de Haste'))return;
    const atk=polearmAttackOf(ec);if(!atk)return;
    const reach=+atk.rangeM||1.5;
    const eSide=ec.kind==='player'?'player':'npc';
    const hostile=!moverSide||moverSide!==eSide
      ||(moverSide==='npc'&&eSide==='npc');
    if(!hostile||!(ec.hp>0))return;
    if(isIncapacitated(tokenConds(e)))return;
    const entry=combatEntryForToken(e);
    if(entry&&entryEcon(entry).reactionUsed)return;
    if(disengaged&&!(ec.feats||[]).includes('Sentinela'))return;
    const dAlt=tokenAltitudeM(mover)-tokenAltitudeM(e);
    if(Math.abs(dAlt)>reach+1e-9)return;
    const flatFrom=tokenGridDistanceCells(rectAt(fromCx,fromCy),e)*mp;
    const flatNow=tokenGridDistanceCells(rectAt(curC.x,curC.y),e)*mp;
    if(!(flatFrom>reach+1e-9&&flatNow<=reach+1e-9))return; // só ENTRADA
    if(pendingOAList().some(o=>o.charId===ec.id
       &&o.moverTokenId===mover.id&&o.pam))return;
    const now=Date.now(),timeoutMs=reactionTimeoutMs(opts);
    const rec={id:'oa-'+uid(),charId:ec.id,charName:ec.name,
      charTokenId:e.id,moverTokenId:mover.id,moverName:mover.name,
      attackId:atk.id,attackName:atk.name,pam:true,
      createdAt:now,expiresAt:now+timeoutMs};
    pendingOAList().push(rec);created.push(rec);
    actionChat('Sistema','🪓 <b>Ataque de oportunidade (haste)?</b> '
      +'<b>'+esc(ec.name)+'</b> pode atacar <b>'+esc(mover.name)
      +'</b> com <b>'+esc(atk.name)+'</b> — ele ENTROU no alcance '
      +'da arma de haste (Mestre em Armas de Haste). '
      +'<span class="small">(gasta a reação, só se aceitar · ⏳ '
      +Math.round(timeoutMs/1000)+'s — Passar ou expirar não '
      +'gasta nada)</span><br>'
      +'<button class="chatbtn" data-chat-action="oa-use" '
      +'data-state-kind="oa" data-state-id="'+rec.id
      +'">⚔️ Atacar (reação)</button>'
      +'<button class="chatbtn" data-chat-action="oa-pass" '
      +'data-state-kind="oa" data-state-id="'+rec.id
      +'">Passar</button>');
    setTimeout(()=>{if(reactionAuthority())
      resolveOA(rec.id,'expire',{system:true})},timeoutMs)});
  if(created.length){save();renderOAWindow()}
  return created}
function maybeOfferOpportunity(mover,fromCx,fromCy,opts){opts=opts||{};
  if(!mover||!S.combat||!S.combat.active)return[];
  if(opts.forceMove||opts.spellPush)return[]; // empurrão/efeito não provoca
  if(!reactionAuthority())return[];
  const created=[];
  maybeOfferPolearmEntry(mover,fromCx,fromCy,opts);
  const scan=oaScanEnemies(mover,fromCx,fromCy);
  scan.offers.forEach(({token,char,attack})=>{
    if(pendingOAList().some(o=>o.charId===char.id
       &&o.moverTokenId===mover.id&&!o.pam))return; // 1 oferta por par
    const now=Date.now(),timeoutMs=reactionTimeoutMs(opts);
    const rec={id:'oa-'+uid(),charId:char.id,charName:char.name,
      charTokenId:token.id,moverTokenId:mover.id,moverName:mover.name,
      attackId:attack.id,attackName:attack.name,
      createdAt:now,expiresAt:now+timeoutMs};
    pendingOAList().push(rec);created.push(rec);
    actionChat('Sistema','⚔️ <b>Ataque de oportunidade?</b> <b>'
      +esc(char.name)+'</b> pode atacar <b>'+esc(mover.name)
      +'</b> com <b>'+esc(attack.name)+'</b> — ele saiu do alcance '
      +'sem Desengajar. <span class="small">(gasta a reação, só se '
      +'aceitar · ⏳ '+Math.round(timeoutMs/1000)+'s — Passar ou '
      +'expirar não gasta nada)</span><br>'
      +'<button class="chatbtn" data-chat-action="oa-use" '
      +'data-state-kind="oa" data-state-id="'+rec.id
      +'">⚔️ Atacar (reação)</button>'
      +'<button class="chatbtn" data-chat-action="oa-pass" '
      +'data-state-kind="oa" data-state-id="'+rec.id
      +'">Passar</button>');
    setTimeout(()=>{if(reactionAuthority())
      resolveOA(rec.id,'expire',{system:true})},timeoutMs)});
  // Saída de alcance SEM oferta: o mestre vê o motivo (nunca mais
  // silêncio) — diagnóstico com dedupe em oaDiagnose.
  if(scan.blocks.length)oaDiagnose(mover,scan.blocks);
  if(created.length){save();renderOAWindow()}
  return created}
function resolveOA(id,decision,opts){opts=opts||{};
  if(!reactionAuthority()){ // jogador: decisão vai ao mestre validar
    const rec=(S.pendingOA||[]).find(x=>x.id===id);
    const sess=reactionSession();
    if(rec&&sess&&sess.charId===rec.charId){
      sendCharAction({kind:'oa',charId:rec.charId,offerId:id,
        decision:decision==='use'?'use':'pass',rolls:[]});
      S.pendingOA=(S.pendingOA||[]).filter(x=>x.id!==id);
      renderOAWindow();
      return{sent:true,decision}}
    return null}
  const rec=pendingOAList().find(x=>x.id===id);if(!rec)return null;
  if(opts.fromRemote&&opts.charId&&opts.charId!==rec.charId)return null;
  if(!opts.fromRemote&&!opts.system){
    const sess=reactionSession();
    if(sess&&sess.role!=='gm'&&sess.charId!==rec.charId){
      showToast('⚔️ Só o dono de '+rec.charName
        +' (ou o mestre) decide esse ataque de oportunidade.');
      return null}}
  S.pendingOA=pendingOAList().filter(x=>x.id!==id);
  const c=S.chars.find(x=>x.id===rec.charId);
  const mover=tokenByIdAnyScene(rec.moverTokenId);
  let out={decision};
  if(decision==='use'&&c&&mover){
    const atk=c.attacks.find(a=>a.id===rec.attackId);
    if(atk){const r=performAttack(c,atk.id,null,
        {targetTokenId:mover.id,opportunity:true});
      out={decision:'use',attack:r}}
    else actionChat('Sistema','⚔️ Ataque de oportunidade de <b>'
      +esc(rec.charName)+'</b> não aconteceu (ataque sumiu da ficha) '
      +'— nada gasto.')}
  else if(decision==='use'){
    actionChat('Sistema','⚔️ Ataque de oportunidade de <b>'
      +esc(rec.charName)+'</b> não aconteceu (alvo sumiu) — nada gasto.')}
  else{
    actionChat('Sistema','↩️ <b>'+esc(rec.charName)+'</b> '
      +(decision==='expire'?'não respondeu a tempo':'passou')
      +' no ataque de oportunidade — nada foi gasto.')}
  save();renderOAWindow();renderCombat();draw();
  return out}
function oaOffersForViewer(){
  const sess=reactionSession();
  const now=Date.now();
  return pendingOAList().filter(r=>r&&r.expiresAt>now
    &&(reactionAuthority()
      ?(!sess||sess.role==='gm'||sess.charId===r.charId)
      :(!sess||sess.charId===r.charId)))}
function renderOAWindow(){
  if(typeof document==='undefined'||!document.body)return;
  let el=document.getElementById('oaWindow');
  if(typeof viewAsPlayer!=='undefined'&&viewAsPlayer){
    if(el)el.style.display='none';return}
  const offers=oaOffersForViewer();
  if(!offers.length){if(el)el.style.display='none';return}
  if(!el){el=document.createElement('div');el.id='oaWindow';
    el.setAttribute('role','dialog');
    el.setAttribute('aria-label','Ataque de oportunidade?');
    el.style.cssText='position:fixed;left:50%;bottom:84px;'
      +'transform:translateX(-50%);z-index:9998;'
      +'width:min(560px,94vw);max-height:40vh;overflow:auto;'
      +'background:rgba(23,21,26,.98);color:var(--txt);'
      +'border:2px solid #f59e0b;border-radius:14px;'
      +'padding:12px 14px;box-shadow:0 12px 40px rgba(0,0,0,.65);'
      +'font-size:15px';
    document.body.appendChild(el)}
  el.style.display='block';
  el.innerHTML='<div style="font-weight:700;font-size:17px;'
    +'margin-bottom:6px">⚔️ Ataque de oportunidade?</div>'
    +offers.map(rec=>{
      const secs=Math.max(0,Math.ceil((rec.expiresAt-Date.now())/1000));
      return '<div style="border-top:1px solid rgba(245,158,11,.45);'
        +'padding:8px 0"><div><b>'+esc(rec.charName)+'</b> pode '
        +'atacar <b>'+esc(rec.moverName)+'</b> com <b>'
        +esc(rec.attackName)+'</b> <span style="opacity:.8">'
        +'(reação, só se aceitar · ⏳ '+secs+'s)</span></div>'
        +'<div style="display:flex;gap:8px;margin-top:8px">'
        +'<button data-oa-use="'+rec.id+'" style="flex:1;'
        +'min-height:44px;font-size:16px;border-radius:10px;'
        +'border:0;background:#b45309;color:#fff;cursor:pointer">'
        +'⚔️ Atacar (reação)</button>'
        +'<button data-oa-pass="'+rec.id+'" style="flex:1;'
        +'min-height:44px;font-size:16px;border-radius:10px;'
        +'border:1px solid #f59e0b;background:transparent;'
        +'color:var(--acc);cursor:pointer">Passar</button>'
        +'</div></div>'}).join('');
  el.querySelectorAll('[data-oa-use]').forEach(b=>{
    b.onclick=()=>resolveOA(b.dataset.oaUse,'use',{})});
  el.querySelectorAll('[data-oa-pass]').forEach(b=>{
    b.onclick=()=>resolveOA(b.dataset.oaPass,'pass',{})})}
// ----- Multiataque de monstro -----
// O compêndio NÃO traz campo de multiataque: só o TRAÇO em texto
// ("Ataque múltiplo — Dois ataques corpo a corpo."). O parser abaixo
// transforma o texto em sequência executável; addMonsterToScene
// grava c.multiattack na ficha do NPC e a barra de ações ganha o
// botão 🔁 Multiataque (1 clique = a sequência inteira no alvo 🎯).
const MULTI_NUM={'um':1,'uma':1,'dois':2,'duas':2,'tres':3,'quatro':4,
  'três':3};
function multiattackSequenceFor(m){
  if(!m||!Array.isArray(m.attacks)||!m.attacks.length)return null;
  // ETAPA 6: cadastro estruturado do Livro dos Monstros
  // (m.multiattackData, montado em js/04) tem precedência sobre
  // o parser de texto — a sequência é a do livro, ataque a
  // ataque, validada contra os ataques que a ficha tem.
  if(m.multiattackData&&Array.isArray(m.multiattackData.steps)){
    const steps=m.multiattackData.steps
      .filter(s=>s&&m.attacks.some(a=>a.name===s.attackName))
      .map(s=>({attackName:s.attackName,
        times:Math.max(1,Math.min(8,Math.round(+s.times)||1))}));
    if(steps.length)return{label:'Multiataque',steps}}
  const trait=(m.traits||[]).find(t=>/ataque m[úu]ltiplo/i.test(t[0]||''));
  if(!trait)return null;
  const text=String(trait[1]||'');
  const num=w=>MULTI_NUM[normFxName(w)]||parseInt(w,10)||0;
  const findAtk=frag=>{
    const f=normFxName(frag);
    return m.attacks.find(a=>normFxName(a.name)===f)
      ||m.attacks.find(a=>normFxName(a.name).includes(f))
      ||m.attacks.find(a=>f.includes(normFxName(a.name)))||null};
  const melee=m.attacks.filter(a=>(+a.rangeM||1.5)<=3);
  const ranged=m.attacks.filter(a=>(+a.rangeM||1.5)>3);
  const firstMelee=melee[0]||m.attacks[0];
  const firstRanged=ranged[0]||m.attacks.find(a=>a!==firstMelee)||null;
  const steps=[];
  let mm=text.match(/([\wÀ-ÿ]+) ataques? com (.+?) e ([\wÀ-ÿ]+) com (.+?)\.?\s*$/i);
  if(mm){const a1=findAtk(mm[2]),a2=findAtk(mm[4]);
    if(a1&&num(mm[1]))steps.push({attackName:a1.name,times:num(mm[1])});
    if(a2&&num(mm[3]))steps.push({attackName:a2.name,times:num(mm[3])});
    if(steps.length)return{label:'Multiataque',steps}}
  mm=text.match(/([\wÀ-ÿ]+) ataques? corpo a corpo e ([\wÀ-ÿ]+) (?:à|a) dist[âa]ncia/i);
  if(mm&&firstMelee){steps.push({attackName:firstMelee.name,
      times:num(mm[1])||1});
    if(firstRanged)steps.push({attackName:firstRanged.name,
      times:num(mm[2])||1});
    return{label:'Multiataque',steps}}
  mm=text.match(/([\wÀ-ÿ]+) ataques? corpo a corpo/i);
  if(mm&&firstMelee)return{label:'Multiataque',
    steps:[{attackName:firstMelee.name,times:num(mm[1])||1}]};
  mm=text.match(/([\wÀ-ÿ]+) ataques?/i);
  if(mm&&firstMelee)return{label:'Multiataque',
    steps:[{attackName:firstMelee.name,times:num(mm[1])||1}]};
  return null}
function performMultiattack(c,opts){opts=opts||{};
  const seq=c?effectiveMultiattack(c):null;
  if(!seq)return{blocked:true,reason:'sem multiataque'};
  const target=opts.targetTokenId?tokenByIdAnyScene(opts.targetTokenId)
    :currentTargetToken(opts);
  if(!target){showToast('🎯 Marque o alvo (🎯) antes do Multiataque.');
    actionChat(c.name,'⛔ <b>Multiataque</b> precisa de um alvo marcado 🎯.',opts);
    return{blocked:true,reason:'no-target'}}
  if(!opts.fromRemote&&!(isGM()||(SESSION&&SESSION.charId===c.id))){
    sendCharAction({kind:'multiattack',charId:c.id,
      targetTokenId:target.id,rolls:[]});
    return{sent:true}}
  actionChat(c.name,'🔁 <b>Multiataque</b> de <b>'+esc(c.name)
    +'</b> em <b>'+esc(target.name)+'</b>: '
    +seq.steps.map(s=>s.times+'× '+esc(s.attackName)).join(' + ')
    +'.',opts);
  const results=[];
  seq.steps.forEach(step=>{
    const atk=c.attacks.find(a=>a.name===step.attackName);
    if(!atk)return;
    for(let i=0;i<step.times;i++)
      results.push(performAttack(c,atk.id,null,
        {...opts,multiAttack:true,targetTokenId:target.id}))});
  save();renderChars();renderEditor();renderCombat();draw();
  return{steps:results.length,results}}
// Botão 🔁 Multiataque (anim9): com alvo 🎯 marcado executa nele,
// como sempre; SEM alvo, entra no modo de mira — o mapa destaca
// quem está no alcance da sequência e o clique no token executa
// tudo nele. Clicar de novo no botão cancela a mira sem gastar
// nada (mesmo gesto de ataque/magia simples).
function requestMultiattack(c,opts){opts=opts||{};
  if(!c||!effectiveMultiattack(c))
    return{blocked:true,reason:'sem multiataque'};
  if(aimMode&&aimMode.kind==='multiattack'&&aimMode.charId===c.id){
    cancelAimMode();return{aimCancelled:true}}
  if(opts.targetTokenId||currentTargetToken(opts))
    return performMultiattack(c,opts);
  // Não entra na mira p/ só descobrir no clique que não pode:
  // confere a economia com o primeiro ataque da sequência.
  const preBlock=attackBlockReason(c,{});
  if(preBlock)return blockedAttempt(c.name,c.name+' — Multiataque',
    preBlock.reason,{...opts,code:preBlock.code});
  const seq=effectiveMultiattack(c);
  const rangeM=Math.max(1.5,...seq.steps.map(s=>{
    const a=c.attacks.find(x=>x.name===s.attackName);
    return a?(+a.rangeM||1.5):1.5}));
  return startAimMode({kind:'multiattack',charId:c.id,
    name:'Multiataque',rangeM,force:!!opts.force})}
// ----- Multiataque PERSONALIZADO (anim5, pedido do Nathan) -----
// Além do traço oficial (c.multiattack, gravado ao colocar o monstro
// do compêndio), o mestre pode montar a própria sequência numa ficha
// de NPC/monstro: c.multiattackCustom = {label, steps:[{attackName,
// times}]} escolhendo ataques que a ficha JÁ TEM. PRECEDÊNCIA: se
// existir personalizado válido, ELE vale (é a vontade expressa do
// mestre naquela ficha); sem personalizado, vale o oficial. Um botão
// só na barra de ações — nunca duplicado. Recurso de mestre/NPC:
// personagem de jogador não ganha (ele tem Ataque Extra pelas regras).
function sanitizeCustomMultiattack(c){
  if(!c||!c.multiattackCustom)return null;
  const raw=c.multiattackCustom;
  if(!raw||!Array.isArray(raw.steps)){c.multiattackCustom=null;return null}
  const names=new Set((c.attacks||[]).map(a=>a.name));
  const steps=[];
  raw.steps.forEach(s=>{if(!s||!names.has(s.attackName))return;
    const times=Math.max(1,Math.min(6,Math.round(+s.times)||1));
    const prev=steps.find(x=>x.attackName===s.attackName);
    if(prev)prev.times=Math.min(6,prev.times+times);
    else steps.push({attackName:s.attackName,times})});
  if(!steps.length){c.multiattackCustom=null;return null}
  c.multiattackCustom={label:'Multiataque personalizado',steps};
  return c.multiattackCustom}
function multiattackSource(c){
  if(!c||c.kind==='player')return null;
  if(sanitizeCustomMultiattack(c))return'custom';
  if(c.multiattack&&Array.isArray(c.multiattack.steps)
    &&c.multiattack.steps.length)return'official';
  return null}
function effectiveMultiattack(c){
  const src=multiattackSource(c);
  if(src==='custom')return c.multiattackCustom;
  if(src==='official')return c.multiattack;
  return null}
function setCustomMultiattack(c,steps){
  if(!c||c.kind==='player'||!Array.isArray(steps))return null;
  c.multiattackCustom={label:'Multiataque personalizado',steps};
  const ok=sanitizeCustomMultiattack(c);
  if(ok)save();
  return ok}
function customMultiStepsOf(c){
  const cur=sanitizeCustomMultiattack(c);
  return cur?cur.steps.map(s=>({attackName:s.attackName,times:s.times})):[]}
// ----- Compêndio (runtime) -----
function addSpellToChar(spellName,charId){if(!isGM())return null;
  const entry=COMPENDIUM_SPELLS.find(s=>s.name===spellName);
  const c=S.chars.find(x=>x.id===charId);if(!entry||!c)return null;
  migrateCharStage3(c);
  if(c.spells.some(s=>s.name===entry.name)){
    showToast(c.name+' já tem '+entry.name+' na ficha.');return null}
  const spell=sanitizeSpell({...entry,id:uid()});
  c.spells.push(spell);save();renderChars();
  addChat('Sistema','📚 Magia <b>'+esc(spell.name)+'</b> adicionada à ficha de <b>'
    +esc(c.name)+'</b>.');
  return spell}
function addMonsterToScene(monsterName,opts){
  opts=opts||{};if(!isGM()||viewAsPlayer)return null;
  const entry=COMPENDIUM_MONSTERS.find(m=>m.name===monsterName);
  if(!entry)return null;
  const sc=opts.scene||scene();
  let name=entry.name,n=2;
  while(S.chars.some(c=>c.name===name))name=entry.name+' '+(n++);
  const sizeLabel=['','Pequeno','Grande','Enorme','Colossal'][entry.size||1]
    ||'Médio';
  const c=newChar('npc',name,entry.type+' · ND '+entry.cr+' ('+entry.xp
    +' XP)',Math.max(1,Math.round(crNum(entry.cr))||1),
    entry.hp,entry.ac,{...entry.attrs},entry.color,entry.desc);
  c.speedM=entry.speedM;c.goal=entry.desc;c.emoji=entry.emoji;
  c.size=sizeLabel;
  c.resistTypes=[...(entry.resist||[])];
  c.immuneTypes=[...(entry.immune||[])];
  c.vulnTypes=[...(entry.vuln||[])];
  const dv=/visão no escuro (\d+)/.exec(entry.senses||'');
  c.darkvisionM=dv?+dv[1]:0;
  c.traits=entry.traits.map(t=>t[0]+': '+t[1]).join('\n')
    +'\nSentidos: '+entry.senses+' · Idiomas: '+entry.langs
    +(entry.resist.length?'\nResistência a dano: '+entry.resist.join(', '):'')
    +(entry.immune.length?'\nImunidade a dano: '+entry.immune.join(', '):'')
    +(entry.vuln.length?'\nVulnerabilidade: '+entry.vuln.join(', '):'');
  c.features=entry.traits.map(t=>t[0]);
  const strong=ATTRS.filter(a=>entry.attrs[a]>=16).slice(0,3);
  strong.forEach(a=>c.saves[a]=true);
  if(entry.attrs.SAB>=12)c.skills.percepcao=1;
  if(entry.attrs.DES>=14)c.skills.furtividade=1;
  if(entry.attrs.FOR>=16)c.skills.atletismo=1;
  c.attacks=entry.attacks.map(a=>sanitizeAttack({...a,id:uid()}));
  c.multiattack=multiattackSequenceFor(entry);
  migrateCharStage3(c);
  (entry.spells||[]).forEach(spellName=>{
    const sp=COMPENDIUM_SPELLS.find(s=>s.name===spellName);
    if(sp&&!c.spells.some(s=>s.name===sp.name))
      c.spells.push(sanitizeSpell({...sp,id:uid()}))});
  if(c.spells.length&&c.spellcasting){
    const castAttr=entry.attrs.INT>=entry.attrs.SAB
      &&entry.attrs.INT>=entry.attrs.CAR?'INT'
      :entry.attrs.SAB>=entry.attrs.CAR?'SAB':'CAR';
    c.spellcasting.attr=castAttr;
    c.spellcasting.dcAdjust=monsterProf(entry)-charProfBonus(c);
    c.spellcasting.atkAdjust=monsterProf(entry)-charProfBonus(c)}
  S.chars.push(c);
  c.monsterSpecies=entry.name; // espécie do compêndio (foto da espécie)
  // anim17: a ficha nasce com a MESMA arte do token (foto da espécie
  // do mestre > retrato padrão TOKEN_ART), não só com a foto do
  // mestre — sem isso o cabeçalho da ficha mostrava a cor do monstro.
  if(!c.imgOff){const art=monsterArtFor(entry.name);
    if(art){c.img=art;c.imgOff=false}}
  const offset=sc.tokens.length%6;
  const x=opts.x!==undefined?opts.x:2+offset;
  const y=opts.y!==undefined?opts.y:2+offset;
  const t=tok(name,x,y,entry.hp,entry.ac,entry.color,
    {initMod:modOf(entry.attrs.DES),charId:c.id,size:entry.size||1});
  t.emoji=entry.emoji;t.darkvisionM=c.darkvisionM;
  if(!t.img)t.img='';
  t.hpMax=entry.hp;sc.tokens.push(t);
  if(sc===scene())selId=t.id;
  save();renderChars();renderEditor();draw();
  if(!opts.quiet)addChat('Sistema','👹 <b>'+esc(name)+'</b> entrou em <b>'
    +esc(sc.name)+'</b> com ficha NPC, ataques e traços prontos '
    +'(PV, CA e detalhes só na ficha do mestre).');
  return{c,token:t}}
// Busca do compêndio: texto normalizado (minúsculas, sem acentos) e
// termo sempre literal (includes, nunca regex) — "protecao" acha
// "Proteção", "cura+"/"(" não quebram nada. Paginação por "mostrar
// mais": trocar busca/filtro volta à primeira página sozinho
// (assinatura), então a lista nunca fica presa num recorte antigo.
function normSearchText(s){return String(s==null?'':s).toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
const COMP_PAGE_SPELLS=90,COMP_PAGE_MONSTERS=60;
let compView={spells:COMP_PAGE_SPELLS,monsters:COMP_PAGE_MONSTERS,sig:null};
function compShowMore(kind){
  if(kind==='monsters')compView.monsters+=COMP_PAGE_MONSTERS;
  else compView.spells+=COMP_PAGE_SPELLS;
  renderCompendium()}
function resetCompFilters(){
  const set=(id,v)=>{const e=$(id);if(e)e.value=v};
  set('#compSearch','');set('#compLevel','');set('#compClass','');
  set('#compCr','');set('#compType','');set('#compEnv','');
  compView.spells=COMP_PAGE_SPELLS;compView.monsters=COMP_PAGE_MONSTERS;
  compView.sig=null;
  renderCompendium()}
function renderCompendium(){const el=$('#compList');if(!el)return;
  // Visão de jogador (real ou prévia): a aba inteira fica marcada e
  // os controles de monstro/mestre somem por CSS próprio (anim11) —
  // não depende só da classe do body.
  const tabEl=$('#tab-compendium');
  const gmView=isGM()&&!viewAsPlayer;
  if(tabEl)tabEl.classList.toggle('comp-player',!gmView);
  const sel=$('#compCharSel');
  if(sel&&!gmView)sel.innerHTML=''; // sem nomes de NPC no DOM do jogador
  if(sel&&gmView){const prev=sel.value;
    sel.innerHTML=S.chars.map(c=>'<option value="'+c.id+'">'
      +esc(c.name)+(c.kind==='player'?' (jogador)':' (NPC)')+'</option>').join('');
    if(prev&&S.chars.some(c=>c.id===prev))sel.value=prev;
    else{const first=S.chars.find(c=>c.kind==='player');
      if(first)sel.value=first.id}}
  const qRaw=(($('#compSearch')||{}).value||'');
  const q=normSearchText(qRaw);
  const lvF=($('#compLevel')||{}).value||'',clF=($('#compClass')||{}).value||'';
  const crF=($('#compCr')||{}).value||'';
  const typeF=($('#compType')||{}).value||'';
  const envF=($('#compEnv')||{}).value||'';
  const sig=[q,lvF,clF,crF,typeF,envF,gmView?'gm':'pl'].join('|');
  if(compView.sig!==sig){compView.sig=sig;
    compView.spells=COMP_PAGE_SPELLS;compView.monsters=COMP_PAGE_MONSTERS}
  const spellsAll=COMPENDIUM_SPELLS.filter(s=>(lvF===''||s.level===+lvF)
    &&(!clF||(s.classes||[]).includes(clF))
    &&(!q||normSearchText(s.name+' '+s.school+' '+s.desc+' '+(s.classes||[]).map(classLabel).join(' ')
      +' '+(s.level===0?'truque':'nível '+s.level)).includes(q)))
    .sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name));
  const spells=spellsAll.slice(0,compView.spells);
  // Monstros: SÓ o mestre vê (nem na prévia "ver como jogador").
  let monstersHtml='';
  if(gmView){
    const monstersAll=COMPENDIUM_MONSTERS.filter(m=>
      (crF===''||m.cr===crF)&&(!typeF||m.type===typeF)
      &&(!envF||(m.env||[]).includes(envF))
      &&(!q||normSearchText(m.name+' '+m.type+' '+(m.env||[]).join(' ')+' '+m.desc)
        .includes(q)))
      .sort((a,b)=>crNum(a.cr)-crNum(b.cr)||a.name.localeCompare(b.name));
    const monsters=monstersAll.slice(0,compView.monsters);
    monstersHtml='<h3 style="font-size:14px;margin:12px 0 6px">👹 Monstros ('
      +monstersAll.length+' de '+COMPENDIUM_MONSTERS.length
      +') <span class="small">— só o mestre vê</span></h3>'
      +(monstersAll.length>monsters.length
        ?'<p class="small">Mostrando '+monsters.length+' de '+monstersAll.length
          +'.</p><button class="mini" data-comp-more="monsters" '
          +'title="Mostrar mais monstros">⬇️ Mostrar mais monstros ('
          +monsters.length+' de '+monstersAll.length+')</button>':'')
      +(monsters.map(monsterCardHtml).join('')
        ||'<p class="small">Nenhum monstro encontrado.</p>')}
  el.innerHTML='<h3 style="font-size:14px;margin:6px 0">✨ Magias ('+spellsAll.length+')</h3>'
    +(spellsAll.length>spells.length
      ?'<p class="small">Mostrando '+spells.length+' de '+spellsAll.length
        +'.</p><button class="mini" data-comp-more="spells" '
        +'title="Mostrar mais magias">⬇️ Mostrar mais magias ('
        +spells.length+' de '+spellsAll.length+')</button>':'')
    +(spells.map(s=>{const sp=sanitizeSpell(s);return '<div class="comp-card"><h4>'
      +esc(s.name)+'</h4><p class="small">'+esc(spellMetaLabel(sp))
      +(s.dmgFormula&&s.dmgFormula!=='0'?' · '+(s.effect==='cura'?'cura ':'dano ')
        +esc(s.dmgFormula)+(s.addMod?' + mod.':'')
        +(s.dmgType?' '+esc(s.dmgType):''):'')
      +(s.effect==='resistencia'?' · resistência de '+s.saveAttr
        +(s.halfOnSave?' (metade se passar)':' (sem metade)'):'')
      +(s.upcastFormula?' · ampliada: +'+esc(s.upcastFormula)+' por nível acima':'')
      +'</p><p class="small">'+esc(s.desc)+'</p>'
      +(gmView?'<button class="mini" data-comp-spell="'
        +esc(s.name)+'" title="Adicionar esta magia à ficha escolhida acima">➕ Adicionar à ficha</button>':'')
      +'</div>'}).join('')||'<p class="small">Nenhuma magia encontrada.</p>')
    +monstersHtml;
  el.querySelectorAll('[data-comp-spell]').forEach(b=>b.onclick=()=>
    addSpellToChar(b.dataset.compSpell,sel?sel.value:null));
  el.querySelectorAll('[data-comp-monster]').forEach(b=>b.onclick=()=>
    addMonsterToScene(b.dataset.compMonster));
  el.querySelectorAll('[data-comp-photo]').forEach(inp=>inp.onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    const name=inp.dataset.compPhoto;
    try{const data=await monsterPhotoFileToDataUrl(f);
      if(setMonsterPhoto(name,data)){save();renderCompendium();renderChars();draw();
        addChat('Sistema','🖼️ Foto da espécie <b>'+esc(name)+'</b> definida: os próximos que entrarem já nascem com ela.')}
      else showToast('⚠️ Não consegui guardar a foto da espécie.')}
    catch(err){alert('❌ Não consegui usar essa imagem ('+((err&&err.message)||err)+').')}});
  el.querySelectorAll('[data-comp-photo-rm]').forEach(b=>b.onclick=()=>{
    const name=b.dataset.compPhotoRm;
    if(setMonsterPhoto(name,null)){save();renderCompendium();renderChars();draw();
      addChat('Sistema','↩️ Foto da espécie <b>'+esc(name)+'</b> removida: voltou ao padrão.')}});
  el.querySelectorAll('[data-comp-more]').forEach(b=>b.onclick=()=>
    compShowMore(b.dataset.compMore))}


// ============================================================
// ETAPA 6 — MONSTROS: lendárias, recarga, regeneração, auras
// e condições dos ataques (Livro dos Monstros).
// Dados em js/04: MONSTER_LEGENDARY, MONSTER_RECHARGE,
// MONSTER_REGEN, MONSTER_AURAS e m.multiattackData.
// Estado na ficha do NPC: c.legendaryResistUsed (dia),
// c.legendaryPointsUsed (rodada), c.rechargeUsed {ataque:true},
// c.dmgTypesSinceRegen [tipos]. Monstro continua só do mestre:
// nada disso entra no payload do jogador (buildPlayerState já
// reduz NPC a cartão mínimo).
// ============================================================
function legendaryDataFor(c){
  if(!c||!c.monsterSpecies)return null;
  return (typeof MONSTER_LEGENDARY!=='undefined'
    &&MONSTER_LEGENDARY[c.monsterSpecies])||null}
function legendaryResistMax(c){
  const d=legendaryDataFor(c);return d?+d.resist||0:0}
function legendaryResistLeft(c){
  return Math.max(0,legendaryResistMax(c)
    -(+((c&&c.legendaryResistUsed)||0)))}
function legendaryPointsMax(c){
  const d=legendaryDataFor(c);
  return d&&Array.isArray(d.actions)&&d.actions.length?3:0}
function legendaryPointsLeft(c){
  return Math.max(0,legendaryPointsMax(c)
    -(+((c&&c.legendaryPointsUsed)||0)))}
function monsterRechargeMin(c,atk){
  if(!c||!atk)return 0;
  const tab=(typeof MONSTER_RECHARGE!=='undefined'
    &&c.monsterSpecies&&MONSTER_RECHARGE[c.monsterSpecies])||{};
  if(tab[atk.name])return +tab[atk.name];
  const src=String(atk.name||'')+' '+String(atk.props||'');
  const m=/recarrega no (\d+)\s*-\s*6|recarga (\d+)\s*-\s*6/i.exec(src);
  return m?+(m[1]||m[2]):0}
function rechargeAvailable(c,atk){
  if(!monsterRechargeMin(c,atk))return true;
  return !(c.rechargeUsed&&c.rechargeUsed[atk.name])}
function monsterRegenFor(c){
  if(!c||!c.monsterSpecies)return null;
  return (typeof MONSTER_REGEN!=='undefined'
    &&MONSTER_REGEN[c.monsterSpecies])||null}
function monsterAuraSources(){
  if(typeof MONSTER_AURAS==='undefined')return[];
  const out=[];
  S.chars.forEach(ch=>{
    const a=MONSTER_AURAS[ch.monsterSpecies];
    if(a&&ch.hp>0)out.push({char:ch,aura:a})});
  return out}
// ---------- Início do turno do monstro ----------
function processMonsterTurnStart(c,token,opts){opts=opts||{};
  if(!c||c.kind==='player')return;
  const dice=makeDice(opts);
  // ⭐ Pontos de ação lendária renovam no início do turno dele.
  if(legendaryPointsMax(c)>0&&(+c.legendaryPointsUsed||0)>0){
    c.legendaryPointsUsed=0;
    actionChat('Sistema','⭐ <b>'+esc(c.name)+'</b>: pontos de '
      +'ação lendária renovados (<b>3</b>).',opts)}
  // 🔋 Recarga: 1d6 por habilidade em recarga.
  (c.attacks||[]).forEach(atk=>{
    const min=monsterRechargeMin(c,atk);
    if(!min||!(c.rechargeUsed&&c.rechargeUsed[atk.name]))return;
    const r=dice.die(6);
    if(r>=min){delete c.rechargeUsed[atk.name];
      actionChat('Sistema','🔋 <b>'+esc(c.name)+'</b> rolou '
        +'<b>'+r+'</b> — <b>'+esc(atk.name)+'</b> '
        +'<b>RECARREGOU</b> ('+min+'-6).',opts)}
    else actionChat('Sistema','🔋 <b>'+esc(c.name)+'</b> rolou '
      +'<b>'+r+'</b> — <b>'+esc(atk.name)+'</b> continua em '
      +'recarga ('+min+'-6).',opts)});
  // 💚 Regeneração (com a trava por tipo de dano do livro).
  const regen=monsterRegenFor(c);
  if(regen&&c.hp>0&&c.hp<(+c.hpMax||0)){
    const taken=c.dmgTypesSinceRegen||[];
    const blockedBy=(regen.blockTypes||[])
      .find(t=>taken.includes(t));
    if(blockedBy)
      actionChat('Sistema','💚 <b>'+esc(c.name)+'</b> NÃO '
        +'regenera neste turno — sofreu dano de <b>'
        +esc(blockedBy)+'</b> (trava da regeneração).',opts);
    else{const heal=Math.min(regen.amount,(+c.hpMax||0)-c.hp);
      if(heal>0){applyHealToPool(c,heal);syncTokenHp(c);
        actionChat('Sistema','💚 <b>Regeneração</b>: <b>'
          +esc(c.name)+'</b> recupera <b>'+heal+'</b> PV '
          +'(início do turno).',opts)}}}
  c.dmgTypesSinceRegen=[];
  // 🌋 Auras: quem começa o turno no raio sofre o efeito.
  monsterAuraSources().forEach(({char:src,aura})=>{
    if(src.id===c.id)return;
    const srcTok=findCharToken(src);
    if(!srcTok||!token)return;
    if(tokenDistanceM(srcTok,token)>aura.radiusM+1e-9)return;
    if(aura.kind==='damage'){
      actionChat('Sistema','🌋 <b>'+esc(aura.label)+'</b> de '
        +'<b>'+esc(src.name)+'</b>: <b>'+esc(c.name)
        +'</b> começa o turno no raio e sofre <b>'+aura.amount
        +'</b> de dano de '+esc(aura.dmgType)+'.',opts);
      damageChar(c,aura.amount,{dmgType:aura.dmgType,
        sourceKind:'aura',source:aura.label+' de '+src.name,
        attackerChar:src,attackerToken:srcTok,...opts})}
    else if(aura.kind==='fear'){
      if(c.auraFearImmuneFrom===src.id)return;
      const sr=saveRollForTarget(c,token,aura.attr,dice,
        {dc:aura.dc});
      const passed=sr.forcedPass
        ||(!sr.autoFail&&sr.roll.total>=aura.dc);
      if(passed){c.auraFearImmuneFrom=src.id;
        actionChat('Sistema','😱 <b>'+esc(aura.label)+'</b>: '
          +'<b>'+esc(c.name)+'</b> resiste '+aura.attr+': ['
          +sr.roll.pick+'] = <b>'+sr.roll.total+'</b> vs CD '
          +aura.dc+' → ✅ <b>resistiu</b> (imune a esta aura '
          +'por 24 h).',opts)}
      else{
        const expA=expiryForEffect({expiry:'startNextTurnCaster'},
          token,token,{rounds:null,
            label:'até o início do próximo turno dele'});
        applyActiveEffect(c,token,{key:'aura-medo',
          name:'😱 '+aura.label,icon:'😱',condition:aura.cond,
          casterCharId:src.id,casterName:src.name,
          ...(expA||{manualDuration:true}),
          note:'Amedrontado pela aura de '+src.name
            +' enquanto o vir.'},{silent:true});
        actionChat('Sistema','😱 <b>'+esc(aura.label)+'</b>: '
          +'<b>'+esc(c.name)+'</b> resiste '+aura.attr+': ['
          +sr.roll.pick+'] = <b>'+sr.roll.total+'</b> vs CD '
          +aura.dc+' → ❌ <b>AMEDRONTADO</b> até o início do '
          +'próximo turno dele.',opts)}}});
  save()}
// ---------- Ações lendárias ----------
function useLegendaryAction(c,idx,opts){opts=opts||{};
  const d=legendaryDataFor(c);
  if(!d||!Array.isArray(d.actions)||!d.actions[idx])
    return{blocked:true,reason:'sem lendária'};
  const act=d.actions[idx],name=act[0],cost=+act[1]||1,
    attackName=act[2]||'';
  if(!isGM())return{blocked:true,reason:'só o mestre'};
  if(!S.combat.active){
    showToast('⭐ Ação lendária só durante o combate.');
    return{blocked:true,reason:'sem combate'}}
  const tk=findCharToken(c);
  if(tk&&isTokenTurn(tk)){
    actionChat('Sistema','⭐ <b>'+esc(c.name)+'</b>: ação '
      +'lendária só vale no <b>fim do turno de outra '
      +'criatura</b> — no turno dele, usa as ações normais.',
      opts);
    return{blocked:true,reason:'turno dele'}}
  if(legendaryPointsLeft(c)<cost){
    actionChat('Sistema','⭐ <b>'+esc(c.name)+'</b> está sem '
      +'pontos lendários p/ <b>'+esc(name)+'</b> (custa '
      +cost+'; restam '+legendaryPointsLeft(c)+').',opts);
    return{blocked:true,reason:'sem pontos'}}
  let target=null;
  if(attackName){target=opts.targetTokenId
      ?tokenByIdAnyScene(opts.targetTokenId)
      :currentTargetToken(opts);
    if(!target){showToast('🎯 Marque o alvo antes da ação '
      +'lendária de ataque.');
      return{blocked:true,reason:'sem alvo'}}}
  c.legendaryPointsUsed=(+c.legendaryPointsUsed||0)+cost;
  actionChat(c.name,'⭐ <b>AÇÃO LENDÁRIA — '+esc(name)
    +'</b> ('+cost+' ponto'+(cost>1?'s':'')+'; restam '
    +legendaryPointsLeft(c)+').',opts);
  if(attackName==='__asa'){
    // 🪽 Ataque com a Asa (dragões): quem está a até 3 m faz
    // DES contra a CD do sopro ou toma 2d6+FOR e cai.
    const sopro=(c.attacks||[]).find(a=>/sopro/i.test(a.name));
    const dcm=sopro?/CD\s*(\d+)/.exec(String(sopro.props||'')):null;
    const dc=dcm?+dcm[1]:15;
    const dice=makeDice(opts);
    const alvos=scene().tokens.filter(t=>t.id!==(tk&&tk.id)
      &&(!tk||tokenDistanceM(tk,t)<=3+1e-9)
      &&(t.hp===undefined||t.hp>0));
    if(!alvos.length)actionChat('Sistema','🪽 <b>Ataque com a '
      +'Asa</b>: nenhuma criatura a até 3 m.',opts);
    alvos.forEach(t=>{
      const tc=charOfToken(t);
      const sr=saveRollForTarget(tc,t,'DES',dice,{dc});
      const passed=sr.forcedPass
        ||(!sr.autoFail&&sr.roll.total>=dc);
      if(passed){actionChat('Sistema','🪽 <b>'+esc(t.name)
        +'</b> resiste DES: ['+sr.roll.pick+'] = <b>'
        +sr.roll.total+'</b> vs CD '+dc+' → ✅ de pé.',opts);
        return}
      const dr=dice.die(6)+dice.die(6);
      const amount=dr+Math.max(0,modOf(c.attrs.FOR));
      actionChat('Sistema','🪽 <b>'+esc(t.name)+'</b> resiste '
        +'DES: ['+sr.roll.pick+'] = <b>'+sr.roll.total
        +'</b> vs CD '+dc+' → ❌ <b>'+amount+'</b> de dano '
        +'contundente e <b>CAÍDO</b>!',opts);
      if(tc){addCharConditions(tc,['caido']);
        damageChar(tc,amount,{dmgType:'contundente',
          sourceKind:'lendaria',source:'Ataque com a Asa',
          attackerChar:c,attackerToken:tk,...opts})}
      else{t.conditions=[...tokenConds(t),'caido'];
        damageToken(t,amount,{dmgType:'contundente',
          source:'Ataque com a Asa',...opts})}})}
  else if(attackName){
    const atk=(c.attacks||[]).find(a=>a.name===attackName);
    if(atk)performAttack(c,atk.id,null,{...opts,force:true,
      targetTokenId:target.id,legendaryAction:true});
    else actionChat('Sistema','⭐ <b>'+esc(name)+'</b>: o '
      +'ataque <b>'+esc(attackName)+'</b> não está na ficha '
      +'— o mestre conduz.',opts)}
  else actionChat('Sistema','⭐ <b>'+esc(name)+'</b>: efeito '
    +'conforme o Livro dos Monstros (o mestre aplica o '
    +'resultado na mesa).',opts);
  save();renderChars();renderActionBar();draw();
  return{used:true,name,cost}}
// ---------- Condições dos ataques (riders) ----------
// Lê o texto do ataque (props): "resist. CON CD 10 ou
// paralisado", "derruba se falhar em FOR CD 11", "agarra",
// "agarra e contido", "agarra; atordoa". Sem CD no texto, a CD
// é 8 + proficiência + mod. do atributo do rider (padrão dos
// ataques de monstro do livro).
function monsterRiderFor(atk){
  const props=String((atk&&atk.props)||'');
  if(!props||(+atk.rangeM||1.5)>3)return[];
  const riders=[];
  const dcm=/CD\s*(\d+)/.exec(props);
  const dc=dcm?+dcm[1]:null;
  const attrM=/(FOR|DES|CON|INT|SAB|CAR)\s*CD/i.exec(props);
  const attrTxt=attrM?attrM[1]:null;
  if(/paralis/i.test(props))
    riders.push({kind:'cond',cond:'paralisado',
      attr:attrTxt||'CON',dc});
  else if(/envenenado/i.test(props)&&dc)
    riders.push({kind:'cond',cond:'envenenado',attr:'CON',dc});
  if(/derruba/i.test(props)
     ||(/ca[íi]do/i.test(props)&&/resist/i.test(props)))
    riders.push({kind:'cond',cond:'caido',attr:'FOR',dc});
  if(/agarra/i.test(props)){
    riders.push({kind:'grapple',contido:/contido/i.test(props)});
    if(/atordoa/i.test(props))
      riders.push({kind:'cond',cond:'atordoado',attr:'INT',dc})}
  return riders}
function monsterRiderOnHit(c,atk,info,dice,opts){opts=opts||{};
  const riders=monsterRiderFor(atk);
  const tCh=info.targetChar,tTk=info.targetToken;
  if(!riders.length||!tTk)return;
  riders.forEach(r=>{
    if(r.kind==='grapple'){
      if(tCh)applyActiveEffect(tCh,tTk,{key:'agarrado',
        name:'Agarrado',icon:'✊',condition:'agarrado',
        casterCharId:c.id,casterName:c.name,
        grapplerTokenId:info.attackerToken
          ?info.attackerToken.id:null,
        durationLabel:'até escapar/soltar',manualDuration:true,
        note:'Agarrado pelo ataque '+atk.name+' de '+c.name
          +': deslocamento 0. Escapar = ação (Atletismo/'
          +'Acrobacia × Atletismo de quem agarra).'},
        {silent:true});
      else if(!tokenConds(tTk).includes('agarrado'))
        tTk.conditions=[...tokenConds(tTk),'agarrado'];
      if(r.contido){
        if(tCh)applyActiveEffect(tCh,tTk,{key:'contido-ataque',
          name:'Contido (ataque)',icon:'🕸️',condition:'contido',
          casterCharId:c.id,casterName:c.name,
          durationLabel:'enquanto agarrado',manualDuration:true,
          note:'Contido pelo ataque '+atk.name+' de '+c.name
            +' enquanto durar o agarrão.'},{silent:true});
        else if(!tokenConds(tTk).includes('contido'))
          tTk.conditions=[...tokenConds(tTk),'contido']}
      actionChat(c.name,'✊ <b>'+esc(tTk.name)+'</b> foi '
        +'<b>AGARRADO</b> pelo ataque <b>'+esc(atk.name)
        +'</b>'+(r.contido?' e está <b>CONTIDO</b>':'')
        +' — deslocamento 0 até escapar.',opts);
      return}
    const dc=r.dc||(8+charProfBonus(c)
      +modOf(c.attrs[r.attr]||10));
    const sr=saveRollForTarget(tCh,tTk,r.attr,dice,{dc});
    const passed=sr.forcedPass
      ||(!sr.autoFail&&sr.roll.total>=dc);
    const condName=(conditionDef(r.cond)||[])[2]||r.cond;
    if(passed){actionChat(c.name,'🛡️ <b>'+esc(tTk.name)
      +'</b> resiste '+r.attr+' contra <b>'+esc(atk.name)
      +'</b>: ['+sr.roll.pick+'] = <b>'+sr.roll.total
      +'</b> vs CD '+dc+' → ✅ resistiu a <b>'+esc(condName)
      +'</b>.',opts);return}
    if(tCh)applyActiveEffect(tCh,tTk,
      {key:'cond-ataque-'+r.cond,
       name:'👹 '+condName+' ('+atk.name+')',icon:'👹',
       condition:r.cond,casterCharId:c.id,casterName:c.name,
       durationLabel:'até o mestre encerrar',manualDuration:true,
       note:'Condição do ataque '+atk.name+' de '+c.name
         +' (resistência '+r.attr+' CD '+dc+' falhou).'},
      {silent:true});
    else if(!tokenConds(tTk).includes(r.cond))
      tTk.conditions=[...tokenConds(tTk),r.cond];
    actionChat(c.name,'🛡️ <b>'+esc(tTk.name)+'</b> resiste '
      +r.attr+' contra <b>'+esc(atk.name)+'</b>: ['
      +sr.roll.pick+'] = <b>'+sr.roll.total+'</b> vs CD '+dc
      +' → ❌ <b>'+esc(condName.toUpperCase())+'</b>!',opts)});
  save();renderChars();draw()}
