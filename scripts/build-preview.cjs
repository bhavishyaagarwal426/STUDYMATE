/* eslint-disable @typescript-eslint/no-require-imports */
const fs=require('fs'),path=require('path'),{createRequire}=require('module');
const root=path.resolve(__dirname,'..'),web=path.join(root,'apps/web');
const requireWeb=createRequire(path.join(web,'package.json'));
const esbuild=require('esbuild');
const postcss=requireWeb('postcss'),tailwind=requireWeb('@tailwindcss/postcss');
async function main(){
 process.chdir(web);
 const result=await esbuild.build({entryPoints:[path.join(root,'scripts/preview/entry.tsx')],bundle:true,write:false,format:'iife',platform:'browser',jsx:'automatic',minify:true,nodePaths:[path.join(web,'node_modules')],define:{'process.env.NODE_ENV':'"production"'},tsconfigRaw:{compilerOptions:{jsx:'react-jsx',baseUrl:web,paths:{'@/*':['src/*']}}},plugins:[{name:'preview-adapters',setup(build){
  const mocks={'@/i18n/navigation':'navigation.tsx','next-intl/server':'server.ts','next/script':'script.tsx','next/navigation':'navigation.tsx','katex':'math-fallback.ts','dompurify':'math-fallback.ts'};
  build.onResolve({filter:/^(@\/i18n\/navigation|next-intl\/server|next\/script|next\/navigation|katex|dompurify)$/},args=>({path:path.join(root,'scripts/preview',mocks[args.path])}));
 }}]});
 let css=(await postcss([tailwind()]).process(fs.readFileSync(path.join(web,'src/app/globals.css'),'utf8'),{from:path.join(web,'src/app/globals.css')})).css;
 for(const name of ['inter','literata','lexend']){
  const filename=requireWeb.resolve('@fontsource-variable/'+name+'/wght.css');
  const font=fs.readFileSync(filename,'utf8').replace(/url\(([^)]+)\)/g,(_,value)=>{const relative=value.replace(/["']/g,'');const bytes=fs.readFileSync(path.resolve(path.dirname(filename),relative));return 'url(data:font/woff2;base64,'+bytes.toString('base64')+')';});css+=font;
 }
 css+=' .preview-banner{background:var(--surface-2);color:var(--text);padding:.7rem 1rem;font: .75rem system-ui;border-bottom:1px solid var(--border);display:flex;flex-wrap:wrap;align-items:center;gap:.6rem 1.5rem}.preview-banner>span{color:var(--text-muted)}.preview-banner nav{display:flex;flex-wrap:wrap;gap:.4rem}.preview-banner nav a{min-height:44px;display:inline-flex;align-items:center;padding:.4rem .8rem;border-radius:.4rem;border:1px solid var(--control-border)}.preview-banner nav a[aria-current]{background:var(--primary);color:var(--on-primary)}';
 const html='<!DOCTYPE html><html lang="en" data-theme="light"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>StudyMate AI — Interactive Preview</title><style>'+css+'</style></head><body><div id="root">Opening StudyMate preview…</div><script>'+result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
 const target=path.join(root,'StudyMate Preview.html');fs.writeFileSync(target,html);console.log('Built '+target+' ('+Math.round(Buffer.byteLength(html)/1024)+' KB)');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
