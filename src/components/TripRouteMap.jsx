import {useEffect,useMemo,useState,useRef,useCallback} from 'react';
import {normalizePoints} from '../lib/mapPoints.js';
import {api} from '../lib/api.js';

export function decodeRoad(encoded){
 if(typeof encoded!=='string')return [];
 let i=0,lat=0,lng=0;const points=[];
 function read(){let value=0,shift=0,b;do{if(i>=encoded.length||shift>30)throw Error('Invalid route');b=encoded.charCodeAt(i++)-63;if(b<0||b>63)throw Error('Invalid route');value|=(b&31)<<shift;shift+=5;}while(b>=32);return value&1?~(value>>1):value>>1;}
 try{while(i<encoded.length){lat+=read();lng+=read();points.push({lat:lat/1e5,lng:lng/1e5});}return normalizePoints(points);}catch{return [];}
}

function readJson(value){for(let i=0;i<2&&typeof value==='string';i++){try{value=JSON.parse(value)}catch{return null}}return value;}
const point=value=>normalizePoints([readJson(value)])[0];
function metres(a,b){const r=Math.PI/180,dLat=(b.lat-a.lat)*r,dLng=(b.lng-a.lng)*r;return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin(dLat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLng/2)**2)));}
function matched(path,pickup,drop,stops){return !!pickup&&!!drop&&path.length>=2&&metres(path[0],pickup)<=300&&metres(path.at(-1),drop)<=300&&stops.every(stop=>path.some(p=>metres(p,stop)<=300));}
const pinIcon=(maps,color)=>({path:'M 0 0 C -5 -10 -15 -20 -15 -30 A 15 15 0 1 1 15 -30 C 15 -20 5 -10 0 0 Z',fillColor:color,fillOpacity:1,strokeColor:'#ffffff',strokeWeight:2,scale:0.9,anchor:new maps.Point(0,0)});
export default function TripRouteMap({ride}){
 const host=useRef(null),mapRef=useRef(null),overlays=useRef([]);
 const [ready,setReady]=useState(()=>!!window.google?.maps?.Map),[mapError,setMapError]=useState(false),[mapVersion,setMapVersion]=useState(0),[retry,setRetry]=useState(0),[remote,setRemote]=useState(null);
 const key=JSON.stringify({id:ride.id,revision:ride.routeRevision??0,pickup:point(ride.pickup),drop:point(ride.dropoff),stops:normalizePoints(readJson(ride.stops)||[]),encoded:readJson(ride.quote)?.overviewPolyline});
 const data=useMemo(()=>JSON.parse(key),[key]);
 const saved=useMemo(()=>{const path=decodeRoad(data.encoded);return matched(path,data.pickup,data.drop,data.stops)?path:[];},[data]);
 useEffect(()=>{if(ready)return;const timer=setInterval(()=>{if(window.google?.maps?.Map){setReady(true);setMapError(false)}},250);const timeout=setTimeout(()=>setMapError(true),10000);return()=>{clearInterval(timer);clearTimeout(timeout)}},[ready]);
 useEffect(()=>{if(!data.pickup||!data.drop||saved.length>=2)return;let active=true;const controller=new AbortController();
  setRemote(null);
  api.get('/trips/'+data.id+'/booked-route',{signal:controller.signal}).then(({data:response})=>{
   if(!active)return;const path=normalizePoints(response.routePoints||decodeRoad(response.overviewPolyline));
   const valid=String(response.rideId)===String(data.id)&&Number(response.routeRevision)===Number(data.revision)&&matched(path,data.pickup,data.drop,data.stops);
   setRemote({key,path:valid?path:[],status:valid?'ready':'unavailable'});
  }).catch(()=>{if(active)setRemote({key,path:[],status:'unavailable'})});
  return()=>{active=false;controller.abort()};
 },[data,key,saved,retry]);
 const path=saved.length>=2?saved:remote?.key===key?remote.path:[];
 const stablePath=useMemo(()=>path,[JSON.stringify(path)]);
 useEffect(()=>{if(!ready||!host.current||!data.pickup)return;const maps=window.google.maps;
  const map=new maps.Map(host.current,{center:data.pickup,zoom:14,mapTypeControl:false,streetViewControl:false,fullscreenControl:true,zoomControl:true,clickableIcons:false});
  mapRef.current=map;setMapVersion(v=>v+1);
  return()=>{overlays.current.forEach(o=>o.setMap(null));overlays.current=[];maps.event.clearInstanceListeners(map);mapRef.current=null};
 },[ready,Boolean(data.pickup)]);
 const fit=useCallback(()=>{const map=mapRef.current;if(!map)return;const points=[data.pickup,...data.stops,data.drop,...stablePath].filter(Boolean);if(!points.length)return;
  if(points.every(p=>p.lat===points[0].lat&&p.lng===points[0].lng)){map.setCenter(points[0]);map.setZoom(16);return;}
  const bounds=new window.google.maps.LatLngBounds();points.forEach(p=>bounds.extend(p));map.fitBounds(bounds,{top:55,right:55,bottom:55,left:55});
 },[data,stablePath,mapVersion]);
 useEffect(()=>{const map=mapRef.current;if(!map)return;const maps=window.google.maps;
  overlays.current.forEach(o=>o.setMap(null));const next=[];
  if(stablePath.length>=2)next.push(new maps.Polyline({map,path:stablePath,strokeColor:'#ffffff',strokeWeight:10,strokeOpacity:.9,zIndex:1}),new maps.Polyline({map,path:stablePath,strokeColor:'#2457DA',strokeWeight:6,strokeOpacity:1,zIndex:2}));
  const mark=(position,title,color,zIndex)=>{if(position)next.push(new maps.Marker({map,position,title,icon:pinIcon(maps,color),zIndex}));};
  mark(data.pickup,'Pickup','#075E45',100);data.stops.forEach((p,i)=>mark(p,'Stop '+(i+1),'#b77908',90));mark(data.drop,'Destination','#BF3F41',100);overlays.current=next;
  const frame=requestAnimationFrame(fit);return()=>{cancelAnimationFrame(frame);next.forEach(o=>o.setMap(null));};
 },[data,stablePath,mapVersion,fit]);
 useEffect(()=>{const map=mapRef.current;if(!map||!host.current||typeof ResizeObserver==='undefined')return;const observer=new ResizeObserver(()=>{window.google.maps.event.trigger(map,'resize');fit()});observer.observe(host.current);return()=>observer.disconnect()},[fit,mapVersion]);
 const message=saved.length>=2?'Saved booking road route':stablePath.length>=2?'Road route calculated from the booked locations':!data.drop?'No fixed destination recorded':remote?.key===key?'Road route unavailable — showing recorded pins only':'Loading the booked road route…';
 return <div className="trip-road-map"><div className="trip-map-toolbar"><span><i className="pickup-key"/> Pickup</span>{data.stops.length>0&&<span><i className="stop-key"/> Stop</span>}<span><i className="drop-key"/> Drop</span><button type="button" className="btn secondary" onClick={fit} disabled={!ready||!data.pickup}>Fit route</button></div>
 {data.pickup?<div className="trip-map-host" ref={host}/>:<div className="trip-map-empty">Pickup location is unavailable.</div>}
 {!ready&&data.pickup&&<div className="trip-map-caption">{mapError?'Google Maps unavailable. Check browser Maps key and network.':'Loading map…'}</div>}
 <div className="trip-map-caption" role="status">{message}{remote?.key===key&&remote.status==='unavailable'&&<button type="button" className="btn secondary" onClick={()=>setRetry(n=>n+1)}>Retry route</button>}</div></div>;
}
