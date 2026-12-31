/* As Chaves de Cinza — Etapas 4-6: sincronização leve, menu Mesa, desfazer, cartas, trilha, PWA.
   Script clássico (sem módulos) p/ funcionar via file://; carregado
   na ordem pelo index.html. Não mude a ordem sem testar. */
// ===== ETAPAS 4, 5 e 6: sincronização leve, interface e recursos =====
// Etapa 4: o mestre publica a versão do jogador em nós separados
// (salas/<sala>/syncV4/{meta,cena,tokens/<id>,fichas/<id>,chat/<id>,
// nevoa,combate,usuarios,pendencias,midia}) e só escreve o que mudou
// (diff por hash). Imagens/áudios em data URL viram referência
// "midia:<id>" e o conteúdo vai uma única vez para salas/<sala>/imagens.
// O nó antigo "estado" recebe retrato de compatibilidade periódico
// (no máximo a cada ~12 s, só se algo mudou, com aviso de recarregar):
// jogador em versão antiga continua acompanhando a mesa em vez de
// congelar na foto da hora em que o mestre conectou, e nunca recebe
// segredo (é a mesma versão do jogador). Ações do jogador sem conexão
// entram numa fila local e são reenviadas ao reconectar; o mestre
// ignora duplicadas.
// Correção sync2: hash do diff só avança com escrita confirmada (falha
// reenvia), revisão monotônica com guarda contra estado velho, sinal
// de vida do mestre (~20 s), pedido de ressincronização do jogador
// (entrada tardia/atraso/botão 🔄), versão/build no meta + banner de
// recarregar e indicador de revisão no topo.
const SYNC_VERSION=4;
const LEGACY_INTERVAL_MS=12000,HEARTBEAT_MS=20000,STALE_MS=55000;
FB.lastSyncHashes=FB.lastSyncHashes||new Map();
FB.syncRev=FB.syncRev||0;
FB.legacySnapshotSent=false;
FB.legacyLastSentAt=0;FB.legacyLastHash='';
FB.remoteRev=FB.remoteRev||0;FB.lastAppliedRev=FB.lastAppliedRev||0;
FB.lastAppliedHash=FB.lastAppliedHash||'';
FB.lastSyncAt=FB.lastSyncAt||0;FB.remoteBuild=FB.remoteBuild||'';
FB.missingMedia=new Set();FB.lastPartsFingerprint='';
FB.lastPushAt=0;FB.pushSeq=0;FB.syncPedidoAt=0;FB.fullRepublishAt=0;
function unrefTimer(t){try{if(t&&typeof t.unref==='function')t.unref()}catch(e){}
  return t}
function resetSyncTracking(){
  FB.lastPartsFingerprint='';FB.missingMedia=new Set();
  FB.legacyLastSentAt=0;FB.legacyLastHash='';FB.legacySnapshotSent=false;
  FB.legacyDueAt=0;
  if(FB.mediaReapplyTimer){clearTimeout(FB.mediaReapplyTimer);
    FB.mediaReapplyTimer=null}
  const b=document.getElementById('syncBanner');if(b)b.remove()}
// Revisão monotônica entre sessões do mestre (relógio em segundos):
// reiniciar a página do mestre não faz a revisão andar p/ trás.
function nextSyncRev(){
  FB.syncRev=Math.max((FB.syncRev||0)+1,Math.floor(Date.now()/1000));
  return FB.syncRev}
FB.mediaCache=FB.mediaCache||new Map();
FB.mediaFetching=FB.mediaFetching||new Set();
FB.syncParts=null;
FB.sentMedia=FB.sentMedia||new Set();
try{(JSON.parse(localStorage.getItem('vtt-midia-enviada')||'[]')||[])
  .forEach(id=>FB.sentMedia.add(id))}catch(e){}
function syncHash(str){return cyrb53(str,7).toString(36)+'-'+str.length}
function mediaIdFor(data){
  let id=imageIdCache.get(data);
  if(!id){id='mid-'+data.length.toString(36)+'-'
      +cyrb53(data,11).toString(36)+'-'+cyrb53(data,131).toString(36);
    if(imageIdCache.size>500)imageIdCache.clear();
    imageIdCache.set(data,id)}
  return id}
// Troca data URL (imagem/áudio/vídeo) por referência; devolve {valor,midias}.
function extractSyncMedia(value,midias,seen){
  seen=seen||new WeakMap();
  if(typeof value==='string'){
    if(/^data:(image|audio|video)\//.test(value)){
      const id=mediaIdFor(value);midias.set(id,value);return 'midia:'+id}
    return value}
  if(!value||typeof value!=='object')return value;
  if(seen.has(value))return seen.get(value);
  if(Array.isArray(value)){const out=[];seen.set(value,out);
    value.forEach(v=>out.push(extractSyncMedia(v,midias,seen)));return out}
  const out={};seen.set(value,out);
  Object.keys(value).forEach(k=>{const v=value[k];
    if(typeof v==='function'||typeof v==='symbol'||v===undefined)return;
    out[k]=extractSyncMedia(v,midias,seen)});
  return out}
function hydrateSyncMedia(value,cache,missing,seen){
  seen=seen||new WeakSet();
  if(!value||typeof value!=='object'||seen.has(value))return value;
  seen.add(value);
  Object.keys(value).forEach(k=>{const v=value[k];
    if(typeof v==='string'&&v.startsWith('midia:')){
      const id=v.slice(6),data=cache.get(id);
      if(data)value[k]=data;else{missing.add(id);value[k]=''} }
    else hydrateSyncMedia(v,cache,missing,seen)});
  return value}
// Divide a versão do jogador em partes endereçáveis (valores = JSON).
function splitPlayerStateForSync(playerState,rev){
  const midias=new Map();
  const ps=extractSyncMedia(cloneJson(playerState),midias);
  const cena=cloneJson((ps.scenes&&ps.scenes[0])||{});
  const tokens=Array.isArray(cena.tokens)?cena.tokens:[];
  const nevoa=cena.fog||{};
  delete cena.tokens;delete cena.fog;
  const parts={};
  const put=(path,val)=>{parts[path]=JSON.stringify(val==null?null:val)};
  put('meta',{syncVersion:SYNC_VERSION,playerView:true,
    appBuild:(typeof APP_BUILD!=='undefined'?APP_BUILD:''),
    versaoJogador:ps.versaoJogador||2,activeScene:0,paused:!!ps.paused,
    settings:ps.settings||{},invite:ps.invite||null,rev:rev||0,
    sceneId:cena.id||'',tokenIds:tokens.map(t=>t.id),
    charIds:(ps.chars||[]).map(c=>c.id),
    chatIds:(ps.chat||[]).map(m=>m.id),ts:Date.now()});
  put('cena',cena);
  tokens.forEach(t=>put('tokens/'+t.id,t));
  (ps.chars||[]).forEach(c=>put('fichas/'+c.id,c));
  (ps.chat||[]).forEach(m=>put('chat/'+m.id,m));
  put('nevoa',nevoa);
  put('combate',ps.combat||{list:[],turn:0,round:1,active:false});
  put('usuarios',ps.users||[]);
  put('pendencias',{pendingDamage:ps.pendingDamage||[],
    pendingForce:ps.pendingForce||[],pendingConc:ps.pendingConc||[],
    pendingLevelUp:ps.pendingLevelUp||[],
    pendingReactions:ps.pendingReactions||[]});
  put('midia',{handout:ps.handout||{visible:false},audio:ps.audio||null,
    shop:ps.shop||{stock:[]}});
  return {parts,midias}}
// Diff: só caminhos novos/alterados e remoções (null) dos que sumiram.
function diffSyncParts(prevHashes,parts){
  const updates={},nextHashes=new Map();
  Object.keys(parts).forEach(path=>{
    const h=syncHash(parts[path]);nextHashes.set(path,h);
    if(!prevHashes||prevHashes.get(path)!==h)updates[path]=parts[path]});
  if(prevHashes)prevHashes.forEach((h,path)=>{
    if(!(path in parts))updates[path]=null});
  return {updates,nextHashes}}
function parseSyncPart(v){
  if(v==null)return null;
  if(typeof v!=='string')return v;
  try{return JSON.parse(v)}catch(e){return null}}
// Remonta a versão do jogador a partir dos nós recebidos.
function assemblePlayerState(parts,cache){
  if(!parts||typeof parts!=='object')return null;
  const meta=parseSyncPart(parts.meta);
  if(!meta||!meta.playerView)return null;
  const cena=parseSyncPart(parts.cena)||{};
  const byId=node=>{const out={};
    if(node&&typeof node==='object')Object.keys(node).forEach(id=>{
      out[id]=parseSyncPart(node[id])});
    return out};
  const tokensById=byId(parts.tokens),charsById=byId(parts.fichas),
    chatById=byId(parts.chat);
  const ordered=(ids,map)=>{const seen=new Set(),out=[];
    (ids||[]).forEach(id=>{if(map[id]&&!seen.has(id)){seen.add(id);out.push(map[id])}});
    Object.keys(map).forEach(id=>{if(map[id]&&!seen.has(id))out.push(map[id])});
    return out};
  cena.tokens=ordered(meta.tokenIds,tokensById);
  cena.fog=parseSyncPart(parts.nevoa)||{};
  const pend=parseSyncPart(parts.pendencias)||{};
  const midia=parseSyncPart(parts.midia)||{};
  const state={playerView:true,versaoJogador:meta.versaoJogador||2,
    syncVersion:meta.syncVersion||SYNC_VERSION,
    appBuild:meta.appBuild||'',rev:+meta.rev||0,activeScene:0,
    scenes:[cena],chars:ordered(meta.charIds,charsById),
    users:parseSyncPart(parts.usuarios)||[],
    chat:ordered(meta.chatIds,chatById),
    combat:parseSyncPart(parts.combate)||{list:[],turn:0,round:1,active:false},
    settings:meta.settings||{showBars:true,showNames:true},
    paused:!!meta.paused,invite:meta.invite||null,
    pendingDamage:pend.pendingDamage||[],
    pendingForce:pend.pendingForce||[],
    pendingConc:pend.pendingConc||[],
    pendingLevelUp:pend.pendingLevelUp||[],
    pendingReactions:pend.pendingReactions||[],
    handout:midia.handout||{visible:false},audio:midia.audio||null,
    shop:midia.shop||{stock:[]},
    journal:'',worlds:[],activeWorldId:null,explored:{}};
  const missing=new Set();
  hydrateSyncMedia(state,cache||FB.mediaCache,missing);
  state.__missingMedia=[...missing];
  return state}
function rememberSentMedia(){
  try{localStorage.setItem('vtt-midia-enviada',
    JSON.stringify([...FB.sentMedia].slice(-400)))}catch(e){}}
function uploadSyncMedia(midias){
  if(!FB.db||!FB.room)return;
  midias.forEach((data,id)=>{
    FB.mediaCache.set(id,data);
    if(FB.sentMedia.has(FB.room+':'+id))return;
    const ref=FB.db.ref('salas/'+FB.room+'/imagens/'+id);
    const done=()=>{FB.sentMedia.add(FB.room+':'+id);rememberSentMedia()};
    try{
      if(ref&&typeof ref.transaction==='function')
        ref.transaction(cur=>cur||data,err=>{if(!err)done()});
      else if(ref&&typeof ref.set==='function'){
        const r=ref.set(data);
        if(r&&typeof r.then==='function')r.then(done).catch(()=>{});
        else done()}
    }catch(e){}})}
// Devolve Promise<boolean>. Antes, falha silenciosa marcava o nó
// como enviado e aquela mudança nunca mais ia p/ o jogador (tela dele
// congelava sem erro nenhum); agora a falha invalida o diff e reenvia.
function writeSyncUpdates(updates){
  const paths=Object.keys(updates);
  if(!paths.length)return Promise.resolve(true);
  const base=FB.db.ref('salas/'+FB.room+'/syncV4');
  try{
    if(base&&typeof base.update==='function'){
      const r=base.update(updates);
      return r&&typeof r.then==='function'
        ?r.then(()=>true).catch(()=>false):Promise.resolve(true)}
  }catch(e){return Promise.resolve(false)}
  return Promise.all(paths.map(path=>{
    const ref=FB.db.ref('salas/'+FB.room+'/syncV4/'+path);
    try{
      const r=updates[path]===null
        ?(ref.remove?ref.remove():null)
        :(ref.set?ref.set(updates[path]):null);
      return r&&typeof r.then==='function'
        ?r.then(()=>true).catch(()=>false):Promise.resolve(true);
    }catch(e){return Promise.resolve(false)}
  })).then(rs=>rs.every(Boolean))}
function scheduleSyncRetry(){
  if(FB.syncRetryTimer)return;
  FB.syncRetryTimer=unrefTimer(setTimeout(()=>{
    FB.syncRetryTimer=null;fbPushState()},2000))}
// Aposentadoria do retrato legado (quota): quando TODOS os clientes
// presentes na sala estão no build atual (que lê o syncV4), o nó
// 'estado' não é mais alimentado. Havendo qualquer presença em build
// diferente — ou sem build, ou nenhuma presença conhecida — o
// retrato continua saindo p/ não abandonar cliente antigo.
function legacyClientsRetired(){
  const builds=FB.onlineBuilds||[];
  if(!builds.length||typeof APP_BUILD==='undefined')return false;
  return builds.every(b=>!!(b&&b.appBuild&&b.appBuild===APP_BUILD))}
// Retrato de compatibilidade no nó antigo 'estado' (máx. a cada
// ~12 s e só se o conteúdo mudou), com aviso de recarregar. Versão
// antiga segue acompanhando a mesa por aqui (sem segredo — é a mesma
// versão do jogador); a nova só usa este nó como reserva se o
// syncV4 estiver atrasado (ver revisão em handleLegacyEstado).
// P0-1: esta função só é chamada DEPOIS que writeSyncUpdates
// confirma o syncV4 desta revisão. Antes o retrato saía na hora,
// mesmo com a escrita syncV4 falhando — mascarava a falha (o
// jogador recebia pelo nó antigo um estado que o syncV4 não tinha)
// e tornava o teste de recuperação intermitente.
function sendLegacySnapshot(room,playerState,rev,legacyHash){
  if(FB.room!==room||!FB.db)return;
  if(legacyClientsRetired())return;
  const now=Date.now();
  if(legacyHash!==FB.legacyLastHash
     &&now-FB.legacyLastSentAt>=LEGACY_INTERVAL_MS){
    FB.legacySnapshotSent=true;FB.legacyLastSentAt=now;
    FB.legacyLastHash=legacyHash;
    const legacy=cloneJson(playerState);
    legacy.syncVersion=SYNC_VERSION;legacy.requiresReload=true;
    legacy.rev=rev;
    legacy.appBuild=(typeof APP_BUILD!=='undefined'?APP_BUILD:'');
    legacy.chat=[...(legacy.chat||[]),{id:'aviso-sync-v4',who:'Sistema',
      html:'🔄 A mesa foi atualizada (sincronização leve). Se você está '
        +'numa versão antiga da página, <b>recarregue</b> para continuar '
        +'recebendo as mudanças em tempo real.'}];
    try{const r=FB.db.ref('salas/'+room+'/estado')
        .set(JSON.stringify(legacy));
      if(r&&typeof r.catch==='function')r.catch(()=>{
        FB.legacyLastSentAt=0;FB.legacyLastHash='';scheduleSyncRetry()});
    }catch(e){FB.legacyLastSentAt=0;FB.legacyLastHash=''}}
  else if(legacyHash!==FB.legacyLastHash){
    // Mudou dentro da janela: o vigia publica o retrato ao liberar.
    FB.legacyDueAt=FB.legacyLastSentAt+LEGACY_INTERVAL_MS}}
// Publicação do mestre (substitui a antiga: estado inteiro a cada save).
function fbPushState(){
  if(!storageReady||!FB.connected||!FB.db||!isGM()||FB.applying)return;
  // CORREÇÃO FINAL 3 (item 1): guarda de conflito de mesas.
  // Publicação segurada pelo banner = não publica NADA. E a
  // PRIMEIRA publicação desta conexão confere a assinatura da
  // sala: se a sala já tem outra mesa (fichas que a local não
  // tem), segura e pergunta ao mestre — nunca sobrescreve em
  // silêncio. Mesa local que CONTÉM a da sala (mesma mesa, igual
  // ou mais nova) publica normal, sem atrito.
  if(FB.publishHold)return;
  // CORREÇÃO FINAL 3 (item 1): espera da assinatura. Navegador
  // que conectou JÁ tendo mesa de mestre própria não publica
  // até a sala responder (assinatura ou retrato vazio) — teto
  // de 3s se a sala estiver vazia/muda. Sem a espera, o push
  // automático da reconexão podia vencer a corrida contra o
  // meta da sala e sobrescrevê-la antes da guarda conferir.
  if(FB.hadLocalGmAtConnect&&!FB.roomSigChecked){
    if(!FB.awaitRoomSig){FB.awaitRoomSig=true;
      FB.awaitTimer=setTimeout(()=>{FB.awaitRoomSig=false;
        FB.awaitTimer=null;FB.roomSigChecked=true;fbPushState()},
        3000)}
    return}
  if(!FB.publishChecked&&typeof roomConflictCheck==='function'){
    const conf=roomConflictCheck();
    if(conf){FB.publishHold=true;
      if(typeof showRoomConflictBanner==='function')
        showRoomConflictBanner(conf);
      if(typeof showToast==='function')showToast(
        '⛔ Publicação segurada: a sala online já tem outra mesa '
        +'e este navegador tem uma mesa local diferente. '
        +'Decida no aviso no topo da tela — nada foi publicado.');
      return}
    FB.publishChecked=true}
  try{
    if(FB.syncRoom!==FB.room){FB.syncRoom=FB.room;
      FB.lastSyncHashes=new Map();FB.legacySnapshotSent=false;
      FB.legacyLastSentAt=0;FB.legacyLastHash=''}
    const room=FB.room,seq=++FB.pushSeq;
    FB.lastPushAt=Date.now();
    const playerState=buildPlayerState(S);
    const rev=nextSyncRev();
    playerState.rev=rev;
    const {parts,midias}=splitPlayerStateForSync(playerState,rev);
    uploadSyncMedia(midias);
    const {updates,nextHashes}=diffSyncParts(FB.lastSyncHashes,parts);
    // Avança otimista (pushes seguidos não republicam tudo), mas se a
    // escrita falhar invalida o diff inteiro: a próxima publicação
    // reenvia todos os nós com os valores atuais (inclusive remoções).
    FB.lastSyncHashes=nextHashes;
    const legacyHash=syncHash(Object.keys(parts)
      .filter(p=>p!=='meta').sort()
      .map(p=>p+'='+parts[p]).join('|'));
    writeSyncUpdates(updates).then(ok=>{
      if(FB.room!==room)return;
      if(!ok){
        FB.lastSyncHashes=new Map();
        // P0-1: invalida também o controle do retrato legado — o
        // retry precisa poder reenviar o retrato desta revisão.
        FB.legacyLastHash='';FB.legacyLastSentAt=0;FB.legacyDueAt=0;
        console.warn('Escrita da sincronização falhou; vou reenviar tudo.');
        scheduleSyncRetry();
        if(typeof updateSyncUI==='function')updateSyncUI();
        return}
      // SyncV4 confirmado: só agora o retrato legado DESTA revisão
      // pode sair (ver sendLegacySnapshot).
      sendLegacySnapshot(room,playerState,rev,legacyHash)});
    if(typeof updateSyncUI==='function')updateSyncUI();
  }catch(e){console.warn('Falha na sincronização leve',e)}}
// Republicar tudo (pedido do jogador/botão 🔄 do mestre): zera o diff
// p/ todos os nós irem de novo e libera um retrato legado imediato.
function forceFullRepublish(reason){
  if(!isGM()||!FB.connected||!FB.db)return false;
  const now=Date.now();
  if(now-FB.fullRepublishAt<3000){ // agrupa pedidos seguidos
    if(!FB.fullRepublishTimer)
      FB.fullRepublishTimer=unrefTimer(setTimeout(()=>{
        FB.fullRepublishTimer=null;forceFullRepublish(reason)},3200));
    return false}
  FB.fullRepublishAt=now;
  FB.lastSyncHashes=new Map();
  FB.legacyLastSentAt=0;FB.legacyLastHash='';
  fbPushState();
  return true}
function handleSyncPedido(key,pedido){
  try{FB.db.ref('salas/'+FB.room+'/syncPedidos/'+key).remove()}catch(e){}
  if(!isGM()||!pedido||typeof pedido!=='object')return;
  // Havendo convite ativo, pedido SEM inviteId válido é ignorado
  // (não republica): sem isso, qualquer um na sala disparava
  // republicação completa contínua escrevendo syncPedidos sem
  // convite (amplificação de banda — auditoria D5). O agrupamento
  // de ~3 s continua em forceFullRepublish.
  if(S.invite&&S.invite.id&&pedido.inviteId!==S.invite.id)return;
  forceFullRepublish(pedido.reason||'pedido')}
// Jogador pede o estado atual (entrada tardia, atraso, botão 🔄).
function requestSyncResync(reason,force){
  if(isGM()||!FB.connected||!FB.db||!FB.room)return false;
  const now=Date.now();
  if(!force&&now-FB.syncPedidoAt<8000)return false;
  FB.syncPedidoAt=now;
  try{const inv=(typeof localInvite==='function')?localInvite():null;
    const r=FB.db.ref('salas/'+FB.room+'/syncPedidos/'+FB.clientId)
      .set({ts:now,reason:reason||'manual',revSeen:FB.remoteRev||0,
        appBuild:(typeof APP_BUILD!=='undefined'?APP_BUILD:''),
        userId:(typeof SESSION!=='undefined'&&SESSION)
          ?SESSION.userId:null,
        inviteId:inv?inv.id:null});
    if(r&&typeof r.catch==='function')r.catch(()=>{});
    return true;
  }catch(e){return false}}
// Banner fixo de versão desatualizada (estilo inline: css é de outro
// arquivo e o aviso precisa aparecer mesmo com cache misturado).
function showSyncBanner(msg){
  let b=document.getElementById('syncBanner');
  if(!b){
    b=document.createElement('div');b.id='syncBanner';
    b.setAttribute('role','alert');
    b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);'
      +'bottom:14px;z-index:9999;max-width:min(94vw,560px);'
      +'background:var(--panel2);color:var(--txt);border:1px solid #7a2e1f;'
      +'border-radius:12px;padding:10px 14px;display:flex;gap:10px;'
      +'align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.55);'
      +'font-size:14px;line-height:1.35';
    const txt=document.createElement('span');txt.id='syncBannerText';
    const reload=document.createElement('button');
    reload.textContent='🔄 Recarregar';
    reload.setAttribute('aria-label','Recarregar a página para atualizar a versão');
    reload.style.cssText='flex:none;background:#7a2e1f;color:#fff;'
      +'border:0;border-radius:8px;padding:8px 12px;cursor:pointer;'
      +'font-weight:700';
    reload.onclick=()=>location.reload();
    const close=document.createElement('button');
    close.textContent='✕';
    close.setAttribute('aria-label','Fechar aviso de versão');
    close.style.cssText='flex:none;background:transparent;color:var(--acc);'
      +'border:0;cursor:pointer;font-size:15px';
    close.onclick=()=>b.remove();
    b.appendChild(txt);b.appendChild(reload);b.appendChild(close);
    document.body.appendChild(b)}
  const txt=document.getElementById('syncBannerText');
  if(txt)txt.textContent=msg;
  return b}
function checkRemoteBuild(build){
  if(!build||typeof APP_BUILD==='undefined')return false;
  FB.remoteBuild=build;
  if(build!==APP_BUILD){
    showSyncBanner('🔄 Versão diferente da mesa: a mesa está na '
      +build+' e você na '+APP_BUILD+'. Recarregue a página para '
      +'acompanhar cena, tokens e magias em tempo real.');
    return true}
  return false}
// Relógio do mestre (D8/P1-10): a revisão É o relógio de parede do
// mestre em segundos. Se a rev recebida está a mais de 300 s da hora
// local, avisa UMA vez por sessão (sem descartar nada por isso).
function checkMasterClock(rev){
  if(!rev||FB.clockDivergenceWarned)return;
  if(Math.abs(rev-Math.floor(Date.now()/1000))>300){
    FB.clockDivergenceWarned=true;
    if(typeof showToast==='function')showToast(
      '🕐 Relógio do mestre divergente — confira a hora do aparelho '
      +'dele. A sincronização usa a hora do mestre como revisão; '
      +'relógio muito diferente pode atrasar ou travar a mesa.')}}
// Convite revogado (D4/P1-6): o meta/estado carrega o invite ATUAL
// da mesa. Se o id difere do convite guardado neste aparelho, o link
// que a pessoa abriu foi revogado: banner uma vez e as ações deste
// cliente param de sair (syncPlayerAction confere FB.inviteRevoked).
// Limite honesto: isto barra entrar/logar/agir/pedir sync com o link
// antigo; quem já está dentro da sala com o código dela não é
// expulso à força — p/ isso, só gerando código de sala novo.
function checkInviteRevoked(remoteInvite){
  if(typeof SESSION!=='undefined'&&SESSION&&SESSION.role==='gm')return;
  const local=(typeof localInvite==='function')?localInvite():null;
  if(!remoteInvite||!remoteInvite.id||!local||!local.id)return;
  if(remoteInvite.id===local.id){FB.inviteRevoked=false;return}
  FB.inviteRevoked=true;
  if(!FB.inviteRevokedWarned){FB.inviteRevokedWarned=true;
    showSyncBanner('⏰ Convite revogado — peça o link atual ao '
      +'mestre. O mestre gerou um convite novo e este link antigo '
      +'não entra nem envia ações mais.')}}
function applyRemotePlayerState(remote){
  if(!remote||!Array.isArray(remote.scenes))return false;
  if((+remote.syncVersion||0)>SYNC_VERSION){
    showSyncBanner('🔄 A mesa está numa versão mais nova da '
      +'sincronização. Recarregue a página para atualizar e voltar '
      +'a acompanhar a mesa.');
    return false}
  checkRemoteBuild(remote.appBuild);
  // Guarda de revisão: estado mais velho que o já aplicado não
  // sobrescreve a tela (era assim que um retrato atrasado apagava o
  // personagem recém-criado/vínculo do jogador). Igual pode reaplicar
  // (hidratação de mídia/reserva legada da mesma revisão).
  // Exceção do relógio (P1-10): se a rev "antiga" está >300 s no
  // passado em relação à já aplicada E o conteúdo é outro, o relógio
  // do mestre andou p/ trás (ou foi corrigido) — em vez de descartar
  // em silêncio a sessão inteira, aceita como NOVA linha do tempo e
  // avisa uma vez. Estado velho próximo no tempo (segundos) continua
  // ignorado, como antes.
  const rev=+remote.rev||0;
  checkMasterClock(rev);
  const hashSrc={...remote};delete hashSrc.__missingMedia;
  const appliedHash=syncHash(JSON.stringify(hashSrc));
  let timelineReset=false;
  if(rev&&FB.lastAppliedRev&&rev<FB.lastAppliedRev){
    if(FB.lastAppliedRev-rev>300&&appliedHash!==FB.lastAppliedHash){
      timelineReset=true;
      if(!FB.clockResetWarned){FB.clockResetWarned=true;
        if(typeof showToast==='function')showToast(
          '🕐 O relógio do aparelho do mestre parece bem diferente '
          +'do seu: aceitei a mesa dele como uma nova linha do '
          +'tempo. Peça para ele conferir a hora do aparelho.')}
    }else{
      console.warn('Estado remoto antigo ignorado (rev '+rev
        +' < '+FB.lastAppliedRev+').');
      return false}}
  if(!shouldApplyRemoteEstado(S,remote)){
    if(!FB.warnedGmState){FB.warnedGmState=true;
      console.warn('Estado remoto ignorado: este navegador guarda a mesa do mestre.');
      showToast('👑 Este navegador guarda a mesa do mestre: entre como Mestre '
        +'(a visão do jogador não sobrescreve suas cenas e senhas).')}
    return false}
  if(!remote.playerView)remote=buildPlayerState(remote);
  // XSS (D6): TODO html de chat vindo da rede passa por
  // sanitizeChatHtml ao entrar, antes de qualquer renderização.
  if(Array.isArray(remote.chat)
     &&typeof sanitizeChatHtml==='function')
    remote.chat.forEach(m=>{if(m&&typeof m.html==='string')
      m.html=sanitizeChatHtml(m.html)});
  checkInviteRevoked(remote.invite);
  if(!storageReady)remoteAppliedBeforeReady=true;
  FB.applying=true;
  const journalLocal=S.journal,exploredLocal=S.explored;
  const worldsLocal=S.worlds,activeWorldLocal=S.activeWorldId;
  const bindingsLocal=S.loginBindings;
  const sessionLogLocal=S.sessionLog;
  const missing=remote.__missingMedia||[];
  delete remote.__missingMedia;
  // Vínculo recém-criado neste aparelho: se a ficha já veio da mesa
  // mas o vínculo usuário->personagem ainda não, não apaga o vínculo
  // local (painel dizia "sem personagem vinculado" após criar).
  const sessUserId=(typeof SESSION!=='undefined'&&SESSION
    &&SESSION.role==='player')?SESSION.userId:null;
  const sessCharId=sessUserId?SESSION.charId:null;
  // CORREÇÃO FINAL 1: sussurros integrados do canal próprio são
  // locais deste aparelho — sobrevivem à troca de estado (eles
  // nunca estão no estado remoto).
  const whispersLocal=(S.chat||[]).filter(m=>m&&m.whisperLocal);
  S=remote;S.journal=journalLocal;
  S.sessionLog=sessionLogLocal||[];
  S.worlds=worldsLocal||[];S.activeWorldId=activeWorldLocal;
  S.loginBindings=bindingsLocal||{};
  S.explored=exploredLocal||{};
  if(whispersLocal.length){S.chat=S.chat||[];
    whispersLocal.forEach(m=>{if(!S.chat.some(x=>x.id===m.id))
      S.chat.push(m)})}
  if(sessUserId&&sessCharId&&Array.isArray(S.users)
     &&Array.isArray(S.chars)&&S.chars.some(c=>c.id===sessCharId)){
    const u=S.users.find(x=>x.id===sessUserId);
    if(u&&!u.charId)u.charId=sessCharId}
  migrate();selId=null;selectedIds.clear();fittedFor=null;
  FB.remoteRev=timelineReset?rev:Math.max(FB.remoteRev||0,rev);
  FB.lastAppliedRev=timelineReset?rev:Math.max(FB.lastAppliedRev||0,rev);
  FB.lastAppliedHash=appliedHash;
  FB.lastSyncAt=Date.now();
  FB.missingMedia=new Set(missing);
  renderAll();applyPermissions();fitIfNeeded();draw();
  // applyPermissions sincroniza SESSION.charId com o vínculo recebido;
  // persiste p/ recarregar a página já entrar vinculado.
  try{if(typeof SESSION!=='undefined'&&SESSION)
    localStorage.setItem('vtt-session',JSON.stringify(SESSION))}catch(e){}
  save();FB.applying=false;
  if(typeof updateSyncUI==='function')updateSyncUI();
  if(missing.length)fetchSyncMedia(missing);
  return true}
function fetchSyncMedia(ids){
  if(!FB.db||!FB.room)return;
  (ids||[]).forEach(id=>{
    if(FB.mediaCache.has(id)||FB.mediaFetching.has(id))return;
    FB.mediaFetching.add(id);
    try{
      const ref=FB.db.ref('salas/'+FB.room+'/imagens/'+id);
      const got=data=>{
        FB.mediaFetching.delete(id);
        if(typeof data==='string'&&data){
          FB.mediaCache.set(id,data);
          syncMediaArrived(id)}};
      if(ref&&typeof ref.once==='function')
        ref.once('value').then(snap=>got(snap&&snap.val())).catch(()=>{
          FB.mediaFetching.delete(id)});
      else FB.mediaFetching.delete(id);
    }catch(e){FB.mediaFetching.delete(id)}})}
// Mídia que chegou: reaplica agrupado (300 ms) e só se faltava na
// tela atual. Ao entrar, o child_added de imagens dispara p/ todo o
// histórico — reaplicar a mesa inteira por imagem travava o jogador.
function syncMediaArrived(id){
  if(SESSION&&SESSION.role==='gm')return;
  if(!FB.syncParts)return;
  if(FB.missingMedia&&FB.missingMedia.size
     &&!FB.missingMedia.has(id))return;
  if(FB.mediaReapplyTimer)return;
  FB.mediaReapplyTimer=unrefTimer(setTimeout(()=>{
    FB.mediaReapplyTimer=null;
    if(FB.syncParts)handleSyncV4(FB.syncParts,{force:true})},300))}
function partsFingerprint(parts){
  try{const copia={...parts};delete copia.meta;
    return syncHash(JSON.stringify(copia))}catch(e){return ''}}
function handleSyncV4(parts,opts){
  opts=opts||{};
  if(SESSION&&SESSION.role==='gm')return false;
  if(!parts||typeof parts!=='object'){
    // Sala sem syncV4 (mestre ainda não publicou/versão antiga):
    // pede republicação; o retrato legado cobre enquanto isso.
    requestSyncResync('sem-syncv4');
    return false}
  FB.syncParts=parts;
  const meta=parseSyncPart(parts.meta);
  if(!meta||!meta.playerView){requestSyncResync('sem-meta');return false}
  if((+meta.syncVersion||0)>SYNC_VERSION){
    showSyncBanner('🔄 A mesa está numa versão mais nova da '
      +'sincronização. Recarregue a página para atualizar e voltar '
      +'a acompanhar a mesa.');
    return false}
  checkRemoteBuild(meta.appBuild);
  const rev=+meta.rev||0;
  checkMasterClock(rev);
  checkInviteRevoked(meta.invite);
  // Sinal de vida/meta repetido sem mudança de conteúdo: só atualiza
  // revisão/indicador, sem remontar a mesa nem resetar seleção/foco.
  const fp=partsFingerprint(parts);
  if(!opts.force&&fp&&fp===FB.lastPartsFingerprint){
    FB.remoteRev=Math.max(FB.remoteRev||0,rev);
    FB.lastSyncAt=Date.now();
    if(typeof updateSyncUI==='function')updateSyncUI();
    return true}
  const state=assemblePlayerState(parts,FB.mediaCache);
  if(!state){requestSyncResync('remontagem');return false}
  const ok=applyRemotePlayerState(state);
  if(ok)FB.lastPartsFingerprint=fp;
  return ok}
// Retrato legado (nó "estado"): reserva por revisão. Se o syncV4 já
// está nesta revisão ou à frente, ignora; se o syncV4 atrasou/perdeu
// escrita, aplica o retrato (mesma versão do jogador, sem segredo) e
// pede republicação completa p/ curar os nós.
function handleLegacyEstado(remote){
  if(SESSION&&SESSION.role==='gm')return false;
  if(!remote||!Array.isArray(remote.scenes))return false;
  checkRemoteBuild(remote.appBuild);
  const rev=+remote.rev||0;
  // Diferença >300 s entre revs sugere relógio do mestre andando
  // p/ trás: não barra aqui — applyRemotePlayerState decide pela
  // exceção de linha do tempo (conteúdo diferente reaplica).
  if(rev&&FB.syncParts&&rev<=(FB.remoteRev||0)
     &&(FB.remoteRev||0)-rev<=300)return false;
  if(rev&&FB.lastAppliedRev&&rev<FB.lastAppliedRev
     &&FB.lastAppliedRev-rev<=300)return false;
  const ok=applyRemotePlayerState(remote);
  if(ok&&rev){
    FB.lastPartsFingerprint=''; // syncV4 volta a mandar quando chegar
    requestSyncResync('legado-frente')}
  return ok}
// Fila de ações do jogador: sem conexão, guarda e reenvia ao reconectar.
function actionQueueKey(){return 'vtt-fila-acoes-'+(FB.room||'local')}
function loadActionQueue(){
  try{const q=JSON.parse(localStorage.getItem(actionQueueKey())||'[]');
    return Array.isArray(q)?q:[]}catch(e){return[]}}
function storeActionQueue(q){
  try{localStorage.setItem(actionQueueKey(),
    JSON.stringify(q.slice(-100)))}catch(e){}}
function enqueuePlayerAction(action){
  const q=loadActionQueue();
  if(!q.some(a=>a.actionId===action.actionId))q.push(action);
  storeActionQueue(q);
  return q.length}
function flushActionQueue(){
  if(FB.inviteRevoked)return Promise.resolve(0);
  if(!FB.connected||!FB.db||!FB.room||isGM())return Promise.resolve(0);
  const q=loadActionQueue();
  if(!q.length)return Promise.resolve(0);
  const rest=[];
  return q.reduce((chain,action)=>chain.then(()=>{
    try{
      const r=FB.db.ref('salas/'+FB.room+'/acoes').push(action);
      if(r&&typeof r.then==='function')
        return r.then(()=>{}).catch(()=>{rest.push(action)});
    }catch(e){rest.push(action)}
  }),Promise.resolve()).then(()=>{
    storeActionQueue(rest);
    if(q.length-rest.length&&typeof showToast==='function')
      showToast('📤 '+(q.length-rest.length)
        +' ação(ões) guardada(s) offline foi(ram) enviada(s) ao mestre.');
    return q.length-rest.length})}
function syncPlayerAction(action){
  if(!SESSION||isGM()||FB.applying)return;
  // Convite revogado (P1-6): com o invite atual da mesa diferente
  // do deste aparelho, nenhuma ação sai (nem p/ a fila offline) —
  // avisa uma vez e para.
  if(FB.inviteRevoked){
    if(!FB.inviteRevokedToastShown){FB.inviteRevokedToastShown=true;
      if(typeof showToast==='function')showToast(
        '⏰ Convite revogado — peça o link atual ao mestre. '
        +'Suas ações não são mais enviadas por este link.')}
    return}
  const inv=localInvite();
  const full={...action,actionId:action.actionId||(uid()+uid()+Date.now().toString(36)),
    by:FB.clientId,inviteId:inv?inv.id:null,authUid:FB.authUid||null,
    userId:SESSION.userId,userName:SESSION.name,ts:Date.now()};
  if(!FB.connected||!FB.db||!FB.room){enqueuePlayerAction(full);return}
  try{
    const r=FB.db.ref('salas/'+FB.room+'/acoes').push(full);
    if(r&&typeof r.catch==='function')
      r.catch(()=>enqueuePlayerAction(full));
  }catch(e){enqueuePlayerAction(full)}}

// ===== Etapa 6: desfazer (Ctrl+Z) =====
const undoStack=[];
let lastUndoAt=0,lastUndoLabel='';
function canUndoHere(){return isGM()||!FB.connected}
function pushUndo(label,coalesce){
  if(!canUndoHere()||viewAsPlayer||FB.applying)return;
  const now=Date.now();
  if(coalesce&&label===lastUndoLabel&&now-lastUndoAt<900)return;
  lastUndoAt=now;lastUndoLabel=label||'';
  const sc=scene();if(!sc)return;
  undoStack.push({label:label||'alteração',sceneId:sc.id,
    tokens:cloneJson(sc.tokens||[]),walls:cloneJson(sc.walls||[]),
    fog:cloneJson(sc.fog||{}),drawings:cloneJson(sc.drawings||[]),
    combat:cloneJson(S.combat||null)});
  if(undoStack.length>50)undoStack.shift()}
function undoLast(){
  if(!canUndoHere()){
    showToast('↩️ No online, só o mestre desfaz (Ctrl+Z).');return false}
  const item=undoStack.pop();
  if(!item){showToast('↩️ Nada para desfazer.');return false}
  const sc=S.scenes.find(x=>x.id===item.sceneId)||scene();
  sc.tokens=cloneJson(item.tokens);sc.walls=cloneJson(item.walls);
  sc.fog=cloneJson(item.fog);sc.drawings=cloneJson(item.drawings);
  if(item.combat)S.combat=cloneJson(item.combat);
  selId=null;selectedIds.clear();selWallId=null;wallDraft=null;
  invalidateVision();save();renderAll();draw();
  showToast('↩️ Desfeito: '+item.label+'.');
  return true}

// ===== Etapa 5/6: menu Mesa, reiniciar, cartas, trilha, acessibilidade =====
let dismissedHandoutId='',audioEnabled=false,lastAudioKey='';
function ensureMediaState(){
  if(!S.handout||typeof S.handout!=='object')
    S.handout={id:'',title:'',text:'',img:'',visible:false,ts:0};
  if(!S.audio||typeof S.audio!=='object')
    S.audio={id:'',title:'',url:'',playing:false,volume:.7,loop:true,
      startedAt:0,positionSec:0,updatedAt:0};
  return S}
function tableDisplayName(){
  try{const w=activeWorld();if(w&&w.name)return w.name}catch(e){}
  return 'As Chaves de Cinza'}
function resetTable(){
  if(!isGM()||viewAsPlayer)return false;
  const nome=tableDisplayName();
  const mundos=(S.worlds||[]).map(w=>w.name).join(', ')||nome;
  const digitado=prompt('⚠️ REINICIAR A MESA ATUAL\n\n'
    +'Isto apaga cenas, tokens, fichas, chat, combate e diário da mesa '
    +'atual e volta às 3 cenas iniciais.\n\n'
    +'NÃO apaga: usuários e senhas, convite/multiplayer e os mundos '
    +'guardados ('+mundos+'). As cenas dos mundos guardados continuam '
    +'na lista de cenas.\n\n'
    +'Exporte um backup antes se quiser guardar. Para confirmar, digite '
    +'o nome da mesa:\n'+nome);
  if(digitado===null)return false;
  if(digitado.trim()!==nome){
    alert('Nome não confere — nada foi apagado.');return false}
  if(!confirm('Última confirmação: reiniciar a mesa "'+nome+'" agora?'))
    return false;
  const fresh=defaultState();
  const keep={users:S.users,worlds:S.worlds,activeWorldId:S.activeWorldId,
    invite:S.invite,settings:S.settings,loginBindings:S.loginBindings};
  // Cenas dos mundos guardados (fora da mesa atual) são preservadas.
  const activeIds=new Set();
  try{const w=activeWorld();(w.sceneIds||[]).forEach(id=>activeIds.add(id))}
  catch(e){}
  const preservedScenes=(S.scenes||[]).filter(sc=>!activeIds.has(sc.id));
  S={...fresh,...keep,scenes:[...fresh.scenes,...preservedScenes],
    activeScene:0,handout:{id:'',title:'',text:'',img:'',visible:false,ts:0},
    audio:{id:'',title:'',url:'',playing:false,volume:.7,loop:true,
      startedAt:0,positionSec:0,updatedAt:Date.now()}};
  normalizeWorlds();
  const main=S.worlds.find(w=>w.id==='mundo-chaves');
  if(main)main.sceneIds=[...fresh.scenes.map(sc=>sc.id),
    ...main.sceneIds.filter(id=>preservedScenes.some(sc=>sc.id===id))];
  // Usuários preservados apontam p/ as fichas novas de mesmo nome.
  S.users.forEach(u=>{if(u.role==='player'){
    const c=S.chars.find(x=>x.kind==='player'&&x.name===u.name);
    if(c)u.charId=c.id}});
  selId=null;selectedIds.clear();undoStack.length=0;
  migrate();refreshAfterStateReplace();save();
  addChat('Sistema','🧹 Mesa reiniciada pelo mestre. Usuários, senhas e '
    +'mundos guardados foram preservados.');
  showToast('🧹 Mesa reiniciada. Usuários e mundos guardados continuam aí.');
  return true}
function setupMesaMenu(){
  const menu=$('#mesaMenu'),btn=$('#btnMesaMenu');
  if(!menu||!btn||menu.dataset.ready)return;
  menu.dataset.ready='1';
  // anim14 (layout limpo): TODOS os botões secundários do topo moram
  // no menu ☰ Mesa — no topo ficam só cenas, status, Ver como
  // jogador, Mestre/Sair. Mover o nó NÃO perde o onclick (tudo é
  // ligado por id) nem as classes gm-only/player.
  ['btnMulti','btnPause','btnHandout','btnAudio','audioNow','btnUsers',
   'btnFx','btnSimple','btnTv','btnSummary','btnTutorial','btnExport',
   'btnHelp','btnReset'].forEach(id=>{
    const el=document.getElementById(id);if(el)menu.appendChild(el)});
  const importLabel=$('#btnImport')?$('#btnImport').closest('label'):null;
  if(importLabel)menu.insertBefore(importLabel,$('#btnReset'));
  const bgLabel=$('#bgUpload')?$('#bgUpload').closest('label'):null;
  if(bgLabel)menu.appendChild(bgLabel);
  const passWarn=document.getElementById('gmPassWarn');
  if(passWarn)menu.appendChild(passWarn);
  const setOpen=open=>{
    menu.classList.toggle('on',open);
    btn.setAttribute('aria-expanded',open?'true':'false')};
  btn.onclick=e=>{e.stopPropagation();setOpen(!menu.classList.contains('on'))};
  menu.addEventListener('click',e=>{
    if(e.target.closest('button'))setOpen(false)});
  document.addEventListener('click',e=>{
    if(!e.target.closest('#mesaMenuWrap'))setOpen(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape')setOpen(false)});
  const reset=$('#btnReset');if(reset)reset.onclick=()=>resetTable()}
function ariaLabelFor(el){
  const title=(el.getAttribute('title')||'').trim();
  if(title)return title;
  const text=(el.textContent||'').replace(/\s+/g,' ').trim();
  return text||'Botão'}
function enhanceAccessibility(root){
  (root||document).querySelectorAll('button').forEach(b=>{
    if(!b.getAttribute('aria-label'))
      b.setAttribute('aria-label',ariaLabelFor(b))});
  (root||document).querySelectorAll('[data-tool]').forEach(b=>{
    b.setAttribute('aria-pressed',b.classList.contains('on')?'true':'false')})}
function setupAccessibility(){
  enhanceAccessibility(document);
  if(typeof MutationObserver!=='undefined'){
    const obs=new MutationObserver(()=>enhanceAccessibility(document));
    obs.observe(document.body,{childList:true,subtree:true})}}
function validMediaUrl(url,allowData){
  if(!url)return false;
  if(allowData&&/^data:(image|audio|video)\//.test(url))return true;
  try{const u=new URL(url,location.href);
    return u.protocol==='https:'||u.protocol==='http:'}catch(e){return false}}
function renderMediaUi(){
  ensureMediaState();
  const h=S.handout,a=S.audio;
  const now=$('#audioNow');
  if(now)now.textContent=a&&a.url
    ?(a.playing?'🎵 ':'⏸ ')+(a.title||'Trilha'):'';
  // Carta: jogador vê quando o mestre mostra; fechar é só na tela dele.
  const ov=$('#handoutOverlay');
  if(ov&&h.visible&&h.id&&h.id!==dismissedHandoutId){
    $('#handoutTitle').textContent='🖼️ '+(h.title||'Carta');
    const img=$('#handoutImg');
    if(h.img){img.src=h.img;img.style.display='block'}
    else{img.removeAttribute('src');img.style.display='none'}
    $('#handoutText').textContent=h.text||'';
    if(!ov.classList.contains('on'))ov.classList.add('on')}
  if(ov&&!h.visible&&!isGM())ov.classList.remove('on');
  // Trilha
  const el=$('#ambientAudio'),enable=$('#audioEnable');
  if(!el)return;
  const key=a?[a.id,a.url,a.playing,a.volume,a.loop,a.startedAt,
    a.positionSec].join('|'):'';
  if(enable)enable.style.display=
    (a&&a.url&&a.playing&&!audioEnabled)?'block':'none';
  if(key===lastAudioKey)return;
  lastAudioKey=key;
  if(!a||!a.url){try{el.pause();el.removeAttribute('src');el.load()}catch(e){}
    return}
  if(el.dataset.src!==a.url){el.src=a.url;el.dataset.src=a.url}
  el.loop=a.loop!==false;
  el.volume=Math.max(0,Math.min(1,+a.volume||0));
  if(a.playing&&audioEnabled){
    const pos=(+a.positionSec||0)
      +(a.startedAt?Math.max(0,(Date.now()-a.startedAt)/1000):0);
    try{if(isFinite(el.duration)&&el.duration>0)
      el.currentTime=pos%el.duration;
      else if(Math.abs((el.currentTime||0)-pos)>2)el.currentTime=pos}
    catch(e){}
    const p=el.play();if(p&&p.catch)p.catch(()=>{audioEnabled=false;
      if(enable)enable.style.display='block'})}
  else{try{el.pause()}catch(e){}}}
function setHandout(patch){
  if(!isGM())return;
  ensureMediaState();
  S.handout={...S.handout,...patch,id:uid(),ts:Date.now()};
  dismissedHandoutId='';
  save();renderMediaUi()}
function setAudio(patch){
  if(!isGM())return;
  ensureMediaState();
  S.audio={...S.audio,...patch,updatedAt:Date.now()};
  lastAudioKey='';
  save();renderMediaUi()}
function setupMediaUi(){
  const handBtn=$('#btnHandout'),audioBtn=$('#btnAudio');
  if(handBtn)handBtn.onclick=()=>{
    ensureMediaState();
    $('#handoutTitleInput').value=S.handout.title||'';
    $('#handoutTextInput').value=S.handout.text||'';
    $('#handoutUrlInput').value=
      /^https?:/.test(S.handout.img||'')?S.handout.img:'';
    $('#handoutOverlay').classList.add('on')};
  if(audioBtn)audioBtn.onclick=()=>{
    ensureMediaState();
    $('#audioTitleInput').value=S.audio.title||'';
    $('#audioUrlInput').value=/^https?:/.test(S.audio.url||'')?S.audio.url:'';
    $('#audioVolumeInput').value=Math.round((S.audio.volume??.7)*100);
    $('#audioVolLabel').textContent=
      Math.round((S.audio.volume??.7)*100)+'%';
    $('#audioLoopInput').checked=S.audio.loop!==false;
    $('#audioOverlay').classList.add('on')};
  const closeHand=$('#handoutOverlay [data-close]');
  if(closeHand)closeHand.addEventListener('click',()=>{
    ensureMediaState();dismissedHandoutId=S.handout.id||''});
  const show=$('#handoutShow');
  if(show)show.onclick=async()=>{
    let img=$('#handoutUrlInput').value.trim();
    const file=$('#handoutFileInput').files[0];
    if(file){
      try{img=(await processMapImageFile(file)).dataUrl}
      catch(e){alert('❌ Não consegui ler essa imagem.');return}}
    if(img&&!validMediaUrl(img,true)){
      alert('❌ URL de imagem inválida (use https:// ou envie o arquivo).');
      return}
    setHandout({title:$('#handoutTitleInput').value.trim()||'Carta',
      text:$('#handoutTextInput').value,img,visible:true});
    showToast('🖼️ Carta mostrada para todos.')};
  const hide=$('#handoutHide');
  if(hide)hide.onclick=()=>{
    setHandout({visible:false});
    $('#handoutOverlay').classList.remove('on');
    showToast('🖼️ Carta escondida de todos.')};
  const vol=$('#audioVolumeInput');
  if(vol)vol.oninput=()=>{
    $('#audioVolLabel').textContent=vol.value+'%';
    if(isGM()&&S.audio&&S.audio.url)
      setAudio({volume:+vol.value/100})};
  const readAudioForm=async()=>{
    let url=$('#audioUrlInput').value.trim();
    const file=$('#audioFileInput').files[0];
    if(file){
      if(file.size>12*1024*1024){
        alert('❌ Arquivo de áudio acima de 12 MB. Use uma URL ou um '
          +'arquivo menor, para a sala não ficar pesada.');return null}
      url=await fileToDataUrl(file)}
    if(!url&&S.audio&&S.audio.url)url=S.audio.url;
    if(!validMediaUrl(url,true)){
      alert('❌ Informe uma URL de áudio https:// ou envie um arquivo.');
      return null}
    return {id:(S.audio&&S.audio.url===url&&S.audio.id)||uid(),
      title:$('#audioTitleInput').value.trim()||'Trilha de ambiente',
      url,volume:+$('#audioVolumeInput').value/100,
      loop:$('#audioLoopInput').checked}};
  const play=$('#audioPlay');
  if(play)play.onclick=async()=>{
    const form=await readAudioForm();if(!form)return;
    audioEnabled=true;
    setAudio({...form,playing:true,positionSec:0,startedAt:Date.now()});
    $('#audioStatus').textContent=
      '▶ Tocando para todos (jogador aperta 🔊 Ativar som uma vez).'};
  const pause=$('#audioPause');
  if(pause)pause.onclick=()=>{
    const el=$('#ambientAudio');
    setAudio({playing:false,startedAt:0,
      positionSec:el?el.currentTime||0:0});
    $('#audioStatus').textContent='⏸ Trilha pausada para todos.'};
  const stop=$('#audioStop');
  if(stop)stop.onclick=()=>{
    setAudio({playing:false,startedAt:0,positionSec:0});
    $('#audioStatus').textContent='⏹ Trilha parada.'};
  const enable=$('#audioEnable');
  if(enable)enable.onclick=()=>{
    audioEnabled=true;lastAudioKey='';renderMediaUi();
    showToast('🔊 Som ativado nesta tela.')}}
function setupPwa(){
  if(!('serviceWorker' in navigator))return;
  if(location.protocol!=='https:'&&location.hostname!=='localhost'
     &&location.hostname!=='127.0.0.1')return;
  const tinhaControlador=!!navigator.serviceWorker.controller;
  // Nova versão instalada assumindo a página: avisa (não recarrega
  // sozinho no meio da sessão) com botão p/ atualizar na hora.
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(tinhaControlador)showSyncBanner(
      '🔄 Nova versão da mesa instalada. Recarregue para usar a '
      +'versão atual e sincronizar direito.')});
  addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').then(reg=>{
      if(reg&&typeof reg.update==='function'){
        reg.update().catch(()=>{});
        unrefTimer(setInterval(()=>reg.update().catch(()=>{}),300000))}
    }).catch(e=>{
      console.warn('Service worker não registrado',e)})})}
// Botão 🔄 ao lado do indicador: jogador pede o estado atual ao
// mestre; mestre republica a mesa inteira p/ todos.
function setupSyncUi(){
  const status=document.getElementById('syncStatus');
  if(!status||document.getElementById('btnSyncNow'))return;
  const btn=document.createElement('button');
  btn.id='btnSyncNow';btn.textContent='🔄';
  btn.setAttribute('aria-label',
    'Atualizar sincronização: pedir o estado atual ao mestre');
  btn.title='Atualizar sincronização (jogador: pede o estado atual '
    +'ao mestre; mestre: republica a mesa inteira)';
  btn.onclick=()=>{
    if(!FB.connected||!FB.db){
      showToast('⚪ Sem multiplayer conectado nesta tela.');return}
    if(isGM()){forceFullRepublish('manual');
      showToast('🔄 Mesa republicada para todos os jogadores.')}
    else if(requestSyncResync('manual',true))
      showToast('🔄 Pedi o estado atual ao mestre…')};
  status.insertAdjacentElement('afterend',btn);
  if(typeof updateSyncUI==='function')updateSyncUI()}
// Sinal de vida do mestre + vigia de atraso do jogador. Nasce só
// conectado (updateSyncUI chama) e se desliga ao desconectar.
function setupSyncWatchdog(){
  if(FB.syncWatchdog||!FB.connected)return;
  FB.syncWatchdog=unrefTimer(setInterval(()=>{
    if(!FB.connected||!FB.db){
      clearInterval(FB.syncWatchdog);FB.syncWatchdog=null;return}
    if(isGM()){
      if(Date.now()-(FB.lastPushAt||0)>=HEARTBEAT_MS
         ||(FB.legacyDueAt&&Date.now()>=FB.legacyDueAt)){
        FB.legacyDueAt=0;fbPushState()}
    }else if(typeof SESSION!=='undefined'&&SESSION){
      if(FB.lastSyncAt&&Date.now()-FB.lastSyncAt>STALE_MS){
        requestSyncResync('atraso');
        if(typeof updateSyncUI==='function')updateSyncUI()}}
  },5000))}
// Ao logar: presença com versão (setSession original não manda build)
// e jogador pede o estado atual; mestre republica.
const _origSetSession=setSession;
setSession=function(sess){
  _origSetSession(sess);
  try{
    if(sess&&FB.connected&&FB.presenceRef)
      FB.presenceRef.set({nome:isGM()?SESSION.name
          :(myChar()?myChar().name:SESSION.name),
        papel:isGM()?'mestre':'jogador',userId:SESSION.userId,
        authUid:FB.authUid||null,appBuild:APP_BUILD,
        revSeen:FB.remoteRev||0,
        inviteId:(localInvite()||{}).id||null,ts:Date.now()});
    if(sess&&FB.connected&&!isGM())requestSyncResync('login',true);
    if(typeof updateSyncUI==='function')updateSyncUI();
  }catch(e){}};
/* ===== LAYOUT LIMPO (anim14): painéis recolhíveis =====
   Ferramentas (esquerda) e painel (direita) recolhem de verdade:
   somem (display:none via classe no body) e o mapa ocupa o espaço.
   Abinhas discretas nas bordas do mapa reabrem. A escolha fica
   salva neste navegador (localStorage), igual ao Modo simples.
   No celular nada muda: lá as ferramentas já são sobrepostas e o
   painel já é gaveta (💬 Painel) — as regras de esconder só valem
   fora da media query de celular (ver css/vtt.css). */
function setupLayoutPanels(){
  const TH='vtt-tools-hidden',SH='vtt-side-hidden';
  const read=k=>{try{return localStorage.getItem(k)==='1'}catch(e){return false}};
  const write=(k,on)=>{try{localStorage.setItem(k,on?'1':'0')}catch(e){}};
  const setTools=on=>{document.body.classList.toggle('tools-hidden',on);
    write(TH,on);
    const b=$('#toolsShow');if(b)b.setAttribute('aria-expanded',on?'false':'true')};
  const setSide=on=>{document.body.classList.toggle('side-hidden',on);
    write(SH,on);
    const b=$('#sideShow');if(b)b.setAttribute('aria-expanded',on?'false':'true')};
  document.body.classList.toggle('tools-hidden',read(TH));
  document.body.classList.toggle('side-hidden',read(SH));
  const th=$('#toolsHide'),ts=$('#toolsShow'),
        sh=$('#sideHide'),ss=$('#sideShow');
  if(th)th.onclick=()=>setTools(true);
  if(ts)ts.onclick=()=>setTools(false);
  if(sh)sh.onclick=()=>setSide(true);
  if(ss)ss.onclick=()=>setSide(false);
}
setupMesaMenu();
setupLayoutPanels();
setupMediaUi();
setupAccessibility();
setupPwa();
setupSyncUi();
setupSyncWatchdog();


/* ===== VISUAL FOUNDRY (parte 1): barra fina de ícones =====
   Só muda a apresentação: os MESMOS botões (com os mesmos ids,
   data-tool e onclick) são agrupados; a barra mostra um ícone por
   grupo e as ferramentas do grupo abrem num menu ao lado. */
function setupToolRail(){
  const bar=$('#tools');
  if(!bar||bar.dataset.rail)return;
  bar.dataset.rail='1';
  const P={
    pick:'M5 3l14 7-6 2-2 6z',
    select:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
    ruler:'M3 17L17 3l4 4L7 21zM8 12l2 2M11 9l2 2M14 6l2 2',
    ping:'M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 11a2 2 0 100-4 2 2 0 000 4z',
    fog:'M7 16a4 4 0 010-8 6 6 0 0111 2 3 3 0 010 6zM5 20h14',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
    boxEye:'M4 4h16v16H4zM8 12h8M12 8v8',
    boxFill:'M4 4h16v16H4zM8 12h8',
    pencil:'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
    wall:'M3 5h18v14H3zM3 12h18M9 5v7M15 12v7',
    door:'M6 21V3h12v18M3 21h18M15 12v1',
    window:'M4 4h16v16H4zM12 4v16M4 12h16',
    invisible:'M4 4h3M11 4h2M17 4h3v3M20 11v2M20 17v3h-3M13 20h-2M7 20H4v-3M4 13v-2M4 7V4',
    wallSelect:'M4 4l16 6-7 3-3 7z',
    luz:'M9 18h6M10 21h4M12 3a6 6 0 00-3 11v2h6v-2a6 6 0 00-3-11z',
    nota:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
    peca:'M10 4a2 2 0 014 0h4v5a2 2 0 010 4v7H6v-5a2 2 0 010-4V4z',
    molde:'M12 3l9 17H3z',
    som:'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11',
    objetos:'M12 2v4M12 18v4M2 12h4M18 12h4M12 17a5 5 0 100-10 5 5 0 000 10z',
    zoomIn:'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5M8 11h6M11 8v6',
    zoomOut:'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5M8 11h6',
    zoomFit:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
    hide:'M14 6l-6 6 6 6'};
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+P[k]+'"/></svg>';
  const dress=(b,k)=>{
    const label=b.querySelector('small')?b.querySelector('small').textContent:'';
    b.innerHTML=icon(k)+'<small>'+esc(label)+'</small>'};
  const q=s=>bar.querySelector(s);
  const tool=n=>q('[data-tool="'+n+'"]');
  const iconFor={fogReveal:'eye',fogCover:'fog',fogRectReveal:'boxEye',fogRectCover:'boxFill',draw:'pencil'};
  bar.querySelectorAll('[data-tool]').forEach(b=>dress(b,iconFor[b.dataset.tool]||b.dataset.tool));
  dress($('#zoomIn'),'zoomIn');dress($('#zoomOut'),'zoomOut');dress($('#zoomFit'),'zoomFit');
  dress($('#fogAll'),'boxFill');dress($('#fogClear'),'boxEye');dress($('#drawClear'),'trash');
  dress($('#toolsHide'),'hide');
  const brush=q('.brushrow');
  const groups=[
    ['Tokens','select',false,[tool('pick'),tool('select')]],
    ['Medir e apontar','ruler',false,[tool('ruler'),tool('ping')]],
    ['Névoa','fog',true,['fogReveal','fogCover','fogRectReveal','fogRectCover'].map(tool).concat([brush,$('#fogAll'),$('#fogClear')])],
    ['Paredes e portas','wall',true,['wall','door','window','invisible','wallSelect'].map(tool)],
    ['Luzes e objetos','luz',true,['luz','nota','peca','molde','som','objetos'].map(tool)],
    ['Desenho','pencil',true,[tool('draw'),$('#drawClear')]]];
  const zoom=[$('#zoomIn'),$('#zoomOut'),$('#zoomFit')],hide=$('#toolsHide');
  bar.querySelectorAll('.sep').forEach(x=>x.remove());
  let open=null;
  const close=()=>{if(!open)return;open.fly.classList.remove('on');
    open.head.setAttribute('aria-expanded','false');open=null};
  const place=g=>{const r=g.head.getBoundingClientRect(),br=bar.getBoundingClientRect();
    g.fly.style.left=(br.right+6)+'px';
    g.fly.style.top=Math.max(6,Math.min(r.top,innerHeight-g.fly.offsetHeight-6))+'px'};
  const all=[];
  groups.forEach(([name,ic,gm,items])=>{
    const head=document.createElement('button'),fly=document.createElement('div');
    head.type='button';head.className='rail-group'+(gm?' gm-only':'');
    head.title=name;head.setAttribute('aria-label',name);
    head.setAttribute('aria-expanded','false');head.innerHTML=icon(ic);
    fly.className='rail-fly'+(gm?' gm-only':'');
    fly.innerHTML='<h5>'+esc(name)+'</h5>';
    items.filter(Boolean).forEach(el=>fly.appendChild(el));
    bar.appendChild(head);bar.appendChild(fly);
    const g={head,fly};all.push(g);
    head.onclick=()=>{const was=open===g;close();
      if(was)return;
      open=g;fly.classList.add('on');head.setAttribute('aria-expanded','true');place(g)}});
  const sep=document.createElement('div');sep.className='sep';bar.appendChild(sep);
  zoom.forEach(b=>bar.appendChild(b));
  bar.appendChild(hide);
  const mark=()=>all.forEach(g=>g.head.classList.toggle('on',!!g.fly.querySelector('[data-tool].on')));
  mark();
  new MutationObserver(mark).observe(bar,{subtree:true,attributes:true,attributeFilter:['class']});
  addEventListener('resize',close);
  bar.addEventListener('scroll',close);
  hide.addEventListener('click',close)}
setupToolRail();
