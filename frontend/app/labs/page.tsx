 'use client';
import {useEffect,useState} from 'react';
import Shell from '@/components/Shell';
import {api} from '@/lib/api';
import {useRouter} from 'next/navigation';
import {Plus, FlaskConical, CheckCircle2, Play, TestTube2, X} from 'lucide-react';

type Lab={id:string;testName:string;status:string;orderedAt:string;resultValue?:string|null;unit?:string|null;referenceRange?:string|null;patient:{firstName:string;lastName:string;mrn:string}};
type Patient={id:string;firstName:string;lastName:string};
type ResultForm={resultValue:string;unit:string;referenceRange:string};

export default function Labs(){
 const [rows,setRows]=useState<Lab[]>([]);
 const [patients,setPatients]=useState<Patient[]>([]);
 const [show,setShow]=useState(false);
 const [selected,setSelected]=useState<Lab|null>(null);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [f,setF]=useState({patientId:'',testName:''});
 const [result,setResult]=useState<ResultForm>({resultValue:'',unit:'',referenceRange:''});
 const router=useRouter();

 async function load(){
  try{
   const [a,p]=await Promise.all([api<{data:Lab[]}>('/clinical/labs'),api<{data:Patient[]}>('/patients?limit=100')]);
   setRows(a.data);setPatients(p.data);
   setSelected(old=>old?a.data.find(x=>x.id===old.id)||null:null);
  }catch(e){setError((e as Error).message)}
 }
 useEffect(()=>{if(!localStorage.getItem('medicore_token'))router.replace('/login');else void load()},[router]);

 async function create(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError('');setNotice('');
  try{await api('/clinical/labs',{method:'POST',body:JSON.stringify(f)});setShow(false);setF({patientId:'',testName:''});setNotice('Lab order created successfully.');await load()}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function moveStatus(row:Lab,status:'COLLECTED'|'PROCESSING'){
  setBusy(true);setError('');setNotice('');
  try{await api(`/clinical/labs/${row.id}/status`,{method:'PATCH',body:JSON.stringify({status})});setNotice(status==='COLLECTED'?'Sample marked as collected.':'Sample processing started.');await load()}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function saveResult(e:React.FormEvent){
  e.preventDefault();if(!selected)return;setBusy(true);setError('');setNotice('');
  try{await api(`/clinical/labs/${selected.id}/result`,{method:'PATCH',body:JSON.stringify({resultValue:result.resultValue,unit:result.unit||undefined,referenceRange:result.referenceRange||undefined})});setNotice('Result saved and order marked completed.');setSelected(null);setResult({resultValue:'',unit:'',referenceRange:''});await load()}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const statusClass=(s:string)=>s==='COMPLETED'?'bg-emerald-50 text-emerald-700':s==='PROCESSING'?'bg-blue-50 text-blue-700':s==='COLLECTED'?'bg-amber-50 text-amber-700':'badge';

 return <Shell title="Laboratory" subtitle="Track laboratory orders, sample processing and result entry.">
  <div className="panel p-4 flex justify-between items-center mb-5"><div><div className="font-semibold text-sm">Laboratory work queue</div><p className="muted text-xs mt-1">{rows.length} orders · Select an order to process its sample and record results.</p></div><button className="btn flex items-center gap-2" onClick={()=>setShow(!show)}><Plus size={16}/> New lab order</button></div>
  {error&&<p role="alert" className="text-sm text-rose-600 bg-rose-50 rounded-lg p-3 mb-3">{error}</p>}
  {notice&&<p role="status" className="text-sm text-emerald-700 bg-emerald-50 rounded-lg p-3 mb-3">{notice}</p>}
  {show&&<form onSubmit={create} className="panel p-5 mb-5"><h3 className="font-bold mb-3">Order a laboratory test</h3><div className="grid md:grid-cols-2 gap-3"><select className="field" required value={f.patientId} onChange={e=>setF({...f,patientId:e.target.value})}><option value="">Select patient</option>{patients.map(p=><option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}</select><input className="field" placeholder="Test name" required value={f.testName} onChange={e=>setF({...f,testName:e.target.value})}/></div><div className="flex justify-end mt-3"><button className="btn" disabled={busy}>{busy?'Saving...':'Place order'}</button></div></form>}
  <section className="panel overflow-hidden"><div className="overflow-x-auto"><table className="table"><thead><tr><th>Patient</th><th>Test</th><th>Ordered</th><th>Status</th><th>Result</th><th>Actions</th></tr></thead><tbody>
   {rows.map(x=><tr key={x.id} className="align-middle"><td className="font-semibold">{x.patient.firstName} {x.patient.lastName}<div className="muted text-[11px]">{x.patient.mrn}</div></td><td>{x.testName}</td><td>{new Date(x.orderedAt).toLocaleDateString()}</td><td><span className={`badge ${statusClass(x.status)}`}>{x.status}</span></td><td>{x.resultValue? <span>{x.resultValue} {x.unit||''}{x.referenceRange&&<div className="muted text-xs">Reference: {x.referenceRange}</div>}</span>:'Pending'}</td><td><div className="flex flex-wrap gap-2 min-w-[180px]">
    {x.status==='ORDERED'&&<button disabled={busy} className="btn text-xs px-3 py-2" onClick={()=>void moveStatus(x,'COLLECTED')}><TestTube2 size={13}/> Collect</button>}
    {x.status==='COLLECTED'&&<button disabled={busy} className="btn text-xs px-3 py-2" onClick={()=>void moveStatus(x,'PROCESSING')}><Play size={13}/> Start processing</button>}
    {x.status==='PROCESSING'&&<button disabled={busy} className="btn text-xs px-3 py-2" onClick={()=>{setSelected(x);setResult({resultValue:'',unit:'',referenceRange:''})}}><FlaskConical size={13}/> Enter result</button>}
    {x.status==='COMPLETED'&&<span className="text-xs text-emerald-700 flex items-center gap-1"><CheckCircle2 size={14}/> Completed</span>}
    {x.status==='CANCELLED'&&<span className="muted text-xs">No actions</span>}
   </div></td></tr>)}
   {!rows.length&&<tr><td colSpan={6} className="text-center muted py-10">No laboratory orders yet.</td></tr>}
  </tbody></table></div></section>
  {selected&&<div className="panel p-5 mt-5"><div className="flex justify-between items-start mb-4"><div><h3 className="font-bold">Enter laboratory result</h3><p className="muted text-xs mt-1">{selected.testName} · {selected.patient.firstName} {selected.patient.lastName} · {selected.patient.mrn}</p></div><button aria-label="Close result form" className="p-2 rounded-lg hover:bg-slate-100" onClick={()=>setSelected(null)}><X size={17}/></button></div>
   <form onSubmit={saveResult}><div className="grid md:grid-cols-3 gap-3"><label className="text-xs font-semibold">Result value<input className="field mt-2" required maxLength={2000} value={result.resultValue} onChange={e=>setResult({...result,resultValue:e.target.value})} placeholder="Enter synthetic result"/></label><label className="text-xs font-semibold">Unit (optional)<input className="field mt-2" maxLength={100} value={result.unit} onChange={e=>setResult({...result,unit:e.target.value})} placeholder="e.g. mg/dL"/></label><label className="text-xs font-semibold">Reference range (optional)<input className="field mt-2" maxLength={200} value={result.referenceRange} onChange={e=>setResult({...result,referenceRange:e.target.value})} placeholder="e.g. synthetic range"/></label></div><p className="muted text-xs mt-3">Use synthetic demonstration values only. Saving marks this order as completed.</p><div className="flex justify-end mt-4"><button className="btn" disabled={busy}>{busy?'Saving...':'Save result & complete order'}</button></div></form>
  </div>}
 </Shell>
}
