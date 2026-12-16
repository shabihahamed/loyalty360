import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Sparkles } from 'lucide-react';
import { api, dateOnly } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, StatusBadge } from '../../components/ui.jsx';

export default function Billing() {
  const toast = useToast();
  const { refresh } = useAuth();
  const [params] = useSearchParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const syncedOnReturn = useRef(false);

  const load = useCallback(async () => {
    try { setInfo(await api.get('/billing/status')); setError(''); } catch (e) { setError(e.message); }
  }, []);

  const sync = useCallback(async () => {
    setBusy('sync');
    setError('');
    try {
      setInfo(await api.post('/billing/sync'));
      await refresh(); // updates the plan badge in the sidebar
      toast.success('Billing status refreshed');
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  }, [refresh, toast]);

  useEffect(() => { load(); }, [load]);

  // Polar sends the owner back here with ?checkout=success; ask Polar for the latest state once
  useEffect(() => {
    if (params.get('checkout') === 'success' && !syncedOnReturn.current) {
      syncedOnReturn.current = true;
      sync();
    }
  }, [params, sync]);

  const upgrade = async () => {
    setBusy('checkout');
    setError('');
    try {
      const res = await api.post('/billing/checkout');
      window.location.assign(res.url); // hosted Polar checkout page
    } catch (e) { setError(e.message); setBusy(''); }
  };

  const sub = info?.subscription;
  const isPro = info?.plan === 'pro';

  return (
    <>
      <PageHeader title="Billing" subtitle="Your subscription is handled securely by Polar." />
      <ErrorBox>{error}</ErrorBox>
      {params.get('checkout') === 'success' && <div className="alert alert-ok">Thank you! We are confirming your payment with Polar.</div>}
      {!info ? <Spinner /> : (
        <div className="grid grid-2">
          <Card title="Your plan">
            <div className="row" style={{ marginBottom: 14 }}>
              <h2 style={{ fontSize: 28, textTransform: 'capitalize' }}>{info.plan}</h2>
              <Badge tone={isPro ? 'green' : 'gray'}>{isPro ? 'Active' : 'Limited'}</Badge>
            </div>
            <dl className="kv">
              <dt>WhatsApp messages</dt><dd>{info.messagingAllowed ? 'Included' : 'Not included'}</dd>
              {sub && (<>
                <dt>Subscription</dt><dd><StatusBadge status={sub.status} /></dd>
                <dt>Current period ends</dt><dd>{dateOnly(sub.currentPeriodEnd)}</dd>
                {sub.cancelAtPeriodEnd && (<><dt>Renewal</dt><dd><Badge tone="yellow">Cancels at period end</Badge></dd></>)}
              </>)}
            </dl>
            <div className="spacer" />
            <div className="row">
              {!isPro && <Button onClick={upgrade} busy={busy === 'checkout'}><Sparkles size={16} /> Upgrade to Pro</Button>}
              <Button variant="ghost" onClick={sync} busy={busy === 'sync'}>Refresh status</Button>
            </div>
          </Card>
          <Card title="What Pro includes">
            <div className="list">
              {['WhatsApp welcome, purchase and redemption messages', 'Delivery tracking for every message', 'Messages only go to customers who opted in'].map((t) => (
                <div key={t} className="row" style={{ gap: 10 }}><Check size={18} color="#2ee6a6" /><span>{t}</span></div>
              ))}
            </div>
            <p className="muted" style={{ marginTop: 16, fontSize: 13 }}>Payments run in Polar&apos;s sandbox, so no real money is charged.</p>
          </Card>
        </div>
      )}
    </>
  );
}
