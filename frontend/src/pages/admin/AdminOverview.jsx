
import { useEffect, useState } from 'react';
import { Building2, CreditCard, ShoppingBag, Users } from 'lucide-react';
import { api, money, num, usd } from '../../api.js';
import {
  Card,
  Empty,
  ErrorBox,
  PageHeader,
  Spinner,
  StatCard,
  StatusBadge,
} from '../../components/ui.jsx';

export default function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recentError, setRecentError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadOverview() {
      setLoading(true);
      setError('');
      setRecentError('');

      const [statsResult, businessesResult] = await Promise.allSettled([
        api.get('/admin/stats'),
        api.get('/admin/businesses?limit=5'),
      ]);

      if (cancelled) return;

      if (statsResult.status === 'fulfilled') {
        setStats(statsResult.value);
      } else {
        setError(statsResult.reason?.message || 'Could not load platform statistics.');
      }

      if (businessesResult.status === 'fulfilled') {
        setRecent(businessesResult.value.businesses || []);
      } else {
        setRecentError(
          businessesResult.reason?.message || 'Could not load recent businesses.'
        );
      }

      setLoading(false);
    }

    loadOverview();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHeader
        title="Platform overview"
        subtitle="All businesses on Loyalty360."
      />

      {loading ? (
        <Spinner />
      ) : (
        <>
          <ErrorBox>{error}</ErrorBox>

          {!stats ? (
            <Empty>Platform statistics are unavailable.</Empty>
          ) : (
            <div className="grid">
              <div className="grid grid-4">
                <StatCard
                  icon={Building2}
                  label="Businesses"
                  value={num(stats.businesses.total)}
                  sub={`${num(stats.businesses.active)} active | ${num(stats.businesses.inactive)} inactive`}
                />

                <StatCard
                  icon={CreditCard}
                  label="Pro subscribers"
                  value={num(stats.businesses.pro)}
                  sub={`${num(stats.businesses.free)} on the free plan`}
                />

                <StatCard
                  icon={Users}
                  label="Customers"
                  value={num(stats.customers)}
                  sub="across all businesses"
                />

                <StatCard
                  icon={ShoppingBag}
                  label="Sales processed"
                  value={money(stats.purchases.sales)}
                  sub={`${num(stats.purchases.count)} purchases | ${num(stats.purchases.pointsIssued)} points`}
                />
              </div>

              <div className="grid grid-2">
                <Card title="Subscription revenue">
                  {stats.subscriptionRevenue.length === 0 ? (
                    <Empty>No payments yet.</Empty>
                  ) : (
                    stats.subscriptionRevenue.map((r) => (
                      <div
                        key={r.currency}
                        className="row-between"
                        style={{ padding: '8px 0' }}
                      >
                        <span className="muted">{r.payments} payment(s)</span>
                        <strong style={{ fontSize: 22 }}>
                          {usd(r.amountMinorUnits, r.currency)}
                        </strong>
                      </div>
                    ))
                  )}
                </Card>

                <Card title="Newest businesses">
                  {recentError ? (
                    <ErrorBox>{recentError}</ErrorBox>
                  ) : recent.length === 0 ? (
                    <Empty>No businesses yet.</Empty>
                  ) : (
                    <table>
                      <thead>
                        <tr>
                          <th>Business</th>
                          <th>Plan</th>
                          <th className="num">Customers</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recent.map((b) => (
                          <tr key={b.businessId}>
                            <td><strong>{b.name}</strong></td>
                            <td>
                              <StatusBadge
                                status={b.plan === 'pro' ? 'active' : 'skipped'}
                              />{' '}
                              {b.plan}
                            </td>
                            <td className="num">{num(b.customers)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
