import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { homePath, useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import Pos from './pages/pos/Pos.jsx';
import Customers from './pages/pos/Customers.jsx';
import ComingSoon from './pages/ComingSoon.jsx';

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

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<RequireAuth />}>
        <Route path="/pos" element={<Role allow={['owner', 'cashier']}><Pos /></Role>} />
        <Route path="/customers" element={<Role allow={['owner', 'cashier']}><Customers /></Role>} />
        <Route path="/admin" element={<Role allow={['admin']}><ComingSoon title="Platform overview" /></Role>} />
        <Route path="/portal" element={<Role allow={['customer']}><ComingSoon title="My points" /></Role>} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
