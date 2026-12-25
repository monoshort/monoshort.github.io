const MIME={hdr:'application/octet-stream',webp:'image/webp',woff2:'font/woff2',woff:'font/woff',glb:'model/gltf-binary',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',ico:'image/x-icon',bin:'application/octet-stream',ktx2:'image/ktx2',wasm:'application/wasm'};
const SCOPE=new URL('./',self.location).pathname;
const ASSET_SRC='/overkapping-tuin-kopie/';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin||!u.pathname.startsWith(SCOPE))return;
  const m=u.pathname.match(/\.([a-z0-9]+)$/i);
  if(!m)return;
  const ext=m[1].toLowerCase();
  if(!MIME[ext])return;
  const rel=u.pathname.slice(SCOPE.length);
  e.respondWith(
    fetch(ASSET_SRC+rel+'.b64').then(r=>{
      if(!r.ok)return new Response('',{status:r.status});
      return r.text().then(t=>{
        const s=atob(t.replace(/\s+/g,''));
        const b=new Uint8Array(s.length);
        for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
        return new Response(b,{status:200,headers:{'Content-Type':MIME[ext],'Content-Length':String(b.length),'Cache-Control':'public, max-age=86400'}});
      });
    })
  );
});
