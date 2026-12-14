'use client';
import {useEffect,useId,useState} from 'react';
import {useTranslations} from 'next-intl';
import type {Visual} from '@studymate/core/visual';

function Formula({latex}:{latex:string}){
  const [html,setHtml]=useState('');
  useEffect(()=>{let active=true;void Promise.all([import('katex'),import('dompurify')]).then(([katex,purifier])=>{
    const rendered=katex.default.renderToString(latex,{displayMode:true,throwOnError:false,trust:false,strict:'error',maxExpand:500,maxSize:10});
    const clean=purifier.default.sanitize(rendered,{USE_PROFILES:{html:true,mathMl:true,svg:true},FORBID_TAGS:['script','iframe','img','a','foreignObject']});
    if(active)setHtml(clean);
  }).catch(()=>{if(active)setHtml('');});return()=>{active=false;};},[latex]);
  return html?<div className="formula" dangerouslySetInnerHTML={{__html:html}}/>:<code className="formula-fallback">{latex}</code>;
}
function PointPlot({points,xLabel,yLabel}:{points:Array<{x:number;y:number}>;xLabel:string;yLabel:string}){
  const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
  const x=(value:number)=>40+(value-minX)/Math.max(1,maxX-minX)*320,y=(value:number)=>220-(value-minY)/Math.max(1,maxY-minY)*180;
  return <><svg viewBox="0 0 400 260" className="teaching-svg" role="img" aria-label={`${xLabel}, ${yLabel}`}><path d="M40 25 V220 H380" fill="none" stroke="var(--text-muted)" strokeWidth="1.5"/><polyline points={points.map(p=>`${x(p.x)},${y(p.y)}`).join(' ')} fill="none" stroke="var(--primary)" strokeWidth="3"/>{points.filter((_,i)=>i%Math.max(1,Math.ceil(points.length/12))===0).map((point,index)=><circle key={index} cx={x(point.x)} cy={y(point.y)} r="4" fill="var(--accent)"/>)}<text x="200" y="250" textAnchor="middle" fill="var(--text)" fontSize="13">{xLabel}</text><text x="10" y="18" fill="var(--text)" fontSize="13">{yLabel}</text><text x="38" y="236" fill="var(--text-muted)" fontSize="11">{minX}</text><text x="350" y="236" fill="var(--text-muted)" fontSize="11">{maxX}</text></svg><p className="field-hint">{xLabel}: {minX}–{maxX} · {yLabel}: {minY}–{maxY}</p></>;
}
function SliderWidget({data}:{data:Extract<Visual,{type:'widget'}>['data']}){
  const [coefficient,setCoefficient]=useState(data.initial);
  const points=Array.from({length:41},(_,i)=>{const x=-5+i/4;return {x,y:coefficient*(data.function==='quadratic'?x*x:x)};});
  return <><PointPlot points={points} xLabel="x" yLabel="y"/><label className="field-label">{data.label} <output>{coefficient}</output><input type="range" min={data.min} max={data.max} step="0.25" value={coefficient} onChange={e=>setCoefficient(Number(e.target.value))}/></label><p className="reading">y = {coefficient}{data.function==='quadratic'?'x²':'x'}</p></>;
}
function Code({data}:{data:Extract<Visual,{type:'code'}>['data']}){
  return <pre className="visual-code"><code>{data.code.split('\n').map((line,index)=><span key={index} className={data.focusLines.includes(index+1)?'code-line code-line-active':'code-line'}><span className="line-number" aria-hidden="true">{index+1}</span>{line.split(/("[^"]*"|'[^']*'|\b(?:const|let|function|return|if|else|for|while|def|import|print|class|True|False)\b|\b\d+\b)/g).map((token,i)=><span key={i} className={/^["']/.test(token)?'code-string':/^\d+$/.test(token)?'code-number':/^(const|let|function|return|if|else|for|while|def|import|print|class|True|False)$/.test(token)?'code-keyword':undefined}>{token}</span>)}</span>)}</code></pre>;
}
export function VisualRenderer({visual,step=0}:{visual:Visual;step?:number}){
  const t=useTranslations(),marker='arrow'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const active=new Set(visual.steps[Math.min(step,visual.steps.length-1)]?.highlight||[]);
  let content:React.ReactNode;
  if(visual.type==='diagram'||visual.type==='flowchart'||visual.type==='mindmap'){
    const {nodes,edges}=visual.data;
    content=<><svg viewBox="0 0 420 300" className="teaching-svg" role="img" aria-label={visual.altText}><defs><marker id={marker} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0 0 L7 3 L0 6" fill="var(--text-muted)"/></marker></defs>{edges.map((edge,index)=>{const a=nodes.find(n=>n.id===edge.from)!,b=nodes.find(n=>n.id===edge.to)!;return <g key={index}><line x1={35+a.x*3.5} y1={30+a.y*2.4} x2={35+b.x*3.5} y2={30+b.y*2.4} stroke="var(--text-muted)" strokeWidth="1.7" markerEnd={`url(#${marker})`}/>{edge.label&&<text x={35+(a.x+b.x)*1.75} y={22+(a.y+b.y)*1.2} textAnchor="middle" fill="var(--text)" fontSize="11">{edge.label.slice(0,35)}</text>}</g>;})}{nodes.map(node=><g key={node.id}><rect x={35+node.x*3.5-45} y={30+node.y*2.4-20} width="90" height="40" rx="10" fill={active.has(node.id)?'var(--primary-soft)':'var(--surface-2)'} stroke={active.has(node.id)?'var(--primary)':'var(--control-border)'} strokeWidth={active.has(node.id)?3:1}/><text x={35+node.x*3.5} y={35+node.y*2.4} textAnchor="middle" fill="var(--text)" fontSize="12">{node.label.slice(0,20)}</text></g>)}</svg><ul className="visual-legend">{nodes.map(node=><li key={node.id} aria-current={active.has(node.id)?'step':undefined}>{node.label}</li>)}</ul></>;
  }else if(visual.type==='table')content=<table className="visual-table"><thead><tr>{visual.data.columns.map((column,i)=><th key={i} scope="col">{column}</th>)}</tr></thead><tbody>{visual.data.rows.map((row,index)=><tr key={index}>{row.map((value,i)=><td key={i}>{value}</td>)}</tr>)}</tbody></table>;
  else if(visual.type==='timeline')content=<ol className="visual-timeline">{visual.data.events.map(event=><li key={event.id} aria-current={active.has(event.id)?'step':undefined}><strong>{event.date}</strong><span>{event.label}</span></li>)}</ol>;
  else if(visual.type==='math')content=<><Formula latex={visual.data.latex}/><p className="reading">{visual.data.explanation}</p></>;
  else if(visual.type==='graph')content=<PointPlot {...visual.data}/>;
  else if(visual.type==='widget')content=<SliderWidget data={visual.data}/>;
  else if(visual.type==='code')content=<><span className="small-label">{visual.data.language} · {t('displayOnlyCode')}</span><Code data={visual.data}/></>;
  else if(visual.type==='map')content=<><svg viewBox="0 0 400 220" className="teaching-svg" role="img" aria-label={visual.altText}><rect x="10" y="10" width="380" height="190" fill="var(--surface-2)" stroke="var(--control-border)"/>{[45,90,135].map(latitude=><line key={latitude} x1="10" x2="390" y1={10+latitude*190/180} y2={10+latitude*190/180} stroke="var(--border)"/>)}{visual.data.markers.map(point=><g key={point.id}><circle cx={10+(point.longitude+180)/360*380} cy={10+(90-point.latitude)/180*190} r="5" fill="var(--primary)"/></g>)}</svg><ul className="visual-legend">{visual.data.markers.map(point=><li key={point.id}>{point.label} ({point.latitude}, {point.longitude})</li>)}</ul><p className="field-hint">{t('coordinateMapNotice')}</p></>;
  else content=<div className="symbol-story">{visual.data.symbols.map(item=><div key={item.id} aria-current={active.has(item.id)?'step':undefined}><span aria-hidden="true">{item.symbol}</span><p>{item.label}</p></div>)}</div>;
  return <figure className="structured-visual"><figcaption><h3>{visual.title}</h3><p>{visual.altText}</p></figcaption>{content}</figure>;
}
