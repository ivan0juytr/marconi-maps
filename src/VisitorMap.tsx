import {useEffect,useMemo,useRef,useState} from 'react';
import type {Floor,Node,Plan} from './model';
import {isVisible} from './model';

type RouteStep={id:string;floor:Floor};
type EstimatedPoint={x:number;y:number;floor:Floor};
type Props={plan:Plan;floor:Floor;route:RouteStep[];startId:string;destinationId:string;estimated:EstimatedPoint|null;zoom:number;follow:boolean};
type P={x:number;y:number};
const PINK='#ff6bc9';

/** Proiezione pseudo-3D illustrativa (nessuna georeferenziazione): riusa i nodi modificabili dell'editor. */
function project(x:number,y:number,z=0):P{
 const angle=-11*Math.PI/180;
 const dx=x-435,dy=y-555;
 return {x:450+(dx*Math.cos(angle)-dy*Math.sin(angle))*.96,
         y:520+(dx*Math.sin(angle)+dy*Math.cos(angle))*.82-z};
}
const fmt=(p:P)=>`${p.x.toFixed(1)},${p.y.toFixed(1)}`;
const polygon=(pts:P[])=>pts.map(fmt).join(' ');
function prism(x:number,y:number,w:number,h:number,height:number,key:string,kind:'room'|'wing'|'stair'='room'){
 const corners=[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
 const a=corners.map(([xx,yy])=>project(xx,yy,0));
 const b=corners.map(([xx,yy])=>project(xx,yy,height));
 const top=kind==='stair'?'#9687c7':kind==='wing'?'#29394b':'#8291a6';
 return <g key={key} className="vmap-building">
   <polygon points={polygon([a[0],a[1],b[1],b[0]])} fill="#405064"/>
   <polygon points={polygon([a[1],a[2],b[2],b[1]])} fill="#536176"/>
   <polygon points={polygon([a[2],a[3],b[3],b[2]])} fill="#354558"/>
   <polygon points={polygon([a[3],a[0],b[0],b[3]])} fill="#3b4b60"/>
   <polygon points={polygon(b)} fill={top} stroke="#aab6c9" strokeOpacity=".65" strokeWidth="1.3"/>
 </g>;
}
export default function VisitorMap({plan,floor,route,startId,destinationId,estimated,zoom,follow}:Props){
 const root=useRef<HTMLDivElement|null>(null);
 const [size,setSize]=useState({width:400,height:800});
 useEffect(()=>{
   if(!root.current)return;
   const observer=new ResizeObserver(entries=>{const el=entries[0];if(el)setSize({width:el.contentRect.width,height:el.contentRect.height});});
   observer.observe(root.current);return()=>observer.disconnect();
 },[]);
 const byId=useMemo(()=>new Map(plan.nodes.map(n=>[n.id,n])),[plan]);
 const visible=useMemo(()=>plan.nodes.filter(n=>isVisible(n,floor)),[plan,floor]);
 const corridorEdges=useMemo(()=>plan.edges.flatMap(e=>{
   const a=byId.get(e.a),b=byId.get(e.b);
   return a&&b&&a.kind==='corridor'&&b.kind==='corridor'&&isVisible(a,floor)&&isVisible(b,floor)?[{a,b}]:[];
 }),[plan,byId,floor]);
 const routeSegments=useMemo(()=>{
   const result:Node[][]=[];let chain:Node[]=[];
   for(const step of route){
     const n=byId.get(step.id);
     if(step.floor===floor&&n)chain.push(n);
     else if(chain.length){if(chain.length>1)result.push(chain);chain=[];}
   }
   if(chain.length>1)result.push(chain);
   return result;
 },[route,floor,byId]);
 const mappedPath=(arr:Node[])=>arr.map((p,i)=>`${i?'L':'M'}${fmt(project(p.x,p.y,65))}`).join(' ');
 const rooms=visible.filter(n=>n.kind==='room').sort((a,b)=>a.y-b.y);
 const stairs=visible.filter(n=>n.kind==='stair');
 const destination=byId.get(destinationId);
 const start=byId.get(startId);
 const displayStart=!estimated&&start&&isVisible(start,floor);
 const dot=estimated?.floor===floor?project(estimated.x,estimated.y,78):displayStart?project(start.x,start.y,78):null;
 // Dimensioni coerenti su desktop e telefono: mantiene la sagoma in vista.
 const narrow=size.width<650;
 const spanX=(narrow?790:980)/zoom;
 const spanY=spanX*(size.height/Math.max(size.width,1));
 const camera=follow&&estimated?.floor===floor?project(estimated.x,estimated.y,60):{x:450,y:535};
 const cx=camera.x;
 const cy=camera.y+(follow&&estimated?.floor===floor?(narrow?150:60):0);
 const viewBox=`${cx-spanX/2} ${cy-spanY/2} ${spanX} ${spanY}`;
 return <div ref={root} className="vmap-root" aria-label={`Mappa scolastica del piano ${floor}`}>
   <svg className="vmap-svg" viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mappa isometrica dei corridoi della scuola e percorso rosa">
    <defs>
      <radialGradient id="vmap-back"><stop stopColor="#283d54"/><stop offset=".55" stopColor="#172537"/><stop offset="1" stopColor="#0d1828"/></radialGradient>
      <linearGradient id="vmap-route" x1="0" x2="1" y1="1" y2="0"><stop stopColor="#f453ca"/><stop offset="1" stopColor="#ffade8"/></linearGradient>
      <filter id="vmap-route-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="7"/></filter>
      <filter id="vmap-shadow" x="-30%" y="-40%" width="170%" height="190%"><feDropShadow dx="6" dy="15" stdDeviation="14" floodColor="#000916" floodOpacity=".7"/></filter>
      <pattern id="vmap-grid" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M46 0H0V46" fill="none" stroke="#6a8ba5" strokeWidth=".7" opacity=".14"/></pattern>
    </defs>
    <rect x="-3000" y="-3000" width="6000" height="6000" fill="url(#vmap-back)"/>
    <rect x="-3000" y="-3000" width="6000" height="6000" fill="url(#vmap-grid)"/>
    <g filter="url(#vmap-shadow)">
       {prism(179,530,177,656,17,'wing-left','wing')}
       {prism(684,530,163,656,17,'wing-right','wing')}
       {prism(431,802,649,217,17,'wing-bottom','wing')}
       <polygon points={polygon([[300,350],[570,350],[570,660],[300,660]].map(([x,y])=>project(x,y,18)))} fill="#162d3a" stroke="#416176" strokeWidth="2"/>
       <g opacity=".36" stroke="#366b80" fill="none" strokeWidth="2">
        <path d={`M${fmt(project(327,410,20))} L${fmt(project(532,410,20))} L${fmt(project(532,598,20))} L${fmt(project(327,598,20))} Z`}/>
        <path d={`M${fmt(project(429,410,20))} L${fmt(project(429,598,20))}`}/>
        <circle cx={project(429,504,20).x} cy={project(429,504,20).y} r="37"/>
       </g>
       <text x={project(440,500,20).x} y={project(440,500,20).y+85} fontSize="13" letterSpacing="3" fill="#5a8aa0" textAnchor="middle">CAMPO INTERNO</text>
       {corridorEdges.map(({a,b},i)=>{
         const d=`M${fmt(project(a.x,a.y,36))} L${fmt(project(b.x,b.y,36))}`;
         return <g key={`cor-${i}`}><path d={d} fill="none" stroke="#1a2637" strokeWidth="38" strokeLinecap="round"/><path d={d} fill="none" stroke="#9aaac0" strokeWidth="27" strokeLinecap="round" opacity=".95"/><path d={d} fill="none" stroke="#c8d5e2" strokeWidth="1" strokeDasharray="9 13" opacity=".5"/></g>;
       })}
       {rooms.map(n=>prism(n.x,n.y,n.x<215||n.x>650?51:37,n.y>800?61:49,36,n.id))}
       {stairs.map(n=>prism(n.x,n.y,47,48,44,n.id,'stair'))}
    </g>
    {rooms.map(n=>{
      const p=project(n.x,n.y,45);
      const number=n.label.match(/Aula\s*(\d+)/i)?.[1];
      return <g key={`lab-${n.id}`} opacity=".9"><text x={p.x} y={p.y} fill="#f2f4ff" stroke="#405065" strokeWidth="4" paintOrder="stroke" fontSize="12" fontWeight="750" textAnchor="middle">{number||n.label.slice(0,5)}</text></g>;
    })}
    {stairs.map(n=>{
      const p=project(n.x,n.y,58);
      return <g key={`stairpin-${n.id}`}><circle cx={p.x} cy={p.y} r="20" fill="#67528c" stroke="#e4b7ff" strokeWidth="2"/><text x={p.x} y={p.y+6} fontSize="18" fill="#fff" fontWeight="900" textAnchor="middle">{n.id.slice(-1)}</text></g>;
    })}
    {routeSegments.map((nodes,i)=><g key={`route-${i}`} className="vmap-route" pointerEvents="none">
        <path d={mappedPath(nodes)} fill="none" stroke={PINK} strokeWidth="23" opacity=".65" filter="url(#vmap-route-glow)" strokeLinecap="round" strokeLinejoin="round"/>
        <path d={mappedPath(nodes)} fill="none" stroke="#40224d" strokeWidth="14" opacity=".75" strokeLinecap="round" strokeLinejoin="round"/>
        <path d={mappedPath(nodes)} fill="none" stroke="url(#vmap-route)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
        <path className="vmap-route-dash" d={mappedPath(nodes)} fill="none" stroke="#ffdaf5" strokeWidth="2" strokeDasharray="8 16" strokeLinecap="round"/>
     </g>)}
    {destination&&isVisible(destination,floor)&&(()=>{const p=project(destination.x,destination.y,78);return <g className="vmap-destination"><circle cx={p.x} cy={p.y} r="32" stroke={PINK} strokeOpacity=".5" strokeWidth="2" fill="none"/><circle cx={p.x} cy={p.y} r="14" fill={PINK} stroke="#fff" strokeWidth="4"/><path d={`M${p.x} ${p.y-20}v-30`} stroke={PINK} strokeWidth="3"/><rect x={p.x-69} y={p.y-89} width="138" height="28" rx="14" fill="#172031" stroke="#ba68ad"/><text x={p.x} y={p.y-70} fill="#ffe2f7" fontSize="13" textAnchor="middle" fontWeight="800">DESTINAZIONE</text></g>;})()}
    {dot&&<g className="vmap-user" pointerEvents="none">
      <circle cx={dot.x} cy={dot.y} r="31" fill="#6ab4ff" opacity=".15" className="vmap-user-pulse"/>
      <circle cx={dot.x} cy={dot.y} r="19" fill="#0e3f89" stroke="#b9e4ff" strokeWidth="4"/>
      <circle cx={dot.x} cy={dot.y} r="9" fill="#fff"/>
      <path d={`M${dot.x} ${dot.y-21}l-7 -19 7 6 7 -6 Z`} fill="#6bb7ff" stroke="#fff" strokeWidth="1"/>
    </g>}
    <text x={project(441,940,0).x} y={project(441,940,0).y} fill="#9db7cf" fontSize="13" fontWeight="750" letterSpacing="3" textAnchor="middle" opacity=".7">ISTITUTO MARCONI · HACK</text>
   </svg>
   <div className="vmap-vignette" aria-hidden="true"/>
 </div>;
}
