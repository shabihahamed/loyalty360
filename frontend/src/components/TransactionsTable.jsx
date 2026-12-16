import { dateTime, money, num } from '../api.js';
import { Badge, Empty } from './ui.jsx';

const TONE = { purchase: 'green', redemption: 'yellow', adjustment: 'gray' };

export default function TransactionsTable({ transactions }) {
  if (!transactions?.length) return <Empty>No activity yet.</Empty>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>When</th><th>Type</th><th className="num">Spent</th><th className="num">Points</th></tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t._id}>
              <td>{dateTime(t.createdAt)}</td>
              <td><Badge tone={TONE[t.type]}>{t.type}</Badge>{t.note && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{t.note}</div>}</td>
              <td className="num">{t.amount ? money(t.amount) : '-'}</td>
              <td className={`num ${t.points >= 0 ? 'pos' : 'neg'}`}>{t.points >= 0 ? '+' : ''}{num(t.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
