/* As Chaves de Cinza — ETAPA 10 (Chat e preparação).
   Script clássico, carregado depois do 10 e antes do boot (08).

   1) COMANDOS DE CHAT: "/r 2d6+3" e "/r d20 vantagem" rolam no
      chat (mesmo formato/dice payload das rolagens da mesa);
      "/s Nome mensagem" SUSSURRA — a mensagem ganha a marca
      whisper {from,to} e só aparece para os ENVOLVIDOS e para o
      mestre (renderChat filtra pela visão de quem está olhando;
      buildPlayerState repassa a marca p/ cada aparelho decidir).
      Jogador sussurrando NÃO publica no chat: manda a ação
      'whisper' e o MESTRE valida (remetente é o dono da sessão,
      alvo existe, texto saneado) e republica com a marca — o eco
      local do remetente é noSync e some quando o estado do
      mestre chega, igual ao chat comum.
   2) TABELAS ALEATÓRIAS (S.rollTables): o mestre cria (nome +
      faixas "1-3: texto" ou uma entrada por linha), edita, apaga
      e ROLA — o resultado cai no chat com o dado na tela (ou
      secreto, com a rolagem secreta ligada). Tabelas NÃO entram
      no estado do jogador (são preparação do mestre).
   3) PASTAS E BUSCA: cenas e fichas ganham campo folder (texto
      livre) e as listas ganham busca (nome/classe/pasta, sem
      acento) com agrupamento por pasta. O diário ganha busca com
      ocorrências/navegação e lista de SEÇÕES (linhas começando
      com #, 📁 ou 🌍) para pular direto ao trecho.
   4) IMPORTAR MAPA .uvtt/.dd2vtt: lê o JSON (DungeonDraft e
      outros), cria uma CENA NOVA com a imagem embutida (passa
      pelo mesmo processamento dos mapas enviados), a grade
      (pixels_per_grid), as PAREDES (line_of_sight +
      objects_line_of_sight), as PORTAS (portals, com aberta/
      fechada) e as LUZES (posição, alcance e cor viram luzes
      fixas da Etapa 9). Nada é sobrescrito: cena nova ao lado.
*/

// ============================================================
// PARTE 1 — COMANDOS DE CHAT (/r e /s)
// ============================================================
// Fórmula aceita: [N]dM[±K] (N de 1 a 50; M de 2 a 1000).
function parseDiceFormulaSpec(s){
  const t=String(s||'').trim().toLowerCase().replace(/\s+/g,'');
  const m=t.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if(!m)return null;
  const qty=Math.max(1,Math.min(50,+m[1]||1));
  const sides=+m[2];
  if(!(sides>=2&&sides<=1000))return null;
  return{qty,sides,mod:m[3]?parseInt(m[3],10):0,
    formula:qty+'d'+sides+(m[3]||'')}}
// Interpreta o texto digitado. Devolve null se NÃO for comando
// (mensagem comum segue o caminho de sempre).
function parseChatCommand(raw){
  const text=String(raw||'').trim();
  if(text[0]!=='/')return null;
  const m=text.match(/^\/(\S+)(?:\s+([\s\S]*))?$/);
  if(!m)return{kind:'error',
    msg:'❓ Comando incompleto — use /r 2d6+3 ou /s Nome mensagem'};
  const cmd=m[1].toLowerCase(),rest=(m[2]||'').trim();
  if(cmd==='r'||cmd==='rolar'){
    if(!rest)return{kind:'error',
      msg:'🎲 Uso: /r 2d6+3 · /r d20 vantagem · /r d20 desvantagem'};
    let mode='normal',formulaText=rest;
    const mm=rest.match(/^([\s\S]*?)\s+(vantagem|adv|desvantagem|dis|des)$/i);
    if(mm){formulaText=mm[1].trim();
      mode=/^(v|a)/i.test(mm[2])?'adv':'dis'}
    const f=parseDiceFormulaSpec(formulaText);
    if(!f)return{kind:'error',
      msg:'🎲 Fórmula inválida: "'+formulaText
        +'" — use ex.: /r 2d6+3 ou /r d20 vantagem'};
    if(mode!=='normal'&&!(f.qty===1&&f.sides===20))
      return{kind:'error',
        msg:'🎲 Vantagem/desvantagem só vale para UM d20 '
          +'(ex.: /r d20 vantagem)'};
    return{kind:'roll',qty:f.qty,sides:f.sides,mod:f.mod,
      formula:f.formula,mode}}
  if(cmd==='s'||cmd==='w'||cmd==='sussurro'||cmd==='sussurrar'){
    if(!rest)return{kind:'error',
      msg:'🤫 Uso: /s Nome mensagem (ex.: /s Ana cuidado com a porta)'};
    return{kind:'whisper',rest}}
  return{kind:'unknown',cmd}}
// Executa a rolagem do /r: mesmo visual e payload de dados das
// rolagens da mesa (rollFormula), com a rolagem secreta do mestre
// valendo igual.
function executeChatRoll(who,cmd){
  const sec=(typeof isSecretRoll==='function')&&isSecretRoll();
  const secNote=sec
    ?'🤫 <span class="small">(rolagem secreta — só você vê)</span><br>':'';
  const modTxt=cmd.mod?(cmd.mod>0?' + ':' − ')+Math.abs(cmd.mod):'';
  let detail='',total=0,cls='',values=[],crit=false,fail=false;
  if(cmd.mode!=='normal'){
    const a=rollDie(20),b=rollDie(20);
    const pick=cmd.mode==='adv'?Math.max(a,b):Math.min(a,b);
    values=[a,b];total=pick+cmd.mod;
    crit=pick===20;fail=pick===1;cls=crit?'crit':fail?'fail':'';
    detail='d20 ('+(cmd.mode==='adv'?'vantagem':'desvantagem')
      +'): ['+a+', '+b+'] → '+pick+modTxt}
  else{
    for(let i=0;i<cmd.qty;i++)values.push(rollDie(cmd.sides));
    total=values.reduce((x,y)=>x+y,0)+cmd.mod;
    if(cmd.sides===20&&cmd.qty===1){
      crit=values[0]===20;fail=values[0]===1;
      cls=crit?'crit':fail?'fail':''}
    detail=cmd.qty+'d'+cmd.sides+modTxt+': ['
      +values.join(', ')+']'}
  const tag=crit?' 🌟 CRÍTICO!':fail?' 💀 FALHA CRÍTICA!':'';
  addChat(who,secNote+'🎲 '+detail+'<br><span class="big '
    +cls+'">'+total+'</span><span class="'+cls+'">'+tag+'</span>',
    false,{secret:sec,dice:{rolls:[{sides:cmd.sides,values}],
      total,crit,fail,label:who+' rolou /r '+cmd.formula}});
  return{total,values}}
// Quem pode receber sussurro: usuários da mesa (jogadores e o
// mestre), pelo NOME do usuário ou pelo NOME DO PERSONAGEM dele.
function whisperTargetList(){
  const out=[];
  (S.users||[]).forEach(u=>{
    if(!u||!u.id||typeof u.name!=='string')return;
    const c=u.charId?(S.chars||[]).find(x=>x.id===u.charId):null;
    out.push({userId:u.id,name:u.name,role:u.role||'player',
      charName:c?c.name:''})});
  return out}
// Casa o começo de "rest" com um nome (usuário ou personagem),
// palavra a palavra e sem acento/caixa, preferindo o nome com
// MAIS palavras. Devolve {target, text} — ou null.
function resolveWhisperTarget(rest){
  const raw=String(rest||'').trim();
  if(!raw)return null;
  const words=raw.split(/\s+/);
  let best=null;
  whisperTargetList().forEach(t=>{
    [t.name,t.charName].forEach(nm=>{
      const f=normFxName(nm||'');
      if(!f)return;
      const maxK=Math.min(f.split(' ').length,words.length);
      for(let k=maxK;k>=1;k--){
        if(normFxName(words.slice(0,k).join(' '))===f){
          if(!best||k>best.k)
            best={target:t,text:words.slice(k).join(' '),k};
          break}}})});
  return best}
// Monta o HTML/marca do sussurro (uma fonte só p/ eco local,
// mestre local e republicação do mestre).
function whisperHtml(toName,text){
  return '🤫 <b>Sussurro</b> para <b>'+esc(toName)+'</b>: '
    +esc(text)}
function whisperMark(fromId,fromName,to){
  return{from:fromId,to:to.userId,fromName:fromName||'',
    toName:to.name||''}}
// ===== CORREÇÃO FINAL 1 — sussurro FORA do estado =====
// O texto do sussurro NÃO viaja mais no estado da sala: ele vai
// cifrado para o nó próprio salas/<sala>/sussurros/<id> e cada
// aparelho só integra ao chat local as mensagens em que o
// usuário é remetente, destinatário ou o mestre.
// Chave por usuário: derivada (cadeia FNV reforçada, síncrona)
// do hash da senha DELE + id — o mestre conhece todas (tem os
// hashes na mesa dele); o jogador só conhece a própria (gravada
// na sessão no login, SESSION.wkeys). Por isso cada sussurro
// carrega DUAS cópias cifradas: cF (chave do remetente) e cT
// (chave do destinatário); o mestre lê qualquer uma das duas.
// Selo de integridade dentro do texto cifrado ('W1'+checksum):
// chave errada não decifra — a mensagem simplesmente não
// integra. Limite honesto no relatório da entrega.
function _wkHash(str,rounds){
  let x=5381;const s=String(str);
  for(let r=0;r<(rounds||1);r++)
    for(let i=0;i<s.length;i++)
      x=((x<<5)+x+s.charCodeAt(i))>>>0;
  return x>>>0}
function whisperKeyFor(passHash,userId){
  return 'wk'+_wkHash('as-chaves-sussurro:'+userId+':'
    +(passHash||'sem-senha'),20000).toString(16)}
function whisperKeysForUser(userId){
  // No aparelho do mestre: deriva do hash guardado de qualquer
  // usuário ('gm' = o usuário de papel gm). No aparelho do
  // jogador: só as chaves da própria sessão.
  if(typeof isGM==='function'&&isGM()&&typeof S!=='undefined'){
    const u=userId==='gm'
      ?(S.users||[]).find(x=>x.role==='gm')
      :(S.users||[]).find(x=>x.id===userId);
    if(u)return[whisperKeyFor(u.passHash||'',u.id)]}
  if(typeof SESSION!=='undefined'&&SESSION
     &&SESSION.userId===userId
     &&Array.isArray(SESSION.wkeys)&&SESSION.wkeys.length)
    return SESSION.wkeys.slice();
  return[]}
function whisperCrypt(text,key,salt){
  const body=String(text||'');
  const plain='W1'+(_wkHash(key+'|'+body,50)%1296)
    .toString(36).padStart(2,'0')+':'+body;
  let out='';
  for(let i=0;i<plain.length;i++)
    out+=String.fromCharCode(plain.charCodeAt(i)
      ^(_wkHash(key+':'+salt+':'+i,60)&255));
  try{return btoa(unescape(encodeURIComponent(out)))}catch(e){
    return ''}}
function whisperDecrypt(blob,key,salt){
  if(!blob||!key)return null;
  let raw='';
  try{raw=decodeURIComponent(escape(atob(String(blob))))}
  catch(e){return null}
  let out='';
  for(let i=0;i<raw.length;i++)
    out+=String.fromCharCode(raw.charCodeAt(i)
      ^(_wkHash(key+':'+salt+':'+i,60)&255));
  if(out.slice(0,2)!=='W1'||out.charAt(4)!==':')return null;
  const body=out.slice(5);
  const chk=(_wkHash(key+'|'+body,50)%1296)
    .toString(36).padStart(2,'0');
  if(out.slice(2,4)!==chk)return null;
  return body}
const whisperSeenIds=new Set();
function integrateWhisper(id,entry,text){
  if(!entry||whisperSeenIds.has(id))return;
  whisperSeenIds.add(id);
  if(typeof S!=='undefined'&&Array.isArray(S.chat)
     &&S.chat.some(m=>m.id===id))return;
  const viewer=currentChatViewer();
  const mine=viewer.role==='gm'||viewer.userId===entry.from
    ||viewer.userId===entry.to;
  if(!mine)return;
  const who=entry.from==='gm'
    ?(entry.fromName||'Mestre'):(entry.fromName||'Jogador');
  addChat(who,whisperHtml(entry.toName||'',text),true,
    {whisper:{from:entry.from,to:entry.to,
      fromName:entry.fromName||'',toName:entry.toName||''},
     noSync:true,whisperLocal:true,msgId:id})}
// Assinatura do nó (fbConnect): tenta decifrar com as chaves de
// quem este aparelho pode ser na conversa; sem chave certa, a
// mensagem nem entra no chat local.
function handleWhisperNode(id,entry){
  if(!entry||typeof entry!=='object'||whisperSeenIds.has(id))
    return;
  const viewer=currentChatViewer();
  let text=null;
  const tryKeys=(userId,field)=>{
    if(!entry[field])return null;
    const keys=whisperKeysForUser(userId);
    for(const k of keys){
      const t=whisperDecrypt(entry[field],k,entry.salt||'');
      if(t!=null)return t}
    return null};
  if(viewer.role==='gm'){
    text=tryKeys(entry.from,'cF');
    if(text==null)text=tryKeys(entry.to,'cT')}
  else if(viewer.userId){
    if(entry.from===viewer.userId)
      text=tryKeys(viewer.userId,'cF');
    else if(entry.to===viewer.userId)
      text=tryKeys(viewer.userId,'cT')}
  if(text==null){whisperSeenIds.add(id);return}
  integrateWhisper(id,entry,text)}
// Publica no nó próprio; sem rede (mesa local), integra direto.
function publishWhisper(o){
  const id='ws-'+uid(),salt=uid().slice(0,8);
  const text=String(o.text||'').slice(0,2000);
  const kF=whisperKeysForUser(o.from)[0]||'',
    kT=whisperKeysForUser(o.to)[0]||'';
  const entry={from:o.from,to:o.to,fromName:o.fromName||'',
    toName:o.toName||'',ts:Date.now(),salt,
    cF:kF?whisperCrypt(text,kF,salt):'',
    cT:kT?whisperCrypt(text,kT,salt):''};
  if(typeof FB!=='undefined'&&FB.connected&&FB.db&&FB.room){
    try{FB.db.ref('salas/'+FB.room+'/sussurros/'+id)
      .set(entry)}catch(e){}
    return id}
  integrateWhisper(id,entry,text);
  return id}
function sendWhisper(text,target){
  const who=($('#chatName')&&$('#chatName').value)
    ||(SESSION?SESSION.name:'Mestre');
  if(isGM()){
    // Mestre publica direto no canal; o eco volta pela
    // assinatura do nó e integra uma vez só (dedupe por id).
    publishWhisper({from:'gm',fromName:who,
      to:target.userId,toName:target.name,
      text:String(text).slice(0,2000)});
    return true}
  // Jogador: o pedido vai ao mestre pela ação de sempre; ele
  // valida e publica no canal. SEM eco local com o texto — o
  // que aparece no chat é o que o mestre publicou.
  if(typeof FB!=='undefined'&&FB.connected
     &&typeof syncPlayerAction==='function'){
    syncPlayerAction({type:'whisper',toUserId:target.userId,
      text:String(text).slice(0,2000)});
    return true}
  // Sem rede (mesa local): publica/integra neste aparelho.
  publishWhisper({from:SESSION?SESSION.userId:'',
    fromName:who,to:target.userId,toName:target.name,
    text:String(text).slice(0,2000)});
  return true}
// Quem está olhando o chat AGORA (p/ filtrar sussurros/segredos).
function currentChatViewer(){
  if(isGM()&&!(typeof viewAsPlayer!=='undefined'&&viewAsPlayer))
    return{role:'gm',userId:'gm'};
  return{role:'player',userId:SESSION?SESSION.userId:null}}
// A mensagem aparece para este espectador? Segredo = só mestre;
// sussurro = só envolvidos (remetente, alvo) e o mestre.
function chatMsgVisible(m,viewer){
  if(!m||!viewer)return false;
  if(m.secret)return viewer.role==='gm';
  if(m.whisper){
    if(viewer.role==='gm')return true;
    if(!viewer.userId)return false;
    return m.whisper.from===viewer.userId
      ||m.whisper.to===viewer.userId}
  return true}
// Ponto de entrada chamado pelo Enter do #chatText (js/03).
// true = era comando (a caixa já foi tratada); false = mensagem.
function tryChatCommand(raw){
  const parsed=parseChatCommand(raw);
  if(!parsed)return false;
  const who=($('#chatName')&&$('#chatName').value)
    ||(SESSION?SESSION.name:'Mestre');
  if(parsed.kind==='roll'){executeChatRoll(who,parsed);return true}
  if(parsed.kind==='whisper'){
    const r=resolveWhisperTarget(parsed.rest);
    if(!r){showToast('🤫 Não achei ninguém chamado "'
      +parsed.rest.split(/\s+/)[0]+'" na mesa. '
      +'Use o nome do jogador ou do personagem.');return true}
    if(!r.text){showToast('🤫 Faltou a mensagem do sussurro '
      +'para '+r.target.name+'.');return true}
    sendWhisper(r.text,r.target);return true}
  if(parsed.kind==='error'){showToast(parsed.msg);return true}
  showToast('❓ Comando desconhecido: /'+parsed.cmd
    +' — use /r 2d6+3 ou /s Nome mensagem');
  return true}

// ============================================================
// PARTE 2 — TABELAS ALEATÓRIAS DO MESTRE
// ============================================================
const ROLL_TABLE_LIMIT=40,ROLL_ENTRY_LIMIT=200;
function sanitizeRollTable(t){
  if(!t||typeof t!=='object')return null;
  const entries=(Array.isArray(t.entries)?t.entries:[])
    .slice(0,ROLL_ENTRY_LIMIT).map(e=>{
      if(!e||typeof e!=='object')return null;
      const min=Math.max(1,Math.min(10000,Math.round(+e.min)||1));
      const max=Math.max(min,Math.min(10000,Math.round(+e.max)||min));
      const text=String(e.text||'').slice(0,300).trim();
      return text?{min,max,text}:null}).filter(Boolean);
  if(!entries.length)return null;
  return{id:String(t.id||'').slice(0,60)||uid(),
    name:String(t.name||'Tabela').slice(0,80).trim()||'Tabela',
    entries}}
function ensureRollTables(){
  if(!Array.isArray(S.rollTables))S.rollTables=[];
  const clean=S.rollTables.map(sanitizeRollTable).filter(Boolean)
    .slice(0,ROLL_TABLE_LIMIT);
  S.rollTables=clean;
  return S.rollTables}
// Texto do formulário -> faixas. Formatos por linha:
// "1-3: texto" (faixa), "4: texto" (número único) ou "texto"
// (ocupa o próximo número livre, em sequência).
function parseRollTableEntries(text){
  const lines=String(text||'').split(/\r?\n/)
    .map(s=>s.trim()).filter(Boolean);
  const entries=[];let next=1;
  for(const line of lines){
    let m=line.match(/^(\d+)\s*[-–]\s*(\d+)\s*[:.)]\s*(.+)$/);
    if(m){const a=+m[1],b=+m[2];
      entries.push({min:Math.min(a,b),max:Math.max(a,b),
        text:m[3].trim()});
      next=Math.max(next,Math.max(a,b)+1);continue}
    m=line.match(/^(\d+)\s*[:.)]\s*(.+)$/);
    if(m){entries.push({min:+m[1],max:+m[1],text:m[2].trim()});
      next=Math.max(next,+m[1]+1);continue}
    entries.push({min:next,max:next,text:line});next++}
  return entries}
function rollTableTotal(t){
  return (t.entries||[]).reduce((mx,e)=>Math.max(mx,e.max),0)}
function createRollTable(name,entriesText){
  if(!isGM()||viewAsPlayer)return null;
  const entries=parseRollTableEntries(entriesText);
  const t=sanitizeRollTable({id:uid(),name,entries});
  if(!t){showToast('🎲 A tabela precisa de nome e pelo menos '
    +'uma entrada.');return null}
  ensureRollTables();
  if(S.rollTables.length>=ROLL_TABLE_LIMIT){
    showToast('🎲 Limite de '+ROLL_TABLE_LIMIT+' tabelas.');return null}
  S.rollTables.push(t);save();renderTablesPanel();
  return t}
function updateRollTable(id,name,entriesText){
  if(!isGM()||viewAsPlayer)return null;
  const t=ensureRollTables().find(x=>x.id===id);
  if(!t)return null;
  const clean=sanitizeRollTable({id:t.id,name,
    entries:parseRollTableEntries(entriesText)});
  if(!clean){showToast('🎲 A tabela precisa de pelo menos '
    +'uma entrada.');return null}
  t.name=clean.name;t.entries=clean.entries;
  save();renderTablesPanel();return t}
function deleteRollTable(id){
  if(!isGM()||viewAsPlayer)return false;
  ensureRollTables();
  const before=S.rollTables.length;
  S.rollTables=S.rollTables.filter(x=>x.id!==id);
  if(S.rollTables.length===before)return false;
  save();renderTablesPanel();return true}
// Rola na tabela: 1d<maior faixa> e procura a faixa do resultado.
// Lacuna (faixa sem entrada) é anunciada, nunca inventada.
function rollOnTable(id){
  if(!isGM()||viewAsPlayer)return null;
  const t=ensureRollTables().find(x=>x.id===id);
  if(!t)return null;
  const total=rollTableTotal(t);
  const roll=rollDie(total);
  const entry=t.entries.find(e=>roll>=e.min&&roll<=e.max)||null;
  const sec=isSecretRoll();
  const html='🎲 <b>'+esc(t.name)+'</b> (1d'+total+'): rolou '
    +'<b>'+roll+'</b> — '+(entry?esc(entry.text)
      :'<i>sem resultado nesta faixa — lacuna na tabela</i>');
  addChat(($('#chatName')&&$('#chatName').value)||'Mestre',html,
    false,{secret:sec,dice:{rolls:[{sides:total,values:[roll]}],
      total:roll,label:'Tabela: '+t.name}});
  return{table:t,roll,entry,total}}
// Tabelas de exemplo (conteúdo próprio, genérico de fantasia).
const EXAMPLE_TABLES=[
 {name:'Encontros na estrada',entries:[
  'Um mercador ambulante com a carroça quebrada pede ajuda.',
  'Pegadas frescas de lobos cruzam a estrada.',
  'Um mensageiro a cavalo passa em disparada, sem parar.',
  'Ponte de corda sobre um riacho, com pedágio de 1 pc.',
  'Um grupo de peregrinos canta em direção ao templo.',
  'Corvos agitados sobre a mata próxima — algo morreu ali.',
  'Um velho marco de pedra com inscrições desgastadas.',
  'Chuva súbita: abrigo numa gruta rasa a 30 m da estrada.',
  'Um cão perdido segue o grupo, farejando comida.',
  'Ruínas de uma torre de vigia, tomada por hera.',
  'Um bardo oferece notícias da capital em troca de jantar.',
  'Fumaça de acampamento a leste — fogueira recém-apagada.']},
 {name:'Saque curioso',entries:[
  'Um frasco de óleo perfumado (vale 5 po para o comprador certo).',
  'Mapa rasgado de uma região vizinha, com um X suspeito.',
  'Um sino de prata minúsculo, sem badalo.',
  'Três dados de osso viciados.',
  'Uma chave de latão que não abre nada por perto.',
  'Um medalhão com um retrato desbotado.',
  'Um saco de caltrops enferrujados (metade inutilizável).',
  'Uma carta selada, endereçada a um nome desconhecido.',
  'Um dente enorme, de alguma criatura grande.',
  'Um lenço bordado com as iniciais "H.V.".',
  'Um frasco vazio rotulado "antídoto" — cheira a vinagre.',
  'Uma moeda antiga de um reino extinto (vale 10 po).']},
 {name:'Nomes de NPC',entries:[
  'Bram','Selene','Durgan','Mira','Tomas','Avelina','Rurik',
  'Cecília','Otávio','Freya','Baldur','Inês','Corin','Lúcia',
  'Ambrósio','Tessa','Galdino','Rosa','Emílio','Vera']}];
function seedExampleTables(){
  if(!isGM()||viewAsPlayer)return[];
  ensureRollTables();
  const added=[];
  EXAMPLE_TABLES.forEach(def=>{
    if(S.rollTables.some(t=>t.name===def.name))return;
    const t=sanitizeRollTable({id:uid(),name:def.name,
      entries:def.entries.map((text,i)=>({min:i+1,max:i+1,text}))});
    if(t){S.rollTables.push(t);added.push(t)}});
  if(added.length){save();renderTablesPanel()}
  return added}
let editingTableId=null;
function renderTablesPanel(){
  const el=document.getElementById('tablesPanel');
  if(!el)return;
  if(!isGM()){el.innerHTML='';return}
  ensureRollTables();
  const editing=editingTableId
    ?S.rollTables.find(t=>t.id===editingTableId):null;
  if(editingTableId&&!editing)editingTableId=null;
  el.innerHTML='<h3 style="font-size:14px;margin:10px 0 4px">'
    +'🎲 Tabelas aleatórias (só o mestre)</h3>'
    +'<p class="small" style="margin-bottom:6px">Crie tabelas de '
    +'saque, encontros, nomes etc. e role direto no chat. Uma '
    +'entrada por linha; faixa opcional no começo: '
    +'<b>1-3: texto</b>. Com a 🤫 rolagem secreta ligada, o '
    +'resultado só você vê.</p>'
    +(S.rollTables.length?S.rollTables.map(t=>
      '<div class="tbl-row"><span class="tbl-name">🎲 '
      +esc(t.name)+' <span class="small">(1d'+rollTableTotal(t)
      +', '+t.entries.length+' entradas)</span></span>'
      +'<button class="mini" data-tbl-roll="'+t.id
      +'" title="Rolar nesta tabela e postar no chat">🎲 Rolar</button>'
      +'<button class="mini" data-tbl-edit="'+t.id
      +'" title="Editar nome e entradas">✏️</button>'
      +'<button class="mini" data-tbl-del="'+t.id
      +'" title="Apagar esta tabela">🗑️</button></div>').join('')
      :'<p class="small">Nenhuma tabela ainda. Crie abaixo ou '
      +'traga as de exemplo.</p>')
    +'<div class="tbl-form"><label>'+(editing?'Editar tabela'
      :'Nova tabela')+'</label>'
    +'<input id="tblName" placeholder="Nome (ex.: Saque da masmorra)" value="'
      +(editing?esc(editing.name):'')+'">'
    +'<textarea id="tblEntries" rows="7" placeholder="Uma entrada por linha. Ex.:&#10;1-2: Moedas de cobre&#10;3: Uma gema pequena&#10;Uma corda de 15 m">'
      +(editing?esc(editing.entries.map(e=>
        (e.min===e.max?e.min:e.min+'-'+e.max)+': '+e.text)
        .join('\n')):'')
    +'</textarea>'
    +'<div class="row"><button id="tblSave">'
      +(editing?'💾 Salvar tabela':'➕ Criar tabela')+'</button>'
      +(editing?'<button id="tblCancel">Cancelar</button>':'')
      +'<button id="tblSeed" title="Adiciona as tabelas de exemplo: Encontros na estrada, Saque curioso e Nomes de NPC">➕ Exemplos</button>'
    +'</div></div>';
  el.querySelectorAll('[data-tbl-roll]').forEach(b=>
    b.onclick=()=>rollOnTable(b.dataset.tblRoll));
  el.querySelectorAll('[data-tbl-edit]').forEach(b=>
    b.onclick=()=>{editingTableId=b.dataset.tblEdit;
      renderTablesPanel()});
  el.querySelectorAll('[data-tbl-del]').forEach(b=>
    b.onclick=()=>{if(confirm('Apagar a tabela?'))
      deleteRollTable(b.dataset.tblDel)});
  const saveBtn=el.querySelector('#tblSave');
  if(saveBtn)saveBtn.onclick=()=>{
    const name=el.querySelector('#tblName').value;
    const text=el.querySelector('#tblEntries').value;
    if(editingTableId){updateRollTable(editingTableId,name,text);
      editingTableId=null;renderTablesPanel()}
    else createRollTable(name,text)};
  const cancelBtn=el.querySelector('#tblCancel');
  if(cancelBtn)cancelBtn.onclick=()=>{editingTableId=null;
    renderTablesPanel()};
  const seedBtn=el.querySelector('#tblSeed');
  if(seedBtn)seedBtn.onclick=()=>seedExampleTables()}

// ============================================================
// PARTE 3 — PASTAS E BUSCA (cenas, fichas e diário)
// ============================================================
// Pasta = texto livre curto no próprio objeto (sc.folder /
// c.folder). Sem pasta = "" (grupo "Sem pasta").
function folderNameOf(x){
  const f=x&&typeof x.folder==='string'?x.folder:'';
  return f.trim().slice(0,60)}
function setFolderOf(obj,name){
  if(!obj)return'';
  obj.folder=String(name||'').trim().slice(0,60);
  return obj.folder}
function orgFoldersOf(items){
  const set=new Set();
  (items||[]).forEach(x=>{const f=folderNameOf(x);if(f)set.add(f)});
  return[...set].sort((a,b)=>a.localeCompare(b))}
// ----- Cenas -----
let orgSceneQuery='';
function orgSceneGroups(){
  const q=normFxName(orgSceneQuery||'');
  const groups=new Map();
  (S.scenes||[]).forEach((sc,i)=>{
    if(q&&!normFxName(sc.name).includes(q)
      &&!normFxName(folderNameOf(sc)).includes(q))return;
    const f=folderNameOf(sc);
    if(!groups.has(f))groups.set(f,[]);
    groups.get(f).push({sc,i})});
  return[...groups.entries()]
    .sort((a,b)=>a[0].localeCompare(b[0]))
    .map(([folder,items])=>({folder,items}))}
function goToSceneIdx(i){
  if(!isGM()||!S.scenes[i])return;
  S.activeScene=i;selId=null;selectedIds.clear();
  if(typeof closeAutoSheet==='function')closeAutoSheet();
  selWallId=null;wallDraft=null;invalidateVision();
  fittedFor=null;
  save();renderSceneTabs();renderSceneForm();renderEditor();
  fitIfNeeded();draw()}
function renderSceneOrg(){
  const el=document.getElementById('sceneOrgList');
  const sc=(typeof scene==='function')?scene():null;
  const fEl=document.getElementById('sceneFolder');
  if(fEl&&sc&&document.activeElement!==fEl)
    fEl.value=folderNameOf(sc);
  const dl=document.getElementById('sceneFolderList');
  if(dl)dl.innerHTML=orgFoldersOf(S.scenes||[])
    .map(f=>'<option value="'+esc(f)+'">').join('');
  if(!el)return;
  const groups=orgSceneGroups();
  el.innerHTML=groups.length?groups.map(g=>
    '<div class="org-group">📂 '+esc(g.folder||'Sem pasta')
    +'</div>'+g.items.map(({sc:s2,i})=>
      '<button class="org-item'+(i===S.activeScene?' on':'')
      +'" data-scene-i="'+i+'" title="Ir para esta cena">'
      +esc(s2.name)+'</button>').join('')).join('')
    :'<p class="small">🔎 Nenhuma cena bate com a busca.</p>';
  el.querySelectorAll('[data-scene-i]').forEach(b=>
    b.onclick=()=>goToSceneIdx(+b.dataset.sceneI))}
// ----- Fichas -----
let orgCharQuery='';
// Filtra (busca) e agrupa a lista de fichas. Sem busca e sem
// nenhuma pasta, devolve um grupo único sem título — a lista
// fica exatamente como sempre foi.
function orgCharGroups(list){
  const q=normFxName(orgCharQuery||'');
  const filtered=(list||[]).filter(c=>{
    if(!q)return true;
    return normFxName(c.name).includes(q)
      ||normFxName(c.cls||'').includes(q)
      ||normFxName(typeof classesLabel==='function'
        ?classesLabel(c):'').includes(q)
      ||normFxName(folderNameOf(c)).includes(q)});
  if(!filtered.some(c=>folderNameOf(c)))
    return[{folder:null,chars:filtered}];
  const groups=new Map();
  filtered.forEach(c=>{const f=folderNameOf(c);
    if(!groups.has(f))groups.set(f,[]);
    groups.get(f).push(c)});
  return[...groups.entries()]
    .sort((a,b)=>a[0].localeCompare(b[0]))
    .map(([folder,chars])=>({folder,chars}))}
function setCharFolder(c,name){
  if(!isGM()||!c)return'';
  const f=setFolderOf(c,name);save();return f}
// ----- Diário: seções e busca -----
// Seção = linha começando com #, 📁 ou 🌍 (os mundos e as notas
// já usam esses marcos; o mestre pode criar os dele com #).
function journalSectionList(text){
  const out=[];let pos=0;
  String(text||'').split('\n').forEach(line=>{
    const m=line.match(/^\s*(?:#{1,3}\s+|📁\s*|🌍\s*)(.+)$/);
    if(m&&line.trim().length>2)
      out.push({title:m[1].trim().slice(0,80),index:pos});
    pos+=line.length+1});
  return out}
// Ocorrências (só caixa baixa, p/ o índice bater com o texto).
function journalFindAll(text,q){
  const out=[];
  const hay=String(text||'').toLowerCase();
  const needle=String(q||'').toLowerCase();
  if(!needle)return out;
  let i=hay.indexOf(needle);
  while(i>=0&&out.length<500){
    out.push(i);i=hay.indexOf(needle,i+Math.max(1,needle.length))}
  return out}
let journalFindPos=-1,journalFindKey='';
function renderJournalSections(){
  const sel=document.getElementById('journalSections');
  const ta=document.getElementById('journal');
  if(!sel||!ta)return;
  const cur=sel.value;
  const secs=journalSectionList(ta.value);
  sel.innerHTML='<option value="">📑 Seções do diário…</option>'
    +secs.map((s,i)=>'<option value="'+i+'">'
      +esc(s.title)+'</option>').join('');
  if(cur&&secs[+cur])sel.value=cur}
function journalJumpTo(idx,len){
  const ta=document.getElementById('journal');
  if(!ta)return;
  ta.focus();
  ta.setSelectionRange(idx,idx+Math.max(1,len||1));
  const before=ta.value.slice(0,idx).split('\n').length-1;
  let lh=18;
  try{lh=parseFloat(getComputedStyle(ta).lineHeight)||18}
  catch(e){}
  ta.scrollTop=Math.max(0,before*lh-ta.clientHeight/3)}
function journalFindStep(dir){
  const ta=document.getElementById('journal');
  const inp=document.getElementById('journalSearch');
  const count=document.getElementById('journalCount');
  if(!ta||!inp)return null;
  const q=inp.value;
  const hits=journalFindAll(ta.value,q);
  if(!hits.length){
    if(count)count.textContent=q?'0 ocorrências':'';
    journalFindPos=-1;journalFindKey='';
    return null}
  const key=q+'|'+hits.length+'|'+ta.value.length;
  if(key!==journalFindKey){journalFindKey=key;journalFindPos=-1}
  const base=journalFindPos<0?(dir<0?0:-1):journalFindPos;
  journalFindPos=((base+dir)%hits.length+hits.length)
    %hits.length;
  const idx=hits[journalFindPos];
  journalJumpTo(idx,q.length);
  if(count)count.textContent=(journalFindPos+1)+'/'+hits.length
    +' ocorrência(s)';
  return{idx,pos:journalFindPos,total:hits.length}}

// ============================================================
// PARTE 4 — IMPORTAR MAPA .uvtt / .dd2vtt
// ============================================================
// Cor do UVTT: "rrggbb", "#rrggbb" ou "aarrggbb" (alfa primeiro,
// como exporta o DungeonDraft) — fica o rrggbb final.
function uvttColor(v){
  if(typeof v==='number'&&isFinite(v))
    return '#'+('000000'+(v>>>0).toString(16)).slice(-6);
  let h=String(v||'').replace(/[^0-9a-f]/gi,'');
  if(h.length===8)h=h.slice(2);
  if(h.length===6)return '#'+h.toLowerCase();
  return '#fbbf24'}
const UVTT_MAX_WALLS=6000;
// JSON do UVTT -> dados da cena (puro, testável): grade,
// segmentos de parede/porta em QUADRADOS e luzes já no formato
// da Etapa 9 (metros pela grade de 1,5 m da cena importada).
function parseUvttMap(data){
  if(!data||typeof data!=='object')
    throw new Error('arquivo vazio ou inválido');
  const res=(data.resolution&&typeof data.resolution==='object')
    ?data.resolution:{};
  const size=(res.map_size&&typeof res.map_size==='object')
    ?res.map_size:(data.map_size||{});
  const cols=Math.round(+size.x)||0,rows=Math.round(+size.y)||0;
  const ppg=Math.max(10,Math.min(300,
    Math.round(+res.pixels_per_grid)||70));
  if(!(cols>0&&rows>0)||cols>500||rows>500)
    throw new Error('o arquivo não traz um tamanho de mapa '
      +'válido (resolution.map_size)');
  const origin=(res.map_origin&&typeof res.map_origin==='object')
    ?res.map_origin:{x:0,y:0};
  const ox=+origin.x||0,oy=+origin.y||0;
  const walls=[];
  const pushSeg=(x1,y1,x2,y2,type,open)=>{
    if(walls.length>=UVTT_MAX_WALLS)return;
    if(![x1,y1,x2,y2].every(isFinite))return;
    if(Math.hypot(x2-x1,y2-y1)<1e-6)return;
    walls.push({id:uid(),type,x1,y1,x2,y2,open:!!open})};
  const segLines=(arr)=>{
    (Array.isArray(arr)?arr:[]).forEach(line=>{
      if(!Array.isArray(line))return;
      for(let i=0;i+1<line.length;i++){
        const a=line[i],b=line[i+1];
        if(!a||!b)continue;
        pushSeg(+a.x-ox,+a.y-oy,+b.x-ox,+b.y-oy,'wall',false)}})};
  segLines(data.line_of_sight);
  segLines(data.objects_line_of_sight);
  (Array.isArray(data.portals)?data.portals:[]).forEach(p=>{
    if(!p||!Array.isArray(p.bounds)||p.bounds.length<2)return;
    const a=p.bounds[0],b=p.bounds[1];
    if(!a||!b)return;
    pushSeg(+a.x-ox,+a.y-oy,+b.x-ox,+b.y-oy,'door',!p.closed)});
  const mp=1.5;
  const lights=(Array.isArray(data.lights)?data.lights:[])
    .slice(0,STAGE9_LIMITS.lights).map(l=>{
      if(!l||!l.position)return null;
      const range=Math.max(0,+l.range||0);
      const inten=l.intensity==null?0.5
        :Math.max(0,Math.min(1,+l.intensity));
      return sanitizeSceneLight({id:uid(),
        name:'Luz importada',
        x:+l.position.x-ox,y:+l.position.y-oy,
        brightM:+(range*inten*mp).toFixed(1),
        dimM:+(range*(1-inten)*mp).toFixed(1),
        color:uvttColor(l.color),on:true})}).filter(Boolean);
  return{cols,rows,ppg,walls,lights,
    image:typeof data.image==='string'?data.image:''}}
// Cria a cena a partir do JSON já parseado e da imagem já
// processada (ou do data URL cru, se o processamento falhar).
function createSceneFromUvtt(parsed,fileName,imgInfo){
  const scale=imgInfo&&imgInfo.scale?imgInfo.scale:1;
  const grid=Math.max(5,Math.min(300,
    Math.round(parsed.ppg*scale)));
  const name=String(fileName||'Mapa importado')
    .replace(/\.(uvtt|dd2vtt|json)$/i,'').slice(0,80)
    ||'Mapa importado';
  const sc={id:uid(),name,
    img:imgInfo&&imgInfo.dataUrl?imgInfo.dataUrl:'',
    // CORREÇÃO FINAL 3 (item 2): UVTT sem imagem embutida nasce
    // cena EM BRANCO (estado vazio usável), não "carregando".
    blank:!(imgInfo&&imgInfo.dataUrl),
    imgW:imgInfo&&imgInfo.w?imgInfo.w:parsed.cols*parsed.ppg,
    imgH:imgInfo&&imgInfo.h?imgInfo.h:parsed.rows*parsed.ppg,
    grid,gridOn:true,snap:true,metersPer:1.5,fog:{},drawings:[],
    tokens:[],walls:parsed.walls,
    dynamicVision:false,dynamicLight:false,darkness:'clear',
    dimRangeM:18,allowPlayerDoors:true,gmThroughWalls:false,
    wallSnap:true,lights:parsed.lights,mapNotes:[],props:[],
    templates:[],sounds:[],folder:''};
  S.scenes.push(sc);
  if(typeof normalizeWorlds==='function'){
    normalizeWorlds();
    const aw=(typeof activeWorld==='function')?activeWorld():null;
    if(aw&&!aw.sceneIds.includes(sc.id))aw.sceneIds.push(sc.id)}
  S.activeScene=S.scenes.length-1;
  selId=null;selectedIds.clear();selWallId=null;wallDraft=null;
  invalidateVision();fittedFor=null;
  save();renderSceneTabs();renderSceneForm();renderEditor();
  fitIfNeeded();draw();
  addChat('Sistema','📥 Mapa importado: <b>'+esc(sc.name)
    +'</b> — '+parsed.cols+'×'+parsed.rows+' quadrados, '
    +parsed.walls.length+' segmento(s) de parede/porta e '
    +parsed.lights.length+' luz(es).');
  return sc}
async function importUvttFile(file){
  if(!isGM()||viewAsPlayer)return null;
  let data=null;
  try{data=JSON.parse(await file.text())}
  catch(e){showToast('❌ Não consegui ler o arquivo: ele não é '
    +'um .uvtt/.dd2vtt (JSON) válido.');return null}
  let parsed=null;
  try{parsed=parseUvttMap(data)}
  catch(e){showToast('❌ '+e.message);return null}
  let imgInfo={dataUrl:'',w:parsed.cols*parsed.ppg,
    h:parsed.rows*parsed.ppg,scale:1};
  if(parsed.image){
    const raw=parsed.image.replace(
      /^data:image\/[a-zA-Z+.-]+;base64,/,'');
    imgInfo.dataUrl='data:image/png;base64,'+raw;
    try{
      const bin=atob(raw);
      const bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      const imgFile=new File([new Blob([bytes],
        {type:'image/png'})],'mapa-uvtt.png',{type:'image/png'});
      imgInfo=await processMapImageFile(imgFile);
    }catch(e){/* fica o data URL cru com a grade original */}}
  return createSceneFromUvtt(parsed,file.name,imgInfo)}

// ============================================================
// LIGAÇÕES DE UI DA ETAPA 10
// ============================================================
(function bindEtapa10(){
  const cs=document.getElementById('charSearch');
  if(cs)cs.oninput=e=>{orgCharQuery=e.target.value;
    if(typeof renderChars==='function')renderChars()};
  const ss=document.getElementById('sceneSearch');
  if(ss)ss.oninput=e=>{orgSceneQuery=e.target.value;
    renderSceneOrg()};
  const sf=document.getElementById('sceneFolder');
  if(sf)sf.onchange=e=>{
    const sc=(typeof scene==='function')?scene():null;
    if(!sc||!isGM())return;
    setFolderOf(sc,e.target.value);save();renderSceneOrg()};
  const uf=document.getElementById('uvttFile');
  if(uf)uf.onchange=e=>{const f=e.target.files[0];
    e.target.value='';if(f)importUvttFile(f)};
  const js=document.getElementById('journalSearch');
  if(js)js.oninput=()=>{journalFindPos=-1;journalFindKey='';
    const count=document.getElementById('journalCount');
    if(count){const hits=journalFindAll(
      document.getElementById('journal').value,js.value);
      count.textContent=js.value
        ?hits.length+' ocorrência(s)':''}};
  const jp=document.getElementById('journalPrev');
  if(jp)jp.onclick=()=>journalFindStep(-1);
  const jn=document.getElementById('journalNext');
  if(jn)jn.onclick=()=>journalFindStep(1);
  const jg=document.getElementById('journalGo');
  if(jg)jg.onclick=()=>{
    const sel=document.getElementById('journalSections');
    const ta=document.getElementById('journal');
    if(!sel||!ta||sel.value==='')return;
    const sec=journalSectionList(ta.value)[+sel.value];
    if(sec)journalJumpTo(sec.index,sec.title.length)};
  const jt=document.getElementById('journal');
  if(jt)jt.addEventListener('input',()=>renderJournalSections());
  // Abrir a aba Diário renderiza tabelas e seções (o switchTab
  // original continua valendo; isto é um acréscimo).
  if(typeof switchTab==='function'){
    const origSwitchTab=switchTab;
    switchTab=function(name){
      const r=origSwitchTab(name);
      if(name==='journal'){renderTablesPanel();
        renderJournalSections()}
      if(name==='scene')renderSceneOrg();
      return r}}
})();
