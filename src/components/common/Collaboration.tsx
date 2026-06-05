import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Wifi, WifiOff, Users, AlertCircle, MessageSquare, LogIn } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useCollaboration } from '../../hooks/useCollaboration';
import { format } from 'date-fns';

const Collaboration: React.FC = () => {
  const { user } = useAuth();
  const [consultationId, setConsultationId] = useState('');
  const [activeConsultationId, setActiveConsultationId] = useState<string | undefined>();
  const [inputId, setInputId] = useState('');
  const [messageText, setMessageText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { connected, messages, consultationUpdate, error, sendMessage, leaveConsultation } =
    useCollaboration({ consultationId: activeConsultationId });

  // Scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleJoin = () => {
    const id = inputId.trim();
    if (!id) return;
    if (activeConsultationId) leaveConsultation(activeConsultationId);
    setConsultationId(id);
    setActiveConsultationId(id);
  };

  const handleLeave = () => {
    if (activeConsultationId) leaveConsultation(activeConsultationId);
    setActiveConsultationId(undefined);
    setConsultationId('');
    setInputId('');
  };

  const handleSend = () => {
    const text = messageText.trim();
    if (!text || !activeConsultationId) return;
    sendMessage(text);
    setMessageText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-secondary-900">Collaboration</h1>
          <p className="mt-1 text-secondary-500">Real-time case consultation and peer review</p>
        </div>
        <div className={cn(
          'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium',
          connected ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'
        )}>
          {connected ? <Wifi size={16} /> : <WifiOff size={16} />}
          {connected ? 'Connected' : 'Disconnected'}
        </div>
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-3 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            <AlertCircle size={16} className="shrink-0" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Consultation Update Banner */}
      <AnimatePresence>
        {consultationUpdate && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-3 rounded-2xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700"
          >
            <Users size={16} className="shrink-0" />
            Consultation updated: {consultationUpdate.status ?? 'status changed'}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar — join a room */}
        <div className="lg:col-span-1 space-y-4">
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-secondary-700 mb-3 flex items-center gap-2">
              <Users size={16} />
              Join Consultation
            </h2>
            <input
              type="text"
              placeholder="Consultation ID"
              value={inputId}
              onChange={(e) => setInputId(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
              className="w-full px-3 py-2 text-sm border border-secondary-200 rounded-xl mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {!activeConsultationId ? (
              <button
                onClick={handleJoin}
                disabled={!inputId.trim() || !connected}
                className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <LogIn size={15} />
                Join Room
              </button>
            ) : (
              <div className="space-y-2">
                <div className="rounded-xl bg-green-50 border border-green-200 px-3 py-2 text-xs text-green-700 font-medium truncate">
                  Room: {activeConsultationId}
                </div>
                <button
                  onClick={handleLeave}
                  className="btn-secondary w-full text-sm"
                >
                  Leave Room
                </button>
              </div>
            )}
          </div>

          <div className="card p-5">
            <h2 className="text-sm font-semibold text-secondary-700 mb-2">Your Profile</h2>
            <p className="text-sm text-secondary-900 font-medium">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-xs text-secondary-500">{user?.email}</p>
            <span className="mt-2 inline-block px-2 py-0.5 rounded-lg bg-blue-50 text-blue-600 text-xs font-medium capitalize">
              {user?.role?.toLowerCase().replace('_', ' ')}
            </span>
          </div>
        </div>

        {/* Main chat panel */}
        <div className="lg:col-span-3 card flex flex-col" style={{ height: '560px' }}>
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {!activeConsultationId ? (
              <div className="flex flex-col items-center justify-center h-full text-secondary-400">
                <MessageSquare size={48} className="mb-3 opacity-40" />
                <p className="text-sm">Join a consultation room to start collaborating</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-secondary-400">
                <MessageSquare size={48} className="mb-3 opacity-40" />
                <p className="text-sm">No messages yet. Say something!</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isOwn = msg.userId === user?.id;
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn('flex', isOwn ? 'justify-end' : 'justify-start')}
                  >
                    <div className={cn('max-w-[72%] space-y-1', isOwn ? 'items-end' : 'items-start')}>
                      <p className={cn('text-xs text-secondary-500', isOwn ? 'text-right' : 'text-left')}>
                        {msg.userName}
                      </p>
                      <div className={cn(
                        'rounded-2xl px-4 py-2 text-sm',
                        isOwn
                          ? 'bg-blue-600 text-white rounded-tr-sm'
                          : 'bg-secondary-100 text-secondary-900 rounded-tl-sm'
                      )}>
                        {msg.content}
                      </div>
                      <p className={cn('text-xs text-secondary-400', isOwn ? 'text-right' : 'text-left')}>
                        {format(new Date(msg.createdAt), 'HH:mm')}
                      </p>
                    </div>
                  </motion.div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-secondary-100 p-4">
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                placeholder={activeConsultationId ? 'Type a message…' : 'Join a room to send messages'}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={!activeConsultationId || !connected}
                className="flex-1 resize-none px-3 py-2 text-sm border border-secondary-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleSend}
                disabled={!messageText.trim() || !activeConsultationId || !connected}
                className="p-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-colors"
                aria-label="Send message"
              >
                <Send size={18} />
              </button>
            </div>
            <p className="text-xs text-secondary-400 mt-1">Enter to send · Shift+Enter for new line</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default Collaboration;
