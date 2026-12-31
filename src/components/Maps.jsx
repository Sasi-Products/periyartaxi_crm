import {useRef,useEffect} from 'react';
import {GoogleMap,Marker,Polygon,Polyline,Autocomplete} from '@react-google-maps/api';
import {normalizePoints} from '../lib/mapPoints.js';

const erode = {lat:11.3410,lng:77.7172};
export function MapCanvas({center,marker,markers=[],polygon=[],path=[],onClick,height=340,zoom=12,pickupMarker=false,fitMarkers=false,preserveViewport=false}) {
  const dots = normalizePoints(markers);
  const boundary = normalizePoints(polygon);
  const route = normalizePoints(path);
  const selectedMarker = normalizePoints(marker ? [marker] : [])[0];
  const preferredCenter = normalizePoints(center ? [center] : [])[0];
  const c = preferredCenter || selectedMarker || (fitMarkers&&dots[0]?{lat:dots[0].lat,lng:dots[0].lng}:erode);
  const stableCenter=useRef(null);if(!stableCenter.current)stableCenter.current=c;const hasFit=useRef(false);const map=useRef(null);const markerKey=dots.map(x=>x.lat+','+x.lng).join(';');const fit=()=>{if(!fitMarkers||!map.current||!dots.length||(preserveViewport&&hasFit.current))return;hasFit.current=true;if(dots.length===1){map.current.panTo(dots[0]);map.current.setZoom(13);return}const bounds=new window.google.maps.LatLngBounds();dots.forEach(x=>bounds.extend({lat:x.lat,lng:x.lng}));map.current.fitBounds(bounds,36)};useEffect(()=>{fit()},[markerKey,fitMarkers]);

  if (!import.meta.env.VITE_GOOGLE_MAPS_KEY || !window.google?.maps) {
    return <div className="map-fallback" style={{height}}>
      <div className="map-grid"/>
      <div><strong>Map configuration required</strong>
        <p>Set VITE_GOOGLE_MAPS_KEY to display Google Maps.</p>
        {selectedMarker && <small>Map location selected</small>}
      </div>
    </div>;
  }

  return <GoogleMap onLoad={m=>{map.current=m;fit()}} onUnmount={()=>{map.current=null}} center={preserveViewport?stableCenter.current:c} zoom={zoom} mapContainerStyle={{width:'100%',height}}
    onClick={e => {if (e.latLng) onClick?.({lat:e.latLng.lat(),lng:e.latLng.lng()});}}
    options={{disableDefaultUI:true,zoomControl:true,clickableIcons:false,styles:[{featureType:'poi',stylers:[{visibility:'off'}]}]}}>
    {selectedMarker && <Marker position={selectedMarker} clickable={false} icon={pickupMarker?{path:"M 0 0 C -5 -10 -15 -20 -15 -30 A 15 15 0 1 1 15 -30 C 15 -20 5 -10 0 0 Z",fillColor:"#075E45",fillOpacity:1,strokeColor:"#fff",strokeWeight:2,scale:.9,anchor:new window.google.maps.Point(0,0)}:undefined}/>}
    {dots.map((m,i) => <Marker key={m.id??i} position={{lat:m.lat,lng:m.lng}} title={m.label||''} clickable={false} icon={fitMarkers?{path:m.stale!==undefined?"M -8 -4 L -5 -9 L 5 -9 L 8 -4 L 9 -3 L 9 7 L 6 7 L 6 5 L -6 5 L -6 7 L -9 7 L -9 -3 Z":window.google.maps.SymbolPath.CIRCLE,fillColor:m.stale?'#64748b':'#0b9072',fillOpacity:1,strokeColor:'#fff',strokeWeight:2,scale:m.stale!==undefined?1.3:7}:undefined}/>)}
    {boundary.length >= 3 && <Polygon paths={boundary} options={{fillColor:'#F8C51B',fillOpacity:.18,strokeColor:'#131720',strokeWeight:3,clickable:false}}/>}
    {route.length >= 2 && <Polyline path={route} options={{strokeColor:'#171D27',strokeWeight:4}}/>}
  </GoogleMap>;
}

export function PlaceField({label,value,onChange,onPlace,placeholder}) {
  const input=useRef();const auto=useRef();
  const ready=!!import.meta.env.VITE_GOOGLE_MAPS_KEY&&!!window.google?.maps?.places;
  return <label className="field"><span>{label}</span>{ready?
    <Autocomplete onLoad={a=>auto.current=a} onPlaceChanged={()=>{const p=auto.current?.getPlace();const loc=p?.geometry?.location;if(loc)onPlace({lat:loc.lat(),lng:loc.lng(),address:p.formatted_address||p.name||''})}}><input ref={input} value={value||''} onChange={e=>onChange(e.target.value)} placeholder={placeholder||'Search an address'} autoComplete="off"/></Autocomplete>
    :<input value={value||''} onChange={e=>onChange(e.target.value)} placeholder={placeholder||'Enter address or choose on map'}/>}
  </label>;
}
