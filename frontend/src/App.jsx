import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { homePath, useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import Pos from './pages/pos/Pos.jsx';
import Customers from './pages/pos/Customers.jsx';
import Dashboard from './pages/owner/Dashboard.jsx';
import Rewards from './pages/owner/Rewards.jsx';
import Staff from './pages/owner/Staff.jsx';
import Messages from './pages/owner/Messages.jsx';
import Billing from './pages/owner/Billing.jsx';
import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminBusinesses from './pages/admin/AdminBusinesses.jsx';
import AdminSubscriptions from './pages/admin/AdminSubscriptions.jsx';
import Portal from './pages/portal/Portal.jsx';

// Shows the layout only to logged-in users; everyone else is sent to /login
function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Layout />;
}

// Lets only the listed roles see a page; anyone else goes back to their own home page
function Role({ allow, children }) {
  const { user } = useAuth();
  return allow.includes(user.role) ? children : <Navigate to={homePath(user.role)} replace />;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  return <Navigate to={user ? homePath(user.role) : '/login'} replace />;
}

const OWNER = ['owner'];
const STAFF = ['owner', 'cashier'];

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<RequireAuth />}>
        <Route path="/dashboard" element={<Role allow={OWNER}><Dashboard /></Role>} />
        <Route path="/pos" element={<Role allow={STAFF}><Pos /></Role>} />
        <Route path="/customers" element={<Role allow={STAFF}><Customers /></Role>} />
        <Route path="/rewards" element={<Role allow={OWNER}><Rewards /></Role>} />
        <Route path="/messages" element={<Role allow={OWNER}><Messages /></Role>} />
        <Route path="/staff" element={<Role allow={OWNER}><Staff /></Role>} />
        <Route path="/billing" element={<Role allow={OWNER}><Billing /></Role>} />
        <Route path="/admin" element={<Role allow={['admin']}><AdminOverview /></Role>} />
        <Route path="/admin/businesses" element={<Role allow={['admin']}><AdminBusinesses /></Role>} />
        <Route path="/admin/subscriptions" element={<Role allow={['admin']}><AdminSubscriptions /></Role>} />
        <Route path="/portal" element={<Role allow={['customer']}><Portal /></Role>} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
