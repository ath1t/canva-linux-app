// Canva OAuth token exchange Worker. Holds the client secret server-side;
// the desktop app only sends the authorization code + PKCE verifier, or a
// refresh token. Never log request bodies or upstream token payloads.
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST,GET,OPTIONS'};
function json(body,status=200){return Response.json(body,{status,headers:{...CORS,'Cache-Control':'no-store'}});}
// Only non-empty bounded strings reach the upstream form encoding.
function field(body,name,max=4096){const v=body?.[name];return typeof v==='string'&&v.length>0&&v.length<=max?v:null;}
export default{
  async fetch(req,env){
    if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
    const url=new URL(req.url);
    if(url.pathname==='/health')return req.method==='GET'?json({ok:true}):json({error:'method_not_allowed'},405);
    if(url.pathname!=='/token'&&url.pathname!=='/refresh')return json({error:'not_found'},404);
    if(req.method!=='POST')return json({error:'method_not_allowed'},405);
    if(!env.CANVA_CLIENT_ID||!env.CANVA_CLIENT_SECRET)return json({error:'worker_not_configured'},500);
    if(!(req.headers.get('content-type')||'').includes('application/json'))return json({error:'expected_json'},400);
    const body=await req.json().catch(()=>null);
    if(!body||typeof body!=='object')return json({error:'bad_request'},400);
    let params;
    if(url.pathname==='/token'){
      const code=field(body,'code'),verifier=field(body,'code_verifier',512);
      if(!code||!verifier)return json({error:'bad_request'},400);
      params={grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:'canva-linux://oauth/callback'};
    }else{
      const refresh=field(body,'refresh_token');
      if(!refresh)return json({error:'bad_request'},400);
      params={grant_type:'refresh_token',refresh_token:refresh};
    }
    const auth=btoa(`${env.CANVA_CLIENT_ID}:${env.CANVA_CLIENT_SECRET}`);
    let r;
    try{
      r=await fetch('https://api.canva.com/rest/v1/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Authorization:`Basic ${auth}`},body:new URLSearchParams(params)});
    }catch{return json({error:'upstream_unreachable'},502);}
    const text=await r.text();
    // Never pass upstream error detail through to callers.
    if(!r.ok)return json({error:'token_request_failed'},r.status>=500?502:400);
    return new Response(text,{status:r.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...CORS}});
  }
};
