 'use client';
import {useCallback,useEffect,useState} from 'react';
import Shell from '@/components/Shell';
import {api} from '@/lib/api';
import {useRouter} from 'next/navigation';
import {Plus,Receipt,CheckCircle2,Wallet} from 'lucide-react';

type Patient={id:string;firstName:string;lastName:string;mrn:string};
type Invoice={id:string;invoiceNumber:string;amount:string|number;currency:string;status:string;description?:string|null;issuedAt:string;paidAt?:string|null;patient:Patient};

export default function Billing(){
 const [rows,setRows]=useState<Invoice[]>([]);
 const [patients,setPatients]=useState<Patient[]>([]);
 const [show,setShow]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [form,setForm]=useState({patientId:'',amount:'',description:''});
 const router=useRouter();

 const load=useCallback(async()=>{
  try{
   setError('');
   const [invoiceResponse,patientResponse]=await Promise.all([
    api<{data:Invoice[]}>('/billing'),
    api<{data:Patient[]}>('/patients?limit=100'),
   ]);
   setRows(invoiceResponse.data);
   setPatients(patientResponse.data);
  }catch(e){setError((e as Error).message)}
 },[]);

 useEffect(()=>{
  if(!localStorage.getItem('medicore_token'))router.replace('/login');
  else void load();
 },[router,load]);

 async function createInvoice(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError('');setNotice('');
  try{
   await api('/billing',{method:'POST',body:JSON.stringify({
    patientId:form.patientId,amount:Number(form.amount),description:form.description.trim()||undefined,
   })});
   setForm({patientId:'',amount:'',description:''});setShow(false);
   setNotice('Invoice created successfully.');await load();
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 async function markPaid(invoice:Invoice){
  if(!window.confirm(`Record a simulated payment of ${invoice.currency} ${Number(invoice.amount).toLocaleString('en-IN')} for ${invoice.invoiceNumber}?`))return;
  setBusy(true);setError('');setNotice('');
  try{
   await api(`/billing/${invoice.id}/pay`,{method:'PATCH'});
   setNotice(`Simulated payment recorded for ${invoice.invoiceNumber}.`);await load();
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 const outstanding=rows.filter(x=>x.status!=='PAID').reduce((sum,x)=>sum+Number(x.amount),0);
 const paid=rows.filter(x=>x.status==='PAID').reduce((sum,x)=>sum+Number(x.amount),0);

 return <Shell title="Billing" subtitle="Review invoices and payment status. All transactions are simulated.">
  <div className="grid md:grid-cols-3 gap-4 mb-5">
   <div className="panel p-4"><div className="muted text-xs">Total invoices</div><div className="text-2xl font-bold mt-2">{rows.length}</div></div>
   <div className="panel p-4"><div className="muted text-xs">Outstanding balance</div><div className="text-2xl font-bold mt-2">₹{outstanding.toLocaleString('en-IN',{maximumFractionDigits:2})}</div></div>
   <div className="panel p-4"><div className="muted text-xs">Simulated payments received</div><div className="text-2xl font-bold mt-2">₹{paid.toLocaleString('en-IN',{maximumFractionDigits:2})}</div></div>
  </div>

  <div className="panel p-4 flex flex-wrap items-center justify-between gap-3 mb-5">
   <div><h2 className="font-bold">Invoice register</h2><p className="text-xs muted mt-1">Synthetic billing records · No real payment processing</p></div>
   <button className="btn inline-flex items-center gap-2" onClick={()=>setShow(!show)}><Plus size={16}/> Create invoice</button>
  </div>

  {error&&<div role="alert" className="panel p-3 mb-4 text-rose-600">{error}</div>}
  {notice&&<div role="status" className="panel p-3 mb-4 text-emerald-700">{notice}</div>}

  {show&&<form onSubmit={createInvoice} className="panel p-5 mb-5">
   <h3 className="font-bold mb-4">Create invoice</h3>
   <div className="grid md:grid-cols-3 gap-3">
    <label className="text-xs font-semibold">Patient
     <select className="field mt-2" required value={form.patientId} onChange={e=>setForm({...form,patientId:e.target.value})}>
      <option value="">Select patient</option>{patients.map(p=><option key={p.id} value={p.id}>{p.firstName} {p.lastName} · {p.mrn}</option>)}
     </select>
    </label>
    <label className="text-xs font-semibold">Amount (INR)
     <input className="field mt-2" type="number" min="0.01" max="100000000" step="0.01" required value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} placeholder="e.g. 2500"/>
    </label>
    <label className="text-xs font-semibold">Description
     <input className="field mt-2" maxLength={500} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Consultation, lab services..."/>
    </label>
   </div>
   <div className="flex justify-end mt-4"><button className="btn" disabled={busy}>{busy?'Creating…':'Create invoice'}</button></div>
  </form>}

  <section className="panel overflow-hidden">
   <div className="overflow-x-auto"><table className="table">
    <thead><tr><th>Invoice</th><th>Patient</th><th>Description</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>{rows.map(x=><tr key={x.id}>
     <td className="font-semibold">{x.invoiceNumber}<div className="muted text-[11px]">{new Date(x.issuedAt).toLocaleDateString()}</div></td>
     <td>{x.patient.firstName} {x.patient.lastName}<div className="muted text-[11px]">{x.patient.mrn}</div></td>
     <td>{x.description||'Hospital services'}</td>
     <td className="font-semibold">{x.currency} {Number(x.amount).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
     <td><span className="badge">{x.status}</span>{x.paidAt&&<div className="muted text-[11px]">{new Date(x.paidAt).toLocaleDateString()}</div>}</td>
     <td>{x.status!=='PAID'?<button disabled={busy} className="text-xs text-teal font-bold inline-flex items-center gap-1 hover:underline" onClick={()=>void markPaid(x)}><Wallet size={14}/> Record simulated payment</button>:<span className="text-xs text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 size={14}/> Paid</span>}</td>
    </tr>)}
    {!rows.length&&<tr><td colSpan={6} className="text-center muted py-10"><Receipt className="inline mr-2" size={16}/>{error||'No invoices available. Create your first invoice.'}</td></tr>}</tbody>
   </table></div>
  </section>
 </Shell>
}
