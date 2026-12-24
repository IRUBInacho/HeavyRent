/** Servidor local para visualizar HeavyRent sin dependencias adicionales. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const TYPES = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.json':'application/json; charset=utf-8'};
http.createServer((req,res)=>{
  let requested;
  try {requested = decodeURIComponent(new URL(req.url,'http://localhost').pathname);} catch {res.writeHead(400);return res.end('Solicitud inválida')}
  if(requested==='/')requested='/index.html';
  const file = path.resolve(ROOT,'.'+requested);
  if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end('Acceso denegado')}
  fs.stat(file,(err,info)=>{
    if(err||!info.isFile()){res.writeHead(404);return res.end('Archivo no encontrado')}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
    fs.createReadStream(file).pipe(res);
  });
}).listen(PORT,'127.0.0.1',()=>console.log(`HeavyRent disponible en http://127.0.0.1:${PORT}`));
