import { useCallback, useEffect, useState } from 'react';
import { Gift, Plus, Search, ShoppingCart } from 'lucide-react';
import { api, money, num } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useDebounced } from '../../hooks.js';
import { useToast } from '../../components/Toast.jsx';
import NewCustomerModal from '../../components/NewCustomerModal.jsx';
import TransactionsTable from '../../components/TransactionsTable.jsx';
import { Badge, Button, Card, Empty, ErrorBox, Field, Modal, NotificationNote, PageHeader } from '../../components/ui.jsx';

// Same rule as the backend: work in cents so decimals never drift
const pointsFor = (amount, spendPerPoint) => Math.floor(Math.round(amount * 100) / Math.round(spendPerPoint * 100));

export default function Pos() {
  const toast = useToast();
  const { business } = useAuth();
  const spendPerPoint = business?.loyaltyRules?.spendPerPoint ?? 100;

  const [query, setQuery] = useState('');
  const search = useDebounced(query, 250);
  const [results, setResults] = useState(null);
  const [detail, setDetail] = useState(null); // { customer, account, recentTransactions }
  const [rewards, setRewards] = useState([]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastNotification, setLastNotification] = useState(null);
  const [confirmReward, setConfirmReward] = useState(null);
  const [showNew, setShowNew] = useState(false);

  const loadResults = useCallback(async () => {
    try {
      const data = await api.get(`/customers?limit=8&search=${encodeURIComponent(search)}`);
      setResults(data.customers);
    } catch (err) {
      setError(err.message);
    }
  }, [search]);

  const loadCustomer = useCallback(async (id) => {
    setError('');
    setLastNotification(null);
    try {
      setDetail(await api.get(`/customers/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => { loadResults(); }, [loadResults]);
  useEffect(() => { api.get('/rewards').then((d) => setRewards(d.rewards)).catch(() => {}); }, []);

  const points = detail?.account?.pointsBalance ?? 0;
  const value = Number(amount);
  const amountValid = amount !== '' && value > 0 && Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
  const preview = amountValid ? pointsFor(value, spendPerPoint) : 0;

  const refreshAfterChange = async (id) => {
    await Promise.all([loadCustomer(id), loadResults(), api.get('/rewards').then((d) => setRewards(d.rewards))]);
  };

  const recordPurchase = async (e) => {
    e.preventDefault();
    if (!amountValid) return setError('Enter an amount greater than 0 with at most 2 decimals.');
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/purchases', { customerId: detail.customer._id, amount: value, note: note.trim() || undefined });
      toast.success(`${res.customer.name} earned ${num(res.pointsEarned)} points`);
      setAmount('');
      setNote('');
      await refreshAfterChange(detail.customer._id);
      setLastNotification(res.notification);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const redeem = async () => {
    const reward = confirmReward;
    setConfirmReward(null);
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/redemptions', { customerId: detail.customer._id, rewardId: reward._id });
      toast.success(`${res.customer.name} redeemed ${res.reward.name}`);
      await refreshAfterChange(detail.customer._id);
      setLastNotification(res.notification);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const onCreated = async (res) => {
    setShowNew(false);
    setQuery('');
    await loadCustomer(res.customer._id);
    await loadResults();
    setLastNotification(res.notification);
  };

  return (
    <>
      <PageHeader title="Cashier POS" subtitle="Find a customer, record their purchase, or redeem a reward." />
      <div className="pos-layout">
        <Card title="Customer" action={<Button variant="ghost" className="btn-small" onClick={() => setShowNew(true)}><Plus size={15} /> New</Button>}>
          <Field label="Search by name or phone">
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8f98d6' }} />
              <input type="search" style={{ paddingLeft: 36 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Start typing..." />
            </div>
          </Field>
          {results === null ? <Empty>Loading...</Empty> : results.length === 0 ? <Empty>No customers found.</Empty> : (
            <div className="list">
              {results.map((c) => (
                <button key={c._id} className={`list-item ${detail?.customer._id === c._id ? 'selected' : ''}`} onClick={() => loadCustomer(c._id)}>
                  <span><strong>{c.name}</strong><small>{c.phone}</small></span>
                  <Badge tone="blue">{num(c.pointsBalance)} pts</Badge>
                </button>
              ))}
            </div>
          )}
        </Card>

        <div className="grid">
          <ErrorBox>{error}</ErrorBox>
          {!detail ? (
            <Card><Empty>Select a customer on the left, or add a new one.</Empty></Card>
          ) : (
            <>
              <Card>
                <div className="row-between">
                  <div>
                    <h2 style={{ fontSize: 22 }}>{detail.customer.name}</h2>
                    <div className="muted">{detail.customer.phone}</div>
                    <div style={{ marginTop: 8 }}>
                      {detail.customer.consent?.optedIn ? <Badge tone="green">Messages allowed</Badge> : <Badge tone="gray">No message consent</Badge>}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="points-big">{num(points)}</div>
                    <div className="points-label">points</div>
                  </div>
                </div>
                {lastNotification && <NotificationNote notification={lastNotification} />}
              </Card>

              <div className="grid grid-2">
                <Card title="Record purchase" action={<ShoppingCart size={18} color="#8da0ff" />}>
                  <form onSubmit={recordPurchase}>
                    <Field label={`Amount spent (${business?.loyaltyRules?.currency ?? 'LKR'})`} hint={`Earns 1 point per ${money(spendPerPoint)}`}>
                      <input type="number" inputMode="decimal" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="2500" />
                    </Field>
                    <Field label="Note (optional)"><input type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Invoice #1042" /></Field>
                    <div className="row-between" style={{ marginBottom: 12 }}>
                      <span className="muted">Points to earn</span>
                      <strong className="pos" style={{ fontSize: 20 }}>+{num(preview)}</strong>
                    </div>
                    <Button type="submit" busy={busy} className="btn-block" disabled={!amountValid}>Record purchase</Button>
                  </form>
                </Card>

                <Card title="Redeem a reward" action={<Gift size={18} color="#8da0ff" />}>
                  {rewards.length === 0 ? <Empty>No rewards yet. An owner can add them.</Empty> : (
                    <div className="list">
                      {rewards.filter((r) => r.isActive).map((r) => {
                        const soldOut = r.stock !== null && r.stock <= 0;
                        const missing = r.pointsCost - points;
                        return (
                          <div key={r._id} className="list-item" style={{ cursor: 'default' }}>
                            <span>
                              <strong>{r.name}</strong>
                              <small>{num(r.pointsCost)} pts{r.stock !== null ? ` · ${r.stock} left` : ''}{missing > 0 ? ` · needs ${num(missing)} more` : ''}</small>
                            </span>
                            <Button variant="ghost" className="btn-small" disabled={busy || soldOut || missing > 0} onClick={() => setConfirmReward(r)}>
                              {soldOut ? 'Sold out' : 'Redeem'}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>

              <Card title="Recent activity"><TransactionsTable transactions={detail.recentTransactions} /></Card>
            </>
          )}
        </div>
      </div>

      {showNew && <NewCustomerModal onClose={() => setShowNew(false)} onCreated={onCreated} />}
      {confirmReward && (
        <Modal title="Confirm redemption" onClose={() => setConfirmReward(null)} width={420}>
          <p style={{ marginBottom: 16 }}>Redeem <strong>{confirmReward.name}</strong> for <strong>{num(confirmReward.pointsCost)} points</strong>? {detail.customer.name} will have {num(points - confirmReward.pointsCost)} points left.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setConfirmReward(null)}>Cancel</Button>
            <Button onClick={redeem}>Confirm redemption</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
