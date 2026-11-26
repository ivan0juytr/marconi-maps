/**
 * Marconi–Hack · modello navigabile derivato dalla planimetria del SECONDO piano.
 * Tutte le coordinate sono pixel del canvas SVG (868 × 1162), NON metri reali.
 * Topologia e collocazione sono una prima trascrizione modificabile: NON una
 * planimetria certificata. Dove l'immagine è illeggibile, marcato "verificare".
 *
 * Il piano terra usa soltanto corridoi e scale finché non viene rilevato.
 */
export type Floor = 0 | 1 | 2 | 3 | 4;
export type Kind = 'corridor' | 'stair' | 'room' | 'qr';
export type Node = {
  id: string;
  x: number;
  y: number;
  kind: Kind;
  label: string;
  floor: Floor | 'all';
};
export type Edge = {a: string; b: string};
export type Plan = {version: 1; nodes: Node[]; edges: Edge[]};
export const FLOORS: Floor[] = [0, 1, 2, 3, 4];
export const floorLabel = (f: Floor) => f === 0 ? 'Piano terra' : `${f}° piano`;
export const isVisible = (n: Node, f: Floor) => n.floor === 'all' || n.floor === f;

// Le tre scale sono quelle indicate sulla planimetria: C sinistra, A centro, B destra.
// La rete segue la U interna: ramo sinistro → ramo orizzontale → ramo destro.
const corridor: Node[] = [
  {id:'L270', x:219,y:270,kind:'corridor',label:'Corridoio sinistro nord',floor:'all'},
  {id:'L340', x:219,y:340,kind:'corridor',label:'Corridoio sinistro',floor:'all'},
  {id:'L410', x:219,y:410,kind:'corridor',label:'Corridoio sinistro',floor:'all'},
  {id:'L480', x:219,y:480,kind:'corridor',label:'Corridoio sinistro',floor:'all'},
  {id:'L550', x:219,y:550,kind:'corridor',label:'Corridoio sinistro',floor:'all'},
  {id:'L632', x:219,y:632,kind:'corridor',label:'Corridoio sinistro · scala C',floor:'all'},
  {id:'L760', x:219,y:760,kind:'corridor',label:'Corridoio sinistro · angolo',floor:'all'},
  {id:'H270', x:270,y:760,kind:'corridor',label:'Corridoio orizzontale',floor:'all'},
  {id:'H340', x:340,y:760,kind:'corridor',label:'Corridoio orizzontale · scala A',floor:'all'},
  {id:'H410', x:410,y:760,kind:'corridor',label:'Corridoio orizzontale',floor:'all'},
  {id:'H480', x:480,y:760,kind:'corridor',label:'Corridoio orizzontale',floor:'all'},
  {id:'H550', x:550,y:760,kind:'corridor',label:'Corridoio orizzontale',floor:'all'},
  {id:'H620', x:620,y:760,kind:'corridor',label:'Corridoio orizzontale',floor:'all'},
  {id:'R760', x:642,y:760,kind:'corridor',label:'Corridoio destro · angolo',floor:'all'},
  {id:'R632', x:642,y:632,kind:'corridor',label:'Corridoio destro · scala B',floor:'all'},
  {id:'R550', x:642,y:550,kind:'corridor',label:'Corridoio destro',floor:'all'},
  {id:'R480', x:642,y:480,kind:'corridor',label:'Corridoio destro',floor:'all'},
  {id:'R410', x:642,y:410,kind:'corridor',label:'Corridoio destro',floor:'all'},
  {id:'R340', x:642,y:340,kind:'corridor',label:'Corridoio destro',floor:'all'},
  {id:'R270', x:642,y:270,kind:'corridor',label:'Corridoio destro nord',floor:'all'},
];

const stairs: Node[] = [
  {id:'stA',x:340,y:717,kind:'stair',label:'Scala A · centrale',floor:'all'},
  {id:'stB',x:670,y:632,kind:'stair',label:'Scala B · destra',floor:'all'},
  {id:'stC',x:188,y:632,kind:'stair',label:'Scala C · sinistra',floor:'all'},
];

// Posizioni approssimate delle aule lette dalla pianta. 3 e alcuni ambienti
// risultano coperti da riflessi; NON inventiamo una numerazione certa.
// x,y = marker nell'aula; door = nodo di corridoio da cui è raggiungibile.
export type RoomTemplate = {number:number; x:number; y:number; door:string; note?:string};
export const STANDARD_ROOMS: RoomTemplate[] = [
  {number:1,x:681,y:335,door:'R340'},
  {number:2,x:681,y:395,door:'R410'},
  {number:3,x:681,y:447,door:'R480',note:'Numerazione/posizione da verificare: riflesso'},
  {number:4,x:681,y:512,door:'R550'},
  {number:5,x:681,y:704,door:'R632'},
  {number:6,x:681,y:852,door:'R760'},
  {number:7,x:626,y:852,door:'H620'},
  {number:8,x:581,y:852,door:'H550'},
  {number:9,x:535,y:852,door:'H550'},
  {number:10,x:490,y:852,door:'H480'},
  {number:11,x:444,y:852,door:'H410'},
  {number:12,x:400,y:852,door:'H410'},
  {number:13,x:355,y:852,door:'H340'},
  {number:14,x:310,y:852,door:'H270'},
  {number:15,x:258,y:852,door:'H270'},
  {number:16,x:182,y:852,door:'L760',note:'Ambiente con postazioni: verificare denominazione'},
  {number:17,x:181,y:708,door:'L760'},
  {number:18,x:181,y:550,door:'L550'},
  {number:19,x:181,y:472,door:'L480'},
  {number:20,x:181,y:404,door:'L410'},
  {number:21,x:181,y:337,door:'L340'},
  {number:22,x:265,y:694,door:'H270'},
  {number:23,x:304,y:694,door:'H340'},
  {number:24,x:377,y:694,door:'H410'},
  {number:25,x:422,y:694,door:'H410'},
  {number:26,x:466,y:694,door:'H480'},
  {number:27,x:568,y:694,door:'H550'},
  {number:28,x:619,y:694,door:'H620'},
];

function makeRooms(): Node[] {
  return ([1,2,3,4] as Floor[]).flatMap(f => STANDARD_ROOMS.map(r => ({
    id:`f${f}_aula_${String(r.number).padStart(2,'0')}`,
    x:r.x,y:r.y,kind:'room' as const,floor:f,
    label:`P${f} · Aula ${r.number}${r.note?' (?)':''}`,
  })));
}

const chain = (ids: string[]): Edge[] => ids.slice(1).map((id,i) => ({a:ids[i],b:id}));
const mainEdges: Edge[] = [
  ...chain(['L270','L340','L410','L480','L550','L632','L760','H270','H340','H410','H480','H550','H620','R760','R632','R550','R480','R410','R340','R270']),
  {a:'stA',b:'H340'}, {a:'stB',b:'R632'}, {a:'stC',b:'L632'},
];
const roomEdges: Edge[] = ([1,2,3,4] as Floor[]).flatMap(f => STANDARD_ROOMS.map(r => ({
  a:`f${f}_aula_${String(r.number).padStart(2,'0')}`,b:r.door,
})));

// Ingresso e QR al piano terra NON determinabili dalla pianta del secondo piano.
// Posizione demo, DA SPOSTARE prima dell'utilizzo durante l'Open Day.
const groundQR: Node = {id:'qr0',x:340,y:798,kind:'qr',label:'QR ingresso · POSIZIONE DA VERIFICARE',floor:0};

export const INITIAL: Plan = {
  version:1,
  nodes:[...corridor,...stairs,groundQR,...makeRooms()],
  edges:[...mainEdges,...roomEdges,{a:'qr0',b:'H340'}],
};

/**
 * Dijkstra tra nodi e piani. Il peso di un corridoio è distanza nel disegno;
 * scala: costo relativo e PROVVISORIO, NON secondi o metri reali.
 * Le scale A/B/C si collegano verticalmente su tutti i 5 piani.
 */
export function findRoute(plan:Plan,startId:string,endId:string,startFloor:Floor,endFloor:Floor):{id:string;floor:Floor}[]{
  const byId=new Map(plan.nodes.map(n=>[n.id,n]));
  const key=(id:string,f:Floor)=>`${id}@${f}`;
  const graph=new Map<string,{to:string;cost:number}[]>();
  function link(a:string,b:string,cost:number){
    graph.set(a,[...(graph.get(a)??[]),{to:b,cost}]);
    graph.set(b,[...(graph.get(b)??[]),{to:a,cost}]);
  }
  for(const floor of FLOORS){
    for(const edge of plan.edges){
      const a=byId.get(edge.a),b=byId.get(edge.b);
      if(!a||!b||!isVisible(a,floor)||!isVisible(b,floor))continue;
      link(key(a.id,floor),key(b.id,floor),Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)));
    }
  }
  for(const stair of plan.nodes.filter(n=>n.kind==='stair'&&n.floor==='all')){
    for(let i=0;i<4;i++)link(key(stair.id,i as Floor),key(stair.id,(i+1) as Floor),170);
  }
  const start=key(startId,startFloor),end=key(endId,endFloor);
  if(!byId.has(startId)||!byId.has(endId)||!graph.has(start)||!graph.has(end))return [];
  const dist=new Map<string,number>([[start,0]]);
  const previous=new Map<string,string>();
  const queue=new Set<string>([start]);
  while(queue.size){
    let current='';
    for(const id of queue)if(!current||(dist.get(id)??Infinity)<(dist.get(current)??Infinity))current=id;
    queue.delete(current);
    if(current===end)break;
    for(const next of graph.get(current)??[]){
      const cost=(dist.get(current)??Infinity)+next.cost;
      if(cost<(dist.get(next.to)??Infinity)){
        dist.set(next.to,cost);previous.set(next.to,current);queue.add(next.to);
      }
    }
  }
  if(start!==end&&!previous.has(end))return [];
  const route:string[]=[end];
  while(route[0]!==start){
    const p=previous.get(route[0]);if(!p)return [];
    route.unshift(p);
  }
  return route.map(s=>{const [id,f]=s.split('@');return {id,floor:Number(f) as Floor};});
}

/** Verifica basilare per evitare che un JSON danneggi le relazioni nell'editor. */
export function parsePlan(raw:unknown):Plan{
  if(!raw||typeof raw!=='object')throw new Error('JSON non valido');
  const p=raw as Record<string,unknown>;
  if(p.version!==1||!Array.isArray(p.nodes)||!Array.isArray(p.edges))throw new Error('Formato progetto incompatibile');
  const nodes=p.nodes as Node[],edges=p.edges as Edge[];
  const ids=new Set<string>();
  for(const n of nodes){
    if(!n||typeof n.id!=='string'||ids.has(n.id)||!Number.isFinite(n.x)||!Number.isFinite(n.y)||!['corridor','stair','room','qr'].includes(n.kind)||!(n.floor==='all'||FLOORS.includes(n.floor as Floor))||typeof n.label!=='string')throw new Error('Nodo non valido');
    ids.add(n.id);
  }
  for(const e of edges){if(!e||!ids.has(e.a)||!ids.has(e.b))throw new Error('Collegamento non valido');}
  return {version:1,nodes,edges};
}
