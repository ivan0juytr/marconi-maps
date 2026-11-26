import {useEffect,useMemo,useState} from 'react';
import type {Floor,Node,Plan} from './model';
import {FLOORS,findRoute,floorLabel,isVisible} from './model';
import VisitorMap from './VisitorMap';
import {useIndoorTracking} from './useIndoorTracking';
import {
 ArrowLeft,ArrowRight,ArrowUp,Check,CheckCircle2,ChevronDown,ChevronUp,
 Compass,Footprints,HelpCircle,Layers3,LocateFixed,MapPin,Minus,Navigation2,Plus,
 QrCode,RotateCcw,Search,Settings2,ShieldAlert,Signal,SlidersHorizontal,ArrowUpDown,
 X,Info,MoveUpRight,Route as RouteIcon
} from 'lucide-react';
import './visitor.css';

type Props={plan:Plan;onBack:()=>void};
type Step={id:string;floor:Floor};
type Leg={floor:Floor;points:Step[];length:number};
type Mode='qr'|'manual';
const STEP_METERS_DEFAULT=.7;
const PIXELS_PER_METER_DEFAULT=10; // Non calibrato: NON rappresenta una misura reale.
function dist(a:Node,b:Node){return Math.hypot(a.x-b.x,a.y-b.y);}
function describe(n:Node){return n.label.replace(/\s*\(\?\)/g,'').replace(/P(\d)\s*·\s*/,'Piano $1 · ');}
function getLegs(route:Step[],byId:Map<string,Node>):Leg[]{
 const legs:Leg[]=[];
 for(const point of route){
  let leg=legs[legs.length-1];
  if(!leg||leg.floor!==point.floor){leg={floor:point.floor,points:[],length:0};legs.push(leg);}
  const prev=leg.points[leg.points.length-1];
  if(prev){const a=byId.get(prev.id),b=byId.get(point.id);if(a&&b)leg.length+=dist(a,b);}
  leg.points.push(point);
 }
 return legs;
}
function nextTurn(leg:Leg|undefined,byId:Map<string,Node>,progress:number,pixelsPerMeter:number){
 if(!leg)return null;
 let cumulative=0;
 for(let i=1;i<leg.points.length-1;i++){
  const a=byId.get(leg.points[i-1].id),b=byId.get(leg.points[i].id),c=byId.get(leg.points[i+1].id);
  if(!a||!b||!c)continue;
  cumulative+=dist(a,b);
  if(cumulative<=progress+3)continue;
  const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-b.x,vy=c.y-b.y;
  const u=Math.hypot(ux,uy),v=Math.hypot(vx,vy);
  if(u<1||v<1)continue;
  const angle=Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/(u*v))))*180/Math.PI;
  if(angle>=38){
    const turn=ux*vy-uy*vx>0?'destra':'sinistra';
    const meters=Math.max(1,Math.round((cumulative-progress)/pixelsPerMeter));
    return {title:`Svolta a ${turn}`,subtitle:`Tra circa ${meters} m*`};
  }
 }
 return null;
}

function pointAlongLeg(leg:Leg,byId:Map<string,Node>,progress:number){
 const first=byId.get(leg.points[0]?.id);
 if(!first)return null;
 let remaining=progress;
 for(let i=1;i<leg.points.length;i++){
  const a=byId.get(leg.points[i-1].id),b=byId.get(leg.points[i].id);
  if(!a||!b)continue;
  const length=dist(a,b);
  if(remaining<=length){const t=length?remaining/length:0;return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,floor:leg.floor};}
  remaining-=length;
 }
 const last=byId.get(leg.points.at(-1)?.id??'')??first;
 return{x:last.x,y:last.y,floor:leg.floor};
}
export default function Navigator({plan,onBack}:Props){
 const byId=useMemo(()=>new Map(plan.nodes.map(n=>[n.id,n])),[plan]);
 const qrParam=new URLSearchParams(window.location.search).get('start');
 const qrFromUrl=qrParam&&byId.get(qrParam)?.kind==='qr'?qrParam:'';
 const [mode,setMode]=useState<Mode>(qrFromUrl?'qr':'manual');
 const [qr,setQr]=useState(qrFromUrl||'');
 const [startFloor,setStartFloor]=useState<Floor>(0);
 const [startManual,setStartManual]=useState('qr0');
 const [destination,setDestination]=useState('');
 const [query,setQuery]=useState('');
 const [searchOpen,setSearchOpen]=useState(false);
 const [viewFloor,setViewFloor]=useState<Floor>(0);
 const [started,setStarted]=useState(false);
 const [finished,setFinished]=useState(false);
 const [expanded,setExpanded]=useState(true);
 const [helpOpen,setHelpOpen]=useState(false);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [zoom,setZoom]=useState(1);
 const [follow,setFollow]=useState(true);
 const [stepMeters,setStepMeters]=useState(STEP_METERS_DEFAULT);
 const [pixelsPerMeter,setPixelsPerMeter]=useState(PIXELS_PER_METER_DEFAULT);
 const [legIndex,setLegIndex]=useState(0);
 const [legStartSteps,setLegStartSteps]=useState(0);
 const tracking=useIndoorTracking();
 const rooms=useMemo(()=>plan.nodes.filter(n=>n.kind==='room').sort((a,b)=>a.label.localeCompare(b.label,'it',{numeric:true})),[plan]);
 const qrs=useMemo(()=>plan.nodes.filter(n=>n.kind==='qr'),[plan]);
 const manualOptions=useMemo(()=>plan.nodes.filter(n=>isVisible(n,startFloor)&&n.kind!=='corridor').sort((a,b)=>{
  const order=(n:Node)=>n.kind==='qr'?0:n.kind==='stair'?1:2;
  return order(a)-order(b)||a.label.localeCompare(b.label,'it',{numeric:true});
 }),[plan,startFloor]);
 useEffect(()=>{if(!manualOptions.some(n=>n.id===startManual))setStartManual(manualOptions[0]?.id??'');},[manualOptions,startManual]);
 const startId=mode==='qr'?qr:startManual;
 const startNode=byId.get(startId);
 const endNode=byId.get(destination);
 const resolvedStartFloor=startNode?(startNode.floor==='all'?startFloor:startNode.floor):null;
 const resolvedEndFloor=endNode?(endNode.floor==='all'?viewFloor:endNode.floor):null;
 const route=useMemo(()=>startNode&&endNode&&resolvedStartFloor!==null&&resolvedEndFloor!==null?
  findRoute(plan,startId,destination,resolvedStartFloor,resolvedEndFloor):[],[plan,startNode,endNode,resolvedStartFloor,resolvedEndFloor,startId,destination]);
 const legs=useMemo(()=>getLegs(route,byId),[route,byId]);
 const activeLeg=legs[Math.min(legIndex,Math.max(0,legs.length-1))];
 const travelled=Math.max(0,tracking.data.steps-legStartSteps)*stepMeters*pixelsPerMeter;
 const inLeg=Math.min(activeLeg?.length??0,travelled);
 const estimated=started&&activeLeg?pointAlongLeg(activeLeg,byId,inLeg):null;
 const allDistance=legs.reduce((sum,leg)=>sum+leg.length,0);
 const remainingDistance=Math.max(0,(legs.slice(legIndex).reduce((sum,leg)=>sum+leg.length,0)-inLeg)/pixelsPerMeter);
 const verticalFloors=route.slice(1).filter((step,i)=>step.floor!==route[i].floor).length;
 const currentStair=activeLeg?.points.at(-1)?byId.get(activeLeg.points.at(-1)!.id):null;
 // Salta soltanto i pianerottoli senza tratto orizzontale; non inventa l'avanzamento verticale.
 const nextLegIndex=useMemo(()=>{
  if(!started||legIndex>=legs.length-1)return null;
  let i=legIndex+1;
  while(i<legs.length-1&&legs[i].length<1)i++;
  return i;
 },[legs,legIndex,started]);
 const nextLeg=nextLegIndex===null?null:legs[nextLegIndex];
 const suggestions=useMemo(()=>{
  const q=query.toLocaleLowerCase('it').trim();
  if(!q)return [rooms.find(n=>n.id==='f2_aula_24'),rooms.find(n=>n.id==='f3_aula_12'),rooms.find(n=>n.id==='f4_aula_07'),...rooms.slice(0,3)].filter((x,i,arr):x is Node=>!!x&&arr.findIndex(t=>t?.id===x.id)===i);
  return rooms.filter(n=>n.label.toLocaleLowerCase('it').includes(q)||`${n.floor} ${n.label.match(/Aula\s*(\d+)/i)?.[1]??''}`.includes(q)).slice(0,9);
 },[query,rooms]);
 const positionNode=started?null:startNode;
 const mapStartId=positionNode?.id??'';
 const statusGPS=tracking.data.gpsAccuracy===null?'GPS non disponibile':`GPS ±${tracking.data.gpsAccuracy} m`;
 const stateStatus=tracking.data.status==='attivo'?'Sensori attivi':tracking.data.status==='avvio'?'Richiesta permessi…':tracking.data.status==='errore'?'Sensori non disponibili':'Posizione iniziale';
 const turn=nextTurn(activeLeg,byId,inLeg,pixelsPerMeter);
 const canStart=route.length>0;
 const selectDestination=(n:Node)=>{setDestination(n.id);setQuery(describe(n));setSearchOpen(false);setStarted(false);setFinished(false);if(n.floor!=='all'&&!startNode)setViewFloor(n.floor);};
 const resetForNew=()=>{tracking.stop();tracking.reset();setStarted(false);setFinished(false);setLegIndex(0);setLegStartSteps(0);setExpanded(true);};
 const begin=()=>{if(!route.length)return;tracking.reset();setLegIndex(0);setLegStartSteps(0);setFinished(false);setStarted(true);setExpanded(false);setFollow(true);if(resolvedStartFloor!==null)setViewFloor(resolvedStartFloor);};
 const confirmStairs=()=>{
   if(nextLegIndex===null||!nextLeg)return;
   setLegIndex(nextLegIndex);setLegStartSteps(tracking.data.steps);setViewFloor(nextLeg.floor);setFollow(true);
 };
 const activeInstruction=started?(turn?.title??(nextLeg?`Raggiungi ${currentStair?.label??'la scala indicata'}`:'Segui il percorso rosa fino alla destinazione')):'Scegli una destinazione';
 const destinationLabel=endNode?describe(endNode):'Laboratorio o aula';
 return <div className="visitor">
   <div className="visitor-map" aria-label="Mappa di navigazione">
     <VisitorMap plan={plan} floor={viewFloor} route={route} startId={mapStartId} destinationId={destination} estimated={estimated} zoom={zoom} follow={follow}/>
   </div>
   <header className="visitor-header">
     <div className="v-brand"><div className="v-brand-symbol"><Navigation2 size={19} fill="currentColor"/></div><div><strong>marconi<span>maps</span></strong><small>OPEN DAY • BARI</small></div></div>
     <div className="v-head-right"><span className="v-pill v-header-status"><span className={`v-status-dot ${tracking.data.status==='attivo'?'green':''}`}/>{tracking.data.status==='attivo'?'Tracking attivo':'GPS indoor · Beta'}</span><button className="v-round" aria-label="Informazioni sul progetto" title="Informazioni" onClick={()=>setHelpOpen(true)}><HelpCircle size={19}/></button></div>
   </header>
   <div className="v-floating-left">
     <div className="v-context-tag"><span className="v-context-pulse"/> MARCONI-HACK <span className="v-context-divider">/</span> {floorLabel(viewFloor).toUpperCase()}</div>
     {route.length>0&&<div className="v-route-key"><span/> Percorso selezionato</div>}
   </div>
   <div className="v-floor-rail" role="group" aria-label="Seleziona piano visualizzato"><span>PIANO</span>{[4,3,2,1,0].map(f=><button aria-label={`Visualizza ${floorLabel(f as Floor)}`} aria-pressed={viewFloor===f} key={f} className={viewFloor===f?'active':''} onClick={()=>{setViewFloor(f as Floor);setFollow(false);}}>{f===0?'T':f}</button>)}</div>
   <div className="v-map-tools">
     <button className="v-map-round" title="Aumenta zoom" aria-label="Aumenta zoom" onClick={()=>setZoom(z=>Math.min(2.3,+(z+.2).toFixed(2)))}><Plus size={19}/></button>
     <button className="v-map-round" title="Riduci zoom" aria-label="Riduci zoom" onClick={()=>setZoom(z=>Math.max(.65,+(z-.2).toFixed(2)))}><Minus size={19}/></button>
     <button className="v-map-round v-map-locate" title="Centra sulla posizione stimata" aria-label="Centra sulla posizione stimata" onClick={()=>{setFollow(true);if(estimated)setViewFloor(estimated.floor);setZoom(1.3);}}><LocateFixed size={19}/></button>
   </div>
   <div className="v-north"><Compass size={17}/> N</div>
   {started&&!finished&&<div className="v-guidance"><div className="v-guide-icon"><ArrowUp size={31} strokeWidth={2.6}/></div><div><span>PROSSIMA INDICAZIONE</span><strong>{turn?.title??(nextLeg?`Vai verso ${currentStair?.label.replace(/ ·.*/,'')??'la scala'}`:'Segui la linea rosa')}</strong><small>{turn?.subtitle??(nextLeg?`Poi raggiungi ${floorLabel(nextLeg.floor)}`:destinationLabel)}</small></div></div>}
   {started&&finished&&<div className="v-guidance"><div className="v-guide-icon success"><Check size={28}/></div><div><span>PERCORSO CONCLUSO</span><strong>Destinazione raggiunta</strong><small>Buona visita al Marconi-Hack!</small></div></div>}
   {(!expanded)&&<button className="v-open-sheet" onClick={()=>setExpanded(true)}><ChevronUp size={16}/>{started?'Dettagli navigazione':'Dove vuoi andare?'}</button>}
   <section className={`v-sheet ${expanded?'expanded':'compact'} ${started?'in-navigation':'in-planning'}`} aria-label="Pannello navigazione">
    <button className="v-sheet-handle" aria-label={expanded?'Riduci pannello':'Espandi pannello'} onClick={()=>setExpanded(v=>!v)}><span/></button>
    {!started?<>
      <div className="v-sheet-head"><div><span className="v-kicker">IL TUO PERCORSO</span><h1>Dove vuoi andare?</h1><p>Scegli un laboratorio. Al percorso pensiamo noi.</p></div><span className="v-destination-icon"><MapPin size={25}/></span></div>
      <div className="v-search-wrap"><Search size={20}/><input aria-label="Cerca laboratorio o aula" value={query} onChange={e=>{setQuery(e.target.value);setDestination('');setSearchOpen(true);}} onFocus={()=>setSearchOpen(true)} onBlur={()=>setTimeout(()=>setSearchOpen(false),140)} placeholder="Cerca laboratorio o aula…"/>{query&&<button aria-label="Cancella ricerca" onClick={()=>{setDestination('');setQuery('');setSearchOpen(true);}}><X size={17}/></button>}</div>
      {searchOpen&&<div className="v-suggestions" role="listbox">{suggestions.length? suggestions.map(n=><button role="option" aria-selected={n.id===destination} key={n.id} onMouseDown={e=>e.preventDefault()} onClick={()=>selectDestination(n)}><span className="v-suggestion-symbol"><MapPin size={15}/></span><span><strong>{describe(n)}</strong><small>{floorLabel(n.floor as Floor)} · {n.label.includes('?')?'Da verificare':'Aula / laboratorio'}</small></span><ArrowRight size={16}/></button>):<p>Nessuna aula trovata. Puoi aggiungerla dall'editor.</p>}</div>}
      <div className="v-line-section"><span className="v-form-title">Da dove parti?</span><div className="v-origin-tabs"><button className={mode==='manual'?'selected':''} onClick={()=>{setMode('manual');setExpanded(true);}}><MapPin size={16}/> Piano + aula</button><button className={mode==='qr'?'selected':''} onClick={()=>setMode('qr')}><QrCode size={16}/> QR code</button></div></div>
      {mode==='manual'?<div className="v-manual-fields">
       <label>Il tuo piano</label><div className="v-floor-choice">{FLOORS.map(f=><button key={f} className={startFloor===f?'active':''} onClick={()=>setStartFloor(f)}>{f===0?'Terra':`${f}°`}</button>)}</div>
       <label htmlFor="v-manual-start">L'aula o il punto in cui ti trovi</label><div className="v-select-wrap"><MapPin size={17}/><select id="v-manual-start" value={manualOptions.some(n=>n.id===startManual)?startManual:manualOptions[0]?.id??''} onChange={e=>setStartManual(e.target.value)}>{manualOptions.map(n=><option key={n.id} value={n.id}>{describe(n)}</option>)}</select><ChevronDown size={17}/></div>
      </div>:<div className="v-qr-group"><div className="v-qr-icon"><QrCode size={26}/></div><div><strong>{qrFromUrl?'QR rilevato dal link':'Partenza tramite QR'}</strong><p>Scansiona il QR affisso nella scuola con la fotocamera del telefono. Per una prova puoi scegliere un punto qui sotto.</p></div><div className="v-select-wrap"><QrCode size={17}/><select aria-label="Punto QR di partenza" value={qr} onChange={e=>setQr(e.target.value)}><option value="">Seleziona punto QR…</option>{qrs.map(n=><option key={n.id} value={n.id}>{describe(n)}</option>)}</select><ChevronDown size={17}/></div></div>}
      {route.length>0&&<div className="v-preview-summary"><div><RouteIcon size={18}/><strong>{Math.round(allDistance/pixelsPerMeter)} m*</strong><small>Tragitto stimato</small></div><div><ArrowUpDown size={18}/><strong>{verticalFloors} {verticalFloors===1?'piano':'piani'}</strong><small>Dislivello</small></div><div><Layers3 size={18}/><strong>{legs.length} {legs.length===1?'livello':'livelli'}</strong><small>Da attraversare</small></div></div>}
      <button className="v-primary" disabled={!canStart} onClick={begin}><Navigation2 size={19} fill="currentColor"/>{canStart?'Avvia navigazione':'Scegli la destinazione'}<ArrowRight size={18}/></button>
      <p className="v-footnote">* Le distanze sono indicative: la scala della mappa deve ancora essere calibrata.</p>
    </>:<>
      <div className="v-now-head"><div><span className="v-kicker">NAVIGAZIONE IN CORSO</span><h2>{finished?'Sei arrivato!':destinationLabel}</h2><p><MapPin size={14}/>{finished?'Percorso terminato':`${floorLabel(activeLeg?.floor??viewFloor)} · posizione stimata`}</p></div><button className="v-light-circle" title="Cambia percorso" aria-label="Cambia percorso" onClick={resetForNew}><RotateCcw size={20}/></button></div>
      <div className="v-progress-top"><span>{finished?'100%':'Avanzamento stimato'}</span><strong>{finished?'Completato':`${Math.max(0,Math.round(remainingDistance))} m* rimanenti`}</strong></div>
      <div className="v-progress-track"><div style={{width:`${finished?100:allDistance?Math.min(100,Math.max(2,100*((legs.slice(0,legIndex).reduce((s,l)=>s+l.length,0)+inLeg)/allDistance))):0}%`}}/></div>
      <div className="v-next-step"><div className="v-next-icon">{nextLeg?<MoveUpRight size={25}/>:<Navigation2 size={25}/>}</div><div><span>INDICAZIONE</span><strong>{finished?'Benvenuto!':activeInstruction}</strong><small>{turn?.subtitle??(nextLeg?`Per raggiungere ${floorLabel(nextLeg.floor)}`:'Rimani sul percorso evidenziato in rosa')}</small></div></div>
      {nextLeg&&!finished&&<button className="v-stair-confirm" onClick={confirmStairs}><ArrowUpDown size={18}/> Sono arrivato al {floorLabel(nextLeg.floor)} <ArrowRight size={17}/></button>}
      {!nextLeg&&!finished&&<button className="v-stair-confirm" onClick={()=>setFinished(true)}><CheckCircle2 size={18}/> Confermo: sono arrivato al laboratorio</button>}
      <div className="v-sensor-row"><div className="v-sensor-state"><span className={`v-small-led ${tracking.data.status==='attivo'?'live':''}`}/><strong>{stateStatus}</strong><small>{tracking.data.steps} passi · {statusGPS}</small></div><button className={tracking.data.status==='attivo'?'v-sensor-btn on':'v-sensor-btn'} onClick={()=>tracking.data.status==='attivo'||tracking.data.status==='non-supportato'?tracking.stop():tracking.start()}>{tracking.data.status==='attivo'?'Disattiva':'Attiva sensori'}</button></div>
      {tracking.data.motionError&&<p className="v-error"><Info size={14}/>{tracking.data.motionError}</p>}
      {tracking.data.gpsError&&<p className="v-error"><Info size={14}/>{tracking.data.gpsError}</p>}
      <div className="v-secondary-actions"><button onClick={()=>setSettingsOpen(true)}><SlidersHorizontal size={16}/> Calibrazione</button><button onClick={()=>setHelpOpen(true)}><ShieldAlert size={16}/> Precisione</button></div>
    </>}
   </section>
   {helpOpen&&<div className="v-modal-layer" onMouseDown={()=>setHelpOpen(false)}><div className="v-modal" role="dialog" aria-modal="true" aria-label="Informazioni navigazione" onMouseDown={e=>e.stopPropagation()}><button className="v-modal-close" aria-label="Chiudi" onClick={()=>setHelpOpen(false)}><X size={20}/></button><span className="v-modal-icon"><Compass size={24}/></span><h2>Come funziona Marconi Maps</h2><p>Scansiona un QR oppure scegli piano e aula. La rotta rosa usa i corridoi e le tre scalinate presenti nel modello.</p><div className="v-modal-item"><LocateFixed size={19}/><div><strong>GPS del telefono</strong><p>Leggiamo le coordinate e la loro accuratezza, ma non le usiamo per posizionarti negli interni: manca la calibrazione geografica della scuola e al chiuso possono essere imprecise.</p></div></div><div className="v-modal-item"><Footprints size={19}/><div><strong>Accelerometro e bussola</strong><p>Il contapassi sposta il puntino lungo il tragitto previsto. È una stima sperimentale: non rileva se cambi corridoio, né determina automaticamente il piano.</p></div></div><div className="v-modal-item"><QrCode size={19}/><div><strong>Per recuperare la posizione</strong><p>Scansiona il QR più vicino oppure interrompi e scegli il punto da cui riparti.</p></div></div><p className="v-legal">Prototipo didattico. Non usare per emergenze o evacuazioni.</p><button className="v-primary" onClick={()=>setHelpOpen(false)}>Ho capito <Check size={18}/></button></div></div>}
   {settingsOpen&&<div className="v-modal-layer" onMouseDown={()=>setSettingsOpen(false)}><div className="v-modal" role="dialog" aria-modal="true" aria-label="Calibrazione" onMouseDown={e=>e.stopPropagation()}><button className="v-modal-close" aria-label="Chiudi" onClick={()=>setSettingsOpen(false)}><X size={20}/></button><span className="v-modal-icon"><Settings2 size={24}/></span><h2>Calibrazione sensori</h2><p>Valori provvisori da misurare sul posto. La modifica cambia la stima del puntino, non la posizione GPS.</p><label className="v-setting-label">Lunghezza media passo <b>{stepMeters.toFixed(2)} m</b><input type="range" min=".35" max="1.1" step=".05" value={stepMeters} onChange={e=>setStepMeters(+e.target.value)}/></label><label className="v-setting-label">Pixel per metro <b>{pixelsPerMeter}</b><input type="range" min="2" max="30" step="1" value={pixelsPerMeter} onChange={e=>setPixelsPerMeter(+e.target.value)}/></label><div className="v-data-grid"><div><Footprints size={17}/><strong>{tracking.data.steps}</strong><small>Passi</small></div><div><Compass size={17}/><strong>{tracking.data.heading===null?'—':`${tracking.data.heading}°`}</strong><small>Orientamento</small></div><div><Signal size={17}/><strong>{tracking.data.gpsAccuracy===null?'—':`±${tracking.data.gpsAccuracy} m`}</strong><small>GPS</small></div></div><button className="v-primary" onClick={()=>setSettingsOpen(false)}>Salva calibrazione <Check size={18}/></button></div></div>}
   <div className="v-desktop-editor">Versione visitatore <button onClick={onBack}><ArrowLeft size={13}/> Editor</button></div>
 </div>;
}
