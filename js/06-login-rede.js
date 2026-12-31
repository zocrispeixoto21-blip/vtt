/* As Chaves de Cinza — Login, usuários, versão do jogador e multiplayer Firebase.
   Script clássico (sem módulos) p/ funcionar via file://; carregado
   na ordem pelo index.html. Não mude a ordem sem testar. */
// ----- Tela de login -----
function renderLoginUsers(){const sel=$('#loginUser');if(!sel)return;ensureUsers();
  const prev=sel.value;
  sel.innerHTML=S.users.filter(u=>u.role!=='gm').map(u=>{const c=u.charId?S.chars.find(x=>x.id===u.charId):null;
    return `<option value="${u.id}">🧙 ${esc(u.name)}${c&&c.name!==u.name?' — '+esc(c.name):''}</option>`}).join('');
  if(prev&&S.users.some(u=>u.id===prev&&u.role!=='gm'))sel.value=prev;
  renderGmLoginBox();
  updateLoginHint();
  const ls=$('#loginSync');
  if(ls)ls.textContent=FB.connected?`🟢 Conectado à sala "${FB.room}" — os usuários são os da mesa do mestre.`
    :(FB.config&&FB.room?'⚪ Configuração multiplayer salva, conectando…'
      :'⚠️ MODO LOCAL neste navegador (sem sala online): nada aqui sincroniza — personagens e lutas ficam salvos SÓ neste aparelho e NÃO aparecem na mesa online. Se a sua mesa online já existe, feche esta página e abra o link de convite NESTE navegador.')}
function renderGmLoginBox(){const hint=$('#gmLoginHint');if(!hint)return;
  ensureUsers();const gm=gmUser();const has=!!(gm&&gm.passHash);
  // Visão do jogador (recebida da rede): não tem hash nenhum, então não
  // dá p/ entrar nem "criar" senha de mestre neste aparelho.
  const semHashLocal=!!(gm&&userHasPass(gm)&&!gm.passHash)||!!S.playerView;
  hint.innerHTML=semHashLocal&&!has
    ?'🔒 Esta é a <b>visão do jogador</b> recebida da mesa: a senha do '
     +'mestre só existe no aparelho do mestre (nunca viaja pela rede). '
     +'Entre como jogador pelo convite.'
    :has?'Digite a <b>senha do mestre</b> para entrar com acesso total.'
    :'Primeiro acesso do mestre: <b>crie a senha do mestre</b> '
     +'(com confirmação). Depois, toda entrada como mestre pede essa senha.';
  // CORREÇÃO FINAL 3 (item 1): criar a senha em MODO LOCAL cria
  // uma mesa NOVA só deste navegador — avisar ANTES, na cara.
  if(!has&&!semHashLocal&&typeof fbConnState==='function'
      &&fbConnState()==='local')
    hint.innerHTML='⚠️ <b>Este navegador está em MODO LOCAL</b> '
      +'(sem sala online): criar a senha aqui cria uma <b>mesa '
      +'nova, só deste navegador</b>, separada da sua mesa online '
      +'— o que você criar aqui <b>não aparece lá</b>. Se a sua '
      +'mesa online já existe, <b>feche e abra o link de convite '
      +'neste navegador</b>.<br>'+hint.innerHTML;
  $('#gmPassLabel').textContent=has?'Senha do mestre':'Crie a senha do mestre';
  $('#gmPassConfirmBox').style.display=has||semHashLocal?'none':'block';
  $('#gmLoginBtn').textContent=has?'👑 Entrar como Mestre'
    :'👑 Criar senha e entrar como Mestre'}
function loginError(msg){const err=$('#loginError');
  err.textContent=msg;err.style.display=msg?'block':'none'}
async function attemptGmLogin(){ensureUsers();const gm=gmUser();
  if(!gm){loginError('❌ Usuário mestre não encontrado.');return}
  const pw=$('#gmLoginPass').value;
  if(!gm.passHash&&(userHasPass(gm)||S.playerView)){
    loginError('🔒 Sem a senha do mestre neste aparelho: esta é a visão '
      +'do jogador. O mestre entra no aparelho dele (ou restaura um backup).');
    return}
  if(!gm.passHash){
    if(!pw||pw.length<4){loginError('❌ Crie uma senha do mestre com pelo menos 4 caracteres.');return}
    if(pw!==$('#gmLoginPass2').value){
      loginError('❌ A confirmação não bate com a senha. Digite de novo.');return}
    gm.passHash=await hashPassword(pw);gm.hasPass=true;save();
    addChat('Sistema','🔒 Senha do mestre criada. A partir de agora, entrar como mestre pede essa senha.')}
  else if(!(await verifyPassword(pw,gm.passHash))){
    loginError('❌ Senha do mestre incorreta. Confira e tente de novo.');
    $('#gmLoginPass').select();return}
  loginError('');$('#gmLoginPass').value='';$('#gmLoginPass2').value='';
  setSession({userId:gm.id,role:'gm',charId:null,name:gm.name,
    // CORREÇÃO FINAL 1: chave de sussurro derivada do hash da
    // senha (nunca a senha) — decifra os sussurros deste usuário.
    wkeys:(typeof whisperKeyFor==='function')
      ?[whisperKeyFor(gm.passHash||'',gm.id)]:[]});
  addChat('Sistema','👑 <b>'+esc(gm.name)+'</b> entrou como mestre.')}
function inviteProblem(){
  if(window.__inviteExpired)
    return '⏰ Convite expirado — peça um novo link ao mestre.';
  const inv=localInvite();
  if(inv&&inv.exp&&Date.now()>inv.exp)
    return '⏰ Convite expirado — peça um novo link ao mestre.';
  if(inv&&S.invite&&inv.id&&S.invite.id&&inv.id!==S.invite.id)
    return '⏰ Convite expirado/inválido — o mestre gerou um link novo. Peça o link atual.';
  if(inv&&S.invite&&S.invite.exp&&Date.now()>S.invite.exp)
    return '⏰ Convite expirado — peça um novo link ao mestre.';
  return ''}
function updateLoginHint(){const sel=$('#loginUser'),hint=$('#loginHint');if(!sel||!hint)return;
  const u=S.users.find(x=>x.id===sel.value);if(!u){hint.textContent='';return}
  hint.textContent=userHasPass(u)?'Digite a senha definida pelo mestre para este usuário.'
    :'Este usuário está sem senha — é só entrar.';
  $('#loginPass').placeholder=userHasPass(u)?'Senha':'Senha (sem senha definida)'}
async function attemptLogin(){ensureUsers();
  const err=$('#loginError');
  const prob=inviteProblem();
  if(prob){err.textContent=prob;err.style.display='block';return}
  const u=S.users.find(x=>x.id===$('#loginUser').value);
  if(!u||u.role==='gm'){err.textContent='❌ Nenhum jogador selecionado. '
    +'Mestre entra pelo botão 👑 Entrar como Mestre.';
    err.style.display='block';return}
  const pw=$('#loginPass').value;
  if(FB.connected&&FB.db&&!u.passHash){
    // Online (aparelho do jogador): o hash não está aqui nem na rede — quem confere
    // a senha é o cliente do mestre, respondendo à tentativa.
    const btn=$('#loginBtn');btn.disabled=true;
    err.textContent='⏳ Pedindo validação ao mestre… (ele precisa estar online, com a mesa aberta)';
    err.style.display='block';
    try{const resp=await requestPlayerLogin(u,pw);
      if(!resp||!resp.ok){err.textContent=(resp&&resp.motivo)
          ||'❌ Login recusado pelo mestre.';
        err.style.display='block';$('#loginPass').select();return}
      err.style.display='none';$('#loginPass').value='';
      setSession({userId:u.id,role:'player',
        charId:resp.charId||u.charId||null,name:resp.name||u.name,
        wkeys:pendingWhisperKeys||[]});
      pendingWhisperKeys=null;
      addChat('Sistema',`🧙 <b>${esc(u.name)}</b> entrou na sessão.`)}
    catch(e){err.textContent=(e&&e.message)||'❌ Não consegui validar o login.';
      err.style.display='block'}
    finally{btn.disabled=false}
    return}
  if(FB.config&&localInvite()){
    err.textContent='⏳ Conectando à sala… aguarde alguns segundos e tente de novo. '
      +'O login online é validado pelo mestre, que precisa estar online.';
    err.style.display='block';return}
  if(userHasPass(u)&&!u.passHash){
    err.textContent='🔒 Este usuário tem senha e ela só é conferida pelo '
      +'mestre online. Abra o link de convite com o mestre na mesa.';
    err.style.display='block';return}
  if(u.passHash&&!(await verifyPassword(pw,u.passHash))){
    err.textContent=`❌ Senha incorreta para "${u.name}". Confira e tente de novo.`;
    err.style.display='block';$('#loginPass').select();return}
  err.style.display='none';$('#loginPass').value='';
  setSession({userId:u.id,role:u.role,charId:u.charId||null,
    name:u.name,
    wkeys:(typeof whisperKeyFor==='function')
      ?[whisperKeyFor(u.passHash||'',u.id)]:[]});
  addChat('Sistema',`${u.role==='gm'?'👑':'🧙'} <b>${esc(u.name)}</b> entrou na sessão.`)}
$('#loginBtn').onclick=attemptLogin;
$('#gmLoginBtn').onclick=attemptGmLogin;
$('#gmLoginPass').addEventListener('keydown',e=>{if(e.key==='Enter')attemptGmLogin()});
$('#gmLoginPass2').addEventListener('keydown',e=>{if(e.key==='Enter')attemptGmLogin()});
function showLoginMode(mode){
  $('#gmLoginBox').style.display=mode==='gm'?'block':'none';
  $('#playerLoginBox').style.display=mode==='player'?'block':'none';
  loginError(window.__inviteExpired&&mode==='player'
    ?'⏰ Convite expirado — peça um novo link ao mestre.':'');
  if(mode==='gm'){renderGmLoginBox();$('#gmLoginPass').focus()}
  else updateLoginHint()}
$('#loginAsGm').onclick=()=>showLoginMode('gm');
$('#loginAsPlayer').onclick=()=>showLoginMode('player');
$('#loginPass').addEventListener('keydown',e=>{if(e.key==='Enter')attemptLogin()});
$('#loginUser').addEventListener('change',()=>{$('#loginError').style.display='none';updateLoginHint()});
$('#btnLogout').onclick=()=>{selId=null;viewAsPlayer=false;hideTokenHud();setSession(null)};
// ----- Painel de usuários (só o mestre) -----
function charOptions(selected,includeNew){
  return (includeNew?'<option value="__new__">➕ Criar novo personagem junto</option>':'')
    +'<option value="">(sem personagem)</option>'
    +S.chars.filter(c=>c.kind==='player').map(c=>
      `<option value="${c.id}" ${c.id===selected?'selected':''}>${esc(c.name)} — ${esc(c.cls||'Aventureiro')} nv ${c.level}</option>`).join('');
}
function usersStatus(msg){const el=$('#usersStatus');if(el)el.textContent=msg}
function renderUsers(){if(!isGM())return;ensureUsers();
  const el=$('#usersList');if(!el)return;
  el.innerHTML=S.users.map(u=>{const c=u.charId?S.chars.find(x=>x.id===u.charId):null;return `
  <div class="card" data-user="${u.id}">
    <div class="row"><input class="u-name" value="${esc(u.name)}" style="font-weight:700" title="Nome de login (o que a pessoa escolhe na tela de login)">
    ${u.role==='gm'?'<span class="small" style="flex:none">👑 Mestre</span>'
      :`<button class="u-del" style="flex:none" title="Excluir este usuário">🗑️</button>`}</div>
    <p class="small">${u.role==='gm'?'Acesso total à mesa.'
      :'Jogador'+(c?' · personagem: '+esc(c.name):' · sem personagem vinculado')}
      · ${u.passHash?'🔒 com senha':'🔓 sem senha'}${u.role==='gm'&&!u.passHash
      ?' — <span class="warn">defina uma senha para ninguém entrar como mestre!</span>':''}</p>
    ${u.role==='player'?`<label>Personagem vinculado</label><select class="u-char">${charOptions(u.charId,false)}</select>
    <label>🧙 Limite de personagens deste jogador</label>
    <div class="row"><input class="u-charlimit" type="number" min="0" max="10" step="1" value="${charLimitFor(u)}" style="flex:.4" title="Quantos personagens de jogador ele pode ter (padrão 1, estilo Roll20). Aumente para liberar +1; reduzir não apaga os que ele já tem">
    <span class="small" style="align-self:center">tem ${playerCharCount(u.id)} · padrão é 1 — libere +1 quando quiser</span></div>`:''}
    <div class="row" style="margin-top:6px">
      ${u.role==='gm'&&u.passHash?'<input class="u-curpass" type="password" placeholder="Senha atual do mestre">':''}
      <input class="u-pass" type="password" placeholder="${u.passHash?'Nova senha':'Definir senha'}">
      <button class="u-setpass" style="flex:none" title="Salvar a senha deste usuário">${u.role==='gm'?'Trocar senha do mestre':'Salvar senha'}</button>
      ${u.passHash&&u.role!=='gm'?'<button class="u-clearpass" style="flex:none" title="Remover a senha (entra sem senha)">Remover senha</button>':''}
    </div>
    ${u.role==='gm'?'<p class="small">Trocar a senha do mestre pede a senha atual. Ela não pode ser removida — entrar como mestre sempre pede senha.</p>':''}
  </div>`}).join('');
  const sel=$('#newUserChar');sel.innerHTML=charOptions(null,true);sel.value='__new__';
  $$('#usersList .card').forEach(card=>{const u=S.users.find(x=>x.id===card.dataset.user);
    const q=s=>card.querySelector(s);
    q('.u-name').onchange=e=>{const nome=e.target.value.trim();
      if(!nome){e.target.value=u.name;return}
      if(S.users.some(x=>x.id!==u.id&&x.name.toLowerCase()===nome.toLowerCase())){
        usersStatus('❌ Já existe um usuário chamado "'+nome+'".');e.target.value=u.name;return}
      u.name=nome;
      if(SESSION&&SESSION.userId===u.id){SESSION.name=nome;
        try{localStorage.setItem('vtt-session',JSON.stringify(SESSION))}catch(_){}}
      save();renderUsers();applyPermissions();usersStatus('✅ Nome de login atualizado para "'+nome+'".')};
    const charSel=q('.u-char');
    if(charSel)charSel.onchange=e=>{const prevId=u.charId;
      u.charId=e.target.value||null;
      // Vínculo registra o dono (anim11): é o que o limite conta.
      if(u.charId){const c=S.chars.find(x=>x.id===u.charId);
        if(c&&c.kind==='player')c.ownerUserId=u.id}
      else if(prevId){const c=S.chars.find(x=>x.id===prevId);
        if(c&&c.ownerUserId===u.id)delete c.ownerUserId}
      save();renderUsers();applyPermissions();
      usersStatus('✅ Personagem vinculado atualizado para "'+u.name+'".')};
    const limInput=q('.u-charlimit');
    if(limInput)limInput.onchange=e=>{
      const n=Math.round(+e.target.value);
      u.charLimit=Number.isFinite(n)?Math.max(0,Math.min(10,n)):1;
      e.target.value=u.charLimit;save();renderUsers();applyPermissions();
      usersStatus('🧙 "'+u.name+'" agora pode ter até '+u.charLimit
        +' personagem(ns). Ele tem '+playerCharCount(u.id)+'.')};
    q('.u-setpass').onclick=async()=>{const pw=q('.u-pass').value;
      if(!pw){usersStatus('❌ Digite a nova senha de "'+u.name+'" antes de salvar.');return}
      if(u.role==='gm'&&u.passHash){
        const cur=q('.u-curpass')?q('.u-curpass').value:'';
        if(!(await verifyPassword(cur,u.passHash))){
          usersStatus('❌ Senha atual do mestre incorreta — senha não trocada.');return}
        if(pw.length<4){usersStatus('❌ A nova senha do mestre precisa de pelo menos 4 caracteres.');return}}
      u.passHash=await hashPassword(pw);u.hasPass=true;save();renderUsers();applyPermissions();
      usersStatus(u.role==='gm'
        ?'✅ Senha do mestre trocada. Use a nova na próxima entrada.'
        :'✅ Senha de "'+u.name+'" salva. Passe a senha para a pessoa entrar.')};
    const clearBtn=q('.u-clearpass');
    if(clearBtn)clearBtn.onclick=()=>{u.passHash='';u.hasPass=false;save();renderUsers();applyPermissions();
      usersStatus('🔓 "'+u.name+'" agora entra sem senha.')};
    const delBtn=q('.u-del');
    if(delBtn)delBtn.onclick=()=>{if(!confirm('Excluir o usuário "'+u.name+'"? O personagem continua na mesa.'))return;
      S.users=S.users.filter(x=>x.id!==u.id);save();renderUsers();applyPermissions();
      usersStatus('🗑️ Usuário "'+u.name+'" excluído.')};
  });
}
$('#btnUsers').onclick=()=>{renderUsers();$('#usersOverlay').classList.add('on')};
$('#btnCreateUser').onclick=async()=>{
  const nome=$('#newUserName').value.trim();
  if(!nome){usersStatus('❌ Digite o nome de login do jogador.');return}
  if(S.users.some(u=>u.name.toLowerCase()===nome.toLowerCase())){
    usersStatus('❌ Já existe um usuário chamado "'+nome+'".');return}
  const escolha=$('#newUserChar').value;let charId=null,novoChar=false;
  if(escolha==='__new__'){
    const cores=['#22d3ee','#8b5cf6','#4ade80','#f59e0b','#f472b6','#38bdf8'];
    const n=S.chars.filter(c=>c.kind==='player').length;
    const c=newChar('player',nome,'Classe',5,38,15,
      {FOR:14,DES:14,CON:14,INT:10,SAB:12,CAR:10},cores[n%cores.length],
      '(objetivo do personagem)');
    S.chars.push(c);charId=c.id;novoChar=true;
  }else charId=escolha||null;
  const pw=$('#newUserPass').value;
  S.users.push({id:uid(),name:nome,role:'player',
    passHash:pw?await hashPassword(pw):'',hasPass:!!pw,charId});
  $('#newUserName').value='';$('#newUserPass').value='';
  save();renderUsers();renderChars();applyPermissions();
  usersStatus('✅ Usuário "'+nome+'" criado'+(pw?' com senha':' sem senha')
    +(novoChar?'. Personagem novo criado junto — edite a ficha em 🧙 Personagens e coloque o token com 🎯.':'')
    +' Ele entra escolhendo "'+nome+'" na tela de login.');
};
if($('#btnAddPlayerChar'))$('#btnAddPlayerChar').onclick=()=>openCharWizard();
if($('#btnCreateMyChar'))$('#btnCreateMyChar').onclick=()=>openCharWizard();
if($('#btnAddChar'))$('#btnAddChar').onclick=()=>{if(!isGM())return;
  const c=newChar('npc','Novo NPC','NPC',1,10,10,
    {FOR:10,DES:10,CON:10,INT:10,SAB:10,CAR:10},'#94a3b8','');
  S.chars.push(c);expandedChars.add(c.id);save();renderChars()};

/* ===== ETAPA 3: menu do topo e gaveta do painel (celular) ===== */
(function(){
  const menuBtn=$('#btnMobileMenu'),drawerBtn=$('#btnDrawer'),handle=$('#drawerHandle');
  function setMenu(open){document.body.classList.toggle('menu-open',!!open);
    if(menuBtn){menuBtn.setAttribute('aria-expanded',open?'true':'false');
      menuBtn.setAttribute('aria-label',open?'Fechar menu da mesa':'Abrir menu da mesa')}}
  function setDrawer(open){document.body.classList.toggle('drawer-open',!!open);
    if(drawerBtn){drawerBtn.setAttribute('aria-expanded',open?'true':'false');
      drawerBtn.textContent=open?'✕ Fechar':'💬 Painel'}}
  if(menuBtn)menuBtn.onclick=()=>{const open=!document.body.classList.contains('menu-open');
    setMenu(open);if(open)setDrawer(false)};
  if(drawerBtn)drawerBtn.onclick=()=>{const open=!document.body.classList.contains('drawer-open');
    setDrawer(open);if(open)setMenu(false)};
  if(handle)handle.onclick=()=>setDrawer(false);
  const topMenu=$('#topMenu');
  if(topMenu)topMenu.addEventListener('click',e=>{
    if(e.target.closest('button'))setMenu(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){setMenu(false);setDrawer(false)}});
  let wasMobile=isMobileLayout();
  addEventListener('resize',()=>{
    const now=isMobileLayout();
    if(now!==wasMobile){wasMobile=now;setMenu(false);setDrawer(false);
      setSaveStatus(lastSaveStatus.kind,lastSaveStatus.msg)}
  });
})();
$('#btnHelp').onclick=()=>$('#helpOverlay').classList.add('on');
if($('#compSearch'))$('#compSearch').oninput=()=>renderCompendium();
if($('#optDamageApproval'))$('#optDamageApproval').onchange=e=>{
  if(!isGM())return;S.settings.damageApproval=e.target.value;save();
  addChat('Sistema','🩸 Aplicar dano/cura: <b>'
    +(e.target.value==='auto'?'automático':'mestre aprova (jogador propõe, mestre confirma no chat)')
    +'</b>.')};
if($('#btnGroupLongRest'))$('#btnGroupLongRest').onclick=()=>groupLongRest();
if($('#btnGroupXp'))$('#btnGroupXp').onclick=()=>grantXpGroupUi();
$('#btnMulti').onclick=()=>{fillMultiForm();$('#multiOverlay').classList.add('on')};
$$('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).classList.remove('on'));
$('#btnHelp').onclick=()=>$('#helpOverlay').classList.add('on');
if($('#compSearch'))$('#compSearch').oninput=()=>renderCompendium();
if($('#compLevel'))$('#compLevel').onchange=()=>renderCompendium();
if($('#compClass'))$('#compClass').onchange=()=>renderCompendium();
if($('#optDamageApproval'))$('#optDamageApproval').onchange=e=>{
  if(!isGM())return;S.settings.damageApproval=e.target.value;save();
  addChat('Sistema','🩸 Aplicar dano/cura: <b>'
    +(e.target.value==='auto'?'automático':'mestre aprova (jogador propõe, mestre confirma no chat)')
    +'</b>.')};
if($('#btnGroupLongRest'))$('#btnGroupLongRest').onclick=()=>groupLongRest();
if($('#btnGroupXp'))$('#btnGroupXp').onclick=()=>grantXpGroupUi();
$('#btnMulti').onclick=()=>{fillMultiForm();$('#multiOverlay').classList.add('on')};
$$('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).classList.remove('on'));
(function(){const j=$('#journal');if(j)j.addEventListener('input',()=>{
  if(!isGM())return;S.journal=j.value;normalizeWorlds();
  const w=activeWorld();if(w)w.journal=S.journal;save()})})();
function renderAll(){renderSceneTabs();renderSceneForm();renderChat();renderCombat();renderChars();renderEditor();if(typeof renderMediaUi==='function')renderMediaUi();
  renderMacros();renderOnlineBox();renderCompendium();
  const ap=$('#optDamageApproval');
  if(ap&&S.settings)ap.value=S.settings.damageApproval||'gm';
  if(isGM())$('#journal').value=S.journal;draw()}


// === ETAPA 2: SEGREDOS DO MESTRE — versão do jogador ===
// buildPlayerState monta, por lista branca (whitelist), TUDO que pode
// ir para a rede no nó "estado". O que não está aqui não vai: tokens
// ocultos, cenas inativas (e suas imagens), fichas de NPC/monstro
// (só nome/imagem/posição/condições visíveis + faixa de PV), diário,
// mundos/missões/segredos, paredes invisíveis, chat/rolagem secreta,
// pendências secretas e — principalmente — hash de senha de ninguém
// (usuário vai só com hasPass sim/não; quem valida o login online é o
// cliente do mestre, ver requestPlayerLogin/handleLoginAttempt).
// Fichas de personagem de jogador vão inteiras (é o grupo, e cada um
// precisa da própria ficha); a cena ativa vai com img/imgW/imgH e os
// retratos visíveis, senão o jogador fica sem mapa.
function cloneJson(v){return v==null?v:JSON.parse(JSON.stringify(v))}
function hpBandFor(t){const max=Math.max(1,+t.hpMax||1);
  const pct=Math.max(0,Math.min(1,(+t.hp||0)/max));
  if(pct<=0)return'caido';if(pct<=.25)return'grave';
  if(pct<=.5)return'ferido';if(pct<1)return'leve';return'inteiro'}
const HP_BAND_QUARTERS={caido:0,grave:1,ferido:2,leve:3,inteiro:4};
function playerEffect(e){if(!e||typeof e!=='object')return null;
  return{id:e.id||'',name:e.name||'Efeito',icon:e.icon||'✨',
    condition:CONDITION_KEYS.includes(e.condition)?e.condition:'',
    conditions:(Array.isArray(e.conditions)?e.conditions:[])
      .filter(k=>CONDITION_KEYS.includes(k)),
    concentration:!!e.concentration,
    durationLabel:typeof e.durationLabel==='string'?e.durationLabel:'',
    casterName:typeof e.casterName==='string'?e.casterName:'',
    targetCharId:e.targetCharId||null,targetTokenId:e.targetTokenId||null,
    sceneId:e.sceneId||null}}
function playerSpellArea(a){if(!a||typeof a!=='object')return null;
  return{id:a.id||'',kind:a.kind||'generic',name:a.name||'Área de magia',
    icon:a.icon||'✨',shape:a.shape||'circulo',x:+a.x||0,y:+a.y||0,
    radiusM:+a.radiusM||0,sizeM:+a.sizeM||0,
    obscure:['darkness','fog'].includes(a.obscure)?a.obscure:'',
    difficult:!!a.difficult,concentration:!!a.concentration,
    durationLabel:typeof a.durationLabel==='string'?a.durationLabel:'',
    casterName:typeof a.casterName==='string'?a.casterName:'',
    followTokenId:a.followTokenId||null,excludeCaster:!!a.excludeCaster}}
function buildPlayerState(state){
  const src=state&&typeof state==='object'?state:{};
  const scenes=Array.isArray(src.scenes)?src.scenes:[];
  const activeIdx=Math.max(0,Math.min(scenes.length-1,
    Math.round(+src.activeScene)||0));
  const sc=scenes[activeIdx]||{};
  const chars=Array.isArray(src.chars)?src.chars:[];
  const charsById=new Map(chars.filter(c=>c&&c.id).map(c=>[c.id,c]));
  const isPJ=c=>!!(c&&c.kind==='player');
  const visibleTokens=(Array.isArray(sc.tokens)?sc.tokens:[])
    .filter(t=>t&&t.visible!==false);
  const visibleTokenIds=new Set(visibleTokens.map(t=>t.id));
  const playerToken=t=>{
    const c=t.charId?charsById.get(t.charId):null;
    const base={id:t.id,name:t.name,x:t.x,y:t.y,size:t.size||1,
      color:t.color||'#8b5cf6',img:typeof t.img==='string'?t.img:'',
      imgOff:!!t.imgOff,visible:true,charId:t.charId||null,
      conditions:(Array.isArray(t.conditions)?t.conditions:[])
        .filter(k=>CONDITION_KEYS.includes(k)),
      targets:Array.isArray(t.targets)?[...t.targets]:[],
      lightBrightM:+t.lightBrightM||0,lightDimM:+t.lightDimM||0,
      lightKind:typeof t.lightKind==='string'?t.lightKind:'',
      lightOn:t.lightOn!==false,
      darkvisionM:isPJ(c)?(+t.darkvisionM||0):0,
      altitudeM:Math.max(0,+t.altitudeM||0),
      activeEffects:isPJ(c)?cloneJson(t.activeEffects||[])
        :(Array.isArray(t.activeEffects)?t.activeEffects:[])
          .map(playerEffect).filter(Boolean)};
    if(isPJ(c)){base.hp=t.hp;base.hpMax=t.hpMax;
      base.hpTemp=t.hpTemp||0;base.ac=t.ac;base.initMod=t.initMod||0}
    else{ // NPC/monstro/sem ficha: faixa de PV em quartos, nada exato
      base.hpBand=hpBandFor(t);base.hpMax=4;
      base.hp=HP_BAND_QUARTERS[base.hpBand];base.hpTemp=0}
    return base};
  const cena={id:sc.id||'',name:sc.name||'Cena',
    img:typeof sc.img==='string'?sc.img:'',
    imgW:sc.imgW||null,imgH:sc.imgH||null,
    grid:sc.grid||70,gridOn:sc.gridOn!==false,snap:sc.snap!==false,
    metersPer:sc.metersPer||1.5,
    fog:cloneJson(sc.fog||{}),drawings:cloneJson(sc.drawings||[]),
    walls:(Array.isArray(sc.walls)?sc.walls:[])
      .filter(w=>w&&w.type!=='invisible')
      .map(w=>({id:w.id,type:w.type||'wall',x1:w.x1,y1:w.y1,
        x2:w.x2,y2:w.y2,open:!!w.open})),
    spellAreas:(Array.isArray(sc.spellAreas)?sc.spellAreas:[])
      .map(playerSpellArea).filter(Boolean),
    // ETAPA 9: luzes fixas viajam inteiras (são visíveis no
    // mapa); notas SÓ as públicas (a secreta nem o pino sai da
    // mesa do mestre); peças ocultas ficam fora e a nota secreta
    // da peça (ex.: CD da armadilha) nunca viaja; moldes e sons
    // posicionados são públicos por natureza.
    lights:(Array.isArray(sc.lights)?sc.lights:[])
      .map(l=>({id:l.id,name:l.name,x:l.x,y:l.y,
        brightM:l.brightM,dimM:l.dimM,color:l.color,on:l.on!==false})),
    mapNotes:(Array.isArray(sc.mapNotes)?sc.mapNotes:[])
      .filter(n=>n&&n.public)
      .map(n=>({id:n.id,x:n.x,y:n.y,title:n.title,body:n.body,
        icon:n.icon,public:true})),
    props:(Array.isArray(sc.props)?sc.props:[])
      .filter(p=>p&&!p.hidden)
      .map(p=>({id:p.id,x:p.x,y:p.y,w:p.w,h:p.h,
        rotation:p.rotation||0,img:p.img||'',
        emoji:p.emoji||'🪑',label:p.label||'',hidden:false,note:''})),
    templates:cloneJson(Array.isArray(sc.templates)
      ?sc.templates:[]),
    sounds:(Array.isArray(sc.sounds)?sc.sounds:[])
      .map(s=>({id:s.id,x:s.x,y:s.y,title:s.title,url:s.url,
        radiusM:s.radiusM,volume:s.volume,on:!!s.on,
        loop:s.loop!==false})),
    dynamicVision:!!sc.dynamicVision,dynamicLight:!!sc.dynamicLight,
    darkness:['clear','dim','dark'].includes(sc.darkness)
      ?sc.darkness:'clear',
    dimRangeM:sc.dimRangeM||18,
    allowPlayerDoors:sc.allowPlayerDoors!==false,
    wallSnap:sc.wallSnap!==false,
    proc:sc.proc?cloneJson(sc.proc):null,blank:!!sc.blank,
    tokens:visibleTokens.map(playerToken)};
  // Fichas: PJ inteira; NPC só se tiver token visível na cena ativa,
  // e mesmo assim só o cartão visível (sem PV exato/atributos/notas).
  const npcVisibleIds=new Set(visibleTokens
    .map(t=>t.charId).filter(id=>id&&charsById.has(id)
      &&!isPJ(charsById.get(id))));
  const fichas=[];
  chars.forEach(c=>{if(!c||!c.id)return;
    if(isPJ(c))fichas.push(cloneJson(c));
    else if(npcVisibleIds.has(c.id)){
      const tok=visibleTokens.find(t=>t.charId===c.id);
      const band=tok?hpBandFor(tok):hpBandFor(c);
      fichas.push({id:c.id,kind:'npc',name:c.name,
        color:c.color||'#94a3b8',
        img:typeof c.img==='string'?c.img:'',imgOff:!!c.imgOff,
        conditions:(Array.isArray(c.conditions)?c.conditions:[])
          .filter(k=>CONDITION_KEYS.includes(k)),
        hpBand:band,hpMax:4,hp:HP_BAND_QUARTERS[band],hpTemp:0,
        activeEffects:(Array.isArray(c.activeEffects)?c.activeEffects:[])
          .map(playerEffect).filter(Boolean)})}});
  const pjIds=new Set(chars.filter(isPJ).map(c=>c.id));
  // Combate: só quem está visível na cena ativa; mod. de NPC fora.
  const combatSrc=src.combat&&typeof src.combat==='object'?src.combat:{};
  const listSrc=Array.isArray(combatSrc.list)?combatSrc.list:[];
  const turnSrc=Math.max(0,Math.round(+combatSrc.turn)||0);
  const list=[];let turn=0;
  listSrc.forEach((x,i)=>{if(!x||!visibleTokenIds.has(x.tokenId))return;
    if(i<turnSrc)turn++;
    const tok=visibleTokens.find(t=>t.id===x.tokenId);
    const c=tok&&tok.charId?charsById.get(tok.charId):null;
    list.push({tokenId:x.tokenId,name:x.name,
      init:(x.init===null||x.init===undefined)?null:x.init,
      mod:isPJ(c)?(x.mod||0):0,
      econ:cloneJson(x.econ||{actionUsed:false,bonusUsed:false,
        reactionUsed:false,moveUsedM:0,dashCount:0,attacksUsed:0})})});
  if(turn>=list.length)turn=Math.max(0,list.length-1);
  const pend=(arr,keep,map)=>(Array.isArray(arr)?arr:[])
    .filter(x=>x&&!x.secret&&keep(x)).map(map);
  return{
    playerView:true,versaoJogador:2,syncVersion:4,appBuild:APP_BUILD,
    handout:src.handout&&src.handout.visible?{id:src.handout.id||'',title:String(src.handout.title||'Carta').slice(0,160),text:String(src.handout.text||'').slice(0,6000),img:typeof src.handout.img==='string'?src.handout.img:'',visible:true,ts:+src.handout.ts||0}:{id:src.handout&&src.handout.id||'',visible:false},
    audio:src.audio?{id:src.audio.id||'',title:String(src.audio.title||'').slice(0,160),url:typeof src.audio.url==='string'?src.audio.url:'',playing:!!src.audio.playing,volume:Math.max(0,Math.min(1,+src.audio.volume||0)),loop:src.audio.loop!==false,startedAt:+src.audio.startedAt||0,positionSec:+src.audio.positionSec||0,updatedAt:+src.audio.updatedAt||0}:null,
    activeScene:0,scenes:[cena],chars:fichas,
    users:(Array.isArray(src.users)?src.users:[])
      .filter(u=>u&&u.id)
      .map(u=>({id:u.id,name:u.name,role:u.role,
        charId:u.charId||null,hasPass:userHasPass(u),
        charLimit:charLimitFor(u)})),
    chat:(Array.isArray(src.chat)?src.chat:[])
      // CORREÇÃO FINAL 1: sussurro NÃO viaja no estado — nem o
      // texto, nem a marca. Ele vai pelo canal próprio cifrado
      // (salas/<sala>/sussurros, js/11) e cada aparelho integra
      // localmente só os seus.
      .filter(m=>m&&!m.secret&&!m.whisper)
      .map(m=>({id:m.id,who:m.who,html:m.html,
        // Dados na tela: grupos marcados secret (dano de monstro) NÃO
        // viajam — o jogador recebe só o total (totalOnly). gmHtml
        // (detalhe completo p/ o mestre) nunca entra no payload.
        ...(m.dice?{dice:publicDicePayload(m.dice)}:{})})),
    // Ofertas de ataque de oportunidade de PJ: só oferta/decisão.
    pendingOA:pend(src.pendingOA,x=>pjIds.has(x.charId),
      x=>({id:x.id,charId:x.charId,charName:x.charName||'',
        moverName:x.moverName||'',moverTokenId:x.moverTokenId||null,
        attackId:x.attackId||'',attackName:x.attackName||'',
        createdAt:x.createdAt||0,expiresAt:x.expiresAt||0})),
    combat:{list,turn,round:combatSrc.round||1,
      active:!!combatSrc.active,turnCount:combatSrc.turnCount||0},
    settings:cloneJson(src.settings||{showBars:true,showNames:true}),
    paused:!!src.paused,
    invite:src.invite&&src.invite.id
      ?{id:src.invite.id,exp:src.invite.exp||0}:null,
    pendingDamage:pend(src.pendingDamage,
      x=>visibleTokenIds.has(x.targetTokenId)||pjIds.has(x.targetCharId),
      x=>({id:x.id,kind:x.kind||'damage',amount:x.amount||0,
        targetTokenId:x.targetTokenId||null,
        targetCharId:x.targetCharId||null,targetName:x.targetName||'Alvo',
        groupId:x.groupId||null,
        shieldOffer:x.shieldOffer&&x.shieldOffer.charId
          ?{charId:x.shieldOffer.charId}:null})),
    pendingForce:pend(src.pendingForce,x=>pjIds.has(x.charId),
      x=>({id:x.id,charId:x.charId,actorRole:x.actorRole||'player',
        actorUserId:x.actorUserId||null})),
    pendingConc:pend(src.pendingConc,x=>pjIds.has(x.charId),
      x=>({id:x.id,charId:x.charId,dc:x.dc,spell:x.spell,
        amount:x.amount||0})),
    pendingLevelUp:pend(src.pendingLevelUp,x=>pjIds.has(x.charId),
      x=>({id:x.id,charId:x.charId,fromLevel:x.fromLevel||null,
        proposer:x.proposer||''})),
    // Ofertas de reação de PJ: só oferta/decisão (id, magia, espaço,
    // alvo, prazo e o texto que já vai no chat). Fora: secret (o pend
    // já filtra), oferta de NPC (decisão do mestre), deferredDamage,
    // trigger interno e autoApplyPending — nada disso é do jogador.
    pendingReactions:pend(src.pendingReactions,
      x=>pjIds.has(x.charId),
      x=>({id:x.id,kind:x.kind,groupId:x.groupId||null,
        charId:x.charId,charName:x.charName||'',
        spellId:x.spellId||'',spellName:x.spellName||'',
        slotLevel:x.slotLevel||0,
        targetTokenId:x.targetTokenId||null,
        resistType:x.resistType||'',
        pendingDamageId:x.pendingDamageId||null,
        triggerText:typeof x.triggerText==='string'
          ?x.triggerText:'',
        createdAt:x.createdAt||0,expiresAt:x.expiresAt||0})),
    // ⚡ Perguntas de Castigo Divino de PJ (etapa2): só o
    // essencial p/ ele decidir no aparelho dele (id, quem, alvo,
    // crítico, prazo) — a validação e o gasto são do mestre.
    pendingSmite:pend(src.pendingSmite,x=>pjIds.has(x.charId),
      x=>({id:x.id,charId:x.charId,charName:x.charName||'',
        targetName:x.targetName||'',crit:!!x.crit,
        createdAt:x.createdAt||0,expiresAt:x.expiresAt||0})),
    // 🤼 Defesas de agarrão pendentes (etapa3): o dono do ALVO
    // precisa ver a oferta p/ escolher a perícia no aparelho
    // dele (id, quem ataca, modo, prazo) — rolagens e resolução
    // são do mestre.
    pendingGrapple:pend(src.pendingGrapple,
      x=>pjIds.has(x.targetCharId)||pjIds.has(x.charId),
      x=>({id:x.id,charId:x.charId,charName:x.charName||'',
        targetCharId:x.targetCharId||null,
        targetName:x.targetName||'',mode:x.mode||'grapple',
        createdAt:x.createdAt||0,expiresAt:x.expiresAt||0})),
    // ETAPA 9: a vitrine da loja é pública (comprar valida no
    // mestre); o resto da mesa (diário, segredos) continua fora.
    shop:(src.shop&&Array.isArray(src.shop.stock))
      ?{stock:cloneJson(src.shop.stock)}:{stock:[]},
    journal:'',worlds:[],activeWorldId:null,explored:{}}}
// Aparelho do mestre (tem hash local) NUNCA é sobrescrito pela visão
// do jogador recebida da rede — senão abrir a página deslogado, com o
// multiplayer conectado, apagaria cenas inativas/fichas/senhas locais.
function shouldApplyRemoteEstado(localState,remoteState){
  if(!remoteState||!Array.isArray(remoteState.scenes))return false;
  const users=localState&&Array.isArray(localState.users)
    ?localState.users:[];
  if(users.some(u=>u&&u.role==='gm'&&u.passHash))return false;
  return true}

// ---------- Multiplayer Firebase (opcional) ----------
// Versão/build desta página: vai no meta da sincronização e na
// presença, p/ detectar aparelho preso em versão antiga (cache/PWA)
// e avisar p/ recarregar em vez de ficar desatualizado em silêncio.
// Suba este valor a cada publicação que mude a sincronização.
const APP_BUILD='2026.12.31-visual1';
const FB={config:null,room:'',db:null,connected:false,clientId:uid(),applying:false,pushTimer:null,presenceRef:null,online:[],authUid:null,authError:'',connecting:false,
  // Acompanhamento da sincronização (indicador + detecção de atraso):
  remoteRev:0,lastAppliedRev:0,lastSyncAt:0,remoteBuild:'',syncParts:null};
// --- Segurança do multiplayer ---
// Regras do Realtime Database (arquivo database.rules.json na raiz do
// projeto; FB_RULES_TEXT abaixo é EXATAMENTE o mesmo texto): só
// usuário autenticado (login anônimo) lê/escreve, e só dentro de
// salas/$sala; cada nó conhecido tem .validate básico (ex.: estado e
// nós do syncV4 são texto JSON; syncPedidos/presença/pings/ações/
// login exigem os campos mínimos e ts numérico). O resto é negado.
// Limite honesto: login anônimo qualquer um faz e o RTDB não sabe
// quem é "o mestre" — quem protege a mesa é o código de sala longo e
// aleatório, que funciona como segredo; as validações só barram
// escrita fora do formato do app, não um cliente modificado com o
// código da sala. As regras só valem depois de coladas e PUBLICADAS
// no console (ver passo a passo no LEIA-ME/index).
const FB_RULES_OBJ={rules:{
  salas:{$sala:{
    '.read':'auth != null',
    '.write':'auth != null',
    estado:{'.validate':'newData.isString()'},
    syncV4:{
      meta:{'.validate':'newData.isString()'},
      cena:{'.validate':'newData.isString()'},
      nevoa:{'.validate':'newData.isString()'},
      combate:{'.validate':'newData.isString()'},
      usuarios:{'.validate':'newData.isString()'},
      pendencias:{'.validate':'newData.isString()'},
      midia:{'.validate':'newData.isString()'},
      tokens:{$token:{'.validate':'newData.isString()'}},
      fichas:{$ficha:{'.validate':'newData.isString()'}},
      chat:{$msg:{'.validate':'newData.isString()'}}},
    syncPedidos:{$pedido:{
      '.validate':"newData.hasChildren(['ts'])",
      ts:{'.validate':'newData.isNumber()'}}},
    presenca:{$cliente:{
      '.validate':"newData.hasChildren(['nome','papel','ts'])",
      ts:{'.validate':'newData.isNumber()'}}},
    pings:{$ping:{
      '.validate':"newData.hasChildren(['x','y','ts'])",
      ts:{'.validate':'newData.isNumber()'}}},
    efeitos:{$efeito:{
      '.validate':"newData.hasChildren(['ts'])",
      ts:{'.validate':'newData.isNumber()'}}},
    acoes:{$acao:{
      '.validate':"newData.hasChildren(['type','ts'])",
      ts:{'.validate':'newData.isNumber()'}}},
    loginTentativas:{$tentativa:{
      '.validate':"newData.hasChildren(['userId','ts'])",
      ts:{'.validate':'newData.isNumber()'}}},
    loginRespostas:{$resposta:{
      '.validate':"newData.hasChildren(['ok','ts'])",
      ok:{'.validate':'newData.isBoolean()'},
      ts:{'.validate':'newData.isNumber()'}}},
    // CORREÇÃO FINAL 1: sussurros em nó próprio, com os campos
    // mínimos. A regra NÃO distingue usuário (auth é anônima
    // compartilhada): a privacidade real vem da cifra por
    // usuário no valor (cF/cT) — ver relatório da entrega.
    sussurros:{$sussurro:{
      '.validate':"newData.hasChildren(['from','to','ts'])",
      ts:{'.validate':'newData.isNumber()'}}},
    imagens:{$imagem:{'.validate':'newData.isString()'}}}},
  '.read':false,
  '.write':false}};
const FB_RULES_TEXT=JSON.stringify(FB_RULES_OBJ,null,2);
function generateRoomCode(len){len=len||32;
  const abc='abcdefghjkmnpqrstuvwxyz23456789'; // sem 0/o/1/l/i confusos
  const buf=new Uint32Array(len);
  if(typeof crypto!=='undefined'&&crypto.getRandomValues)crypto.getRandomValues(buf);
  else for(let i=0;i<len;i++)buf[i]=Math.floor(Math.random()*4294967296);
  let out='';for(let i=0;i<len;i++)out+=abc[buf[i]%abc.length];
  return out}
function isStrongRoomCode(room){return typeof room==='string'
  &&room.length>=24&&/^[A-Za-z0-9_-]+$/.test(room)}
// Troca de sala sem perder nada: estado local preservado (o mestre
// republica na sala nova ao conectar); convite antigo é invalidado.
function migrateRoomCode(state,newRoom){
  return {room:newRoom,state:state,invite:null}}
function fbAuthErrorMessage(err){
  const code=(err&&(err.code||err.message))||'';
  if(/operation-not-allowed|admin-restricted|configuration-not-found|auth-not-enabled/i.test(code))
    return '🔒 Falta ativar o login anônimo no Firebase: console.firebase.google.com → seu projeto → Authentication → Começar → método Anônimo → Ativar. Depois clique em Conectar de novo. A mesa segue funcionando local.';
  if(/api-key|invalid-api-key/i.test(code))
    return '🔒 A apiKey do Firebase parece inválida. Confira a configuração colada em 🌐 Multiplayer. A mesa segue funcionando local.';
  if(/network|offline/i.test(code))
    return '🔒 Sem rede para entrar no Firebase agora. Confira a internet e clique em Conectar de novo. A mesa segue funcionando local.';
  return '🔒 Não consegui entrar no Firebase ('+(code||'erro desconhecido')+'). Confira se o método Anônimo está ativado em Authentication no console do Firebase. A mesa segue funcionando local.'}
// Autentica ANTES de tocar no banco: login anônimo do Firebase Auth.
async function fbAuthenticate(fb){
  if(!fb||typeof fb.auth!=='function')
    throw {code:'auth-not-enabled'};
  const auth=fb.auth();
  if(auth.currentUser)return auth.currentUser.uid;
  const cred=await auth.signInAnonymously();
  return cred&&cred.user?cred.user.uid:null}
try{FB.config=JSON.parse(localStorage.getItem('vtt-firebase-config'));FB.room=localStorage.getItem('vtt-room')||''}catch(e){}
// link de convite: #convite=base64({cfg,room,inviteId,exp}) — expira!
function localInvite(){try{return JSON.parse(
  localStorage.getItem('vtt-invite'))}catch(e){return null}}
(function(){try{if(location.hash.startsWith('#convite=')){
  const data=JSON.parse(decodeURIComponent(atob(location.hash.slice(9))));
  if(data&&((data.exp&&Date.now()>data.exp)||!isStrongRoomCode(data.room))){
    window.__inviteExpired=true; // não conecta: convite vencido ou link antigo (sala fraca)
  }else if(data&&data.cfg&&data.room){FB.config=data.cfg;FB.room=data.room;
    localStorage.setItem('vtt-firebase-config',JSON.stringify(FB.config));
    localStorage.setItem('vtt-room',FB.room);
    if(data.inviteId)localStorage.setItem('vtt-invite',JSON.stringify(
      {id:data.inviteId,exp:data.exp||0,room:data.room}))}
  history.replaceState(null,'',location.pathname+location.search)}}catch(e){}})();
function inviteInfoText(){const inv=S.invite;
  if(!inv||!inv.exp)return 'Nenhum link de convite gerado ainda nesta mesa.';
  const when=new Date(inv.exp).toLocaleString('pt-BR');
  return Date.now()>inv.exp
    ?'⏰ O último link expirou em '+when+'. Gere um novo.'
    :'🔗 Link atual válido até '+when+'. Gerar um novo invalida o anterior.'}
function renderInviteInfo(){const el=$('#mpInviteInfo');
  if(el)el.textContent=inviteInfoText()}
function syncRevLabel(rev){rev=+rev||0;
  return rev?('rev …'+String(rev).slice(-6)):'rev —'}
function updateSyncUI(){const el=$('#syncStatus');if(!el)return;
  // Indicador visível: conexão + revisão da sincronização + versão
  // desta página. Jogador sem atualização há +55 s (mestre manda um
  // "sinal de vida" a cada ~20 s) vê o aviso de mesa atrasada.
  const rev=isGM()?(FB.syncRev||0):(FB.remoteRev||0);
  const atrasado=FB.connected&&!isGM()&&SESSION&&FB.lastSyncAt
    &&Date.now()-FB.lastSyncAt>55000;
  el.textContent=(FB.connected
    ?(atrasado?'🟠 Online, mesa sem atualizar':'🟢 Online')
      +' · '+syncRevLabel(rev)+' · v'+APP_BUILD
    :(FB.authError?'🔒 Multiplayer bloqueado (ver 🌐 Multiplayer)'
    :(FB.config&&FB.room?'🟡 Conectando…':'⚪ Local'))+' · v'+APP_BUILD);
  el.title='Sincronização: '+(FB.connected
    ?('conectado na sala "'+FB.room+'", '+syncRevLabel(rev)
      +(isGM()?' (publicada por você)':' (recebida do mestre)')
      +(FB.remoteBuild&&FB.remoteBuild!==APP_BUILD
        ?'. ⚠️ A mesa está na versão '+FB.remoteBuild
          +' e você na '+APP_BUILD+' — recarregue a página.':'')
      +(atrasado?'. Sem atualização há '
        +Math.round((Date.now()-FB.lastSyncAt)/1000)
        +' s: pedi o estado atual ao mestre; se não voltar, recarregue.':''))
    :'modo local')+' · versão desta página: '+APP_BUILD
    +'. Botão 🔄 ao lado pede o estado atual ao mestre'
    +' (no mestre, republica a mesa inteira).';
  const st=$('#mpStatus');if(st)st.textContent=FB.connected
    ?`🟢 Conectado na sala "${FB.room}" (login anônimo ativo). ${isGM()?'Você é a fonte da verdade: suas mudanças vão para todos.':'Você recebe a mesa do mestre em tempo real.'}`
    :(FB.authError||'⚪ Desconectado (modo local).');
  if(FB.connected&&typeof setupSyncWatchdog==='function')
    setupSyncWatchdog();
  renderLoginUsers();
  if(typeof updateLocalModeBanner==='function')
    updateLocalModeBanner();
  if(typeof updateRoomConflictBanner==='function')
    updateRoomConflictBanner()}
// ============================================================
// CORREÇÃO FINAL 3 — ITEM 1: MODO LOCAL NÃO PODE SER SILENCIOSO
// Causa do caso real (29/12/2026): a config do Firebase e o código
// da sala vivem no localStorage DESTE navegador (ou chegam pelo
// link de convite #convite=). Navegador novo abrindo o link puro,
// sem convite, não tem config nenhuma: fbConnect() nem tenta, a
// mesa fica "⚪ Local" e o login de mestre oferece CRIAR a senha —
// criando uma mesa local nova, divergente, sem nenhum aviso de
// que nada daquilo sincroniza. O personagem criado lá só existe
// no IndexedDB daquele navegador.
// Correções: (1) banner fixo e persistente enquanto houver
// sessão aberta sem conexão; (2) aviso explícito na tela de
// login antes de criar a senha do mestre em modo local;
// (3) guarda de conflito: mestre com mesa local própria NÃO
// publica por cima de uma sala que já tem OUTRA mesa sem
// decidir (ver roomConflictCheck/fbPushState).
// ============================================================
function fbConnState(){
  if(FB.connected)return 'online';
  if(FB.authError)return 'blocked';
  if(FB.config&&FB.room)return 'connecting';
  return 'local'}
function localModeBannerEl(){
  let b=document.getElementById('localModeBanner');
  if(b)return b;
  b=document.createElement('div');b.id='localModeBanner';
  b.setAttribute('role','alert');
  // Faixa compacta: só o título aparece; o texto completo abre em
  // "Detalhes" e o ✕ reduz a um selo (nunca some de todo).
  const mk=(tag,id,label)=>{const el=document.createElement(tag);
    el.id=id;if(label)el.textContent=label;return el};
  const head=mk('div','localModeHead');
  const title=mk('button','localModeTitle');
  const more=mk('button','localModeMore','Detalhes');
  const btn=mk('button','localModeBtn','🌐 Conectar');
  const close=mk('button','localModeClose','✕');
  close.setAttribute('aria-label','Reduzir o aviso');
  const txt=mk('div','localModeText');
  title.onclick=()=>{if(b.classList.contains('mini'))
    b.classList.remove('mini');else b.classList.toggle('open')};
  more.onclick=()=>b.classList.toggle('open');
  close.onclick=()=>{b.classList.remove('open');b.classList.add('mini')};
  btn.onclick=()=>{const m=$('#btnMulti');if(m)m.click()};
  head.append(title,more,btn,close);b.append(head,txt);
  document.body.appendChild(b);return b}
function updateLocalModeBanner(){
  const b=localModeBannerEl();if(!b)return;
  const st=fbConnState();
  // Sem sessão (tela de login) o aviso mora na própria tela de
  // login (#loginSync + caixa do mestre); o banner é p/ a mesa
  // aberta, onde o trabalho acontece.
  if(!SESSION||st==='online'){b.style.display='none';return}
  // Mudou o tipo de problema: o aviso reduzido volta a abrir.
  if(b.dataset.state!==st){b.dataset.state=st;
    b.classList.remove('mini','open')}
  document.getElementById('localModeTitle').textContent=
    st==='local'?'⚠️ Modo local':st==='blocked'
    ?'⚠️ Sem conexão':'🟡 Conectando…';
  document.getElementById('localModeBtn').style.display=
    isGM()?'':'none';
  const bar=document.getElementById('topbar');
  if(bar)b.style.top=(bar.getBoundingClientRect().bottom+8)+'px';
  const txt=document.getElementById('localModeText');
  if(txt)txt.innerHTML=st==='local'
    ?'⚠️ <b>MODO LOCAL</b> — esta mesa está <b>só neste navegador</b>: '
      +'nada sincroniza nem sobe pra nuvem. Personagens, lutas e '
      +'fichas daqui <b>não aparecem na mesa online</b> e ficam '
      +'salvos só neste aparelho. Se a sua mesa online já existe, '
      +'feche e abra o <b>link de convite</b> neste navegador.'
    :st==='blocked'
    ?'⚠️ <b>SEM CONEXÃO com a sala online</b> — você está jogando '
      +'numa <b>cópia local</b>: nada sincroniza até conectar. '
      +'Motivo e conserto em 🌐 Multiplayer.'
    :'🟡 <b>Conectando à sala online…</b> enquanto não conectar, '
      +'nada sincroniza — o que você fizer fica só neste navegador.';
  b.style.display='block'}
// ----- Guarda de conflito de mesas (mestre local × sala) -----
// O cliente do mestre recebe o meta do syncV4 da sala mesmo sem
// aplicar o estado (partValue roda sempre). Guardamos a
// assinatura da mesa PUBLICADA: revisão + ids das fichas + cena
// ativa. Antes da PRIMEIRA publicação desta sessão, comparamos:
// se a sala já tem fichas que a mesa local NÃO tem (e a local
// não é simplesmente a mesma mesa mais nova), publicar apagaria
// trabalho da sala — então a publicação fica SEGURADA e o
// mestre decide no banner. Nada é sobrescrito em silêncio.
/* A sala respondeu (assinatura registrada ou retrato vazio):
   libera a 1ª publicação que a espera estava segurando — ela
   reavalia o conflito já com a assinatura em mãos. */
function fbRoomSigSeen(){FB.roomSigChecked=true;
  if(FB.awaitRoomSig){FB.awaitRoomSig=false;
    if(FB.awaitTimer){clearTimeout(FB.awaitTimer);FB.awaitTimer=null}
    setTimeout(()=>{try{fbPushState()}catch(e){}},0)}}
function roomConflictCheck(){
  const rm=FB.roomMeta;
  if(!rm||!(+rm.rev>0)||!Array.isArray(rm.charIds))return null;
  const users=Array.isArray(S.users)?S.users:[];
  // Só é "mesa local própria" se este navegador guarda a senha
  // do mestre (mesa independente). Sem hash, é visão de jogador:
  // o login de mestre já é bloqueado por outro caminho.
  if(!users.some(u=>u&&u.role==='gm'&&u.passHash))return null;
  const localIds=(Array.isArray(S.chars)?S.chars:[]).map(c=>c.id);
  const localSet=new Set(localIds),roomSet=new Set(rm.charIds);
  const roomMissing=rm.charIds.filter(id=>!localSet.has(id));
  if(!roomMissing.length)return null; // local contém a sala: segue
  const localMissing=localIds.filter(id=>!roomSet.has(id));
  return {roomChars:rm.charIds.length,localChars:localIds.length,
    kind:localMissing.length?'divergent':'behind',
    roomScene:rm.sceneId||''}}
function roomConflictBannerEl(){
  let b=document.getElementById('roomConflictBanner');
  if(b)return b;
  b=document.createElement('div');b.id='roomConflictBanner';
  b.setAttribute('role','alert');
  b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);'
    +'top:10px;z-index:9999;max-width:min(94vw,640px);'
    +'background:var(--panel2);color:var(--txt);border:2px solid #b91c1c;'
    +'border-radius:12px;padding:12px 14px;display:none;'
    +'box-shadow:0 8px 30px rgba(0,0,0,.55);font-size:14px;'
    +'line-height:1.45';
  document.body.appendChild(b);return b}
function showRoomConflictBanner(conf){
  FB.roomConflict=conf;
  updateRoomConflictBanner(true)}
function updateRoomConflictBanner(force){
  const b=roomConflictBannerEl();if(!b)return;
  if(!FB.publishHold||!FB.roomConflict){
    if(!FB.publishHold)b.style.display='none';
    return}
  if(b.style.display!=='none'&&!force&&b.dataset.full==='1')return;
  const conf=FB.roomConflict;
  b.dataset.full='1';
  b.innerHTML='';
  const txt=document.createElement('div');
  txt.innerHTML='⛔ <b>CONFLITO DE MESAS — nada foi publicado.</b><br>'
    +'A sala online já tem uma mesa publicada (<b>'+conf.roomChars
    +' ficha(s)</b>) e este navegador tem <b>outra</b> mesa local '
    +'(<b>'+conf.localChars+' ficha(s)</b>)'
    +(conf.kind==='behind'
      ?' — a cópia daqui está <b>atrás</b> da online: publicar '
        +'apagaria o que está na sala.'
      :' — as duas <b>divergiram</b>: publicar a daqui apaga '
        +'fichas que só existem na sala.')
    +'<br>Escolha o que fazer — nenhuma das duas é apagada '
    +'sem você mandar:';
  b.appendChild(txt);
  const row=document.createElement('div');
  row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:10px';
  const mkBtn=(label,bg,fg,fn)=>{
    const btn=document.createElement('button');
    btn.textContent=label;
    btn.style.cssText='flex:1 1 auto;background:'+bg+';color:'+fg
      +';border:0;border-radius:8px;padding:9px 10px;cursor:pointer;'
      +'font-weight:700;font-size:13px';
    btn.onclick=fn;row.appendChild(btn);return btn};
  mkBtn('📥 Exportar a mesa local (backup)','#14666e','#fff',()=>{
    if(typeof exportBackup==='function')exportBackup()});
  mkBtn('🛑 Manter a mesa ONLINE (não publicar a local)','#e9e4d8',
    '#1f1b16',()=>{
      b.dataset.full='';
      b.innerHTML='⛔ <b>Publicação pausada:</b> a mesa ONLINE foi '
        +'mantida e a cópia local <b>não</b> será publicada. '
        +'Para rever a decisão, desconecte e conecte de novo '
        +'em 🌐 Multiplayer.';
      const rev=document.createElement('button');
      rev.textContent='Rever decisão';
      rev.style.cssText='margin-left:8px;background:#7a2e1f;'
        +'color:#fff;border:0;border-radius:8px;padding:6px 10px;'
        +'cursor:pointer;font-weight:700';
      rev.onclick=()=>{b.dataset.full='';
        updateRoomConflictBanner(true)};
      b.appendChild(rev)});
  mkBtn('⚠️ Publicar a LOCAL por cima da online','#b91c1c','#fff',
    ()=>{
      if(!confirm('Publicar a mesa DESTE navegador por cima da '
        +'mesa online?\n\nAs fichas que só existem na sala '
        +'somem da mesa online (o backup exportado é o resgate). '
        +'Confirme só se a mesa certa é a DESTE navegador.'))return;
      FB.publishHold=false;FB.publishChecked=true;FB.roomConflict=null;
      b.style.display='none';
      if(typeof fbPushState==='function')fbPushState()});
  b.appendChild(row);
  b.style.display='block'}
function fillMultiForm(){const c=FB.config||{};
  $('#mpRoom').value=FB.room||'';$('#mpApiKey').value=c.apiKey||'';
  $('#mpAuthDomain').value=c.authDomain||'';$('#mpDbUrl').value=c.databaseURL||'';
  $('#mpProjectId').value=c.projectId||'';$('#mpAppId').value=c.appId||'';
  const rules=$('#mpRules');if(rules)rules.value=FB_RULES_TEXT;
  renderInviteInfo();updateSyncUI()}
function fbTeardown(){try{if(FB.presenceRef)FB.presenceRef.remove()}catch(e){}
  try{if(FB.db)FB.db.goOffline()}catch(e){}
  FB.db=null;FB.presenceRef=null;FB.connected=false;FB.online=[];
  // CORREÇÃO FINAL 3 (item 1): trocar de sala/desconectar rearma
  // a guarda de conflito — a próxima conexão confere de novo.
  FB.publishHold=false;FB.publishChecked=false;
  FB.roomMeta=null;FB.roomConflict=null;
  FB.roomSigChecked=false;FB.awaitRoomSig=false;
  FB.hadLocalGmAtConnect=false;
  if(FB.awaitTimer){clearTimeout(FB.awaitTimer);FB.awaitTimer=null}
  const cb=document.getElementById('roomConflictBanner');
  if(cb)cb.style.display='none';
  // Trocar de sala/desconectar zera o acompanhamento: revisão/parte da
  // sala antiga não pode bloquear nem mascarar a mesa da sala nova.
  FB.syncParts=null;FB.remoteRev=0;FB.lastAppliedRev=0;FB.lastSyncAt=0;
  FB.remoteBuild='';FB.syncRoom=null;
  if(typeof resetSyncTracking==='function')resetSyncTracking()}
async function fbConnect(){if(!FB.config||!FB.room||FB.db||FB.connecting)return;
  if(typeof firebase==='undefined'){console.warn('Firebase CDN indisponível; seguindo local.');
    // CORREÇÃO FINAL 3 (item 1): CDN fora não é "conectando…"
    // eterno — é bloqueio visível, com a mesa em cópia local.
    FB.authError='⚠️ A biblioteca do Firebase não carregou neste navegador (rede/CDN bloqueada) — a mesa está em MODO LOCAL até recarregar com rede.';
    updateSyncUI();return}
  FB.connecting=true;FB.authError='';
  try{
    if(!firebase.apps.length)firebase.initializeApp(FB.config);
    // 1) Login anônimo de verdade, ANTES de ler/escrever no banco.
    FB.authUid=await fbAuthenticate(firebase);
    // 2) Só autenticado é que abre o Realtime Database.
    FB.db=firebase.database();
    // CORREÇÃO FINAL 3 (item 1): este navegador JÁ tinha uma
    // mesa de mestre própria (senha criada) ao conectar? Então
    // a 1ª publicação espera a assinatura da sala chegar
    // (fbPushState) — sem isso, o push da reconexão podia sair
    // ANTES do meta da sala e passar por cima dela na corrida.
    // Quem cria a senha DEPOIS de conectar (fluxo normal de
    // sala nova) não entra na espera: hadLocalGmAtConnect=false.
    FB.hadLocalGmAtConnect=!!(Array.isArray(S.users)
      &&S.users.some(u=>u&&u.role==='gm'&&u.passHash));
    FB.roomSigChecked=false;FB.awaitRoomSig=false;
    if(FB.awaitTimer){clearTimeout(FB.awaitTimer);FB.awaitTimer=null}
    const base=FB.db.ref('salas/'+FB.room);
    FB.presenceRef=base.child('presenca/'+FB.clientId);
    FB.db.ref('.info/connected').on('value',snap=>{
      FB.connected=!!snap.val();updateSyncUI();
      if(FB.connected){FB.presenceRef.onDisconnect().remove();
        if(SESSION)FB.presenceRef.set({nome:isGM()?SESSION.name:(myChar()?myChar().name:SESSION.name),
          papel:isGM()?'mestre':'jogador',authUid:FB.authUid||null,
          appBuild:APP_BUILD,revSeen:FB.remoteRev||0,
          inviteId:(localInvite()||{}).id||null,ts:Date.now()});
        if(isGM()){FB.lastSyncHashes=new Map();FB.legacySnapshotSent=false;
          FB.legacyLastSentAt=0;fbPushState()}
        else{FB.lastSyncAt=Date.now(); // carência p/ o 1º estado chegar
          if(typeof flushActionQueue==='function')flushActionQueue();
          // Entrada tardia/reconexão: pede ao mestre republicar a mesa
          // inteira (cura nó perdido/estado parcial já gravado na sala).
          if(typeof requestSyncResync==='function')
            requestSyncResync('conexao',true)}}});
    base.child('presenca').on('value',snap=>{const v=snap.val()||{};
      const nomes=Object.values(v).map(x=>x.nome+' ('+x.papel+')'
        +(x.appBuild&&x.appBuild!==APP_BUILD
          ?' ⚠️ versão antiga ('+x.appBuild+') — peça p/ recarregar':''));
      // Mestre vê quem está em versão antiga e avisa uma vez por versão.
      if(isGM())Object.values(v).forEach(x=>{
        if(x.appBuild&&x.appBuild!==APP_BUILD&&x.papel==='jogador'){
          FB.warnedOldBuild=FB.warnedOldBuild||new Set();
          const k=x.nome+':'+x.appBuild;
          if(!FB.warnedOldBuild.has(k)){FB.warnedOldBuild.add(k);
            if(typeof showToast==='function')showToast('⚠️ '
              +(x.nome||'Jogador')+' está numa versão antiga da página ('
              +x.appBuild+'; a mesa é '+APP_BUILD
              +'). Peça para ele recarregar a página — senão a tela dele '
              +'fica desatualizada.')}}});
      FB.online=nomes;
      // Builds de quem está na sala: o mestre usa p/ aposentar o
      // retrato legado quando TODOS estiverem no build atual (js/07).
      FB.onlineBuilds=Object.values(v).map(x=>({papel:x.papel||'',
        appBuild:x.appBuild||''}));
      const el=$('#mpOnline');if(el)el.textContent=nomes.length?'👥 Online agora: '+nomes.join(', '):'';
      renderOnlineBox()});
    base.child('pings').on('child_added',snap=>{const pg=snap.val();
      if(!pg||pg.by===FB.clientId)return;
      if(pg.sceneId===scene().id)addPing(pg.x,pg.y,pg.color);
      if(isGM())snap.ref.remove()});
    base.child('estado').on('value',snap=>{
      const raw=snap.val();if(!raw)return;
      // CORREÇÃO FINAL 3 (item 1): mesmo logado como mestre (que
      // ignora o conteúdo), a assinatura da sala é registrada —
      // é ela que a guarda de conflito confere antes de publicar.
      try{const r0=JSON.parse(raw);
        if(r0&&Array.isArray(r0.scenes)){FB.roomMeta={
          rev:+r0.rev||0,
          charIds:(Array.isArray(r0.chars)?r0.chars:[]).map(c=>c.id),
          sceneId:(r0.scenes[r0.activeScene||0]||{}).id||'',
          appBuild:r0.appBuild||''};fbRoomSigSeen()}}catch(e){}
      if(SESSION&&SESSION.role==='gm')return; // mestre logado é a fonte da verdade
      try{let remote=JSON.parse(raw);if(!remote.scenes)return;
        // XSS (D6): chat que veio da rede é sanitizado ANTES de
        // qualquer renderização, também neste caminho legado.
        if(Array.isArray(remote.chat))
          remote.chat.forEach(m=>{if(m&&typeof m.html==='string')
            m.html=sanitizeChatHtml(m.html)});
        if(typeof handleLegacyEstado==='function'){
          // js/07 decide por revisão: ignora retrato já coberto pelo
          // syncV4, aplica como reserva se o syncV4 estiver atrasado/
          // perdido e avisa se a versão da mesa for outra.
          handleLegacyEstado(remote);return}
        if(remote.requiresReload&&(+remote.syncVersion||0)>=4
           &&typeof handleSyncV4==='function'){
          // Sem o js/07 carregado (cache misturado) NÃO retorna: cai
          // p/ aplicar o retrato abaixo, senão o jogador congela.
          if(FB.syncParts)return;
          if(!FB.legacyOnlyWarned){FB.legacyOnlyWarned=true;
            setTimeout(()=>{if(!FB.syncParts&&typeof showToast==='function')
              showToast('🔄 A mesa usa sincronização leve (nós separados). Se nada atualizar, recarregue a página.')},2500)}
          return}
        if(!shouldApplyRemoteEstado(S,remote)){
          if(!FB.warnedGmState){FB.warnedGmState=true;
            console.warn('Estado remoto ignorado: este navegador guarda a mesa do mestre (com senha local) e não será sobrescrito pela visão do jogador.');
            if(typeof showToast==='function')showToast('👑 Este navegador guarda a mesa do mestre: entre como Mestre (a visão do jogador não sobrescreve suas cenas e senhas).')}
          return}
        // Mestre em versão antiga publicava o estado quase inteiro:
        // limpa aqui também, p/ nada secreto ficar guardado local.
        if(!remote.playerView)remote=buildPlayerState(remote);
        if(!storageReady)remoteAppliedBeforeReady=true;
        FB.applying=true;const journalLocal=S.journal,exploredLocal=S.explored;
        const worldsLocal=S.worlds,activeWorldLocal=S.activeWorldId;
        const bindingsLocal=S.loginBindings;
        const sessionLogLocal=S.sessionLog;
        // CORREÇÃO FINAL 1: sussurros integrados do canal próprio
        // são locais — sobrevivem à troca de estado.
        const whispersLocal=(S.chat||[])
          .filter(m=>m&&m.whisperLocal);
        S=remote;S.journal=journalLocal;
        S.sessionLog=sessionLogLocal||[];
        S.worlds=worldsLocal||[];S.activeWorldId=activeWorldLocal;
        S.loginBindings=bindingsLocal||{};
        S.explored=exploredLocal||{}; // memória explorada é local de cada jogador
        if(whispersLocal.length){S.chat=S.chat||[];
          whispersLocal.forEach(m=>{if(!S.chat.some(x=>x.id===m.id))
            S.chat.push(m)})}
        // Imagens locais NÃO são podadas pelo estado recebido: o
        // IndexedDB só ganha imagens novas, nunca apaga as guardadas.
        migrate();selId=null;fittedFor=null;
        FB.remoteRev=Math.max(FB.remoteRev||0,+remote.rev||0);
        FB.lastAppliedRev=Math.max(FB.lastAppliedRev||0,+remote.rev||0);
        FB.lastSyncAt=Date.now();FB.remoteBuild=remote.appBuild||FB.remoteBuild;
        renderAll();applyPermissions();fitIfNeeded();draw();
        save();FB.applying=false;updateSyncUI();
      }catch(e){FB.applying=false}})
    const syncListenError=err=>{
      console.warn('Erro ouvindo a sincronização',err);
      if(typeof showToast==='function')showToast(
        '⚠️ Erro de leitura da mesa online ('
        +((err&&(err.code||err.message))||'desconhecido')
        +'). Confira as regras do Firebase (auth != null) e recarregue.');
      updateSyncUI()};
    // Quota (D11 da auditoria): listeners POR NÓ do syncV4 em vez de
    // 'value' na raiz — o sinal de vida/meta do mestre não baixa mais
    // a árvore inteira (chat+fichas+tokens) em cada jogador.
    // meta/cena/nevoa/combate/usuarios/pendencias/midia: 'value'
    // individual. tokens/fichas/chat: child_added/changed/removed
    // montando FB.syncParts incrementalmente, com handleSyncV4
    // chamado em debounce curto (~120 ms). Sem syncV4 na sala
    // (mestre antigo/off), nenhum listener dispara e o retrato
    // legado do nó 'estado' (acima) segue cobrindo, como antes.
    FB.syncParts={};
    let syncPartsTimer=null;
    const queueSyncParts=()=>{
      if(syncPartsTimer)return;
      syncPartsTimer=setTimeout(()=>{syncPartsTimer=null;
        if(typeof handleSyncV4==='function')
          handleSyncV4(FB.syncParts)},120);
      if(syncPartsTimer&&typeof syncPartsTimer.unref==='function')
        syncPartsTimer.unref()};
    const prunePartsByMeta=metaVal=>{
      // Token/ficha/mensagem removidos somem dos ids do meta: poda
      // as partes incrementais que o meta não lista mais (o
      // child_removed sozinho não basta p/ remontar sem o removido).
      try{
        const meta=typeof metaVal==='string'
          ?JSON.parse(metaVal):metaVal;
        if(!meta||!FB.syncParts)return;
        const prune=(node,ids)=>{
          if(!FB.syncParts[node]||!Array.isArray(ids))return;
          const keep=new Set(ids);
          Object.keys(FB.syncParts[node]).forEach(k=>{
            if(!keep.has(k))delete FB.syncParts[node][k]})};
        prune('tokens',meta.tokenIds);
        prune('fichas',meta.charIds);
        prune('chat',meta.chatIds);
      }catch(e){}};
    const partValue=node=>{
      base.child('syncV4/'+node).on('value',snap=>{
        if(!FB.syncParts)FB.syncParts={};
        FB.syncParts[node]=snap.val();
        if(node==='meta'){prunePartsByMeta(snap.val());
          // CORREÇÃO FINAL 3 (item 1): assinatura da mesa que a
          // SALA já tem — a guarda de conflito compara com ela
          // antes da primeira publicação deste navegador.
          try{const m=typeof snap.val()==='string'
            ?JSON.parse(snap.val()):snap.val();
            if(m)FB.roomMeta={rev:+m.rev||0,
              charIds:Array.isArray(m.charIds)?m.charIds.slice():[],
              sceneId:m.sceneId||'',appBuild:m.appBuild||''}}catch(e){}
          // Meta vazio também é resposta: a sala foi consultada.
          fbRoomSigSeen()}
        queueSyncParts()},syncListenError)};
    ['meta','cena','nevoa','combate','usuarios','pendencias','midia']
      .forEach(partValue);
    ['tokens','fichas','chat'].forEach(node=>{
      const ref=base.child('syncV4/'+node);
      const putChild=snap=>{
        if(!FB.syncParts)FB.syncParts={};
        FB.syncParts[node]=FB.syncParts[node]||{};
        FB.syncParts[node][snap.key]=snap.val();
        queueSyncParts()};
      ref.on('child_added',putChild,syncListenError);
      ref.on('child_changed',putChild,syncListenError);
      ref.on('child_removed',snap=>{
        // Confirma relendo a chave: evento espúrio (ou o disparo
        // inicial de alguns SDKs) não apaga parte viva da mesa.
        const key=snap.key;
        try{const r=ref.child(key).once('value');
          if(r&&typeof r.then==='function')r.then(s2=>{
            if(!s2||s2.val()!=null)return;
            if(FB.syncParts&&FB.syncParts[node]
               &&key in FB.syncParts[node]){
              delete FB.syncParts[node][key];queueSyncParts()}
          }).catch(()=>{});
        }catch(e){}},syncListenError)});
    // Pedido de ressincronização do jogador (entrada tardia, atraso
    // detectado ou botão 🔄): mestre republica a mesa inteira.
    // Nó novo dentro da sala; regras atuais já cobrem.
    base.child('syncPedidos').on('child_added',snap=>{
      if(isGM()&&typeof handleSyncPedido==='function')
        handleSyncPedido(snap.key,snap.val());
      else if(isGM())snap.ref.remove()});
    base.child('imagens').on('child_added',snap=>{
      const data=snap.val();
      if(typeof data==='string'&&data&&typeof FB!=='undefined'){
        FB.mediaCache=FB.mediaCache||new Map();
        if(!FB.mediaCache.has(snap.key)){
          FB.mediaCache.set(snap.key,data);
          // Só reaplica (agrupado) se esta mídia faltava na tela:
          // ao entrar, TODAS as imagens antigas disparam aqui e
          // reaplicar a mesa por imagem travava o jogador.
          if(typeof syncMediaArrived==='function')
            syncMediaArrived(snap.key);
          else if(FB.syncParts&&typeof handleSyncV4==='function')
            handleSyncV4(FB.syncParts)}}});
    base.child('efeitos').on('child_added',snap=>{const fx=snap.val();
      if(!fx||fx.by===FB.clientId)return;
      if(fx.sceneId===scene().id&&Date.now()-(fx.ts||0)<6000)
        spawnFxEvents(fx.events||[]);
      if(isGM())snap.ref.remove()});
    base.child('acoes').on('child_added',snap=>{
      if(!isGM())return;const a=snap.val();if(!a||a.by===FB.clientId)return;
      applyPlayerAction(a);snap.ref.remove()});
    // Login do jogador sem hash na rede: tentativa -> mestre valida ->
    // resposta. Nós novos dentro da sala; as regras atuais
    // (auth != null em salas/$sala) já cobrem, sem republicar regra.
    base.child('loginTentativas').on('child_added',snap=>{
      if(isGM())handleLoginAttempt(snap.key,snap.val())});
    base.child('loginRespostas').on('child_added',snap=>{
      handleLoginResponse(snap.key,snap.val())});
    // CORREÇÃO FINAL 1: canal de sussurros — cada aparelho
    // integra localmente só os que decifra como envolvido.
    base.child('sussurros').on('child_added',snap=>{
      if(typeof handleWhisperNode==='function')
        handleWhisperNode(snap.key,snap.val())});
    fbSweepLoginAttempts()
  }catch(e){console.warn('Erro ao conectar Firebase',e);
    FB.connected=false;FB.db=null;FB.authError=fbAuthErrorMessage(e);
    updateSyncUI()}
  finally{FB.connecting=false;updateSyncUI()}}
// HTML de chat vindo de jogador: só formatação simples (sem script/atributos).
function sanitizeChatHtml(html){return String(html==null?'':html).slice(0,4000)
  .replace(/<\/?(b|i|em|strong|br)>/gi,m=>m.toLowerCase())
  .replace(/<span\s+class="\s*(big|small|crit|fail)(\s+(crit|fail))?\s*">/gi,
    (m,a,b)=>'<span class="'+a+(b?' '+b.trim():'')+'">')
  .replace(/<\/(span)>/gi,'</span>')
  .replace(/<(?!\/?(b|i|em|strong|br)>|span\s+class="(big|small|crit|fail)( (crit|fail))?">|\/span>)/g,'&lt;')}
function applyPlayerAction(a){
  if(a&&a.actionId){FB.processedActions=FB.processedActions||new Set();
    if(FB.processedActions.has(a.actionId))return;
    FB.processedActions.add(a.actionId);
    if(FB.processedActions.size>500)FB.processedActions.clear()}
  // Vínculo do login aprovado: havendo vínculo p/ o usuário, a ação
  // PRECISA trazer o authUid do login aprovado — omitir o authUid
  // não passa mais (era o furo de impersonação da auditoria, D5);
  // authUid diferente do vínculo também é recusado.
  const bind=a&&a.userId&&S.loginBindings?S.loginBindings[a.userId]:null;
  if(bind&&(!a.authUid||!bind.authUid||a.authUid!==bind.authUid)){
    const uB=S.users.find(x=>x.id===a.userId);
    addChat('Sistema','🔒 Ação recusada: <b>'
      +esc(uB?uB.name:'jogador')+'</b> tentou agir de outro aparelho/'
      +'login sem entrar de novo. Peça para ele sair e entrar pelo convite.',
      false,{secret:true,noSync:true});
    return}
  if(S.invite&&S.invite.id){
    const ok=a&&a.inviteId===S.invite.id&&Date.now()<=S.invite.exp;
    if(!ok){const u0=a&&a.userId?S.users.find(x=>x.id===a.userId):null;
      addChat('Sistema','⏰ Ação recusada: <b>'
        +esc(u0?u0.name:'jogador')+'</b> está com convite expirado ou '
        +'inválido — peça para ele abrir o link de convite atual.');
      return}}
  if(a&&a.type==='fx'){const u=(S.users||[]).find(x=>x.id===a.userId);
    if(u&&u.role==='player'&&a.sceneId===scene().id){
      spawnFxEvents(a.events||[]);
      if(typeof fbSendFx==='function')fbSendFx((a.events||[]).slice(0,24))}
    return}
  const u=a.userId?S.users.find(x=>x.id===a.userId):null;
  if(a.type==='chat'&&a.msg){if(!S.chat.some(m=>m.id===a.msg.id)){
    const c=u&&u.charId?S.chars.find(x=>x.id===u.charId):null;
    addChat(c?c.name:(u?u.name:'Jogador'),sanitizeChatHtml(a.msg.html),true)}}
  else if(a.type==='whisper'){
    // ETAPA 10 + CORREÇÃO FINAL 1: o mestre VALIDA o sussurro
    // do jogador — remetente é o usuário da ação (nunca o nome
    // que ele digitou), o alvo precisa existir na mesa e o texto
    // é texto puro. Em vez de entrar no estado, o mestre PUBLICA
    // no canal cifrado de sussurros (publishWhisper, js/11); o
    // eco do nó integra no chat dele e nos dos envolvidos.
    const target=S.users.find(x=>x.id===a.toUserId);
    const txt=String(a.text==null?'':a.text).slice(0,2000).trim();
    if(u&&u.role==='player'&&target&&txt){
      const c=u.charId?S.chars.find(x=>x.id===u.charId):null;
      const fromName=c?c.name:u.name;
      if(typeof publishWhisper==='function')
        publishWhisper({from:u.id,fromName,
          to:target.id,toName:target.name,text:txt});
      else // reserva (js/11 não carregou): comportamento antigo
        addChat(fromName,whisperHtml(target.name,txt),true,
          {whisper:whisperMark(u.id,fromName,
            {userId:target.id,name:target.name})})}}
  else if(a.type==='tokenMove'||a.type==='tokenHp'){
    const sc=S.scenes.find(s=>s.id===a.sceneId);const t=sc&&sc.tokens.find(x=>x.id===a.tokenId);
    if(t&&u&&u.role==='player'&&t.charId&&t.charId===u.charId){
      if(a.type==='tokenMove'){ // mestre valida: turno, deslocamento e parede
        let targetX=+a.x||0,targetY=+a.y||0;
        if(tokenSpeedM(t)<=0&&(Math.abs(targetX-t.x)>1e-9
           ||Math.abs(targetY-t.y)>1e-9)){save();draw();return}
        if(S.combat.active){
          const entry=combatEntryForToken(t);
          if(!entry||!isTokenTurn(t)){save();draw();return}
          const econ=entryEcon(entry),budget=movementBudgetM(entry,t);
          const straightM=Math.hypot(targetX-t.x,targetY-t.y)*(sc.metersPer||1.5);
          const reported=isFinite(+a.moveUsedM)?+a.moveUsedM:null;
          const wantedUsed=Math.max(econ.moveUsedM+straightM,
            reported===null?0:reported);
          const clampRes=clampMoveByBudget(econ.moveUsedM,budget,
            Math.max(straightM,wantedUsed-econ.moveUsedM));
          if(clampRes.blocked&&straightM>0){
            const f=clampRes.allowedM/straightM;
            targetX=t.x+(targetX-t.x)*f;targetY=t.y+(targetY-t.y)*f}
          econ.moveUsedM=Math.min(budget,econ.moveUsedM+clampRes.allowedM)}
        else if(S.settings&&S.settings.limitMoveOutCombat){
          const straightM=Math.hypot(targetX-t.x,targetY-t.y)*(sc.metersPer||1.5);
          const budget=tokenSpeedM(t);
          if(straightM>budget&&straightM>0){
            const f=budget/straightM;
            targetX=t.x+(targetX-t.x)*f;targetY=t.y+(targetY-t.y)*f}}
        const oldC={x:t.x+t.size/2,y:t.y+t.size/2};
        const newC={x:targetX+t.size/2,y:targetY+t.size/2};
        const res=tokenAltitudeM(t)>=3
          ?{x:newC.x,y:newC.y,blocked:false}
          :resolveMovementCells(oldC,newC,0.42*t.size,sc.walls||[]);
        t.x=res.x-t.size/2;t.y=res.y-t.size/2;invalidateVision();
        // Saiu do alcance de um inimigo? O mestre (autoridade) oferece
        // o ataque de oportunidade — nunca automático.
        if(typeof maybeOfferOpportunity==='function')
          maybeOfferOpportunity(t,oldC.x,oldC.y,{fromRemote:true})}
      else{const cHp=charOfToken(t),oldHp=t.hp;
        t.hp=Math.max(0,Math.min(t.hpMax,Math.round(+a.hp)||0));
        t.hpTemp=Math.max(0,Math.min(999,Math.round(+a.hpTemp)||0));syncCharHp(t);
        if(cHp&&t.hp<oldHp)afterDamageEffects(cHp,oldHp-t.hp,{wasAbove:oldHp>0});
        if(cHp&&t.hp>oldHp)afterHealEffects(cHp,t.hp-oldHp,{wasAtOrBelowZero:oldHp<=0})}
      save();renderChars();draw()}}
  else if(a.type==='doorToggle'){ // mestre valida porta do jogador
    const sc=S.scenes.find(s=>s.id===a.sceneId);
    const w=sc&&(sc.walls||[]).find(x=>x.id===a.wallId&&x.type==='door');
    const t=sc&&u&&u.charId?sc.tokens.find(x=>x.charId===u.charId):null;
    if(w&&t&&u.role==='player'&&sc.allowPlayerDoors!==false&&!S.paused&&
       doorAdjacentTo(t.x+t.size/2,t.y+t.size/2,w,1.6)){
      w.open=!!a.open;invalidateVision();save();draw()}}
  else if(a.type==='tokenLight'){
    const sc=S.scenes.find(s=>s.id===a.sceneId);
    const t=sc&&sc.tokens.find(x=>x.id===a.tokenId);
    if(t&&u&&u.role==='player'&&t.charId&&t.charId===u.charId){
      t.lightBrightM=Math.max(0,Math.min(60,+a.lightBrightM||0));
      t.lightDimM=Math.max(0,Math.min(60,+a.lightDimM||0));
      if(typeof a.lightKind==='string'
         &&LIGHT_PRESETS[a.lightKind]!==undefined)
        t.lightKind=a.lightKind;
      if(typeof a.lightOn==='boolean')t.lightOn=a.lightOn;
      invalidateVision();save();renderEditor();draw()}}
  else if(a.type==='tokenAltitude'){
    const sc=S.scenes.find(s=>s.id===a.sceneId);
    const t=sc&&sc.tokens.find(x=>x.id===a.tokenId);
    if(t&&u&&u.role==='player'&&t.charId&&t.charId===u.charId){
      setTokenAltitude(t,+a.altitudeM||0);
      save();renderEditor();draw()}}
  else if(a.type==='ping'){if(a.sceneId===scene().id&&isFinite(+a.x)&&isFinite(+a.y))
    addPing(+a.x,+a.y,typeof a.color==='string'?a.color:'#22d3ee')}
  else if(a.type==='tokenCond'||a.type==='tokenTarget'){
    const sc=S.scenes.find(s=>s.id===a.sceneId);const t=sc&&sc.tokens.find(x=>x.id===a.tokenId);
    if(t&&u){if(a.type==='tokenCond'&&u.role==='player'&&t.charId&&t.charId===u.charId
        &&Array.isArray(a.conditions)){
        const removedConds=tokenConds(t)
          .filter(k=>!a.conditions.includes(k));
        t.conditions=a.conditions.filter(c=>CONDITION_KEYS.includes(c));
        const cc=charOfToken(t);
        if(cc&&removedConds.length)
          [...effectsOfChar(cc)].forEach(e=>{
            const given=[...(e.condition?[e.condition]:[]),
              ...(e.conditions||[])];
            if(given.some(k=>removedConds.includes(k)))
              endActiveEffect(e,'condição removida manualmente',
                {silent:true,keepTemp:true})});
        if(cc){cc.conditions=[...t.conditions];
          S.scenes.forEach(s2=>s2.tokens.forEach(x=>{
            if(x.charId===cc.id)x.conditions=[...t.conditions]}))}
        save();renderChars();draw()}
      else if(a.type==='tokenTarget'){t.targets=t.targets||[];
        t.targets=a.on?[...new Set([...t.targets,u.id])]:t.targets.filter(x=>x!==u.id);
        save();draw()}}}
  else if(a.type==='charHp'||a.type==='charColor'){
    const c=S.chars.find(x=>x.id===a.charId);
    if(c&&u&&u.charId===c.id){
      if(a.type==='charHp'){c.hp=clampHpValue(c,+a.hp||0);
        c.hpTemp=Math.max(0,Math.min(999,Math.round(+a.hpTemp)||0));syncTokenHp(c)}
      else if(/^#[0-9a-fA-F]{6}$/.test(a.color||'')){c.color=a.color;S.scenes.forEach(s=>s.tokens.forEach(t=>{if(t.charId===c.id)t.color=c.color}))}
      save();renderChars();draw()}}
  else if(a.type==='charCreate'&&u&&u.role==='player'
      &&!canCreatePlayerChar(u.id)){ // limite por jogador (anim11)
    addChat('Sistema','🚫 <b>'+esc(u.name)+'</b> tentou criar outro '
      +'personagem, mas já atingiu o limite dele ('
      +charLimitFor(u)+') — criação recusada pelo mestre. '
      +'Libere em 👥 Usuários se quiser permitir.',
      false,{secret:true,noSync:true})}
  else if(a.type==='charCreate'){ // jogador cria o próprio personagem (guiado)
    if(u&&u.role==='player'&&a.char&&typeof a.char==='object'){
      const raw=a.char;
      const c=migrateChar5e({...raw,
        id:(typeof raw.id==='string'&&raw.id
          &&!S.chars.some(x=>x.id===raw.id))?raw.id:uid(),
        kind:'player',
        name:String(raw.name||'Personagem').slice(0,60),
        level:Math.max(1,Math.min(20,Math.round(+raw.level||1))),
        hpMax:Math.max(1,Math.min(400,Math.round(+raw.hpMax||10))),
        ac:Math.max(0,Math.min(30,Math.round(+raw.ac||10)))});
      ATTRS.forEach(at=>c.attrs[at]=Math.max(1,Math.min(20,
        Math.round(+c.attrs[at]||10))));
      c.hp=clampHpValue(c,c.hpMax);c.hpTemp=0;
      c.exhaustion=0;c.conditions=[];
      c.attacks=(Array.isArray(raw.attacks)?raw.attacks:[])
        .slice(0,10).map(sanitizeAttack);
      c.spells=(Array.isArray(raw.spells)?raw.spells:[])
        .slice(0,40).map(sanitizeSpell);
      c.resources=(Array.isArray(raw.resources)?raw.resources:[])
        .slice(0,10).map(sanitizeResource);
      c.spellSlots=sanitizeSpellSlots(raw.spellSlots);
      c.spellcasting=sanitizeSpellcasting(raw.spellcasting);
      // Mestre recalcula proficiências: só lista/quantidade da classe +
      // raça (fixa não consome, extra separada); ★ só Ladino/Bardo;
      // resistências são as da classe. Ajuste vem com aviso no chat.
      const profNotes=[];
      c.clsKey=CLASS_SKILL_CHOICES[raw.clsKey]?raw.clsKey:classKeyOfChar(c);
      c.raceKey=(typeof raw.raceKey==='string'&&RACES[raw.raceKey])
        ?raw.raceKey:raceKeyOfChar(c);
      {const race0=RACES[c.raceKey];
       c.size=(race0&&race0.size)||'Médio';
       c.resistTypes=race0?[...(race0.resist||[])]:[]}
      {const wanted={};
       const rawSkills=(raw.skills&&typeof raw.skills==='object')
         ?raw.skills:{};
       SKILLS.forEach(sk=>{if(+rawSkills[sk[0]]>=1)
         wanted[sk[0]]=Math.min(2,Math.round(+rawSkills[sk[0]]))});
       // skillChoices declarado ajuda a desempatar, mas não fura a regra:
       // quem manda é a auditoria sobre as proficiências enviadas.
       // Antecedente alegado entra como fonte fixa extra na limpeza
       // (não consome vaga da classe), mas só o recálculo abaixo vale.
       const sentBg=(raw.background&&typeof raw.background==='object')
         ?raw.background:null;
       const bgCandidate=backgroundCandidateSkills(sentBg);
       const clean=sanitizeSkillProficiencies(c.clsKey,c.raceKey,wanted,
         c.level,bgCandidate);
       c.skills=clean.skills;
       c.skillChoices={class:clean.classPicks,race:clean.racePicks,
         background:[]};
       profNotes.push(...clean.notes);
       // Antecedente validado pelo mestre: resolve da chave + escolhas
       // contra as proficiências limpas, sem confiar em skills/tools/
       // languages/equipment/coins/textos enviados. Incompleto entra
       // parcial com aviso; desconhecido/forjado sai fora.
       c.background=null;c.coins={po:0,pp:0,pc:0};
       if(sentBg&&BACKGROUNDS[sentBg.key]){
         const existingSkills=SKILLS.map(sk=>sk[0]).filter(k=>
           c.skills[k]>=1&&!bgCandidate.includes(k));
         const res=resolveBackground(sentBg.key,
           backgroundChoicesFromSent(sentBg,
             BG_CLASS_FIXED_TOOLS[c.clsKey]||[]),
           {existingSkills,
            existingTools:BG_CLASS_FIXED_TOOLS[c.clsKey]||[],
            existingLanguages:raceLanguages(c.raceKey)});
         bgCandidate.forEach(k=>{
           if(!res.skills.includes(k)&&!existingSkills.includes(k))
             c.skills[k]=0});
         res.skills.forEach(k=>{if(c.skills[k]<1)c.skills[k]=1});
         let expLeft=expertiseAllowance(c.clsKey,c.level)
           -SKILLS.filter(sk=>c.skills[sk[0]]>=2).length;
         SKILLS.forEach(sk=>{const k=sk[0];
           if(expLeft>0&&wanted[k]>=2&&c.skills[k]===1){
             c.skills[k]=2;expLeft--}});
         const storedSent=storedBackground({background:sentBg});
         if(storedSent){
           c.traits=stripBackgroundLines(c.traits,storedSent,'traits');
           c.inventory=stripBackgroundLines(c.inventory,storedSent,
             'inventory')}
         const traitsText=backgroundTraitsText(res);
         const inventoryText=backgroundInventoryText(res);
         c.traits=(c.traits?c.traits.replace(/\n+$/,'')+'\n':'')
           +traitsText;
         c.inventory=(c.inventory
           ?c.inventory.replace(/\n+$/,'')+'\n':'')+inventoryText;
         c.coins={po:res.coins,pp:0,pc:0};
         c.background={key:res.key,name:res.name,skills:res.skills,
           substituteSkills:res.substituteSkills,
           duplicateSkills:res.duplicateSkills,tools:res.tools,
           languages:res.languages,equipment:res.equipment,
           coins:{po:res.coins},
           feature:{name:res.feature[0],desc:res.feature[1]},
           traitsText,inventoryText};
         c.skillChoices.background=res.skills;
         if(!res.complete)profNotes.push('antecedente '+res.name
           +' incompleto: '+res.errors.join(' · ')
           +' — dá p/ completar na ficha')}
       else if(raw.background){
         profNotes.push('antecedente desconhecido removido');
         if(sentBg){
           if(typeof sentBg.traitsText==='string'&&sentBg.traitsText)
             c.traits=c.traits.replace(sentBg.traitsText,'')
               .replace(/\n{3,}/g,'\n\n').trim();
           if(typeof sentBg.inventoryText==='string'
              &&sentBg.inventoryText)
             c.inventory=c.inventory.replace(sentBg.inventoryText,'')
               .replace(/\n{3,}/g,'\n\n').trim()}}}
      if(c.clsKey&&CLASS_PROFICIENCIES[c.clsKey]){
        const classSaves=CLASS_PROFICIENCIES[c.clsKey].saves;
        const sentSaves=ATTRS.filter(at=>raw.saves&&raw.saves[at]);
        if(sentSaves.length!==classSaves.length
           ||!classSaves.every(at=>sentSaves.includes(at)))
          profNotes.push('resistências ajustadas p/ as da classe ('
            +classSaves.join(' e ')+')');
        ATTRS.forEach(at=>c.saves[at]=classSaves.includes(at))}
      else{ // sem classe: no máximo 2 resistências
        const sentSaves=ATTRS.filter(at=>c.saves[at]);
        if(sentSaves.length>2){sentSaves.slice(2)
          .forEach(at=>c.saves[at]=false);
          profNotes.push('resistências limitadas a 2 (sem classe definida)')}}
      // Progressão recalculada pelo mestre: subclasse válida p/ classe e
      // nível, XP no limiar do nível, talentos só dos ASI alcançados,
      // magias dentro da lista/contagem, espaços e recursos da classe.
      {const tpl=CLASS_TEMPLATES[c.clsKey];
       // anim12: subclasse = só a enviada e válida; sem envio
       // válido fica '' (a ficha convida a escolher) — o mestre
       // NUNCA impõe um caminho que o jogador não escolheu.
       c.subclass=(tpl&&c.level>=subclassLevelFor(c.clsKey)
         &&subclassOf(c.clsKey,raw.subclass))?raw.subclass:'';
       c.subclassName=c.subclass
         ?subclassOf(c.clsKey,c.subclass).name:'';
       c.xp=XP_THRESHOLDS[c.level-1];c.levelUpReady=false;
       const asiCount=asiLevelsFor(c.clsKey)
         .filter(l=>l<=c.level).length;
       c.feats=[...new Set((Array.isArray(raw.feats)?raw.feats:[])
         .filter(n=>featByName(n)))].slice(0,asiCount);
       if(tpl){
         c.hitDiceType=tpl.hitDie;
         c.hitDiceLeft=c.level;
         c.attacksPerAction=classAttacksPerAction(c.clsKey,c.level);
         c.spellSlots=classSpellSlots(
           casterKindFor(c.clsKey,c.subclass),c.level);
         c.spellcasting={attr:castAttrFor(c.clsKey,c.subclass),
           dcAdjust:c.spellcasting.dcAdjust,
           atkAdjust:c.spellcasting.atkAdjust};
         c.resources=[...classResourcesFor(c.clsKey,c.level,c.attrs,
             c.subclass),
           ...((RACES[c.raceKey]||{}).resources||[])]
           .map(r=>sanitizeResource({name:r[0],total:r[1],used:0,
             recharge:r[2]}));
         if(c.feats.includes('Sortudo'))
           c.resources.push(sanitizeResource({name:'Pontos de Sorte',
             total:3,used:0,recharge:'longo'}));
         // Alerta: +5 já vem no initOther da ficha enviada.
         if(c.feats.includes('Resiliente')){
           const extra=ATTRS.filter(at=>raw.saves&&raw.saves[at]
             &&!tpl.saves.includes(at));
           if(extra.length)c.saves[extra[0]]=true}
         if(c.clsKey==='bardo'&&c.subclass==='conhecimento'
            &&c.level>=3&&Array.isArray(c.choices.loreSkills))
           c.choices.loreSkills.slice(0,3).forEach(k=>{
             if(skillByKey(k)&&c.skills[k]<1)c.skills[k]=1});
         if(c.clsKey==='druida'&&c.subclass==='terra'
            &&!SUBCLASSES.druida.terra.terrainSpells[
              c.choices&&c.choices.terrain])
           c.choices.terrain='floresta';
         if(Array.isArray(c.choices.invocations))
           c.choices.invocations=c.choices.invocations
             .filter(v=>INVOCATIONS.some(o=>o[0]===v))
             .slice(0,invocationsKnown(c.level));
         if(Array.isArray(c.choices.metamagic))
           c.choices.metamagic=c.choices.metamagic
             .filter(v=>METAMAGICS.some(o=>o[0]===v))
             .slice(0,metamagicKnown(c.level));
         // PV esperado da criação guiada (média do dado de vida)
         const race=RACES[c.raceKey];
         const expectedHp=classHp(tpl.hitDie,c.level,modOf(c.attrs.CON))
           +(race&&race.hpPerLevel?race.hpPerLevel*c.level:0)
           +(c.subclass==='draconica'?c.level:0)
           +(c.feats.includes('Robusto')?2*c.level:0);
         if(c.hpMax!==expectedHp){
           profNotes.push('PV máximo ajustado p/ '+expectedHp
             +' (média do dado de vida da classe)');
           c.hpMax=expectedHp}
         // Magias: só lista da classe (ou concedidas), nível e contagem
         const granted=grantedSpellsFor(c.clsKey,c.subclass,c.level,
           c.choices&&c.choices.terrain);
         const castMod=modOf(c.attrs[castAttrFor(c.clsKey,c.subclass)]);
         const cantMax=cantripsKnownFor(c.clsKey,c.level,c.subclass);
         const spellMax=spellsToChooseFor(c.clsKey,c.level,castMod,
           c.subclass);
         const classList=CLASS_SPELL_LISTS[
           casterKindFor(c.clsKey,c.subclass)==='third'?'mago':c.clsKey]||[];
         const innate=innateSpellsFor(c.raceKey,c.level);
         let cant=0,known=0;const kept=[];
         c.spells.forEach(sp=>{
           const entry=COMPENDIUM_SPELLS.find(x=>x.name===sp.name);
           if(!entry)return;
           const isGranted=granted.includes(sp.name);
           const isRaceCantrip=(sp.level===0&&c.raceKey==='alto-elfo'
             &&(entry.classes||[]).includes('mago'))
             ||innate.includes(sp.name);
           if(!isGranted&&!isRaceCantrip&&!classList.includes(sp.name)){
             profNotes.push(sp.name+' fora da lista da classe (removida)');
             return}
           if(sp.level>maxSpellLevelFor(c.clsKey,c.level,c.subclass)
              &&!isGranted&&!innate.includes(sp.name)){
             profNotes.push(sp.name+' acima do nível de magia (removida)');
             return}
           if(!isGranted&&!isRaceCantrip){
             if(sp.level===0){if(cant>=cantMax)return;cant++}
             else{if(known>=spellMax)return;known++}}
           if(!kept.some(x=>x.name===sp.name))
             kept.push(sanitizeSpell({...entry,id:sp.id}))});
         c.spells=kept;c.grantedSpells=[];c.innateSpells=[];
         ensureGrantedSpells(c);ensureInnateSpells(c);
         ensureInvocationSpells(c);ensurePactEffects(c);
         c.features=featuresForChar(c).map(f=>f.name)}
       c.hp=clampHpValue(c,c.hpMax)}
      c.ownerUserId=u.id; // dono registrado: é o que o limite conta
      S.chars.push(c);u.charId=c.id;placeCharToken(c);
      if(c.clsKey==='patrulheiro'&&c.subclass==='mestre-feras'
         &&c.choices&&c.choices.companion)
        spawnCompanion(c,c.choices.companion);
      addChat('Sistema','🧙 <b>'+esc(u.name)+'</b> criou o personagem <b>'
        +esc(c.name)+'</b>'+(c.race?' — '+esc(c.race):'')
        +(c.cls?' · '+esc(c.cls)+(c.subclassName
          ?' ('+esc(c.subclassName)+')':'')+' nível '+c.level:'')
        +(c.background?' · 📜 '+esc(c.background.name):'')+'.'
        +(profNotes.length?'<br>⚠️ <b>Proficiências ajustadas pela regra:</b> '
          +esc(profNotes.join(' · ')):''));
      save();renderChars();renderCombat();renderEditor();draw()}}
  else if(a.type==='levelUpProposal'){ // jogador propõe; mestre confirma no chat
    const c=S.chars.find(x=>x.id===a.charId);
    if(c&&u&&u.role==='player'&&u.charId===c.id
       &&a.choices&&typeof a.choices==='object'){
      let choices=null;
      try{choices=JSON.parse(JSON.stringify(a.choices))}catch(e){}
      if(choices)createLevelUpProposal(c,choices,u.name)}}
  else if(a.type==='charUpdate'){ // jogador edita só a própria ficha (whitelist)
    const c=S.chars.find(x=>x.id===a.charId);
    if(c&&u&&u.role==='player'&&u.charId===c.id){
      const warnings=[];
      applyCharPatch(c,sanitizeCharPatch(c,a.patch,warnings));
      if(warnings.length)addChat('Sistema','⚠️ <b>'+esc(c.name)
        +'</b>: '+esc(warnings.join(' · '))+'.');
      save();renderChars();renderCombat();renderEditor();draw()}}
  else if(a.type==='charAction'){ // ataque/magia/descanso/morte/concentração do jogador
    const c=S.chars.find(x=>x.id===a.charId);
    if(c&&u&&u.role==='player'&&u.charId===c.id){
      // Mestre recalcula alcance, linha de visão, espaços e bônus na ficha
      // dele; os dados rolados pelo jogador são conferidos e reaproveitados.
      const opts={fromRemote:true,actorRole:'player',actorUserId:u.id,
        targetTokenId:a.targetTokenId||null,diceQueue:Array.isArray(a.rolls)?a.rolls:[],
        force:false,opportunity:false,mode:a.mode||null};
      if(a.kind==='attack'&&c.attacks.some(x=>x.id===a.attackId))
        performAttack(c,a.attackId,null,opts);
      else if(a.kind==='multiattack'&&effectiveMultiattack(c))
        performMultiattack(c,{...opts});
      else if(a.kind==='spell'&&c.spells.some(x=>x.id===a.spellId))
        performCast(c,a.spellId,null,{...opts,slotLevel:a.slotLevel,
          missileTargets:Array.isArray(a.missileTargets)
            ?a.missileTargets.filter(x=>typeof x==='string').slice(0,12):null,
          beamTargets:Array.isArray(a.beamTargets)
            ?a.beamTargets.filter(x=>typeof x==='string').slice(0,4):null,
          multiTargets:Array.isArray(a.multiTargets)
            ?a.multiTargets.filter(x=>typeof x==='string').slice(0,12):null,
          areaConfirmed:!!a.areaCenter,areaCenter:a.areaCenter||null,
          areaAngle:a.areaAngle||0,
          destCell:(a.destCell&&isFinite(+a.destCell.x)
            &&isFinite(+a.destCell.y))
            ?{x:Math.round(+a.destCell.x),y:Math.round(+a.destCell.y)}
            :null,
          resistType:typeof a.resistType==='string'
            ?a.resistType.slice(0,30):null,
          metamagic:typeof a.metamagic==='string'
            ?a.metamagic.slice(0,20):null});
      else if(a.kind==='attack'||a.kind==='spell')
        addChat(c.name,'⛔ <b>'+(a.kind==='attack'?'Ataque':'Magia')
          +' não encontrado na ficha</b> — pode ter sido removido ou '
          +'renomeado. Abra a ficha e tente pelo botão atual.');
      else if(a.kind==='feature'&&typeof a.featureKey==='string'
          &&typeof useClassFeature==='function'){
        // ✨ Característica de classe (anim12): o mestre REVALIDA
        // tudo em useClassFeature (classe, nível, recurso, economia
        // do turno) — a chave é só o pedido; jogador não forja
        // efeito, uso extra nem ataque bônus por este canal.
        const fOpts={...opts,
          formKey:typeof a.formKey==='string'?a.formKey.slice(0,30):undefined,
          spec:typeof a.spec==='string'?a.spec.slice(0,40):undefined,
          convMode:['criar','quebrar'].includes(a.convMode)?a.convMode:undefined,
          slotLevel:Math.max(0,Math.min(9,Math.round(+a.slotLevel||0)))||undefined,
          amount:Math.max(0,Math.min(999,Math.round(+a.amount||0)))||undefined,
          targetCharId:typeof a.targetCharId==='string'?a.targetCharId:null,
          pendingId:typeof a.pendingId==='string'
            ?a.pendingId.slice(0,60):undefined};
        useClassFeature(c,a.featureKey.slice(0,40),fOpts)}
      else if(a.kind==='grapple'
          &&['grapple','shove-push','shove-prone']
            .includes(a.grappleMode)){
        // 🤼 Agarrar/Empurrar (etapa3): o mestre reexecuta TUDO
        // em performGrapple (economia, alcance, tamanho, rolagens
        // e a eventual pergunta ao dono do alvo) — o pedido do
        // jogador é só modo + alvo.
        if(typeof performGrapple==='function')
          performGrapple(c,{...opts,mode:a.grappleMode,
            // ETAPA 5: empurrar/agarrar de talento (ação bônus) —
            // performGrapple confere o talento e a pré-condição
            // do turno no lado do mestre (grappleBonusLegit).
            bonusUse:!!a.bonusUse,
            pushM:Math.max(0,Math.min(3,+a.pushM||0)),
            targetTokenId:a.targetTokenId||null})}
      else if(a.kind==='grappleDef'&&typeof a.offerId==='string'
          &&['atletismo','acrobacia'].includes(a.skill)){
        // 🛡️ Defesa do agarrão (etapa3): quem envia é o DONO DO
        // ALVO (a.charId = ficha dele, conferido no cabeçalho do
        // charAction) e resolveGrappleDefense revalida que a
        // oferta é dele antes de rolar a defesa.
        if(typeof resolveGrappleDefense==='function')
          resolveGrappleDefense(a.offerId,a.skill,
            {...opts,fromRemote:true,charId:c.id,
             diceQueue:Array.isArray(a.rolls)&&a.rolls.length
               ?a.rolls:undefined})}
      else if(a.kind==='escape'){
        // 🔓 Soltar-se (etapa3): mestre revalida agarrão ativo,
        // turno e ação em performEscapeGrapple.
        if(typeof performEscapeGrapple==='function')
          performEscapeGrapple(c,{...opts,
            skill:['atletismo','acrobacia'].includes(a.skill)
              ?a.skill:null})}
      else if(a.kind==='releaseGrapple'){
        if(typeof releaseGrapples==='function')
          releaseGrapples(c,opts)}
      else if(a.kind==='offhand'
          &&c.attacks.some(x=>x.id===a.attackId)){
        // 🗡️🗡️ Luta com Duas Armas (etapa3): o mestre revalida
        // o par de armas, a ação bônus e o dano sem atributo em
        // performOffhandAttack — a marca bonusAttack nasce lá
        // dentro, nunca do cliente (anti-forja, como o monge).
        if(typeof performOffhandAttack==='function')
          performOffhandAttack(c,a.attackId,null,opts)}
      else if(a.kind==='smite'&&typeof a.offerId==='string'){
        // ⚡ Castigo Divino (etapa2): o dono escolhe o espaço (ou
        // passa) — o mestre revalida oferta, dono, espaço livre e
        // alvo vivo em resolveSmite. slotLevel 0 = passar.
        const slS=Math.max(0,Math.min(5,Math.round(+a.slotLevel||0)));
        if(typeof resolveSmite==='function')
          resolveSmite(a.offerId,slS,{...opts,fromRemote:true,
            charId:c.id,
            diceQueue:Array.isArray(a.rolls)&&a.rolls.length
              ?a.rolls:undefined})}
      else if(a.kind==='rest'&&['curto','longo'].includes(a.restKind))
        performRest(c,a.restKind,opts);
      else if(a.kind==='useItem'&&typeof a.itemId==='string'
          &&typeof useItem==='function'){
        // ETAPA 8: usar item (poção etc.) — o mestre REVALIDA
        // posse, quantidade, economia do turno, adjacência e
        // cargas em useItem; os dados do jogador são conferidos
        // pela fila (diceQueue), como nos ataques/magias.
        useItem(c,a.itemId.slice(0,60),{...opts,fromRemote:true,
          targetCharId:typeof a.targetCharId==='string'
            ?a.targetCharId:null})}
      else if(a.kind==='shopBuy'&&typeof a.stockId==='string'
          &&typeof shopBuy==='function'){
        // ETAPA 8/9: compra na loja — o mestre REVALIDA estoque,
        // preço e saldo na mesa DELE em shopBuy (o cliente só
        // pediu; moedas e item são conferidos aqui).
        shopBuy(c,a.stockId.slice(0,60),
          Math.max(1,Math.min(20,Math.round(+a.packs||1))),
          {...opts,fromRemote:true})}
      else if(a.kind==='attune'&&typeof a.itemId==='string'
          &&typeof attuneItem==='function'){
        // ETAPA 8: sintonizar/desintonizar — attuneItem revalida
        // o item, o teto de 3 e faz o descanso curto no mestre.
        attuneItem(c,a.itemId.slice(0,60),{...opts,fromRemote:true})}
      else if(a.kind==='deathSave')performDeathSave(c,opts);
      else if(a.kind==='reaction'&&typeof a.offerId==='string'
          &&['use','pass'].includes(a.decision)){
        // Decisão de reação do dono: mestre confere oferta/dono/
        // elegibilidade/espaço em resolveReactionOffer. Upcast só
        // p/ nível com espaço livre; dado vazio = mestre rola.
        const sl=Math.round(+a.slotLevel||0);
        const slotOk=sl>=1&&sl<=9&&c.spellSlots&&c.spellSlots[sl]
          &&c.spellSlots[sl].used<c.spellSlots[sl].total;
        resolveReactionOffer(a.offerId,a.decision,
          {...opts,charId:c.id,
           slotLevel:slotOk?sl:undefined,
           diceQueue:Array.isArray(a.rolls)&&a.rolls.length
             ?a.rolls:undefined})}
      else if(a.kind==='oa'&&typeof a.offerId==='string'
          &&['use','pass'].includes(a.decision)){
        // Ataque de oportunidade: dono decide, mestre valida a oferta
        // (dono, reação livre, alcance) em resolveOA.
        if(typeof resolveOA==='function')
          resolveOA(a.offerId,a.decision,{...opts,charId:c.id})}
      else if(a.kind==='concSave')
        performConcSave(a.pendingId,{...opts,charId:c.id,dc:a.dc});
      else if(a.kind==='shieldReact')
        reactWithShield(a.pendingId,{...opts,charId:c.id});
      else if(a.kind==='endConcentration')
        endConcentration(c,'encerrada voluntariamente',opts);
      else if(a.kind==='endArea'&&typeof a.areaId==='string'){
        // Encerrar área: só o conjurador dono da área (o mestre
        // encerra direto na própria tela, sem passar por aqui).
        let areaOk=false;
        S.scenes.forEach(sc2=>(sc2.spellAreas||[]).forEach(ar=>{
          if(ar.id===a.areaId&&ar.casterCharId===c.id)areaOk=true}));
        if(areaOk)endSpellAreaById(a.areaId,{...opts,
          actorName:c.name})}
      else if(a.kind==='endEffect'&&typeof a.effectId==='string'){
        const found=allActiveEffects()
          .find(({effect})=>effect.id===a.effectId);
        if(found&&(found.effect.targetCharId===c.id
            ||found.effect.casterCharId===c.id))
          endEffectById(c.id,a.effectId,opts)}
      else if(a.kind==='escapeEffect'&&typeof a.effectId==='string')
        attemptEscapeEffect(c.id,a.effectId,opts);
      else if(a.kind==='swapBlindDeaf'&&typeof a.effectId==='string')
        swapBlindDeaf(c.id,a.effectId,opts);
      save();renderChars();renderEditor();draw()}}
  else if(a.type==='combatAction'||a.type==='endTurn'){
    const sc=S.scenes.find(s2=>s2.tokens.some(x=>x.id===a.tokenId));
    const t=sc&&sc.tokens.find(x=>x.id===a.tokenId);
    if(t&&u&&u.role==='player'&&t.charId&&t.charId===u.charId){
      if(a.type==='endTurn'){if(isTokenTurn(t))advanceTurn()}
      else useCombatAction(t,a.actionKey,{fromRemote:true,
        // Ação Ardilosa remota: só vale se a ficha for ladino nv 2+
        // (o mestre confere — a marca do cliente não basta).
        bonusOverride:a.bonusOverride===true&&(()=>{const cc=charOfToken(t);
          return cc&&typeof classKeyOfChar==='function'
            &&classKeyOfChar(cc)==='ladino'&&(+cc.level||1)>=2})(),
        readyNote:typeof a.readyNote==='string'
          ?a.readyNote.slice(0,120):'',
        readyAttack:a.readyAttack===true});
      save();renderCombat();renderActionBar();draw()}}
  else if(a.type==='charRoll'){ // jogador rola só pela própria ficha; bônus recalculado
    const c=S.chars.find(x=>x.id===a.charId);
    if(c&&u&&u.role==='player'&&u.charId===c.id){
      const v=validateSheetRoll(c,a);
      if(v){addChat(c.name,sheetRollHtml(v),true);
        if(v.kind==='init')updateInitFromChar(c,v.total)}}}}
// ATENÇÃO (auditoria D11): fbPushState e syncPlayerAction NÃO são
// mais definidos aqui. As definições canônicas — e únicas — vivem em
// js/07-etapas4567.js (sync leve por nós + fila offline). As cópias
// que existiam neste arquivo foram REMOVIDAS: com cache misturado
// (js/06 novo sem js/07), elas voltavam em silêncio e publicavam o
// estado inteiro a cada save, regredindo desempenho e privacidade
// sem erro visível. NÃO recrie definições com esses nomes aqui; se
// o js/07 não carregar, as chamadas são protegidas por typeof nos
// pontos quentes (syncOnSave) e a mesa segue local.

// --- Login do jogador validado pelo mestre (sem hash na rede) ---
// Fluxo: jogador escreve loginTentativas/<attemptId> com a prova da
// senha (loginProofFor) + convite; o cliente do mestre confere com o
// hash local, o convite e o limite de tentativas, e responde em
// loginRespostas/<attemptId>; o jogador lê a resposta, entra e apaga
// os dois nós. Mestre offline = login online não valida (a tela avisa
// em 20 s). Sem multiplayer, o login local segue como antes.
let pendingLogin=null;
// CORREÇÃO FINAL 1: chaves de sussurro candidatas deste login
// (moderna e legada — o aparelho não sabe qual formato o mestre
// guarda; a decifragem tenta as duas).
let pendingWhisperKeys=null;
async function requestPlayerLogin(u,pw){
  if(pendingLogin)
    throw new Error('⏳ Já há uma tentativa de login em andamento. Aguarde a resposta do mestre.');
  const attemptId=uid()+uid(),inv=localInvite();
  const cand=userHasPass(u)?await hashPassword(pw):'';
  const candLegado=userHasPass(u)?await hashPassword(pw,true):'';
  pendingWhisperKeys=(typeof whisperKeyFor==='function')
    ?[whisperKeyFor(cand,u.id),whisperKeyFor(candLegado,u.id)]
    :null;
  const prova=await loginProofFor(cand,attemptId,u.id);
  const provaLegado=await loginProofFor(candLegado,attemptId,u.id);
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{
      if(pendingLogin&&pendingLogin.attemptId===attemptId){
        pendingLogin=null;
        try{FB.db.ref('salas/'+FB.room+'/loginTentativas/'+attemptId)
          .remove()}catch(e){}
        reject(new Error('⏰ O mestre não respondeu. Ele precisa estar '
          +'online, com a mesa aberta e conectado na mesma sala. '
          +'Confira e tente de novo.'))}},20000);
    pendingLogin={attemptId,resolve,reject,timer};
    FB.db.ref('salas/'+FB.room+'/loginTentativas/'+attemptId)
      .set({userId:u.id,prova,provaLegado,
        inviteId:inv?inv.id:null,by:FB.clientId,
        authUid:FB.authUid||null,ts:Date.now()})
      .catch(e=>{clearTimeout(timer);pendingLogin=null;
        reject(new Error('❌ Não consegui enviar a tentativa de login ('
          +((e&&e.code)||e)+'). Confira a conexão e tente de novo.'))})})}
function handleLoginResponse(attemptId,resp){
  if(!pendingLogin||pendingLogin.attemptId!==attemptId)return;
  clearTimeout(pendingLogin.timer);
  const p=pendingLogin;pendingLogin=null;
  try{FB.db.ref('salas/'+FB.room+'/loginRespostas/'+attemptId)
    .remove()}catch(e){}
  // Prova de origem (D5): resposta de sucesso precisa devolver o
  // authUid que ESTE aparelho mandou na tentativa (o mestre o inclui
  // na resposta). Sem isso, qualquer um com acesso à sala aprovaria o
  // próprio login escrevendo ok:true em loginRespostas. Só confere
  // quando este cliente tem authUid definido (sessão anônima ativa).
  if(resp&&resp.ok&&FB.authUid
     &&(!resp.authUid||resp.authUid!==FB.authUid)){
    p.resolve({ok:false,motivo:'resposta sem prova de origem'});
    return}
  p.resolve(resp)}
async function handleLoginAttempt(attemptId,a){
  if(!FB.db||!isGM()||!a||typeof a!=='object')return;
  FB.loginHandling=FB.loginHandling||new Set();
  if(FB.loginHandling.has(attemptId))return;
  FB.loginHandling.add(attemptId);
  const base=FB.db.ref('salas/'+FB.room);
  const respond=async(ok,motivo,extra)=>{
    try{await base.child('loginRespostas/'+attemptId)
      .set({ok:!!ok,motivo:motivo||'',ts:Date.now(),...(extra||{})})}
    catch(e){}
    try{await base.child('loginTentativas/'+attemptId).remove()}catch(e){}
    FB.loginHandling.delete(attemptId)};
  try{
    if(Date.now()-(+a.ts||0)>120000){
      try{await base.child('loginTentativas/'+attemptId).remove()}catch(e){}
      FB.loginHandling.delete(attemptId);return}
    const u=S.users.find(x=>x.id===a.userId&&x.role==='player');
    if(!u)return respond(false,'❌ Usuário não encontrado nesta mesa. '
      +'Peça ao mestre para conferir seu nome de login.');
    if(S.invite&&S.invite.id
       &&(a.inviteId!==S.invite.id||Date.now()>S.invite.exp))
      return respond(false,'⏰ Convite expirado/inválido — '
        +'peça um novo link ao mestre.');
    FB.loginFails=FB.loginFails||{};
    const now=Date.now();
    const fails=(FB.loginFails[u.id]||[]).filter(t=>now-t<600000);
    if(fails.length>=5){FB.loginFails[u.id]=fails;
      return respond(false,'⛔ Muitas tentativas de senha para "'
        +u.name+'". Aguarde alguns minutos ou peça ao mestre '
        +'para conferir sua senha.')}
    const stored=u.passHash||'';
    const expected=await loginProofFor(stored,attemptId,u.id);
    const sent=stored.startsWith('fnv:')?a.provaLegado:a.prova;
    if(sent!==expected){fails.push(now);FB.loginFails[u.id]=fails;
      addChat('Sistema','🔒 Tentativa de login recusada para <b>'
        +esc(u.name)+'</b> (senha incorreta).',
        false,{secret:true,noSync:true});
      return respond(false,'❌ Senha incorreta para "'+u.name
        +'". Confira e tente de novo.')}
    delete FB.loginFails[u.id];
    if(a.authUid){S.loginBindings=S.loginBindings||{};
      S.loginBindings[u.id]={authUid:a.authUid,
        inviteId:a.inviteId||null,ts:now};save()}
    return respond(true,'',
      {userId:u.id,name:u.name,charId:u.charId||null,
       authUid:a.authUid||null});
  }catch(e){FB.loginHandling.delete(attemptId)}}
// Limpa tentativas/respostas velhas e valida as que esperavam o mestre
// entrar (ex.: jogador tentou antes de o mestre logar).
function fbSweepLoginAttempts(){
  if(!FB.db)return;
  const base=FB.db.ref('salas/'+FB.room),now=Date.now();
  try{base.child('loginTentativas').once('value',snap=>{
    snap.forEach(ch=>{const a=ch.val();
      if(!a||now-(+a.ts||0)>120000)ch.ref.remove();
      else if(isGM())handleLoginAttempt(ch.key,a)})})}catch(e){}
  try{base.child('loginRespostas').once('value',snap=>{
    snap.forEach(ch=>{const r=ch.val();
      if((!r||now-(+r.ts||0)>300000)
         &&(!pendingLogin||pendingLogin.attemptId!==ch.key))
        ch.ref.remove()})})}catch(e){}}
function fbSendFx(events){if(!FB.connected||!FB.db||!isGM())return;
  try{FB.db.ref('salas/'+FB.room+'/efeitos').push(
    {sceneId:scene().id,events:events.map(({start,seed,...rest})=>rest),
     by:FB.clientId,ts:Date.now()})}catch(e){}}
function fbSendPing(x,y,color){if(!FB.connected||!FB.db)return;
  try{FB.db.ref('salas/'+FB.room+'/pings').push(
    {sceneId:scene().id,x,y,color,by:FB.clientId,ts:Date.now()})}catch(e){}}
function syncOnSave(){if(FB.applying||!FB.connected||!isGM())return;
  clearTimeout(FB.pushTimer);
  FB.pushTimer=setTimeout(()=>{
    if(typeof fbPushState==='function')fbPushState()},400)}
// syncPlayerAction: definição canônica em js/07 (ver aviso acima).
function applyNewRoomCode(newRoom){
  // Migração: mesa/mundos/fichas ficam como estão (salvos localmente);
  // ao conectar na sala nova o mestre republica tudo. Convite antigo morre.
  const mig=migrateRoomCode(S,newRoom);
  FB.room=mig.room;S.invite=mig.invite;
  localStorage.setItem('vtt-room',FB.room);
  const roomEl=$('#mpRoom');if(roomEl)roomEl.value=FB.room;
  save();renderInviteInfo()}
$('#mpGenRoom').onclick=()=>{if(!isGM())return;
  if(!confirm('Gerar um código de sala novo, longo e aleatório?\n\nOs links de convite antigos param de funcionar (você gera um convite novo depois). A mesa, os mundos e as fichas atuais são preservados e republicados na sala nova.'))return;
  applyNewRoomCode(generateRoomCode(32));
  if(FB.config){fbTeardown();fbConnect()}
  alert('Código novo gerado e salvo. '+(FB.config
    ?'Conectando na sala nova e republicando a mesa. Depois gere um novo link de convite.'
    :'Cole a configuração do Firebase e clique em Conectar. Depois gere o link de convite.'))};
$('#mpCopyRules').onclick=async()=>{const el=$('#mpRules');
  const text=el?el.value:FB_RULES_TEXT;
  try{await navigator.clipboard.writeText(text);
    alert('Regras copiadas! No console do Firebase: Realtime Database → Regras → cole por cima de tudo → Publicar.')}
  catch(e){if(el){el.focus();el.select()}
    prompt('Copie as regras novas do Realtime Database:',text)}};
$('#mpConnect').onclick=()=>{const cfg={apiKey:$('#mpApiKey').value.trim(),
    authDomain:$('#mpAuthDomain').value.trim(),databaseURL:$('#mpDbUrl').value.trim(),
    projectId:$('#mpProjectId').value.trim(),appId:$('#mpAppId').value.trim()};
  let room=$('#mpRoom').value.trim().replace(/[.#$\[\]\/]/g,'-');
  if(!cfg.apiKey||!cfg.databaseURL)
    return alert('Preencha pelo menos apiKey e databaseURL. Veja o passo a passo no LEIA-ME.txt.');
  let generated=false;
  if(!isStrongRoomCode(room)){ // código curto/antigo não vale mais: gera forte
    room=generateRoomCode(32);generated=true}
  const roomChanged=room!==FB.room;
  FB.config=cfg;
  localStorage.setItem('vtt-firebase-config',JSON.stringify(cfg));
  if(roomChanged||generated)applyNewRoomCode(room);
  else{FB.room=room;localStorage.setItem('vtt-room',FB.room)}
  fbTeardown();fbConnect();updateSyncUI();
  alert('Configuração salva! '+(generated
    ?'Gerei um código de sala novo, longo e aleatório (o código antigo/curto não é mais aceito; links antigos param de funcionar). '
    :'')+'Entrando com login anônimo e conectando na sala nova. Depois gere o link de convite e mande para os jogadores.')};
$('#mpDisconnect').onclick=()=>{fbTeardown();FB.authError='';updateSyncUI()};
$('#mpInvite').onclick=async()=>{if(!isGM())return;
  if(!FB.config||!FB.room)
    return alert('Conecte primeiro (preencha a configuração e clique em Conectar).');
  const ttl=+($('#mpInviteTtl')?$('#mpInviteTtl').value:86400000)||86400000;
  // Convite novo = inviteId NOVO, sem trocar de sala: login, ações e
  // pedidos de sincronização com o id antigo são recusados (checagem
  // contra S.invite em handleLoginAttempt/applyPlayerAction/
  // handleSyncPedido) e quem abrir o link antigo vê o aviso de
  // convite revogado (js/07). Limite honesto: quem já está DENTRO da
  // sala (tem o código dela) não é expulso à força — a revogação
  // vale p/ entrar, logar, agir e pedir sync; p/ cortar o acesso de
  // vez, gere um CÓDIGO DE SALA novo (🎲 Gerar código novo).
  S.invite={id:uid()+uid(),exp:Date.now()+ttl,ttl,room:FB.room};
  save();renderInviteInfo();
  if(typeof fbPushState==='function')fbPushState();
  const payload=btoa(encodeURIComponent(JSON.stringify(
    {cfg:FB.config,room:FB.room,inviteId:S.invite.id,exp:S.invite.exp})));
  const link=location.href.split('#')[0]+'#convite='+payload;
  const ate=new Date(S.invite.exp).toLocaleString('pt-BR');
  try{await navigator.clipboard.writeText(link);
    alert('Novo link de convite copiado, válido até '+ate
      +' (o anterior foi invalidado). Mande para os amigos: eles abrem, '
      +'entram como jogador, escolhem o nome deles e digitam a senha '
      +'que você definiu em Usuários.')}
  catch(e){prompt('Copie o link de convite (válido até '+ate+'):',link)}};

