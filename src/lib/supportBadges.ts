// Shared badge-class mappings for the Support System pages — reuses the
// existing global badge-success/warning/error/info classes from index.css.

/** Maps a support ticket status to its badge CSS class. */
export const ticketStatusBadge = (status: string) => {
  switch (status) {
    case 'OPEN': return 'badge-info';
    case 'IN_PROGRESS': return 'badge-warning';
    case 'WAITING_FOR_CENTER': return 'badge-warning';
    case 'RESOLVED': return 'badge-success';
    case 'CLOSED': return 'badge-info';
    default: return 'badge-info';
  }
};

/** Maps a support ticket priority to its badge CSS class. */
export const ticketPriorityBadge = (priority: string) => {
  switch (priority) {
    case 'URGENT': return 'badge-error';
    case 'HIGH': return 'badge-warning';
    case 'NORMAL': return 'badge-info';
    case 'LOW': return 'badge-success';
    default: return 'badge-info';
  }
};

/** Maps a ticket's SLA status to its badge CSS class. */
export const slaStatusBadge = (status: string) => {
  switch (status) {
    case 'OVERDUE': return 'badge-error';
    case 'AT_RISK': return 'badge-warning';
    case 'ON_TRACK': return 'badge-success';
    default: return 'badge-info';
  }
};

/** Maps a system alert's severity to its badge CSS class. */
export const alertSeverityBadge = (severity: string) => {
  switch (severity) {
    case 'CRITICAL': return 'badge-error';
    case 'WARNING': return 'badge-warning';
    case 'INFO': return 'badge-info';
    default: return 'badge-info';
  }
};

/** Maps an upload agent's health status (or `null` if never seen) to its badge CSS class. */
export const agentStatusBadge = (status: string | null) => {
  switch (status) {
    case 'ONLINE': return 'badge-success';
    case 'DEGRADED': return 'badge-warning';
    case 'OFFLINE': return 'badge-error';
    default: return 'badge-info';
  }
};

/** Renders a relative "time ago" string (e.g. "5m ago", "3d ago") from an ISO date string; returns "never" for a missing date. */
export const timeAgo = (dateStr?: string | null): string => {
  if (!dateStr) return 'never';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};
