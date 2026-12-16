import {pkce} from './oauth-pkce.js';
// Canva Connect OAuth 2.0 + PKCE. Client ID is public; secret never in app.
// Set via config: localStorage 'canva-client-id', redirect 'canva-linux://oauth/callback'
export async function startOAuth(){
  const clientId=localStorage.getItem('canva-client-id');
  if(!clientId) throw new Error('Set Canva Connect client ID first');
  const {verifier,challenge,state}=await pkce();
  sessionStorage.setItem('oauth-verifier',verifier);sessionStorage.setItem('oauth-state',state);
  const u=new URL('https://www.canva.com/api/oauth/authorize');
  u.searchParams.set('code_challenge',challenge);u.searchParams.set('code_challenge_method','S256');
  u.searchParams.set('scope','design:content:read design:meta:read profile:read');
  u.searchParams.set('response_type','code');u.searchParams.set('client_id',clientId);
  u.searchParams.set('state',state);u.searchParams.set('redirect_uri','canva-linux://oauth/callback');
  await window.__TAURI__?.opener.openUrl(u.toString()); // system browser, keep verifier/listener alive
}
export async function exchangeCode(code,state){
  const expected=sessionStorage.getItem('oauth-state');
  const verifier=sessionStorage.getItem('oauth-verifier');
  // Require a pending session: null===null must never pass.
  if(!expected||!verifier||!code||state!==expected) throw new Error('state mismatch');
  const worker=localStorage.getItem('canva-worker-url');
  if(!worker)throw new Error('Set Worker URL first');
  let workerUrl;try{workerUrl=new URL(worker);}catch{throw new Error('Worker URL is invalid');}
  if(workerUrl.protocol!=='https:')throw new Error('Worker URL must be https');
  try{
    const r=await fetch(workerUrl.origin+'/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,code_verifier:verifier})});
    if(!r.ok) throw new Error('token exchange '+r.status);
    const t=await r.json();
    if(!t.access_token)throw new Error('token exchange returned no access token');
    if(!window.__TAURI__?.core?.invoke)throw new Error('Tauri API unavailable; token not stored');
    // Stored by the Tauri command in a 0600 file in the app config dir
    // (not an OS keyring yet); never localStorage. Refresh token is not
    // persisted yet, so re-auth is required when the access token expires.
    await window.__TAURI__.core.invoke('store_token',{token:t.access_token});
    return t;
  }finally{
    sessionStorage.removeItem('oauth-verifier');
    sessionStorage.removeItem('oauth-state');
  }
}
