import {startOAuth,exchangeCode} from './oauth.js';
const status=document.querySelector('#status');
const openCanva=()=>{status.textContent='Opening canva.com…';window.location.href='https://www.canva.com/';};
document.querySelector('#open').addEventListener('click',openCanva);
document.querySelector('#reload').addEventListener('click',()=>window.location.reload());
const update=()=>{status.textContent=navigator.onLine?'Online. Ready to open Canva.':'Offline. Reconnect to use Canva.';};
window.addEventListener('online',update);window.addEventListener('offline',update);update();

document.querySelector('#oauth').addEventListener('click',async()=>{try{await startOAuth()}catch(e){status.textContent=e.message}});
const q=new URLSearchParams(location.search);if(q.get('code')){exchangeCode(q.get('code'),q.get('state')).then(()=>status.textContent='Canva API connected.').catch(e=>status.textContent=e.message)}

document.querySelector('#saveCfg').addEventListener('click',()=>{localStorage.setItem('canva-client-id',document.querySelector('#clientId').value.trim());localStorage.setItem('canva-worker-url',document.querySelector('#workerUrl').value.trim().replace(/\/$/,''));status.textContent='OAuth config saved.'});

window.__TAURI__?.event.listen('oauth-callback',e=>{const u=new URL(e.payload);exchangeCode(u.searchParams.get('code'),u.searchParams.get('state')).then(()=>status.textContent='Canva API connected.').catch(err=>status.textContent=err.message)});
