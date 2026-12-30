import {createContext,useContext,useEffect,useId,useMemo,useState} from 'react';
import {Kpis,recordItems} from './Kpi';
const Context=createContext(null);
export function PageOverviewProvider({children,enabled=true}){const [tables,T]=useState({});const value=useMemo(()=>({enabled,items:Object.values(tables)[0]||[],register:(id,items)=>T(old=>{if(JSON.stringify(old[id])===JSON.stringify(items))return old;return {...old,[id]:items}}),remove:id=>T(old=>{if(!(id in old))return old;const next={...old};delete next[id];return next})}),[tables,enabled]);return <Context.Provider value={value}>{children}</Context.Provider>}
export function usePageSummary(rows,label='Records'){const ctx=useContext(Context),id=useId();const items=recordItems(rows,{label,detail:'Loaded records'}).map(({icon,...x})=>x);const key=JSON.stringify(items);const register=ctx?.register,remove=ctx?.remove;useEffect(()=>{if(!ctx?.enabled)return;register(id,JSON.parse(key));return()=>remove(id)},[id,key,ctx?.enabled]);}
export function PageOverview(){const ctx=useContext(Context);return ctx?.enabled&&ctx.items.length>0?<Kpis items={ctx.items} className="auto-page-kpis"/>:null}
