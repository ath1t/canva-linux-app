export default {
  async fetch(req, env) {
    const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST,GET,OPTIONS'};
    if(req.method==='OPTIONS')return new Response(null,{headers:cors});
    const url = new URL(req.url);
    if (url.pathname === '/health') return Response.json({ok:true});
    if (req.method !== 'POST') return new Response('method', {status:405});
    const body = await req.json().catch(()=>({}));
    let params;
    if (url.pathname === '/token') {
      if (!body.code || !body.code_verifier) return new Response('bad', {status:400});
      params = {grant_type:'authorization_code', code:body.code, code_verifier:body.code_verifier, redirect_uri:'canva-linux://oauth/callback'};
    } else if (url.pathname === '/refresh') {
      if (!body.refresh_token) return new Response('bad', {status:400});
      params = {grant_type:'refresh_token', refresh_token:body.refresh_token};
    } else return new Response('not found', {status:404});
    const auth = btoa(`${env.CANVA_CLIENT_ID}:${env.CANVA_CLIENT_SECRET}`);
    const r = await fetch('https://api.canva.com/rest/v1/oauth/token', {
      method:'POST',
      headers:{'Content-Type':'application/x-www-form-urlencoded', Authorization:`Basic ${auth}`},
      body:new URLSearchParams(params)
    });
    return new Response(await r.text(), {status:r.status, headers:{'Content-Type':'application/json',...cors}});
  }
};
