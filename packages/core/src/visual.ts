import {z} from 'zod';
const text=z.string().trim().min(1).max(500);
const id=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/);
const node=z.object({id,label:text,x:z.number().min(0).max(100),y:z.number().min(0).max(100)}).strict();
const edge=z.object({from:id,to:id,label:z.string().max(80).default('')}).strict();
const graphData=z.object({nodes:z.array(node).min(1).max(20),edges:z.array(edge).max(30)}).strict();
const common={title:text,altText:z.string().trim().min(10).max(1200),steps:z.array(z.object({id,narration:z.string().min(1).max(800),highlight:z.array(id).max(20),durationMs:z.number().int().min(500).max(30000)}).strict()).min(1).max(12)};

// No raw SVG, HTML, URLs, arbitrary expressions, or executable widgets are accepted.
export const visualSchema=z.discriminatedUnion('type',[
  z.object({...common,type:z.literal('diagram'),data:graphData}).strict(),
  z.object({...common,type:z.literal('flowchart'),data:graphData}).strict(),
  z.object({...common,type:z.literal('mindmap'),data:graphData}).strict(),
  z.object({...common,type:z.literal('timeline'),data:z.object({events:z.array(z.object({id,date:z.string().max(40),label:text}).strict()).min(1).max(12)}).strict()}).strict(),
  z.object({...common,type:z.literal('table'),data:z.object({columns:z.array(text).min(1).max(5),rows:z.array(z.array(text).min(1).max(5)).min(1).max(12)}).strict()}).strict(),
  z.object({...common,type:z.literal('math'),data:z.object({latex:z.string().min(1).max(1200),explanation:text}).strict()}).strict(),
  z.object({...common,type:z.literal('graph'),data:z.object({points:z.array(z.object({x:z.number().min(-1000).max(1000),y:z.number().min(-1000).max(1000)}).strict()).min(2).max(100),xLabel:text,yLabel:text}).strict()}).strict(),
  z.object({...common,type:z.literal('code'),data:z.object({language:z.enum(['javascript','python','text']),code:z.string().min(1).max(4000),focusLines:z.array(z.number().int().positive().max(200)).max(20)}).strict()}).strict(),
  z.object({...common,type:z.literal('map'),data:z.object({markers:z.array(z.object({id,label:text,latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)}).strict()).min(1).max(15)}).strict()}).strict(),
  z.object({...common,type:z.literal('illustration'),data:z.object({symbols:z.array(z.object({id,symbol:z.string().min(1).max(12),label:text}).strict()).min(1).max(8)}).strict()}).strict(),
  z.object({...common,type:z.literal('widget'),data:z.object({kind:z.literal('function-slider'),label:text,function:z.enum(['linear','quadratic']),initial:z.number().min(-5).max(5),min:z.literal(-5),max:z.literal(5)}).strict()}).strict()
]).superRefine((visual,ctx)=>{
  if(['diagram','flowchart','mindmap'].includes(visual.type)){
    const data=visual.data as z.infer<typeof graphData>,ids=new Set(data.nodes.map(n=>n.id));
    if(ids.size!==data.nodes.length||data.edges.some(e=>!ids.has(e.from)||!ids.has(e.to)))ctx.addIssue({code:'custom',message:'Invalid diagram references'});
  }
  let targets:string[]=[];
  if(visual.type==='diagram'||visual.type==='flowchart'||visual.type==='mindmap')targets=visual.data.nodes.map(n=>n.id);
  if(visual.type==='timeline')targets=visual.data.events.map(n=>n.id);
  if(visual.type==='map')targets=visual.data.markers.map(n=>n.id);
  if(visual.type==='illustration')targets=visual.data.symbols.map(n=>n.id);
  if(new Set(targets).size!==targets.length||new Set(visual.steps.map(step=>step.id)).size!==visual.steps.length)ctx.addIssue({code:'custom',message:'Visual element and step IDs must be unique'});
  if(visual.steps.some(step=>step.narration.split(/\s+/).length>120))ctx.addIssue({code:'custom',message:'Keep each reveal narration within 120 words'});
  if(visual.steps.some(step=>step.highlight.some(id=>!targets.includes(id))))ctx.addIssue({code:'custom',message:'Highlight IDs must refer to an element in this visual; use an empty array for types without element IDs'});
  if(visual.type==='table'&&visual.data.rows.some(row=>row.length!==visual.data.columns.length))ctx.addIssue({code:'custom',message:'Table rows must match the column count'});
});
export type Visual=z.infer<typeof visualSchema>;
export const visualContract=`Visual types and data: diagram/flowchart/mindmap={nodes:[{id,label,x:0..100,y:0..100}],edges:[{from,to,label}]}; timeline={events:[{id,date,label}]}; table={columns:[string],rows:[[string]]}; math={latex,explanation}; graph={points:[{x,y}],xLabel,yLabel}; code={language:javascript|python|text,code,focusLines:[integer]}; map={markers:[{id,label,latitude,longitude}]}; illustration={symbols:[{id,symbol:emoji,label}]}; widget={kind:"function-slider",label,function:"linear"|"quadratic",initial:-5..5,min:-5,max:5}. Every visual includes type,title,altText (10+ characters),steps:[{id,narration,highlight:[elementId],durationMs:500..30000}]. IDs start with a letter and contain only letters,numbers,_,-. For graph, code, table, math, and widget, use highlight:[] because these types have no named elements. Never output SVG, HTML, URLs, scripts or arbitrary code to execute.`;
