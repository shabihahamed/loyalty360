import { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Coins, Gift, ShoppingBag, Users } from 'lucide-react';
import { api, money, num } from '../../api.js';
import { Badge, Card, Empty, ErrorBox, PageHeader, Spinner, StatCard, StatusBadge } from '../../components/ui.jsx';

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setData(null);
    api.get(`/analytics/summary?days=${days}`)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [days]);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="How your loyalty program is performing."
        action={
          <div className="seg" role="group" aria-label="Period">
            {[7, 30, 90].map((d) => (
              <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} days</button>
            ))}
          </div>
        }
      />
      <ErrorBox>{error}</ErrorBox>
      {!data ? <Spinner /> : (
        <div className="grid">
          <div className="grid grid-4">
            <StatCard icon={Users} label="Customers" value={num(data.customers.total)} sub={`${num(data.customers.new)} new in ${days} days`} />
            <StatCard icon={ShoppingBag} label={`Sales (${days} days)`} value={money(data.sales.periodTotal)} sub={`All time: ${money(data.sales.total)}`} />
            <StatCard icon={Coins} label="Points outstanding" value={num(data.points.outstanding)} sub={`${num(data.points.issued)} issued · ${num(data.points.redeemed)} redeemed`} />
            <StatCard icon={Gift} label="Redemptions" value={num(data.points.redemptions)} sub={`${num(data.sales.purchases)} purchases in total`} />
          </div>

          <Card title={`Sales per day, last ${days} days`}>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.salesByDay} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3244E7" stopOpacity={0.75} />
                      <stop offset="95%" stopColor="#3244E7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(50,68,231,0.18)" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} stroke="#8f98d6" fontSize={12} tickLine={false} minTickGap={24} />
                  <YAxis stroke="#8f98d6" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                  <Tooltip
                    contentStyle={{ background: '#070C3C', border: '1px solid #3244E7', borderRadius: 10, color: '#e8ebff' }}
                    labelStyle={{ color: '#8f98d6' }}
                    formatter={(v) => [money(v), 'Sales']}
                  />
                  <Area type="monotone" dataKey="sales" stroke="#6f82ff" strokeWidth={2} fill="url(#salesFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-2">
            <Card title="Top customers">
              {data.topCustomers.length === 0 ? <Empty>No purchases yet.</Empty> : (
                <table>
                  <thead><tr><th>Customer</th><th className="num">Purchases</th><th className="num">Spent</th></tr></thead>
                  <tbody>
                    {data.topCustomers.map((c) => (
                      <tr key={c.customerId}><td><strong>{c.name}</strong></td><td className="num">{num(c.purchases)}</td><td className="num">{money(c.spent)}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
            <Card title="Most redeemed rewards">
              {data.topRewards.length === 0 ? <Empty>No redemptions yet.</Empty> : (
                <table>
                  <thead><tr><th>Reward</th><th className="num">Redeemed</th><th className="num">Points</th></tr></thead>
                  <tbody>
                    {data.topRewards.map((r) => (
                      <tr key={r.rewardId}><td><strong>{r.name}</strong></td><td className="num">{num(r.redemptions)}</td><td className="num">{num(r.pointsSpent)}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>

          <Card title="WhatsApp messages">
            {Object.keys(data.messages).length === 0 ? <Empty>No messages yet.</Empty> : (
              <div className="row" style={{ gap: 18 }}>
                {Object.entries(data.messages).map(([status, n]) => (
                  <div key={status} className="row" style={{ gap: 8 }}><StatusBadge status={status} /><strong>{num(n)}</strong></div>
                ))}
                <Badge tone="gray">Skipped = no consent or plan does not include messaging</Badge>
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
