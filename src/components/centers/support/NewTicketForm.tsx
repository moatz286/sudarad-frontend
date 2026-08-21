import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useNavigate } from 'react-router-dom';
import { Upload, MessageCircle, Ticket as TicketIcon, Cpu, Monitor, User, FileText, CreditCard, GraduationCap, Wrench, HelpCircle } from 'lucide-react';
import * as supportApi from '../../../api/support';
import type { TicketCategory, TicketPriority } from '../../../api/support';
import { cn } from '../../../lib/utils';
import Button from '../../common/Button';

const schema = yup.object({
  category: yup.string().required(),
  priority: yup.string().required(),
  title: yup.string().required('Title is required').max(120),
  description: yup.string().required('Description is required').min(20, 'Please describe the issue in at least 20 characters'),
});

type FormData = yup.InferType<typeof schema>;

const CATEGORIES: { value: TicketCategory; label: string; icon: React.ElementType }[] = [
  { value: 'UPLOAD', label: 'Upload Problem', icon: Upload },
  { value: 'SCANNER_AGENT', label: 'Scanner / Agent', icon: Cpu },
  { value: 'DICOM_VIEWER', label: 'DICOM Viewer', icon: Monitor },
  { value: 'ACCOUNT', label: 'Account', icon: User },
  { value: 'REPORT', label: 'Report', icon: FileText },
  { value: 'BILLING', label: 'Billing', icon: CreditCard },
  { value: 'TRAINING', label: 'Training', icon: GraduationCap },
  { value: 'OTHER', label: 'Other', icon: HelpCircle },
];

const PRIORITIES: { value: TicketPriority; label: string; hint: string }[] = [
  { value: 'LOW', label: 'Low', hint: 'No rush, general question' },
  { value: 'NORMAL', label: 'Normal', hint: 'Standard issue' },
  { value: 'HIGH', label: 'High', hint: 'Blocking part of your workflow' },
  { value: 'URGENT', label: 'Urgent', hint: 'This will alert support immediately' },
];

const NewTicketForm: React.FC = () => {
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
        <p className="text-secondary-400 text-sm">Ticket created</p>
        <p className="font-mono text-2xl font-bold text-secondary-100">{created.ticketNumber}</p>
        <p className="text-sm text-secondary-400">We'll respond according to your ticket's priority SLA.</p>
        <div className="flex flex-col gap-2 pt-2">
          <Button variant="primary" onClick={() => navigate(`/center/support/tickets/${created.id}`)} className="w-full">View Ticket</Button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Hi, I need help with ticket ${created.ticketNumber}`)}`}
            target="_blank" rel="noreferrer"
            className="btn-secondary w-full flex items-center justify-center gap-2"
          >
            <MessageCircle size={16} /> Also message on WhatsApp
          </a>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-semibold text-secondary-900">New Support Request</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <fieldset className="border-0 p-0 m-0">
          <legend className="text-sm text-secondary-400 mb-2 block">Category</legend>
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
                    {c.label}
                  </Button>
                ))}
              </div>
            )}
          />
        </fieldset>

        <fieldset className="border-0 p-0 m-0">
          <legend className="text-sm text-secondary-400 mb-2 block">Priority</legend>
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
                    {p.label}
                  </Button>
                ))}
              </div>
            )}
          />
          {priority === 'URGENT' && (
            <p className="text-xs text-amber-400 mt-2">⚠ This will alert support immediately.</p>
          )}
        </fieldset>

        <Controller
          name="title" control={control}
          render={({ field }) => (
            <div>
              <label htmlFor="ticket-title" className="text-sm text-secondary-400 mb-1 block">Title</label>
              <input
                {...field}
                id="ticket-title"
                aria-describedby={errors.title ? 'ticket-title-error' : undefined}
                className="w-full border border-slate-700 rounded-xl px-3 py-2 bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Brief summary"
              />
              {errors.title && <p id="ticket-title-error" className="text-xs text-rose-400 mt-1">{errors.title.message}</p>}
            </div>
          )}
        />

        <Controller
          name="description" control={control}
          render={({ field }) => (
            <div>
              <label htmlFor="ticket-description" className="text-sm text-secondary-400 mb-1 block">Description</label>
              <textarea
                {...field}
                id="ticket-description"
                rows={5}
                aria-describedby={errors.description ? 'ticket-description-error' : undefined}
                className="w-full border border-slate-700 rounded-xl px-3 py-2 bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder="What happened? What did you expect?"
              />
              {errors.description && <p id="ticket-description-error" className="text-xs text-rose-400 mt-1">{errors.description.message}</p>}
            </div>
          )}
        />

        <div className="flex items-start gap-2 text-xs text-secondary-500 bg-slate-800/50 rounded-xl p-3">
          <Wrench size={14} className="mt-0.5 shrink-0" />
          <span>Device info will be auto-attached to help us diagnose faster.</span>
        </div>

        <Button variant="primary" type="submit" disabled={submitting} className="w-full disabled:opacity-50">
          {submitting ? 'Submitting…' : 'Submit Request'}
        </Button>
      </form>
    </motion.div>
  );
};

export default NewTicketForm;
