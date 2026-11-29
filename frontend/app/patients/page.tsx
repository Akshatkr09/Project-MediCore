'use client';

import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import { Plus, Search, Eye, Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Patient = { id: string; mrn: string; firstName: string; lastName: string; dateOfBirth: string; phone?: string | null; email?: string | null };

const emptyForm = { firstName: '', lastName: '', dateOfBirth: '', phone: '', email: '' };

export default function Patients() {
  const [rows, setRows] = useState<Patient[]>([]);
  const [q, setQ] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    try {
      setError('');
      const r = await api<{ data: Patient[] }>(`/patients?q=${encodeURIComponent(q)}`);
      setRows(r.data);
    } catch (e) { setError((e as Error).message); }
  }, [q]);

  useEffect(() => {
    if (!localStorage.getItem('medicore_token')) router.replace('/login');
    else void load();
  }, [router, load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/patients', { method: 'POST', body: JSON.stringify({ ...form, dateOfBirth: new Date(form.dateOfBirth).toISOString() }) });
      setShow(false);
      setForm(emptyForm);
      await load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <Shell title="Patients" subtitle="Register patients and locate existing patient records.">
      <div className="panel p-4 mb-5 flex gap-3 flex-wrap justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={17} className="absolute top-3 left-3 text-slate-400" />
          <input className="field pl-10" placeholder="Search name or medical record number" value={q}
            onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && void load()} />
        </div>
        <button onClick={() => setShow(!show)} className="btn flex items-center gap-2"><Plus size={16} /> Register patient</button>
      </div>

      {show && <form onSubmit={create} className="panel p-5 mb-5">
        <h3 className="font-bold mb-4">New patient registration</h3>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {(['firstName', 'lastName', 'dateOfBirth', 'phone', 'email'] as const).map(k => (
            <label key={k} className="text-xs font-semibold capitalize">{k.replace(/([A-Z])/g, ' $1')}
              <input className="field mt-2" required={k === 'firstName' || k === 'lastName' || k === 'dateOfBirth'}
                type={k === 'dateOfBirth' ? 'date' : k === 'email' ? 'email' : 'text'}
                value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} />
            </label>
          ))}
        </div>
        <div className="flex justify-end mt-4"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save patient'}</button></div>
      </form>}

      {error && <div role="alert" className="panel p-3 mb-4 text-red-600">{error}</div>}
      <section className="panel overflow-hidden">
        <div className="p-5"><h2 className="font-bold">Patient directory <span className="text-xs muted font-normal">({rows.length} shown)</span></h2></div>
        <div className="overflow-x-auto">
          <table className="table"><thead><tr><th>Patient</th><th>MRN</th><th>Date of birth</th><th>Contact</th><th>Record actions</th></tr></thead>
            <tbody>{rows.map(p => <tr key={p.id}>
              <td className="font-semibold">
                <button className="text-left hover:underline text-blue-700" onClick={() => router.push(`/patients/${p.id}`)}>{p.firstName} {p.lastName}</button>
              </td>
              <td>{p.mrn}</td><td>{new Date(p.dateOfBirth).toLocaleDateString()}</td><td>{p.phone || p.email || '—'}</td>
              <td><div className="flex items-center gap-3">
                <button className="text-blue-700 hover:underline inline-flex items-center gap-1" onClick={() => router.push(`/patients/${p.id}`)}><Eye size={15} /> View</button>
                <button className="text-slate-600 hover:underline inline-flex items-center gap-1" onClick={() => router.push(`/patients/${p.id}?edit=1`)}><Pencil size={15} /> Edit</button>
              </div></td>
            </tr>)}
            {!rows.length && <tr><td colSpan={5} className="text-center muted py-10">{error || 'No patients found. Register your first patient.'}</td></tr>}</tbody>
          </table>
        </div>
      </section>
    </Shell>
  );
}
