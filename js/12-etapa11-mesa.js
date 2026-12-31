/* As Chaves de Cinza — ETAPA 11 (Mesa presencial).
   Script clássico, carregado depois do 11 e antes do boot (08).

   1) MODO TV (📺): a tela vira SÓ O MAPA — sem topo, sem
      ferramentas, sem painel, sem barra de ações. A visão é a
      SOMADA do grupo: os polígonos de visão/luz de TODOS os
      personagens de jogador da cena se unem (ganchos em
      computeVisionPolys/drawVisionOverlay/pointVisibleToViewer
      no js/02, via tvPartyTokens/tvActive) e a memória de
      explorado também é a soma do grupo. A TV roda como VISÃO
      DE JOGADOR (viewAsPlayer no mestre): token oculto, segredo
      e ficha de monstro NÃO aparecem. A câmera SEGUE O TURNO:
      a cada troca, centraliza no token de quem joga
      (tvFollowTurn, vigiado por intervalo e testável direto).
      Sair: botão ✕ no canto ou Esc.
   2) QR CODE DO CONVITE: o QR é do MESMO link de convite que
      já existe (mesmo inviteId, mesma validade — gerar outro
      link invalida este QR junto). O desenho do QR é gerado
      LOCALMENTE (gerador próprio abaixo, ECC M): o link tem o
      código da sala e a config do Firebase, então NADA vai
      para serviço externo de QR.
   3) MODO CONTROLE (🎮, celular): painel de botões grandes
      com o personagem (PV/CA/deslocamento), D-PAD de movimento
      (passa pelo MESMO moveSelectedBy do teclado: colisão,
      medida e sync), ataques e magias (pelos MESMOS
      requestAttack/requestCast da barra de ações), dados
      rápidos (pelo MESMO roll do chat) e encerrar turno.
*/

// ============================================================
// PARTE 1 — GERADOR DE QR CODE (byte mode, ECC M, v1–26)
// Implementação do algoritmo público de QR (estrutura do
// projeto qrcodegen, licença MIT), sem dependências.
// Tabelas ECC M (códigos por bloco / nº de blocos) da
// especificação, conferidas contra as capacidades em bytes
// conhecidas (v1=14, v10=213, v19=624...).
// ============================================================
const QR_M_ECC=[0,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,
  28,28,26,26,26,26,28,28,28,28,27];
const QR_M_BLOCKS=[0,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,
  14,16,17,17,18,20,21,23];
const QR_GF_EXP=[],QR_GF_LOG=[];
(function(){let x=1;
  for(let i=0;i<255;i++){QR_GF_EXP.push(x);QR_GF_LOG[x]=i;
    x<<=1;if(x&0x100)x^=0x11D}
  for(let i=255;i<512;i++)QR_GF_EXP.push(QR_GF_EXP[i-255])})();
function qrGfMul(a,b){
  return a&&b?QR_GF_EXP[QR_GF_LOG[a]+QR_GF_LOG[b]]:0}
function qrRsDivisor(deg){
  const res=new Array(deg).fill(0);res[deg-1]=1;
  let root=1;
  for(let i=0;i<deg;i++){
    for(let j=0;j<res.length;j++){
      res[j]=qrGfMul(res[j],root);
      if(j+1<res.length)res[j]^=res[j+1]}
    root=qrGfMul(root,2)}
  return res}
function qrRsRemainder(data,div){
  const res=new Array(div.length).fill(0);
  for(const b of data){
    const factor=b^res[0];
    res.shift();res.push(0);
    for(let i=0;i<res.length;i++)
      res[i]^=qrGfMul(div[i],factor)}
  return res}
function qrRawModules(ver){
  let r=(16*ver+128)*ver+64;
  if(ver>=2){const na=Math.floor(ver/7)+2;
    r-=(25*na-10)*na-55;
    if(ver>=7)r-=36}
  return r}
function qrDataCodewords(ver){
  return Math.floor(qrRawModules(ver)/8)
    -QR_M_ECC[ver]*QR_M_BLOCKS[ver]}
function qrByteCapacity(ver){
  const cntBits=ver<=9?8:16;
  return Math.floor((qrDataCodewords(ver)*8-4-cntBits)/8)}
function qrUtf8Bytes(text){
  const s=unescape(encodeURIComponent(String(text)));
  const out=[];for(let i=0;i<s.length;i++)out.push(s.charCodeAt(i));
  return out}
function qrAlignPositions(ver){
  if(ver===1)return[];
  if(ver<=6)return[6,ver*4+10];
  const num=Math.floor(ver/7)+2;
  const step=Math.floor((ver*4+num*2+1)/(num*2-2))*2;
  const res=new Array(num);
  res[0]=6;res[num-1]=ver*4+10;
  for(let i=num-2;i>=1;i--)res[i]=res[i+1]-step;
  return res}
function qrFormatBits(mask){
  const data=mask; // ECC M: bits de formato do nível = 00
  let rem=data;
  for(let i=0;i<10;i++)
    rem=(rem<<1)^((rem>>>9)*0x537);
  return ((data<<10)|rem)^0x5412}
function qrVersionBits(ver){
  let rem=ver;
  for(let i=0;i<12;i++)
    rem=(rem<<1)^((rem>>>11)*0x1F25);
  return (ver<<12)|rem}
// Codifica o texto e devolve {size,modules,version,mask} ou
// null se passar da versão 26 (1082 bytes em ECC M).
// opts.mask força a máscara 0–7 (testes); sem ela, escolhe a
// de menor penalidade, como manda a especificação.
function qrEncode(text,opts){
  opts=opts||{};
  const bytes=qrUtf8Bytes(text);
  let ver=0;
  for(let v=1;v<=26;v++)
    if(bytes.length<=qrByteCapacity(v)){ver=v;break}
  if(!ver)return null;
  // --- fluxo de bits dos dados ---
  const bits=[];
  const push=(val,len)=>{
    for(let i=len-1;i>=0;i--)bits.push((val>>>i)&1)};
  push(0x4,4); // modo byte
  push(bytes.length,ver<=9?8:16);
  bytes.forEach(b=>push(b,8));
  const dataCwTotal=qrDataCodewords(ver),capBits=dataCwTotal*8;
  push(0,Math.min(4,capBits-bits.length));
  while(bits.length%8)bits.push(0);
  const dataBytes=[];
  for(let i=0;i<bits.length;i+=8){
    let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];
    dataBytes.push(b)}
  for(let pad=0xEC;dataBytes.length<dataCwTotal;
    pad^=0xEC^0x11)dataBytes.push(pad);
  // --- blocos + Reed-Solomon + intercalação ---
  const ecLen=QR_M_ECC[ver],numBlocks=QR_M_BLOCKS[ver];
  const shortLen=Math.floor(dataBytes.length/numBlocks);
  const numLong=dataBytes.length%numBlocks;
  const divisor=qrRsDivisor(ecLen);
  const blocks=[];let k=0;
  for(let i=0;i<numBlocks;i++){
    const len=shortLen+(i>=numBlocks-numLong?1:0);
    const dat=dataBytes.slice(k,k+len);k+=len;
    blocks.push({dat,ecc:qrRsRemainder(dat,divisor)})}
  const codewords=[];
  const maxDat=Math.max(...blocks.map(b=>b.dat.length));
  for(let i=0;i<maxDat;i++)
    for(const b of blocks)if(i<b.dat.length)codewords.push(b.dat[i]);
  for(let i=0;i<ecLen;i++)
    for(const b of blocks)codewords.push(b.ecc[i]);
  // --- matriz ---
  const size=ver*4+17;
  const mod=[],fn=[];
  for(let i=0;i<size;i++){
    mod.push(new Array(size).fill(false));
    fn.push(new Array(size).fill(false))}
  const setF=(x,y,v)=>{
    if(0<=x&&x<size&&0<=y&&y<size){mod[y][x]=!!v;fn[y][x]=true}};
  for(let i=0;i<size;i++){
    setF(i,6,i%2===0);setF(6,i,i%2===0)}
  const finder=(cx,cy)=>{
    for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
      const d=Math.max(Math.abs(dx),Math.abs(dy));
      setF(cx+dx,cy+dy,d!==2&&d!==4)}};
  finder(3,3);finder(size-4,3);finder(3,size-4);
  const pos=qrAlignPositions(ver);
  pos.forEach((a,ia)=>pos.forEach((b,ib)=>{
    if((ia===0&&ib===0)||(ia===0&&ib===pos.length-1)
      ||(ia===pos.length-1&&ib===0))return;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
      setF(b+dx,a+dy,
        Math.max(Math.abs(dx),Math.abs(dy))!==1)}));
  const drawFormat=mask=>{
    const bitsF=qrFormatBits(mask);
    const bit=(b,i)=>((b>>>i)&1)===1;
    for(let i=0;i<=5;i++)setF(8,i,bit(bitsF,i));
    setF(8,7,bit(bitsF,6));setF(8,8,bit(bitsF,7));
    setF(7,8,bit(bitsF,8));
    for(let i=9;i<15;i++)setF(14-i,8,bit(bitsF,i));
    for(let i=0;i<8;i++)setF(size-1-i,8,bit(bitsF,i));
    for(let i=8;i<15;i++)setF(8,size-15+i,bit(bitsF,i));
    setF(8,size-8,true)};
  drawFormat(0); // reserva as áreas de formato
  if(ver>=7){
    const vb=qrVersionBits(ver);
    for(let i=0;i<18;i++){
      const bit=((vb>>>i)&1)===1;
      setF(size-11+(i%3),Math.floor(i/3),bit);
      setF(Math.floor(i/3),size-11+(i%3),bit)}}
  // --- dados em zigue-zague ---
  const totalBits=codewords.length*8;
  let bi=0;
  for(let right=size-1;right>=1;right-=2){
    if(right===6)right=5;
    for(let vert=0;vert<size;vert++){
      for(let j=0;j<2;j++){
        const x=right-j;
        const upward=((right+1)&2)===0;
        const y=upward?size-1-vert:vert;
        if(!fn[y][x]&&bi<totalBits){
          mod[y][x]=((codewords[bi>>>3]>>>(7-(bi&7)))&1)===1;
          bi++}}}}
  // --- máscara (com penalidade) e formato final ---
  const applyMask=mask=>{
    for(let r=0;r<size;r++)for(let c=0;c<size;c++){
      if(fn[r][c])continue;
      let inv=false;
      switch(mask){
        case 0:inv=(r+c)%2===0;break;
        case 1:inv=r%2===0;break;
        case 2:inv=c%3===0;break;
        case 3:inv=(r+c)%3===0;break;
        case 4:inv=(Math.floor(r/2)+Math.floor(c/3))%2===0;break;
        case 5:inv=(r*c)%2+(r*c)%3===0;break;
        case 6:inv=((r*c)%2+(r*c)%3)%2===0;break;
        case 7:inv=((r+c)%2+(r*c)%3)%2===0;break}
      if(inv)mod[r][c]=!mod[r][c]}};
  const penalty=()=>{
    let pen=0;
    const lineScore=line=>{
      let run=1;
      for(let i=1;i<=line.length;i++){
        if(i<line.length&&line[i]===line[i-1])run++;
        else{
          if(run>=5)pen+=3+(run-5);
          run=1}}
      const s=line.map(v=>v?'1':'0').join('');
      for(let i=0;i+7<=s.length;i++){
        const w=s.substr(i,7);
        if(w==='1011101'){
          const before=i>=4&&s.substr(i-4,4)==='0000';
          const after=i+11<=s.length&&s.substr(i+7,4)==='0000';
          if(before||after)pen+=40}}};
    for(let r=0;r<size;r++)lineScore(mod[r]);
    for(let c=0;c<size;c++)
      lineScore(mod.map(row=>row[c]));
    for(let r=0;r+1<size;r++)for(let c=0;c+1<size;c++){
      const v=mod[r][c];
      if(mod[r][c+1]===v&&mod[r+1][c]===v
        &&mod[r+1][c+1]===v)pen+=3}
    let dark=0;
    mod.forEach(row=>row.forEach(v=>{if(v)dark++}));
    const total=size*size;
    const kk=Math.ceil(Math.abs(dark*20-total*10)/total)-1;
    if(kk>0)pen+=kk*10;
    return pen};
  let mask=opts.mask;
  if(mask===undefined||mask===null){
    let bestPen=Infinity;mask=0;
    for(let mk=0;mk<8;mk++){
      applyMask(mk);drawFormat(mk);
      const p=penalty();
      if(p<bestPen){bestPen=p;mask=mk}
      applyMask(mk)}
    applyMask(mask)}
  else applyMask(mask);
  drawFormat(mask);
  return{size,modules:mod,version:ver,mask}}
// Desenha o QR num canvas com zona de silêncio (4 módulos).
function qrDrawCanvas(canvas,text){
  const qr=qrEncode(text);
  if(!qr)return null;
  const ctx2=canvas.getContext('2d');
  const scale=Math.max(1,
    Math.floor(canvas.width/(qr.size+8)));
  const off=Math.floor((canvas.width-qr.size*scale)/2);
  ctx2.fillStyle='#ffffff';
  ctx2.fillRect(0,0,canvas.width,canvas.height);
  ctx2.fillStyle='#000000';
  for(let r=0;r<qr.size;r++)for(let c=0;c<qr.size;c++)
    if(qr.modules[r][c])
      ctx2.fillRect(off+c*scale,off+r*scale,scale,scale);
  return qr}

// ============================================================
// PARTE 2 — QR DO CONVITE (o mesmo link, a mesma validade)
// ============================================================
// Monta o link EXATAMENTE como o botão "Gerar novo link"
// (js/06): mesmo inviteId e mesmo exp de S.invite. Não gera
// convite novo — se não houver um válido, devolve null.
function inviteLinkBuild(){
  if(!S.invite||!S.invite.id||!FB.config||!FB.room)return null;
  const payload=btoa(encodeURIComponent(JSON.stringify(
    {cfg:FB.config,room:FB.room,
     inviteId:S.invite.id,exp:S.invite.exp})));
  return location.href.split('#')[0]+'#convite='+payload}
function showInviteQr(){
  const box=$('#inviteQrBox'),info=$('#inviteQrInfo'),
    cv=$('#inviteQrCanvas');
  if(!box)return false;
  box.style.display='block';
  const link=inviteLinkBuild();
  if(!link){
    if(cv)cv.style.display='none';
    if(info)info.textContent='⚠️ Gere um link de convite '
      +'primeiro (botão acima) — o QR usa o convite que já '
      +'existe, com a mesma validade.';
    return false}
  if(S.invite.exp&&Date.now()>S.invite.exp){
    if(cv)cv.style.display='none';
    if(info)info.textContent='⏰ O convite atual expirou em '
      +new Date(S.invite.exp).toLocaleString('pt-BR')
      +'. Gere um link novo e mostre o QR de novo.';
    return false}
  const qr=link?qrDrawCanvas(cv,link):null;
  if(!qr){
    if(cv)cv.style.display='none';
    if(info)info.textContent='⚠️ O link ficou grande demais '
      +'para um QR — copie o link de convite e mande direto.';
    return false}
  cv.style.display='inline-block';
  if(info)info.textContent='📷 Aponte a câmera do celular: '
    +'entra direto nesta mesa, como jogador. É o MESMO '
    +'convite do link (válido até '
    +new Date(S.invite.exp).toLocaleString('pt-BR')
    +'); gerar um link novo invalida este QR também.';
  return true}

// ============================================================
// PARTE 3 — MODO TV
// ============================================================
var TV11={active:false,followId:null,timer:0,
  prevViewAsPlayer:false};
function centerCameraOnToken(t){
  const stage=$('#stage');
  if(!stage||!t)return false;
  const r=stage.getBoundingClientRect();
  if(r.width<10||r.height<10)return false;
  const g=scene().grid,c=tokenCenterCells(t);
  cam.x=r.width/2-c.x*g*cam.z;
  cam.y=r.height/2-c.y*g*cam.z;
  camFitted=false;
  draw();
  return true}
function tvFollowTurn(force){
  if(!TV11.active)return false;
  if(!S.combat||!S.combat.active)return false;
  const cur=(typeof currentCombatEntry==='function')
    ?currentCombatEntry():null;
  if(!cur)return false;
  if(!force&&TV11.followId===cur.tokenId)return false;
  const t=scene().tokens.find(x=>x.id===cur.tokenId);
  if(!t)return false;
  TV11.followId=cur.tokenId;
  return centerCameraOnToken(t)}
function setTvMode(on){
  on=!!on;
  if(on===TV11.active){
    if(on)tvFollowTurn(true);
    return TV11.active}
  TV11.active=on;
  document.body.classList.toggle('tv-mode',on);
  const ex=$('#tvExit');
  if(ex)ex.style.display=on?'block':'none';
  const b=$('#btnTv');
  if(b)b.classList.toggle('on',on);
  if(on){
    TV11.prevViewAsPlayer=viewAsPlayer;
    if(isGM()&&!viewAsPlayer)viewAsPlayer=true;
    TV11.followId=null;
    if(typeof hideTokenHud==='function')hideTokenHud();
    clearInterval(TV11.timer);
    TV11.timer=setInterval(()=>tvFollowTurn(false),600);
  }else{
    if(isGM())viewAsPlayer=TV11.prevViewAsPlayer;
    clearInterval(TV11.timer);TV11.timer=0;
    TV11.followId=null}
  if(typeof invalidateVision==='function')invalidateVision();
  if(typeof applyPermissions==='function')applyPermissions();
  if(typeof resize==='function')resize();
  draw();
  return TV11.active}

// ============================================================
// PARTE 4 — MODO CONTROLE (celular)
// ============================================================
var CTRL11={active:false,timer:0};
function controlChar(){
  const t=scene().tokens.find(x=>x.id===selId);
  if(t&&t.charId&&canControl(t))return charOfToken(t);
  if(SESSION&&SESSION.charId)
    return S.chars.find(c=>c.id===SESSION.charId)||null;
  if(t&&t.charId&&isGM())return charOfToken(t);
  return null}
function controlTokenFor(c){
  if(!c)return null;
  return scene().tokens.find(t=>t.charId===c.id&&canControl(t))
    ||scene().tokens.find(t=>t.charId===c.id)||null}
function setControlMode(on){
  on=!!on;
  CTRL11.active=on;
  document.body.classList.toggle('control-mode',on);
  const b=$('#btnControl');
  if(b)b.classList.toggle('on',on);
  const deck=$('#controlDeck');
  if(deck)deck.style.display=on?'block':'none';
  clearInterval(CTRL11.timer);CTRL11.timer=0;
  if(on){
    const c=controlChar(),t=controlTokenFor(c);
    if(t&&selId!==t.id&&canControl(t))selectOnly(t);
    CTRL11.timer=setInterval(()=>{
      if(CTRL11.active)renderControlDeck()},1200);
    renderControlDeck();
    if(typeof resize==='function')resize();
  }else if(typeof resize==='function')resize();
  return CTRL11.active}
function renderControlDeck(){
  const deck=$('#controlDeck');
  if(!deck)return;
  if(!CTRL11.active){deck.style.display='none';return}
  deck.style.display='block';
  const head=$('#cdHead'),act=$('#cdActions'),
    dice=$('#cdDice');
  const c=controlChar();
  if(!c){
    if(head)head.innerHTML='🎮 <b>Controle</b> — toque no seu '
      +'token no mapa para assumir o personagem.';
    if(act)act.innerHTML='';
    if(dice)dice.innerHTML='';
    return}
  const t=controlTokenFor(c);
  const ac=(typeof derivedArmorClass==='function')
    ?derivedArmorClass(c):(c.ac||0);
  const hpMax=(typeof effectiveHpMax==='function')
    ?effectiveHpMax(c):(c.hpMax||0);
  const pct=hpMax>0
    ?Math.max(0,Math.min(100,Math.round(c.hp/hpMax*100))):0;
  const spd=t?(typeof tokenSpeedM==='function'
    ?tokenSpeedM(t):(c.speedM||0)):0;
  const myTurn=t&&S.combat&&S.combat.active
    &&(typeof isTokenTurn==='function'?isTokenTurn(t):false);
  if(head)head.innerHTML=
    `<div class="cd-name">${esc(c.name)}</div>`
    +`<div class="cd-hpbar"><div class="cd-hpfill" `
    +`style="width:${pct}%"></div></div>`
    +`<div class="cd-vitals">❤️ ${c.hp}/${hpMax}`
    +(c.hpTemp?` (+${c.hpTemp} temp)`:'')
    +` · 🛡️ CA ${ac} · 🏃 ${fmtM1(spd)}`
    +(S.combat&&S.combat.active
      ?(myTurn?' · <b>⭐ SEU TURNO</b>':' · ⏳ aguardando')
      :'')
    +`</div>`;
  let html='';
  if(c.attacks&&c.attacks.length){
    html+='<div class="cd-sec">⚔️ Ataques</div>';
    html+=c.attacks.map(a=>
      `<button class="cd-atk" data-cd-attack="${a.id}">`
      +`⚔️ ${esc(a.name)} <span class="small">${fmtMod(a.bonus)}`
      +` · ${esc(a.dmgFormula)}</span></button>`).join('')}
  if(c.spells&&c.spells.length){
    html+='<div class="cd-sec">✨ Magias</div>';
    html+=c.spells.map(sp=>
      `<button class="cd-atk" data-cd-spell="${sp.id}">`
      +`✨ ${esc(sp.name)} <span class="small">`
      +`${sp.level===0?'truque':'nv '+sp.level}</span></button>`
      ).join('')}
  if(myTurn)
    html+='<button class="cd-atk cd-end" id="cdEndTurn">'
      +'⏭ Encerrar meu turno</button>';
  if(act){
    act.innerHTML=html;
    act.querySelectorAll('[data-cd-attack]').forEach(b=>
      b.onclick=e=>{
        if(t&&selId!==t.id)selectOnly(t);
        requestAttack(c,b.dataset.cdAttack,e,{});
        renderControlDeck()});
    act.querySelectorAll('[data-cd-spell]').forEach(b=>
      b.onclick=e=>{
        if(t&&selId!==t.id)selectOnly(t);
        requestCast(c,b.dataset.cdSpell,e,{});
        renderControlDeck()});
    const end=act.querySelector('#cdEndTurn');
    if(end)end.onclick=()=>{
      if(isGM()){advanceTurn()}
      else if(typeof syncPlayerAction==='function'){
        syncPlayerAction({type:'endTurn',tokenId:t.id});
        showToast('⏭ Turno encerrado — passando…')}
      renderControlDeck()}}
  if(dice&&!dice.dataset.built){
    dice.dataset.built='1';
    dice.innerHTML='<span class="cd-sec">🎲 Dados</span>'
      +[4,6,8,10,12,20,100].map(d=>
        `<button data-cd-dice="${d}">d${d}</button>`).join('');
    dice.querySelectorAll('[data-cd-dice]').forEach(b=>
      b.onclick=()=>{roll(+b.dataset.cdDice)})}
  const ctr=$('#cdCenter');
  if(ctr)ctr.onclick=()=>{
    if(!t)return;
    if(selId!==t.id)selectOnly(t);
    centerCameraOnToken(t);renderControlDeck()}}
function padMove(dx,dy){
  const c=controlChar(),t=controlTokenFor(c);
  if(!t||!canControl(t))return false;
  if(selId!==t.id)selectOnly(t);
  const moved=moveSelectedBy(dx,dy,{});
  draw();renderControlDeck();
  return moved}

// ============================================================
// LIGAÇÃO DOS BOTÕES
// ============================================================
(function(){
  const bTv=$('#btnTv');
  if(bTv)bTv.onclick=()=>setTvMode(!TV11.active);
  const ex=$('#tvExit');
  if(ex)ex.onclick=()=>setTvMode(false);
  const bCt=$('#btnControl');
  if(bCt)bCt.onclick=()=>setControlMode(!CTRL11.active);
  const bQr=$('#mpInviteQr');
  if(bQr)bQr.onclick=()=>showInviteQr();
  $$('#cdPad [data-pad]').forEach(b=>
    b.onclick=()=>{
      const[dx,dy]=b.dataset.pad.split(',').map(Number);
      padMove(dx,dy)});
  addEventListener('keydown',e=>{
    if(TV11.active&&e.key==='Escape')setTvMode(false)});
})();
