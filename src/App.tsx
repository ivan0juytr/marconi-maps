import {useEffect,useMemo,useRef,useState} from 'react';
import type {ChangeEvent,PointerEvent as ReactPointerEvent} from 'react';
import {FLOORS,findRoute,floorLabel,isVisible,parsePlan} from './model';
import type {Floor,Kind,Node,Plan} from './model';
import IsometricMap from './IsometricMap';
import Navigator from './Navigator';
import publishedPlan from './publishedPlan.json';
import {Download,Upload,Undo2,Trash2,LocateFixed,Layers3,Waypoints,MousePointer2,Plus,Route,Image as ImageIcon,ScanQrCode,Info,Eye,EyeOff} from 'lucide-react';

type Tool='select'|'corridor'|'stair'|'room'|'qr'|'connect';
const TOOLS:{id:Tool;name:string;icon:typeof MousePointer2}[]=[
 {id:'select',name:'Seleziona / sposta',icon:MousePointer2},
 {id:'corridor',name:'Nodo corridoio',icon:Plus},
 {id:'stair',name:'Scala (tutti i piani)',icon:Layers3},
 {id:'room',name:'Aula / laboratorio',icon:LocateFixed},
 {id:'qr',name:'Punto QR',icon:ScanQrCode},
 {id:'connect',name:'Collega due punti',icon:Waypoints}
];
const COLORS:Record<Kind,string>={corridor:'#8da4bd',stair:'#f3b35e',room:'#ad8bff',qr:'#4adeb5'};
const initialFromStorage=():Plan=>{try{const s=localStorage.getItem('marconi-gps-plan-v2');return s?parsePlan(JSON.parse(s)):parsePlan(publishedPlan);}catch{return parsePlan(publishedPlan);}};
function download(filename:string,contents:string){const blob=new Blob([contents],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function planNode(plan:Plan,id:string){return plan.nodes.find(n=>n.id===id);}
function routeSegments(route:{id:string;floor:Floor}[],plan:Plan,floor:Floor){const out:string[][]=[];let current:string[]=[];for(const p of route){const n=planNode(plan,p.id);if(p.floor===floor&&n){current.push(`${n.x},${n.y}`);}else{if(current.length>1)out.push(current);current=[];}}if(current.length>1)out.push(current);return out;}
export default function App(){
 const [plan,setPlan]=useState<Plan>(initialFromStorage);
 const [floor,setFloor]=useState<Floor>(0);
 const [tool,setTool]=useState<Tool>('select');
 const [selected,setSelected]=useState<string|null>(null);
 const [connectionStart,setConnectionStart]=useState<string|null>(null);
 const [view,setView]=useState<'2d'|'3d'>('2d');
 const [photo,setPhoto]=useState(true);
 const [opacity,setOpacity]=useState(.67);
 const [editMode,setEditMode]=useState(true);
 const [navigatorMode,setNavigatorMode]=useState(()=>!new URLSearchParams(location.search).has('editor'));
 const [startId,setStartId]=useState('qr0');
 const [destination,setDestination]=useState('f2_aula_24');
 const [message,setMessage]=useState('Planimetria del 2° piano trascritta: verifica sul posto posizione di porte, QR e collegamenti.');
 const [dragging,setDragging]=useState<string|null>(null);
 const svgRef=useRef<SVGSVGElement|null>(null);
 const fileRef=useRef<HTMLInputElement|null>(null);
 useEffect(()=>{localStorage.setItem('marconi-gps-plan-v2',JSON.stringify(plan));},[plan]);
 const rooms=plan.nodes.filter(n=>n.kind==='room');
 const starts=plan.nodes.filter(n=>n.kind==='qr');
 const dest=planNode(plan,destination),start=planNode(plan,startId);
 const endFloor=(dest?.floor==='all'?floor:dest?.floor) as Floor|undefined;
 const startFloor=(start?.floor==='all'?0:start?.floor) as Floor|undefined;
 const route=useMemo(()=>start&&dest&&endFloor!==undefined&&startFloor!==undefined?findRoute(plan,startId,destination,startFloor,endFloor):[],[plan,start,dest,endFloor,startFloor,startId,destination]);
 const selectedNode=plan.nodes.find(n=>n.id===selected);
 const visibleNodes=plan.nodes.filter(n=>isVisible(n,floor));
 const visibleIds=new Set(visibleNodes.map(n=>n.id));
 const lines=plan.edges.filter(e=>visibleIds.has(e.a)&&visibleIds.has(e.b));
 const segments=routeSegments(route,plan,floor);
 const stairsOnRoute=route.filter((n,i)=>i>0&&n.floor!==route[i-1].floor).map(n=>planNode(plan,n.id)?.label).filter(Boolean);
 const coords=(e:ReactPointerEvent<SVGSVGElement|SVGGElement>)=>{const svg=svgRef.current;if(!svg)return{x:0,y:0};const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const matrix=svg.getScreenCTM()?.inverse();if(!matrix)return{x:0,y:0};const pos=pt.matrixTransform(matrix);return{x:Math.round(Math.max(0,Math.min(868,pos.x))),y:Math.round(Math.max(0,Math.min(1162,pos.y)))};};
 const change=(id:string,data:Partial<Node>)=>setPlan(p=>({...p,nodes:p.nodes.map(n=>n.id===id?{...n,...data}:n)}));
 const addNode=(kind:Kind,x:number,y:number)=>{const id=`n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`;const floorValue:Floor|'all'=kind==='corridor'||kind==='stair'?'all':floor;const defaults:Record<Kind,string>={corridor:'Nuovo corridoio',stair:'Nuova scala',room:'Nuovo laboratorio',qr:'Nuovo QR'};const n:Node={id,x,y,kind,label:defaults[kind],floor:floorValue};setPlan(p=>({...p,nodes:[...p.nodes,n]}));setSelected(id);setTool('select');setMessage('Punto aggiunto. Seleziona “Collega due punti” per renderlo percorribile.');};
 const onCanvasDown=(e:ReactPointerEvent<SVGSVGElement>)=>{if(!editMode||!['corridor','stair','room','qr'].includes(tool))return;if(e.target!==svgRef.current&&(e.target as Element).closest('[data-node]'))return;const p=coords(e);addNode(tool as Kind,p.x,p.y);};
 const onNodeDown=(e:ReactPointerEvent<SVGGElement>,id:string)=>{e.stopPropagation();if(!editMode)return;if(tool==='connect'){
   if(!connectionStart){setConnectionStart(id);setMessage('Seleziona il secondo punto da collegare.');}
   else if(connectionStart!==id){const source=planNode(plan,connectionStart),target=planNode(plan,id);if(!source||!target)return;
     const shareFloor=FLOORS.some(f=>isVisible(source,f)&&isVisible(target,f));if(!shareFloor){setMessage('I due punti non esistono sullo stesso piano. Usa le scale per passare tra piani.');setConnectionStart(null);return;}
     setPlan(p=>({...p,edges:p.edges.some(x=>(x.a===connectionStart&&x.b===id)||(x.a===id&&x.b===connectionStart))?p.edges:[...p.edges,{a:connectionStart,b:id}]}));setConnectionStart(null);setMessage('Collegamento creato.');}
   return;
 }
 setSelected(id);if(tool==='select'){setDragging(id);e.currentTarget.setPointerCapture(e.pointerId);}
 };
 const onMove=(e:ReactPointerEvent<SVGGElement>)=>{if(!dragging)return;const pos=coords(e);change(dragging,pos);};
 const onUp=()=>setDragging(null);
 const removeSelected=()=>{if(!selected)return;setPlan(p=>({...p,nodes:p.nodes.filter(n=>n.id!==selected),edges:p.edges.filter(e=>e.a!==selected&&e.b!==selected)}));if(startId===selected)setStartId('');if(destination===selected)setDestination('');setSelected(null);};
 const removeEdge=(a:string,b:string)=>{setPlan(p=>({...p,edges:p.edges.filter(e=>!((e.a===a&&e.b===b)||(e.a===b&&e.b===a)))}));};
 const importPlan=async(e:ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file)return;try{const result=parsePlan(JSON.parse(await file.text()));setPlan(result);setSelected(null);setMessage('Progetto importato con successo.');}catch(err){setMessage(`Errore importazione: ${err instanceof Error?err.message:'file non valido'}`);}e.target.value='';};
 const reset=()=>{if(confirm('Ripristinare la bozza iniziale? Le modifiche locali verranno perse.')){setPlan(parsePlan(publishedPlan));setSelected(null);setMessage('Bozza ripristinata.');}};
 const sourceUrl=(n:Node)=>`${window.location.origin}${window.location.pathname}?start=${encodeURIComponent(n.id)}`;
 useEffect(()=>{const q=new URLSearchParams(location.search).get('start');if(q&&plan.nodes.some(n=>n.id===q&&n.kind==='qr')){setStartId(q);const n=planNode(plan,q);if(n&&n.floor!=='all')setFloor(n.floor);setMessage('Posizione iniziale impostata dal QR.');}},[]); // QR letto all'apertura
 const startFloorName=startFloor===undefined?'?':floorLabel(startFloor);
 if(navigatorMode)return <Navigator plan={plan} onBack={()=>{history.replaceState(null,'',`${location.pathname}?editor=1`);setNavigatorMode(false);}}/>;
 return <div className="app">
  <header><div className="branding"><div className="logo">M<span>●</span></div><div><h1>MARCONI <em>GPS</em></h1><p>Open Day · Prototipo editor della scuola</p></div></div><div className="header-actions"><button onClick={()=>{history.replaceState(null,'',location.pathname);setNavigatorMode(true);}} className="secondary" style={{borderColor:"#e66cbf",color:"#ff99df"}}>▶ Apri GPS visitatore</button><span className="status"><span/> Salvataggio locale automatico</span><button onClick={()=>setEditMode(v=>!v)} className="secondary">{editMode?<Eye size={16}/>:<EyeOff size={16}/>} {editMode?'Anteprima visitatore':'Modifica mappa'}</button></div></header>
  <main><aside className="sidebar">
   <section><div className="section-label">01 / VISUALIZZAZIONE</div><div className="floor-picker">{FLOORS.map(f=><button key={f} className={f===floor?'active':''} onClick={()=>setFloor(f)}>{f===0?'T':f}</button>)}</div><p className="hint">{floorLabel(floor)} · stessa struttura ripetuta su 5 livelli</p></section>
   {editMode&&<section><div className="section-label">02 / STRUMENTI DI DISEGNO</div><div className="tools">{TOOLS.map(t=><button key={t.id} className={tool===t.id?'chosen':''} onClick={()=>{setTool(t.id);setConnectionStart(null);}}><t.icon size={17}/>{t.name}</button>)}</div><p className="hint">Aggiungi punti cliccando sulla mappa. Trascinali con “Seleziona”. Collega i punti per creare percorsi utilizzabili.</p></section>}
   <section><div className="section-label">{editMode?'03':'02'} / NAVIGAZIONE</div>
    <label className="field-label">Punto di partenza (QR)</label><select value={startId} onChange={e=>setStartId(e.target.value)}><option value="">Seleziona QR...</option>{starts.map(n=><option key={n.id} value={n.id}>{n.label} · {n.floor==='all'?'Tutti':floorLabel(n.floor)}</option>)}</select>
    <label className="field-label">Laboratorio di destinazione</label><select value={destination} onChange={e=>{setDestination(e.target.value);const n=planNode(plan,e.target.value);if(n&&n.floor!=='all')setFloor(n.floor);}}><option value="">Seleziona laboratorio...</option>{rooms.map(n=><option key={n.id} value={n.id}>{n.label} · {n.floor==='all'?'Tutti':floorLabel(n.floor)}</option>)}</select>
    <div className="route-status"><Route size={19}/><div><strong>{route.length?`Percorso trovato · ${route.length} punti`:'Nessun percorso'}</strong><span>{route.length?`Da ${startFloorName} a ${endFloor===undefined?'?':floorLabel(endFloor)}`:'Controlla i collegamenti della mappa'}</span>{stairsOnRoute.length>0&&<small>Scale utilizzate: {[...new Set(stairsOnRoute)].join(', ')}</small>}</div></div>
    <p className="hint">Il percorso rosa segue solo i collegamenti esistenti. I costi delle scale sono provvisori.</p>
   </section>
   {editMode&&<section><div className="section-label">04 / FOTO E DATI</div><label className="toggle"><input type="checkbox" checked={photo} onChange={e=>setPhoto(e.target.checked)}/><ImageIcon size={16}/> Sovrapponi planimetria secondo piano</label>{photo&&<><label className="field-label">Opacità della foto</label><input type="range" min="0" max="1" step="0.05" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></>}
    <div className="actions"><button onClick={()=>download('marconi-mappa.json',JSON.stringify(plan,null,2))}><Download size={15}/> Esporta JSON</button><button onClick={()=>fileRef.current?.click()}><Upload size={15}/> Importa JSON</button><button onClick={reset}><Undo2 size={15}/> Ripristina bozza</button></div><input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importPlan}/><p className="hint">Usa l'editor 2D per correggere la pianta: la vista 3D si aggiorna automaticamente. Le modifiche restano in questo browser. Per renderle visibili su tutti i telefoni, esporta JSON e sostituisci src/publishedPlan.json nel repository, poi ridistribuisci su Vercel.</p>
   </section>}
  </aside>
  <div className="workspace"><div className="toolbar"><div><span className="pink-dot"/> <strong>{view==='2d'?"VISTA DALL'ALTO":"MINIMAPPA ISOMETRICA"}</strong><span className="toolbar-sub">· {floorLabel(floor)}</span></div><div className="view-switch"><button className={view==='2d'?'active':''} onClick={()=>setView('2d')}>2D · EDITOR</button><button className={view==='3d'?'active':''} onClick={()=>{setDragging(null);setView('3d');}}>3D · GPS</button></div></div>
   {view==='3d'?<IsometricMap plan={plan} floor={floor} route={route} startId={startId} destinationId={destination} onFloorChange={setFloor}/>:<div className="canvas-wrap"><svg ref={svgRef} viewBox="0 0 868 1162" role="img" aria-label="Pianta modificabile della scuola su tre lati intorno al campo" onPointerDown={onCanvasDown}>
    <defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#344456" strokeWidth="1"/></pattern><filter id="neon"><feGaussianBlur stdDeviation="8"/></filter></defs>
    <rect width="868" height="1162" fill="#131b29"/><rect width="868" height="1162" fill="url(#grid)"/>
    {photo&&<image href="/floor2.jpg" x="0" y="0" width="868" height="1162" opacity={opacity} preserveAspectRatio="none" pointerEvents="none"/>}
    {lines.map(e=>{const a=planNode(plan,e.a)!,b=planNode(plan,e.b)!;return <g key={`${e.a}-${e.b}`}><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#091320" strokeWidth="29" strokeLinecap="round"/><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#587389" strokeWidth="17" strokeLinecap="round"/><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#92a5bd" strokeOpacity=".45" strokeWidth="2" strokeDasharray="8 12"/></g>;})}
    {segments.map((seg,i)=><g key={i} pointerEvents="none"><polyline points={seg.join(' ')} fill="none" stroke="#ff56c9" strokeWidth="24" opacity=".55" filter="url(#neon)" strokeLinecap="round" strokeLinejoin="round"/><polyline points={seg.join(' ')} fill="none" stroke="#ff7bdc" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/><polyline points={seg.join(' ')} fill="none" stroke="#ffd6f5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="13 15" className="animated-route"/></g>)}
    {visibleNodes.map(n=><g key={n.id} data-node="true" onPointerDown={e=>onNodeDown(e,n.id)} onPointerMove={onMove} onPointerUp={onUp} onLostPointerCapture={onUp} className={editMode?'editable-node':''}>
      <circle cx={n.x} cy={n.y} r={n.kind==='corridor'?11:18} fill={COLORS[n.kind]} fillOpacity=".2" stroke={COLORS[n.kind]} strokeWidth={n.kind==='corridor'?3:5}/>
      {n.kind==='stair'&&<text x={n.x} y={n.y+7} fontSize="22" textAnchor="middle" fill="#ffd69b" pointerEvents="none">↗</text>}
      {n.kind==='qr'&&<text x={n.x} y={n.y+6} fontSize="15" textAnchor="middle" fontWeight="800" fill="#b7ffe7" pointerEvents="none">QR</text>}
      {n.kind==='room'&&<circle cx={n.x} cy={n.y} r="7" fill="#e9d8ff"/>}
      {selected===n.id&&<circle cx={n.x} cy={n.y} r="28" fill="none" stroke="#ffffff" strokeDasharray="7 5" strokeWidth="3"/>}
      {connectionStart===n.id&&<circle cx={n.x} cy={n.y} r="31" fill="none" stroke="#ffec89" strokeWidth="4"/>}
      {(n.kind!=='corridor'||selected===n.id)&&<g pointerEvents="none"><rect x={n.x-75} y={n.y+24} width="150" height="28" rx="7" fill="#0e1520" fillOpacity=".9"/><text x={n.x} y={n.y+42} fontSize="13" fontWeight="600" textAnchor="middle" fill="#e5eaf2">{n.label.length>21?n.label.slice(0,20)+'…':n.label}</text></g>}
    </g>)}
    {start&&isVisible(start,floor)&&<circle cx={start.x} cy={start.y} r="34" fill="none" stroke="#57ffc3" strokeWidth="4" strokeDasharray="7 6" pointerEvents="none"/>}
    {dest&&isVisible(dest,floor)&&<circle cx={dest.x} cy={dest.y} r="34" fill="none" stroke="#ff7bdc" strokeWidth="5" pointerEvents="none"/>}
   </svg></div>}<div className="legend"><span><i style={{background:COLORS.corridor}}/> Corridoi</span><span><i style={{background:COLORS.stair}}/> Scale</span><span><i style={{background:COLORS.room}}/> Laboratori</span><span><i style={{background:COLORS.qr}}/> QR</span><span><i style={{background:'#ff7bdc'}}/> Percorso</span></div></div>
  {editMode&&<aside className="inspector"><div className="section-label">05 / PROPRIETÀ</div>{selectedNode?<>
   <div className="inspector-heading"><div className="big-icon" style={{color:COLORS[selectedNode.kind]}}>●</div><div><strong>{selectedNode.label}</strong><small>{selectedNode.id}</small></div></div>
   <label className="field-label">Nome / etichetta</label><input type="text" value={selectedNode.label} onChange={e=>change(selectedNode.id,{label:e.target.value})}/>
   <label className="field-label">Tipo di punto</label><select value={selectedNode.kind} onChange={e=>change(selectedNode.id,{kind:e.target.value as Kind})}><option value="corridor">Corridoio / incrocio</option><option value="stair">Scala</option><option value="room">Aula / laboratorio</option><option value="qr">Posizione QR</option></select>
   <label className="field-label">Piano</label><select value={selectedNode.floor} onChange={e=>change(selectedNode.id,{floor:e.target.value==='all'?'all':Number(e.target.value) as Floor})}><option value="all">Tutti i 5 piani</option>{FLOORS.map(f=><option key={f} value={f}>{floorLabel(f)}</option>)}</select>
   <div className="coordinate-grid"><div><label className="field-label">X</label><input type="number" value={selectedNode.x} onChange={e=>change(selectedNode.id,{x:Number(e.target.value)})}/></div><div><label className="field-label">Y</label><input type="number" value={selectedNode.y} onChange={e=>change(selectedNode.id,{y:Number(e.target.value)})}/></div></div>
   <div className="section-label spaced">COLLEGAMENTI</div>{plan.edges.filter(e=>e.a===selectedNode.id||e.b===selectedNode.id).map(e=>{const other=e.a===selectedNode.id?e.b:e.a;return <div className="edge-item" key={`${e.a}-${e.b}`}><span>{planNode(plan,other)?.label??other}</span><button title="Rimuovi collegamento" onClick={()=>removeEdge(e.a,e.b)}><Trash2 size={15}/></button></div>;})}
   <button className="danger" onClick={removeSelected}><Trash2 size={16}/> Elimina punto</button>
   {selectedNode.kind==='qr'&&<div className="qr-link"><label className="field-label">URL per il QR</label><input readOnly value={sourceUrl(selectedNode)} onClick={e=>e.currentTarget.select()}/><button onClick={()=>navigator.clipboard?.writeText(sourceUrl(selectedNode))}>Copia link QR</button><p className="hint">Genera un QR con questo URL dopo aver pubblicato il sito.</p></div>}
   </>:<div className="empty-selection"><MousePointer2 size={30}/><strong>Seleziona un punto</strong><p>Sposta le scale sui punti reali, rinomina le aule e crea collegamenti lungo i corridoi.</p></div>}
   <div className="note"><Info size={17}/><div><strong>Importante</strong><p>La pianta del secondo piano è un riferimento; alcune aule sono coperte dai riflessi. Il piano terra e i collegamenti reali devono essere verificati prima di usare la navigazione.</p></div></div>
  </aside>}
  </main><footer><span>{message}</span><span>{plan.nodes.length} punti · {plan.edges.length} collegamenti · 5 piani</span></footer>
 </div>;
}
