// Shared badge-class mappings for the Support System pages — reuses the
// existing global badge-success/warning/error/info classes from index.css.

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

export const ticketPriorityBadge = (priority: string) => {
  switch (priority) {
    case 'URGENT': return 'badge-error';
    case 'HIGH': return 'badge-warning';
    case 'NORMAL': return 'badge-info';
    case 'LOW': return 'badge-success';
    default: return 'badge-info';
  }
};

export const slaStatusBadge = (status: string) => {
  switch (status) {
    case 'OVERDUE': return 'badge-error';
    case 'AT_RISK': return 'badge-warning';
    case 'ON_TRACK': return 'badge-success';
    default: return 'badge-info';
  }
};

export const alertSeverityBadge = (severity: string) => {
  switch (severity) {
    case 'CRITICAL': return 'badge-error';
    case 'WARNING': return 'badge-warning';
    case 'INFO': return 'badge-info';
    default: return 'badge-info';
  }
};

export const agentStatusBadge = (status: string | null) => {
  switch (status) {
    case 'ONLINE': return 'badge-success';
    case 'DEGRADED': return 'badge-warning';
    case 'OFFLINE': return 'badge-error';
    default: return 'badge-info';
  }
};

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
