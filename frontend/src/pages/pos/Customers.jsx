import { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, dateOnly, num } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useDebounced } from '../../hooks.js';
import { useToast } from '../../components/Toast.jsx';
import NewCustomerModal from '../../components/NewCustomerModal.jsx';
import TransactionsTable from '../../components/TransactionsTable.jsx';
import { Badge, Button, Card, Empty, ErrorBox, Field, Modal, NotificationNote, PageHeader, Spinner } from '../../components/ui.jsx';

const LIMIT = 10;

export default function Customers() {
  const [query, setQuery] = useState('');
  const search = useDebounced(query, 250);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [showNew, setShowNew] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api.get(`/customers?page=${page}&limit=${LIMIT}&search=${encodeURIComponent(search)}`));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search]);

  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <>
      <PageHeader title="Customers" subtitle="Everyone enrolled in your loyalty program." action={<Button onClick={() => setShowNew(true)}><Plus size={16} /> New customer</Button>} />
      <Card>
        <Field label="Search">
          <div style={{ position: 'relative', maxWidth: 380 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8f98d6' }} />
            <input type="search" style={{ paddingLeft: 36 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or phone number" />
          </div>
        </Field>
        <ErrorBox>{error}</ErrorBox>
        {!data ? <Spinner /> : data.customers.length === 0 ? <Empty>No customers found.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Phone</th><th>Messages</th><th>Joined</th><th className="num">Points</th></tr></thead>
              <tbody>
                {data.customers.map((c) => (
                  <tr key={c._id} className="clickable" onClick={() => setOpenId(c._id)}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.phone}</td>
                    <td>{c.consent?.optedIn ? <Badge tone="green">Opted in</Badge> : <Badge tone="gray">No consent</Badge>}</td>
                    <td>{dateOnly(c.createdAt)}</td>
                    <td className="num"><strong>{num(c.pointsBalance)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <div className="pager">
            <span>{num(data.total)} customers · page {page} of {pages}</span>
            <Button variant="ghost" className="btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="ghost" className="btn-small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </Card>

      {showNew && <NewCustomerModal onClose={() => setShowNew(false)} onCreated={(res) => { setShowNew(false); load(); setOpenId(res.customer._id); }} />}
      {openId && <CustomerDetail id={openId} onClose={() => setOpenId(null)} onChanged={load} />}
    </>
  );
}

function CustomerDetail({ id, onClose, onChanged }) {
  const toast = useToast();
  const { user } = useAuth();
  const [opened, setOpened] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [login, setLogin] = useState({ email: '', password: '' });
  const [showLogin, setShowLogin] = useState(false);

  const load = useCallback(async () => {
    try {
      setDetail(await api.get(`/customers/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const toggleConsent = async () => {
    setBusy(true);
    setError('');
    try {
      await api.patch(`/customers/${id}`, { optedIn: !detail.customer.consent.optedIn });
      toast.success('Message consent updated');
      await load();
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // WhatsApp only allows free text after the customer has written to the business,
  // so this sends the approved "hello_world" template to start that conversation.
  const openConversation = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/notifications/open-conversation', { customerId: id });
      setOpened(res.notification);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const createLogin = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post(`/customers/${id}/portal-account`, { email: login.email.trim(), password: login.password });
      toast.success('Portal login created');
      setShowLogin(false);
      setLogin({ email: '', password: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={detail ? detail.customer.name : 'Customer'} onClose={onClose} width={640}>
      <ErrorBox>{error}</ErrorBox>
      {!detail ? <Spinner /> : (
        <>
          <div className="row-between" style={{ marginBottom: 16 }}>
            <div>
              <div className="muted">{detail.customer.phone}{detail.customer.email ? ` · ${detail.customer.email}` : ''}</div>
              <div className="muted" style={{ fontSize: 13 }}>Joined {dateOnly(detail.customer.createdAt)}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="points-big" style={{ fontSize: 32 }}>{num(detail.account?.pointsBalance)}</div>
              <div className="points-label">points · {num(detail.account?.lifetimePoints)} earned in total</div>
            </div>
          </div>
          <div className="row-between" style={{ marginBottom: 16, padding: '12px 14px', border: '1px solid var(--line)', borderRadius: 12 }}>
            <span>WhatsApp messages: {detail.customer.consent?.optedIn ? <Badge tone="green">Opted in</Badge> : <Badge tone="gray">No consent</Badge>}</span>
            <Button variant="ghost" className="btn-small" busy={busy} onClick={toggleConsent}>{detail.customer.consent?.optedIn ? 'Withdraw consent' : 'Record consent'}</Button>
          </div>
          {user.role === 'owner' && (
            <div style={{ marginBottom: 16 }}>
              <Button variant="ghost" className="btn-small" busy={busy} onClick={openConversation}>Start WhatsApp conversation</Button>
              <NotificationNote notification={opened} />
            </div>
          )}
          <h4 style={{ margin: '0 0 8px' }}>Recent activity</h4>
          <TransactionsTable transactions={detail.recentTransactions} />
          <div className="spacer" />
          {showLogin ? (
            <form onSubmit={createLogin}>
              <h4 style={{ margin: '0 0 10px' }}>Customer portal login</h4>
              <Field label="Customer email"><input type="email" required value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} /></Field>
              <Field label="Temporary password" hint="At least 8 characters"><input type="password" required minLength={8} value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} /></Field>
              <div className="row"><Button type="submit" busy={busy}>Create login</Button><Button type="button" variant="ghost" onClick={() => setShowLogin(false)}>Cancel</Button></div>
            </form>
          ) : (
            <Button variant="ghost" onClick={() => setShowLogin(true)}>Create customer portal login</Button>
          )}
        </>
      )}
    </Modal>
  );
}
