import React, { useState } from 'react';
import { signInWithGoogle, signInAsGuest, signInWithEmail, signUpWithEmail } from '../lib/firebase';
import { User, AlertCircle, Mail, Lock, Loader2, Sparkles } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

interface AuthProps {
  error?: string | null;
}

export default function Auth({ error: initialError }: AuthProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError || null);
  const { t } = useLanguage();

  const getFriendlyAuthError = (err: any): string => {
    const code = err?.code || '';
    if (code === 'auth/unauthorized-domain') {
      return `نطاق التطبيق (${window.location.hostname}) غير مضاف في النطاقات المصرح بها لمشروع Firebase. يمكنك الضغط على "الدخول كضيف" للمتابعة الفورية.`;
    }
    if (code === 'auth/operation-not-allowed') {
      return 'طريقة تسجيل الدخول هذه غير مفعلة في مشروع Firebase. يرجى تجربة الدخول كضيف.';
    }
    if (code === 'auth/admin-restricted-operation') {
      return 'تسجيل الدخول كضيف مقيد في السحابة، جاري توجيهك بالوضع المحلي...';
    }
    if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return 'بيانات تسجيل الدخول غير صحيحة، يرجى مراجعة البريد وكلمة المرور.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'البريد الإلكتروني مسجل بالفعل. يرجى اختيار تسجيل الدخول.';
    }
    if (code === 'auth/weak-password') {
      return 'كلمة المرور ضعيفة؛ يرجى إدخال 6 خانات أو أكثر.';
    }
    return err?.message || 'تعذر تسجيل الدخول، يرجى المحاولة لاحقاً.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (isSignUp) {
        await signUpWithEmail(email, password);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err: any) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        return;
      }
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGuestSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInAsGuest();
    } catch (err: any) {
      console.warn("Cloud anonymous auth restricted, fallback to local guest session:", err);
      const localGuest: { uid: string; email: string | null; displayName: string; isAnonymous: boolean } = {
        uid: 'guest_' + Math.random().toString(36).substring(2, 10),
        email: null,
        displayName: 'ضيف (جلسة سريعة)',
        isAnonymous: true
      };
      localStorage.setItem('local_guest_user', JSON.stringify(localGuest));
      window.location.reload();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Ambient glass glows */}
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-[300px] h-[300px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
      
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center relative z-10 space-y-4">
        <div className="flex justify-center">
          <div className="bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 p-5 rounded-3xl shadow-[0_0_50px_rgba(16,185,129,0.2)] border border-white/10 backdrop-blur-md">
            <img src="/logo.svg" alt="Da'watak Logo" className="h-12 w-12 object-contain" referrerPolicy="no-referrer" />
          </div>
        </div>
        <h2 className="text-center text-4xl font-black text-white font-serif tracking-normal flex items-center justify-center gap-2">
          <Sparkles className="w-6 h-6 text-amber-400" />
          {t('app.title')}
        </h2>
        <p className="text-center text-base text-stone-300 font-medium font-sans">
          {t('auth.subtitle')}
        </p>
      </div>

      <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-2">
        <div className="bg-white/[0.02] backdrop-blur-2xl py-10 px-6 sm:px-8 shadow-[0_30px_60px_rgba(0,0,0,0.6)] rounded-[2.5rem] border border-white/10 text-white">
          
          {error && (
            <div className="p-4 bg-red-500/10 text-red-300 rounded-2xl text-sm border border-red-500/20 flex items-start gap-3 mb-6">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-stone-200 mb-2">{t('auth.email')}</label>
              <div className="relative">
                <Mail className="absolute ltr:right-4 rtl:left-4 top-3.5 h-5 w-5 text-stone-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full ltr:pr-12 rtl:pl-12 ltr:pl-4 rtl:pr-4 py-3.5 border border-white/15 rounded-full focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all bg-white/[0.02] backdrop-blur-md shadow-inner text-white placeholder-stone-500 text-sm md:text-base"
                  placeholder="example@mail.com"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-200 mb-2">{t('auth.password')}</label>
              <div className="relative">
                <Lock className="absolute ltr:right-4 rtl:left-4 top-3.5 h-5 w-5 text-stone-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full ltr:pr-12 rtl:pl-12 ltr:pl-4 rtl:pr-4 py-3.5 border border-white/15 rounded-full focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all bg-white/[0.02] backdrop-blur-md shadow-inner text-white placeholder-stone-500 text-sm md:text-base"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-4 px-6 rounded-full text-base font-black text-white bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 active:scale-[0.98] transition-all shadow-[0_4px_25px_rgba(20,184,166,0.3)] disabled:opacity-50 border border-white/20 backdrop-blur-md cursor-pointer text-center"
            >
              {loading ? <Loader2 className="animate-spin h-6 w-6" /> : (isSignUp ? t('auth.createAccount') : t('auth.signIn'))}
            </button>
          </form>

          <div className="mt-6 text-center text-sm">
            <button onClick={() => setIsSignUp(!isSignUp)} className="text-emerald-400 font-bold hover:text-emerald-300 transition-colors bg-transparent border-none cursor-pointer">
              {isSignUp ? t('auth.hasAccount') : t('auth.noAccount')}
            </button>
          </div>
          
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-sm font-semibold text-stone-400">
              <span className="px-4 bg-[#021814] text-stone-300 rounded-md">{t('auth.orContinueWith')}</span>
            </div>
          </div>

          <div className="space-y-4">
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex justify-center items-center gap-3 py-3.5 px-4 border border-white/10 rounded-full text-sm font-bold text-white bg-white/5 hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
            >
              <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5 brightness-110" />
              {t('auth.google')}
            </button>
            
            <button
              onClick={handleGuestSignIn}
              disabled={loading}
              className="w-full flex justify-center items-center gap-3 py-3.5 px-4 border border-white/10 rounded-full text-sm font-bold text-white bg-white/5 hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
            >
              <User className="w-5 h-5 text-emerald-400" />
              {t('auth.guest')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
