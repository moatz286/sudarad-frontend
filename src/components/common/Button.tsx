import React from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'warning' | 'success' | 'info' | 'link';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Square icon-only button (no text) — swaps the size scale for icon padding, drops font-weight. */
  icon?: boolean;
  loading?: boolean;
}

// Colored/filled variants set their own bg/text/hover; ghost and link stay
// transparent. primary/secondary defer to the existing .btn-primary/.btn-secondary
// CSS classes (components layer) — size/rounded utilities below still win over
// them since Tailwind utilities always beat @layer components.
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'text-secondary-600 hover:bg-secondary-100',
  destructive: 'bg-red-600 hover:bg-red-700 text-white',
  warning: 'bg-amber-600 hover:bg-amber-700 text-white',
  success: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  info: 'bg-indigo-600 hover:bg-indigo-700 text-white',
  link: 'text-blue-600 hover:text-blue-400 bg-transparent',
};

// sm has no explicit font-size, matching the original (which never set one —
// buttons inherited their text size from context), so an un-sized Button
// renders byte-identical to before this prop existed. Only the new xs/md/lg
// tiers, which had no prior baseline to preserve, set one explicitly.
const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'px-3 py-1.5 text-xs rounded-lg font-medium',
  sm: 'px-4 py-2 rounded-xl font-medium',
  md: 'px-5 py-2.5 text-sm rounded-xl font-medium',
  lg: 'px-8 py-3 text-base rounded-xl font-semibold',
};

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'p-1 rounded-lg',
  sm: 'p-1.5 rounded-lg',
  md: 'p-2 rounded-xl',
  lg: 'p-2.5 rounded-xl',
};

// `link` never gets padding/rounding/background/forced font-weight — it's
// plain inline text, and ad-hoc link-style buttons are inconsistent about
// font-medium, so it's left for each call site's own className to decide.
const LINK_SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'text-xs',
  sm: '',
  md: 'text-sm',
  lg: 'text-base',
};

/**
 * The app's shared button, standardizing variant/size/loading/icon-only
 * styling over a plain `<button>` (all native button props pass through).
 * `primary`/`secondary` defer to the `.btn-primary`/`.btn-secondary` CSS
 * classes rather than inline utility colors, so a global restyle of those
 * classes affects every primary/secondary button at once. `loading` disables
 * the button and swaps in a spinner ahead of `children` rather than
 * replacing them, so the label stays visible while pending.
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'sm', icon = false, loading = false, disabled, className, children, ...rest }, ref) => {
    const sizeClasses = variant === 'link' ? LINK_SIZE_CLASSES[size] : icon ? ICON_SIZE_CLASSES[size] : SIZE_CLASSES[size];
    // primary/secondary keep .btn-primary/.btn-secondary's own `transition-property:
    // all` (e.g. their hover box-shadow animates too). The rest get `transition-all`
    // too now rather than `transition-colors` — narrower would leave the new
    // active:scale/brightness press feedback below snapping instead of easing.
    const transitionClass = variant === 'primary' || variant === 'secondary' ? '' : 'transition-all duration-150';
    return (
      <button
        ref={ref}
        type={rest.type ?? 'button'}
        disabled={disabled || loading}
        className={cn(
          VARIANT_CLASSES[variant],
          sizeClasses,
          transitionClass,
          // Pressed + keyboard-focus feedback, uniform across every variant —
          // previously nothing acknowledged a click beyond the (already-visible)
          // hover state, which read as unresponsive, especially on touch.
          'inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed',
          'active:scale-[0.97] active:brightness-95 disabled:active:scale-100',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50',
          className,
        )}
        {...rest}
      >
        {loading && <LoaderCircle size={16} className="animate-spin" />}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';

export default Button;
