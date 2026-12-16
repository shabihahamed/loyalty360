import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { api, num } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import { Badge, Button, Card, Empty, ErrorBox, Field, Modal, PageHeader, Spinner } from '../../components/ui.jsx';

export default function Rewards() {
  const toast = useToast();
  const [rewards, setRewards] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, {...} = edit

  const load = useCallback(async () => {
    try { setRewards((await api.get('/rewards')).rewards); setError(''); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const setActive = async (reward, isActive) => {
    try {
      await api.patch(`/rewards/${reward._id}`, { isActive });
      toast.success(`${reward.name} is now ${isActive ? 'active' : 'inactive'}`);
      load();
    } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <PageHeader title="Rewards" subtitle="What customers can redeem their points for." action={<Button onClick={() => setEditing({})}><Plus size={16} /> New reward</Button>} />
      <ErrorBox>{error}</ErrorBox>
      <Card>
        {!rewards ? <Spinner /> : rewards.length === 0 ? <Empty>No rewards yet. Create your first one.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Reward</th><th className="num">Points</th><th className="num">Stock</th><th>Status</th><th /></tr></thead>
              <tbody>
                {rewards.map((r) => (
                  <tr key={r._id}>
                    <td><strong>{r.name}</strong>{r.description && <div className="muted" style={{ fontSize: 13 }}>{r.description}</div>}</td>
                    <td className="num">{num(r.pointsCost)}</td>
                    <td className="num">{r.stock === null ? 'Unlimited' : num(r.stock)}</td>
                    <td>{r.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Inactive</Badge>}</td>
                    <td className="num">
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <Button variant="ghost" className="btn-small" onClick={() => setEditing(r)}><Pencil size={14} /> Edit</Button>
                        <Button variant="ghost" className="btn-small" onClick={() => setActive(r, !r.isActive)}>{r.isActive ? 'Deactivate' : 'Activate'}</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <RewardModal reward={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}

function RewardModal({ reward, onClose, onSaved }) {
  const toast = useToast();
  const isNew = !reward._id;
  const [form, setForm] = useState({
    name: reward.name ?? '',
    description: reward.description ?? '',
    pointsCost: reward.pointsCost ?? '',
    stock: reward.stock === null || reward.stock === undefined ? '' : String(reward.stock),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const body = {
      name: form.name.trim(),
      description: form.description.trim(),
      pointsCost: Number(form.pointsCost),
      stock: form.stock === '' ? null : Number(form.stock),
    };
    try {
      if (isNew) await api.post('/rewards', body);
      else await api.patch(`/rewards/${reward._id}`, body);
      toast.success(isNew ? 'Reward created' : 'Reward updated');
      onSaved();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={isNew ? 'New reward' : 'Edit reward'} onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox>{error}</ErrorBox>
        <Field label="Name"><input type="text" required value={form.name} onChange={set('name')} placeholder="Free Coffee" /></Field>
        <Field label="Description (optional)"><input type="text" maxLength={300} value={form.description} onChange={set('description')} /></Field>
        <div className="grid grid-2">
          <Field label="Points cost"><input type="number" required min="1" step="1" value={form.pointsCost} onChange={set('pointsCost')} placeholder="100" /></Field>
          <Field label="Stock" hint="Leave empty for unlimited"><input type="number" min="0" step="1" value={form.stock} onChange={set('stock')} placeholder="Unlimited" /></Field>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>{isNew ? 'Create reward' : 'Save changes'}</Button>
        </div>
      </form>
    </Modal>
  );
}
