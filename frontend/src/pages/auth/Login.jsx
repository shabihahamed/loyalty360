import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Star } from 'lucide-react';
import { homePath, useAuth } from '../../auth.jsx';
import { Button, Card, ErrorBox, Field } from '../../components/ui.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homePath(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const me = await login(form.email.trim(), form.password);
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
        <h2>Welcome back</h2>
        <p className="sub">Log in to your loyalty platform.</p>
        <form onSubmit={submit}>
          <ErrorBox>{error}</ErrorBox>
          <Field label="Email">
            <input type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@business.com" />
          </Field>
          <Field label="Password">
            <input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Your password" />
          </Field>
          <Button type="submit" busy={busy} className="btn-block">Log in</Button>
        </form>
        <p className="auth-foot">New business? <Link to="/register">Create your loyalty program</Link></p>
      </Card>
    </div>
  );
}
