import { useMemo, useRef, useState } from 'react';
import { GoogleMap, Marker } from '@react-google-maps/api';
import { Check, Crosshair, MapPin, Navigation, Search, X } from 'lucide-react';
import { Button } from './UI.jsx';
import { PlaceField } from './Maps.jsx';

const fallbackCenter = { lat: 11.341, lng: 77.7172 };
const valid = point => point?.lat != null && point?.lng != null && point.lat !== "" && point.lng !== "" && Number.isFinite(Number(point?.lat)) && Number.isFinite(Number(point?.lng)) && Math.abs(Number(point.lat)) <= 90 && Math.abs(Number(point.lng)) <= 180;
const format = p => `${Number(p.lat).toFixed(5)}, ${Number(p.lng).toFixed(5)}`;

export default function LocationPicker({ title = 'Choose location on map', value, fallback, onPick, onClose, allowMyLocation = true, confirmation }) {
  const start = useMemo(() => valid(value) ? { lat: Number(value.lat), lng: Number(value.lng) } : valid(fallback) ? { lat: Number(fallback.lat), lng: Number(fallback.lng) } : fallbackCenter, []);
  const [selected, setSelected] = useState(valid(value) ? { ...value, lat: Number(value.lat), lng: Number(value.lng) } : null);
  const [address, setAddress] = useState(value?.address || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const locked = !!confirmation?.busy;
  const mapRef = useRef(null);
  const selectionVersion = useRef(0);
  const visualCenter = useRef(start);
  const available = !!import.meta.env.VITE_GOOGLE_MAPS_KEY && !!window.google?.maps;
  const reverse = async (point) => {
    if (submitting.current || locked) return;
    const version = ++selectionVersion.current;
    setLoading(true); setError(''); setAddress('');
    const chosen = { lat: Number(point.lat), lng: Number(point.lng) };
    setSelected({ ...chosen, address: '' });
    try {
      const geocoder = new window.google.maps.Geocoder();
      const result = await geocoder.geocode({ location: chosen });
      if (selectionVersion.current !== version) return;
      const text = result.results?.[0]?.formatted_address || `Pinned location (${format(chosen)})`;
      setSelected({ ...chosen, address: text }); setAddress(text);
    } catch {
      if (selectionVersion.current !== version) return;
      const text = `Pinned location (${format(chosen)})`;
      setSelected({ ...chosen, address: text }); setAddress(text);
    } finally { if (selectionVersion.current === version) setLoading(false); }
  };
  function selectFromSearch(place) {
    if (submitting.current || locked || !valid(place)) return;
    ++selectionVersion.current; setLoading(false);
    const point = { lat: Number(place.lat), lng: Number(place.lng), address: place.address };
    setSelected(point); setAddress(place.address || '');
    mapRef.current?.panTo({ lat: point.lat, lng: point.lng });
    mapRef.current?.setZoom(16);
  }
  function chooseCenter() {
    const p = mapRef.current?.getCenter();
    if (p) reverse({ lat: p.lat(), lng: p.lng() });
  }
  function myLocation() {
    if (!navigator.geolocation) return setError('Device location is unavailable');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const point = { lat: coords.latitude, lng: coords.longitude };
      mapRef.current?.panTo(point); mapRef.current?.setZoom(16); reverse(point);
    }, () => setError('Location permission denied or location unavailable'), { enableHighAccuracy: true, timeout: 12000 });
  }
  const cancel = () => { if (!submitting.current && !locked) onClose(); };
  const commit = async () => {
    if (submitting.current || locked || loading || (confirmation && !confirmation.ready)) return;
    // A chosen point, NOT the map default center, must be confirmed.
    if (!selected || !valid(selected)) return setError('Tap on the map or choose Use map center before confirming');
    const point = { lat: Number(selected.lat), lng: Number(selected.lng), address: selected.address || address || `Pinned location (${format(selected)})` };
    if (!confirmation) { onPick(point); onClose(); return; }
    submitting.current = true; setError('');
    try {
      // Keep the dialog and selected pin intact when the server rejects a save.
      if (await onPick(point) === true) onClose();
    } catch (e) { setError(e?.message || 'Unable to save the confirmed location'); }
    finally { submitting.current = false; }
  };
  return <div className="location-picker-backdrop" role="dialog" aria-modal="true" aria-label={title} onMouseDown={e => { if (e.target === e.currentTarget) cancel(); }}>
    <div className={`location-picker-dialog${confirmation ? " duty-confirm-map" : ""}`}>
      <header><div><h3><MapPin size={20}/> {title}</h3><p>Search for a place, click on the map, or move the map under the center crosshair.</p></div><button type="button" className="icon-btn" aria-label="Close map picker" disabled={locked} onClick={cancel}><X size={20}/></button></header>
      <div className="location-picker-search" style={locked?{pointerEvents:"none",opacity:.65}:undefined}>
        <PlaceField label="Search place or landmark" value={address} onChange={next => { if (submitting.current || locked) return; ++selectionVersion.current; setLoading(false); setAddress(next); setSelected(null); }} onPlace={selectFromSearch} placeholder="Search street, building, hospital or landmark"/>
      </div>
      {!available ? <div className="location-picker-unavailable"><MapPin size={30}/><strong>Google Maps is not ready</strong><p>Set VITE_GOOGLE_MAPS_KEY in frontend/.env and enable the Maps JavaScript API, Places API and Geocoding API for your website.</p></div>
        : <div className="location-picker-map" style={locked?{pointerEvents:"none"}:undefined}><GoogleMap mapContainerStyle={{ height: '100%', width: '100%' }} center={start} zoom={14} onLoad={map => { mapRef.current = map; }} onUnmount={() => { mapRef.current = null; }}
          onClick={event => { if (event.latLng) reverse({ lat: event.latLng.lat(), lng: event.latLng.lng() }); }}
          options={{ streetViewControl: false, mapTypeControl: true, fullscreenControl: false, clickableIcons: false, gestureHandling: 'greedy' }}>
          {selected && <Marker position={{ lat: selected.lat, lng: selected.lng }} draggable={!locked} onDragEnd={e => e.latLng && reverse({ lat: e.latLng.lat(), lng: e.latLng.lng() })} />}
        </GoogleMap><div className="location-picker-crosshair"><Crosshair size={26}/></div></div>}
      <div className="location-picker-toolbar"><Button kind="secondary" onClick={chooseCenter} disabled={!available || locked}><Crosshair size={16}/> Use map center</Button>
        {allowMyLocation&&<Button kind="secondary" onClick={myLocation} disabled={!available || locked}><Navigation size={16}/> My current location</Button>}</div>
      {selected && <div className="location-picker-selection"><MapPin size={17}/><div><strong>Selected place</strong><span>{selected.address || address || format(selected)}</span></div></div>}
      {confirmation && <div className="location-picker-confirmation">{confirmation.content}</div>}
      {(error || confirmation?.error) && <div className="notice error" role="alert">{confirmation?.error || error}</div>}
      <div className="location-picker-footer"><Button kind="secondary" disabled={locked} onClick={cancel}>Cancel</Button><Button loading={loading || locked} onClick={commit} disabled={!available || !selected || (confirmation && !confirmation.ready)}><Check size={17}/> {confirmation?.label || "Confirm selected location"}</Button></div>
    </div>
  </div>;
}
