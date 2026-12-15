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
  window.location.href=u.toString();
}
export async function exchangeCode(code,state){
  if(state!==sessionStorage.getItem('oauth-state')) throw new Error('state mismatch');
  const r=await fetch('https://api.canva.com/rest/v1/oauth/token',{method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({grant_type:'authorization_code',code,
      code_verifier:sessionStorage.getItem('oauth-verifier'),
      client_id:localStorage.getItem('canva-client-id'),
      redirect_uri:'canva-linux://oauth/callback'})});
  if(!r.ok) throw new Error('token exchange '+r.status);
  const t=await r.json(); // store in OS keyring via Tauri command, never localStorage
  await window.__TAURI__?.core.invoke('store_token',{token:t.access_token});
  return t;
}
