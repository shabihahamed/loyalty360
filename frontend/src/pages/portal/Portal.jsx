import { useEffect, useState } from 'react';
import { Gift } from 'lucide-react';
import { api, num } from '../../api.js';
import TransactionsTable from '../../components/TransactionsTable.jsx';
import { Card, Empty, ErrorBox, PageHeader, Progress, Spinner } from '../../components/ui.jsx';

// What a customer sees: only their own points, history and the rewards they can work towards
export default function Portal() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/portal/me').then(setData).catch((e) => setError(e.message)); }, []);

  return (
    <>
      <PageHeader title="My points" subtitle={data ? `${data.business.name} loyalty program` : ''} />
      <ErrorBox>{error}</ErrorBox>
      {!data ? <Spinner /> : (
        <div className="grid">
          <Card>
            <div className="row-between">
              <div>
                <h2 style={{ fontSize: 24 }}>{data.customer.name}</h2>
                <div className="muted">{data.customer.phone}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="points-big" data-testid="balance">{num(data.pointsBalance)}</div>
                <div className="points-label">points · {num(data.lifetimePoints)} earned in total</div>
              </div>
            </div>
          </Card>
          <div className="grid grid-2">
            <Card title="Rewards you can earn" action={<Gift size={18} color="#8da0ff" />}>
              {data.rewards.length === 0 ? <Empty>No rewards available yet.</Empty> : (
                <div className="list">
                  {data.rewards.map((r) => {
                    const ready = data.pointsBalance >= r.pointsCost;
                    return (
                      <div key={r._id} className="list-item" style={{ cursor: 'default', display: 'block' }}>
                        <div className="row-between">
                          <strong>{r.name}</strong>
                          <small>{ready ? 'Ready to redeem at the till' : `${num(r.pointsCost - data.pointsBalance)} more points`}</small>
                        </div>
                        <Progress value={data.pointsBalance} max={r.pointsCost} />
                        <small>{num(Math.min(data.pointsBalance, r.pointsCost))} / {num(r.pointsCost)} points</small>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
            <Card title="Recent activity"><TransactionsTable transactions={data.transactions} /></Card>
          </div>
        </div>
      )}
    </>
  );
}
