import { useState } from 'react';
import { api } from '../api.js';
import { useToast } from './Toast.jsx';
import { Button, ErrorBox, Field, Modal } from './ui.jsx';

// Registers a customer. The opt-in box is the CONSENT the backend checks before sending any message.
export default function NewCustomerModal({ onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '', optedIn: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/customers', { name: form.name.trim(), phone: form.phone.trim(), optedIn: form.optedIn });
      toast.success(`${res.customer.name} was added`);
      onCreated(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="New customer" onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorBox>{error}</ErrorBox>
        <Field label="Full name"><input type="text" required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Kamala Silva" /></Field>
        <Field label="Phone number" hint="Sri Lankan numbers like 077 123 4567 are converted to +94771234567 automatically">
          <input type="text" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="077 123 4567" />
        </Field>
        <label className="check">
          <input type="checkbox" checked={form.optedIn} onChange={(e) => setForm({ ...form, optedIn: e.target.checked })} />
          <span>The customer agrees to receive WhatsApp messages about their points and rewards.</span>
        </label>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Add customer</Button>
        </div>
      </form>
    </Modal>
  );
}
