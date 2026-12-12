import http from 'node:http';
import {extname,resolve,sep} from 'node:path';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
const base=fileURLToPath(new URL('../',import.meta.url));
const root=resolve(base,process.argv.includes('--qa')?'qa/app':process.argv.includes('--preview')?'qa/preview/site':'dist');
if(!existsSync(root+'/index.html'))await import('./build.mjs');
const content={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.bin':'application/octet-stream'};
const port=Number(process.env.PORT||4173),host=process.env.HOST||'127.0.0.1';
http.createServer(async (req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+sep)||!content[extname(file)]||!['GET','HEAD'].includes(req.method))throw Error();
  const data=await readFile(file);
  res.writeHead(200,{'Content-Type':content[extname(file)],'Content-Length':data.length,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
  res.end(req.method==='GET'?data:null);
 }catch{res.writeHead(404);res.end('Not found')}
}).listen(port,host,()=>console.log('Headway | http://'+host+':'+port));
