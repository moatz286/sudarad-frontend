// src/api/support.ts
/**
 * Client for the internal support desk: tickets raised by centers/radiologists,
 * a knowledge base of help articles, on-site upload-agent health monitoring,
 * system alerts, and per-center support contact info. Used by both the
 * end-user-facing support UI and the accountant/admin support dashboards.
 */
import api from './axios';

export type TicketCategory =
  | 'UPLOAD' | 'SCANNER_AGENT' | 'DICOM_VIEWER' | 'ACCOUNT' | 'REPORT'
  | 'BILLING' | 'ONBOARDING' | 'TRAINING' | 'TECHNICAL' | 'OTHER';
export type TicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_CENTER' | 'RESOLVED' | 'CLOSED';
export type SlaStatus = 'OVERDUE' | 'AT_RISK' | 'ON_TRACK';

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderRole: string;
  message: string;
  attachments: string[];
  isInternal: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface TicketDeviceInfo {
  userAgent?: string;
  [key: string]: unknown;
}

export interface AgentQueueStatus {
  pending: number;
  uploading: number;
  done: number;
  failed: number;
}

export interface SupportStats {
  tickets: { open: number; inProgress: number; slaBreached: number; [key: string]: number };
  slaComplianceRate: number;
  avgResponseTimeHours: number;
  ticketsTrend: { date: string; count: number }[];
  topCategories: { category: string; count: number }[];
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  centerId?: string | null;
  center?: { id: string; name: string } | null;
  userId: string;
  user?: { id: string; firstName: string; lastName: string; role: string; email: string };
  assignedToId?: string | null;
  assignedTo?: { id: string; firstName: string; lastName: string } | null;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  title: string;
  description: string;
  deviceInfo?: TicketDeviceInfo | null;
  appLogs?: string | null;
  attachments: string[];
  resolution?: string | null;
  rootCause?: string | null;
  preventionAction?: string | null;
  firstResponseAt?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  slaBreached: boolean;
  slaStatus: SlaStatus;
  responseDeadline: string;
  resolutionDeadline: string;
  messages: TicketMessage[];
  latestMessage?: TicketMessage | null;
  createdAt: string;
  updatedAt: string;
}

export interface KbArticle {
  id: string;
  slug: string;
  title: string;
  titleAr?: string | null;
  content: string;
  contentAr?: string | null;
  category: string;
  tags: string[];
  helpful: number;
  notHelpful: number;
  viewCount: number;
  published: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentHealthLog {
  id: string;
  centerId: string;
  agentVersion: string;
  status: 'ONLINE' | 'OFFLINE' | 'DEGRADED';
  methods: Record<string, unknown>;
  queue: AgentQueueStatus;
  unlinked: number;
  lastUploadAt?: string | null;
  checkedAt: string;
}

export interface SystemAlert {
  id: string;
  type: string;
  centerId?: string | null;
  center?: { id: string; name: string } | null;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  acknowledged: boolean;
  acknowledgedById?: string | null;
  acknowledgedAt?: string | null;
  createdAt: string;
}

export interface SupportContact {
  id?: string;
  centerId: string;
  center?: { id: string; name: string };
  whatsappNumber?: string | null;
  primaryPhone?: string | null;
  secondaryPhone?: string | null;
  preferredChannel: 'WHATSAPP' | 'PHONE' | 'EMAIL';
  timezone: string;
  language: 'AR' | 'EN';
  notes?: string | null;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

/** Unwraps the backend's `{ data: T }` envelope when present, otherwise returns the payload as-is. */
const extractData = <T,>(response: { data: { data?: T } | T }): T => {
  const payload = response.data as { data?: T } | T;
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data?: T }).data as T;
  }
  return payload as T;
};

// ==================== Tickets ====================

/** Raises a new support ticket. `deviceInfo`/`appLogs` let the frontend attach diagnostic context automatically. */
export const createTicket = async (dto: {
  category: TicketCategory; priority?: TicketPriority; title: string; description: string;
  deviceInfo?: TicketDeviceInfo; appLogs?: string; attachments?: string[];
}): Promise<SupportTicket> => {
  const response = await api.post('/support/tickets', dto);
  return extractData<SupportTicket>(response);
};

export const listTickets = async (params: {
  status?: TicketStatus; priority?: TicketPriority; category?: string; centerId?: string;
  assignedTo?: string; search?: string; page?: number; limit?: number; dateFrom?: string; dateTo?: string;
} = {}): Promise<PaginatedResult<SupportTicket>> => {
  const response = await api.get('/support/tickets', { params });
  return response.data as PaginatedResult<SupportTicket>;
};

export const getTicket = async (id: string): Promise<SupportTicket> => {
  const response = await api.get(`/support/tickets/${id}`);
  return extractData<SupportTicket>(response);
};

/** Updates a ticket's triage state and, when closing it out, its resolution/root-cause/prevention notes. */
export const updateTicket = async (id: string, dto: {
  status?: TicketStatus; priority?: TicketPriority; assignedTo?: string;
  resolution?: string; rootCause?: string; preventionAction?: string;
}): Promise<SupportTicket> => {
  const response = await api.patch(`/support/tickets/${id}`, dto);
  return extractData<SupportTicket>(response);
};

/** Posts a reply on a ticket's thread. `isInternal` marks it staff-only (hidden from the requester). */
export const addMessage = async (ticketId: string, dto: {
  message: string; attachments?: string[]; isInternal?: boolean;
}): Promise<TicketMessage> => {
  const response = await api.post(`/support/tickets/${ticketId}/messages`, dto);
  return extractData<TicketMessage>(response);
};

/** Fetches aggregate support metrics (open/in-progress counts, SLA compliance, response time, trend data) for the support dashboard. */
export const getStats = async (): Promise<SupportStats> => {
  const response = await api.get('/support/stats');
  return extractData<SupportStats>(response);
};

// ==================== Knowledge base ====================

export const listKbArticles = async (params: { category?: string; search?: string; published?: boolean } = {}): Promise<KbArticle[]> => {
  const response = await api.get('/support/kb', { params });
  return extractData<KbArticle[]>(response);
};

export const getKbArticle = async (slug: string): Promise<KbArticle> => {
  const response = await api.get(`/support/kb/${slug}`);
  return extractData<KbArticle>(response);
};

/** Records a reader's helpful/not-helpful vote on a KB article; anonymous, no auth check beyond being logged in. */
export const markArticleHelpful = async (slug: string, helpful: boolean): Promise<void> => {
  await api.post(`/support/kb/${slug}/helpful`, { helpful });
};

export const createKbArticle = async (dto: Partial<KbArticle>): Promise<KbArticle> => {
  const response = await api.post('/support/kb', dto);
  return extractData<KbArticle>(response);
};

export const updateKbArticle = async (id: string, dto: Partial<KbArticle>): Promise<KbArticle> => {
  const response = await api.patch(`/support/kb/${id}`, dto);
  return extractData<KbArticle>(response);
};

export const deleteKbArticle = async (id: string): Promise<void> => {
  await api.delete(`/support/kb/${id}`);
};

// ==================== Agent health ====================

/** Fetches the latest reported status of every center's on-site upload agent (online/offline/degraded, queue depth, unlinked files), for the ops monitoring dashboard. */
export const getAllCentersHealth = async (): Promise<Array<{
  centerId: string; centerName: string; status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | null;
  lastSeen: string | null; queue: AgentQueueStatus; unlinked: number;
}>> => {
  const response = await api.get('/support/agent-health');
  return extractData(response);
};

/** Fetches a single center's agent health history and computed uptime percentage. */
export const getCenterHealth = async (centerId: string): Promise<{ logs: AgentHealthLog[]; uptimePercentage: number }> => {
  const response = await api.get(`/support/agent-health/${centerId}`);
  return extractData(response);
};

// ==================== System alerts ====================

export const listAlerts = async (params: { severity?: string; type?: string; centerId?: string; acknowledged?: boolean } = {}): Promise<SystemAlert[]> => {
  const response = await api.get('/support/alerts', { params });
  return extractData<SystemAlert[]>(response);
};

/** Acknowledges a system alert (e.g. an agent offline for too long), recording who handled it and an optional note. */
export const acknowledgeAlert = async (id: string, note?: string): Promise<SystemAlert> => {
  const response = await api.patch(`/support/alerts/${id}/acknowledge`, { note });
  return extractData<SystemAlert>(response);
};

// ==================== Support contacts ====================

export const listContacts = async (): Promise<SupportContact[]> => {
  const response = await api.get('/support/contacts');
  return extractData<SupportContact[]>(response);
};

/** Creates or replaces a center's support contact info (WhatsApp/phone/preferred channel) — a PUT, so it's idempotent per center. */
export const upsertContact = async (centerId: string, dto: Partial<SupportContact>): Promise<SupportContact> => {
  const response = await api.put(`/support/contacts/${centerId}`, dto);
  return extractData<SupportContact>(response);
};
