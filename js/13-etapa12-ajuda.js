/* As Chaves de Cinza — ETAPA 12 (Ajuda e memória da sessão).
   Script clássico, carregado depois do 12 e antes do boot (08).

   1) GUIA DO TURNO (🧭): na barra de ações, um quadro que lê a
      economia REAL do turno (entryEcon/movementBudgetM) e a
      ficha (ataques, magias por tempo de conjuração, botões de
      característica de classe, 2ª arma, poção com a regra da
      mesa) e diz o que AINDA dá para fazer — ex.: "você tem
      ação bônus: 🔥 Fúria". Não é decorativo: opção com 0 uso
      some da lista, magia sem espaço não é sugerida, e o que já
      foi gasto aparece marcado como usado.
   2) RESUMO DA SESSÃO (📜, só o mestre): durante o jogo, os
      ganchos em js/03 (combate, quedas/mortes/levantadas),
      js/05 (XP) e js/10 (itens/moedas entregues) gravam
      eventos PÚBLICOS em S.sessionLog — nada de rolagem
      secreta, nota secreta ou ficha de monstro entra. O botão
      📜 Resumo monta o texto em formato de WhatsApp (combates,
      quem caiu, XP, itens e onde pararam), editável antes de
      copiar. O log NÃO viaja no payload do jogador
      (buildPlayerState é lista branca e não o inclui) e é
      preservado local quando o estado remoto é aplicado,
      igual ao diário.
   3) TUTORIAL DE 1 MINUTO (🎓): cartões passo a passo para
      jogador novo (mover, atacar, magias, turno, dados,
      celular). Abre SOZINHO na primeira vez que um JOGADOR
      entra neste navegador (localStorage) e pode ser reaberto
      pelo botão 🎓 Tutorial no topo.
*/

// ============================================================
// PARTE 1 — MEMÓRIA DA SESSÃO (eventos públicos)
// ============================================================
function sessionLogList(){
  if(!Array.isArray(S.sessionLog))S.sessionLog=[];
  return S.sessionLog}
function sessionEvent(type,data){
  const log=sessionLogList();
  log.push({t:Date.now(),type:type,...(data||{})});
  if(log.length>500)S.sessionLog=log.slice(-500);
  if(typeof save==='function')save();
  return log[log.length-1]}
// Inimigos derrotados: só os que os jogadores viram cair —
// token visível na cena (token oculto do mestre não entra).
function sessionFoePublic(token){
  return !!token&&token.visible!==false}

// ============================================================
// PARTE 2 — GUIA DO TURNO
// ============================================================
// Classifica os botões de característica de classe pelo custo
// escrito no próprio botão (o gerador escreve "ação bônus ·
// N uso(s)…" / "ação · …" no sub). Botão já ativo (state 'on')
// ou com 0 uso não vira sugestão.
function guideFeatureOptions(c){
  const out={action:[],bonus:[]};
  if(!c||typeof classFeatureButtons!=='function')return out;
  classFeatureButtons(c).forEach(d=>{
    if(!d||d.state==='on')return;
    const sub=String(d.sub||'');
    if(/·\s*0 uso/.test(sub))return;
    const label=(d.icon?d.icon+' ':'')+d.label;
    if(/ação bônus/i.test(sub))out.bonus.push(label);
    else if(/^ação\b/i.test(sub))out.action.push(label)});
  return out}
function guidePotionName(c){
  if(!c||!S.settings||!S.settings.potionBonusAction)return '';
  const it=(Array.isArray(c.items)?c.items:[])
    .find(i=>i&&(+i.qty||0)>0&&/poção/i.test(String(i.name||'')));
  return it?String(it.name):''}
function turnGuideFor(c,token,entry){
  if(!c||!token)return null;
  if(!S.combat||!S.combat.active)return{inCombat:false};
  if(!entry)return{inCombat:true,inInitiative:false};
  const econ=entryEcon(entry);
  const myTurn=isTokenTurn(token);
  const budget=movementBudgetM(entry,token);
  const g={inCombat:true,inInitiative:true,myTurn:myTurn,
    name:c.name,turnName:(currentCombatEntry()||{}).name||'',
    moveBudgetM:budget,
    moveLeftM:Math.max(0,budget-(+econ.moveUsedM||0)),
    dashCount:+econ.dashCount||0,
    prone:(typeof tokenConds==='function')
      ?tokenConds(token).includes('caido'):false,
    actionUsed:!!econ.actionUsed,bonusUsed:!!econ.bonusUsed,
    reactionUsed:!!econ.reactionUsed,
    readied:econ.readied||null,
    actionOptions:[],bonusOptions:[],reactionOptions:[]};
  const feats=guideFeatureOptions(c);
  if(myTurn&&!g.actionUsed){
    (Array.isArray(c.attacks)?c.attacks:[])
      .forEach(a=>g.actionOptions.push('⚔️ '+a.name));
    (Array.isArray(c.spells)?c.spells:[]).forEach(sp=>{
      if(spellActionKind(sp)==='action'
        &&(sp.level===0||hasSlotFor(c,sp)))
        g.actionOptions.push('✨ '+sp.name)});
    feats.action.forEach(x=>g.actionOptions.push(x));
    g.actionOptions.push('🏃 Disparada · 💨 Desengajar · '
      +'🛡️ Esquiva · 🤝 Ajudar · 🙈 Esconder · 🔍 Procurar · '
      +'⏳ Preparar · ✋ Usar objeto')}
  if(!g.bonusUsed){
    (Array.isArray(c.spells)?c.spells:[]).forEach(sp=>{
      if(spellActionKind(sp)==='bonus'
        &&(sp.level===0||hasSlotFor(c,sp)))
        g.bonusOptions.push('✨ '+sp.name)});
    feats.bonus.forEach(x=>g.bonusOptions.push(x));
    if(typeof twoWeaponPair==='function'){
      const pair=twoWeaponPair(c);
      if(pair&&pair.off)g.bonusOptions.push(
        '🗡️🗡️ 2ª arma ('+pair.off.name+')')}
    const pot=guidePotionName(c);
    if(pot)g.bonusOptions.push('🧪 beber '+pot
      +' (regra da mesa: ação bônus)')}
  if(!g.reactionUsed){
    (Array.isArray(c.spells)?c.spells:[]).forEach(sp=>{
      if(spellActionKind(sp)==='reaction'
        &&(sp.level===0||hasSlotFor(c,sp)))
        g.reactionOptions.push('✨ '+sp.name)});
    g.reactionOptions.push('⚔️ Ataque de oportunidade');
    if(g.readied)g.reactionOptions.push(
      '⏳ disparar a ação preparada')}
  return g}
function turnGuideHtml(c,token,entry){
  const g=turnGuideFor(c,token,entry);
  if(!g||!g.inCombat||!g.inInitiative)return '';
  if(!g.myTurn){
    return '<div class="turn-guide">🧭 <b>Guia:</b> turno de '
      +'<b>'+esc(g.turnName||'outro')+'</b> · sua <b>reação</b> está '
      +(g.reactionUsed?'<b>usada</b>'
        :'<b>livre</b> — '+g.reactionOptions.map(esc).join(' · '))
      +'</div>'}
  const lines=[];
  lines.push('🏃 <b>Movimento:</b> '
    +(g.moveLeftM>0.05
      ?'restam <b>'+fmtM1(g.moveLeftM)+' m</b> de '
        +fmtM1(g.moveBudgetM)+' m'
      :'<b>esgotado</b> neste turno')
    +(g.dashCount?'<br>🏃 Disparada já usada (deslocamento extra ativo)':'')
    +(g.prone?'<br>⬆️ Você está <b>Caído</b>: levantar custa '
      +'metade do deslocamento':''));
  lines.push('🎬 <b>Ação:</b> '+(g.actionUsed
    ?'✅ usada neste turno'
    :'<b>livre</b> — '+g.actionOptions.map(esc).join(' · ')));
  lines.push('⚡ <b>Ação bônus:</b> '+(g.bonusUsed
    ?'✅ usada neste turno'
    :g.bonusOptions.length
      ?'<b>livre</b> — você tem ação bônus: '
        +g.bonusOptions.map(esc).join(' · ')
      :'<b>livre</b> (nada específico na ficha — vale o botão '
        +'⚡ Gastar ação bônus)'));
  lines.push('↩️ <b>Reação:</b> '+(g.reactionUsed
    ?'✅ usada (volta no seu turno)'
    :'<b>livre</b> — '+g.reactionOptions.map(esc).join(' · ')));
  const done=g.actionUsed&&g.bonusUsed
    &&g.moveLeftM<=0.05;
  return '<div class="turn-guide">🧭 <b>Guia do turno de '
    +esc(g.name)+'</b><br>'+lines.join('<br>')
    +(done?'<br>✔️ <b>Turno completo</b> — pode encerrar '
      +'com ⏭ Encerrar turno.':'')
    +'</div>'}

// ============================================================
// PARTE 3 — RESUMO DA SESSÃO (WhatsApp)
// ============================================================
function buildSessionSummary(){
  const log=sessionLogList();
  const out=[];
  const hoje=new Date().toLocaleDateString('pt-BR');
  out.push('📜 *As Chaves de Cinza — Resumo da sessão ('+hoje+')*');
  // Combates: encerrados (com rodadas) + um em andamento.
  const ends=log.filter(e=>e.type==='combat-end');
  const starts=log.filter(e=>e.type==='combat-start').length;
  if(ends.length||starts>ends.length){
    const parts=ends.map((e,i)=>
      'combate '+(i+1)+' ('+(+e.rounds||1)+' rodada(s))');
    if(starts>ends.length)parts.push('um combate em andamento');
    out.push('⚔️ *Combates:* '+parts.join(' · '))}
  // Inimigos derrotados (públicos).
  const foes=log.filter(e=>e.type==='foe-down');
  if(foes.length){
    const count={};foes.forEach(e=>{count[e.name]=(count[e.name]||0)+1});
    out.push('🏆 *Inimigos derrotados:* '+Object.entries(count)
      .map(([n,q])=>n+(q>1?' ×'+q:'')).join(', '))}
  // Quem caiu / morreu / levantou.
  const downs=log.filter(e=>e.type==='down');
  const deaths=new Set(log.filter(e=>e.type==='death')
    .map(e=>e.name));
  const ups=new Set(log.filter(e=>e.type==='up').map(e=>e.name));
  if(downs.length){
    const count={};downs.forEach(e=>{count[e.name]=(count[e.name]||0)+1});
    out.push('💀 *Quem caiu:* '+Object.entries(count)
      .map(([n,q])=>{let s=n+(q>1?' ('+q+'×)':'');
        if(deaths.has(n))s+=' — ☠️ morreu';
        else if(ups.has(n))s+=' — levantou depois';
        return s}).join(' · '))}
  // XP por personagem (soma da sessão + total atual da ficha).
  const xpEv=log.filter(e=>e.type==='xp'&&(+e.amount||0)>0);
  if(xpEv.length){
    const sum={};xpEv.forEach(e=>{sum[e.name]=(sum[e.name]||0)+(+e.amount||0)});
    out.push('⭐ *XP ganho:* '+Object.entries(sum).map(([n,v])=>{
      const c=S.chars.find(x=>x.name===n);
      return n+' +'+v+(c?' (total '+c.xp+')':'')}).join(' · '))}
  // Itens e moedas entregues pelo mestre.
  const itemEv=log.filter(e=>e.type==='item');
  if(itemEv.length){
    const byChar={};
    itemEv.forEach(e=>{(byChar[e.name]=byChar[e.name]||[])
      .push(e.item+(+e.qty>1?' ×'+e.qty:''))});
    out.push('🎒 *Itens recebidos:* '+Object.entries(byChar)
      .map(([n,arr])=>n+': '+arr.join(', ')).join(' · '))}
  const coinEv=log.filter(e=>e.type==='coins');
  if(coinEv.length&&typeof formatPc==='function'){
    const byChar={};
    coinEv.forEach(e=>{byChar[e.name]=(byChar[e.name]||0)
      +(+e.pc||0)});
    out.push('💰 *Moedas recebidas:* '+Object.entries(byChar)
      .map(([n,v])=>n+': '+formatPc(v)).join(' · '))}
  // Onde pararam: cena atual (+ combate/rodada, se rolando).
  const sc=(typeof scene==='function')?scene():null;
  out.push('📍 *Paramos em:* '+(sc?sc.name:'—')
    +(S.combat&&S.combat.active
      ?' — ⚔️ combate em andamento, rodada '+S.combat.round:''));
  if(log.length===0)
    out.push('_(nada registrado nesta sessão ainda — o resumo '
      +'se enche sozinho conforme o jogo anda: combates, '
      +'quedas, XP e itens entregues)_');
  return out.join('\n')}
function openSessionSummary(){
  const ov=$('#sessionSummaryOverlay');if(!ov)return;
  const ta=$('#sessionSummaryText');
  if(ta)ta.value=buildSessionSummary();
  ov.classList.add('on')}
function closeSessionSummary(){
  const ov=$('#sessionSummaryOverlay');
  if(ov)ov.classList.remove('on')}
async function copySessionSummary(){
  const ta=$('#sessionSummaryText');if(!ta)return false;
  const txt=ta.value;
  let okCopy=false;
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      await navigator.clipboard.writeText(txt);okCopy=true}
  }catch(e){}
  if(!okCopy){
    ta.focus();ta.select();
    try{okCopy=!!document.execCommand('copy')}catch(e){}}
  if(typeof showToast==='function')showToast(okCopy
    ?'📋 Resumo copiado — é só colar no WhatsApp!'
    :'📋 Não consegui copiar sozinho: o texto está '
      +'selecionado, usa Ctrl+C.');
  return okCopy}
function startNewSessionLog(){
  if(!isGM())return false;
  if(!confirm('Começar uma sessão nova? O registro da sessão '
    +'atual (combates, quedas, XP e itens) é apagado e o '
    +'próximo resumo começa do zero.'))return false;
  S.sessionLog=[];
  if(typeof save==='function')save();
  const ta=$('#sessionSummaryText');
  if(ta)ta.value=buildSessionSummary();
  if(typeof showToast==='function')
    showToast('📜 Sessão nova: registro zerado.');
  return true}

// ============================================================
// PARTE 4 — TUTORIAL DE 1 MINUTO (jogador novo)
// ============================================================
const TUTORIAL_STEPS=[
  {icon:'👋',title:'Bem-vindo à mesa!',
   text:'Este é o seu personagem no mapa. O mestre conduz o '
    +'mundo; você decide o que o seu personagem faz. Este '
    +'passeio leva 1 minuto.'},
  {icon:'🖱️',title:'Mover o personagem',
   text:'Arraste o seu token pelo mapa (ou use as setas/WASD '
    +'no computador). Paredes e portas fechadas bloqueiam de '
    +'verdade; clique numa porta para abrir. No celular, o '
    +'botão 🎮 Controle tem um direcional.'},
  {icon:'⚔️',title:'Atacar',
   text:'Toque no seu token: a barra de ações abre embaixo. '
    +'Escolha um ataque e depois toque no alvo no mapa (a '
    +'mira confere alcance e linha de visão). Acerto, dano e '
    +'críticos rolam sozinhos no chat.'},
  {icon:'✨',title:'Magias',
   text:'Na mesma barra ficam as suas magias. Truques não '
    +'gastam nada; magias gastam espaço do nível dela (o '
    +'botão avisa quando acaba). Concentração e efeitos '
    +'valem de verdade.'},
  {icon:'🧭',title:'Seu turno',
   text:'No seu turno você tem: 🏃 movimento, 🎬 1 ação, '
    +'⚡ 1 ação bônus e ↩️ 1 reação. O 🧭 Guia do turno, no '
    +'topo da barra de ações, mostra o que AINDA dá para '
    +'fazer — ex.: "você tem ação bônus: Fúria".'},
  {icon:'🎲',title:'Dados e chat',
   text:'Role no chat com /r 2d6+3 (ou /r d20 vantagem). '
    +'Sussurre com /s Nome mensagem. Se o seu personagem '
    +'cair a 0 PV, os testes de morte aparecem na ficha: '
    +'3 sucessos estabiliza, 3 falhas… ☠️'},
  {icon:'📱',title:'Pronto!',
   text:'No celular, o 🎮 Controle junta personagem, '
    +'movimento, ataques, magias e dados em botões grandes. '
    +'Bom jogo — e qualquer dúvida, chama o mestre! 🗝️'}];
let tutorialIdx=0;
function tutorialStepCount(){return TUTORIAL_STEPS.length}
function renderTutorialStep(){
  const st=TUTORIAL_STEPS[tutorialIdx];if(!st)return;
  const card=$('#tutorialCard');if(!card)return;
  card.innerHTML='<div class="tut-icon">'+st.icon+'</div>'
    +'<h3>'+esc(st.title)+'</h3><p>'+esc(st.text)+'</p>'
    +'<p class="small">Passo '+(tutorialIdx+1)+' de '
    +TUTORIAL_STEPS.length+'</p>';
  const prev=$('#tutPrev'),next=$('#tutNext');
  if(prev)prev.disabled=tutorialIdx===0;
  if(next)next.textContent=
    tutorialIdx===TUTORIAL_STEPS.length-1
      ?'✔ Concluir':'Próximo ➜'}
function openTutorial(){
  tutorialIdx=0;renderTutorialStep();
  const ov=$('#tutorialOverlay');
  if(ov)ov.classList.add('on')}
function closeTutorial(){
  const ov=$('#tutorialOverlay');
  if(ov)ov.classList.remove('on');
  try{localStorage.setItem('vtt-tutorial-visto','1')}catch(e){}}
function tutorialNext(){
  if(tutorialIdx>=TUTORIAL_STEPS.length-1){closeTutorial();return}
  tutorialIdx++;renderTutorialStep()}
function tutorialPrev(){
  if(tutorialIdx>0)tutorialIdx--;
  renderTutorialStep()}
function tutorialSeen(){
  try{return !!localStorage.getItem('vtt-tutorial-visto')}
  catch(e){return true}}
// Abertura automática: só para JOGADOR (não mestre), uma vez
// por navegador, quando a sessão de login já existe.
let tutorialAutoTried=false;
function maybeAutoTutorial(){
  if(tutorialAutoTried)return;
  if(typeof SESSION==='undefined'||!SESSION
    ||SESSION.role!=='player')return;
  tutorialAutoTried=true;
  if(tutorialSeen())return;
  openTutorial()}

// ============================================================
// LIGAÇÃO DOS BOTÕES
// ============================================================
(function(){
  const bSum=$('#btnSummary');
  if(bSum)bSum.onclick=()=>{
    if(!isGM()){showToast('📜 O resumo da sessão é gerado '
      +'pelo mestre.');return}
    openSessionSummary()};
  const bCopy=$('#btnCopySummary');
  if(bCopy)bCopy.onclick=()=>copySessionSummary();
  const bNew=$('#btnNewSession');
  if(bNew)bNew.onclick=()=>startNewSessionLog();
  const bTut=$('#btnTutorial');
  if(bTut)bTut.onclick=()=>openTutorial();
  const bNext=$('#tutNext');
  if(bNext)bNext.onclick=()=>tutorialNext();
  const bPrev=$('#tutPrev');
  if(bPrev)bPrev.onclick=()=>tutorialPrev();
  const bSkip=$('#tutSkip');
  if(bSkip)bSkip.onclick=()=>closeTutorial();
  setInterval(maybeAutoTutorial,1500);
})();
