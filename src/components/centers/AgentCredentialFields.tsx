import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy } from 'lucide-react';
import Button from '../common/Button';
import { cn } from '../../lib/utils';
import { maskSecret } from '../../lib/maskSecret';

export interface AgentCredentialField {
  /** The .env key, e.g. CENTER_TOKEN — shown as the row label and used in the copy tooltip. */
  key: string;
  value: string;
  /** Masked on screen unless `visible`; copying always copies the real value. */
  secret?: boolean;
}

interface Props {
  fields: AgentCredentialField[];
  visible: boolean;
}

/**
 * One row per agent credential with its own copy button, so a value can go
 * straight into the matching field of the Windows installer (or a Linux
 * prompt) without copying the whole .env block and picking it apart.
 */
const AgentCredentialFields: React.FC<Props> = ({ fields, visible }) => {
  const { t } = useTranslation(['settings']);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const copy = async (field: AgentCredentialField) => {
    setFailedKey(null);
    try {
      await navigator.clipboard.writeText(field.value);
      setCopiedKey(field.key);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // No clipboard permission (e.g. non-HTTPS origin): tell the user to select the text instead.
      setFailedKey(field.key);
    }
  };

  return (
    <ul className="divide-y divide-secondary-200 rounded-xl border border-secondary-200 bg-secondary-50">
      {fields.map((field) => {
        const copied = copiedKey === field.key;
        return (
          <li key={field.key} className="flex items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary-400">{field.key}</p>
              <p
                dir="ltr"
                className={cn('truncate font-mono text-xs text-secondary-700', !field.secret && 'select-all')}
                title={field.secret && !visible ? undefined : field.value}
              >
                {field.secret && !visible ? maskSecret(field.value) : field.value}
              </p>
              {failedKey === field.key && (
                <p role="alert" className="mt-0.5 text-xs text-red-600">{t('settings:agent.copyFailed')}</p>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => copy(field)}
              aria-label={t('settings:agent.copyField', { field: field.key })}
              title={t('settings:agent.copyField', { field: field.key })}
              className={cn(
                'shrink-0 gap-1.5 rounded-lg',
                copied
                  ? 'bg-green-100 text-green-700 hover:bg-green-100'
                  : 'border border-secondary-200 bg-white text-secondary-600 hover:border-blue-300 hover:text-blue-700',
              )}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? t('settings:agent.copied') : t('settings:agent.copy')}
            </Button>
          </li>
        );
      })}
    </ul>
  );
};

export default AgentCredentialFields;
