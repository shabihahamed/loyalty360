import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Star } from 'lucide-react';
import { homePath, useAuth } from '../../auth.jsx';
import { Button, Card, ErrorBox, Field } from '../../components/ui.jsx';

export default function Register() {
  const { user, registerBusiness } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ businessName: '', ownerName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  if (user) return <Navigate to={homePath(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const me = await registerBusiness({ ...form, email: form.email.trim() });
      if (me) navigate(homePath(me.user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <Card className="auth-card">
        <div className="brand">
          <div className="brand-mark"><Star size={18} color="#fff" /></div>
          <span>Loyalty<em>360</em></span>
        </div>
        <h2>Create your loyalty program</h2>
        <p className="sub">Your business gets its own private space. You become its owner.</p>
        <form onSubmit={submit}>
          <ErrorBox>{error}</ErrorBox>
          <Field label="Business name"><input type="text" required value={form.businessName} onChange={set('businessName')} placeholder="ABC Supermarket" /></Field>
          <Field label="Your name"><input type="text" required value={form.ownerName} onChange={set('ownerName')} placeholder="Nimal Perera" /></Field>
          <Field label="Email"><input type="email" autoComplete="username" required value={form.email} onChange={set('email')} placeholder="owner@abc.com" /></Field>
          <Field label="Password" hint="At least 8 characters"><input type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={set('password')} /></Field>
          <Button type="submit" busy={busy} className="btn-block">Create business</Button>
        </form>
        <p className="auth-foot">Already registered? <Link to="/login">Log in</Link></p>
      </Card>
    </div>
  );
}
