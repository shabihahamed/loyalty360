import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Button({ variant = 'primary', busy = false, className = '', children, ...props }) {
  return (
    <button {...props} className={`btn btn-${variant} ${className}`} disabled={busy || props.disabled}>
      {busy ? 'Please wait...' : children}
    </button>
  );
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || action) && (
      <header className="card-head">
        <h3>{title}</h3>
        {action}
      </header>
    )}
    {children}
  </section>
);

export const Badge = ({ tone = 'blue', children }) => <span className={`badge badge-${tone}`}>{children}</span>;

export const StatCard = ({ icon: Icon, label, value, sub }) => (
  <div className="stat">
    {Icon && (
      <div className="stat-icon">
        <Icon size={20} />
      </div>
    )}
    <div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  </div>
);

export const PageHeader = ({ title, subtitle, action }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const Spinner = ({ label = 'Loading...' }) => <div className="spinner">{label}</div>;
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const ErrorBox = ({ children }) => (children ? <div className="alert alert-error" role="alert">{children}</div> : null);

export function Modal({ title, onClose, children, width = 480 }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

// Shows what happened to the WhatsApp message after a purchase / redemption / new customer
export function NotificationNote({ notification }) {
  if (!notification) return null;
  const { status, provider, skippedReason, error } = notification;
  if (status === 'skipped') return <span className="note note-muted">Message not sent: {skippedReason}</span>;
  if (status === 'failed') return <span className="note note-warn">Message failed: {error}</span>;
  if (provider === 'console') return <span className="note note-muted">Message logged only (messaging provider is "console")</span>;
  return <span className="note note-ok">WhatsApp message {status}</span>;
}

const STATUS_TONE = { sent: 'blue', delivered: 'green', read: 'green', failed: 'red', skipped: 'gray', queued: 'yellow', active: 'green', trialing: 'green', canceled: 'red', incomplete: 'yellow', past_due: 'red' };
export const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || 'gray'}>{status}</Badge>;

export const Progress = ({ value, max }) => {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-bar" style={{ width: `${pct}%` }} />
    </div>
  );
};
