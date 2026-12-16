import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api, dateOnly, money, num, usd } from '../../api.js';
import { useDebounced } from '../../hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Badge, Button, Card, Empty, ErrorBox, Field, Modal, PageHeader, Spinner, StatusBadge } from '../../components/ui.jsx';

const LIMIT = 10;

export default function AdminBusinesses() {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const search = useDebounced(query, 250);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [confirm, setConfirm] = useState(null); // business waiting for a yes/no

  const load = useCallback(async () => {
    try { setData(await api.get(`/admin/businesses?page=${page}&limit=${LIMIT}&search=${encodeURIComponent(search)}`)); setError(''); } catch (e) { setError(e.message); }
  }, [page, search]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search]);

  const changeStatus = async () => {
    const b = confirm;
    setConfirm(null);
    try {
      await api.patch(`/admin/businesses/${b.businessId}/status`, { isActive: !b.isActive });
      toast.success(`${b.name} was ${b.isActive ? 'deactivated' : 'activated'}`);
      load();
    } catch (e) { toast.error(e.message); }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <>
      <PageHeader title="Businesses" subtitle="Every tenant on the platform. Deactivating a business locks out its staff and customers at once." />
      <Card>
        <Field label="Search">
          <div style={{ position: 'relative', maxWidth: 380 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 13, color: '#8f98d6' }} />
            <input type="search" style={{ paddingLeft: 36 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, email or business id" />
          </div>
        </Field>
        <ErrorBox>{error}</ErrorBox>
        {!data ? <Spinner /> : data.businesses.length === 0 ? <Empty>No businesses found.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Business</th><th>Plan</th><th>Subscription</th><th className="num">Customers</th><th className="num">Sales</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.businesses.map((b) => (
                  <tr key={b.businessId}>
                    <td><strong>{b.name}</strong><div className="muted" style={{ fontSize: 12 }}>{b.businessId}</div></td>
                    <td><Badge tone={b.plan === 'pro' ? 'green' : 'gray'}>{b.plan}</Badge></td>
                    <td>{b.subscriptionStatus ? <StatusBadge status={b.subscriptionStatus} /> : <span className="muted">-</span>}</td>
                    <td className="num">{num(b.customers)}</td>
                    <td className="num">{money(b.sales)}</td>
                    <td>{b.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                    <td className="num">
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <Button variant="ghost" className="btn-small" onClick={() => setOpenId(b.businessId)}>Details</Button>
                        <Button variant={b.isActive ? 'danger' : 'ghost'} className="btn-small" onClick={() => setConfirm(b)}>{b.isActive ? 'Deactivate' : 'Activate'}</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <div className="pager">
            <span>{num(data.total)} businesses · page {page} of {pages}</span>
            <Button variant="ghost" className="btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="ghost" className="btn-small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </Card>

      {openId && <BusinessDetail id={openId} onClose={() => setOpenId(null)} />}
      {confirm && (
        <Modal title={confirm.isActive ? 'Deactivate business' : 'Activate business'} onClose={() => setConfirm(null)} width={440}>
          <p style={{ marginBottom: 16 }}>
            {confirm.isActive
              ? <>Deactivating <strong>{confirm.name}</strong> will immediately lock out its owner, cashiers and customers.</>
              : <>Activate <strong>{confirm.name}</strong> again so its users can log in?</>}
          </p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant={confirm.isActive ? 'danger' : 'primary'} onClick={changeStatus}>{confirm.isActive ? 'Yes, deactivate' : 'Yes, activate'}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function BusinessDetail({ id, onClose }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/admin/businesses/${id}`).then(setD).catch((e) => setError(e.message)); }, [id]);

  return (
    <Modal title={d ? d.business.name : 'Business'} onClose={onClose} width={680}>
      <ErrorBox>{error}</ErrorBox>
      {!d ? <Spinner /> : (
        <div className="grid">
          <dl className="kv">
            <dt>Business id</dt><dd>{d.business.businessId}</dd>
            <dt>Industry</dt><dd>{d.business.industry || '-'}</dd>
            <dt>Plan</dt><dd><Badge tone={d.business.plan === 'pro' ? 'green' : 'gray'}>{d.business.plan}</Badge></dd>
            <dt>Customers</dt><dd>{num(d.customers)}</dd>
            <dt>Created</dt><dd>{dateOnly(d.business.createdAt)}</dd>
          </dl>
          <div>
            <h4 style={{ margin: '0 0 8px' }}>Staff</h4>
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
              <tbody>{d.staff.map((s) => (<tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td><Badge tone="blue">{s.role}</Badge></td><td>{s.isActive ? 'Active' : 'Inactive'}</td></tr>))}</tbody>
            </table>
          </div>
          <div>
            <h4 style={{ margin: '0 0 8px' }}>Subscriptions and payments</h4>
            {d.subscriptions.length === 0 ? <Empty>No subscriptions.</Empty> : d.subscriptions.map((s) => (
              <div key={s._id} className="row-between" style={{ padding: '6px 0' }}><span className="muted">{s.polarSubscriptionId}</span><StatusBadge status={s.status} /></div>
            ))}
            {d.payments.map((p) => (
              <div key={p._id} className="row-between" style={{ padding: '6px 0' }}><span className="muted">{dateOnly(p.createdAt)}</span><strong>{usd(p.amount, p.currency)} · {p.status}</strong></div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
