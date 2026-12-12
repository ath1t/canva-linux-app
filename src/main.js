const status=document.querySelector('#status');
const openCanva=()=>{status.textContent='Opening canva.com…';window.location.href='https://www.canva.com/';};
document.querySelector('#open').addEventListener('click',openCanva);
document.querySelector('#reload').addEventListener('click',()=>window.location.reload());
const update=()=>{status.textContent=navigator.onLine?'Online. Ready to open Canva.':'Offline. Reconnect to use Canva.';};
window.addEventListener('online',update);window.addEventListener('offline',update);update();
