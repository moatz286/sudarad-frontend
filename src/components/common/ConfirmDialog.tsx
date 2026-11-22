import React, { useCallback, useRef, useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from './Button';

export interface ConfirmOptions {
  title: string;
  /** What is about to happen — name the thing and, where relevant, the amount or person. */
  message: React.ReactNode;
  /** Label of the confirm button — say the action ("Approve receipt"), not "OK". */
  confirmLabel: string;
  /** `danger` (red) for anything destructive or that moves money; `primary` otherwise. */
  tone?: 'danger' | 'primary';
}

interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Presentational confirmation dialog. Most callers want {@link useConfirm} instead. */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ open, title, message, confirmLabel, tone = 'danger', onConfirm, onClose }) => {
  const { t } = useTranslation('common');
  const danger = tone === 'danger';
  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ className: 'rounded-2xl p-2 w-full max-w-md' }}>
      <DialogTitle className="flex items-center gap-2 pb-1">
        {danger ? <AlertTriangle className="text-red-500 shrink-0" size={22} /> : <HelpCircle className="text-blue-500 shrink-0" size={22} />}
        <span className="text-lg font-semibold text-gray-800">{title}</span>
      </DialogTitle>
      <DialogContent>
        <div className="text-gray-700 text-sm">{message}</div>
      </DialogContent>
      <DialogActions className="gap-2 px-6 pb-4">
        <Button variant="secondary" onClick={onClose}>{t('actions.cancel')}</Button>
        <Button variant={danger ? 'destructive' : 'primary'} onClick={onConfirm} autoFocus={!danger}>{confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  );
};

/**
 * Promise-style confirmation, so a handler needs just two lines:
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   const onClick = async () => {
 *     if (!(await confirm({ title, message, confirmLabel }))) return;
 *     ...do the thing
 *   };
 *   // and render {confirmDialog} once in the component's JSX.
 *
 * Cancel, Escape and a click outside all resolve `false`. Red "danger" dialogs
 * leave focus on Cancel so a stray Enter can't confirm.
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  const confirm = useCallback(
    (next: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false); // a second request supersedes a pending one
        resolver.current = resolve;
        setOptions(next);
      }),
    [],
  );

  const confirmDialog = options ? (
    <ConfirmDialog open {...options} onConfirm={() => settle(true)} onClose={() => settle(false)} />
  ) : null;

  return { confirm, confirmDialog };
}
