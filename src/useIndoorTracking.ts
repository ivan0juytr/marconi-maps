import {useCallback,useEffect,useRef,useState} from 'react';

export type TrackingStatus='fermo'|'avvio'|'attivo'|'non-supportato'|'errore';
export type SensorSnapshot={
 status:TrackingStatus;steps:number;heading:number|null;headingSource:string;
 gpsAccuracy:number|null;gpsLatitude:number|null;gpsLongitude:number|null;
 gpsError:string;motionError:string;lastStepAt:number|null;
};
const EMPTY:SensorSnapshot={status:'fermo',steps:0,heading:null,headingSource:'non disponibile',gpsAccuracy:null,gpsLatitude:null,gpsLongitude:null,gpsError:'',motionError:'',lastStepAt:null};
type PermissionAPI={requestPermission?:()=>Promise<string>};
type IOSOrientation=DeviceOrientationEvent&{webkitCompassHeading?:number;webkitCompassAccuracy?:number};

export function useIndoorTracking(){
 const [data,setData]=useState<SensorSnapshot>(EMPTY);
 const motionListener=useRef<((event:DeviceMotionEvent)=>void)|null>(null);
 const orientationListener=useRef<((event:DeviceOrientationEvent)=>void)|null>(null);
 const watchId=useRef<number|null>(null);
 const running=useRef(false);
 const lastPeak=useRef(0);
 const slowGravity=useRef<number|null>(null);
 const lowBeforeNext=useRef(true);

 const removeListeners=useCallback(()=>{
  if(motionListener.current)window.removeEventListener('devicemotion',motionListener.current);
  if(orientationListener.current)window.removeEventListener('deviceorientation',orientationListener.current);
  motionListener.current=null;orientationListener.current=null;
  if(watchId.current!==null){navigator.geolocation?.clearWatch(watchId.current);watchId.current=null;}
 },[]);
 const stop=useCallback(()=>{running.current=false;removeListeners();setData(d=>({...d,status:'fermo'}));},[removeListeners]);
 const reset=useCallback(()=>{
  slowGravity.current=null;lowBeforeNext.current=true;lastPeak.current=0;
  setData(d=>({...d,steps:0,lastStepAt:null}));
 },[]);
 const start=useCallback(async()=>{
  if(running.current)return;
  if(!window.isSecureContext){setData(d=>({...d,status:'errore',motionError:'Serve HTTPS (su Vercel è già attivo) oppure localhost.'}));return;}
  setData(d=>({...d,status:'avvio',gpsError:'',motionError:''}));
  let motionAllowed=true,orientationAllowed=true;
  const motionAPI=(typeof DeviceMotionEvent==='undefined'?{}:DeviceMotionEvent) as PermissionAPI;
  const orientationAPI=(typeof DeviceOrientationEvent==='undefined'?{}:DeviceOrientationEvent) as PermissionAPI;
  // Richiediamo ENTRAMBI i permessi sincronicamente nel click: iOS può perdere
  // l'attivazione dell'utente se si attende prima la risposta del primo dialogo.
  const motionPromise=typeof motionAPI.requestPermission==='function'?motionAPI.requestPermission():Promise.resolve('granted');
  const orientationPromise=typeof orientationAPI.requestPermission==='function'?orientationAPI.requestPermission():Promise.resolve('granted');
  const [motionResult,orientationResult]=await Promise.allSettled([motionPromise,orientationPromise]);
  motionAllowed=motionResult.status==='fulfilled'&&motionResult.value==='granted';
  orientationAllowed=orientationResult.status==='fulfilled'&&orientationResult.value==='granted';
  running.current=true;
  let motionReceived=false;
  if(motionAllowed&&'DeviceMotionEvent' in window){
   motionListener.current=(event:DeviceMotionEvent)=>{
    if(!running.current)return;
    const a=event.accelerationIncludingGravity;
    if(!a||a.x===null||a.y===null||a.z===null)return;
    motionReceived=true;
    const magnitude=Math.hypot(a.x,a.y,a.z);
    slowGravity.current=slowGravity.current===null?magnitude:slowGravity.current*.92+magnitude*.08;
    const impulse=magnitude-slowGravity.current;
    if(impulse<.35)lowBeforeNext.current=true;
    const now=performance.now();
    if(impulse>1.55&&lowBeforeNext.current&&now-lastPeak.current>370){
     lastPeak.current=now;lowBeforeNext.current=false;
     setData(d=>({...d,steps:d.steps+1,lastStepAt:Date.now()}));
    }
   };
   window.addEventListener('devicemotion',motionListener.current);
  }
  if(orientationAllowed&&'DeviceOrientationEvent' in window){
   orientationListener.current=(event:DeviceOrientationEvent)=>{
    if(!running.current)return;
    const ios=event as IOSOrientation;
    let heading:number|null=null,source='non disponibile';
    if(typeof ios.webkitCompassHeading==='number'&&ios.webkitCompassAccuracy!==-1){heading=ios.webkitCompassHeading;source='bussola iPhone';}
    else if(event.absolute&&typeof event.alpha==='number'){heading=(360-event.alpha)%360;source='orientamento assoluto';}
    if(heading!==null)setData(d=>({...d,heading:Math.round((heading+360)%360),headingSource:source}));
   };
   window.addEventListener('deviceorientation',orientationListener.current);
  }
  if('geolocation' in navigator){
   try{watchId.current=navigator.geolocation.watchPosition(
    pos=>{if(running.current)setData(d=>({...d,gpsLatitude:pos.coords.latitude,gpsLongitude:pos.coords.longitude,gpsAccuracy:Math.round(pos.coords.accuracy),gpsError:''}));},
    error=>{if(running.current)setData(d=>({...d,gpsError:`GPS: ${error.message}`}));},
    {enableHighAccuracy:true,maximumAge:1500,timeout:15000}
   );}catch(error){setData(d=>({...d,gpsError:error instanceof Error?error.message:'Geolocalizzazione non accessibile'}));}
  }else{setData(d=>({...d,gpsError:'Geolocalizzazione non supportata dal browser.'}));}
  setData(d=>({...d,status:motionAllowed&&'DeviceMotionEvent' in window?'attivo':'non-supportato',motionError:!motionAllowed?'Permesso per i movimenti negato: puoi comunque usare QR e GPS dove disponibile.':'',headingSource:orientationAllowed?'attesa dati bussola':'Bussola non autorizzata'}));
  window.setTimeout(()=>{
   if(running.current&&motionAllowed&&!motionReceived){
    setData(d=>({...d,status:'non-supportato',motionError:'Il browser non sta trasmettendo eventi di movimento. Prova Safari/Chrome su telefono e usa i QR per riposizionarti.'}));
   }
  },4500);
 },[]);
 useEffect(()=>()=>{running.current=false;removeListeners();},[removeListeners]);
 return {data,start,stop,reset};
}
