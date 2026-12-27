// Buustar fuer das Heimnetz. Aufruf: node server.cjs  ->  http://<PC>:3132/
// Liefert nur den Ordner web aus; die CSP verbietet jede Verbindung nach aussen.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'web'),PORT=+process.argv[2]||3132;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.png':'image/png','.webmanifest':'application/manifest+json','.txt':'text/plain; charset=utf-8'};
http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
 let f;try{f=path.normalize(path.join(ROOT,decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname)));}catch(e){r.writeHead(400);return r.end();}
 if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
 r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache','Content-Length':fs.statSync(f).size,
  'Content-Security-Policy':"default-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval' blob: data:"});
 if(q.method==='HEAD')return r.end();fs.createReadStream(f).pipe(r);
}).listen(PORT,'0.0.0.0',()=>console.log('Buustar auf Port '+PORT));
