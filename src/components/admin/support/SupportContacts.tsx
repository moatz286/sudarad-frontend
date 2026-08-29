import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Phone, MessageCircle, Pencil, X } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { SupportContact } from '../../../api/support';
import Button from '../../common/Button';

/** Admin CRUD for each medical center's support contact info (WhatsApp/phone, preferred channel, language) — used by support staff to know how to reach a center. */
const SupportContacts: React.FC = () => {
  const { t } = useTranslation('support');
  const [contacts, setContacts] = useState<SupportContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<SupportContact | null>(null);

  const load = () => {
    setLoading(true);
    supportApi.listContacts().then(setContacts).finally(() => setLoading(false));
  };

  // Mount-only fetch — skips load()'s setLoading(true) since `loading`
  // already starts true; load() stays as the reusable post-save refresh.
  useEffect(() => {
    supportApi.listContacts().then(setContacts).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (!editing) return;
    await supportApi.upsertContact(editing.centerId, editing);
    setEditing(null);
    load();
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <h1 className="text-xl font-semibold text-secondary-900">{t('supportContacts.title')}</h1>

      <div className="card overflow-hidden">
        <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm">
          <thead><tr className="table-header">
            <th className="px-4 py-3 text-start">{t('supportContacts.table.center')}</th>
            <th className="px-4 py-3 text-start">{t('supportContacts.table.whatsapp')}</th>
            <th className="px-4 py-3 text-start">{t('supportContacts.table.phone')}</th>
            <th className="px-4 py-3 text-start">{t('supportContacts.table.preferred')}</th>
            <th className="px-4 py-3 text-start">{t('supportContacts.table.language')}</th>
            <th className="px-4 py-3 text-start">{t('supportContacts.table.actions')}</th>
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="px-4 py-8 text-center text-secondary-500">{t('helpCenter.loading')}</td></tr>}
            {!loading && contacts.map((c) => (
              <tr key={c.centerId} className="table-row">
                <td className="px-4 py-3 text-secondary-200">{c.center?.name ?? c.centerId}</td>
                <td className="px-4 py-3">
                  {c.whatsappNumber ? (
                    <a href={`https://wa.me/${c.whatsappNumber}`} target="_blank" rel="noreferrer" className="text-emerald-400 flex items-center gap-1 hover:underline">
                      <MessageCircle size={14} /> {c.whatsappNumber}
                    </a>
                  ) : '—'}
                </td>
                <td className="px-4 py-3">
                  {c.primaryPhone ? (
                    <a href={`tel:${c.primaryPhone}`} className="text-blue-400 flex items-center gap-1 hover:underline">
                      <Phone size={14} /> {c.primaryPhone}
                    </a>
                  ) : '—'}
                </td>
                <td className="px-4 py-3 text-secondary-400">{t(`supportContacts.preferredChannels.${c.preferredChannel}`)}</td>
                <td className="px-4 py-3 text-secondary-400">{t(`supportContacts.languages.${c.language}`)}</td>
                <td className="px-4 py-3">
                  <Button variant="secondary" onClick={() => setEditing(c)} className="flex items-center gap-1 text-xs py-1.5"><Pencil size={12} /> {t('common:actions.edit')}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        <div className="divide-y divide-secondary-800 sm:hidden">
          {loading && <div className="px-4 py-8 text-center text-secondary-500">{t('helpCenter.loading')}</div>}
          {!loading && contacts.map((c) => (
            <div key={c.centerId} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="truncate font-medium text-secondary-200">{c.center?.name ?? c.centerId}</p>
                <Button variant="secondary" onClick={() => setEditing(c)} className="shrink-0 flex items-center gap-1 text-xs py-1.5"><Pencil size={12} /> {t('common:actions.edit')}</Button>
              </div>
              <div className="flex flex-col gap-1 text-sm">
                {c.whatsappNumber ? (
                  <a href={`https://wa.me/${c.whatsappNumber}`} target="_blank" rel="noreferrer" className="text-emerald-400 flex items-center gap-1 hover:underline">
                    <MessageCircle size={14} /> {c.whatsappNumber}
                  </a>
                ) : null}
                {c.primaryPhone ? (
                  <a href={`tel:${c.primaryPhone}`} className="text-blue-400 flex items-center gap-1 hover:underline">
                    <Phone size={14} /> {c.primaryPhone}
                  </a>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary-500">
                <span>{t('supportContacts.preferredLabel', { value: t(`supportContacts.preferredChannels.${c.preferredChannel}`) })}</span>
                <span>{t('supportContacts.languageLabel', { value: t(`supportContacts.languages.${c.language}`) })}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-md p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-secondary-100">{editing.center?.name ?? t('supportContacts.editContactTitle')}</h2>
              <Button variant="link" onClick={() => setEditing(null)} aria-label={t('common:actions.close')}><X size={18} className="text-secondary-500" /></Button>
            </div>
            <input placeholder={t('supportContacts.fields.whatsappNumber')} value={editing.whatsappNumber ?? ''} onChange={(e) => setEditing({ ...editing, whatsappNumber: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
            <input placeholder={t('supportContacts.fields.primaryPhone')} value={editing.primaryPhone ?? ''} onChange={(e) => setEditing({ ...editing, primaryPhone: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
            <input placeholder={t('supportContacts.fields.secondaryPhone')} value={editing.secondaryPhone ?? ''} onChange={(e) => setEditing({ ...editing, secondaryPhone: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" />
            <select value={editing.preferredChannel} onChange={(e) => setEditing({ ...editing, preferredChannel: e.target.value as 'WHATSAPP' | 'PHONE' | 'EMAIL' })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm">
              <option value="WHATSAPP">{t('supportContacts.preferredChannels.WHATSAPP')}</option>
              <option value="PHONE">{t('supportContacts.preferredChannels.PHONE')}</option>
              <option value="EMAIL">{t('supportContacts.preferredChannels.EMAIL')}</option>
            </select>
            <select value={editing.language} onChange={(e) => setEditing({ ...editing, language: e.target.value as 'AR' | 'EN' })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm">
              <option value="AR">{t('supportContacts.languages.AR')}</option>
              <option value="EN">{t('supportContacts.languages.EN')}</option>
            </select>
            <textarea placeholder={t('supportContacts.fields.notes')} value={editing.notes ?? ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-secondary-900 text-sm" rows={2} />
            <Button variant="primary" onClick={save} className="w-full">{t('common:actions.save')}</Button>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default SupportContacts;
