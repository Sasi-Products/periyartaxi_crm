import { useEffect, useRef, useState } from 'react';
import { Copy, KeyRound } from 'lucide-react';
import { api, errText } from '../lib/api.js';
import { Button } from './UI.jsx';
import './DriverSupportOtp.css';

export default function DriverSupportOtp({ userId, disabled }) {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [reference, setReference] = useState('Super Admin CRM verification');
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!otp) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((otp.deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) { setOtp(null); setFeedback('Code expired. Confirm identity again to generate another.'); }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [otp]);

  async function generate() {
    if (request.current || disabled || !confirmed || !userId || reference.trim().length < 8 || reference.trim().length > 200) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true); setError(''); setFeedback(''); setOtp(null); setConfirmed(false);
    const started = Date.now();
    try {
      const { data } = await api.post(`/auth/driver-support-otp/${encodeURIComponent(userId)}`,
        { identityConfirmed: true, verificationReference: reference.trim() }, { signal: controller.signal });
      const code = String(data.code ?? '');
      const ttl = Number(data.expiresInSeconds);
      if (!/^[0-9]{6}$/.test(code) || !Number.isFinite(ttl) || ttl <= 0 || ttl > 300) throw new Error('Invalid OTP response from server.');
      const deadline = started + ttl * 1000;
      if (deadline <= Date.now()) throw new Error('Code expired before it could be displayed.');
      setRemaining(Math.ceil((deadline - Date.now()) / 1000));
      setOtp({ code, deadline, ttl });
    } catch (e) {
      if (!controller.signal.aborted) setError(errText(e));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (request.current === controller) request.current = null;
    }
  }

  async function copyOtp() {
    if (!otp || Date.now() >= otp.deadline) return;
    try { await navigator.clipboard.writeText(otp.code); setFeedback('OTP copied. Share only with the verified driver.'); }
    catch { setFeedback('Clipboard unavailable. Select and copy the displayed code.'); }
  }

  return <div className="driver-support-otp">
    <Button type="button" kind="secondary" disabled={disabled || busy} aria-expanded={open}
      onClick={() => { setOpen(!open); setConfirmed(false); setOtp(null); setError(''); setFeedback(''); }}>
      <KeyRound size={16}/> {open ? 'Close sign-in OTP' : 'Generate Driver Sign-In OTP'}
    </Button>
    {open && <div className="driver-support-otp-body">
      <label className="driver-support-confirm"><input type="checkbox" checked={confirmed}
        disabled={busy || disabled} onChange={e => setConfirmed(e.target.checked)}/> Identity confirmed</label>
      <small>Confirm the driver’s identity independently before issuing a sign-in code.</small>
      <label className="field"><span>Verification reference</span>
        <input value={reference} maxLength={200} disabled={busy || disabled} onChange={e => setReference(e.target.value)}/>
        <small>8–200 characters</small>
      </label>
      <Button type="button" loading={busy} disabled={disabled || !confirmed || reference.trim().length < 8 || reference.trim().length > 200} onClick={generate}>Generate OTP</Button>
      {error && <p role="alert" className="driver-support-error">{error}</p>}
      {otp && remaining > 0 && <div className="driver-support-result">
        <div><small>Driver sign-in OTP</small><strong className="driver-support-code">{otp.code}</strong></div>
        <Button type="button" kind="secondary" onClick={copyOtp}><Copy size={16}/> Copy OTP</Button>
        <small className="driver-support-validity">Valid for {otp.ttl === 300 ? '5 minutes (300s)' : `${otp.ttl}s`} · {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')} remaining</small>
      </div>}
      {feedback && <small role="status">{feedback}</small>}
    </div>}
  </div>;
}
