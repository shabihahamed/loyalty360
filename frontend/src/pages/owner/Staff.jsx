import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, dateOnly } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import { Badge, Button, Card, ErrorBox, Field, Modal, PageHeader, Spinner } from '../../components/ui.jsx';

export default function Staff() {
  const toast = useToast();
  const [staff, setStaff] = useState(null);
  const [error, setError] = useState('');
  const [showNew, setShowNew] = useState(false);

  const load = useCallback(async () => {
    try { setStaff((await api.get('/staff')).staff); setError(''); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const setActive = async (person, isActive) => {
    try {
      await api.patch(`/staff/${person.id}`, { isActive });
      toast.success(`${person.name} was ${isActive ? 'activated' : 'deactivated'}`);
      load();
    } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Staff" subtitle="Cashiers can record purchases and redemptions. Only owners see the dashboard." action={<Button onClick={() => setShowNew(true)}><Plus size={16} /> Add cashier</Button>} />
      <ErrorBox>{error}</ErrorBox>
      <Card>
        {!staff ? <Spinner /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Added</th><th /></tr></thead>
              <tbody>
                {staff.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td>{p.email}</td>
                    <td><Badge tone="blue">{p.role}</Badge></td>
                    <td>{p.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                    <td>{dateOnly(p.createdAt)}</td>
                    <td className="num">
                      {p.role === 'cashier' && <Button variant="ghost" className="btn-small" onClick={() => setActive(p, !p.isActive)}>{p.isActive ? 'Deactivate' : 'Activate'}</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {showNew && <NewCashier onClose={() => setShowNew(false)} onSaved={() => { setShowNew(false); load(); }} />}
    </>
  );
}

function NewCashier({ onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/staff', { name: form.name.trim(), email: form.email.trim(), password: form.password });
      toast.success('Cashier added');
      onSaved();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Add cashier" onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox>{error}</ErrorBox>
        <Field label="Full name"><input type="text" required value={form.name} onChange={set('name')} placeholder="Kamal Fernando" /></Field>
        <Field label="Email"><input type="email" required value={form.email} onChange={set('email')} placeholder="kamal@abc.com" /></Field>
        <Field label="Temporary password" hint="At least 8 characters"><input type="password" required minLength={8} value={form.password} onChange={set('password')} /></Field>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Add cashier</Button>
        </div>
      </form>
    </Modal>
  );
}
