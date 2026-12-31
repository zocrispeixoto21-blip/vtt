/* As Chaves de Cinza — Mapa/canvas, visão, interação, cenas, editor, macros e abas.
   Script clássico (sem módulos) p/ funcionar via file://; carregado
   na ordem pelo index.html. Não mude a ordem sem testar. */
// ---------- Canvas ----------
const cv=$('#cv'),ctx=cv.getContext('2d');
let cam={x:0,y:0,z:1},tool='select',selId=null,spaceDown=false,hoverId=null,viewAsPlayer=false;
let selectedIds=new Set(),selectionBox=null;
let autoSheetCharId=null; // ficha aberta pelo clique simples (p/ trocar/fechar)
const CONDITIONS=CONDITION_DEFS.map(c=>[c[0],c[1],c[2]]);
let pings=[],animRunning=false,fxEvents=[];
// Acerto corpo a corpo/distância: tremida + flash no token atingido.
const tokenHitFx=new Map(); // tokenId -> {start,crit}
let barAnimActive=false;
// Animação de andar: fila de segmentos visuais por token (quadrado a
// quadrado no arrasto e no WASD/setas). A posição lógica (t.x/t.y) muda
// na hora — regra/orçamento não esperam a animação; o desenho persegue.
const tokenAnims=new Map(); // id -> [{fx,fy,tx,ty,start,dur}]
const barShown=new Map(); // tokenId -> fração de PV exibida (animada)
const isPlayerView=()=>!isGM()||viewAsPlayer;
function animLoop(){if(animRunning)return;animRunning=true;
  const step=()=>{const now=performance.now();
    pings=pings.filter(pg=>now-pg.t<2200);
    fxEvents=fxEvents.filter(f=>now-f.start<(f.dur||900)+(f.delay||0));
    for(const[id,hf]of tokenHitFx)
      if(now-hf.start>700)tokenHitFx.delete(id);
    for(const[id,segs]of tokenAnims){
      while(segs.length&&now>=segs[0].start+segs[0].dur)segs.shift();
      if(!segs.length)tokenAnims.delete(id)}
    barAnimActive=false;
    draw();
    if(pings.length||tokenAnims.size||fxEvents.length
       ||tokenHitFx.size||barAnimActive)
      requestAnimationFrame(step);else animRunning=false};
  requestAnimationFrame(step)}
function addPing(x,y,color){pings.push({x,y,t:performance.now(),color:color||'#22d3ee'});animLoop()}
// === EFEITOS VISUAIS DE MAGIA (canvas, coordenadas do mundo) ===
let fxEnabled=true;try{fxEnabled=localStorage.getItem('vtt-efeitos')!=='0'}catch(e){}
const FX_COLORS={'fogo':'#f97316','elétrico':'#facc15','gélido':'#7dd3fc','ácido':'#84cc16',
 'veneno':'#22c55e','necrótico':'#a78bfa','radiante':'#fde68a','psíquico':'#f472b6',
 'força':'#c084fc','trovejante':'#93c5fd','concussão':'#e2e8f0','cortante':'#e2e8f0',
 'perfurante':'#e2e8f0'};
function fxColorFor(spell){return FX_COLORS[spell.dmgType]||'#22d3ee'}
function spawnFxEvents(events,opts){opts=opts||{};
  if(!Array.isArray(events)||!events.length)return;
  const now=performance.now();
  const clean=events.slice(0,24).map(e=>({kind:String(e.kind||'ring'),
    x1:+e.x1||0,y1:+e.y1||0,x2:+e.x2||0,y2:+e.y2||0,
    rM:Math.max(0,Math.min(60,+e.rM||0)),angle:+e.angle||0,
    color:/^#[0-9a-f]{6}$/i.test(e.color||'')?e.color:'#22d3ee',
    delay:Math.max(0,Math.min(900,+e.delay||0)),
    dur:Math.max(300,Math.min(1600,+e.dur||900)),
    tokenId:typeof e.tokenId==='string'?e.tokenId:'',
    crit:!!e.crit,
    seed:Math.floor(Math.random()*1e9),start:now}));
  clean.forEach(f=>{if(f.kind==='hitmark'&&f.tokenId)
    tokenHitFx.set(f.tokenId,{start:now,crit:f.crit})});
  if(fxEnabled){fxEvents.push(...clean);animLoop();draw()}
  if(opts.broadcast){
    if(isGM()&&typeof fbSendFx==='function')fbSendFx(clean);
    else if(!isGM()&&typeof syncPlayerAction==='function')
      syncPlayerAction({type:'fx',sceneId:scene().id,
        events:clean.map(({start,seed,...rest})=>rest)})}}
function emitSpellFx(c,spell,ctx){
  const sc=scene(),g=sc.grid,mp=sc.metersPer||1.5;
  const atk=ctx.info&&ctx.info.attackerToken||findCharToken(c);
  const ctr=t=>{const cc=tokenCenterCells(t);return{x:cc.x*g,y:cc.y*g}};
  const from=atk?ctr(atk):{x:0,y:0},color=fxColorFor(spell),events=[];
  const tokById=id=>sc.tokens.find(t=>t.id===id);
  if(ctx.isMissiles){ctx.missilePicks.forEach((id,i)=>{const t=tokById(id);
      if(t){const to=ctr(t);events.push({kind:'projectile',x1:from.x,y1:from.y,
        x2:to.x,y2:to.y,color:'#c084fc',delay:i*110,dur:620})}})}
  else if(ctx.isArea&&ctx.opts.areaCenter){
    const ac=ctx.opts.areaCenter;
    if(spell.areaType==='linha')events.push({kind:spell.dmgType==='elétrico'?'lightning':'beam',
      x1:from.x,y1:from.y,x2:from.x+Math.cos(ctx.opts.areaAngle||0)*spell.areaSizeM/mp*g,
      y2:from.y+Math.sin(ctx.opts.areaAngle||0)*spell.areaSizeM/mp*g,color,dur:750});
    else if(spell.areaType==='cone')events.push({kind:'cone',x1:from.x,y1:from.y,
      rM:spell.areaSizeM,angle:ctx.opts.areaAngle||0,color,dur:800});
    else events.push({kind:spell.dmgType==='fogo'?'explosion':'ring',
      x1:ac.x,y1:ac.y,rM:spell.areaSizeM,color,dur:1050})}
  else if(ctx.isMulti){ctx.multiPicks.forEach((id,i)=>{const t=tokById(id);
      if(t){const to=ctr(t);events.push({kind:spell.effect==='cura'?'heal':'ring',
        x1:to.x,y1:to.y,rM:1.2,color:spell.effect==='cura'?'#4ade80':'#fbbf24',
        delay:i*90,dur:950})}})}
  else{const tgt=ctx.info&&ctx.info.targetToken;
    const to=tgt?ctr(tgt):from;
    if(spell.effect==='cura')events.push({kind:'heal',x1:to.x,y1:to.y,rM:1.2,
      color:'#4ade80',dur:1050});
    else if(spell.effect==='ataque')events.push({kind:/raio|rajada/i.test(spell.name)
      ?'beam':'projectile',x1:from.x,y1:from.y,x2:to.x,y2:to.y,color,dur:650});
    else if(spell.effect==='resistencia'||spell.effect==='dano')
      events.push({kind:'projectile',x1:from.x,y1:from.y,x2:to.x,y2:to.y,color,dur:650});
    else events.push({kind:'ring',x1:to.x,y1:to.y,rM:1.2,
      color:spell.name==='Bênção'?'#fbbf24':color,dur:950})}
  spawnFxEvents(events,{broadcast:true})}
// === ANIMAÇÃO DE ATAQUE POR TIPO DE ARMA ===
// Cada tipo de arma/ataque tem um gesto próprio no canvas; ao
// acertar, o ALVO treme, ganha o corte/flash (hitmark) e a barra
// de PV encolhe animada (barShown em draw()). Tudo viaja pelo canal
// de efeitos (efeitos/$efeito) — nenhum dado novo é exposto.
function weaponFxKind(atk){
  const n=normFxName(atk&&atk.name||''),t=normFxName(atk&&atk.dmgType||'');
  if(/sopro/.test(n))return 'breath';
  if(/arco|besta|funda|pistola|pedra/.test(n))return 'arrow';
  if(/machado/.test(n))return 'axe';
  if(/garra/.test(n))return 'claw';
  if(/mordida|presas|dreno de vida|extrair cerebro/.test(n))return 'bite';
  if(/espada|cimitarra|rapieira|glaive|chicote|correntes|cauda|tentaculo/.test(n))return 'slash';
  if(/adaga|lanca|azagaia|garfo|ferrao|espinho|bico|pinca|proboscide|rede/.test(n))return 'pierce';
  if(/maca|martelo|clava|bordao|cajado|pancada|punho|cascos|pisotear|escudo|toque/.test(n))return 'blunt';
  if(t==='cortante')return 'slash';
  if(t==='perfurante')return 'pierce';
  if(t==='contundente')return 'blunt';
  return 'projectile'}
function emitAttackFx(c,atk,ctxFx){
  const sc=scene(),g=sc.grid;
  const info=ctxFx.info||{};
  const atkTok=info.attackerToken||findCharToken(c);
  const tgt=info.targetToken;
  if(!atkTok||!tgt)return;
  const ctr=t=>{const cc=tokenCenterCells(t);return{x:cc.x*g,y:cc.y*g}};
  const from=ctr(atkTok),to=ctr(tgt);
  const kind=weaponFxKind(atk);
  const color=FX_COLORS[normFxName(atk.dmgType||'')]||'#e2e8f0';
  const ranged=(info.distanceM||0)>1.5+1e-9;
  const events=[];
  if(kind==='breath')events.push({kind:'breath',x1:from.x,y1:from.y,
    x2:to.x,y2:to.y,rM:Math.max(3,info.distanceM||3),color,dur:900});
  else if(ranged||kind==='arrow')events.push({kind:'arrow',
    x1:from.x,y1:from.y,x2:to.x,y2:to.y,color:'#fbbf24',dur:520});
  else if(kind==='projectile')events.push({kind:'projectile',
    x1:from.x,y1:from.y,x2:to.x,y2:to.y,color,dur:600});
  else events.push({kind,x1:from.x,y1:from.y,x2:to.x,y2:to.y,
    color:kind==='blunt'?'#e2e8f0':color,dur:650});
  if(ctxFx.hit)events.push({kind:'hitmark',x1:to.x,y1:to.y,
    x2:to.x,y2:to.y,color:ctxFx.crit?'#facc15':'#ef4444',
    tokenId:tgt.id,crit:!!ctxFx.crit,dur:700});
  spawnFxEvents(events,{broadcast:true})}
function drawFx(sc,g){
  if(!fxEnabled||!fxEvents.length)return;
  const now=performance.now(),mp=sc.metersPer||1.5;
  const rnd=(seed,i)=>{const x=Math.sin(seed+i*127.1)*43758.5453;return x-Math.floor(x)};
  for(const f of fxEvents){const t=(now-f.start-(f.delay||0))/(f.dur||900);
    if(t<0||t>1)continue;
    ctx.save();ctx.globalCompositeOperation='lighter';
    const fade=1-t;
    if(f.kind==='projectile'||f.kind==='beam'||f.kind==='lightning'){
      const k=f.kind==='projectile'?Math.min(1,t*1.25):1;
      const hx=f.x1+(f.x2-f.x1)*k,hy=f.y1+(f.y2-f.y1)*k;
      ctx.strokeStyle=f.color;ctx.shadowColor=f.color;ctx.shadowBlur=14/cam.z;
      ctx.lineCap='round';
      if(f.kind==='lightning'){ctx.lineWidth=4.5/cam.z;ctx.globalAlpha=fade;
        ctx.beginPath();ctx.moveTo(f.x1,f.y1);
        const seg=9,dx=f.x2-f.x1,dy=f.y2-f.y1,len=Math.hypot(dx,dy)||1;
        for(let i=1;i<seg;i++){const u=i/seg,off=(rnd(f.seed,i)-.5)*g*.55;
          ctx.lineTo(f.x1+dx*u-dy/len*off,f.y1+dy*u+dx/len*off)}
        ctx.lineTo(f.x2,f.y2);ctx.stroke();
        ctx.strokeStyle='#fff';ctx.lineWidth=1.6/cam.z;ctx.stroke()}
      else if(f.kind==='beam'){ctx.lineWidth=5/cam.z;ctx.globalAlpha=fade;
        ctx.beginPath();ctx.moveTo(f.x1,f.y1);ctx.lineTo(f.x2,f.y2);ctx.stroke();
        ctx.strokeStyle='#fff';ctx.lineWidth=1.8/cam.z;ctx.stroke()}
      else{const tx=f.x1+(f.x2-f.x1)*Math.max(0,k-.22),
          ty=f.y1+(f.y2-f.y1)*Math.max(0,k-.22);
        const grad=ctx.createLinearGradient(tx,ty,hx,hy);
        grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,f.color);
        ctx.strokeStyle=grad;ctx.lineWidth=6/cam.z;ctx.globalAlpha=.95;
        ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(hx,hy);ctx.stroke();
        ctx.fillStyle='#fff';ctx.beginPath();
        ctx.arc(hx,hy,6/cam.z+2,0,7);ctx.fill();
        ctx.fillStyle=f.color;ctx.globalAlpha=.55;ctx.beginPath();
        ctx.arc(hx,hy,13/cam.z+3,0,7);ctx.fill();
        if(k>=1){ctx.globalAlpha=fade;ctx.strokeStyle=f.color;
          ctx.lineWidth=3/cam.z;ctx.beginPath();
          ctx.arc(f.x2,f.y2,(8+t*g*.55)/cam.z*.6+t*g*.4,0,7);ctx.stroke()}}}
    else if(f.kind==='explosion'){const R=f.rM/mp*g*(0.25+0.75*Math.min(1,t*1.6));
      const grad=ctx.createRadialGradient(f.x1,f.y1,0,f.x1,f.y1,R);
      grad.addColorStop(0,'rgba(255,255,220,'+(0.95*fade)+')');
      grad.addColorStop(.45,f.color);grad.addColorStop(1,'rgba(0,0,0,0)');
      ctx.globalAlpha=.9;ctx.fillStyle=grad;ctx.beginPath();
      ctx.arc(f.x1,f.y1,R,0,7);ctx.fill();
      ctx.fillStyle='#fdba74';
      for(let i=0;i<26;i++){const a=rnd(f.seed,i)*Math.PI*2,
          d=R*(0.35+rnd(f.seed,i+40)*0.85)*Math.min(1,t*1.8);
        ctx.globalAlpha=fade*(0.5+rnd(f.seed,i+80)*0.5);ctx.beginPath();
        ctx.arc(f.x1+Math.cos(a)*d,f.y1+Math.sin(a)*d-t*g*.25,
          (2.5+rnd(f.seed,i+9)*4)/cam.z+1,0,7);ctx.fill()}}
    else if(f.kind==='cone'){const R=f.rM/mp*g*Math.min(1,t*2.2);
      const grad=ctx.createRadialGradient(f.x1,f.y1,0,f.x1,f.y1,R);
      grad.addColorStop(0,f.color);grad.addColorStop(1,'rgba(0,0,0,0)');
      ctx.globalAlpha=.75*fade+.2;ctx.fillStyle=grad;ctx.beginPath();
      ctx.moveTo(f.x1,f.y1);
      ctx.arc(f.x1,f.y1,R,f.angle-.46,f.angle+.46);ctx.closePath();ctx.fill()}
    else if(f.kind==='heal'){ctx.strokeStyle='#4ade80';ctx.shadowColor='#4ade80';
      ctx.shadowBlur=12/cam.z;ctx.globalAlpha=fade;ctx.lineWidth=3.5/cam.z;
      ctx.beginPath();ctx.arc(f.x1,f.y1,g*.42*(0.6+t*0.7),0,7);ctx.stroke();
      ctx.fillStyle='#bbf7d0';
      for(let i=0;i<16;i++){const a=rnd(f.seed,i)*Math.PI*2,
          d=g*(0.14+rnd(f.seed,i+30)*0.34);
        ctx.globalAlpha=fade;ctx.beginPath();
        ctx.arc(f.x1+Math.cos(a)*d,f.y1+Math.sin(a)*d*.5-t*g*1.15,
          3/cam.z+1,0,7);ctx.fill()}}
    else if(f.kind==='arrow'){
      const k=Math.min(1,t*1.3),hx=f.x1+(f.x2-f.x1)*k,hy=f.y1+(f.y2-f.y1)*k;
      const ang=Math.atan2(f.y2-f.y1,f.x2-f.x1);
      const bx=hx-Math.cos(ang)*g*.5,by=hy-Math.sin(ang)*g*.5;
      ctx.strokeStyle='#d6a05a';ctx.lineWidth=3/cam.z;ctx.globalAlpha=.95;
      ctx.shadowColor='#000';ctx.shadowBlur=3;
      ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(hx,hy);ctx.stroke();
      ctx.fillStyle='#f8fafc';ctx.beginPath();
      ctx.moveTo(hx+Math.cos(ang)*g*.14,hy+Math.sin(ang)*g*.14);
      ctx.lineTo(hx+Math.cos(ang+2.6)*g*.2,hy+Math.sin(ang+2.6)*g*.2);
      ctx.lineTo(hx+Math.cos(ang-2.6)*g*.2,hy+Math.sin(ang-2.6)*g*.2);
      ctx.closePath();ctx.fill();
      if(k>=1){ctx.strokeStyle=f.color;ctx.globalAlpha=fade;
        ctx.lineWidth=3/cam.z;ctx.beginPath();
        ctx.arc(f.x2,f.y2,g*.3*t+4,0,7);ctx.stroke()}}
    else if(f.kind==='slash'||f.kind==='axe'||f.kind==='claw'){
      const cxp=f.x2,cyp=f.y2,R=g*.62;
      const baseA=rnd(f.seed,3)*Math.PI*2;
      const sweep=(f.kind==='axe'?2.2:1.5)*(t<.5?t*2:1);
      const lines=f.kind==='claw'?3:1;
      ctx.lineCap='round';
      for(let li=0;li<lines;li++){
        const off=li*(g*.16)-(lines-1)*(g*.08);
        const a0=baseA-sweep/2+off*.4;
        ctx.strokeStyle=li?'#fff':f.color;
        ctx.shadowColor=f.color;ctx.shadowBlur=10/cam.z;
        ctx.globalAlpha=fade*(li?.7:1);
        ctx.lineWidth=(f.kind==='axe'?7:4.5)/cam.z;
        ctx.beginPath();
        ctx.arc(cxp+off,cyp+off*.4,R,a0,a0+sweep);ctx.stroke()}
      if(f.kind==='axe'&&t>.55){ctx.fillStyle='#fde68a';
        for(let i=0;i<8;i++){const a=rnd(f.seed,i)*Math.PI*2;
          ctx.globalAlpha=fade;ctx.beginPath();
          ctx.arc(cxp+Math.cos(a)*R*.6*(t-.4),cyp+Math.sin(a)*R*.6*(t-.4),
            2.4/cam.z+1,0,7);ctx.fill()}}}
    else if(f.kind==='pierce'){
      const k=Math.min(1,t*1.6);
      const ang=Math.atan2(f.y2-f.y1,f.x2-f.x1);
      const ex=f.x2+Math.cos(ang)*g*.25*k,ey=f.y2+Math.sin(ang)*g*.25*k;
      const sx2=ex-Math.cos(ang)*g*1.1,sy2=ey-Math.sin(ang)*g*1.1;
      ctx.strokeStyle=f.color;ctx.shadowColor=f.color;ctx.shadowBlur=9/cam.z;
      ctx.lineCap='round';ctx.globalAlpha=.95;
      ctx.lineWidth=4.5/cam.z;
      ctx.beginPath();ctx.moveTo(sx2,sy2);ctx.lineTo(ex,ey);ctx.stroke();
      ctx.strokeStyle='#fff';ctx.lineWidth=1.8/cam.z;ctx.stroke();
      ctx.fillStyle='#fff';ctx.globalAlpha=fade;ctx.beginPath();
      ctx.arc(f.x2,f.y2,5/cam.z+2,0,7);ctx.fill()}
    else if(f.kind==='blunt'){
      const R=g*(.25+.75*t);
      ctx.strokeStyle=f.color;ctx.shadowColor=f.color;ctx.shadowBlur=10/cam.z;
      ctx.globalAlpha=fade;ctx.lineWidth=5/cam.z;
      ctx.beginPath();ctx.arc(f.x2,f.y2,R,0,7);ctx.stroke();
      ctx.fillStyle='#fef08a';
      for(let i=0;i<6;i++){const a=i*Math.PI/3+t*1.2;
        ctx.globalAlpha=fade;ctx.beginPath();
        ctx.arc(f.x2+Math.cos(a)*R*.95,f.y2+Math.sin(a)*R*.95,
          3/cam.z+1,0,7);ctx.fill()}}
    else if(f.kind==='bite'){
      const R=g*.55,gap=(1-Math.min(1,t*1.8))*.9+.12;
      ctx.strokeStyle=f.color;ctx.shadowColor=f.color;ctx.shadowBlur=9/cam.z;
      ctx.lineCap='round';ctx.globalAlpha=.95;ctx.lineWidth=5/cam.z;
      ctx.beginPath();ctx.arc(f.x2,f.y2,R,-Math.PI/2-gap,-Math.PI/2+gap);ctx.stroke();
      ctx.beginPath();ctx.arc(f.x2,f.y2,R,Math.PI/2-gap,Math.PI/2+gap);ctx.stroke();
      ctx.fillStyle='#fff';
      for(let i=-1;i<=1;i++){const a=-Math.PI/2+i*.5;
        ctx.beginPath();
        ctx.moveTo(f.x2+Math.cos(a)*R,f.y2+Math.sin(a)*R);
        ctx.lineTo(f.x2+Math.cos(a)*R*.72,f.y2+Math.sin(a)*R*.72);
        ctx.lineTo(f.x2+Math.cos(a+.18)*R,f.y2+Math.sin(a+.18)*R);
        ctx.closePath();ctx.fill()}}
    else if(f.kind==='breath'){
      const ang=Math.atan2(f.y2-f.y1,f.x2-f.x1);
      const R=Math.max(g,Math.hypot(f.x2-f.x1,f.y2-f.y1))*Math.min(1,t*2);
      const grad=ctx.createRadialGradient(f.x1,f.y1,0,f.x1,f.y1,R);
      grad.addColorStop(0,f.color);grad.addColorStop(1,'rgba(0,0,0,0)');
      ctx.globalAlpha=.8*fade+.15;ctx.fillStyle=grad;ctx.beginPath();
      ctx.moveTo(f.x1,f.y1);
      ctx.arc(f.x1,f.y1,R,ang-.42,ang+.42);ctx.closePath();ctx.fill()}
    else if(f.kind==='hitmark'){
      ctx.strokeStyle=f.color;ctx.shadowColor=f.color;ctx.shadowBlur=12/cam.z;
      ctx.lineCap='round';ctx.globalAlpha=Math.min(1,fade*1.4);
      ctx.lineWidth=(f.crit?6:4.5)/cam.z;
      const R=g*.42*(0.7+0.3*t);
      ctx.beginPath();
      ctx.moveTo(f.x2-R,f.y2-R*.7);ctx.lineTo(f.x2+R,f.y2+R*.7);
      ctx.moveTo(f.x2+R*.4,f.y2-R);ctx.lineTo(f.x2-R*.3,f.y2+R*.5);
      ctx.stroke();
      if(f.crit){ctx.strokeStyle='#fef08a';ctx.lineWidth=2/cam.z;
        ctx.beginPath();ctx.arc(f.x2,f.y2,R*1.5,0,7);ctx.stroke()}}
    else{ctx.strokeStyle=f.color;ctx.shadowColor=f.color;ctx.shadowBlur=12/cam.z;
      ctx.globalAlpha=fade;ctx.lineWidth=4/cam.z;ctx.beginPath();
      ctx.arc(f.x1,f.y1,(f.rM/mp*g)*(0.25+0.85*t),0,7);ctx.stroke();
      ctx.globalAlpha=fade*.55;ctx.beginPath();
      ctx.arc(f.x1,f.y1,(f.rM/mp*g)*(0.15+0.6*t),0,7);ctx.stroke();
      ctx.fillStyle=f.color;
      for(let i=0;i<12;i++){const a=rnd(f.seed,i)*Math.PI*2+t*2.2,
          d=(f.rM/mp*g)*(0.3+0.6*t);
        ctx.globalAlpha=fade;ctx.beginPath();
        ctx.arc(f.x1+Math.cos(a)*d,f.y1+Math.sin(a)*d,2.6/cam.z+1,0,7);ctx.fill()}}
    ctx.restore()}}
function tokenVisualPosAt(t,now){
  const segs=tokenAnims.get(t.id);
  if(!segs||!segs.length)return{x:t.x,y:t.y};
  const seg=segs.find(sg=>now<sg.start+sg.dur)||segs[segs.length-1];
  if(now<=seg.start)return{x:seg.fx,y:seg.fy};
  const k=Math.min(1,(now-seg.start)/Math.max(1,seg.dur));
  const e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2; // ease-in-out
  return{x:seg.fx+(seg.tx-seg.fx)*e,y:seg.fy+(seg.ty-seg.fy)*e}}
function animateToken(t,fx,fy){
  const now=performance.now();
  let segs=tokenAnims.get(t.id);
  if(!segs){segs=[];tokenAnims.set(t.id,segs)}
  // Segmento que ainda não começou (arrasto rápido): só troca o destino,
  // sem enfileirar atraso. Segmento andando: enfileira o próximo quadrado.
  const pending=segs.find(sg=>sg.start>now);
  if(pending){pending.tx=t.x;pending.ty=t.y;
    pending.dur=Math.max(70,Math.min(450,
      Math.hypot(pending.tx-pending.fx,pending.ty-pending.fy)*150));
    animLoop();return}
  const from=segs.length?{x:segs[segs.length-1].tx,y:segs[segs.length-1].ty}
    :tokenVisualPosAt(t,now);
  const startX=segs.length?from.x:(fx===undefined?from.x:fx);
  const startY=segs.length?from.y:(fy===undefined?from.y:fy);
  // Se já está visualmente no destino, não anima.
  if(!segs.length&&Math.hypot(t.x-startX,t.y-startY)<1e-9){
    tokenAnims.delete(t.id);return}
  const distCells=Math.hypot(t.x-startX,t.y-startY);
  let dur=Math.max(90,Math.min(600,distCells*150));
  if(segs.length>=3)dur*=0.55; // fila longa (WASD segurado): acelera
  const start=segs.length
    ?segs[segs.length-1].start+segs[segs.length-1].dur:now;
  segs.push({fx:startX,fy:startY,tx:t.x,ty:t.y,start,dur});
  animLoop()}
let imgCache={};
function getImg(src){if(!imgCache[src]){const i=new Image();
  i.onload=()=>{ // imagem da cena chegou: enquadrar com a dimensão real
    if(src===scene().img&&(fittedFor!==scene().id||camFitted)){
      fittedFor=null;fitIfNeeded()}
    draw()};
  // CORREÇÃO FINAL 3 (item 2): sem onerror, uma imagem quebrada
  // (link morto, arquivo corrompido, referência "idb:" não
  // resolvida neste navegador) nunca disparava nada e a cena
  // ficava em "Carregando mapa…" PARA SEMPRE.
  i.onerror=()=>{i._vttErr=true;draw()};
  i.src=src;imgCache[src]=i}return imgCache[src]}
// Estado REAL do fundo da cena: 'none' (sem imagem — estado
// vazio imediato, nada de "carregando"), 'loading', 'ok', 'error'.
function sceneImgState(sc){
  if(!sc||sc.proc||!sc.img)return 'none';
  const im=getImg(sc.img);
  if(im._vttErr)return 'error';
  if(im.complete&&im.naturalWidth>0)return 'ok';
  if(im.complete&&im.naturalWidth===0)return 'error'; // falhou (cache)
  return 'loading'}
function sceneBgMessage(sc){
  const st=sceneImgState(sc);
  if(st==='error')
    return '⚠️ A imagem desta cena não carregou — envie outra em Fundo (topo) ou gere um mapa em Cena → 🎲 Gerar mapa';
  if(st==='loading')return 'Carregando mapa…';
  return 'Cena sem mapa — envie uma imagem em Fundo (topo), desenhe ou gere um em Cena → 🎲 Gerar mapa'}
let fittedFor=null,camFitted=false;
let cvCssW=0,cvCssH=0,cvScale=1,resizeQueued=false;
// Dimensão confiável da cena: mapa gerado, imgW/imgH salvos ou imagem já
// carregada. Sem isso NÃO enquadrar: o fallback 1400x900 de sceneDims()
// fazia o fit nascer errado (mapa maior/deslocado) e o fittedFor travava
// o reenquadramento quando a imagem real carregava.
function reliableSceneDims(sc){
  if(sc&&sc.proc)return{w:sc.proc.cols*sc.grid,h:sc.proc.rows*sc.grid};
  if(sc&&sc.imgW>0&&sc.imgH>0)return{w:sc.imgW,h:sc.imgH};
  if(sc&&sc.img){const im=getImg(sc.img);
    if(im.complete&&im.naturalWidth>0)
      return{w:im.naturalWidth,h:im.naturalHeight}}
  return null}
function fitIfNeeded(){if(fittedFor!==scene().id)fit()}
function fit(){const stage=$('#stage');if(!stage)return false;
  const r=stage.getBoundingClientRect();
  const dims=reliableSceneDims(scene());
  if(!dims||r.width<10||r.height<10)return false; // espera imagem/layout
  const pad=8;
  cam.z=clamp(Math.min((r.width-pad*2)/dims.w,
    (r.height-pad*2)/dims.h),0.01,5);
  cam.x=(r.width-dims.w*cam.z)/2;cam.y=(r.height-dims.h*cam.z)/2;
  camFitted=true;fittedFor=scene().id;return true}
// Fundo da cena SEM repetir e recortado na área da cena: a imagem é
// desenhada exatamente em mw x mh (mesma dimensão da grade/fit), nunca
// no tamanho natural solto nem em mosaico fora da cena.
function drawSceneBgClipped(sc,im,g,mw,mh){
  ctx.save();ctx.beginPath();ctx.rect(0,0,mw,mh);ctx.clip();
  if(sc.proc){drawSceneBg(sc,im,g)}
  else if(im&&im.naturalWidth>0){ctx.drawImage(im,0,0,mw,mh)}
  else{ctx.fillStyle='#16162a';ctx.fillRect(0,0,mw,mh);
    ctx.fillStyle='#9a96b8';ctx.font='28px sans-serif';
    ctx.textAlign='left';ctx.textBaseline='alphabetic';
    ctx.fillText(sceneBgMessage(sc),40,60)}
  ctx.restore()}
function drawGrid(sc,g,mw,mh){
  if(!sc.gridOn||!(g>0))return;
  ctx.strokeStyle='rgba(122,46,31,.4)';ctx.lineWidth=1/cam.z;
  ctx.beginPath();
  for(let x=0;x<mw;x+=g){ctx.moveTo(x,0);ctx.lineTo(x,mh)}
  ctx.moveTo(mw,0);ctx.lineTo(mw,mh);
  for(let y=0;y<mh;y+=g){ctx.moveTo(0,y);ctx.lineTo(mw,y)}
  ctx.moveTo(0,mh);ctx.lineTo(mw,mh);
  ctx.stroke()}
// Canvas sempre do tamanho CSS do palco x devicePixelRatio. O palco muda
// sem resize da janela (login esconde botões do topo, modo simples,
// gaveta/painel, abas de cena, fonte carregando): ResizeObserver +
// autocura no draw() impedem backing velho esticado/mosaico na tela.
function resize(){const stage=$('#stage');if(!stage)return;
  const r=stage.getBoundingClientRect();
  if(r.width<1||r.height<1)return;
  const dpr=devicePixelRatio||1;
  const bw=Math.max(1,Math.round(r.width*dpr));
  const bh=Math.max(1,Math.round(r.height*dpr));
  const oldW=cvCssW,oldH=cvCssH;
  if(cv.width!==bw)cv.width=bw;
  if(cv.height!==bh)cv.height=bh;
  cvCssW=r.width;cvCssH=r.height;cvScale=bw/r.width;
  if(oldW>0&&(Math.abs(r.width-oldW)>0.5||Math.abs(r.height-oldH)>0.5)){
    if(camFitted||fittedFor!==scene().id)fitIfNeeded(),camFitted&&fit();
    else{ // usuário já moveu/deu zoom: mantém o centro do mundo na tela
      cam.x+=(r.width-oldW)/2;cam.y+=(r.height-oldH)/2}}
  draw()}
function scheduleResize(){if(resizeQueued)return;resizeQueued=true;
  requestAnimationFrame(()=>{resizeQueued=false;resize()})}
addEventListener('resize',scheduleResize);
addEventListener('orientationchange',scheduleResize);
if(window.visualViewport)
  visualViewport.addEventListener('resize',scheduleResize);
if(window.ResizeObserver){
  const stageEl=$('#stage');
  if(stageEl)new ResizeObserver(scheduleResize).observe(stageEl)}
const w2s=(x,y)=>[x*cam.z+cam.x,y*cam.z+cam.y];
const s2w=(x,y)=>[(x-cam.x)/cam.z,(y-cam.y)/cam.z];
function tokenPos(t){return tokenVisualPosAt(t,performance.now())}
function tokenPx(t){const g=scene().grid,pos=tokenPos(t);return{x:pos.x*g,y:pos.y*g,r:g*t.size/2}}
function tokenInFog(t){const sc=scene();const pos=tokenPos(t);
  const cx=Math.floor(pos.x+t.size/2),cy=Math.floor(pos.y+t.size/2);
  return !!sc.fog[cx+','+cy]}

// ---------- Paredes / visão dinâmica / luz (runtime) ----------
let wallDraft=null,selWallId=null,visionCache={sig:null,polys:null,viewerId:null};
function invalidateVision(){visionCache.sig=null}
function tokenCenterCells(t){const pos=tokenPos(t);return{x:pos.x+t.size/2,y:pos.y+t.size/2}}
function charOfToken(t){return t&&t.charId?S.chars.find(c=>c.id===t.charId):null}
// 📺 ETAPA 11 — Modo TV: a tela mostra a visão SOMADA do grupo
// (todos os tokens de personagem de jogador da cena). Os ganchos
// vivem aqui; o liga/desliga e a câmera ficam no js/12.
function tvActive(){return typeof TV11!=='undefined'&&!!TV11.active}
function tvPartyTokens(){const sc=scene();
  return sc.tokens.filter(t=>{const c=charOfToken(t);
    return c&&c.kind==='player'&&t.visible!==false})}
function viewerToken(){const sc=scene();if(!isPlayerView())return null;
  if(tvActive()){const party=tvPartyTokens();
    if(party.length){const cur=(typeof currentCombatEntry==='function')
      ?currentCombatEntry():null;
      const ct=cur?party.find(t=>t.id===cur.tokenId):null;
      return ct||party[0]}}
  if(viewAsPlayer){const sel=sc.tokens.find(t=>t.id===selId);
    if(sel&&sel.charId&&charOfToken(sel)&&charOfToken(sel).kind==='player')return sel;
    return sc.tokens.find(t=>{const c=charOfToken(t);return c&&c.kind==='player'})
      ||sc.tokens.find(t=>t.visible)||sc.tokens[0]||null}
  if(SESSION&&SESSION.charId)
    return sc.tokens.find(t=>t.charId===SESSION.charId)||null;
  return null}
function mapBoundsCells(){const sc=scene();
  const dims=typeof sceneDims==='function'?sceneDims(sc)
    :{w:1400,h:900};
  return{x0:0,y0:0,x1:dims.w/sc.grid,y1:dims.h/sc.grid,
    mw:dims.w,mh:dims.h}}
function exploredKey(vt){const who=(vt&&vt.charId)||(SESSION&&SESSION.userId)||'preview';
  return who+'|'+scene().id}
function lightSourcesInScene(){
  const toks=scene().tokens.filter(t=>{
    const r=tokenLightRadii(t);
    return r.bright+r.dim>0&&t.visible!==false
      &&!tokenInAreaKind(t,['darkness','fog'])});
  // ETAPA 9: luzes FIXAS da cena entram nas mesmas contas de
  // visão/luz (bloqueadas por paredes pela linha de visão).
  const fixed=(typeof sceneLightSources==='function')
    ?sceneLightSources(scene())
      .filter(s=>!tokenInAreaKind(s,['darkness','fog'])):[];
  return [...toks,...fixed]}
function computeVisionPolys(){
  const sc=scene();
  if(!isPlayerView()||!(sc.dynamicVision||sc.dynamicLight))return null;
  const vt=viewerToken();if(!vt)return[];
  // 📺 ETAPA 11: no Modo TV os observadores são TODOS os
  // personagens do grupo — os polígonos se SOMAM (união).
  const viewers=tvActive()?tvPartyTokens():[vt];
  if(!viewers.length)return[];
  const bounds=mapBoundsCells(),mp=sc.metersPer||1.5;
  const sources=lightSourcesInScene();
  const sig=JSON.stringify([sc.id,sc.darkness,sc.dynamicLight,sc.dimRangeM,mp,
    viewAsPlayer?1:0,(SESSION&&SESSION.charId)||'',tvActive()?1:0,
    viewers.map(v=>[v.id,v.x,v.y,v.lightBrightM,v.lightDimM,v.lightOn,
      v.darkvisionM,(charOfToken(v)||{}).darkvisionM||0]),
    sc.walls,sc.spellAreas||[],
    sources.map(t=>[t.id,t.x,t.y,t.lightBrightM,t.lightDimM,t.lightOn])]);
  if(visionCache.sig===sig)return visionCache.polys;
  const polyAt=(tok,radiusM)=>{const cc=tokenCenterCells(tok);
    return visibilityPolygon(cc.x,cc.y,sc.walls,
      Math.max(0.6,radiusM/mp),bounds)};
  const bright=[],dim=[],darkPolys=[],mains=[],losList=[];
  for(const src of sources){const r=tokenLightRadii(src);
    if(r.bright>0)bright.push(polyAt(src,r.bright));
    if(r.bright+r.dim>0)dim.push(polyAt(src,r.bright+r.dim))}
  for(const v of viewers){
    const c=tokenCenterCells(v);
    const los=visibilityPolygon(c.x,c.y,sc.walls,Infinity,bounds);
    losList.push(los);
    const dark=Math.max(v.darkvisionM||0,
      (charOfToken(v)||{}).darkvisionM||0);
    if(sc.dynamicLight||sc.darkness==='dark'){
      // Cena escura: só área iluminada (plena/penumbra) ou visão
      // no escuro, sempre dentro da linha de visão do observador.
      if(dark>0)darkPolys.push(polyAt(v,dark));
    }else if(sc.darkness==='dim'){
      mains.push(polyAt(v,Math.max(sc.dimRangeM||18,dark)));
    }else{
      mains.push(los);
    }}
  const polys=[];
  polys.push(...mains,...dim,...bright,...darkPolys);
  polys.bright=bright;polys.dim=dim;
  polys.darkPoly=darkPolys[0]||null;polys.darkPolys=darkPolys;
  polys.los=losList[0]||null;polys.losList=losList;
  polys.main=mains[0]||null;polys.mains=mains;
  visionCache={sig,polys,viewerId:vt.id};
  markExplored(vt,polys,bounds);
  return polys}
let exploredSaveTimer=null;
function markExplored(vt,polys,bounds){
  if(tvActive())return; // 📺 ETAPA 11: a TV não grava exploração de ninguém
  if(viewAsPlayer||isGM())return; // prévia do mestre não polui a memória
  if(!S.explored)S.explored={};
  const key=exploredKey(vt);
  const mem=S.explored[key]||(S.explored[key]={});
  let xs=[],ys=[];polys.forEach(pg=>pg.forEach(pt=>{xs.push(pt[0]);ys.push(pt[1])}));
  if(!xs.length)return;
  const x0=Math.max(0,Math.floor(Math.min(...xs))),x1=Math.min(Math.ceil(bounds.x1),Math.ceil(Math.max(...xs)));
  const y0=Math.max(0,Math.floor(Math.min(...ys))),y1=Math.min(Math.ceil(bounds.y1),Math.ceil(Math.max(...ys)));
  let changed=false;
  for(let cx=x0;cx<x1;cx++)for(let cy=y0;cy<y1;cy++){
    const k=cx+','+cy;if(mem[k])continue;
    const inLos=!polys.los||pointInPolygon(cx+.5,cy+.5,polys.los);
    if(inLos&&polys.some(pg=>pointInPolygon(cx+.5,cy+.5,pg))){mem[k]=1;changed=true}}
  if(changed){clearTimeout(exploredSaveTimer);
    exploredSaveTimer=setTimeout(()=>save(),600)}}
function pointVisibleToViewer(x,y){const sc=scene();
  if(isPlayerView()){
    const vt0=viewerToken(),vc=vt0?charOfToken(vt0):null;
    const blocking=areasAtPoint(sc,x,y,['darkness','fog'])
      .filter(a=>!canSeeThroughAreaKind(vc,a.kind));
    if(blocking.length){
      const c0=vt0?tokenCenterCells(vt0):null;
      if(!c0||Math.hypot(x-c0.x,y-c0.y)>0.6)return false}}
  if(!isPlayerView()||!(sc.dynamicVision||sc.dynamicLight))return true;
  const polys=computeVisionPolys();if(!polys)return false;
  // 📺 ETAPA 11: com vários observadores (TV), basta estar na
  // linha de visão de UM deles e dentro de algum polígono.
  if(polys.losList&&polys.losList.length>1){
    if(!polys.losList.some(l=>pointInPolygon(x,y,l)))return false;
  }else if(polys.los&&!pointInPolygon(x,y,polys.los))return false;
  if(polys.mains&&polys.mains.some(m=>pointInPolygon(x,y,m)))return true;
  if(polys.main&&pointInPolygon(x,y,polys.main))return true;
  return polys.some(pg=>pointInPolygon(x,y,pg))}
function doorVisibleToViewer(w){const sc=scene();
  if(!isPlayerView())return true;
  const mx=(w.x1+w.x2)/2,my=(w.y1+w.y2)/2;
  if(sc.dynamicVision||sc.dynamicLight){ // amostras ao longo da porta c/ leve deslocamento
    // (o centro exato fica sobre a fronteira do polígono de visão)
    const dx=w.x2-w.x1,dy=w.y2-w.y1,len=Math.hypot(dx,dy)||1;
    const nx=-dy/len*0.12,ny=dx/len*0.12;
    for(const t of[0,.25,.5,.75,1])for(const o of[-1,0,1])
      if(pointVisibleToViewer(w.x1+dx*t+nx*o,w.y1+dy*t+ny*o))return true;
    return false}
  return !sc.fog[Math.floor(mx)+','+Math.floor(my)]}
function nearestWall(wx,wy,types,maxDistCells){const sc=scene(),g=sc.grid;
  const px=wx/g,py=wy/g;let best=null,bd=maxDistCells||0.4;
  for(const w of sc.walls||[]){if(types&&!types.includes(w.type))continue;
    const d=distPointSegment(px,py,w.x1,w.y1,w.x2,w.y2);
    if(d<bd){bd=d;best=w}}
  return best}
function moveTokenWithCollision(t,nx,ny,opts){const sc=scene();opts=opts||{};
  // etapa4b: mestre só ignora parede com ALT (opts.ignoreWalls) ou
  // com o modo livre explícito da cena (gmThroughWalls) — nunca por
  // padrão. Jogador nunca ignora.
  if(isGM()&&(opts.ignoreWalls===true||sc.gmThroughWalls===true))
    {t.x=nx;t.y=ny;return false}
  const oldC={x:t.x+t.size/2,y:t.y+t.size/2};
  const newC={x:nx+t.size/2,y:ny+t.size/2};
  const res=resolveMovementCells(oldC,newC,0.42*t.size,sc.walls||[]);
  t.x=res.x-t.size/2;t.y=res.y-t.size/2;invalidateVision();
  return res.blocked}
// Mover de verdade: parede bloqueia o MOVIMENTO de todo mundo
// (etapa4b — antes o mestre atravessava por padrão e o token vazava
// pela parede; a visão já bloqueava). Mestre ignora a colisão só
// segurando ALT ao arrastar/andar (opts.ignoreWalls) ou com o modo
// livre explícito da cena (gmThroughWalls, aba Cena). Em combate, o
// deslocamento do turno bloqueia ao acabar — so anda mais usando
// Disparada (acao). Fora de combate, livre.
function tryMoveToken(t,nx,ny,opts){opts=opts||{};
  const sc=scene(),oldX=t.x,oldY=t.y;
  let candX=nx,candY=ny,blockedWall=false;
  // Voando a +3 m ou mais: passa POR CIMA das paredes/portas.
  const flyingOver=tokenAltitudeM(t)>=3;
  const gmFreeMove=isGM()&&(opts.ignoreWalls===true
    ||sc.gmThroughWalls===true);
  if(!gmFreeMove&&!flyingOver){
    const res=resolveMovementCells(
      {x:oldX+t.size/2,y:oldY+t.size/2},
      {x:nx+t.size/2,y:ny+t.size/2},0.42*t.size,sc.walls||[]);
    candX=res.x-t.size/2;candY=res.y-t.size/2;blockedWall=res.blocked}
  let distM=Math.hypot(candX-oldX,candY-oldY)*(sc.metersPer||1.5);
  const costMult=moveCostMultiplier(t,oldX,oldY,candX,candY,sc);
  let costM=distM*costMult;
  if(distM>1e-9&&tokenSpeedM(t)<=0&&!(opts.forceMove&&(isGM()||opts.spellPush))){
    const c0=charOfToken(t);
    moveToast('🚫 '+t.name+' está com deslocamento 0'
      +(c0&&clampExhaustion(c0.exhaustion)>=5?' (exaustão 5)'
        :' ('+tokenConds(t).filter(k=>SPEED_ZERO_CONDS.includes(k))
          .map(k=>(conditionDef(k)||[])[2]||k).join(', ')+')')
      +' — não consegue se mover.'
      +(isGM()?' Mestre: segure Shift arrastando/andando para forçar.':''));
    return{moved:false,blockedWall:false,blockedSpeed:true,
      blockedTurn:false,distM:0}}
  let blockedSpeed=false,blockedTurn=false;
  const limitOut=!!(S.settings&&S.settings.limitMoveOutCombat);
  const force=!!(opts.forceMove&&(isGM()||opts.spellPush));
  let moveUsedM=null,budgetM=null;
  // Limite por arrasto/teclas: mede da origem do movimento atual.
  const clampFromOrigin=(budget,contexto)=>{
    const origin=(moveMeasure&&moveMeasure.tokenId===t.id)
      ?{x:moveMeasure.x0,y:moveMeasure.y0}:{x:oldX,y:oldY};
    const usedM=Math.hypot(oldX-origin.x,oldY-origin.y)*(sc.metersPer||1.5);
    const cr=clampMoveByBudget(usedM,budget,costM);
    moveUsedM=usedM+cr.allowedM;budgetM=budget;
    if(cr.blocked){blockedSpeed=true;
      const f=costM>0?cr.allowedM/costM:0;
      candX=oldX+(candX-oldX)*f;candY=oldY+(candY-oldY)*f;
      distM=distM*f;costM=cr.allowedM;
      moveToast('🏃 Deslocamento acabou: '+fmtM1(usedM+distM)
        +' / '+fmtM1(budget)+' '+contexto
        +(isGM()?' Segure Shift p/ forçar além.':
          ' Solte e arraste de novo p/ andar mais.'))}};
  if(distM>1e-9){
    if(S.combat.active){
      const entry=combatEntryForToken(t);
      if(entry&&isTokenTurn(t)){
        // Turno do token: conta e bloqueia igual p/ jogador e mestre.
        const econ=entryEcon(entry),budget=movementBudgetM(entry,t);
        budgetM=budget;
        if(!force){
          const clampRes=clampMoveByBudget(econ.moveUsedM,budget,costM);
          if(clampRes.blocked){blockedSpeed=true;
            const f=costM>0?clampRes.allowedM/costM:0;
            candX=oldX+(candX-oldX)*f;candY=oldY+(candY-oldY)*f;
            distM=distM*f;costM=clampRes.allowedM;
            moveToast('🏃 Deslocamento acabou: '
              +fmtM1(econ.moveUsedM+costM)+' / '+fmtM1(budget)
              +(costMult>1?' (terreno difícil: custo dobrado)':'')
              +' neste turno. Use Disparada (ação) na barra de ações '
              +'para andar mais.'
              +(isGM()?' Ou segure Shift p/ forçar.':''))}}
        econ.moveUsedM+=costM;moveUsedM=econ.moveUsedM;
        if(distM>0)renderActionBar();
      }else if(!isGM()){
        blockedTurn=true;candX=oldX;candY=oldY;distM=0;
        moveToast(entry?'⏳ Não é o turno de '+t.name+' — espera a vez dele.'
          :'⚔️ Combate ativo: '+t.name+' não está na iniciativa.')}
      else if(!force){
        // Mestre reposicionando fora do turno/sem iniciativa: até 1
        // deslocamento por arrasto (não consome o turno do token).
        clampFromOrigin(tokenSpeedM(t),
          entry?'neste reposicionamento (fora do turno).'
               :'neste reposicionamento (fora da iniciativa).')}
      else{moveUsedM=distM;budgetM=tokenSpeedM(t)}
    }else if(limitOut&&!force){
      clampFromOrigin(tokenSpeedM(t),'neste movimento.')}
    else{ // fora de combate: livre, mas a medida sempre aparece
      const origin=(moveMeasure&&moveMeasure.tokenId===t.id)
        ?{x:moveMeasure.x0,y:moveMeasure.y0}:{x:oldX,y:oldY};
      moveUsedM=Math.hypot(candX-origin.x,candY-origin.y)
        *(sc.metersPer||1.5);
      budgetM=tokenSpeedM(t)}}
  const beforeCenter={x:oldX+(t.size||1)/2,y:oldY+(t.size||1)/2};
  t.x=candX;t.y=candY;invalidateVision();
  const movedNow=Math.hypot(t.x-oldX,t.y-oldY)>1e-9;
  if(movedNow&&!opts.noAreaHooks){
    const afterCenter=tokenCenterOf(t);
    (sc.spellAreas||[]).forEach(a=>{
      const wasIn=pointInSpellArea(beforeCenter.x,beforeCenter.y,a,
        sc.metersPer||1.5);
      const isIn=pointInSpellArea(afterCenter.x,afterCenter.y,a,
        sc.metersPer||1.5);
      if(isIn&&!wasIn){
        const turnKey=combatTurnCount();
        if(a.entered&&a.entered[t.id]===turnKey&&S.combat.active)return;
        if(applyAreaHook(a,t,'enter',opts)){
          a.entered=a.entered||{};a.entered[t.id]=turnKey}}
      // dano por se mover dentro (Espinhos): 1 rolagem por quadrado
      if(isIn&&a.moveFormula&&distM>0){
        const squares=Math.max(1,Math.round(distM/(sc.metersPer||1.5)));
        const dice=makeDice(opts);
        let total=0;
        for(let i=0;i<squares;i++)
          total+=rollDiceFormula(a.moveFormula,{dieFn:dice.die}).total;
        actionChat('Sistema',(a.icon||'🌵')+' <b>'+esc(t.name)
          +'</b> se moveu dentro de <b>'+esc(a.name)+'</b> ('
          +squares+' quadrado(s)): sofre <b>'+total+'</b>'
          +(a.moveType?' '+esc(a.moveType):'')+'.',opts);
        if(total>0)damageToken(t,total,{...opts,
          dmgType:a.moveType,sourceKind:'spell',source:a.name,
          attackerCharId:a.casterCharId})}})}
  if(movedNow&&!opts.noOA&&typeof maybeOfferOpportunity==='function')
    maybeOfferOpportunity(t,beforeCenter.x,beforeCenter.y,opts);
  // ✊ Agarrão (etapa3): se quem se moveu era o alvo ou quem
  // agarra, e a distância passou do alcance, o agarrão termina.
  if(movedNow&&typeof checkGrappleBreaks==='function')
    checkGrappleBreaks(t);
  return{moved:movedNow,
    blockedWall,blockedSpeed,blockedTurn,distM,costM,costMult,
    moveUsedM,budgetM}}
function attemptToggleDoor(w){
  if(!w||w.type!=='door'||viewAsPlayer)return false;
  const sc=scene();
  if(isGM()){w.open=!w.open;invalidateVision();save();renderCombat();draw();renderWallBar();
    addChat('Sistema','🚪 Porta '+(w.open?'<b>aberta</b>':'<b>fechada</b>')+' em '+esc(sc.name)+'.');
    return true}
  if(S.paused||sc.allowPlayerDoors===false)return false;
  const vt=viewerToken();if(!vt)return false;
  const c=tokenCenterCells(vt);
  if(!doorAdjacentTo(c.x,c.y,w,1.6)){
    addChat('Sistema','🚪 Você precisa estar <b>adjacente</b> à porta para abrir/fechar.');
    return false}
  if(!doorVisibleToViewer(w))return false;
  w.open=!w.open;invalidateVision();save();renderCombat();draw();
  if(typeof syncPlayerAction==='function')
    syncPlayerAction({type:'doorToggle',sceneId:sc.id,wallId:w.id,open:w.open});
  return true}
function drawVisionOverlay(sc,im,g,mw,mh){
  const polys=computeVisionPolys();if(!polys)return;
  const vt=viewerToken();
  let mem=(S.explored&&vt)?(S.explored[exploredKey(vt)]||{}):{};
  // 📺 ETAPA 11: na TV, a memória de explorado também é a SOMA
  // do grupo (o que qualquer um já viu aparece escurecido).
  if(tvActive()&&S.explored){const merged={};
    for(const t of tvPartyTokens())
      Object.assign(merged,S.explored[exploredKey(t)]||{});
    mem=merged}
  ctx.fillStyle='rgba(2,2,6,.985)';ctx.fillRect(0,0,mw,mh);
  const pathOf=list=>()=>{for(const pg of list||[]){
    pg.forEach((pt,i)=>i?ctx.lineTo(pt[0]*g,pt[1]*g):ctx.moveTo(pt[0]*g,pt[1]*g));
    ctx.closePath()}};
  const redrawClipped=(buildPath,overlay,clipLos)=>{
    ctx.save();ctx.beginPath();buildPath();ctx.clip();
    if(clipLos&&polys.losList&&polys.losList.length>1){
      ctx.beginPath();pathOf(polys.losList)();ctx.clip()}
    else if(clipLos&&polys.los){ctx.beginPath();pathOf([polys.los])();ctx.clip()}
    drawSceneBgClipped(sc,im,g,mw,mh);
    drawGrid(sc,g,mw,mh);
    if(overlay){ctx.fillStyle=overlay;ctx.fillRect(0,0,mw,mh)}
    ctx.restore()};
  // já explorado: escurecido (memória)
  const cells=Object.keys(mem);
  if(cells.length)redrawClipped(()=>{
    for(const k of cells){const[cx,cy]=k.split(',').map(Number);
      ctx.rect(cx*g,cy*g,g,g)}},'rgba(4,4,14,.62)',false);
  // visão no escuro: penumbra cinzenta dentro do raio, respeitando paredes
  const darks=polys.darkPolys&&polys.darkPolys.length
    ?polys.darkPolys:(polys.darkPoly?[polys.darkPoly]:[]);
  if(darks.length)
    redrawClipped(pathOf(darks),'rgba(120,125,140,.38)',true);
  // penumbra da luz: visível, mas escurecida
  if(polys.dim&&polys.dim.length)
    redrawClipped(pathOf(polys.dim),'rgba(10,10,34,.42)',true);
  // luz plena + visão principal: nítido
  const clear=[...(polys.mains&&polys.mains.length?polys.mains
    :(polys.main?[polys.main]:[])),...(polys.bright||[])];
  if(clear.length)redrawClipped(pathOf(clear),null,true);
}
// Mestre com luz dinâmica ligada: vê tudo, com o escuro dos jogadores
// indicado por um véu translúcido fora da área iluminada.
function drawGmLightIndication(sc,im,g,mw,mh){
  if(!sc.dynamicLight||isPlayerView())return;
  const mp=sc.metersPer||1.5,sources=lightSourcesInScene();
  const polyAt=(tok,radiusM)=>{const cc=tokenCenterCells(tok);
    return visibilityPolygon(cc.x,cc.y,sc.walls,
      Math.max(0.6,radiusM/mp),mapBoundsCells())};
  const bright=[],dim=[];
  for(const src of sources){const r=tokenLightRadii(src);
    if(r.bright>0)bright.push(polyAt(src,r.bright));
    if(r.bright+r.dim>0)dim.push(polyAt(src,r.bright+r.dim))}
  ctx.save();
  ctx.fillStyle='rgba(2,2,18,.62)';ctx.fillRect(0,0,mw,mh);
  const redraw=(list,overlay)=>{
    if(!list.length)return;
    ctx.save();ctx.beginPath();
    for(const pg of list){pg.forEach((pt,i)=>
      i?ctx.lineTo(pt[0]*g,pt[1]*g):ctx.moveTo(pt[0]*g,pt[1]*g));
      ctx.closePath()}
    ctx.clip();
    drawSceneBgClipped(sc,im,g,mw,mh);
    drawGrid(sc,g,mw,mh);
    if(overlay){ctx.fillStyle=overlay;ctx.fillRect(0,0,mw,mh)}
    ctx.restore()};
  redraw(dim,'rgba(10,10,34,.18)');
  redraw(bright,null);
  ctx.restore()}
// Brilho quente + anéis dos raios de cada fonte de luz: deixa a área
// iluminada óbvia na tela do mestre, na prévia e na visão do jogador.
function drawLightGlow(sc,g){
  if(!sc.dynamicLight)return;
  const mp=sc.metersPer||1.5;
  for(const src of lightSourcesInScene()){
    if(isPlayerView()){
      const vt=viewerToken();
      const c=tokenCenterCells(src);
      if(!(vt&&src.id===vt.id)&&!pointVisibleToViewer(c.x,c.y))continue}
    const r=tokenLightRadii(src),cc=tokenCenterCells(src);
    const cx=cc.x*g,cy=cc.y*g;
    const rDim=(r.bright+r.dim)/mp*g,rBright=r.bright/mp*g;
    ctx.save();
    const grad=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(1,rDim));
    grad.addColorStop(0,'rgba(251,191,36,.30)');
    grad.addColorStop(rDim>0?Math.min(1,rBright/rDim):1,
      'rgba(251,191,36,.16)');
    grad.addColorStop(1,'rgba(251,191,36,0)');
    ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,rDim,0,7);ctx.fill();
    ctx.strokeStyle='rgba(251,191,36,.85)';ctx.lineWidth=2/cam.z;
    ctx.setLineDash([7/cam.z,5/cam.z]);
    if(rBright>0){ctx.beginPath();ctx.arc(cx,cy,rBright,0,7);ctx.stroke()}
    ctx.strokeStyle='rgba(251,191,36,.35)';
    ctx.beginPath();ctx.arc(cx,cy,rDim,0,7);ctx.stroke();
    ctx.setLineDash([]);
    ctx.font=`${Math.max(12,g*.3)}px sans-serif`;
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor='#000';ctx.shadowBlur=4;
    ctx.fillText('🔦',cx,cy-g*.62);ctx.shadowBlur=0;
    ctx.restore()}}
function drawWalls(sc,g){
  const gmView=!isPlayerView();
  ctx.lineCap='round';
  for(const w of sc.walls||[]){
    if(w.type==='door'){if(!doorVisibleToViewer(w))continue}
    else if(!gmView)continue; // jogador não vê linhas de parede
    const x1=w.x1*g,y1=w.y1*g,x2=w.x2*g,y2=w.y2*g;
    const selected=gmView&&w.id===selWallId;
    ctx.save();
    if(selected){ctx.strokeStyle='rgba(245,158,11,.85)';ctx.lineWidth=11/cam.z+4;
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
    if(w.type==='wall'){ctx.strokeStyle='#e8e6f5';ctx.lineWidth=5/cam.z+2;
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      ctx.fillStyle='#8b5cf6';
      [[x1,y1],[x2,y2]].forEach(pt=>{ctx.beginPath();
        ctx.arc(pt[0],pt[1],4/cam.z+2,0,7);ctx.fill()})}
    else if(w.type==='window'){ctx.strokeStyle='#38bdf8';ctx.lineWidth=5/cam.z+2;
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.6/cam.z+0.6;
      const dx=(x2-x1),dy=(y2-y1),len=Math.hypot(dx,dy)||1;
      const nx=-dy/len*5,ny=dx/len*5;
      ctx.beginPath();ctx.moveTo(x1+nx,y1+ny);ctx.lineTo(x2+nx,y2+ny);
      ctx.moveTo(x1-nx,y1-ny);ctx.lineTo(x2-nx,y2-ny);ctx.stroke()}
    else if(w.type==='invisible'){ctx.strokeStyle='rgba(244,114,182,.75)';
      ctx.lineWidth=3/cam.z+1;ctx.setLineDash([8/cam.z,6/cam.z]);
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([])}
    else if(w.type==='door'){
      const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1;
      const nx=-dy/len,ny=dx/len,off=w.open?g*0.22:0;
      ctx.strokeStyle=w.open?'rgba(180,120,60,.75)':'#b4783c';
      ctx.lineWidth=8/cam.z+3;
      if(w.open)ctx.setLineDash([10/cam.z,7/cam.z]);
      ctx.beginPath();ctx.moveTo(x1+nx*off,y1+ny*off);
      ctx.lineTo(x2+nx*off,y2+ny*off);ctx.stroke();ctx.setLineDash([]);
      ctx.strokeStyle='#5b3a1a';ctx.lineWidth=2/cam.z+0.8;
      ctx.beginPath();ctx.moveTo(x1+nx*off,y1+ny*off);
      ctx.lineTo(x2+nx*off,y2+ny*off);ctx.stroke();
      const hx=x1+dx*0.82+nx*off,hy=y1+dy*0.82+ny*off;
      ctx.beginPath();ctx.arc(hx,hy,5/cam.z+2.5,0,7);
      ctx.fillStyle='#f59e0b';ctx.fill();ctx.strokeStyle='#5b3a1a';ctx.stroke()}
    ctx.restore()}
  // rascunho em desenho
  if(gmView&&wallDraft&&wallDraft.pts.length){
    const pts=wallDraft.pts;
    ctx.save();ctx.strokeStyle='#22d3ee';ctx.lineWidth=4/cam.z+2;
    ctx.setLineDash([7/cam.z,5/cam.z]);ctx.beginPath();
    pts.forEach((pt,i)=>i?ctx.lineTo(pt[0]*g,pt[1]*g):ctx.moveTo(pt[0]*g,pt[1]*g));
    if(wallDraft.mouse)ctx.lineTo(wallDraft.mouse[0]*g,wallDraft.mouse[1]*g);
    ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#22d3ee';
    pts.forEach(pt=>{ctx.beginPath();ctx.arc(pt[0]*g,pt[1]*g,5/cam.z+2,0,7);ctx.fill()});
    ctx.restore()}
  // Sugestão automática de paredes (detecção por imagem): tracejado
  // laranja, NÃO bloqueia nada até o mestre aplicar na barra.
  if(gmView&&sc.wallSuggestion&&sc.wallSuggestion.walls
     &&sc.wallSuggestion.walls.length){
    ctx.save();ctx.strokeStyle='#fb923c';ctx.lineWidth=4/cam.z+2;
    ctx.setLineDash([10/cam.z,6/cam.z]);ctx.beginPath();
    sc.wallSuggestion.walls.forEach(w=>{
      ctx.moveTo(w.x1*g,w.y1*g);ctx.lineTo(w.x2*g,w.y2*g)});
    ctx.stroke();ctx.setLineDash([]);ctx.restore()}
  // brilho de luz dos tokens visíveis (recortado pelas paredes)
  for(const t of sc.tokens){
    const radii=tokenLightRadii(t),lightM=radii.bright+radii.dim;
    if(lightM<=0||!tokenVisibleToViewer(t))continue;
    const c=tokenCenterCells(t),r=lightM/(sc.metersPer||1.5)*g;
    const grad=ctx.createRadialGradient(c.x*g,c.y*g,0,c.x*g,c.y*g,r);
    grad.addColorStop(0,'rgba(245,200,80,.20)');
    grad.addColorStop(Math.min(1,radii.bright/lightM||0),'rgba(245,200,80,.10)');
    grad.addColorStop(1,'rgba(245,200,80,0)');
    ctx.save();ctx.beginPath();
    const pg=visibilityPolygon(c.x,c.y,sc.walls,
      Math.max(0.6,lightM/(sc.metersPer||1.5)),mapBoundsCells());
    pg.forEach((pt,i)=>i?ctx.lineTo(pt[0]*g,pt[1]*g):ctx.moveTo(pt[0]*g,pt[1]*g));
    ctx.closePath();ctx.clip();
    ctx.fillStyle=grad;ctx.beginPath();ctx.arc(c.x*g,c.y*g,r,0,7);ctx.fill();
    ctx.restore()}
}

function tokenVisibleToViewer(t){if(isPlayerView()&&(!t.visible||tokenInFog(t)))return false;
  if(isPlayerView()){
    const vt=viewerToken();
    if(vt&&t.id!==vt.id
       &&darknessAttackFactors(vt,t,charOfToken(vt),charOfToken(t)).atkBlind)
      return false}
  if(isPlayerView()&&(scene().dynamicVision||scene().dynamicLight)){
    const vt=viewerToken();if(vt&&t.id===vt.id)return true;
    // 📺 ETAPA 11: na TV, todo token do grupo é "o observador".
    if(tvActive()&&tvPartyTokens().some(x=>x.id===t.id))return true;
    const c=tokenCenterCells(t);
    if(!pointVisibleToViewer(c.x,c.y))return false}
  return true}
let ruler=null,stroke=null,fogRect=null,moveMeasure=null,moveMeasureTimer=null;
// Medida/orçamento do movimento em curso (arrasto ou WASD), p/ jogador e
// mestre: distância da origem + quanto do deslocamento já foi.
function moveMeasureInfo(mt){
  const sc=scene(),mp=sc.metersPer||1.5;
  const a={x:moveMeasure.x0+mt.size/2,y:moveMeasure.y0+mt.size/2};
  const b={x:mt.x+mt.size/2,y:mt.y+mt.size/2}; // lógico, sem lag da animação
  const dCells=Math.hypot(b.x-a.x,b.y-a.y),dM=dCells*mp;
  const speed=tokenSpeedM(mt);
  const entry=S.combat.active?combatEntryForToken(mt):null;
  const base=dCells.toFixed(1).replace('.',',')+' quadrados · '
    +dM.toFixed(1).replace('.',',')+' m';
  let label=base,over=false,budgetM=speed,usedM=dM;
  if(entry&&isTokenTurn(mt)){
    budgetM=movementBudgetM(entry,mt);usedM=entryEcon(entry).moveUsedM;
    over=usedM>=budgetM-.001;
    label=base+' · 🏃 '+fmtM1(usedM)+' / '+fmtM1(budgetM)+' no turno'}
  else if(S.combat.active&&isGM()){
    over=speed>0&&dM>=speed-.001;
    label=base+' · 🏃 '+fmtM1(dM)+' / '+fmtM1(speed)
      +(entry?' fora do turno':' fora da iniciativa')}
  else if(S.combat.active){
    label=base+(speed?' · deslocamento '+fmtM1(speed):'')}
  else{
    const limitOut=!!(S.settings&&S.settings.limitMoveOutCombat);
    over=limitOut&&speed>0&&dM>=speed-.001;
    label=base+(speed?' · deslocamento '+fmtM1(speed)
      +(limitOut?' (limite ligado)':''):'')}
  return{a,b,dCells,dM,label,over,budgetM,usedM}}
// ---------- ✕ de encerrar área DIRETO NO MAPA (anim3) ----------
// O rótulo da área é desenhado no canvas (draw); o ✕ é um círculo
// vermelho colado à direita do rótulo, sempre visível p/ o mestre
// (e p/ o jogador dono da área, quando o estado traz o casterCharId).
// A geometria vive numa função só p/ desenho e clique nunca
// divergirem. Coordenadas em px do MUNDO (pré-câmera), como o rótulo.
function spellAreaLabelText(area){
  return (area.icon||'✨')+' '+area.name
    +(area.casterName?' · '+area.casterName:'')}
function spellAreaCloseVisible(area){
  if(!area||viewAsPlayer)return false;
  if(isGM())return true;
  return !!(SESSION&&SESSION.charId&&area.casterCharId
    &&area.casterCharId===SESSION.charId)}
function spellAreaCloseRect(area,sc){
  const g=sc.grid,mpA=sc.metersPer||1.5;
  const cxA=area.x*g,cyA=area.y*g;
  const rA=(area.shape==='cubo'?area.sizeM/2:area.radiusM)/mpA*g;
  const fs=Math.max(11,13/cam.z),bs=21/cam.z,gap=7/cam.z;
  const label=spellAreaLabelText(area);
  let tw=label.length*fs*.6;
  try{ctx.font='bold '+fs+'px sans-serif';
    tw=ctx.measureText(label).width}catch(_){/* estimativa acima */}
  const ly=cyA-rA-8/cam.z,cyB=ly-fs*.36;
  return{x:cxA+tw/2+gap,y:cyB-bs/2,w:bs,h:bs,
    cx:cxA+tw/2+gap+bs/2,cy:cyB,areaId:area.id}}
function spellAreaCloseAt(wx,wy,sc){
  sc=sc||scene();if(!sc)return null;
  const areas=sc.spellAreas||[];
  for(let i=areas.length-1;i>=0;i--){const a=areas[i];
    if(!spellAreaCloseVisible(a))continue;
    // sem rótulo (escuridão na visão do jogador), sem ✕
    if(isPlayerView()&&a.kind==='darkness')continue;
    const r=spellAreaCloseRect(a,sc);
    if(wx>=r.x&&wx<=r.x+r.w&&wy>=r.y&&wy<=r.y+r.h)return a}
  return null}
function draw() {
  if(typeof sceneDims!=='function')return; // scripts ainda carregando
  // Autocura: se o palco mudou de tamanho e nenhum resize chegou
  // (login, painel, rotação...), redimensiona no próximo frame em vez
  // de deixar o bitmap velho esticado/mosaico sobre a área nova.
  const stageEl=$('#stage');
  if(stageEl){const sr=stageEl.getBoundingClientRect();
    if(sr.width>0&&(Math.abs(sr.width-cvCssW)>1
      ||Math.abs(sr.height-cvCssH)>1
      ||cv.width!==Math.max(1,Math.round(sr.width*(devicePixelRatio||1)))))
      scheduleResize()}
  const cssW=cvCssW||cv.getBoundingClientRect().width;
  const cssH=cvCssH||cv.getBoundingClientRect().height;
  ctx.setTransform(cvScale,0,0,cvScale,0,0);
  ctx.fillStyle='#05050a';ctx.fillRect(0,0,cssW,cssH); // fora da cena: escuro limpo
  const sc=scene(),im=sc.img?getImg(sc.img):null,g=sc.grid;
  const dims=reliableSceneDims(sc)||sceneDims(sc),mw=dims.w,mh=dims.h;
  ctx.save();ctx.translate(cam.x,cam.y);ctx.scale(cam.z,cam.z);
  // Fundo, grade, desenhos e visão/luz recortados na área da cena.
  ctx.save();ctx.beginPath();ctx.rect(0,0,mw,mh);ctx.clip();
  drawSceneBgClipped(sc,im,g,mw,mh);
  drawGrid(sc,g,mw,mh);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const d of sc.drawings){ctx.strokeStyle=d.color;ctx.lineWidth=4/cam.z+2;ctx.beginPath();
    d.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke()}
  if(stroke){ctx.strokeStyle='#22d3ee';ctx.lineWidth=4/cam.z+2;ctx.beginPath();
    stroke.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke()}
  // visão dinâmica (jogador/prévia): preto + explorado escurecido + polígono
  if(isPlayerView()&&(sc.dynamicVision||sc.dynamicLight))
    drawVisionOverlay(sc,im,g,mw,mh);
  else drawGmLightIndication(sc,im,g,mw,mh);
  ctx.restore();

  // áreas persistentes de magia (Escuridão, Teia, Névoa, Silêncio...)
  // recortadas na cena: área na borda não pinta fora do mapa.
  ctx.save();ctx.beginPath();ctx.rect(0,0,mw,mh);ctx.clip();
  for(const area of sc.spellAreas||[]){
    const mpA=sc.metersPer||1.5;
    const cxA=area.x*g,cyA=area.y*g;
    const rA=(area.shape==='cubo'?area.sizeM/2:area.radiusM)/mpA*g;
    ctx.save();
    ctx.beginPath();
    if(area.shape==='cubo')ctx.rect(cxA-rA,cyA-rA,rA*2,rA*2);
    else ctx.arc(cxA,cyA,rA,0,7);
    if(area.kind==='darkness'){
      ctx.fillStyle=isPlayerView()?'rgba(0,0,0,.97)':'rgba(5,0,18,.62)';
      ctx.fill();
      ctx.strokeStyle='rgba(167,139,250,.95)';ctx.lineWidth=2.5/cam.z;
      ctx.setLineDash([8/cam.z,6/cam.z]);ctx.stroke();ctx.setLineDash([]);
    }else if(area.kind==='fog'){
      ctx.fillStyle=isPlayerView()?'rgba(100,105,120,.92)'
        :'rgba(148,163,184,.45)';ctx.fill();
      ctx.strokeStyle='rgba(203,213,225,.9)';ctx.lineWidth=2/cam.z;
      ctx.setLineDash([8/cam.z,6/cam.z]);ctx.stroke();ctx.setLineDash([]);
    }else if(area.kind==='web'){
      ctx.fillStyle='rgba(226,232,240,.16)';ctx.fill();
      ctx.strokeStyle='rgba(226,232,240,.75)';ctx.lineWidth=1.6/cam.z;
      ctx.stroke();ctx.clip();
      ctx.beginPath();
      for(let i=-6;i<=6;i++){
        ctx.moveTo(cxA-rA,cyA+i*rA/3);ctx.lineTo(cxA+rA,cyA-i*rA/3);
        ctx.moveTo(cxA+i*rA/3,cyA-rA);ctx.lineTo(cxA-i*rA/3,cyA+rA)}
      ctx.strokeStyle='rgba(226,232,240,.4)';ctx.stroke();
    }else if(area.kind==='silence'){
      ctx.fillStyle='rgba(56,189,248,.10)';ctx.fill();
      ctx.strokeStyle='rgba(56,189,248,.9)';ctx.lineWidth=2.5/cam.z;
      ctx.setLineDash([4/cam.z,7/cam.z]);ctx.stroke();ctx.setLineDash([]);
    }else if(area.kind==='spikes'){
      ctx.fillStyle='rgba(101,163,13,.20)';ctx.fill();
      ctx.strokeStyle='rgba(132,204,22,.9)';ctx.lineWidth=2/cam.z;
      ctx.stroke();
    }else if(area.kind==='fire'||area.kind==='blades'
        ||area.kind==='insects'||area.kind==='storm'
        ||area.kind==='cloud'||area.kind==='wall'
        ||area.kind==='aura'||area.kind==='hazard'){
      const fills={fire:'rgba(249,115,22,.28)',blades:'rgba(148,163,184,.30)',
        insects:'rgba(101,163,13,.32)',storm:'rgba(100,116,139,.40)',
        cloud:'rgba(74,222,128,.26)',wall:'rgba(56,189,248,.20)',
        aura:'rgba(250,204,21,.16)',hazard:'rgba(168,85,247,.24)'};
      const strokes={fire:'rgba(249,115,22,.95)',blades:'rgba(203,213,225,.95)',
        insects:'rgba(132,204,22,.95)',storm:'rgba(148,163,184,.95)',
        cloud:'rgba(74,222,128,.9)',wall:'rgba(56,189,248,.95)',
        aura:'rgba(250,204,21,.9)',hazard:'rgba(168,85,247,.95)'};
      ctx.fillStyle=fills[area.kind];ctx.fill();
      ctx.strokeStyle=strokes[area.kind];ctx.lineWidth=2.5/cam.z;
      ctx.setLineDash([8/cam.z,6/cam.z]);ctx.stroke();ctx.setLineDash([]);
    }else if(area.kind==='grease'){
      ctx.fillStyle='rgba(250,204,21,.18)';ctx.fill();
      ctx.strokeStyle='rgba(250,204,21,.85)';ctx.lineWidth=2/cam.z;
      ctx.stroke();
    }else{
      ctx.fillStyle='rgba(34,211,238,.12)';ctx.fill();
      ctx.strokeStyle='rgba(34,211,238,.85)';ctx.lineWidth=2/cam.z;
      ctx.setLineDash([7/cam.z,5/cam.z]);ctx.stroke();ctx.setLineDash([])}
    if(!isPlayerView()||area.kind!=='darkness'){
      ctx.font=`bold ${Math.max(11,13/cam.z)}px sans-serif`;
      ctx.textAlign='center';ctx.fillStyle='#fff';
      ctx.shadowColor='#000';ctx.shadowBlur=5;
      ctx.fillText(spellAreaLabelText(area),cxA,cyA-rA-8/cam.z);
      ctx.shadowBlur=0;
      // ✕ do mestre (anim3): encerrar a área sem sair do mapa.
      if(spellAreaCloseVisible(area)){
        const rb=spellAreaCloseRect(area,sc);
        ctx.save();
        ctx.beginPath();ctx.arc(rb.cx,rb.cy,rb.w/2,0,7);
        ctx.fillStyle='rgba(185,28,28,.95)';ctx.fill();
        ctx.strokeStyle='#fff';ctx.lineWidth=1.6/cam.z;ctx.stroke();
        ctx.fillStyle='#fff';ctx.textAlign='center';
        ctx.textBaseline='middle';
        ctx.font=`bold ${Math.max(10,12/cam.z)}px sans-serif`;
        ctx.fillText('✕',rb.cx,rb.cy+1/cam.z);
        ctx.textBaseline='alphabetic';
        ctx.restore()}}
    ctx.restore()}
  drawLightGlow(sc,g);
  // ETAPA 9: peças, moldes, luzes fixas, sons e notas do mapa.
  if(typeof drawStage9==='function')drawStage9(sc,g);
  ctx.restore(); // fim do clip das áreas/luz
  // paredes (só mestre) e portas visíveis
  drawWalls(sc,g);
  // névoa manual: camada separada por cima (translúcida p/ mestre),
  // recortada na cena mesmo se houver célula de névoa fora dela.
  ctx.save();ctx.beginPath();ctx.rect(0,0,mw,mh);ctx.clip();
  ctx.fillStyle=isPlayerView()?'rgba(2,2,6,.985)':'rgba(8,8,24,.55)';
  for(const k in sc.fog){const[cx,cy]=k.split(',').map(Number);ctx.fillRect(cx*g,cy*g,g,g)}
  ctx.restore();
  // borda da cena: deixa claro onde o mapa termina
  ctx.strokeStyle='rgba(122,46,31,.55)';ctx.lineWidth=1.5/cam.z;
  ctx.strokeRect(0,0,mw,mh);
  // círculo de alcance (hover/selecionar ataque ou magia, ou ◎)
  if(rangePreview){const rt=sc.tokens.find(x=>x.id===rangePreview.tokenId);
    if(rt){const rc=tokenCenterOf(rt);
      const rr=rangePreview.rangeM/(sc.metersPer||1.5)*g;
      ctx.save();ctx.beginPath();ctx.arc(rc.x*g,rc.y*g,rr,0,7);
      ctx.fillStyle='rgba(34,211,238,.10)';ctx.fill();
      ctx.strokeStyle='rgba(34,211,238,.9)';ctx.lineWidth=2.5/cam.z;
      ctx.setLineDash([9/cam.z,6/cam.z]);ctx.stroke();ctx.setLineDash([]);
      ctx.font=`bold ${Math.max(11,14/cam.z)}px sans-serif`;
      ctx.fillStyle='#22d3ee';ctx.textAlign='center';
      ctx.shadowColor='#000';ctx.shadowBlur=5;
      ctx.fillText(rangePreview.label+' · '+fmtM(rangePreview.rangeM),
        rc.x*g,rc.y*g-rr-8/cam.z);ctx.restore()}}
  // tokens
  const turnId=S.combat.active&&S.combat.list[S.combat.turn]?S.combat.list[S.combat.turn].tokenId:null;
  const showBars=!isPlayerView()||!S.settings||S.settings.showBars!==false;
  const showNames=!isPlayerView()||!S.settings||S.settings.showNames!==false;
  // Mira (anim9): calculado 1× por quadro — quem está no alcance
  // do ataque/magia em mira ganha destaque; quem está fora esmaece.
  const aimInfo=(typeof aimTargetsInfo==='function')?aimTargetsInfo():null;
  for(const t of sc.tokens){if(!tokenVisibleToViewer(t))continue;const p=tokenPx(t);let cx=p.x+p.r,cy=p.y+p.r;
    // Tremida de acerto (hitmark): o token balança e pisca vermelho.
    const hf=tokenHitFx.get(t.id);
    if(hf){const hk=(performance.now()-hf.start)/700;
      if(hk<1){const amp=(1-hk)*g*.13;
        cx+=Math.sin(performance.now()/26)*amp;
        cy+=Math.cos(performance.now()/31)*amp*.6;
        t._hitFlash=1-hk}else{t._hitFlash=0;tokenHitFx.delete(t.id)}}
    ctx.save();if(!t.visible)ctx.globalAlpha=.35;
    if(aimInfo&&aimInfo.outRange.has(t.id))ctx.globalAlpha*=.38;
    const dead=t.hp<=0||(t.conditions||[]).includes('morto');
    const isSel=t.id===selId;
    const inMulti=selectedIds.has(t.id)&&selectedIds.size>1;
    ctx.beginPath();ctx.arc(cx,cy,p.r-3,0,7);ctx.fillStyle=dead?'#2a0f14':'#14142a';ctx.fill();
    ctx.lineWidth=3/cam.z+1;
    ctx.strokeStyle=t.id===turnId?'#f59e0b':t.color;ctx.stroke();
    if(t.id===turnId){ctx.beginPath();ctx.arc(cx,cy,p.r+4/cam.z,0,7);ctx.strokeStyle='rgba(245,158,11,.6)';ctx.lineWidth=3/cam.z;ctx.stroke()}
    // Alvo marcado 🎯: vermelho, bem por fora, com mira — não confunde
    // com o anel de seleção (ciano/branco, colado no token).
    if((t.targets||[]).length){ctx.strokeStyle='#ef4444';ctx.lineWidth=2.5/cam.z+1;
      ctx.beginPath();ctx.arc(cx,cy,p.r+15/cam.z,0,7);ctx.stroke();
      const L=p.r+22/cam.z,L0=p.r+10/cam.z;ctx.beginPath();
      ctx.moveTo(cx-L,cy);ctx.lineTo(cx-L0,cy);ctx.moveTo(cx+L0,cy);ctx.lineTo(cx+L,cy);
      ctx.moveTo(cx,cy-L);ctx.lineTo(cx,cy-L0);ctx.moveTo(cx,cy+L0);ctx.lineTo(cx,cy+L);ctx.stroke()}
    const tImg=t.img?getImg(t.img):null;
    const hasArt=tImg&&tImg.complete&&tImg.naturalWidth>0;
    if(hasArt){ctx.save();ctx.beginPath();ctx.arc(cx,cy,p.r-3,0,7);ctx.clip();
      const d=(p.r-3)*2;ctx.drawImage(tImg,cx-d/2,cy-d/2,d,d);
      if(dead){ctx.fillStyle='rgba(20,5,10,.62)';ctx.fillRect(cx-d/2,cy-d/2,d,d)}
      if(t._hitFlash) {ctx.fillStyle='rgba(239,68,68,'+(0.45*t._hitFlash)+')';ctx.fillRect(cx-d/2,cy-d/2,d,d)}
      ctx.restore();
      ctx.beginPath();ctx.arc(cx,cy,p.r-3,0,7);
      ctx.lineWidth=3/cam.z+1;
      ctx.strokeStyle=t.id===turnId?'#f59e0b':t.color;ctx.stroke()}
    // Seleção: UM token com anel duplo ciano+branco bem claro; os demais
    // da seleção múltipla só com tracejado ciano fino; hover discreto.
    if(inMulti&&!isSel){ctx.save();
      ctx.strokeStyle='rgba(34,211,238,.85)';ctx.lineWidth=2.5/cam.z;
      ctx.setLineDash([7/cam.z,5/cam.z]);ctx.beginPath();
      ctx.arc(cx,cy,p.r+8/cam.z,0,7);ctx.stroke();ctx.restore()}
    if(isSel){ctx.save();
      ctx.shadowColor='#22d3ee';ctx.shadowBlur=10/cam.z;
      ctx.strokeStyle='#22d3ee';ctx.lineWidth=4.5/cam.z;ctx.beginPath();
      ctx.arc(cx,cy,p.r+9/cam.z,0,7);ctx.stroke();
      ctx.shadowBlur=0;ctx.strokeStyle='#fff';ctx.lineWidth=2/cam.z;
      ctx.beginPath();ctx.arc(cx,cy,p.r+4.5/cam.z,0,7);ctx.stroke();
      ctx.restore()}
    else if(t.id===hoverId&&!inMulti){ctx.save();
      ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.8/cam.z;
      ctx.beginPath();ctx.arc(cx,cy,p.r+4.5/cam.z,0,7);ctx.stroke();
      ctx.restore()}
    // Mira (anim9): token NO alcance ganha anel lima brilhante —
    // diferente da seleção (ciano), do alvo 🎯 (vermelho) e do
    // turno (âmbar). Fora do alcance já esmaeceu no globalAlpha.
    if(aimInfo&&aimInfo.inRange.has(t.id)){ctx.save();
      const pulse=.72+.28*Math.sin(performance.now()/170);
      ctx.shadowColor='#a3e635';ctx.shadowBlur=16/cam.z*pulse;
      ctx.strokeStyle='rgba(163,230,53,'+(0.65+0.35*pulse)+')';
      ctx.lineWidth=4/cam.z;ctx.beginPath();
      ctx.arc(cx,cy,p.r+12/cam.z,0,7);ctx.stroke();
      ctx.shadowBlur=0;ctx.strokeStyle='rgba(236,252,203,.9)';
      ctx.lineWidth=1.6/cam.z;ctx.beginPath();
      ctx.arc(cx,cy,p.r+16/cam.z,0,7);ctx.stroke();
      ctx.restore()}
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=`bold ${Math.max(14,g*t.size*.34)}px sans-serif`;
    if(dead)ctx.fillText('💀',cx,cy);
    else if(!hasArt)ctx.fillText(t.emoji||tokenInitials(t.name),cx,cy);
    if(dead){ctx.strokeStyle='rgba(239,68,68,.9)';ctx.lineWidth=4/cam.z+1;ctx.beginPath();
      const d=p.r*.72;ctx.moveTo(cx-d,cy-d);ctx.lineTo(cx+d,cy+d);
      ctx.moveTo(cx+d,cy-d);ctx.lineTo(cx-d,cy+d);ctx.stroke()}
    if(t._hitFlash&&!hasArt){ctx.save();
      ctx.fillStyle='rgba(239,68,68,'+(0.35*t._hitFlash)+')';
      ctx.beginPath();ctx.arc(cx,cy,p.r-3,0,7);ctx.fill();ctx.restore()}
    // selinhos de condições (2 fileiras) + exaustão
    const conds=(t.conditions||[]).filter(c=>c!=='morto');
    const tChar=charOfToken(t);
    const exh=tChar?clampExhaustion(tChar.exhaustion):0;
    const badges=conds.map(k=>{const m=conditionDef(k);
      return m?m[1]:null}).filter(Boolean);
    effectsOfToken(t).forEach(e=>{
      if(e.icon&&!badges.includes(e.icon))badges.push(e.icon)});
    if(tokenBlindedByArea(t,sc)&&!badges.includes('🙈'))
      badges.push('🙈');
    if(exh>0)badges.push('🥵'+exh);
    badges.slice(0,12).forEach((icon,i)=>{
      const col=i%6,row=Math.floor(i/6);
      const bx2=p.x+2+col*(g*.3),by2=p.y+g*t.size-g*.3-row*(g*.3);
      ctx.beginPath();ctx.arc(bx2+g*.14,by2+g*.14,g*.16,0,7);
      ctx.fillStyle='rgba(10,10,20,.9)';ctx.fill();
      ctx.strokeStyle=icon.startsWith('🥵')?'#ef4444':'#f59e0b';
      ctx.lineWidth=1.5/cam.z;ctx.stroke();
      ctx.font=`${Math.max(9,g*(icon.length>2?.15:.2))}px sans-serif`;
      ctx.fillText(icon,bx2+g*.14,by2+g*.15)});
    // barra de PV sempre visível (se o mestre permitir p/ jogadores)
    if(showBars){const bw=g*t.size*.9,bx=cx-bw/2,by=p.y-14/cam.z-6;
      // Largura ANIMADA: a barra encolhe/cresce suavemente até o PV
      // real (dano e cura aparecem acontecendo, não teleportam).
      const realFrac=clamp(t.hp/Math.max(1,t.hpMax),0,1);
      let shownFrac=barShown.get(t.id);
      if(shownFrac===undefined){shownFrac=realFrac;barShown.set(t.id,shownFrac)}
      else if(Math.abs(shownFrac-realFrac)>0.002){
        shownFrac+=(realFrac-shownFrac)*0.22;
        if(Math.abs(shownFrac-realFrac)<=0.002)shownFrac=realFrac;
        barShown.set(t.id,shownFrac);barAnimActive=true;animLoop()}
      ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(bx,by,bw,7/cam.z+3);
      ctx.fillStyle=shownFrac>.5?'#22c55e':shownFrac>.25?'#f59e0b':'#ef4444';
      ctx.fillRect(bx,by,bw*shownFrac,7/cam.z+3);
      if((t.hpTemp||0)>0){ctx.fillStyle='#22d3ee';
        const tx=bx+bw*shownFrac;
        ctx.fillRect(tx,by,Math.min(bx+bw-tx,bw*t.hpTemp/t.hpMax),7/cam.z+3)}
      // PV exato só p/ quem controla o token (jogador em NPC vê a barra)
      if((t.id===selId||t.id===hoverId)&&canControl(t)&&!viewAsPlayer){
        ctx.font=`bold ${Math.max(11,13/cam.z)}px sans-serif`;
        ctx.fillStyle='#fff';ctx.shadowColor='#000';ctx.shadowBlur=4;
        ctx.fillText('PV '+t.hp+'/'+t.hpMax+((t.hpTemp||0)>0?' (+'+t.hpTemp+' temp)':''),cx,by-10/cam.z-4);ctx.shadowBlur=0}}
    if(showNames||t.id===selId){
      const altM=tokenAltitudeM(t);
      const label=t.name+(altM?' 🪽+'+altM+'m':'')
        +(!t.visible&&!isPlayerView()?' 🙈':'');
      const ny=p.y+g*t.size+Math.max(11,g*.2);
      ctx.font=`${isSel?'bold ':''}${Math.max(11,g*.22)}px sans-serif`;
      if(isSel){const tw=ctx.measureText(label).width;
        ctx.fillStyle='rgba(8,20,32,.92)';
        ctx.fillRect(cx-tw/2-6/cam.z,ny-Math.max(11,g*.22)*.75,
          tw+12/cam.z,Math.max(11,g*.22)*1.5);
        ctx.strokeStyle='#22d3ee';ctx.lineWidth=1.5/cam.z;
        ctx.strokeRect(cx-tw/2-6/cam.z,ny-Math.max(11,g*.22)*.75,
          tw+12/cam.z,Math.max(11,g*.22)*1.5)}
      ctx.fillStyle='#fff';ctx.shadowColor='#000';ctx.shadowBlur=4;
      ctx.fillText(label,cx,ny);
      ctx.shadowBlur=0}
    {const dch=charOfToken(t);
     if(dch&&dch.kind==='player'&&t.hp<=0){migrateCharStage3(dch);
       const ds=dch.deathSaves,dy2=p.y+g*t.size+Math.max(22,g*.42);
       ctx.font=`bold ${Math.max(10,12/cam.z)}px sans-serif`;ctx.textAlign='center';
       ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillStyle='#fff';
       ctx.fillText(ds.dead?'☠️ MORTO':ds.stable?'✅ estabilizado'
         :'💀 testes: '+'●'.repeat(ds.success)+'○'.repeat(3-ds.success)
          +' / '+'●'.repeat(ds.fail)+'○'.repeat(3-ds.fail),cx,dy2);
       ctx.shadowBlur=0}}
    ctx.restore()}
  // mira: anel no token sob o mouse e selo de dardos do Míssil Mágico
  if(aimMode){
    if(hoverId){const ht=sc.tokens.find(x=>x.id===hoverId);
      if(ht&&tokenVisibleToViewer(ht)){const hp=tokenPx(ht);
        ctx.save();ctx.beginPath();ctx.arc(hp.x+hp.r,hp.y+hp.r,hp.r+5/cam.z,0,7);
        ctx.strokeStyle='#ef4444';ctx.lineWidth=3/cam.z;
        ctx.setLineDash([6/cam.z,4/cam.z]);ctx.stroke();ctx.setLineDash([]);
        ctx.restore()}}
    if((aimMode.kind==='missiles'||aimMode.kind==='multi')&&aimMode.picks.length){
      const counts={};aimMode.picks.forEach(id=>counts[id]=(counts[id]||0)+1);
      Object.entries(counts).forEach(([id,n])=>{
        const tk=sc.tokens.find(x=>x.id===id);
        if(!tk||!tokenVisibleToViewer(tk))return;
        const tp=tokenPx(tk),cx2=tp.x+tp.r,cy2=tp.y+tp.r;
        ctx.save();ctx.beginPath();ctx.arc(cx2,cy2,tp.r+7/cam.z,0,7);
        ctx.strokeStyle='#ef4444';ctx.lineWidth=3.5/cam.z;ctx.stroke();
        ctx.beginPath();ctx.arc(cx2+tp.r*.8,cy2-tp.r*.8,13/cam.z+5,0,7);
        ctx.fillStyle='#ef4444';ctx.fill();
        ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font=`bold ${14/cam.z+6}px sans-serif`;
        ctx.fillText('✨'+n,cx2+tp.r*.8,cy2-tp.r*.8);ctx.restore()})}}
  // molde de área de magia (posicionando)
  if(areaMode){const area=areaFromMode();
    if(area){ctx.save();
      ctx.fillStyle='rgba(245,158,11,.22)';
      ctx.strokeStyle='rgba(245,158,11,.95)';ctx.lineWidth=3/cam.z;
      const mp=sc.metersPer||1.5;
      ctx.beginPath();
      if(area.type==='circulo')
        ctx.arc(area.center.x*g,area.center.y*g,area.sizeM/mp*g,0,7);
      else if(area.type==='cubo'){const half=area.sizeM/mp*g/2;
        ctx.rect(area.center.x*g-half,area.center.y*g-half,half*2,half*2)}
      else{const ox=area.origin.x*g,oy=area.origin.y*g;
        const ux=Math.cos(area.angle),uy=Math.sin(area.angle);
        const len=area.sizeM/mp*g;
        if(area.type==='linha'){const halfW=(area.widthM||1.5)/mp*g/2;
          const px2=-uy*halfW,py2=ux*halfW;
          ctx.moveTo(ox+px2,oy+py2);ctx.lineTo(ox+ux*len+px2,oy+uy*len+py2);
          ctx.lineTo(ox+ux*len-px2,oy+uy*len-py2);ctx.lineTo(ox-px2,oy-py2);
          ctx.closePath()}
        else{const halfA=Math.atan(0.5);
          ctx.moveTo(ox,oy);
          ctx.arc(ox,oy,len,area.angle-halfA,area.angle+halfA);
          ctx.closePath()}}
      ctx.fill();ctx.stroke();
      // linha conjurador -> centro/direção
      const oc=area.origin;
      const tx2=(area.type==='cone'||area.type==='linha')
        ?oc.x+Math.cos(area.angle)*area.sizeM/mp:area.center.x;
      const ty2=(area.type==='cone'||area.type==='linha')
        ?oc.y+Math.sin(area.angle)*area.sizeM/mp:area.center.y;
      ctx.strokeStyle='rgba(34,211,238,.9)';ctx.lineWidth=2/cam.z;
      ctx.setLineDash([7/cam.z,5/cam.z]);ctx.beginPath();
      ctx.moveTo(oc.x*g,oc.y*g);ctx.lineTo(tx2*g,ty2*g);ctx.stroke();
      ctx.setLineDash([]);
      // destaque nos tokens dentro
      areaAffected(area,areaMode.actorRole).forEach(tk=>{
        const tc=tokenCenterOf(tk);
        ctx.beginPath();ctx.arc(tc.x*g,tc.y*g,g*tk.size/2+6/cam.z,0,7);
        ctx.strokeStyle='#ef4444';ctx.lineWidth=3.5/cam.z;ctx.stroke()});
      ctx.restore()}}
  // retângulo de névoa em andamento
  if(fogRect){ctx.fillStyle=fogRect.reveal?'rgba(34,211,238,.25)':'rgba(5,5,15,.6)';
    ctx.strokeStyle=fogRect.reveal?'#22d3ee':'#8b5cf6';ctx.lineWidth=2/cam.z;
    const rx=Math.min(fogRect.x0,fogRect.x1),ry=Math.min(fogRect.y0,fogRect.y1);
    const rw=Math.abs(fogRect.x1-fogRect.x0),rh=Math.abs(fogRect.y1-fogRect.y0);
    ctx.fillRect(rx,ry,rw,rh);ctx.strokeRect(rx,ry,rw,rh)}
  // pings pulsantes
  const nowP=performance.now();
  for(const pg of pings){const k=(nowP-pg.t)/2200;if(k>1)continue;
    for(let i=0;i<3;i++){const kk=(k*2+i/3)%1;ctx.beginPath();
      ctx.arc(pg.x,pg.y,6+kk*g*.9,0,7);
      ctx.strokeStyle=pg.color;ctx.globalAlpha=(1-kk)*(1-k*.6);
      ctx.lineWidth=3.5/cam.z;ctx.stroke()}
    ctx.globalAlpha=1;ctx.beginPath();ctx.arc(pg.x,pg.y,4/cam.z+2,0,7);
    ctx.fillStyle=pg.color;ctx.fill()}
  drawFx(sc,g);
  if(ruler){ctx.strokeStyle='#22d3ee';ctx.lineWidth=3/cam.z;ctx.setLineDash([8/cam.z,6/cam.z]);
    ctx.beginPath();ctx.moveTo(ruler[0],ruler[1]);ctx.lineTo(ruler[2],ruler[3]);ctx.stroke();ctx.setLineDash([]);
    const d=Math.hypot(ruler[2]-ruler[0],ruler[3]-ruler[1])/g;
    ctx.font=`bold ${18/cam.z+6}px sans-serif`;ctx.fillStyle='#22d3ee';ctx.textAlign='center';
    ctx.shadowColor='#000';ctx.shadowBlur=6;
    ctx.fillText(d.toFixed(1)+' quadrados · '+(d*sc.metersPer).toFixed(1)+' m',(ruler[0]+ruler[2])/2,(ruler[1]+ruler[3])/2-14/cam.z)}
  if(moveMeasure){const mt=sc.tokens.find(x=>x.id===moveMeasure.tokenId);
    if(mt&&tokenVisibleToViewer(mt)){
      const info=moveMeasureInfo(mt);
      if(info.dCells<0.01){/* clique sem mover: sem régua na tela */}
      else{
      const a=info.a,b=info.b,dCells=info.dCells,dM=info.dM;
      const over=info.over;
      ctx.strokeStyle=over?'#ef4444':'#f59e0b';ctx.lineWidth=3/cam.z;
      ctx.setLineDash([8/cam.z,6/cam.z]);ctx.beginPath();
      ctx.moveTo(a.x*g,a.y*g);ctx.lineTo(b.x*g,b.y*g);ctx.stroke();ctx.setLineDash([]);
      ctx.beginPath();ctx.arc(a.x*g,a.y*g,6/cam.z+2,0,7);
      ctx.fillStyle=over?'#ef4444':'#f59e0b';ctx.fill();
      const label=info.label;
      ctx.font=`bold ${18/cam.z+6}px sans-serif`;ctx.textAlign='center';
      const tw=ctx.measureText(label).width,lx=(a.x+b.x)/2*g,ly=(a.y+b.y)/2*g-16/cam.z;
      ctx.fillStyle='rgba(10,10,20,.88)';
      ctx.fillRect(lx-tw/2-8/cam.z,ly-20/cam.z-8,tw+16/cam.z,28/cam.z+10);
      ctx.fillStyle=over?'#fca5a5':'#fcd34d';ctx.shadowColor='#000';ctx.shadowBlur=6;
      ctx.fillText(label,lx,ly);ctx.shadowBlur=0}}}
  if(selectionBox){ctx.save();ctx.strokeStyle='#22d3ee';ctx.fillStyle='rgba(34,211,238,.14)';ctx.lineWidth=2/cam.z;ctx.setLineDash([8/cam.z,5/cam.z]);const bx=Math.min(selectionBox.x0,selectionBox.x1),by=Math.min(selectionBox.y0,selectionBox.y1),bw=Math.abs(selectionBox.x1-selectionBox.x0),bh=Math.abs(selectionBox.y1-selectionBox.y0);ctx.fillRect(bx,by,bw,bh);ctx.strokeRect(bx,by,bw,bh);ctx.restore()}
  ctx.restore();
}
// ---------- Interação ----------
let drag=null;const pointers=new Map();let pinch=null;
function evPos(e){const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
function tokenAt(wx,wy){const sc=scene(),g=sc.grid;
  for(let i=sc.tokens.length-1;i>=0;i--){const t=sc.tokens[i];if(!tokenVisibleToViewer(t))continue;const p=tokenPx(t);
    if(Math.hypot(wx-(p.x+p.r),wy-(p.y+p.r))<=p.r)return t}return null}
function fogCell(cx,cy,reveal){const sc=scene(),k=cx+','+cy;
  if(reveal)delete sc.fog[k];else sc.fog[k]=1}
function fogBrush(wx,wy,reveal){const g=scene().grid;
  const size=+($('#brushSize')?$('#brushSize').value:1)||1;
  const cx=Math.floor(wx/g),cy=Math.floor(wy/g),off=Math.floor(size/2);
  for(let x=cx-off;x<cx-off+size;x++)for(let y=cy-off;y<cy-off+size;y++)fogCell(x,y,reveal)}
function fogApplyRect(r){const g=scene().grid;
  const x0=Math.floor(Math.min(r.x0,r.x1)/g),x1=Math.floor(Math.max(r.x0,r.x1)/g);
  const y0=Math.floor(Math.min(r.y0,r.y1)/g),y1=Math.floor(Math.max(r.y0,r.y1)/g);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)fogCell(x,y,r.reveal)}
// ---------- Seleção de token ----------
// Clique simples = seleção ÚNICA sempre. Múltipla só por Shift+arrastar
// caixa ou Ctrl/Cmd+clique. A ficha/barra trocam junto, na hora.
function closeAutoSheet(){
  if(autoSheetCharId&&typeof closeSheetWindow==='function')
    closeSheetWindow(autoSheetCharId);
  autoSheetCharId=null}
function maybeOpenAutoSheet(t){
  const own=t&&t.charId&&!viewAsPlayer
    &&(isGM()||(SESSION&&SESSION.charId===t.charId));
  if(!own){closeAutoSheet();return} // NPC p/ jogador: sem ficha secreta
  if(innerWidth<=820)return; // celular: ficha na gaveta, sem cobrir o mapa
  if(autoSheetCharId&&autoSheetCharId!==t.charId
     &&typeof closeSheetWindow==='function')
    closeSheetWindow(autoSheetCharId);
  const jaAberta=typeof sheetWindows!=='undefined'
    &&sheetWindows.has(t.charId);
  if(typeof openSheetWindow==='function')openSheetWindow(t.charId);
  if(!jaAberta&&typeof sheetWindows!=='undefined'){
    // Ficha automática ancorada à direita: abre sem cobrir os tokens
    // no meio do mapa (senão o próximo clique cai na ficha, não no mapa).
    const st=sheetWindows.get(t.charId);
    if(st){st.w=Math.min(430,innerWidth-16);
      st.h=Math.min(640,Math.max(260,innerHeight-76));
      st.x=Math.max(8,innerWidth-st.w-8);st.y=64;
      if(typeof renderSheetWindows==='function')renderSheetWindows()}}
  autoSheetCharId=t.charId}
function selectOnly(t,opts){
  selId=t?t.id:null;
  selectedIds=t?new Set([t.id]):new Set();
  if(opts&&opts.sheet)maybeOpenAutoSheet(t);
  else if(!t)closeAutoSheet();
  renderEditor();draw()}
function clearSelection(){selectOnly(null)}
cv.addEventListener('contextmenu',e=>{e.preventDefault();
  if(aimMode){cancelAimMode();return}
  const[sx,sy]=evPos(e),[wx,wy]=s2w(sx,sy);const t=tokenAt(wx,wy);
  if(t){selectOnly(t);showTokenHud(t,sx,sy)}else hideTokenHud()});
cv.addEventListener('dblclick',e=>{if(aimMode||areaMode)return;
  if(wallDraft){endWallDraft();return}
  const[sx,sy]=evPos(e),[wx,wy]=s2w(sx,sy);
  const t=tokenAt(wx,wy);if(!t)return;selectOnly(t,{sheet:true});
  if(!t.charId&&isGM()&&!viewAsPlayer)showTokenHud(t,sx,sy)});
cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch(_){/* ponteiro ja solto: segue sem captura */}
  pointers.set(e.pointerId,evPos(e));
  if(pointers.size===2){const[a,b]=[...pointers.values()];
    pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),cx:(a[0]+b[0])/2,cy:(a[1]+b[1])/2,camx:cam.x,camy:cam.y,z:cam.z};
    drag=null;return}
  const[sx,sy]=evPos(e),[wx,wy]=s2w(sx,sy);
  if(areaMode&&e.button!==1&&!spaceDown){
    const gA=scene().grid;
    areaMode.center={x:wx/gA,y:wy/gA};
    const areaA=areaFromMode();
    if(areaA)areaMode.angle=Math.atan2(areaMode.center.y-areaA.origin.y,
      areaMode.center.x-areaA.origin.x);
    renderAreaBar();draw();
    if(e.pointerType==='mouse'){confirmAreaMode()}
    else drag={type:'area'};
    return}
  if(aimMode&&e.button===0&&!spaceDown){
    if(aimMode.kind==='destination'){
      const gD=scene().grid;
      aimPickDestination({x:Math.floor(wx/gD),y:Math.floor(wy/gD)});
      drag=null;return}
    const at=tokenAt(wx,wy);
    if(at)aimPickToken(at);
    else showToast('🎯 Clique num token para ser o alvo (Esc cancela).');
    drag=null;return}
  if(spaceDown||e.button===1){drag={type:'pan',sx,sy,cx:cam.x,cy:cam.y};return}
  hideTokenHud();
  // etapa4b: ALT sobre um token controlável (ferramenta Mover) NÃO é
  // ping — é o arrasto que ignora parede do mestre (ignoreWalls vem do
  // altKey no pointermove). ALT no chão continua sendo ping.
  const altDragTok=(e.altKey&&tool==='select'&&!viewAsPlayer)
    ?tokenAt(wx,wy):null;
  if((e.altKey||tool==='ping')
     &&!(altDragTok&&canControl(altDragTok))){
    const cor=isGM()?'#f59e0b':(myChar()&&myChar().color)||'#22d3ee';
    addPing(wx,wy,cor);
    if(typeof syncPlayerAction==='function')syncPlayerAction({type:'ping',sceneId:scene().id,x:wx,y:wy,color:cor});
    if(isGM()&&typeof fbSendPing==='function')fbSendPing(wx,wy,cor);
    drag=null;return}
  if(tool==='ruler'){ruler=[wx,wy,wx,wy];drag={type:'ruler'};draw();return}
  if((tool==='fogReveal'||tool==='fogCover')&&isGM()&&!viewAsPlayer){
    pushUndo('névoa');fogBrush(wx,wy,tool==='fogReveal');drag={type:'fog',reveal:tool==='fogReveal'};draw();return}
  if((tool==='fogRectReveal'||tool==='fogRectCover')&&isGM()&&!viewAsPlayer){
    fogRect={x0:wx,y0:wy,x1:wx,y1:wy,reveal:tool==='fogRectReveal'};
    drag={type:'fogRect'};draw();return}
  if(tool==='draw'&&isGM()&&!viewAsPlayer){pushUndo('desenho');stroke={color:'#22d3ee',pts:[[wx,wy]]};drag={type:'draw'};return}
  if(WALL_TYPES.includes(tool)&&isGM()&&!viewAsPlayer){
    const g=scene().grid;
    let px=wx/g,py=wy/g;
    if(scene().wallSnap!==false){px=Math.round(px);py=Math.round(py)}
    if(!wallDraft||wallDraft.type!==tool)wallDraft={type:tool,pts:[],mouse:[px,py]};
    const last=wallDraft.pts[wallDraft.pts.length-1];
    if(!last)wallDraft.pts.push([px,py]);
    else if(Math.hypot(px-last[0],py-last[1])>0.05){
      pushUndo('parede');scene().walls.push({id:uid(),type:tool,x1:last[0],y1:last[1],x2:px,y2:py,open:false});
      wallDraft.pts.push([px,py]);invalidateVision();save()}
    drag=null;renderWallBar();draw();return}
  if(tool==='wallSelect'&&isGM()&&!viewAsPlayer){
    const w=nearestWall(wx,wy,null,0.45);
    selWallId=w?w.id:null;drag={type:'pan',sx,sy,cx:cam.x,cy:cam.y};
    renderWallBar();draw();return}
  // ✕ do rótulo da área (anim3): encerrar direto no mapa. Vem ANTES
  // de token/pan: clicar no ✕ não seleciona, não arrasta, não gira
  // a câmera — só encerra a área (endSpellAreaById valida de novo).
  if(e.button===0&&!spaceDown&&(tool==='select'||tool==='pick')){
    const areaHit=spellAreaCloseAt(wx,wy,scene());
    if(areaHit){drag=null;endSpellAreaById(areaHit.id,{});return}}
  // ↖️ Ferramenta SELECIONAR (anim8, padrão Foundry): clicar num
  // token seleciona SÓ ele (ficha/barra de ações abrem, como no
  // clique simples do Mover), mas arrastar NÃO move o token —
  // selecionar ≠ mover; mover continua exclusivo do Mover
  // ('select'). Arrastar no fundo faz a caixa de seleção
  // múltipla direto (sem Shift). Ctrl/Cmd+clique alterna no
  // grupo, igual ao Mover.
  if(tool==='pick'&&e.button===0&&!spaceDown){
    const pt=tokenAt(wx,wy);
    if(pt&&(e.ctrlKey||e.metaKey)){
      if(selectedIds.has(pt.id)){selectedIds.delete(pt.id);
        if(selId===pt.id)selId=[...selectedIds][0]||null}
      else{selectedIds.add(pt.id);selId=pt.id}
      renderEditor();draw();drag=null;return}
    if(pt){selectOnly(pt,{sheet:true});drag={type:'pickToken'};draw();return}
    selectionBox={x0:wx,y0:wy,x1:wx,y1:wy};
    drag={type:'selectionBox'};draw();return}
  const t=tokenAt(wx,wy);
  if(tool==='select'&&!viewAsPlayer&&e.shiftKey&&!t){selectionBox={x0:wx,y0:wy,x1:wx,y1:wy};drag={type:'selectionBox'};draw();return}
  if(tool==='select'&&t&&(e.ctrlKey||e.metaKey)){
    // Ctrl/Cmd+clique: gesto próprio da seleção múltipla (alterna).
    if(selectedIds.has(t.id)){selectedIds.delete(t.id);
      if(selId===t.id)selId=[...selectedIds][0]||null}
    else{selectedIds.add(t.id);selId=t.id}
    renderEditor();draw();drag=null;return}
  if(tool==='select'&&!t){
    const door=nearestWall(wx,wy,['door'],0.4);
    if(door&&doorVisibleToViewer(door)){attemptToggleDoor(door);drag=null;return}}
  if(t&&canControl(t)&&!viewAsPlayer){
    // Token já num grupo: mantém o grupo só se virar arrasto; se soltar
    // sem arrastar (clique simples), endPointer colapsa p/ seleção única.
    const wasMulti=selectedIds.size>1&&selectedIds.has(t.id);
    if(!wasMulti)selectedIds=new Set([t.id]);
    selId=t.id;const g=scene().grid;
    const group=scene().tokens.filter(x=>selectedIds.has(x.id)&&canControl(x)).map(x=>({t:x,x0:x.x,y0:x.y}));
    drag={type:'token',t,group,sx,sy,dx:wx-t.x*g,dy:wy-t.y*g,moved:false,undoPushed:false};
    moveMeasure={tokenId:t.id,x0:t.x,y0:t.y};renderEditor()}
  else if(t){selectOnly(t,{sheet:true});
    drag={type:'pan',sx,sy,cx:cam.x,cy:cam.y,clickSelect:true}}
  else{clearSelection();drag={type:'pan',sx,sy,cx:cam.x,cy:cam.y}}
  draw()});
cv.addEventListener('pointermove',e=>{if(pointers.has(e.pointerId))pointers.set(e.pointerId,evPos(e));
  if(!drag&&e.pointerType==='mouse'){const[sx0,sy0]=evPos(e),[wx0,wy0]=s2w(sx0,sy0);
    const ht=tokenAt(wx0,wy0),hid=ht?ht.id:null;
    if(hid!==hoverId){hoverId=hid;draw()}
    cv.style.cursor=spellAreaCloseAt(wx0,wy0,scene())?'pointer':''}
  if(pinch&&pointers.size>=2){const[a,b]=[...pointers.values()];
    const d=Math.hypot(a[0]-b[0],a[1]-b[1]),cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
    const[wx,wy]=[(pinch.cx-pinch.camx)/pinch.z,(pinch.cy-pinch.camy)/pinch.z];
    camFitted=false;
    cam.z=clamp(pinch.z*(d/Math.max(1,pinch.d)),.05,5);
    cam.x=cx-wx*cam.z;cam.y=cy-wy*cam.z;draw();return}
  if(areaMode&&(e.pointerType==='mouse'||(drag&&drag.type==='area'))){
    const[sxA,syA]=evPos(e),[wxA,wyA]=s2w(sxA,syA),gA=scene().grid;
    areaMode.center={x:wxA/gA,y:wyA/gA};
    const areaA=areaFromMode();
    if(areaA)areaMode.angle=Math.atan2(areaMode.center.y-areaA.origin.y,
      areaMode.center.x-areaA.origin.x);
    renderAreaBar();draw();if(drag&&drag.type==='area')return}
  if(!drag){if(wallDraft){const[sx1,sy1]=evPos(e),[wx1,wy1]=s2w(sx1,sy1);
      const g1=scene().grid;let px=wx1/g1,py=wy1/g1;
      if(scene().wallSnap!==false){px=Math.round(px);py=Math.round(py)}
      wallDraft.mouse=[px,py];draw()}return}
  const[sx,sy]=evPos(e),[wx,wy]=s2w(sx,sy),sc=scene(),g=sc.grid;
  if(wallDraft){let px=wx/g,py=wy/g;
    if(sc.wallSnap!==false){px=Math.round(px);py=Math.round(py)}
    wallDraft.mouse=[px,py]}
  if(drag.type==='pan'){if(Math.hypot(sx-drag.sx,sy-drag.sy)>2)camFitted=false;
    cam.x=drag.cx+sx-drag.sx;cam.y=drag.cy+sy-drag.sy}
  else if(drag.type==='selectionBox'&&selectionBox){selectionBox.x1=wx;selectionBox.y1=wy}
  else if(drag.type==='token'){let nx=(wx-drag.dx)/g,ny=(wy-drag.dy)/g;
    if(sc.snap){nx=Math.round(nx);ny=Math.round(ny)}
    const primary=(drag.group||[]).find(x=>x.t.id===drag.t.id)||{x0:drag.t.x,y0:drag.t.y};
    const dx=nx-primary.x0,dy=ny-primary.y0;
    if((dx||dy)&&!drag.undoPushed){pushUndo('mover token');drag.undoPushed=true}
    (drag.group&&drag.group.length?drag.group:[{t:drag.t,x0:primary.x0,y0:primary.y0}]).forEach(item=>{
      const fx=item.t.x,fy=item.t.y;
      const mv=tryMoveToken(item.t,item.x0+dx,item.y0+dy,{forceMove:!!e.shiftKey,ignoreWalls:!!e.altKey});
      if(mv.moved){drag.moved=true;animateToken(item.t,fx,fy)}})}
  else if(drag.type==='ruler'){ruler[2]=wx;ruler[3]=wy}
  else if(drag.type==='fog'){fogBrush(wx,wy,drag.reveal)}
  else if(drag.type==='fogRect'&&fogRect){fogRect.x1=wx;fogRect.y1=wy}
  else if(drag.type==='draw'){stroke.pts.push([wx,wy])}
  draw()});
function endPointer(e){pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;
  // Clique simples em token controlável (soltou sem arrastar): seleção
  // única + ficha daquele personagem abre/troca na hora. Arrastar move
  // (grupo continua grupo) e não abre ficha por cima do mapa.
  if(e.type==='pointerup'&&drag&&drag.type==='token'){
    const[ex,ey]=evPos(e);
    if(!drag.moved&&Math.hypot(ex-drag.sx,ey-drag.sy)<=6)
      selectOnly(drag.t,{sheet:true})}
  if(drag&&drag.type==='selectionBox'&&selectionBox){const g=scene().grid,x0=Math.min(selectionBox.x0,selectionBox.x1)/g,x1=Math.max(selectionBox.x0,selectionBox.x1)/g,y0=Math.min(selectionBox.y0,selectionBox.y1)/g,y1=Math.max(selectionBox.y0,selectionBox.y1)/g;selectedIds=new Set(scene().tokens.filter(t=>tokenVisibleToViewer(t)&&canControl(t)&&t.x+t.size>=x0&&t.x<=x1&&t.y+t.size>=y0&&t.y<=y1).map(t=>t.id));selId=[...selectedIds][0]||null;selectionBox=null;renderEditor();if(selectedIds.size)showToast('🧩 '+selectedIds.size+' token(s) selecionado(s). Arraste um deles para mover o grupo.')}
  if(drag&&drag.type==='fogRect'&&fogRect){pushUndo('névoa');fogApplyRect(fogRect);fogRect=null}
  if(drag&&drag.type==='draw'&&stroke&&stroke.pts.length>1)scene().drawings.push(stroke);
  if(drag&&drag.type==='token'&&drag.moved){renderCombat();renderActionBar()}
  // Rede de segurança do ataque de oportunidade: ao SOLTAR o
  // arrasto, reavalia a saída do alcance medindo da posição INICIAL
  // do arrasto até a final (a dedupe "1 oferta por par" impede
  // duplicar quando a detecção passo a passo já ofereceu).
  if(drag&&drag.type==='token'&&drag.moved
     &&typeof maybeOfferOpportunity==='function')
    (drag.group&&drag.group.length?drag.group
      :[{t:drag.t,x0:drag.t.x,y0:drag.t.y}]).forEach(item=>{
      maybeOfferOpportunity(item.t,
        item.x0+(item.t.size||1)/2,item.y0+(item.t.size||1)/2,{})});
  if(drag&&drag.type==='token'&&drag.moved&&typeof syncPlayerAction==='function')
    (drag.group&&drag.group.length?drag.group:[{t:drag.t}]).forEach(item=>syncPlayerAction({type:'tokenMove',sceneId:scene().id,tokenId:item.t.id,x:item.t.x,y:item.t.y,
      moveUsedM:(()=>{const en=combatEntryForToken(item.t);return en?entryEcon(en).moveUsedM:null})()}));
  if(drag&&drag.type==='token'){clearTimeout(moveMeasureTimer);
    moveMeasureTimer=setTimeout(()=>{moveMeasure=null;draw()},1600)}
  stroke=null;drag=null;save();draw()}
cv.addEventListener('pointerup',endPointer);
cv.addEventListener('pointercancel',endPointer);
cv.addEventListener('wheel',e=>{e.preventDefault();const[sx,sy]=evPos(e);zoomAt(sx,sy,e.deltaY<0?1.12:1/1.12)},{passive:false});
function zoomAt(sx,sy,f){camFitted=false;const[wx,wy]=s2w(sx,sy);cam.z=clamp(cam.z*f,.05,5);cam.x=sx-wx*cam.z;cam.y=sy-wy*cam.z;draw()}
$('#zoomIn').onclick=()=>{const r=cv.getBoundingClientRect();zoomAt(r.width/2,r.height/2,1.25)};
$('#zoomOut').onclick=()=>{const r=cv.getBoundingClientRect();zoomAt(r.width/2,r.height/2,.8)};
$('#zoomFit').onclick=()=>{fit();draw()};
function endWallDraft(){wallDraft=null;renderWallBar();draw()}
function renderWallBar(){const el=$('#wallBar');if(!el)return;
  const sc=scene();
  const show=isGM()&&!viewAsPlayer&&(WALL_TYPES.includes(tool)||tool==='wallSelect'||selWallId);
  el.style.display=show?'block':'none';if(!show)return;
  const sel=(sc.walls||[]).find(w=>w.id===selWallId);
  el.innerHTML=`<h4>🧱 Paredes e portas</h4>
    <p class="small">${WALL_TYPES.includes(tool)
      ?'Clique nos pontos para desenhar <b>'+WALL_LABELS[tool]+'</b>. <b>Enter</b>, duplo clique ou <b>Esc</b> encerra.'
      :'Clique num segmento para selecionar. <b>Delete</b> apaga o selecionado.'}</p>
    <label><input type="checkbox" id="wb-snap" ${sc.wallSnap!==false?'checked':''}> Encaixar nos cantos da grade</label>
    <p class="small">${(sc.walls||[]).length} segmento(s) nesta cena · visão dinâmica ${sc.dynamicVision?'<b>ligada</b>':'desligada'} (aba 🗺️ Cena)</p>
    ${sel?`<label>Tipo do segmento selecionado</label>
    <select id="wb-type">${WALL_TYPES.map(tp=>`<option value="${tp}" ${sel.type===tp?'selected':''}>${WALL_LABELS[tp]}</option>`).join('')}</select>
    ${sel.type==='door'?`<label><input type="checkbox" id="wb-open" ${sel.open?'checked':''}> Porta aberta</label>`:''}
    <div class="row"><button id="wb-del" style="color:var(--red)">🗑️ Apagar segmento</button></div>`:''}
    <div class="row"><button id="wb-clear">🧹 Apagar todas da cena</button></div>`;
  const q=id=>el.querySelector(id);
  q('#wb-snap').onchange=e=>{sc.wallSnap=e.target.checked;save();renderSceneForm();draw()};
  if(q('#wb-type'))q('#wb-type').onchange=e=>{sel.type=e.target.value;
    if(sel.type!=='door')sel.open=false;invalidateVision();save();renderWallBar();draw()};
  if(q('#wb-open'))q('#wb-open').onchange=e=>{sel.open=e.target.checked;
    invalidateVision();save();draw()};
  if(q('#wb-del'))q('#wb-del').onclick=()=>{pushUndo('apagar parede');sc.walls=sc.walls.filter(w=>w.id!==sel.id);
    selWallId=null;invalidateVision();save();renderWallBar();draw()};
  q('#wb-clear').onclick=()=>clearWalls();
  renderWallSuggestBar();
  if(typeof renderActiveAreas==='function')renderActiveAreas()}
// ----- Detecção automática de paredes (sugestão editável) -----
// Analisa a imagem do mapa NO navegador (canvas): células escuras
// viram sugestão de parede em tracejado laranja. NADA é aplicado
// sem o mestre clicar em Aplicar; descartar apaga a sugestão.
// Mapas gerados pelo VTT (🎲 Gerar mapa) já nascem com paredes
// exatas (procWalls) — a detecção é p/ imagem importada.
function detectWallsForScene(){
  if(!isGM()||viewAsPlayer)return null;
  const sc=scene();
  if(sc.proc){showToast('🎲 Este mapa foi gerado pelo VTT e já nasceu '
    +'com as paredes exatas — nada a detectar.');return null}
  if(!sc.img){showToast('🖼️ Esta cena não tem imagem de mapa p/ analisar.');return null}
  const im=getImg(sc.img);
  if(!im||!im.complete||!im.naturalWidth){
    showToast('🖼️ A imagem do mapa ainda está carregando — tente de novo em um segundo.');return null}
  const scale=Math.min(1,1200/im.naturalWidth);
  const w=Math.max(2,Math.round(im.naturalWidth*scale)),
    h=Math.max(2,Math.round(im.naturalHeight*scale));
  let data;
  try{
    const off=document.createElement('canvas');off.width=w;off.height=h;
    const octx=off.getContext('2d',{willReadFrequently:true});
    octx.drawImage(im,0,0,w,h);
    data=octx.getImageData(0,0,w,h).data;
  }catch(err){
    showToast('🚫 O navegador bloqueou a leitura dos pixels desta '
      +'imagem (origem externa/CORS). Funciona com mapas enviados '
      +'pelo próprio VTT ou gerados aqui; p/ esta imagem, desenhe '
      +'com a ferramenta 🧱 Parede (traço contínuo por cliques).');
    return null}
  const dims=sceneDims(sc);
  const cols=Math.max(2,Math.round(dims.w/sc.grid)),
    rows=Math.max(2,Math.round(dims.h/sc.grid));
  const res=detectWallsFromPixels(data,w,h,cols,rows,{});
  if(!res.walls.length){
    showToast('🪄 Nenhuma parede detectada (nenhuma célula escura o '
      +'bastante). Ajuste o mapa ou desenhe com 🧱 Parede.');
    return null}
  sc.wallSuggestion={walls:res.walls,at:Date.now()};
  save();draw();renderWallSuggestBar();
  showToast('🪄 '+res.walls.length+' segmento(s) sugeridos (tracejado '
    +'laranja). Confira no mapa e clique em Aplicar ou Descartar — '
    +'nada bloqueia ainda.');
  return res}
function renderWallSuggestBar(){
  const el=$('#wallSuggestBar');if(!el)return;
  const sc=scene(),sug=sc&&sc.wallSuggestion;
  if(!sug||!sug.walls||!sug.walls.length||!isGM()||viewAsPlayer){
    el.style.display='none';el.innerHTML='';return}
  el.style.display='flex';
  el.innerHTML='<span>🪄 <b>'+sug.walls.length+' parede(s) sugeridas</b> '
    +'pela imagem (tracejado laranja) — sugestão automática, pode '
    +'errar: confira, aplique e ajuste/apague com 🧱 Parede.</span>'
    +'<button id="wsApply" title="Transformar a sugestão em paredes de verdade (bloqueiam visão e movimento)">✅ Aplicar</button>'
    +'<button id="wsDiscard" title="Apagar a sugestão sem aplicar nada">✕ Descartar</button>';
  el.querySelector('#wsApply').onclick=()=>{
    pushUndo('paredes detectadas');
    sc.walls=[...(sc.walls||[]),...sug.walls.map(x=>({...x,id:uid()}))];
    delete sc.wallSuggestion;invalidateVision();save();draw();
    renderWallSuggestBar();renderWallBar();
    addChat('Sistema','🪄 Paredes detectadas aplicadas em <b>'
      +esc(sc.name)+'</b> — confira e ajuste com a ferramenta 🧱.')};
  el.querySelector('#wsDiscard').onclick=()=>{
    delete sc.wallSuggestion;save();draw();renderWallSuggestBar()}}
function clearWalls(){const sc=scene();
  if(!(sc.walls||[]).length)return;
  if(!confirm('Apagar TODAS as paredes e portas da cena "'+sc.name+'"?'))return;
  pushUndo('apagar paredes');sc.walls=[];selWallId=null;wallDraft=null;invalidateVision();save();renderWallBar();draw();
  addChat('Sistema','🧹 Paredes apagadas de <b>'+esc(sc.name)+'</b>.')}
function setTool(name){tool=name;
  if(aimMode)cancelAimMode(true);
  if(areaMode){areaMode=null;renderAreaBar();syncMapPicking()}
  if(!WALL_TYPES.includes(name))wallDraft=null;
  if(name!=='wallSelect')selWallId=null;
  $$('#tools [data-tool]').forEach(x=>x.classList.toggle('on',x.dataset.tool===name));
  ruler=null;renderWallBar();draw()}
$$('#tools [data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('#fogAll').onclick=()=>{pushUndo('névoa');const sc=scene(),g=sc.grid;
  const dims=sceneDims(sc),mw=dims.w,mh=dims.h;sc.fog={};
  for(let x=0;x<mw/g;x++)for(let y=0;y<mh/g;y++)sc.fog[x+','+y]=1;
  save();setTool('fogReveal');
  addChat('Sistema','🌫️ Névoa cobriu <b>'+esc(sc.name)+'</b>. Ferramenta <b>Revelar área</b> ativa: arraste o pincel para abrir onde os jogadores já foram.')};
$('#fogClear').onclick=()=>{pushUndo('névoa');scene().fog={};save();draw();
  addChat('Sistema','👁️ Névoa removida de <b>'+esc(scene().name)+'</b> — mapa todo visível.')};
$('#drawClear').onclick=()=>{pushUndo('apagar desenhos');scene().drawings=[];save();draw()};
// Mover o token selecionado 1 quadrado (teclado WASD/setas E o
// 🎮 D-pad do Modo controle da Etapa 11 passam por aqui: MESMO
// caminho — colisão de paredes, medida de movimento, sync do
// jogador e save). Devolve true se moveu (ou tentou mover).
function moveSelectedBy(dx,dy,opts){opts=opts||{};
  const t=scene().tokens.find(x=>x.id===selId);
  if(!t||!canControl(t))return false;
  pushUndo('mover token',true);
  if(!moveMeasure||moveMeasure.tokenId!==t.id)
    moveMeasure={tokenId:t.id,x0:t.x,y0:t.y};
  clearTimeout(moveMeasureTimer);
  moveMeasureTimer=setTimeout(()=>{moveMeasure=null;draw()},1600);
  const group=scene().tokens.filter(x=>
    (selectedIds.has(x.id)||x.id===t.id)&&canControl(x));
  group.forEach(gt=>{const fx=gt.x,fy=gt.y;
    tryMoveToken(gt,gt.x+dx,gt.y+dy,
      {forceMove:!!opts.forceMove,ignoreWalls:!!opts.ignoreWalls});
    animateToken(gt,fx,fy);
    if(typeof syncPlayerAction==='function')
      syncPlayerAction({type:'tokenMove',sceneId:scene().id,
        tokenId:gt.id,x:gt.x,y:gt.y,
        moveUsedM:(()=>{const en=combatEntryForToken(gt);
          return en?entryEcon(en).moveUsedM:null})()})});
  save();return true}
addEventListener('keydown',e=>{const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if(e.code==='Space'&&!typing){spaceDown=true;e.preventDefault()}
  if(typing)return;
  if((e.ctrlKey||e.metaKey)&&String(e.key||'').toLowerCase()==='z'){e.preventDefault();undoLast();return}
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[0-9]$/.test(e.key||'')
     &&SESSION&&!viewAsPlayer){
    e.preventDefault();
    executeMacroSlot(e.key==='0'?9:+e.key-1,e);return}
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],
    a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
  const dirKey=e.key&&e.key.length===1?e.key.toLowerCase():e.key;
  if(dirs[dirKey]&&selId&&!viewAsPlayer){
    const t=scene().tokens.find(x=>x.id===selId);
    if(t&&canControl(t)){e.preventDefault();
      moveSelectedBy(dirs[dirKey][0],dirs[dirKey][1],
        {forceMove:!!e.shiftKey,ignoreWalls:!!e.altKey})}
    return}
  if(aimMode&&e.key==='Escape'){e.preventDefault();cancelAimMode();return}
  if(areaMode&&e.key==='Escape'){e.preventDefault();cancelAreaMode();return}
  if(areaMode&&e.key==='Enter'){e.preventDefault();confirmAreaMode();return}
  if((e.key==='Enter'||e.key==='Escape')&&wallDraft){e.preventDefault();endWallDraft();return}
  if((e.key==='Delete'||e.key==='Backspace')&&selWallId&&isGM()&&!viewAsPlayer){
    pushUndo('apagar parede');scene().walls=scene().walls.filter(w=>w.id!==selWallId);selWallId=null;
    invalidateVision();save();renderWallBar();draw();return}
  if((e.key==='Delete'||e.key==='Backspace')&&selId&&isGM()&&!viewAsPlayer){
    pushUndo('apagar token');const ids=selectedIds.size?selectedIds:new Set([selId]);scene().tokens=scene().tokens.filter(t=>!ids.has(t.id));selId=null;selectedIds.clear();hideTokenHud();save();renderEditor();draw()}});
addEventListener('keyup',e=>{if(e.code==='Space')spaceDown=false});
addEventListener('blur',()=>{spaceDown=false});

// ---------- Cenas ----------
function renderSceneTabs(){
  if(isPlayerView()){$('#sceneTabs').innerHTML=
    `<button class="scene-tab on" disabled title="Cena atual (quem troca de cena é o mestre)">${esc(scene().name)}</button>`;return}
  normalizeWorlds();const aw=activeWorld();
  const tabScenes=S.scenes.map((s,i)=>({s,i}))
    .filter(({s})=>!aw||aw.sceneIds.includes(s.id));
  $('#sceneTabs').innerHTML=(tabScenes.length?tabScenes
    :S.scenes.map((s,i)=>({s,i}))).map(({s,i})=>
  `<button class="scene-tab ${i===S.activeScene?'on':''}" data-i="${i}">${esc(s.name)}</button>`).join('');
  renderActiveWorld();
  $$('#sceneTabs button').forEach(b=>{b.disabled=!isGM();b.title=isGM()?'Ir para esta cena':'Cena atual (quem troca é o mestre)';
    b.onclick=()=>{if(!isGM())return;S.activeScene=+b.dataset.i;selId=null;selectedIds.clear();closeAutoSheet();selWallId=null;wallDraft=null;invalidateVision();fittedFor=null;
    save();renderSceneTabs();renderSceneForm();renderEditor();fitIfNeeded();draw()}})}
function renderSceneForm(){const sc=scene();$('#sceneName').value=sc.name;$('#gridSize').value=sc.grid;
  $('#gridOn').value=sc.gridOn?'1':'0';$('#snapOn').value=sc.snap?'1':'0';$('#metersPer').value=sc.metersPer;
  if(!S.settings)S.settings={showBars:true,showNames:true};
  $('#optBars').value=S.settings.showBars===false?'0':'1';
  $('#optNames').value=S.settings.showNames===false?'0':'1';
  $('#optDynVision').value=sc.dynamicVision?'1':'0';
  if($('#optDynLight'))$('#optDynLight').value=sc.dynamicLight?'1':'0';
  $('#optDarkness').value=sc.darkness||'clear';
  $('#optDimRange').value=sc.dimRangeM||18;
  $('#optPlayerDoors').value=sc.allowPlayerDoors===false?'0':'1';
  $('#optGmThrough').value=sc.gmThroughWalls===false?'0':'1';
  $('#optWallSnap').value=sc.wallSnap===false?'0':'1';
  $('#optLimitOutCombat').value=S.settings.limitMoveOutCombat?'1':'0';
  if($('#optPotionBonus'))$('#optPotionBonus').value
    =S.settings.potionBonusAction?'1':'0';
  renderWallBar();
  if(typeof renderSceneOrg==='function')renderSceneOrg();
  if(typeof renderStage9Panel==='function')renderStage9Panel();
  if(typeof renderStage9Bar==='function')renderStage9Bar();
  // Lista de áreas ativas da aba Cena anda com o formulário da cena
  // (troca de cena/recarregar a mesa repopula a lista na hora).
  if(typeof renderActiveAreas==='function')renderActiveAreas()}
$('#sceneName').oninput=e=>{scene().name=e.target.value;save();renderSceneTabs()};
$('#gridSize').oninput=e=>{scene().grid=clamp(+e.target.value||70,5,200);save();draw()};
$('#gridOn').onchange=e=>{scene().gridOn=e.target.value==='1';save();draw()};
$('#snapOn').onchange=e=>{scene().snap=e.target.value==='1';save()};
$('#metersPer').oninput=e=>{scene().metersPer=+e.target.value||1.5;save();draw()};
$('#optBars').onchange=e=>{S.settings.showBars=e.target.value==='1';save();draw()};
$('#optNames').onchange=e=>{S.settings.showNames=e.target.value==='1';save();draw()};
$('#optDynVision').onchange=e=>{scene().dynamicVision=e.target.value==='1';
  invalidateVision();save();renderWallBar();renderCombat();draw();
  addChat('Sistema','👁️ Visão dinâmica '+(scene().dynamicVision?'<b>ligada</b>':'<b>desligada</b>')+' em '+esc(scene().name)+'.')};
$('#optDarkness').onchange=e=>{scene().darkness=e.target.value;invalidateVision();save();draw()};
if($('#optDynLight'))$('#optDynLight').onchange=e=>{
  const sc=scene();sc.dynamicLight=e.target.value==='1';
  if(sc.dynamicLight){sc.dynamicVision=true;sc.darkness='dark'}
  else if(sc.darkness==='dark')sc.darkness='clear';
  invalidateVision();save();renderSceneForm();draw();
  addChat('Sistema','🌑 Escuridão / luz dinâmica '+(sc.dynamicLight
    ?'<b>ligada</b> em '+esc(sc.name)+' — jogadores só veem área iluminada ou visão no escuro.'
    :'<b>desligada</b> em '+esc(sc.name)+'.'))};
$('#optDimRange').oninput=e=>{scene().dimRangeM=Math.max(1.5,+e.target.value||18);invalidateVision();save();draw()};
$('#optPlayerDoors').onchange=e=>{scene().allowPlayerDoors=e.target.value==='1';save()};
$('#optGmThrough').onchange=e=>{scene().gmThroughWalls=e.target.value==='1';save()};
$('#optWallSnap').onchange=e=>{scene().wallSnap=e.target.value==='1';save();renderWallBar();draw()};
$('#optLimitOutCombat').onchange=e=>{S.settings.limitMoveOutCombat=e.target.value==='1';save();
  addChat('Sistema','🏃 Limitar movimento fora de combate: <b>'+(S.settings.limitMoveOutCombat?'ligado':'desligado')+'</b>.')};
if($('#optPotionBonus'))$('#optPotionBonus').onchange=e=>{
  if(!S.settings)S.settings={};
  S.settings.potionBonusAction=e.target.value==='1';save();
  addChat('Sistema','🧪 Poções em combate: <b>'+(S.settings.potionBonusAction
    ?'ação bônus p/ beber a própria (regra da mesa)'
    :'ação (regra oficial)')+'</b> — dar a poção a um aliado é sempre ação.')};
$('#btnClearWalls').onclick=()=>clearWalls();
$('#btnClearExplored').onclick=()=>{if(!confirm('Limpar a memória de áreas exploradas desta cena para todos?'))return;
  if(S.explored)Object.keys(S.explored).forEach(k=>{if(k.endsWith('|'+scene().id))delete S.explored[k]});
  save();draw()};
$('#btnNewScene').onclick=()=>{const _ns={id:uid(),name:'Nova cena',img:'',blank:true,grid:70,gridOn:true,snap:true,metersPer:1.5,fog:{},drawings:[],tokens:[],walls:[],dynamicVision:false,dynamicLight:false,darkness:'clear',dimRangeM:18,allowPlayerDoors:true,gmThroughWalls:false,wallSnap:true,lights:[],mapNotes:[],props:[],templates:[],sounds:[],spellAreas:[]};S.scenes.push(_ns);
  normalizeWorlds();const _aw=activeWorld();
  if(_aw&&!_aw.sceneIds.includes(_ns.id))_aw.sceneIds.push(_ns.id);
  S.activeScene=S.scenes.length-1;fittedFor=null;save();renderSceneTabs();renderSceneForm();fitIfNeeded();draw()};
$('#btnDelScene').onclick=()=>{if(S.scenes.length<=1)return alert('Precisa de pelo menos uma cena.');
  if(!confirm('Excluir a cena "'+scene().name+'"?'))return;
  const _delId=scene().id;
  S.scenes.splice(S.activeScene,1);
  normalizeWorlds();S.worlds.forEach(w=>{
    w.sceneIds=w.sceneIds.filter(id=>id!==_delId)});
  const _aw2=activeWorld();
  const _next=_aw2?S.scenes.findIndex(sc=>sc.id===_aw2.sceneIds[0]):-1;
  S.activeScene=_next>=0?_next:0;fittedFor=null;save();renderSceneTabs();renderSceneForm();fitIfNeeded();draw()};
$('#bgUpload').onchange=async e=>{const f=e.target.files[0];
  e.target.value='';if(!f)return;
  const input=e.target;input.disabled=true;
  try{
    const r=await processMapImageFile(f);
    const sc=scene();
    sc.img=r.dataUrl;sc.imgW=r.w;sc.imgH=r.h;
    sc.proc=null;sc.blank=false;
    if(r.scale<1)sc.grid=Math.max(5,Math.round(sc.grid*r.scale*10)/10);
    fittedFor=null;save();renderSceneForm();fitIfNeeded();draw();
    showToast(r.reduced
      ?'🗺️ Mapa reduzido de '+r.origW+'×'+r.origH+' para '+r.w+'×'+r.h
        +' px e grade ajustada para '+sc.grid+' px. Salvando no IndexedDB…'
      :'🗺️ Mapa enviado ('+r.w+'×'+r.h+' px). Salvando no IndexedDB…');
  }catch(err){
    console.warn('Falha no envio do mapa',err);
    alert('❌ Não consegui enviar esse mapa: '+((err&&err.message)||err)
      +'. A cena não foi alterada.')}
  finally{input.disabled=false}};
$('#btnAddToken').onclick=()=>{const t=tok('Novo token',2,2,20,12,'#22d3ee');
  scene().tokens.push(t);selId=t.id;selectedIds=new Set([t.id]);save();renderEditor();draw()};
// ---------- Barra de ações do token selecionado ----------
function spellActionKind(spell){
  const ct=normFxName(spell.castTime||'');
  if(ct.includes('bonus'))return 'bonus';
  if(ct.includes('reacao'))return 'reaction';
  // magias antigas do compêndio: castTime genérico, tipo no início da desc
  const d=normFxName(spell.desc||'');
  if(d.startsWith('acao bonus'))return 'bonus';
  if(d.startsWith('reacao'))return 'reaction';
  return 'action'}
// 📌 3A (correção final 1): botão fixar/desafixar da barra —
// vale p/ características de classe/subclasse e ações básicas.
function abPinBtn(c,kind,ref){
  if(!c||typeof isPinned!=='function')return '';
  const on=isPinned(c,kind,ref);
  // CORREÇÃO FINAL 3 (item 3): a classe "ab-pin" é OBRIGATÓRIA —
  // sem ela valia o "#actionBar button{width:100%}" e o pino
  // virava um "botão" de largura cheia dentro da .ab-row (flex),
  // espremendo o botão da característica numa coluna estreita
  // com o texto cortado (bug do print da Alga). O macroPinBtn
  // sempre teve a classe; este (final1) nasceu sem.
  return `<button class="mini ab-pin" data-ab-pin="${kind}|${ref}" title="${on?'Fixado — clique p/ desafixar da seção 📌 Fixados':'Fixar na seção 📌 Fixados da barra de ações'}">${on?'📌':'📍'}</button>`}
function renderActionBar(){const el=$('#actionBar');if(!el)return;
  const t=scene().tokens.find(x=>x.id===selId);
  if(!t||!canControl(t)||viewAsPlayer){el.style.display='none';el.innerHTML='';return}
  const c=charOfToken(t);if(c)migrateCharStage3(c);
  const multiSeq=c?effectiveMultiattack(c):null;
  // ⭐ ETAPA 6 — ações lendárias na barra: botões com custo,
  // desabilitados sem pontos ou fora do combate; a validação
  // completa (turno de outra criatura etc.) é do
  // useLegendaryAction (js/03).
  const legData=c&&typeof legendaryDataFor==='function'
    ?legendaryDataFor(c):null;
  const legLeft=legData?legendaryPointsLeft(c):0;
  const legResist=legData
    ?legendaryResistLeft(c)+'/'+legendaryResistMax(c):'';
  const legBtns=legData&&legData.actions.length?legData.actions
    .map((a,i)=>{
      const dis=!S.combat.active||legLeft<(+a[1]||1);
      return `<div class="ab-row"><button data-ab-legendary="${i}" class="${dis?'ab-blocked':''}" title="Ação lendária (custa ${+a[1]||1} ponto(s)): só no fim do turno de OUTRA criatura; os pontos renovam no início do turno dele">⭐ ${esc(a[0])} <span class="small">${+a[1]||1} ponto(s) · restam ${legLeft}</span></button></div>`})
    .join(''):'';
  const entry=S.combat.active?combatEntryForToken(t):null;
  const econ=entry?entryEcon(entry):null,myTurn=isTokenTurn(t);
  const econHtml=!S.combat.active
    ?'Fora de combate: movimento livre. Inicie o combate na aba ⚔️ para valer ação, bônus, reação e o limite de deslocamento.'
    :!entry?'⚔️ Combate ativo, mas este token não está na iniciativa.'
    :myTurn?`🏃 Movimento <b>${fmtM1(econ.moveUsedM)} / ${fmtM1(movementBudgetM(entry,t))}</b><br>`
      +`Ação <b>${econ.actionUsed?'usada':'livre'}</b> · Bônus <b>${econ.bonusUsed?'usada':'livre'}</b> · Reação <b>${econ.reactionUsed?'usada':'livre'}</b>`
      +(econ.dashCount?`<br>🏃 Disparada usada: +${fmtM1(tokenSpeedM(t)*econ.dashCount)} de deslocamento`:'')
    :`⏳ Turno de <b>${esc((currentCombatEntry()||{}).name||'outro')}</b> — movimento e ação só na vez dele. Reação: <b>${econ.reactionUsed?'usada':'livre'}</b>${econ.readied&&!econ.reactionUsed?'<br>⏳ <b>Ação preparada pronta</b>: atacar agora dispara ela (gasta a reação).':'<br>⚔️ Atacar agora vai bloquear — fora do turno só com <b>ataque de oportunidade</b> (janela), <b>⏳ ação preparada</b> ou <b>🔓 liberação do mestre</b>.'}`;
  const atkBtns=c?c.attacks.map(a=>{
    // 🔋 ETAPA 6 — selo de recarga no botão do ataque.
    const rechMin=typeof monsterRechargeMin==='function'
      ?monsterRechargeMin(c,a):0;
    const rechOff=rechMin&&!rechargeAvailable(c,a);
    return `<div class="ab-row"><button data-ab-attack="${a.id}" class="${rechOff?'ab-blocked':''}" draggable="true" data-macro-drag="attack|${a.id}" title="Atacar: sem alvo marcado, entra no modo de mira e você clica no alvo no mapa. Confere alcance, linha de visão e CA. Shift+clique = vantagem · Alt+clique = desvantagem · Arraste para a barra de macros">${typeof iconHtmlForAttack==='function'?iconHtmlForAttack(a):'⚔️'} ${esc(a.name)} <span class="small">${fmtMod(a.bonus)} · ${esc(a.dmgFormula)} · ${fmtM(a.rangeM)}${rechMin?' · 🔋 '+(rechOff?'recarregando ('+rechMin+'-6)':'recarga '+rechMin+'-6'):''}</span></button>${macroPinBtn('attack',a.id,a.name)}</div>`}).join('')
    :'<p class="small">Token sem ficha: sem ataques cadastrados.</p>';
  const spellBtns=c&&c.spells.length?c.spells.map(sp=>{
    const slotUso=sp.level===0?0:chooseSlotLevel(c,sp,null);
    const slotTxt=sp.level===0?'truque'
      :!hasSlotFor(c,sp)?'nível '+sp.level+' · sem espaço'
      :'nível '+sp.level+' · espaço nv '+slotUso
        +(slotUso>sp.level?' (ampliada)':'');
    return `<div class="ab-row"><button data-ab-spell="${sp.id}" draggable="true" data-macro-drag="spell|${sp.id}" title="Conjurar ${esc(sp.name)} (${econKindLabel(spellActionKind(sp))}): sem alvo marcado, entra no modo de mira. Gasta o menor espaço livre de nível suficiente (upcast automático, ex.: pacto do Bruxo). Confere alcance e linha de visão · Arraste para a barra de macros">✨ ${esc(sp.name)} <span class="small">${slotTxt} · ${econKindLabel(spellActionKind(sp))}</span></button>${macroPinBtn('spell',sp.id,sp.name)}</div>`}).join('')
    :'';
  const basicBtns=Object.entries(COMBAT_ACTIONS).map(([k,def])=>{
    // kind 'move' (⬆️ Levantar): não usa ação/bônus/reação — nunca
    // marca 'used' de economia; em combate só bloqueia fora do turno.
    const used=econ&&def.kind!=='move'&&econKindUsed(econ,def.kind);
    const blocked=S.combat.active&&(!entry||used||(!myTurn&&def.kind!=='reaction'));
    const why=!entry?'fora da iniciativa':used?econKindLabel(def.kind)+' já usada neste turno':'não é o turno dele';
    const costTxt=def.kind==='move'?'custa metade do deslocamento do turno'
      :'gasta a '+econKindLabel(def.kind)+' do turno';
    return `<div class="ab-row"><button data-ab-action="${k}" class="${blocked?'ab-blocked':''}" draggable="true" data-macro-drag="action|${k}" title="${def.label} — ${costTxt}${blocked?' · agora bloqueia: '+why+' (clique p/ ver o motivo no chat)':''} · Arraste para a barra de macros">${def.label} <span class="small">(${econKindLabel(def.kind)})</span></button>${c?macroPinBtn('action',k,def.label):''}${abPinBtn(c,'action',k)}</div>`}).join('');
  // ⚡ Características de classe funcionais + 📌 fixados (anim12).
  const featDefs=c&&typeof classFeatureButtons==='function'
    ?classFeatureButtons(c):[];
  const featBtns=featDefs.map(d=>
    `<div class="ab-row"><button data-ab-feature="${d.key}" title="${esc(d.hint)}">${esc(d.label)} <span class="small">${esc(d.detail)}</span></button>${abPinBtn(c,'feature',d.key)}</div>`).join('');
  const pinnedBtns=c&&Array.isArray(c.pins)?c.pins.map(p=>{
    if(p.kind==='feature'){const d=featDefs.find(x=>x.key===p.ref);
      if(!d)return '';
      return `<div class="ab-row"><button data-ab-feature="${d.key}" title="📌 Fixado · ${esc(d.hint)}">${esc(d.label)} <span class="small">${esc(d.detail)}</span></button></div>`}
    if(p.kind==='spell'){const sp=c.spells.find(s=>s.name===p.ref);
      if(!sp)return '';
      return `<div class="ab-row"><button data-ab-spell="${sp.id}" title="📌 Magia fixada da ficha">✨ ${esc(sp.name)}</button></div>`}
    if(p.kind==='attack'){const a=c.attacks.find(x=>x.id===p.ref);
      if(!a)return '';
      return `<div class="ab-row"><button data-ab-attack="${a.id}" title="📌 Ataque fixado da ficha">${typeof iconHtmlForAttack==='function'?iconHtmlForAttack(a):'⚔️'} ${esc(a.name)} <span class="small">${fmtMod(a.bonus)} · ${esc(a.dmgFormula)}</span></button></div>`}
    if(p.kind==='action'){
      // 3A: ação básica fixada executa pelo MESMO caminho do
      // botão normal (useCombatAction / requestGrapple).
      if(COMBAT_ACTIONS[p.ref]){const def=COMBAT_ACTIONS[p.ref];
        return `<div class="ab-row"><button data-ab-action="${p.ref}" title="📌 Ação fixada da ficha">${def.label} <span class="small">(${econKindLabel(def.kind)})</span></button></div>`}
      const gr={'grapple':['🤼 Agarrar','1 ataque · disputado'],
        'shove-push':['🫸 Empurrar','1 ataque · 1,5 m'],
        'shove-prone':['🦵 Derrubar','1 ataque · Caído']}[p.ref];
      if(gr)return `<div class="ab-row"><button data-ab-grapple="${p.ref}" title="📌 Manobra fixada da ficha">${gr[0]} <span class="small">${gr[1]}</span></button></div>`;
      return ''}
    return ''}).join(''):'';
  // ETAPA 3: par de duas armas, agarrão sofrido/segurado.
  const pair=c&&typeof twoWeaponPair==='function'?twoWeaponPair(c):null;
  const twStyle=c&&typeof hasFightingStyle==='function'
    &&hasFightingStyle(c,'duas-armas');
  const myGrappleFx=c&&typeof grappleEffectOn==='function'
    ?grappleEffectOn(c):null;
  const myHeld=c&&typeof grapplesHeldBy==='function'
    ?grapplesHeldBy(c):[];
  el.innerHTML=`<h4>${c&&charArtFor(c)?`<span class="sheet-dot" style="display:inline-block;vertical-align:middle;width:26px;height:26px;margin-right:5px;background-image:url(&quot;${esc(charArtFor(c))}&quot;);border-color:${esc(t.color)}"></span>`:''}${esc(t.name)}</h4>
    <div class="econ">${econHtml}</div>
    ${c&&typeof turnGuideHtml==='function'?turnGuideHtml(c,t,entry):''}
    ${pinnedBtns?`<div class="ab-sec">📌 Fixados</div>${pinnedBtns}`:''}
    ${featBtns?`<div class="ab-sec">⚡ Características de classe</div>${featBtns}`:''}
    <div class="ab-sec">Atacar</div>${atkBtns}
    ${multiSeq?`<div class="ab-row"><button data-ab-multi title="Multiataque${multiattackSource(c)==='custom'?' personalizado (montado pelo mestre nesta ficha)':''}: executa a sequência inteira (${multiSeq.steps.map(s=>s.times+'× '+esc(s.attackName)).join(' + ')}) gastando 1 ação — com alvo 🎯 marcado, vai nele; sem alvo, entra no modo de mira e você clica no alvo no mapa">🔁 Multiataque <span class="small">${multiSeq.steps.map(s=>s.times+'× '+esc(s.attackName)).join(' + ')}</span></button></div>`:''}
    ${legBtns?`<div class="ab-sec">⭐ Lendário — resist. ${legResist} · pontos ${legLeft}/3</div>${legBtns}`:''}
    ${pair?`<div class="ab-row"><button data-ab-offhand="${pair.off.id}" title="🗡️🗡️ Luta com Duas Armas: atacar com a arma secundária (${esc(pair.off.name)}; principal: ${esc(pair.main.name)}) gastando a AÇÃO BÔNUS. Dano ${twStyle?'COM o modificador de atributo (estilo Combate com Duas Armas)':'SEM o modificador de atributo (regra das duas armas)'}${pair.dual?' · Ambidextro: armas não-leves valem':''}">🗡️🗡️ ${esc(pair.off.name)} <span class="small">2ª arma · ação bônus · ${twStyle?'dano c/ atributo (estilo)':'dano s/ atributo'}</span></button></div>`:''}
    <div class="ab-sec">Manobras de combate</div>
    <div class="ab-row"><button data-ab-grapple="grapple" title="🤼 Agarrar: substitui UM ataque da ação Atacar. Teste disputado: seu Atletismo × Atletismo ou Acrobacia do alvo (o alvo escolhe). Alvo adjacente e no máximo um tamanho maior. Sucesso: condição Agarrado (deslocamento 0)">🤼 Agarrar <span class="small">1 ataque · disputado</span></button>${abPinBtn(c,'action','grapple')}</div>
    <div class="ab-row"><button data-ab-grapple="shove-push" title="🫸 Empurrar: substitui UM ataque da ação Atacar. Mesmo teste disputado do Agarrar. Sucesso: empurra o alvo 1,5 m para longe de você (parede bloqueia)">🫸 Empurrar <span class="small">1 ataque · 1,5 m</span></button>${abPinBtn(c,'action','shove-push')}</div>
    <div class="ab-row"><button data-ab-grapple="shove-prone" title="🦵 Derrubar (Empurrar): substitui UM ataque da ação Atacar. Mesmo teste disputado. Sucesso: o alvo cai (condição Caído)">🦵 Derrubar <span class="small">1 ataque · Caído</span></button>${abPinBtn(c,'action','shove-prone')}</div>
    ${myGrappleFx?`<div class="ab-row"><button data-ab-escape title="🔓 Soltar-se do agarrão de ${esc(myGrappleFx.casterName||'quem agarra')}: gasta a sua AÇÃO. Teste disputado: sua perícia escolhida × Atletismo de quem agarra">🔓 Soltar-se do agarrão <span class="small">ação · disputado</span></button></div>`:''}
    ${myHeld.length?`<div class="ab-row"><button data-ab-release title="✋ Soltar quem você está agarrando (${myHeld.map(fx=>esc(effectTargetName(fx))).join(', ')}) — ação livre, a qualquer momento">✋ Soltar agarrado <span class="small">ação livre</span></button></div>`:''}
    ${S.combat.active&&entry&&myTurn?`<div class="ab-row"><button data-ab-ready-attack title="⏳ Preparar ATAQUE: gasta a sua AÇÃO agora declarando um gatilho; quando ele acontecer, você ataca FORA do turno gastando a REAÇÃO (etapa3). Sem preparar (ou sem o mestre liberar), ataque fora do turno é recusado">⏳ Preparar ataque <span class="small">ação · dispara c/ reação</span></button></div>`:''}
    ${econ&&econ.readied?`<div class="econ">⏳ <b>Ação preparada:</b> ${esc(econ.readied.note||'ação preparada')} — usar fora do turno gasta a reação.</div>`:''}
    <div class="ab-row"><button data-ab-alt title="Altitude de voo: define quantos metros este token está acima do chão (0 = chão). Aparece como selo +Xm ao lado do nome e vale p/ alcance 3D">🪽 Altitude: <b>+${tokenAltitudeM(t)} m</b> <span class="small">(clique p/ mudar)</span></button></div>
    ${spellBtns?`<div class="ab-sec">Magias</div>${c&&typeof metamagicSelectHtml==='function'?metamagicSelectHtml(c):''}${spellBtns}`:''}
    <div class="ab-sec">Ações do turno</div>${basicBtns}
    ${S.combat.active&&myTurn?'<button id="ab-end-turn" title="Encerrar o turno deste personagem e passar para o próximo da iniciativa">⏭ Encerrar turno</button>':''}
    ${isGM()&&entry?'<button id="ab-reset-econ" title="Mestre: devolver ação, bônus, reação e movimento deste token neste turno">↩️ Devolver ações/movimento (mestre)</button>':''}
    ${c?'<button id="ab-sheet" title="Abrir a ficha em janela flutuante sobre o mapa (arrastável e redimensionável)">🧙 Abrir ficha</button>':''}`;
  el.style.display='block';
  el.querySelectorAll('[data-ab-attack]').forEach(b=>b.onclick=e=>{
    if(c)requestAttack(c,b.dataset.abAttack,e,{});
    renderActionBar();renderCombat()});
  const multiBtn=el.querySelector('[data-ab-multi]');
  if(multiBtn)multiBtn.onclick=()=>{if(c)requestMultiattack(c,{});
    renderActionBar();renderCombat();draw()};
  // ⭐ ETAPA 6: ações lendárias.
  el.querySelectorAll('[data-ab-legendary]').forEach(b=>
    b.onclick=()=>{if(c)useLegendaryAction(c,
      +b.dataset.abLegendary,{});
      renderActionBar();renderCombat();draw()});
  // ETAPA 3: manobras, 2ª arma, soltar-se/soltar, preparar ataque.
  el.querySelectorAll('[data-ab-grapple]').forEach(b=>b.onclick=e=>{
    if(c)requestGrapple(c,b.dataset.abGrapple,e,{});
    renderActionBar();renderCombat();draw()});
  el.querySelectorAll('[data-ab-offhand]').forEach(b=>b.onclick=e=>{
    if(c)requestOffhand(c,b.dataset.abOffhand,e,{});
    renderActionBar();renderCombat();draw()});
  const escBtn=el.querySelector('[data-ab-escape]');
  if(escBtn)escBtn.onclick=()=>{
    if(c){const sk=prompt('🔓 Soltar-se — qual perícia?\n'
      +'1 = Atletismo · 2 = Acrobacia\n'
      +'(vazio = a melhor das duas)','');
      if(sk!==null)performEscapeGrapple(c,
        {skill:String(sk).trim()==='1'?'atletismo'
          :String(sk).trim()==='2'?'acrobacia':null})}
    renderActionBar();renderCombat();draw()};
  const relBtn=el.querySelector('[data-ab-release]');
  if(relBtn)relBtn.onclick=()=>{if(c)releaseGrapples(c,{});
    renderActionBar();renderCombat();draw()};
  const rdyAtkBtn=el.querySelector('[data-ab-ready-attack]');
  if(rdyAtkBtn)rdyAtkBtn.onclick=()=>{
    const note=prompt('⏳ Preparar ataque — qual o gatilho?\n'
      +'(ex.: "se o goblin se mover, eu ataco ele")',
      'se o inimigo se mover, eu ataco');
    if(note===null)return;
    useCombatAction(t,'ready',
      {readyNote:String(note||'ataque preparado'),readyAttack:true});
    renderActionBar();renderCombat();draw()};
  const altBtn=el.querySelector('[data-ab-alt]');
  if(altBtn)altBtn.onclick=()=>{
    const raw=prompt('🪽 Altitude de '+t.name+' em metros (0 = chão):',
      String(tokenAltitudeM(t)));
    if(raw===null)return;
    setTokenAltitude(t,+String(raw).replace(',','.')||0);
    save();draw();renderActionBar();
    if(!isGM()&&typeof syncPlayerAction==='function')
      syncPlayerAction({type:'tokenAltitude',sceneId:scene().id,
        tokenId:t.id,altitudeM:tokenAltitudeM(t)});
    addChat('Sistema','🪽 <b>'+esc(t.name)+'</b> agora está a <b>+'
      +tokenAltitudeM(t)+' m</b>'+(tokenAltitudeM(t)?' (voando)':' (no chão)')
      +'.')};
  el.querySelectorAll('[data-ab-spell]').forEach(b=>b.onclick=e=>{
    if(c)requestCast(c,b.dataset.abSpell,e,{});
    renderActionBar();renderCombat()});
  const mmSelBar=el.querySelector('.c-metamagic');
  if(mmSelBar)mmSelBar.onchange=()=>{
    if(c&&typeof metamagicNext!=='undefined'){
      if(mmSelBar.value)metamagicNext[c.id]=mmSelBar.value;
      else delete metamagicNext[c.id];
      renderActionBar()}};
  el.querySelectorAll('[data-ab-action]').forEach(b=>b.onclick=()=>{
    useCombatAction(t,b.dataset.abAction,{});renderActionBar();renderCombat()});
  el.querySelectorAll('[data-ab-feature]').forEach(b=>b.onclick=()=>{
    if(c)handleFeatureBarClick(c,b.dataset.abFeature);
    renderActionBar();renderCombat();draw()});
  // 📌 3A: fixar/desafixar direto da barra.
  el.querySelectorAll('[data-ab-pin]').forEach(b=>b.onclick=()=>{
    const parts=b.dataset.abPin.split('|');
    if(c&&parts.length===2&&typeof togglePin==='function')
      togglePin(c,parts[0],parts.slice(1).join('|'));
    renderActionBar()});
  if(c)bindMacroPinButtons(el,c.id);
  const endBtn=el.querySelector('#ab-end-turn');
  if(endBtn)endBtn.onclick=()=>{
    if(isGM()){advanceTurn();return}
    if(typeof syncPlayerAction==='function')
      syncPlayerAction({type:'endTurn',tokenId:t.id});
    showToast('⏭ Turno encerrado — passando para o próximo…')};
  const resetBtn=el.querySelector('#ab-reset-econ');
  if(resetBtn)resetBtn.onclick=()=>{resetEcon(entry);save();
    renderActionBar();renderCombat();draw();
    addChat('Sistema','↩️ Ações e movimento de <b>'+esc(t.name)+'</b> devolvidos pelo mestre.')};
  const sheetBtn=el.querySelector('#ab-sheet');
  if(sheetBtn&&c)sheetBtn.onclick=()=>openSheetWindow(c.id)}
// Clique num botão de característica (barra de ações/fixados):
// algumas pedem uma escolha rápida antes de aplicar (anim12).
function handleFeatureBarClick(c,featureKey){
  if(typeof useClassFeature!=='function')return;
  if(featureKey==='forma-selvagem'
     &&!(typeof isWildShaped==='function'&&isWildShaped(c))){
    const forms=(typeof WILD_SHAPE_FORMS!=='undefined')
      ?Object.entries(WILD_SHAPE_FORMS)
        .filter(([k])=>wildShapeAllowed(c,k))
        .map(([k,f])=>k+' = '+f.name).join(' · '):'';
    const pick=prompt('🐺 Forma Selvagem — escolha a forma:\n'+forms,
      'lobo');
    if(pick===null)return;
    useClassFeature(c,'forma-selvagem',
      {formKey:String(pick).trim().toLowerCase()});return}
  if(featureKey==='feit-converter'){
    const mode=prompt('✨ Fonte de Magia:\n'
      +'criar N = gasta pontos e cria espaço de nível N (1-5)\n'
      +'quebrar N = consome espaço livre de nível N e devolve N '
      +'pontos\nEx.: "criar 2" ou "quebrar 3"','criar 1');
    if(mode===null)return;
    const m=String(mode).trim().toLowerCase()
      .match(/^(criar|quebrar)\s*([1-5])$/);
    if(!m){showToast('✨ Formato: "criar N" ou "quebrar N" (N de 1 a 5).');return}
    useClassFeature(c,'feit-converter',
      {convMode:m[1],slotLevel:+m[2]});return}
  if(featureKey==='recuperacao-arcana'){
    const spec=prompt('📖 Recuperação Arcana — liste os níveis dos '
      +'espaços a recuperar, somando até metade do seu nível '
      +'(ex.: "1,1,2"):','1');
    if(spec===null)return;
    useClassFeature(c,'recuperacao-arcana',{spec:String(spec)});return}
  if(featureKey==='imposicao'){
    const left=(()=>{const r=(c.resources||[])
      .find(x=>/imposi/i.test(x.name||''));return r?r.total-r.used:0})();
    const amt=prompt('🤲 Imposição de Mãos — quantos PV curar da '
      +'reserva ('+left+' disponíveis)? Vazio = tudo.',
      String(left));
    if(amt===null)return;
    useClassFeature(c,'imposicao',
      {amount:Math.max(0,Math.round(+amt||0))});return}
  // ETAPA 4: escolhas das características novas.
  if(featureKey==='presenca-feerica'||featureKey==='delirio-sombrio'){
    const pick=prompt((featureKey==='presenca-feerica'
        ?'💫 Presença Feérica':'🌀 Delírio Sombrio')
      +' — as criaturas afetadas ficam:\n'
      +'E = enfeitiçadas · A = amedrontadas','E');
    if(pick===null)return;
    useClassFeature(c,featureKey,
      {mode:/^a/i.test(String(pick).trim())
        ?'amedrontado':'enfeiticado'});return}
  if(featureKey==='resistencia-infera'){
    const pick=prompt('😈 Resistência Ínfera — resistir a qual '
      +'tipo de dano até o próximo descanso?\n(fogo, gélido, '
      +'ácido, elétrico, trovejante, veneno, radiante, necrótico, '
      +'psíquico, força, contundente, cortante ou perfurante)',
      'fogo');
    if(pick===null)return;
    useClassFeature(c,'resistencia-infera',
      {dmgType:String(pick).trim()});return}
  if(featureKey==='vinculo-arma'){
    const armas=(c.attacks||[]).filter(a=>a.id!=='desarmado')
      .map(a=>a.name).join(' · ');
    const pick=prompt('🗡️ Vínculo com Arma — vincular qual arma '
      +'(até 2)?\n'+armas,(c.attacks||[]).find(a=>a.id!=='desarmado')
        ?.name||'');
    if(pick===null)return;
    useClassFeature(c,'vinculo-arma',
      {weaponName:String(pick).trim()});return}
  useClassFeature(c,featureKey,{})}
// Fonte de luz do token: preset define raios; personalizada usa os campos.
function setTokenLight(t,kind,on){
  if(LIGHT_PRESETS[kind]===undefined)kind='';
  t.lightKind=kind;
  if(kind&&kind!=='custom'){
    t.lightBrightM=LIGHT_PRESETS[kind].bright;
    t.lightDimM=LIGHT_PRESETS[kind].dim}
  if(on!==undefined)t.lightOn=!!on;
  else if(kind)t.lightOn=true;
  invalidateVision();save();renderEditor();draw();
  if(typeof syncPlayerAction==='function')
    syncPlayerAction({type:'tokenLight',sceneId:scene().id,tokenId:t.id,
      lightBrightM:t.lightBrightM||0,lightDimM:t.lightDimM||0,
      lightKind:t.lightKind,lightOn:t.lightOn!==false})}
function lightSelectHtml(t,id){
  return '<select id="'+id+'" title="Fonte de luz deste token: tocha 6+6 m, lamparina 4,5+4,5 m, vela 1,5+1,5 m, magia Luz 6+6 m ou personalizada">'
    +Object.entries(LIGHT_PRESETS).map(([k,v])=>
      '<option value="'+k+'" '+((t.lightKind||'')===k?'selected':'')
      +'>'+v.label+'</option>').join('')+'</select>'}
function condGridHtml(t){
  const conds=tokenConds(t);
  return '<div class="condgrid">'+CONDITION_DEFS.map(cd=>
    '<button data-cond-toggle="'+cd[0]+'" class="'
    +(conds.includes(cd[0])?'on':'')+'" title="'+esc(cd[2])+': '
    +esc(cd[3])+'">'+cd[1]+' '+cd[2]+'</button>').join('')+'</div>'}
// ---------- Editor de token ----------
function renderEditor(){const el=$('#tokenEditor');const t=scene().tokens.find(x=>x.id===selId);
  renderActionBar();renderMacros();
  if(!t){el.style.display='none';el.innerHTML='';return}
  const multiHtml=selectedIds.size>1
    ?`<p class="small" style="border:1px solid var(--cya);border-radius:8px;padding:6px 8px;margin-bottom:8px">🧩 <b>${selectedIds.size} tokens selecionados</b> (grupo) — ficha/comandos são de <b>${esc(t.name)}</b>. Clique simples num token volta p/ seleção única.</p>`:'';
  if(viewAsPlayer||!canControl(t)){
    // Jogador clicando em NPC (ou prévia do mestre): só o visível —
    // nome e condições públicas, sem ficha/PV exato/CA secretos.
    if(!isPlayerView()){el.style.display='none';el.innerHTML='';return}
    const conds=(t.conditions||[]).map(k=>{const m=conditionDef(k);
      return m?m[1]+' '+m[2]:null}).filter(Boolean);
    el.style.display='block';
    el.innerHTML=`<h3 style="font-size:14px">👁️ ${esc(t.name)}</h3>
    <p class="small">${conds.length?'Condições visíveis: <b>'+esc(conds.join(' · '))+'</b>':'Sem condições visíveis.'}</p>
    <p class="small" style="margin-top:6px">Clique direito no token p/ marcar como alvo 🎯. A ficha dele é do mestre.</p>`;
    return}
  if(!isGM()){el.style.display='block';
    el.innerHTML=multiHtml+`<h3 style="font-size:14px">🎯 ${esc(t.name)} (você)</h3>
    <p class="small">Arraste o token no mapa para se mover. PV: <b>${t.hp}/${t.hpMax}</b>${(t.hpTemp||0)>0?' (+'+t.hpTemp+' temporário)':''} · CA ${t.ac}</p>
    <div class="grid3"><div><label>PV atual</label><input type="number" id="te-hp" value="${t.hp}"></div>
    <div><label>PV temporário</label><input type="number" id="te-temp" min="0" value="${t.hpTemp||0}" title="PV temporário: absorve o dano primeiro"></div>
    <div><label>Quantidade</label><input type="number" id="te-amt" value="5"></div></div>
    <div class="row" style="margin-top:8px"><button id="te-dmg" title="Aplicar dano ao seu personagem">− Dano</button>
    <button id="te-heal" title="Curar seu personagem">+ Cura</button></div>
    <label>Fonte de luz</label>${lightSelectHtml(t,'te-light-kind')}
    <div class="row" style="margin-top:6px"><button id="te-torch" title="Ligar/desligar a luz deste token (tocha, lamparina, vela...)">${t.lightOn!==false&&(t.lightBrightM||0)>0?'🔦 Apagar luz':'🔦 Acender luz'}</button></div>
    <p class="small" style="margin-top:6px">Luz: ${t.lightBrightM||0} m plena + ${t.lightDimM||0} m penumbra · Visão no escuro: ${Math.max(t.darkvisionM||0,(charOfToken(t)||{}).darkvisionM||0)} m</p>
    <label>Condições (clique para ligar/desligar)</label>${condGridHtml(t)}
    <label>Retrato do seu personagem</label>
    <input type="file" id="te-img-player" accept="image/*" title="Enviar a imagem do seu personagem (vira o token redondo no mapa)">`;
    const pushHp=()=>{syncCharHp(t);save();renderEditor();renderChars();draw();
      if(typeof syncPlayerAction==='function')syncPlayerAction({type:'tokenHp',sceneId:scene().id,tokenId:t.id,hp:t.hp,hpTemp:t.hpTemp||0})};
    $('#te-hp').onchange=e=>{t.hp=Math.max(0,Math.min(t.hpMax,Math.round(+e.target.value||0)));pushHp()};
    $('#te-temp').onchange=e=>{t.hpTemp=Math.max(0,+e.target.value||0);pushHp()};
    $('#te-dmg').onclick=()=>{damageToken(t,+$('#te-amt').value||0);pushHp()};
    $('#te-heal').onclick=()=>{healToken(t,+$('#te-amt').value||0);pushHp()};
    $('#te-torch').onclick=()=>{
      if(!t.lightKind)setTokenLight(t,'tocha',true);
      else setTokenLight(t,t.lightKind,!(t.lightOn!==false&&(t.lightBrightM||0)>0))};
    const lk=$('#te-light-kind');
    if(lk)lk.onchange=e=>setTokenLight(t,e.target.value,
      e.target.value?true:t.lightOn);
    el.querySelectorAll('[data-cond-toggle]').forEach(b=>
      b.onclick=()=>toggleTokenCondition(t,b.dataset.condToggle));
    const imgInput=$('#te-img-player');
    if(imgInput)imgInput.onchange=e=>{const f=e.target.files[0];if(!f)return;
      const url=URL.createObjectURL(f),im=new Image();
      im.onload=()=>{const cv2=document.createElement('canvas');
        cv2.width=cv2.height=256;const x2=cv2.getContext('2d');
        const side=Math.min(im.naturalWidth,im.naturalHeight);
        x2.drawImage(im,(im.naturalWidth-side)/2,0,side,side,0,0,256,256);
        URL.revokeObjectURL(url);
        const data=cv2.toDataURL('image/jpeg',.85),ch=charOfToken(t);
        t.img=data;t.imgOff=false;
        if(ch){ch.img=data;ch.imgOff=false;
          if(typeof syncPlayerAction==='function')
            syncPlayerAction({type:'charUpdate',charId:ch.id,
              patch:{img:data,imgOff:false}})}
        save();renderEditor();renderChars();draw()};
      im.onerror=()=>{URL.revokeObjectURL(url);alert('Não consegui ler essa imagem.')};
      im.src=url};
    return}
  el.style.display='block';
  el.innerHTML=multiHtml+`<h3 style="font-size:14px">🎯 ${esc(t.name)} — token selecionado</h3>
  <label>Nome</label><input id="te-name" value="${esc(t.name)}">
  <div class="grid3">
    <div><label>PV atual</label><input type="number" id="te-hp" value="${t.hp}"></div>
    <div><label>PV máx</label><input type="number" id="te-hpmax" value="${t.hpMax}"></div>
    <div><label>PV temporário</label><input type="number" id="te-temp" min="0" value="${t.hpTemp||0}" title="PV temporário: absorve o dano primeiro"></div>
    <div><label>CA</label><input type="number" id="te-ac" value="${t.ac}"></div>
    <div><label>Mod. iniciativa</label><input type="number" id="te-init" value="${t.initMod}" title="Token com ficha: total da ficha (DES + outros); editar aqui ajusta o campo 'outros' da ficha"></div>
    <div><label>Tamanho</label><select id="te-size"><option value="1" ${t.size===1?'selected':''}>1×1</option><option value="2" ${t.size===2?'selected':''}>2×2</option><option value="3" ${t.size===3?'selected':''}>3×3</option></select></div>
    <div><label>Cor do anel</label><input type="color" id="te-color" value="${t.color}" style="height:34px;padding:2px"></div>
  </div>
  <div class="row" style="margin-top:8px">
    <button id="te-dmg">− Dano</button><input type="number" id="te-amt" value="5" style="flex:.6"><button id="te-heal">+ Cura</button>
  </div>
  <div class="grid3">
    <div><label>Luz clara (m)</label><input type="number" id="te-light-bright" min="0" step="1.5" value="${t.lightBrightM||0}" title="Raio de luz clara emitido pelo token, em metros"></div>
    <div><label>Penumbra extra (m)</label><input type="number" id="te-light-dim" min="0" step="1.5" value="${t.lightDimM||0}" title="Raio extra de penumbra além da luz clara, em metros"></div>
    <div><label>Visão no escuro (m)</label><input type="number" id="te-darkvision" min="0" step="1.5" value="${t.darkvisionM||0}" title="Darkvision em metros (0 = não tem)"></div>
  </div>
  <label>Fonte de luz</label>${lightSelectHtml(t,'te-light-kind')}
  <div class="row" style="margin-top:6px">
    <button id="te-torch" title="Ligar/desligar a luz deste token">${t.lightOn!==false&&(t.lightBrightM||0)>0?'🔦 Apagar luz':'🔦 Acender luz'}</button>
    <button id="te-light-off" title="Remover a fonte de luz deste token">🌑 Sem luz</button>
  </div>
  <label>Condições (clique para ligar/desligar)</label>${condGridHtml(t)}
  <label>Imagem do token (retrato redondo no mapa)</label>
  <div class="row">
    <input type="file" id="te-img" accept="image/*" style="flex:1" title="Trocar o retrato deste token (vale para todos os tokens da ficha)">
    <button id="te-img-off" title="Voltar para as iniciais, sem retrato">Sem imagem</button>
  </div>
  <div class="row" style="margin-top:6px">
    <button id="te-vis">${t.visible?'👁️ Visível p/ jogadores':'🙈 Oculto p/ jogadores'}</button>
    <button id="te-init-add">⚔️ P/ iniciativa</button>
    <button id="te-del" style="color:var(--red)">🗑️ Remover</button>
  </div>`;
  const upd=()=>{t.name=$('#te-name').value;t.hpMax=Math.max(1,+$('#te-hpmax').value||1);
    t.hp=Math.max(0,Math.min(t.hpMax,Math.round(+$('#te-hp').value||0)));
    t.hpTemp=Math.max(0,+$('#te-temp').value||0);
    t.ac=+$('#te-ac').value||10;t.initMod=+$('#te-init').value||0;t.size=+$('#te-size').value;
    const chInit=charOfToken(t);if(chInit)chInit.initOther=t.initMod-modOf(chInit.attrs.DES);
    t.color=$('#te-color').value;
    const tc=charOfToken(t);
    if(tc&&typeof setCharColor==='function'
       &&/^#[0-9a-fA-F]{6}$/.test(t.color))
      setCharColor(tc,t.color,{light:true});
    t.lightBrightM=Math.max(0,+$('#te-light-bright').value||0);
    t.lightDimM=Math.max(0,+$('#te-light-dim').value||0);
    if(t.lightBrightM+t.lightDimM>0&&!t.lightKind)t.lightKind='custom';
    t.darkvisionM=Math.max(0,+$('#te-darkvision').value||0);
    const ch=charOfToken(t);if(ch)ch.darkvisionM=t.darkvisionM;
    invalidateVision();syncCharHp(t);save();draw()};
  ['te-name','te-hp','te-hpmax','te-temp','te-ac','te-init','te-size','te-color','te-light-bright','te-light-dim','te-darkvision'].forEach(id=>{$('#'+id).oninput=upd;$('#'+id).onchange=upd});
  $('#te-torch').onclick=()=>{
    if(!t.lightKind)setTokenLight(t,'tocha',true);
    else setTokenLight(t,t.lightKind,!(t.lightOn!==false&&(t.lightBrightM||0)>0))};
  $('#te-light-off').onclick=()=>{t.lightBrightM=0;t.lightDimM=0;
    setTokenLight(t,'',false)};
  const lk2=$('#te-light-kind');
  if(lk2)lk2.onchange=e=>setTokenLight(t,e.target.value,
    e.target.value?true:t.lightOn);
  el.querySelectorAll('[data-cond-toggle]').forEach(b=>
    b.onclick=()=>toggleTokenCondition(t,b.dataset.condToggle));
  $('#te-dmg').onclick=()=>{damageToken(t,+$('#te-amt').value||0);save();renderEditor();renderChars();draw()};
  $('#te-heal').onclick=()=>{healToken(t,+$('#te-amt').value||0);save();renderEditor();renderChars();draw()};
  const applyTokenImg=(img,off)=>{t.img=img;t.imgOff=!!off;
    const ch=charOfToken(t);
    if(ch){ch.img=img;ch.imgOff=!!off;
      S.scenes.forEach(sc=>sc.tokens.forEach(x=>{if(x.charId===ch.id){x.img=img;x.imgOff=!!off}}))}
    save();renderEditor();renderChars();draw()};
  $('#te-img').onchange=e=>{const f=e.target.files[0];if(!f)return;
    const url=URL.createObjectURL(f),im=new Image();
    im.onload=()=>{const cv2=document.createElement('canvas');cv2.width=cv2.height=256;
      const x2=cv2.getContext('2d'),side=Math.min(im.naturalWidth,im.naturalHeight);
      x2.drawImage(im,(im.naturalWidth-side)/2,0,side,side,0,0,256,256);
      URL.revokeObjectURL(url);
      applyTokenImg(cv2.toDataURL('image/jpeg',.85),false);
      addChat('Sistema','🖼️ Retrato do token de <b>'+esc(t.name)+'</b> atualizado.')};
    im.onerror=()=>{URL.revokeObjectURL(url);alert('Não consegui ler essa imagem.')};
    im.src=url};
  $('#te-img-off').onclick=()=>applyTokenImg('',true);
  $('#te-vis').onclick=()=>{t.visible=!t.visible;save();renderEditor();draw()};
  $('#te-del').onclick=()=>{pushUndo('apagar token');scene().tokens=scene().tokens.filter(x=>x.id!==t.id);selectedIds.delete(t.id);selId=null;save();renderEditor();draw()};
  $('#te-init-add').onclick=()=>{addToInit(t);switchTab('combat')};
}

// ---------- Menu rápido do token (HUD, clique direito) ----------
// Duplicar token: a cópia nasce INDEPENDENTE. Se o token tem ficha
// (charId), a cópia ganha uma ficha NOVA (id novo, cópia profunda dos
// valores atuais): PV, CA, condições, efeitos, magias/espaços e
// inventário de um não afetam o outro. Referências internas à ficha
// antiga dentro da cópia (ex.: casterCharId de efeito) são remapeadas
// para o id novo. Sem ficha, o token já guarda o próprio PV e a cópia
// profunda basta.
function remapCharIdRefs(node,oldId,newId){
  if(!node||typeof node!=='object')return;
  if(Array.isArray(node)){node.forEach(v=>remapCharIdRefs(v,oldId,newId));return}
  Object.keys(node).forEach(k=>{const v=node[k];
    if(v===oldId)node[k]=newId;
    else if(v&&typeof v==='object')remapCharIdRefs(v,oldId,newId)})}
function duplicateTokenIndependent(t){
  if(!t)return null;
  const c=JSON.parse(JSON.stringify(t));
  c.id=uid();c.x+=1;c.name=t.name+' (cópia)';c.targets=[];
  const origChar=(t.charId&&typeof charOfToken==='function')
    ?charOfToken(t):null;
  if(origChar){
    const nc=JSON.parse(JSON.stringify(origChar));
    nc.id=uid();nc.name=c.name;
    remapCharIdRefs(nc,origChar.id,nc.id);
    S.chars.push(nc);
    c.charId=nc.id;
    c.hp=nc.hp;c.hpTemp=nc.hpTemp||0;
    if(typeof effectiveHpMax==='function')c.hpMax=effectiveHpMax(nc);
    c.ac=nc.ac;
    if(Array.isArray(nc.conditions))c.conditions=[...nc.conditions];
    remapCharIdRefs(c,origChar.id,nc.id)}
  else c.charId=null;
  scene().tokens.push(c);selId=c.id;
  save();renderEditor();
  if(typeof renderChars==='function')renderChars();
  draw();
  return c}
function hideTokenHud(){const el=$('#tokenHud');if(el)el.style.display='none'}
function tokenSync(t){syncCharHp(t);save();renderEditor();renderChars();draw();
  if(typeof syncPlayerAction==='function')
    syncPlayerAction({type:'tokenHp',sceneId:scene().id,tokenId:t.id,hp:t.hp,hpTemp:t.hpTemp||0})}
function showTokenHud(t,sx,sy){const el=$('#tokenHud');const gm=isGM()&&!viewAsPlayer;
  const mine=canControl(t);
  if(!gm&&!mine&&!(SESSION&&!S.paused)){ // jogador em token alheio: só alvo
  }
  const conds=t.conditions||[];
  const targeted=SESSION&&(t.targets||[]).includes(SESSION.userId);
  const hudChar=charOfToken(t);if(hudChar)migrateCharStage3(hudChar);
  const deathHtml=hudChar&&hudChar.kind==='player'&&t.hp<=0?`
    <div style="border:1px solid var(--red);border-radius:8px;padding:7px;margin:7px 0">
      <b>💀 Testes de morte</b>
      <div class="deathdots" style="margin:5px 0">
        <span class="small">Sucessos</span>
        ${[0,1,2].map(i=>`<span class="deathdot ${i<hudChar.deathSaves.success?'s-on':''}" style="display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--line)">${i<hudChar.deathSaves.success?'✓':''}</span>`).join('')}
        <span class="small">Falhas</span>
        ${[0,1,2].map(i=>`<span class="deathdot ${i<hudChar.deathSaves.fail?'f-on':''}" style="display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--line)">${i<hudChar.deathSaves.fail?'✕':''}</span>`).join('')}
      </div>
      <p class="small">${hudChar.deathSaves.dead?'☠️ Morto (3 falhas).'
        :hudChar.deathSaves.stable?'✅ Estabilizado — inconsciente, fora de perigo.'
        :'10+ sucesso · 9− falha · 1 = 2 falhas · 20 = volta com 1 PV.'}</p>
      ${(mine||gm)&&!hudChar.deathSaves.dead&&!hudChar.deathSaves.stable
        ?'<button id="hud-death" style="width:100%;margin-top:5px" title="Rolar teste de morte (d20)">🎲 Rolar teste de morte</button>':''}
    </div>`:'';
  const concHtml=hudChar&&hudChar.concentratingOn
    ?`<p class="small" style="margin-top:6px">🧠 Concentrando em <b>${esc(hudChar.concentratingOn)}</b></p>`:'';
  const fxList=effectsOfToken(t);
  const fxHtml=fxList.length?`<p class="small" style="margin-top:6px">✨ <b>Efeitos ativos:</b><br>${
    fxList.map(e=>esc(e.icon||'✨')+' <b>'+esc(e.name)+'</b>'
      +(e.casterName?' (de '+esc(e.casterName)+')':'')
      +' · '+esc(e.durationLabel||'')
      +(e.concentration?' · 🧠':'')).join('<br>')}</p>`:'';
  const hideNpcHp=isPlayerView()&&(!hudChar||hudChar.kind!=='player');
  const bandLabel={inteiro:'❤️ Inteiro',leve:'🩹 Levemente ferido',
    ferido:'🩸 Ferido',grave:'💔 Gravemente ferido',caido:'💀 Caído'}
    [t.hpBand||hpBandFor(t)]||'';
  el.innerHTML=`<h4>${esc(t.name)} ${t.hp<=0?'💀':''}
    <button id="hud-x" style="float:right;padding:2px 8px" title="Fechar menu">✕</button></h4>
    ${hideNpcHp?`<p class="small" style="margin:4px 0">${bandLabel}
      · PV exato e CA de NPC/monstro são do mestre.</p>`:`
    <div class="grid2">
      <div><label>PV atual</label><input type="number" id="hud-hp" value="${t.hp}" ${mine||gm?'':'disabled'}></div>
      <div><label>PV temporário</label><input type="number" id="hud-temp" min="0" value="${t.hpTemp||0}" ${mine||gm?'':'disabled'} title="PV temporário: absorve o dano primeiro"></div>
      <div><label>PV máx</label><input type="number" id="hud-hpmax" value="${t.hpMax}" ${gm?'':'disabled'}></div>
      <div><label>CA${effectiveAcForToken(t)!==t.ac?' efetiva '+effectiveAcForToken(t)+' (base)':''}</label><input type="number" id="hud-ac" value="${t.ac}" ${gm?'':'disabled'} title="CA base editável; efeitos ativos somam por cima"></div>
      <div><label>🪽 Altitude (m)</label><input type="number" id="hud-alt" min="0" value="${tokenAltitudeM(t)}" ${mine||gm?'':'disabled'} title="Altitude de voo em metros: 0 = chão (selo some). Aparece como +Xm ao lado do nome; a +3 m ou mais, voa por cima das paredes e a distância vira 3D"></div>
    </div>`}
    ${(mine||gm)?`<div class="row" style="margin-top:8px">
      <button id="hud-dmg" title="Aplicar dano">− Dano</button>
      <input type="number" id="hud-amt" value="5" style="flex:.6" title="Quantidade de dano/cura">
      <button id="hud-heal" title="Curar">+ Cura</button></div>
    <label>Condições (clique para ligar/desligar)</label>
    <div class="cond">${CONDITION_DEFS.map(c=>
      `<button data-cond="${c[0]}" class="${conds.includes(c[0])?'on':''}" title="${esc(c[2])}: ${esc(c[3])}">${c[1]} ${c[2]}</button>`).join('')}</div>`:''}
    ${(mine||gm)?`<div class="row" style="margin-top:6px">
      <button id="hud-torch" title="Ligar/desligar a luz deste token (tocha 6+6 m por padrão; fonte no editor do token)">${t.lightOn!==false&&(t.lightBrightM||0)>0?'🔦 Apagar luz':'🔦 Acender luz'}</button>
      <span class="small" style="align-self:center">${t.lightKind?esc((LIGHT_PRESETS[t.lightKind]||{}).label||t.lightKind):'Sem fonte'} · ${t.lightBrightM||0}+${t.lightDimM||0} m · Escuro ${Math.max(t.darkvisionM||0,(charOfToken(t)||{}).darkvisionM||0)} m</span></div>`:''}
    <div class="row" style="flex-wrap:wrap">
      <button id="hud-target" title="Marcar/desmarcar este token como seu alvo">${targeted?'🎯 Alvo (remover)':'🎯 Marcar alvo'}</button>
      ${gm?`<button id="hud-vis" title="Ocultar/mostrar para os jogadores">${t.visible?'🙈 Ocultar':'👁️ Mostrar'}</button>
      <button id="hud-init" title="Enviar para o rastreador de iniciativa">⚔️ Iniciativa</button>
      <button id="hud-dup" title="Duplicar este token">⧉ Duplicar</button>
      <button id="hud-del" style="color:var(--red)" title="Excluir este token">🗑️ Excluir</button>`:''}
    </div>
    ${deathHtml}${concHtml}${fxHtml}
    ${!t.visible&&gm?'<p class="small" style="margin-top:6px">🙈 Oculto: só você vê este token.</p>':''}`;
  const stage=$('#stage').getBoundingClientRect();
  el.style.display='block';
  el.style.left=clamp(sx+10,4,Math.max(4,stage.width-el.offsetWidth-4))+'px';
  el.style.top=clamp(sy+10,4,Math.max(4,stage.height-Math.min(el.offsetHeight,stage.height-8)-4))+'px';
  const q=id=>el.querySelector(id);
  q('#hud-x').onclick=hideTokenHud;
  if(q('#hud-hp'))q('#hud-hp').onchange=e=>{t.hp=Math.max(0,Math.min(t.hpMax,Math.round(+e.target.value||0)));tokenSync(t);showTokenHud(t,sx,sy)};
  if(q('#hud-temp'))q('#hud-temp').onchange=e=>{t.hpTemp=Math.max(0,+e.target.value||0);tokenSync(t);showTokenHud(t,sx,sy)};
  if(q('#hud-hpmax'))q('#hud-hpmax').onchange=e=>{t.hpMax=Math.max(1,+e.target.value||1);tokenSync(t)};
  if(q('#hud-ac'))q('#hud-ac').onchange=e=>{t.ac=+e.target.value||10;tokenSync(t)};
  if(q('#hud-alt'))q('#hud-alt').onchange=e=>{
    setTokenAltitude(t,+e.target.value||0);tokenSync(t);
    if(!isGM()&&typeof syncPlayerAction==='function')
      syncPlayerAction({type:'tokenAltitude',sceneId:scene().id,
        tokenId:t.id,altitudeM:tokenAltitudeM(t)});
    showTokenHud(t,sx,sy)};
  if(q('#hud-dmg'))q('#hud-dmg').onclick=()=>{damageToken(t,+q('#hud-amt').value||0);tokenSync(t);showTokenHud(t,sx,sy)};
  if(q('#hud-heal'))q('#hud-heal').onclick=()=>{healToken(t,+q('#hud-amt').value||0);tokenSync(t);showTokenHud(t,sx,sy)};
  el.querySelectorAll('[data-cond]').forEach(b=>b.onclick=()=>{
    toggleTokenCondition(t,b.dataset.cond);showTokenHud(t,sx,sy)});
  if(q('#hud-torch'))q('#hud-torch').onclick=()=>{
    if(!t.lightKind)setTokenLight(t,'tocha',true);
    else setTokenLight(t,t.lightKind,!(t.lightOn!==false&&(t.lightBrightM||0)>0));
    showTokenHud(t,sx,sy)};
  if(q('#hud-death'))q('#hud-death').onclick=()=>{
    if(hudChar)performDeathSave(hudChar,{});hideTokenHud()};
  q('#hud-target').onclick=()=>{if(!SESSION)return;t.targets=t.targets||[];
    t.targets=t.targets.includes(SESSION.userId)
      ?t.targets.filter(x=>x!==SESSION.userId):[...t.targets,SESSION.userId];
    save();draw();showTokenHud(t,sx,sy);
    if(typeof syncPlayerAction==='function')
      syncPlayerAction({type:'tokenTarget',sceneId:scene().id,tokenId:t.id,on:t.targets.includes(SESSION.userId)})};
  if(q('#hud-vis'))q('#hud-vis').onclick=()=>{t.visible=!t.visible;save();renderEditor();renderCombat();draw();showTokenHud(t,sx,sy)};
  if(q('#hud-init'))q('#hud-init').onclick=()=>{addToInit(t);hideTokenHud();switchTab('combat')};
  if(q('#hud-dup'))q('#hud-dup').onclick=()=>{duplicateTokenIndependent(t);hideTokenHud()};
  if(q('#hud-del'))q('#hud-del').onclick=()=>{pushUndo('apagar token');scene().tokens=scene().tokens.filter(x=>x.id!==t.id);selectedIds.delete(t.id);
    selId=null;save();renderEditor();draw();hideTokenHud()};
}
// ---------- Modo simples (preferência só deste navegador) ----------
function applySimpleMode(on,savePref){
  document.body.classList.toggle('simple',!!on);
  const b=$('#btnSimple');
  if(b){b.classList.toggle('on',!!on);
    b.textContent=on?'🧹 Modo simples: ligado':'🧹 Modo simples'}
  if(on)switchTab('chat');
  if(savePref){try{localStorage.setItem('vtt-modo-simples',on?'1':'0')}catch(e){}}
  resize()}
function refreshFxBtn(){const b=$('#btnFx');if(b)b.textContent=fxEnabled?'✨ Efeitos: on':'✨ Efeitos: off'}
refreshFxBtn();
$('#btnFx').onclick=()=>{fxEnabled=!fxEnabled;
  try{localStorage.setItem('vtt-efeitos',fxEnabled?'1':'0')}catch(e){}
  if(!fxEnabled)fxEvents=[];refreshFxBtn();draw();
  showToast(fxEnabled?'✨ Efeitos de magia ligados.':'✨ Efeitos de magia desligados (neste navegador).')};
$('#btnSimple').onclick=()=>
  applySimpleMode(!document.body.classList.contains('simple'),true);
// ---------- Pausa e ver como jogador ----------
$('#btnPause').onclick=()=>{if(!isGM())return;S.paused=!S.paused;save();applyPermissions();
  addChat('Sistema',S.paused?'⏸️ <b>Jogo pausado</b> pelo mestre.':'▶️ Jogo retomado!')};
$('#btnPreview').onclick=()=>{if(!isGM())return;viewAsPlayer=true;hideTokenHud();invalidateVision();applyPermissions();renderCombat();renderCompendium();draw()};
$('#btnPreviewBack').onclick=()=>{viewAsPlayer=false;invalidateVision();applyPermissions();renderCombat();renderCompendium();draw()};
// ---------- Quem está online ----------
function renderOnlineBox(){const el=$('#onlineBox');if(!el)return;
  if(FB.connected&&FB.online&&FB.online.length){
    el.innerHTML='👥 Online:<br>'+FB.online.map(n=>'• '+esc(n)).join('<br>')}
  else el.textContent=SESSION?'👥 '+(isGM()?'👑 ':'🧙 ')+SESSION.name+(FB.connected?'':' (local)'):'👥 —'}
// ---------- Barra de macros (hotbar estilo Foundry) ----------
// Desenho: a barra mora NO PERSONAGEM (c.macroBar, sincronizada na ficha).
// Jogador ve sempre a barra do personagem dele; o mestre ve a barra do
// token selecionado e, sem personagem selecionado, uma barra pessoal
// (localStorage deste navegador, semeada dos macros antigos vtt-macros).
let macroEditMode=false;
function macroPinBtn(kind,ref,name){
  return `<button class="pinbtn ab-pin" data-pin-macro="${kind}|${esc(ref)}" title="📌 Adicionar &quot;${esc(name)}&quot; à barra de macros embaixo do mapa (teclas 1-0)">📌</button>`}
function charMacroSlots(c){migrateCharStage3(c);
  return c.macroBar?[...c.macroBar]:defaultMacroSlots()}
function personalMacroKey(){
  return 'vtt-macro-bar-'+(SESSION?SESSION.userId:'anon')}
function personalMacroSlots(){
  try{const m=JSON.parse(localStorage.getItem(personalMacroKey()));
    const clean=sanitizeMacroBar(m);if(clean)return clean}catch(e){}
  try{const old=JSON.parse(localStorage.getItem('vtt-macros'));
    if(Array.isArray(old)&&old.length)
      return Array.from({length:MACRO_SLOT_COUNT},(_,i)=>old[i]
        ?{kind:'roll',ref:'',label:String(old[i][0]||'Rolagem').slice(0,40),
          formula:String(old[i][1]||'1d20').slice(0,30)}:null)}catch(e){}
  return defaultMacroSlots()}
function macroBarContext(){
  if(!SESSION)return null;
  if(!isGM()){const c=myChar();
    if(c)return{char:c,slots:charMacroSlots(c),label:c.name};
    return{char:null,slots:personalMacroSlots(),label:SESSION.name}}
  const t=scene().tokens.find(x=>x.id===selId);
  const c=t?charOfToken(t):null;
  if(c)return{char:c,slots:charMacroSlots(c),label:c.name};
  return{char:null,slots:personalMacroSlots(),label:'Mestre (pessoal)'}}
function setMacroSlots(ctx,slots){
  const clean=sanitizeMacroBar(slots)||defaultMacroSlots();
  if(ctx.char){ctx.char.macroBar=clean;save();
    syncCharPatch(ctx.char,{macroBar:clean})}
  else{try{localStorage.setItem(personalMacroKey(),
    JSON.stringify(clean))}catch(e){}}
  renderMacros()}
function macroSame(a,b){return a&&b&&a.kind===b.kind&&a.ref===b.ref
  &&(a.kind!=='spell'||(a.slotLevel||0)===(b.slotLevel||0))
  &&(a.kind!=='roll'||a.formula===b.formula)}
function macroInfo(ctx,m){
  if(!m)return null;
  const c=ctx.char;
  const broken={icon:'❓',name:'(removido)',broken:true,
    tip:'Esta habilidade não existe mais na ficha. Clique direito (ou modo editar ✏️) para tirar do slot.'};
  if(m.kind==='roll')return{icon:'🎲',name:(m.label||'Rolagem').replace(/^[^\wÀ-ÿ]+/,''),
    tip:(m.label||'Rolagem')+': rolar '+m.formula+' no chat'};
  if(m.kind==='action'){const def=COMBAT_ACTIONS[m.ref];
    if(!def)return broken;
    return{icon:def.label.split(' ')[0],
      name:def.label.replace(/^[^\wÀ-ÿ]+/,''),
      tip:def.label+(def.kind==='move'?' — custa metade do deslocamento do turno'
        :' — gasta a '+econKindLabel(def.kind)+' do turno')}}
  if(!c)return broken;
  if(m.kind==='attack'){const a=c.attacks.find(x=>x.id===m.ref);
    if(!a)return broken;
    return{icon:'⚔️',name:a.name,
      tip:'Atacar com '+a.name+': d20 '+fmtMod(a.bonus)+' · dano '
        +a.dmgFormula+(a.dmgType?' '+a.dmgType:'')+' · alcance '
        +fmtM(a.rangeM)+' (sem alvo marcado, entra na mira)'}}
  if(m.kind==='spell'){const sp=c.spells.find(x=>x.id===m.ref);
    if(!sp)return broken;
    return{icon:'✨',name:sp.name,
      tip:'Conjurar '+sp.name+' ('+(sp.level===0?'truque'
        :'nível '+sp.level+(m.slotLevel&&m.slotLevel!==sp.level
          ?', espaço nv '+m.slotLevel:''))+', '
        +econKindLabel(spellActionKind(sp))+')'
        +(sp.dmgFormula&&sp.dmgFormula!=='0'?' · '
          +(sp.effect==='cura'?'cura ':'dano ')+sp.dmgFormula:'')
        +' · alcance '+spellRangeLabel(sp)}}
  if(m.kind==='skill'){const sk=skillByKey(m.ref);if(!sk)return broken;
    return{icon:'🎯',name:sk[1],
      tip:'Rolar '+sk[1]+' ('+sk[2]+') '+fmtMod(skillBonus(c,m.ref))}}
  if(m.kind==='save')return{icon:'🛡️',name:'Resist. '+m.ref,
    tip:'Rolar resistência de '+m.ref+' '+fmtMod(saveBonus(c,m.ref))};
  if(m.kind==='attr')return{icon:'💪',name:'Teste '+m.ref,
    tip:'Rolar teste de '+(ATTR_LABELS[m.ref]||m.ref)+' '
      +fmtMod(modOf(c.attrs[m.ref]))};
  if(m.kind==='init')return{icon:'⚡',name:'Iniciativa',
    tip:'Rolar iniciativa '+fmtMod(initiativeBonus(c))
      +' e entrar no rastreador'};
  if(m.kind==='resource'){const r=c.resources.find(x=>x.id===m.ref);
    if(!r)return broken;
    return{icon:'🔋',name:r.name,
      tip:'Usar 1× '+r.name+' ('+(r.total-r.used)+'/'+r.total
        +' restantes; volta no descanso '+r.recharge+')'}}
  return broken}
function pinMacro(charId,kind,ref,opts){opts=opts||{};
  const c=S.chars.find(x=>x.id===charId);if(!c)return false;
  const perm=charPermission(SESSION?SESSION.role:null,
    SESSION?SESSION.charId:null,c.id);
  if(!perm.edit){showToast('📌 Só o dono (ou o mestre) monta a barra de '+c.name+'.');
    return false}
  const entry=sanitizeMacroEntry({kind,ref,slotLevel:opts.slotLevel,
    label:opts.label,formula:opts.formula});
  if(!entry)return false;
  const slots=charMacroSlots(c);
  const ja=slots.findIndex(m=>macroSame(m,entry));
  const info=macroInfo({char:c},entry);
  const nome=info?info.name:ref;
  if(ja>=0){showToast('📌 '+nome+' já está na barra de '+c.name
    +' (tecla '+((ja+1)%10)+').');return false}
  let idx=opts.slotIndex;
  if(idx===undefined||idx===null)idx=slots.findIndex(m=>!m);
  if(idx<0){showToast('📌 Barra de '+c.name+' cheia (10 slots). '
    +'Remova um com clique direito ou arraste por cima de um slot.');
    return false}
  slots[idx]=entry;
  setMacroSlots({char:c},slots);
  showToast('📌 '+nome+' na barra de '+c.name+' — tecla '+((idx+1)%10)+'.');
  return true}
function removeMacroSlot(idx){
  const ctx=macroBarContext();if(!ctx||!ctx.slots[idx])return;
  const info=macroInfo(ctx,ctx.slots[idx]);
  ctx.slots[idx]=null;setMacroSlots(ctx,ctx.slots);
  showToast('🗑️ '+(info?info.name:'Macro')+' saiu da barra.')}
function executeMacroSlot(idx,ev){
  const ctx=macroBarContext();if(!ctx)return null;
  const m=ctx.slots[idx];if(!m)return null;
  if(macroEditMode){removeMacroSlot(idx);return null}
  const info=macroInfo(ctx,m);
  if(info&&info.broken){showToast('❓ '+(info.tip||'Macro quebrado.'));
    return null}
  const c=ctx.char;
  if(m.kind==='roll'){rollFormula(m.label||'Rolagem',m.formula);return m}
  if(!c){showToast('📌 Selecione um token com ficha para usar este macro.');
    return null}
  const tok=findCharToken(c);
  if(tok&&selId!==tok.id){selId=tok.id;selectedIds=new Set([tok.id]);renderEditor();draw()}
  let r=null;
  if(m.kind==='attack')r=requestAttack(c,m.ref,ev,{});
  else if(m.kind==='spell')r=requestCast(c,m.ref,ev,
    {slotLevel:m.slotLevel});
  else if(m.kind==='skill')r=performSheetRoll(c,'skill',m.ref,ev);
  else if(m.kind==='save')r=performSheetRoll(c,'save',m.ref,ev);
  else if(m.kind==='attr')r=performSheetRoll(c,'attr',m.ref,ev);
  else if(m.kind==='init')r=performSheetRoll(c,'init',null,ev);
  else if(m.kind==='action'){
    if(!tok){showToast('📌 '+c.name+' não tem token nesta cena.');return null}
    r=useCombatAction(tok,m.ref,{})}
  else if(m.kind==='resource'){
    const perm=charPermission(SESSION?SESSION.role:null,
      SESSION?SESSION.charId:null,c.id);
    const res=c.resources.find(x=>x.id===m.ref);
    if(!res){showToast('❓ Recurso não existe mais na ficha de '+c.name+'.');
      return null}
    if(!perm.edit){showToast('📌 Só o dono (ou o mestre) usa os recursos de '
      +c.name+'.');return null}
    if(res.used>=res.total){showToast('🔋 '+res.name+' esgotado ('
      +res.used+'/'+res.total+'). Volta no descanso '+res.recharge+'.');
      return null}
    res.used++;
    addChat(c.name,'🔋 Usou <b>'+esc(res.name)+'</b> — restam <b>'
      +(res.total-res.used)+'/'+res.total+'</b> (volta no descanso '
      +res.recharge+').');
    save();syncCharPatch(c,{resources:c.resources});
    renderChars();r=res}
  renderActionBar();renderCombat();renderMacros();
  return r}
function bindMacroPinButtons(root,charId){
  root.querySelectorAll('[data-pin-macro]').forEach(b=>{
    b.onclick=e=>{e.stopPropagation();
      const [kind,ref]=b.dataset.pinMacro.split('|');
      let slotLevel;
      if(kind==='spell'){const sel=root.querySelector(
        '[data-spell-slot="'+ref+'"]');
        if(sel)slotLevel=+sel.value}
      pinMacro(charId,kind,ref,{slotLevel})}});
  root.querySelectorAll('[data-macro-drag]').forEach(el=>{
    el.addEventListener('dragstart',e=>{
      const [kind,ref]=el.dataset.macroDrag.split('|');
      let slotLevel;
      if(kind==='spell'){const sel=root.querySelector(
        '[data-spell-slot="'+ref+'"]');
        if(sel)slotLevel=+sel.value}
      e.dataTransfer.setData('text/plain',JSON.stringify(
        {type:'pin',charId,kind,ref,slotLevel}));
      e.dataTransfer.effectAllowed='copy'})})}
function rollFormula(label,formula){const who=$('#chatName').value||'Mestre';
  const sec=isSecretRoll(),secNote=sec?'🤫 <span class="small">(rolagem secreta — só você vê)</span><br>':'';
  formula=String(formula).trim().toLowerCase();
  if(formula==='1d20adv'||formula==='d20adv'){const a=rollDie(20),b=rollDie(20);
    const pick=Math.max(a,b);
    addChat(who,secNote+`${esc(label)} — d20 vantagem: [${a}, ${b}] → <span class="big ${pick===20?'crit':pick===1?'fail':''}">${pick}</span>${pick===20?' 🌟 CRÍTICO!':pick===1?' 💀 FALHA CRÍTICA!':''}`,false,{secret:sec,dice:{rolls:[{sides:20,values:[a,b]}],total:pick,crit:pick===20,fail:pick===1,label}});return}
  const m=formula.match(/^(\d*)d(\d+)\s*([+-]\s*\d+)?$/);
  if(!m){addChat(who,esc(label)+': fórmula inválida "'+esc(formula)+'" (use ex.: 1d20+5)');return}
  const qty=clamp(+m[1]||1,1,50),sides=+m[2],mod=m[3]?parseInt(m[3].replace(/\s/g,'')):0;
  const rolls=[];for(let i=0;i<qty;i++)rolls.push(rollDie(sides));
  const total=rolls.reduce((a,b)=>a+b,0)+mod;
  const cls=sides===20&&qty===1?(rolls[0]===20?'crit':rolls[0]===1?'fail':''):'';
  addChat(who,secNote+`${esc(label)} — ${qty}d${sides}${mod?(mod>0?' + ':' − ')+Math.abs(mod):''}: [${rolls.join(', ')}]<br><span class="big ${cls}">${total}</span>${cls==='crit'?' 🌟 CRÍTICO!':cls==='fail'?' 💀 FALHA CRÍTICA!':''}`,false,{secret:sec,dice:{rolls:[{sides,values:rolls}],total,crit:cls==='crit',fail:cls==='fail',label}})}
function renderMacros(){const el=$('#macros');if(!el)return;
  const ctx=macroBarContext();
  if(!ctx){el.style.display='none';el.innerHTML='';return}
  el.style.display='flex';
  el.classList.toggle('editing',macroEditMode);
  const owner=ctx.char?'🧙 '+ctx.label:'👑 '+ctx.label;
  el.innerHTML=`<span class="macro-owner" ${ctx.char&&ctx.char.color?`style="color:${esc(ctx.char.color)};border-left:4px solid ${esc(ctx.char.color)};padding-left:6px"`:''} title="Barra de macros de ${esc(ctx.label)}${ctx.char?' (salva no personagem e sincronizada)':' (pessoal, só neste navegador)'}">${esc(owner)}</span>`
    +ctx.slots.map((m,i)=>{
      const info=macroInfo(ctx,m);
      const key=(i+1)%10;
      if(!m)return `<button class="macro-slot empty" data-macro-slot="${i}" title="Slot vazio (tecla ${key}): clique no 📌 de uma habilidade da ficha ou arraste uma habilidade para cá"><span class="mkey">${key}</span><span class="micon">·</span><span class="mname">vazio</span></button>`;
      return `<button class="macro-slot${info.broken?' broken':''}" data-macro-slot="${i}" draggable="true" title="${esc(info.tip)} · Tecla ${key} · Clique direito remove · Arraste para trocar de lugar"><span class="mkey">${key}</span><span class="micon">${info.icon}</span><span class="mname">${esc(info.name)}</span></button>`}).join('')
    +`<span class="macro-tools"><button id="macroAddRoll" title="Adicionar rolagem livre à barra (Nome|fórmula, ex.: Ataque|1d20+5)">➕</button><button id="macroEditMode" title="${macroEditMode?'Sair do modo editar':'Modo editar: clique num slot para remover (no celular, sem clique direito)'}">${macroEditMode?'✅':'✏️'}</button></span>`;
  el.querySelectorAll('[data-macro-slot]').forEach(b=>{
    const idx=+b.dataset.macroSlot;
    b.onclick=e=>executeMacroSlot(idx,e);
    b.oncontextmenu=e=>{e.preventDefault();removeMacroSlot(idx)};
    b.addEventListener('dragstart',e=>{
      e.dataTransfer.setData('text/plain',
        JSON.stringify({type:'slot',index:idx}));
      e.dataTransfer.effectAllowed='move'});
    b.addEventListener('dragover',e=>{e.preventDefault();
      b.classList.add('dragover')});
    b.addEventListener('dragleave',()=>b.classList.remove('dragover'));
    b.addEventListener('drop',e=>{e.preventDefault();
      b.classList.remove('dragover');
      let data=null;try{data=JSON.parse(
        e.dataTransfer.getData('text/plain'))}catch(_){}
      if(!data)return;
      const ctxNow=macroBarContext();if(!ctxNow)return;
      if(data.type==='slot'&&data.index!==idx){
        const slots=[...ctxNow.slots];
        [slots[idx],slots[data.index]]=[slots[data.index],slots[idx]];
        setMacroSlots(ctxNow,slots);return}
      if(data.type==='pin'){
        if(!ctxNow.char||data.charId!==ctxNow.char.id){
          const dono=S.chars.find(x=>x.id===data.charId);
          showToast('📌 Selecione o token de '
            +(dono?dono.name:'esse personagem')
            +' para montar a barra dele.');return}
        pinMacro(data.charId,data.kind,data.ref,
          {slotLevel:data.slotLevel,slotIndex:idx})}})});
  el.querySelector('#macroEditMode').onclick=()=>{
    macroEditMode=!macroEditMode;renderMacros();
    if(macroEditMode)showToast('✏️ Modo editar macros: clique num slot para remover. ✅ para sair.')};
  el.querySelector('#macroAddRoll').onclick=()=>{
    const ctxNow=macroBarContext();if(!ctxNow)return;
    const txt=prompt('Rolagem livre para a barra, no formato Nome|fórmula\nExemplos: Ataque|1d20+5 · Dano|2d6+3 · Vantagem|1d20adv','');
    if(txt===null)return;
    const parts=txt.split('|').map(x=>x.trim());
    if(parts.length<2||!parts[0]||!parts[1]){
      showToast('📌 Formato: Nome|fórmula (ex.: Ataque|1d20+5).');return}
    const entry={kind:'roll',ref:'',label:parts[0].slice(0,40),
      formula:parts[1].slice(0,30)};
    if(ctxNow.char)pinMacro(ctxNow.char.id,'roll','',
      {label:entry.label,formula:entry.formula});
    else{const slots=[...ctxNow.slots];
      const idx=slots.findIndex(m=>!m);
      if(idx<0){showToast('📌 Barra cheia (10 slots).');return}
      slots[idx]=entry;setMacroSlots(ctxNow,slots);
      showToast('📌 '+entry.label+' na barra — tecla '+((idx+1)%10)+'.')}}}

// ---------- Abas ----------
function switchTab(name){$$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===name));
  $$('.tabpage').forEach(p=>p.classList.toggle('on',p.id==='tab-'+name));
  // CORREÇÃO FINAL 3 (item 4): a barra de abas é uma linha só
  // com rolagem horizontal — a aba ativa rola p/ dentro da vista.
  const abBtn=$$('#tabs button').find(b=>b.dataset.tab===name);
  if(abBtn&&typeof abBtn.scrollIntoView==='function')
    try{abBtn.scrollIntoView({block:'nearest',inline:'nearest'})}catch(e){}
  // Aba Cena: a lista de áreas ativas se atualiza ao ABRIR a aba
  // (antes só renderizava ao conjurar/encerrar — área carregada da
  // mesa salva ficava invisível na aba, sem nem o título).
  if(name==='scene'&&typeof renderActiveAreas==='function')
    renderActiveAreas()}
$$('#tabs button').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
