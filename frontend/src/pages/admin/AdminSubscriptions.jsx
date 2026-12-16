import { useCallback, useEffect, useState } from 'react';
import { api, dateOnly, num } from '../../api.js';
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Spinner, StatusBadge } from '../../components/ui.jsx';

const LIMIT = 10;
const STATUSES = ['', 'active', 'trialing', 'incomplete', 'past_due', 'canceled'];

export default function AdminSubscriptions() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setData(await api.get(`/admin/subscriptions?page=${page}&limit=${LIMIT}${status ? `&status=${status}` : ''}`)); setError(''); } catch (e) { setError(e.message); }
  }, [page, status]);
  useEffect(() => { load(); }, [load]);
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <>
      <PageHeader title="Subscriptions" subtitle="Polar subscriptions across all businesses." />
      <ErrorBox>{error}</ErrorBox>
      <Card
        title="All subscriptions"
        action={<select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} style={{ width: 180 }}>{STATUSES.map((s) => <option key={s} value={s}>{s || 'All statuses'}</option>)}</select>}
      >
        {!data ? <Spinner /> : data.subscriptions.length === 0 ? <Empty>No subscriptions match.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Business</th><th>Status</th><th>Plan</th><th>Period ends</th><th>Polar id</th></tr></thead>
              <tbody>
                {data.subscriptions.map((s) => (
                  <tr key={s._id}>
                    <td><strong>{s.businessName || s.businessId}</strong></td>
                    <td><StatusBadge status={s.status} />{s.cancelAtPeriodEnd && <> <Badge tone="yellow">cancels</Badge></>}</td>
                    <td>{s.plan}</td>
                    <td>{dateOnly(s.currentPeriodEnd)}</td>
                    <td className="muted" style={{ fontSize: 12 }}>{s.polarSubscriptionId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <div className="pager">
            <span>{num(data.total)} subscriptions · page {page} of {pages}</span>
            <Button variant="ghost" className="btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="ghost" className="btn-small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </Card>
    </>
  );
}
