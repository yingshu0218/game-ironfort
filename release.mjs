import {readFileSync as read, writeFileSync as write, readdirSync as files} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {musicFiles} from './src/score.js'
const art={}
for(const [name] of [['Foundry'],...musicFiles]){
 art['./'+name+'.mp3']='data:audio/mpeg;base64,'+read('public/'+name+'.mp3').toString('base64')
}
for(const file of files('public/art')){
 art['./art/'+file]='data:image/webp;base64,'+read('public/art/'+file).toString('base64')
}
const js=read('dist/assets/'+files('dist/assets').find(n=>n.endsWith('.js')),'utf8')
const style=read('dist/assets/'+files('dist/assets').find(n=>n.endsWith('.css')),'utf8')
const page=read('dist/index.html','utf8')
 .replace(/<link rel="preload"[^>]*>/g,'')
 .replaceAll('./art/icon6.webp',art['./art/icon6.webp'])
 .replaceAll('./art/polar.webp',art['./art/polar.webp'])
 .replace(/<script type="module"[^>]*><\/script>/,'')
 .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+style+'</style>')
 .replace('</body>',()=>'<script type="module">globalThis.__BASTION_ART='+JSON.stringify(art)+';\n'+js.replaceAll('</script>','<\\/script>')+'</script></body>')
let notices=''
for(const dep of ['three','react','react-dom','lucide-react']){
 const root='node_modules/'+dep+'/'
 notices+=dep+'\n'+read(root+files(root).find(f=>/^LICENSE/.test(f)),'utf8')+'\n'
}
notices+='\nSteel March · 钢铁远征 — Original score. Orchestral instrument samples from VSCO 2 Community Edition, CC0 1.0.\nRecorded by Sam Gossner and Simon Dalzell. Sample editing by Elan Hickler / Soundemote.\nhttps://github.com/sgossner/VSCO-2-CE · https://creativecommons.org/publicdomain/zero/1.0/\n'
write('NOTICE.txt',notices)
write('dist/Iron-Bastion.html',page+'\n<!--\n'+notices.replaceAll('--','—')+'\n-->')
execFileSync('zip',['-qr','dist/Iron-Bastion.zip','src','public','test','index.html','vite.config.js','package.json','package-lock.json','release.mjs','design-sounds.py','score','README.md','NOTICE.txt'])
execFileSync('zip',['-qj','dist/Iron-Bastion.zip','dist/Iron-Bastion.html'])
console.log('Packaged standalone HTML and project archive.')
