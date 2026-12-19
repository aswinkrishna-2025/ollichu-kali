import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {extname} from 'node:path'
const docs=new URL('../../docs/',import.meta.url)
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain'}
const files=new Map()
for(const dir of ['','assets/','parambile-cricket/','ollichu-kali/','pen-fight/','panthukali/']){
 for(const f of readdirSync(new URL(dir,docs))){
  const type=types[extname(f)]
  if(!type)continue
  const pair=[type,new URL(dir+f,docs)]
  files.set('/'+dir+f,pair)
  if(f==='index.html')files.set('/'+dir,pair)
 }
}
createServer((req,res)=>{
 const path=req.url.split('?')[0]
 const item=files.get(path)
 if(!item){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':item[0],'Cache-Control':'no-store'})
 res.end(readFileSync(item[1]))
}).listen(4427,'127.0.0.1',()=>console.log('Review http://127.0.0.1:4427/'))
