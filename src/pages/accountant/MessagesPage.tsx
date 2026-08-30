import React, { useEffect, useState } from 'react';
import { accountantApi } from '../../api/accountant';
import { toast } from 'react-toastify';
import { Send } from 'lucide-react';
import type { MedicalCenter, Radiologist } from '../../types';
import Button from '../../components/common/Button';

/** Lets the accountant send a direct in-app notification to a specific center admin or radiologist, picked from a combined recipient list. */
export default function MessagesPage() {
  const [centers, setCenters]   = useState<MedicalCenter[]>([]);
  const [rads, setRads]         = useState<Radiologist[]>([]);
  const [targetId, setTargetId] = useState('');
  const [title, setTitle]       = useState('');
  const [message, setMessage]   = useState('');
  const [sending, setSending]   = useState(false);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    Promise.all([accountantApi.listCenters(), accountantApi.listRadiologists()])
      .then(([c, r]) => { setCenters(c); setRads(r); })
      .catch(() => toast.error('Failed to load recipients'))
      .finally(() => setLoading(false));
  }, []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId || !title.trim() || !message.trim()) { toast.error('All fields required'); return; }
    setSending(true);
    try {
      await accountantApi.sendMessage(targetId, title, message);
      toast.success('Message sent');
      setTargetId(''); setTitle(''); setMessage('');
    } catch { toast.error('Failed to send'); }
    finally { setSending(false); }
  };

  const allUsers = [
    ...centers.map(c => ({ id: c.adminId, label: `${c.name} (Center)`, group: 'Medical Centers' })),
    ...rads.map(r => ({ id: r.user?.id, label: `Dr. ${r.user?.firstName} ${r.user?.lastName}`, group: 'Radiologists' })),
  ];

  return (
    <div className="max-w-xl">
      <div className="bg-slate-100 rounded-2xl shadow-sm border border-slate-100 p-6">
        <h2 className="font-semibold text-slate-800 mb-5">Send Message</h2>
        <form onSubmit={send} className="space-y-4">
          <div>
            <label htmlFor="message-recipient" className="block text-xs font-medium text-slate-600 mb-1">Recipient *</label>
            <select id="message-recipient" value={targetId} onChange={e => setTargetId(e.target.value)} required
              disabled={loading}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-300 disabled:opacity-50">
              <option value="">{loading ? 'Loading recipients…' : 'Select recipient…'}</option>
              {['Medical Centers', 'Radiologists'].map(group => (
                <optgroup key={group} label={group}>
                  {allUsers.filter(u => u.group === group).map(u => (
                    <option key={u.id} value={u.id}>{u.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="message-subject" className="block text-xs font-medium text-slate-600 mb-1">Subject *</label>
            <input id="message-subject" value={title} onChange={e => setTitle(e.target.value)} required
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
              placeholder="e.g. Payment notification" />
          </div>
          <div>
            <label htmlFor="message-body" className="block text-xs font-medium text-slate-600 mb-1">Message *</label>
            <textarea id="message-body" value={message} onChange={e => setMessage(e.target.value)} required rows={5}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-300 resize-none"
              placeholder="Write your message here…" />
          </div>
          <Button type="submit" variant="success" disabled={sending}
            className="gap-2 w-full py-2.5">
            <Send size={15} /> {sending ? 'Sending…' : 'Send Message'}
          </Button>
        </form>
      </div>

      <p className="text-xs text-slate-400 mt-3">Messages are delivered as in-app notifications and appear in the recipient's notification centre.</p>
    </div>
  );
}
