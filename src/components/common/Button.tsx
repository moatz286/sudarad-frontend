import React from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'font-medium rounded-xl px-4 py-2 text-secondary-600 hover:bg-secondary-100 transition-colors',
  destructive: 'font-medium rounded-xl px-4 py-2 bg-red-600 hover:bg-red-700 text-white transition-colors',
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', loading = false, disabled, className, children, ...rest }, ref) => (
    <button
      ref={ref}
      type={rest.type ?? 'button'}
      disabled={disabled || loading}
      className={cn(
        VARIANT_CLASSES[variant],
        'inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed',
        className,
      )}
      {...rest}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" />}
      {children}
    </button>
  ),
);

Button.displayName = 'Button';

export default Button;
