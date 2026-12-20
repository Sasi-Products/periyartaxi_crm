from pathlib import Path
p=Path('src/pages/CustomerDetails.jsx'); s=p.read_text()
if 'issueSupportCode' in s: print('Already patched'); raise SystemExit(0)
def rep(old,new):
 global s
 if s.count(old)!=1: raise SystemExit('Source mismatch; no changes written: '+old[:80])
 s=s.replace(old,new,1)
rep('const { can } = useAuth();','const { can, user } = useAuth();')
rep('  const editable = can(\'customers.manage\');', '''  const editable = can('customers.manage');
  const [supportReference, setSupportReference] = useState('');
  const [supportConfirmed, setSupportConfirmed] = useState(false);
  const [supportCode, setSupportCode] = useState(null);
  const [issuingCode, setIssuingCode] = useState(false);
  useEffect(() => { setSupportReference(''); setSupportConfirmed(false); setSupportCode(null); }, [id]);
  useEffect(() => {
    if (!supportCode) return;
    const timer = setTimeout(() => setSupportCode(null), supportCode.expiresInSeconds * 1000);
    return () => clearTimeout(timer);
  }, [supportCode]);
  async function issueSupportCode(event) {
    event.preventDefault(); setIssuingCode(true); setSupportCode(null);
    try {
      const {data} = await api.post(`/auth/support-otp/${id}`, {verificationReference:supportReference.trim(), identityConfirmed:supportConfirmed});
      setSupportCode({...data, customerId:id}); setSupportConfirmed(false); setSupportReference('');
    } catch (error) { note.error(error); } finally { setIssuingCode(false); }
  }''')
rep('    <div className="customer-overview">', '''    {user?.role === 'SUPER_ADMIN' && customer.active && (customer.mobile || customer.unverifiedMobile) && <Panel title="Customer sign-in assistance" sub="Until SMS is approved, issue a code only after independently confirming the customer's identity. A claimed mobile number alone is not proof.">
      <form onSubmit={issueSupportCode}>
        <Input label="Support case reference" value={supportReference} onChange={e=>setSupportReference(e.target.value)} required maxLength={200}/>
        <label style={{display:'flex',gap:8,alignItems:'center',margin:'12px 0'}}><input type="checkbox" checked={supportConfirmed} onChange={e=>setSupportConfirmed(e.target.checked)}/> I independently confirmed the identity of this customer.</label>
        <Button type="submit" disabled={!supportConfirmed || supportReference.trim().length<8 || issuingCode} loading={issuingCode}>Generate sign-in code</Button>
      </form>
      {supportCode && supportCode.customerId === id && <div style={{marginTop:12}}><strong style={{fontSize:24,letterSpacing:4}}>{supportCode.code}</strong><p>Expires in {Math.floor(supportCode.expiresInSeconds/60)} minutes. Give this code privately to the verified customer. Do not save or share it elsewhere.</p><Button onClick={()=>setSupportCode(null)}>Hide code</Button></div>}
    </Panel>}
    <div className="customer-overview">''')
p.write_text(s); print('CustomerDetails.jsx updated. Review git diff before committing.')
