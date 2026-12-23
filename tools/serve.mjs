// Local server without dependencies: npm start, then open http://localhost:8080
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,join,normalize,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('..',import.meta.url)),port=Number(process.env.PORT)||8080
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'}
createServer(async(req,res)=>{
  try{
    const path=normalize(join(root,decodeURIComponent(new URL(req.url,'http://x').pathname)))
    if(!path.startsWith(root))throw Error('outside')
    const file=path.endsWith(sep)?join(path,'index.html'):path
    const body=await readFile(file)
    res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-cache'}).end(body)
  }catch{res.writeHead(404).end('Not found')}
}).listen(port,()=>console.log('AbDrive: http://localhost:'+port))
