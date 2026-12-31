/* As Chaves de Cinza — boot: só depois de todos os arquivos carregados,
   para migrate()/init() enxergarem todas as funções (como no arquivo único).
   Rede de segurança (auditoria D11/P0-3): init() e bootStorage() rodam
   isolados um do outro — se init() falhar, bootStorage() ainda roda
   (e vice-versa), o overlay "Carregando mesa…" sempre some e o erro
   aparece na tela em vez de travar a mesa em silêncio. */
function hideStorageOverlay(){
  const ov=document.getElementById('storageLoading');
  if(ov)ov.style.display='none'}
function showBootError(err){
  console.error('Falha na inicialização da mesa',err);
  const msg='⚠️ Algo falhou ao abrir a mesa ('
    +((err&&err.message)||err)+'). A mesa tenta continuar com o que '
    +'carregou; se algo faltar, recarregue a página.';
  if(typeof showToast==='function'){showToast(msg);return}
  let b=document.getElementById('bootError');
  if(!b){
    b=document.createElement('div');b.id='bootError';
    b.setAttribute('role','alert');
    b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);'
      +'bottom:14px;z-index:10000;max-width:min(94vw,560px);'
      +'background:#2e1b1b;color:#ffe4e6;border:1px solid #f43f5e;'
      +'border-radius:12px;padding:10px 14px;font-size:14px;'
      +'line-height:1.35;box-shadow:0 8px 30px rgba(0,0,0,.55)';
    document.body.appendChild(b)}
  b.textContent=msg}
function init(){migrate();renderAll();$('#journal').value=S.journal;resize();fitIfNeeded();draw();
  const bcw=$('#btnCombatWin');if(bcw)bcw.onclick=()=>toggleCombatWindow();
  const bcwf=$('#btnCombatWinFloat');if(bcwf)bcwf.onclick=()=>toggleCombatWindow();
  const bdw=$('#btnDetectWalls');if(bdw)bdw.onclick=()=>detectWallsForScene();
  applyPermissions();
  try{applySimpleMode(localStorage.getItem('vtt-modo-simples')==='1',false)}catch(e){}
  fbConnect();updateSyncUI()}
let bootInitError=null;
try{init()}catch(e){bootInitError=e}
try{
  const bootResult=bootStorage();
  if(bootResult&&typeof bootResult.catch==='function')
    bootResult.catch(e=>{
      console.warn('Falha ao carregar o salvamento',e);
      hideStorageOverlay()});
}catch(e){
  console.warn('Falha ao carregar o salvamento',e);
  hideStorageOverlay()}
if(bootInitError)showBootError(bootInitError);
