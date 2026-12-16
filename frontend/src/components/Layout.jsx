import { NavLink, Outlet } from 'react-router-dom';
import { Gift, Gauge, LayoutDashboard, LogOut, MessageSquare, ScanLine, ShieldCheck, Star, Users, UserCog, CreditCard, Building2, Receipt } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { Badge } from './ui.jsx';

// Which menu items each role sees
const NAV = {
  admin: [
    { to: '/admin', label: 'Overview', icon: Gauge, end: true },
    { to: '/admin/businesses', label: 'Businesses', icon: Building2 },
    { to: '/admin/subscriptions', label: 'Subscriptions', icon: Receipt },
  ],
  owner: [
    { to: '/pos', label: 'Cashier POS', icon: ScanLine },
    { to: '/customers', label: 'Customers', icon: Users },
  ],
  cashier: [
    { to: '/pos', label: 'Cashier POS', icon: ScanLine },
    { to: '/customers', label: 'Customers', icon: Users },
  ],
  customer: [{ to: '/portal', label: 'My Points', icon: Star }],
};
// icons kept for the pages added in the next part
export const _icons = { Gift, LayoutDashboard, MessageSquare, ShieldCheck, UserCog, CreditCard };

export default function Layout() {
  const { user, business, logout } = useAuth();
  const items = NAV[user.role] || [];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Star size={18} color="#fff" />
          </div>
          <span>
            Loyalty<em>360</em>
          </span>
        </div>
        <nav className="nav">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="me">
          <div className="me-name">{business?.name || 'Platform Admin'}</div>
          <div className="me-row">
            <Badge tone="blue">{user.role}</Badge>
            {business && <Badge tone={business.plan === 'pro' ? 'green' : 'gray'}>{business.plan} plan</Badge>}
          </div>
          <button className="btn btn-ghost btn-small" onClick={logout}>
            <LogOut size={15} /> Log out
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
