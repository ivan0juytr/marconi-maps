import {useMemo,useState} from 'react';
import type {Floor,Node,Plan} from './model';
import {isVisible,floorLabel} from './model';

type Point={x:number;y:number};
type Props={plan:Plan;floor:Floor;route:{id:string;floor:Floor}[];startId:string;destinationId:string;onFloorChange:(floor:Floor)=>void};
const PINK='#ff75d7';
const FLOOR_COLORS=['#8b9aaa','#9dabb8','#a7b5c3','#b2bfca','#bdc8d2'];
function corners(x:number,y:number,w:number,h:number):Point[]{return [{x:x-w/2,y:y-h/2},{x:x+w/2,y:y-h/2},{x:x+w/2,y:y+h/2},{x:x-w/2,y:y+h/2}];}
// 2.5D geometric projection: independent of WebGL and therefore usable on Safari/iOS.
export default function IsometricMap({plan,floor,route,startId,destinationId,onFloorChange}:Props){
 const [angle,setAngle]=useState(28);
 const [tilt,setTilt]=useState(37);
 const [zoom,setZoom]=useState(1);
 const [labels,setLabels]=useState(true);
 const [showRooms,setShowRooms]=useState(true);
 const byId=useMemo(()=>new Map(plan.nodes.map(n=>[n.id,n])),[plan]);
 const visible=useMemo(()=>plan.nodes.filter(n=>isVisible(n,floor)),[plan,floor]);
 const rad=angle*Math.PI/180, inclination=Math.sin(tilt*Math.PI/180);
 const project=(x:number,y:number,z=0):Point=>{
   const dx=x-435,dy=y-590;
   return {x:550+zoom*(dx*Math.cos(rad)-dy*Math.sin(rad)),y:442+zoom*((dx*Math.sin(rad)+dy*Math.cos(rad))*inclination-z)};
 };
 const points=(a:Point[])=>a.map(p=>`${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
 const pathOf=(nodes:Node[],z=0)=>nodes.map((n,i)=>`${i?'L':'M'}${project(n.x,n.y,z).x.toFixed(1)},${project(n.x,n.y,z).y.toFixed(1)}`).join(' ');
 const floorElevation=28;
 const roomRects=visible.filter(n=>n.kind==='room').map(n=>{
    const w=n.x>650||n.x<205?53:43;
    const h=n.y>810?58:n.y<725?48:53;
    return {n,w,h,depth:n.x*Math.sin(rad)+n.y*Math.cos(rad)};
 }).sort((a,b)=>a.depth-b.depth);
 const corridors=plan.edges.flatMap(e=>{
   const a=byId.get(e.a),b=byId.get(e.b);
   return a&&b&&a.kind==='corridor'&&b.kind==='corridor'&&isVisible(a,floor)&&isVisible(b,floor)?[{a,b}]:[];
 });
 const segmentRoutes:Node[][]=[];let chain:Node[]=[];
 for(const entry of route){const n=byId.get(entry.id);if(entry.floor===floor&&n){chain.push(n);}else{if(chain.length>1)segmentRoutes.push(chain);chain=[];}}
 if(chain.length>1)segmentRoutes.push(chain);
 const routeNodeIds=new Set(route.filter(p=>p.floor===floor).map(p=>p.id));
 const stairs=visible.filter(n=>n.kind==='stair');
 const start=byId.get(startId),destination=byId.get(destinationId);
 const routeOnFloor=segmentRoutes.length>0;
 function block(x:number,y:number,w:number,h:number,z:number,wallHeight:number,color:string,key:string,alpha=1){
  const base=corners(x,y,w,h).map(p=>project(p.x,p.y,z)),top=corners(x,y,w,h).map(p=>project(p.x,p.y,z+wallHeight));
  return <g key={key} opacity={alpha}>
   <polygon points={points([base[0],base[1],top[1],top[0]])} fill="#475466" stroke="#667789" strokeWidth="1"/>
   <polygon points={points([base[1],base[2],top[2],top[1]])} fill="#5b6878" stroke="#7c8a9b" strokeWidth="1"/>
   <polygon points={points([base[2],base[3],top[3],top[2]])} fill="#404d60" stroke="#6e7c8d" strokeWidth="1"/>
   <polygon points={points([base[3],base[0],top[0],top[3]])} fill="#536072" stroke="#758499" strokeWidth="1"/>
   <polygon points={points(top)} fill={color} stroke="#b7c2d0" strokeWidth="1.3"/>
  </g>;
 }
 return <div className="iso-shell">
  <div className="iso-controls">
   <div className="iso-chip">◈ VISTA 3D · {floorLabel(floor)}</div>
   <div className="iso-control-group"><label>Rotazione <b>{angle}°</b></label><input aria-label="Rotazione 3D" type="range" min="-180" max="180" step="2" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></div>
   <div className="iso-control-group"><label>Inclinazione <b>{tilt}°</b></label><input aria-label="Inclinazione 3D" type="range" min="18" max="85" value={tilt} onChange={e=>setTilt(Number(e.target.value))}/></div>
   <div className="iso-zoom"><button aria-label="Riduci zoom" onClick={()=>setZoom(z=>Math.max(.45,Number((z-.12).toFixed(2))))}>−</button><span>{Math.round(zoom*100)}%</span><button aria-label="Aumenta zoom" onClick={()=>setZoom(z=>Math.min(1.7,Number((z+.12).toFixed(2))))}>+</button></div>
   <button className="iso-minibutton" onClick={()=>{setAngle(28);setTilt(37);setZoom(1);}}>Reset vista</button>
  </div>
  <div className="iso-options"><label><input type="checkbox" checked={showRooms} onChange={e=>setShowRooms(e.target.checked)}/> Aule 3D</label><label><input type="checkbox" checked={labels} onChange={e=>setLabels(e.target.checked)}/> Etichette</label></div>
  <svg className="iso-svg" viewBox="0 0 1100 900" role="img" aria-label="Mappa isometrica 3D della scuola, percorsi e aule sul piano selezionato">
    <defs><radialGradient id="iso-bg"><stop stopColor="#233449"/><stop offset="1" stopColor="#0a1220"/></radialGradient><filter id="iso-glow"><feGaussianBlur stdDeviation="6"/></filter><pattern id="iso-grid" width="35" height="35" patternUnits="userSpaceOnUse"><path d="M35 0H0V35" stroke="#31435b" strokeWidth=".6" fill="none"/></pattern></defs>
    <rect width="1100" height="900" fill="url(#iso-bg)"/><rect width="1100" height="900" fill="url(#iso-grid)" opacity=".38"/>
    {/* Footprint of the three wings. This is a visualization, not a measured floor plan. */}
    {block(218,516,120,670,0,10,'#354759','wing-west')}
    {block(639,516,122,670,0,10,'#354759','wing-east')}
    {block(430,774,535,195,0,10,'#354759','wing-south')}
    {/* Central court remains open. */}
    <polygon points={points(corners(430,495,288,350).map(p=>project(p.x,p.y,11)))} fill="#162c33" stroke="#3b5965" strokeWidth="2"/>
    <text x={project(430,490,12).x} y={project(430,490,12).y} textAnchor="middle" fill="#6c9eac" fontSize="16" letterSpacing="4" opacity=".65">CORTILE INTERNO</text>
    {corridors.map(({a,b},i)=><g key={`${a.id}-${b.id}-${i}`}>
      <path d={pathOf([a,b],14)} stroke="#152333" strokeWidth={29*zoom} fill="none" strokeLinecap="round"/>
      <path d={pathOf([a,b],14)} stroke="#8497ac" strokeWidth={21*zoom} fill="none" strokeLinecap="round"/>
      <path d={pathOf([a,b],15)} stroke="#d5deeb" strokeOpacity=".33" strokeWidth="1.5" strokeDasharray="8 10" fill="none"/>
    </g>)}
    {showRooms&&roomRects.map(({n,w,h})=>block(n.x,n.y,w,h,10,floorElevation,FLOOR_COLORS[floor],n.id,.94))}
    {stairs.map(n=>{
      const p=project(n.x,n.y,45);
      return <g key={n.id}>{block(n.x,n.y,43,43,10,31,'#9872c6',n.id)}
       <circle cx={p.x} cy={p.y} r="16" fill={routeNodeIds.has(n.id)?PINK:'#dfb6ff'} stroke="#f8e7ff" strokeWidth="2"/>
       <text x={p.x} y={p.y+5} fontSize="16" fontWeight="800" textAnchor="middle" fill="#1d1530">{n.id.slice(-1)}</text>
       <text x={p.x+20} y={p.y-16} fill="#f5daff" fontWeight="700" fontSize="15">SCALA {n.id.slice(-1)}</text>
      </g>;
    })}
    {segmentRoutes.map((nodes,i)=><g key={i} pointerEvents="none"><path d={pathOf(nodes,48)} stroke={PINK} strokeWidth="21" opacity=".58" filter="url(#iso-glow)" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path className="animated-route" d={pathOf(nodes,48)} stroke={PINK} strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path className="animated-route" d={pathOf(nodes,49)} stroke="#ffecfa" strokeWidth="2.3" strokeDasharray="9 11" fill="none" strokeLinecap="round"/></g>)}
    {labels&&visible.filter(n=>n.kind==='room').map(n=>{const p=project(n.x,n.y,56);return <g key={`label-${n.id}`}><circle cx={p.x} cy={p.y} r="3" fill="#faf1ff"/><text x={p.x} y={p.y-9} textAnchor="middle" fill="#f5f7fb" stroke="#101927" strokeWidth="3" paintOrder="stroke" fontSize="12" fontWeight="700">{n.label.match(/Aula \d+/)?.[0]??n.label.slice(0,17)}</text></g>;})}
    {start&&isVisible(start,floor)&&(()=>{const p=project(start.x,start.y,62);return <g><circle cx={p.x} cy={p.y} r="14" fill="#41f6ba" stroke="#fff" strokeWidth="3"/><path d={`M${p.x} ${p.y-20}v-38`} stroke="#aaffdd" strokeWidth="2.5" strokeDasharray="5 5"/><text x={p.x+16} y={p.y-32} fill="#b9ffdf" fontSize="14" fontWeight="800">PARTENZA</text></g>;})()}
    {destination&&isVisible(destination,floor)&&(()=>{const p=project(destination.x,destination.y,65);return <g><circle cx={p.x} cy={p.y} r="15" fill="#ff57c5" stroke="#fff" strokeWidth="3"/><circle cx={p.x} cy={p.y} r="23" fill="none" stroke={PINK} strokeWidth="2" strokeDasharray="5 6"/><text x={p.x+24} y={p.y-19} fill="#ffd0ef" fontSize="14" fontWeight="800">DESTINAZIONE</text></g>;})()}
    <g><rect x="21" y="20" width="246" height="70" rx="13" fill="#101827" stroke="#4a385b"/><text x="38" y="46" fill="#ff85dc" fontWeight="800" fontSize="20" letterSpacing="2">MARCONI GPS</text><text x="38" y="72" fill="#afbdd0" fontSize="14">{routeOnFloor?'TRAGITTO EVIDENZIATO':route.length?'PERCORSO SU UN ALTRO PIANO':'SELEZIONA UN PERCORSO'}</text></g>
    <g><circle cx="1033" cy="60" r="24" fill="#1c2938" stroke="#69788b"/><path d="M1033 41 L1026 66 L1033 61 L1040 66 Z" fill="#ff87dc"/><text x="1033" y="27" textAnchor="middle" fill="#fff" fontWeight="800" fontSize="14">N</text></g>
    <g><rect x="22" y="821" width="315" height="54" rx="11" fill="#121b29" stroke="#455368"/><text x="38" y="844" fill="#e5e9f1" fontSize="15" fontWeight="700">PIANO {floor===0?'TERRA':floor}</text><text x="38" y="861" fill="#94a9bb" fontSize="11">Geometria modificabile dalla vista 2D</text></g>
  </svg>
  <div className="iso-floors"><span>PIANI</span>{([0,1,2,3,4] as Floor[]).map(f=><button key={f} onClick={()=>onFloorChange(f)} className={f===floor?'active':''}>{f===0?'T':f}</button>)}</div>
  <p className="iso-disclaimer">Anteprima 2.5D isometrica basata sul modello modificabile. Volumi e altezze sono illustrativi, non misure reali.</p>
 </div>;
}
