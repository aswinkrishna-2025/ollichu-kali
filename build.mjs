import * as esbuild from 'esbuild';
import fs from 'fs';
const r = await esbuild.build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',write:false,target:['es2020'],legalComments:'none'});
let js = r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const logo='data:image/webp;base64,'+fs.readFileSync('src/assets/lockup.webp').toString('base64');
const html = fs.readFileSync('src/template.html','utf8').replaceAll('__LOGO__',logo).replace('/*__APP__*/',()=>js);
fs.mkdirSync('dist/sounds',{recursive:true}); fs.writeFileSync('dist/index.html',html); for (const f of fs.readdirSync('public/sounds')) fs.copyFileSync('public/sounds/'+f,'dist/sounds/'+f); fs.copyFileSync('CREDITS.md','dist/CREDITS.md'); fs.writeFileSync('dist/CNAME','play.framedropinteractive.in\n');
console.log('ok', (html.length/1024).toFixed(0)+'KB');
