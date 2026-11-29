'use client';

import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Pencil, Save, X } from 'lucide-react';

type Patient = {
  id: string; mrn: string; firstName: string; lastName: string; dateOfBirth: string;
  phone?: string | null; email?: string | null; sex?: string | null; address?: string | null; createdAt?: string;
};
type PatientForm = { firstName: string; lastName: string; dateOfBirth: string; phone: string; email: string; sex: string; address: string };

const toDateInput = (value: string) => new Date(value).toISOString().slice(0, 10);

export default function PatientRecord() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [form, setForm] = useState<PatientForm>({ firstName: '', lastName: '', dateOfBirth: '', phone: '', email: '', sex: '', address: '' });
  const [editing, setEditing] = useState(search.get('edit') === '1');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!localStorage.getItem('medicore_token')) { router.replace('/login'); return; }
    api<{ data: Patient }>(`/patients/${params.id}`)
      .then(({ data }) => {
        setPatient(data);
        setForm({ firstName: data.firstName, lastName: data.lastName, dateOfBirth: toDateInput(data.dateOfBirth),
          phone: data.phone || '', email: data.email || '', sex: data.sex || '', address: data.address || '' });
      })
      .catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [params.id, router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = { ...form, dateOfBirth: new Date(`${form.dateOfBirth}T12:00:00`).toISOString() };
      const { data } = await api<{ data: Patient }>(`/patients/${params.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      setPatient(data); setEditing(false); setNotice('Patient record updated successfully.');
      router.replace(`/patients/${params.id}`);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  if (loading) return <Shell title="Patient record"><div className="panel p-6">Loading patient record…</div></Shell>;
  if (!patient) return <Shell title="Patient record"><div className="panel p-6"><p role="alert" className="text-red-600">{error || 'Patient not found.'}</p><button className="btn mt-4" onClick={() => router.push('/patients')}>Back to patients</button></div></Shell>;

  const fields: Array<[string, string]> = [
    ['Date of birth', new Date(patient.dateOfBirth).toLocaleDateString()],
    ['Sex', patient.sex || 'Not recorded'], ['Phone', patient.phone || 'Not recorded'],
    ['Email', patient.email || 'Not recorded'], ['Address', patient.address || 'Not recorded'],
    ['Registered', patient.createdAt ? new Date(patient.createdAt).toLocaleString() : '—'],
  ];

  return <Shell title="Patient record" subtitle={`${patient.firstName} ${patient.lastName} · ${patient.mrn}`}>
    <div className="flex flex-wrap gap-3 justify-between items-center mb-5">
      <button className="btn inline-flex items-center gap-2" onClick={() => router.push('/patients')}><ArrowLeft size={16} /> Back to patients</button>
      {!editing && <button className="btn inline-flex items-center gap-2" onClick={() => setEditing(true)}><Pencil size={16} /> Edit patient</button>}
    </div>
    {notice && <div className="panel p-3 mb-4 text-green-700">{notice}</div>}
    {error && <div role="alert" className="panel p-3 mb-4 text-red-600">{error}</div>}
    {editing ? <form onSubmit={save} className="panel p-5">
      <h2 className="font-bold text-lg mb-4">Edit patient details</h2>
      <div className="grid md:grid-cols-2 gap-4">
        {(['firstName', 'lastName', 'dateOfBirth', 'phone', 'email', 'sex', 'address'] as const).map(k => (
          <label key={k} className="text-sm font-semibold capitalize">{k.replace(/([A-Z])/g, ' $1')}
            <input className="field mt-2" type={k === 'dateOfBirth' ? 'date' : k === 'email' ? 'email' : 'text'}
              required={k === 'firstName' || k === 'lastName' || k === 'dateOfBirth'} value={form[k]}
              onChange={e => setForm({ ...form, [k]: e.target.value })} />
          </label>
        ))}
      </div>
      <div className="flex justify-end gap-3 mt-6">
        <button type="button" className="btn bg-slate-200 text-slate-800 inline-flex items-center gap-2" onClick={() => setEditing(false)}><X size={16} /> Cancel</button>
        <button className="btn inline-flex items-center gap-2" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form> : <section className="panel p-6">
      <div className="flex items-center gap-4 mb-6">
        <div className="rounded-full bg-blue-100 text-blue-700 w-14 h-14 grid place-items-center text-xl font-bold">{patient.firstName[0]}{patient.lastName[0]}</div>
        <div><h2 className="text-xl font-bold">{patient.firstName} {patient.lastName}</h2><p className="muted text-sm">{patient.mrn}</p></div>
      </div>
      <div className="grid md:grid-cols-2 gap-5">{fields.map(([label, value]) => <div key={label}><p className="text-xs muted mb-1">{label}</p><p className="font-medium break-words">{value}</p></div>)}</div>
    </section>}
  </Shell>;
}
