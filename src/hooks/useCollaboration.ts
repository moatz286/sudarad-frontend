import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import api, { getAccessToken } from '../api/axios';

export interface CollaborationMessage {
  // shape the backend actually emits on newMessage
  consultationId: string;
  message: { text: string; sentAt: string };
  senderId: string;      // radiologist ID
  senderUserId?: string; // user ID (gateway only)
}

export interface ConsultationUpdate {
  consultationId: string;
  status?: string;
  [key: string]: unknown;
}

interface UseCollaborationOptions {
  consultationId?: string;
}

interface UseCollaborationReturn {
  connected: boolean;
  messages: CollaborationMessage[];
  consultationUpdate: ConsultationUpdate | null;
  error: string | null;
  sendMessage: (content: string) => void;
  joinConsultation: (id: string) => void;
  leaveConsultation: (id: string) => void;
}

/**
 * Manages a Socket.IO connection to the `/collaboration` namespace for a live
 * doctor-consult chat, plus the one-time REST fetch of prior chat history so
 * messages survive a page refresh (the socket itself only carries new
 * messages, not backlog).
 *
 * Connects with `transports: ['polling']` only — Cloud Run's load balancer
 * doesn't support the WebSocket upgrade handshake, so long-polling is used
 * instead of the socket.io default (websocket-first with polling fallback).
 * The socket is authenticated via the in-memory access token (see
 * `api/axios.ts`) at connect time; if there's no token, the hook simply
 * doesn't connect. Reconnection is
 * capped at 4 attempts, 3s apart, before giving up silently.
 *
 * When `consultationId` changes (or on unmount), the previous socket is torn
 * down — the effect emits `leaveConsultation` and disconnects — and a new
 * connection/join cycle begins for the new id.
 *
 * @param options.consultationId - The consultation room to join; omit to hold
 * a connection without joining any room yet.
 * @returns connection state, accumulated `messages`, the latest
 * `consultationUpdate` broadcast, any `error`, and `sendMessage`/
 * `joinConsultation`/`leaveConsultation` emitters (all no-ops if the socket
 * isn't connected).
 */
export const useCollaboration = ({
  consultationId,
}: UseCollaborationOptions = {}): UseCollaborationReturn => {
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<CollaborationMessage[]>([]);
  const [consultationUpdate, setConsultationUpdate] = useState<ConsultationUpdate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);

  // Load chat history on mount so messages survive a page refresh
  useEffect(() => {
    if (!consultationId) return;
    api.get(`/collaboration/consultations/${consultationId}/messages`)
      .then(res => {
        // The backend stores each message as { text, sentAt, radiologistId, userId }
        // (live broadcasts instead use senderId / senderUserId), so map both
        // spellings — otherwise no history message can be attributed to anyone.
        const raw: { text: string; sentAt: string; radiologistId?: string; userId?: string; senderId?: string }[] =
          Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        const history: CollaborationMessage[] = raw.map((m) => ({
          consultationId,
          message: { text: m.text, sentAt: m.sentAt },
          senderId: m.radiologistId ?? m.senderId ?? '',
          senderUserId: m.userId,
        }));
        setMessages(history);
      })
      .catch(() => { /* history unavailable — start fresh */ });
  }, [consultationId]);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    const serverUrl = ((import.meta.env.VITE_API_URL as string) ?? '').replace(/\/api\/v1\/?$/, '');

    const socket = io(`${serverUrl}/collaboration`, {
      auth: { token },
      // Use polling only — Cloud Run refuses the WebSocket upgrade step
      transports: ['polling'],
      reconnectionAttempts: 4,
      reconnectionDelay: 3000,
    });

    socketRef.current = socket;

    socket.on('connected', () => {
      setConnected(true);
      setError(null);
      if (consultationId) {
        socket.emit('joinConsultation', { consultationId });
      }
    });

    socket.on('newMessage', (msg: CollaborationMessage) => {
      setMessages((prev) => [...prev, msg]);
    });

    socket.on('consultationUpdated', (data: ConsultationUpdate) => {
      setConsultationUpdate(data);
    });

    socket.on('error', (err: unknown) => {
      const msg =
        typeof err === 'string'
          ? err
          : err instanceof Error
          ? err.message
          : (err as { message?: string } | undefined)?.message ?? 'Collaboration error';
      setError(msg);
    });

    socket.on('connect_error', (err) => {
      setError(err.message);
      setConnected(false);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    return () => {
      if (consultationId) {
        socket.emit('leaveConsultation', { consultationId });
      }
      socket.disconnect();
      socketRef.current = null;
    };
  }, [consultationId]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!socketRef.current?.connected || !consultationId) return;
      // Backend gateway expects the field named 'message', not 'content'
      socketRef.current.emit('sendMessage', { consultationId, message: content });
    },
    [consultationId],
  );

  const joinConsultation = useCallback((id: string) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('joinConsultation', { consultationId: id });
  }, []);

  const leaveConsultation = useCallback((id: string) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('leaveConsultation', { consultationId: id });
  }, []);

  return { connected, messages, consultationUpdate, error, sendMessage, joinConsultation, leaveConsultation };
};
