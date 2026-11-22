import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Mail, Lock, LogIn, Eye, EyeOff } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/utils';
import Button from '../common/Button';
import LanguageSwitcher from '../common/LanguageSwitcher';

/** Purely decorative canvas animation (pulsing MRI-slice-like rings) rendered behind the login form; no props, no external state — safe to treat as presentational. */
const MRIBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let frame = 0;
    let animId: number;

    const drawRings = (
      cx: number, cy: number,
      r: number, base: number, variance: number, layers: number, pulse: number
    ) => {
      for (let i = layers; i >= 0; i--) {
        const t = i / layers;
        const v = base + variance * (pulse * 0.6 + t * 0.4);
        const grad = ctx.createRadialGradient(cx, cy, r * t * 0.1, cx, cy, r * t + r * 0.05);
        grad.addColorStop(0, `rgba(${v},${v},${v},0.9)`);
        grad.addColorStop(1, `rgba(${v * 0.3},${v * 0.3},${v * 0.3},0)`);
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * (1 - t * 0.6), r * 0.85 * (1 - t * 0.6), 0, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }
    };

    const animate = () => {
      frame++;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      const pulse = 0.5 + 0.5 * Math.sin(frame * 0.012);
      const brightness = 18 + pulse * 14;

      ctx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
      ctx.fillRect(0, 0, w, h);

      // Outer skull rings
      drawRings(cx, cy, Math.min(w, h) * 0.42, 80, 60, 8, pulse);

      // Brain matter
      const brainR = Math.min(w, h) * 0.35;
      const brainGrad = ctx.createRadialGradient(cx, cy - brainR * 0.1, brainR * 0.05, cx, cy, brainR);
      const g1 = 55 + pulse * 40;
      const g2 = 30 + pulse * 20;
      brainGrad.addColorStop(0, `rgb(${g1},${g1},${g1})`);
      brainGrad.addColorStop(0.5, `rgb(${g2},${g2},${g2})`);
      brainGrad.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.ellipse(cx, cy, brainR, brainR * 0.88, 0, 0, Math.PI * 2);
      ctx.fillStyle = brainGrad;
      ctx.fill();

      // Gyri/sulci lines
      ctx.save();
      ctx.globalAlpha = 0.12 + pulse * 0.08;
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2 + frame * 0.001;
        const r1 = brainR * 0.3;
        const r2 = brainR * (0.75 + 0.1 * Math.sin(i * 2.3));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
        ctx.quadraticCurveTo(
          cx + Math.cos(angle + 0.3) * (r1 + r2) * 0.55,
          cy + Math.sin(angle + 0.3) * (r1 + r2) * 0.55,
          cx + Math.cos(angle + 0.15) * r2,
          cy + Math.sin(angle + 0.15) * r2
        );
        const lv = 140 + pulse * 80;
        ctx.strokeStyle = `rgb(${lv},${lv},${lv})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();

      // Ventricles
      const vGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, brainR * 0.18);
      vGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
      vGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      ctx.ellipse(cx, cy, brainR * 0.18, brainR * 0.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = vGrad;
      ctx.fill();

      // Scan line sweep
      const lineY = (frame * 1.2) % h;
      const scanGrad = ctx.createLinearGradient(0, lineY - 4, 0, lineY + 4);
      scanGrad.addColorStop(0, 'rgba(100,180,255,0)');
      scanGrad.addColorStop(0.5, `rgba(100,180,255,${0.06 + pulse * 0.04})`);
      scanGrad.addColorStop(1, 'rgba(100,180,255,0)');
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, lineY - 4, w, 8);

      animId = requestAnimationFrame(animate);
    };

    animate();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />;
};

/**
 * Login form. Once `useAuth()` reports an authenticated user, redirects to
 * that role's dashboard (falling back to a generic `/dashboard` for an
 * unrecognized role) — this also fires immediately on mount if a session was
 * already restored, so a logged-in user hitting `/login` bounces straight
 * through. A 401 is shown as "invalid credentials"; any other failure gets a
 * generic error message.
 */
const Login: React.FC = () => {
  const { t } = useTranslation(['auth', 'common']);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'MEDICAL_CENTER_ADMIN') navigate('/center/dashboard', { replace: true });
      else if (user.role === 'RADIOLOGIST') navigate('/radiologist/dashboard', { replace: true });
      else if (user.role === 'SYSTEM_ADMIN') navigate(user.adminRole === 'LIBRARY_MANAGER' ? '/admin/library' : '/admin/dashboard', { replace: true });
      else if (user.role === 'REGISTRAR') navigate('/registrar/dashboard', { replace: true });
      else navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      setError(
        status === 401
          ? t('auth:login.invalidCredentials')
          : t('auth:login.genericError')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden bg-gray-950">
      <MRIBackground />
      <div className="absolute inset-0 bg-gray-950/60 backdrop-blur-[2px]" />

      <div className="absolute top-4 end-4 z-20">
        <LanguageSwitcher className="border-white/10 bg-gray-900/60 text-gray-300 hover:bg-gray-800/80 hover:text-white" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 max-w-md w-full"
      >
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-4"
          >
            <img src="/sudarad-icon.png" alt={t('common:app.name')} className="w-20 h-20 rounded-3xl shadow-xl shadow-blue-500/20" />
          </motion.div>
          <h1 className="text-4xl font-bold text-white tracking-tight">{t('common:app.name')}</h1>
          <p className="text-blue-300/70 mt-1 text-sm tracking-widest uppercase">{t('common:app.tagline')}</p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gray-900/80 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl p-8"
        >
          <h2 className="text-2xl font-bold text-white mb-6">{t('auth:login.welcomeBack')}</h2>

          {error && (
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6"
            >
              <p id="login-error" className="text-red-400 text-sm">{error}</p>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-gray-300 mb-2">{t('auth:login.emailLabel')}</label>
              <div className="relative">
                <Mail className="absolute start-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-describedby={error ? 'login-error' : undefined}
                  className="w-full ps-10 pe-4 py-3 bg-gray-800/60 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all"
                  placeholder={t('auth:login.emailPlaceholder')}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-gray-300 mb-2">{t('auth:login.passwordLabel')}</label>
              <div className="relative">
                <Lock className="absolute start-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby={error ? 'login-error' : undefined}
                  className="w-full ps-10 pe-10 py-3 bg-gray-800/60 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all"
                  placeholder={t('auth:login.passwordPlaceholder')}
                  required
                />
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t('auth:login.hidePassword') : t('auth:login.showPassword')}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="rounded border-gray-600 bg-gray-800 text-blue-500 focus:ring-blue-500/30" />
                <span className="text-sm text-gray-400">{t('auth:login.rememberMe')}</span>
              </label>
              <Link to="/forgot-password" className="text-sm text-blue-400 hover:text-blue-300 transition-colors">
                {t('auth:login.forgotPassword')}
              </Link>
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className={cn(
                'w-full py-3 px-4 rounded-xl font-semibold text-white',
                'bg-gradient-to-r from-blue-600 to-blue-500',
                'hover:from-blue-700 hover:to-blue-600 transition-all duration-200',
                'shadow-lg shadow-blue-500/20',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                'flex items-center justify-center gap-2'
              )}
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                  <span>{t('auth:login.signingIn')}</span>
                </>
              ) : (
                <>
                  <LogIn size={18} />
                  <span>{t('auth:login.signIn')}</span>
                </>
              )}
            </motion.button>
          </form>

          <p className="text-center text-gray-500 text-sm mt-6">
            {t('auth:login.noAccount')}{' '}
            <Link to="/register" className="text-blue-400 hover:text-blue-300 font-medium transition-colors">
              {t('auth:login.signUp')}
            </Link>
          </p>
        </motion.div>

        <div className="text-center mt-8 space-y-2">
          <p className="text-gray-600 text-xs">
            {t('common:footer.copyright', { year: new Date().getFullYear() })} ·{' '}
            <Link to="/privacy-policy" className="text-gray-500 hover:text-gray-400 underline">
              {t('common:footer.privacyPolicy')}
            </Link>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-gray-500">
            <img src="/t2h2soft-logo.png" alt="T2h2Soft" className="h-6 w-auto object-contain opacity-75" />
            <span className="text-sm">{t('common:footer.developedBy')}</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
