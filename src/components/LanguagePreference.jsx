import {useState} from 'react';
import {api} from '../lib/api';
import {Button,Input,Modal,Notice,useNotice} from './UI';
import {languageOptions,languageLabel,preferredLanguage} from '../utils/languages';
export function LanguageBadge({person}){return <span className="customer-channel" dir="auto">{languageLabel(preferredLanguage(person))}</span>}
export function LanguagePreference({person,kind,onSaved,editable}){
 const [open,setOpen]=useState(false),[value,setValue]=useState(''),[busy,setBusy]=useState(false);const note=useNotice();
 async function save(e){e.preventDefault();if(busy||!languageOptions.some(o=>o.value===value))return;setBusy(true);try{await api.patch(`/${kind}/${person.id}`,{preferredLanguage:value});await onSaved();setOpen(false);}catch(err){note.error(err)}finally{setBusy(false)}}
 return <><LanguageBadge person={person}/>{editable&&<Button kind="secondary" onClick={()=>{setValue(preferredLanguage(person)||'en');setOpen(true)}}>Change language</Button>}{open&&<Modal title={`Preferred language — ${person.name}`} onClose={()=>!busy&&setOpen(false)}><Notice state={note}/><form onSubmit={save}><Input label="Preferred language" as="select" options={languageOptions} value={value} disabled={busy} onChange={e=>setValue(e.target.value)}/><div className="form-actions"><Button type="button" kind="secondary" disabled={busy} onClick={()=>setOpen(false)}>Cancel</Button><Button type="submit" loading={busy} disabled={busy}>Save language</Button></div></form></Modal>}</>;
}
