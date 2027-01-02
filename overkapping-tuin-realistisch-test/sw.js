// LOG-161: optionele achtergrond-cache voor realistisch-test. Blokkeert niets: de pagina laadt altijd direct.
const CACHE='tuin-realistisch-realistisch20270102g';
const MIME={webp:'image/webp',woff2:'font/woff2',woff:'font/woff',glb:'model/gltf-binary',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',ktx2:'application/octet-stream',wasm:'application/wasm'};
const SCOPE=new URL('./',self.location).pathname;
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('tuin-realistisch-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
function dec(t){const s=atob(t.replace(/\s+/g,''));const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b;}
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET')return;
  const u=new URL(req.url); if(u.origin!==self.location.origin||!u.pathname.startsWith(SCOPE))return;
  if(req.mode==='navigate')return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const hit=await c.match(u.pathname); if(hit)return hit;
    let res=await fetch(u.pathname).catch(()=>null);
    const m=u.pathname.match(/\.([a-z0-9]+)$/i); const ext=m?m[1].toLowerCase():'';
    if((!res||!res.ok||(res.headers.get('content-type')||'').includes('text/html'))&&MIME[ext]){
      const r2=await fetch(u.pathname+'.b64').catch(()=>null);
      if(r2&&r2.ok){const b=dec(await r2.text());res=new Response(b,{status:200,headers:{'Content-Type':MIME[ext],'Content-Length':String(b.length)}});}
    }
    if(res&&res.ok){try{await c.put(u.pathname,res.clone());}catch(_){}}
    return res||fetch(req);
  })());
});
