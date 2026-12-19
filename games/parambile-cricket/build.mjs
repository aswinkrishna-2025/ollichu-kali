import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const target='../../docs/parambile-cricket/'
mkdirSync(target,{recursive:true})
for(const name of ['index.html','style.css','scene.js','client.js','rooms.js','logo.webp'])copyFileSync('public/'+name,target+name)
for(const name of ['three.module.min.js','three.core.min.js'])copyFileSync('node_modules/three/build/'+name,target+name)
for(const [alias,font,weight] of [['display','barlow-condensed','900-italic'],['body','dm-sans','700-normal']]){
 copyFileSync('node_modules/@fontsource/'+font+'/files/'+font+'-latin-'+weight+'.woff2',target+alias+'.woff2')
}
copyFileSync('match.mjs',target+'match.js')
copyFileSync('node_modules/peerjs/dist/peerjs.min.js',target+'peerjs.min.js')
writeFileSync(target+'licenses.txt',['three','@fontsource/dm-sans','@fontsource/barlow-condensed','peerjs'].map(p=>readFileSync('node_modules/'+p+'/LICENSE','utf8')).join('\n'))
console.log('Built static game with PeerJS rooms and local practice.')
