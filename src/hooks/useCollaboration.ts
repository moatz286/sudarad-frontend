import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import api from '../api/axios';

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
        const raw: { text: string; sentAt: string; senderId: string }[] = res.data ?? [];
        const history: CollaborationMessage[] = raw.map((m) => ({
          consultationId,
          message: { text: m.text, sentAt: m.sentAt },
          senderId: m.senderId,
        }));
        setMessages(history);
      })
      .catch(() => { /* history unavailable — start fresh */ });
  }, [consultationId]);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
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
