import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Upload, MessageCircle, Ticket as TicketIcon, Cpu, Monitor, User, FileText, CreditCard, GraduationCap, Wrench, HelpCircle } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { TicketCategory, TicketPriority } from '../../../api/support';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

/** Validation schema for the new-ticket form: requires a category/priority selection and a description of at least 20 characters so support has enough detail to triage. */
const schema = yup.object({
  category: yup.string().required(),
  priority: yup.string().required(),
  title: yup.string().required('Title is required').max(120),
  description: yup.string().required('Description is required').min(20, 'Please describe the issue in at least 20 characters'),
});

type FormData = yup.InferType<typeof schema>;

const CATEGORIES: { value: TicketCategory; labelKey: string; icon: React.ElementType }[] = [
  { value: 'UPLOAD', labelKey: 'newTicket.categories.UPLOAD', icon: Upload },
  { value: 'SCANNER_AGENT', labelKey: 'newTicket.categories.SCANNER_AGENT', icon: Cpu },
  { value: 'DICOM_VIEWER', labelKey: 'newTicket.categories.DICOM_VIEWER', icon: Monitor },
  { value: 'ACCOUNT', labelKey: 'newTicket.categories.ACCOUNT', icon: User },
  { value: 'REPORT', labelKey: 'newTicket.categories.REPORT', icon: FileText },
  { value: 'BILLING', labelKey: 'newTicket.categories.BILLING', icon: CreditCard },
  { value: 'TRAINING', labelKey: 'newTicket.categories.TRAINING', icon: GraduationCap },
  { value: 'OTHER', labelKey: 'newTicket.categories.OTHER', icon: HelpCircle },
];

const PRIORITIES: { value: TicketPriority; labelKey: string; hintKey: string }[] = [
  { value: 'LOW', labelKey: 'newTicket.priorities.LOW.label', hintKey: 'newTicket.priorities.LOW.hint' },
  { value: 'NORMAL', labelKey: 'newTicket.priorities.NORMAL.label', hintKey: 'newTicket.priorities.NORMAL.hint' },
  { value: 'HIGH', labelKey: 'newTicket.priorities.HIGH.label', hintKey: 'newTicket.priorities.HIGH.hint' },
  { value: 'URGENT', labelKey: 'newTicket.priorities.URGENT.label', hintKey: 'newTicket.priorities.URGENT.hint' },
];

/** Form for a center to raise a new support ticket, validated with `yup`/`react-hook-form`; shows the assigned ticket number on success. */
const NewTicketForm: React.FC = () => {
  const { t } = useTranslation('support');
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{ ticketNumber: string; id: string } | null>(null);
  const { control, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    resolver: yupResolver(schema),
    defaultValues: { category: 'OTHER', priority: 'NORMAL', title: '', description: '' },
  });
  const priority = watch('priority');

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const ticket = await supportApi.createTicket({
        category: data.category as TicketCategory,
        priority: data.priority as TicketPriority,
        title: data.title,
        description: data.description,
        deviceInfo: { userAgent: navigator.userAgent },
      });
      setCreated({ ticketNumber: ticket.ticketNumber, id: ticket.id });
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="max-w-md mx-auto card p-8 text-center space-y-4 mt-12">
        <TicketIcon size={40} className="text-emerald-400 mx-auto" />
        <p className="text-secondary-400 text-sm">{t('newTicket.ticketCreated')}</p>
        <p className="font-mono text-2xl font-bold text-secondary-100">{created.ticketNumber}</p>
        <p className="text-sm text-secondary-400">{t('newTicket.slaNote')}</p>
        <div className="flex flex-col gap-2 pt-2">
          <Button variant="primary" onClick={() => navigate(`/center/support/tickets/${created.id}`)} className="w-full">{t('newTicket.viewTicket')}</Button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(t('newTicket.whatsappMessage', { ticketNumber: created.ticketNumber }))}`}
            target="_blank" rel="noreferrer"
            className="btn-secondary w-full flex items-center justify-center gap-2"
          >
            <MessageCircle size={16} /> {t('newTicket.alsoMessageWhatsapp')}
          </a>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-semibold text-secondary-900">{t('newTicket.title')}</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <fieldset className="border-0 p-0 m-0">
          <legend className="text-sm text-secondary-400 mb-2 block">{t('newTicket.categoryLegend')}</legend>
          <Controller
            name="category"
            control={control}
            render={({ field }) => (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {CATEGORIES.map((c) => (
                  <Button
                    key={c.value} type="button"
                    variant="ghost"
                    aria-pressed={field.value === c.value}
                    onClick={() => field.onChange(c.value)}
                    className={cn(
                      'flex-col gap-1.5 p-3 border text-xs',
                      field.value === c.value ? 'border-blue-500 bg-blue-500/10 text-blue-300 hover:bg-blue-500/10' : 'border-slate-700 text-secondary-400 hover:bg-slate-800',
                    )}
                  >
                    <c.icon size={20} />
                    {t(c.labelKey)}
                  </Button>
                ))}
              </div>
            )}
          />
        </fieldset>

        <fieldset className="border-0 p-0 m-0">
          <legend className="text-sm text-secondary-400 mb-2 block">{t('newTicket.priorityLegend')}</legend>
          <Controller
            name="priority"
            control={control}
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {PRIORITIES.map((p) => (
                  <Button
                    key={p.value} type="button"
                    variant="ghost"
                    aria-pressed={field.value === p.value}
                    onClick={() => field.onChange(p.value)}
                    className={cn(
                      'px-3 py-2 border',
                      field.value === p.value ? 'border-blue-500 bg-blue-500/10 text-blue-300 hover:bg-blue-500/10' : 'border-slate-700 text-secondary-400 hover:bg-slate-800',
                    )}
                  >
                    {t(p.labelKey)}
                  </Button>
                ))}
              </div>
            )}
          />
          {priority === 'URGENT' && (
            <p className="text-xs text-amber-400 mt-2">{t('newTicket.urgentWarning')}</p>
          )}
        </fieldset>

        <Controller
          name="title" control={control}
          render={({ field }) => (
            <div>
              <label htmlFor="ticket-title" className="text-sm text-secondary-400 mb-1 block">{t('newTicket.titleLabel')}</label>
              <input
                {...field}
                id="ticket-title"
                aria-describedby={errors.title ? 'ticket-title-error' : undefined}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-sm text-secondary-900 outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('newTicket.titlePlaceholder')}
              />
              {errors.title && <p id="ticket-title-error" className="text-xs text-rose-400 mt-1">{errors.title.message}</p>}
            </div>
          )}
        />

        <Controller
          name="description" control={control}
          render={({ field }) => (
            <div>
              <label htmlFor="ticket-description" className="text-sm text-secondary-400 mb-1 block">{t('newTicket.descriptionLabel')}</label>
              <textarea
                {...field}
                id="ticket-description"
                rows={5}
                aria-describedby={errors.description ? 'ticket-description-error' : undefined}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-sm text-secondary-900 outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder={t('newTicket.descriptionPlaceholder')}
              />
              {errors.description && <p id="ticket-description-error" className="text-xs text-rose-400 mt-1">{errors.description.message}</p>}
            </div>
          )}
        />

        <div className="flex items-start gap-2 text-xs text-secondary-400 bg-slate-200/50 rounded-xl p-3">
          <Wrench size={14} className="mt-0.5 shrink-0" />
          <span>{t('newTicket.deviceInfoNote')}</span>
        </div>

        <Button variant="primary" type="submit" disabled={submitting} className="w-full disabled:opacity-50">
          {submitting ? t('newTicket.submitting') : t('newTicket.submitRequest')}
        </Button>
      </form>
    </motion.div>
  );
};

export default NewTicketForm;
