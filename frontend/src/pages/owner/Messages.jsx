import { useCallback, useEffect, useState } from 'react';
import { api, dateTime, num } from '../../api.js';
import { Button, Card, Empty, ErrorBox, PageHeader, Spinner, StatusBadge } from '../../components/ui.jsx';

const LIMIT = 12;
const STATUSES = ['', 'queued', 'sent', 'delivered', 'read', 'failed', 'skipped'];

export default function Messages() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api.get(`/notifications?page=${page}&limit=${LIMIT}${status ? `&status=${status}` : ''}`));
      setError('');
    } catch (e) { setError(e.message); }
  }, [page, status]);
  useEffect(() => { load(); }, [load]);

  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  return (
    <>
      <PageHeader title="Messages" subtitle="Every message the platform tried to send to your customers, and what happened to it." />
      <ErrorBox>{error}</ErrorBox>
      <Card
        action={
          <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} style={{ width: 180 }}>
            {STATUSES.map((s) => <option key={s} value={s}>{s || 'All statuses'}</option>)}
          </select>
        }
        title="Message log"
      >
        {!data ? <Spinner /> : data.notifications.length === 0 ? <Empty>No messages match.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>When</th><th>Customer</th><th>Type</th><th>Status</th><th>Details</th></tr></thead>
              <tbody>
                {data.notifications.map((n) => (
                  <tr key={n._id}>
                    <td>{dateTime(n.createdAt)}</td>
                    <td><strong>{n.customerId?.name ?? '-'}</strong><div className="muted" style={{ fontSize: 12 }}>{n.to}</div></td>
                    <td>{n.type}<div className="muted" style={{ fontSize: 12 }}>{n.channel} via {n.provider}</div></td>
                    <td><StatusBadge status={n.status} /></td>
                    <td style={{ maxWidth: 360 }}>
                      {n.status === 'skipped' ? <span className="muted">{n.skippedReason}</span> : n.status === 'failed' ? <span className="note note-warn" style={{ margin: 0 }}>{n.error}</span> : <span className="muted">{n.body}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <div className="pager">
            <span>{num(data.total)} messages · page {page} of {pages}</span>
            <Button variant="ghost" className="btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="ghost" className="btn-small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </Card>
    </>
  );
}
