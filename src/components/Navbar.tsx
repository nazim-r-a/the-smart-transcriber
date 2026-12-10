import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Globe, Info, Send, Scale } from 'lucide-react';
import { logOut, signInWithGoogle } from '../lib/firebase';
import { User } from 'firebase/auth';
import { useLanguage } from '../lib/i18n';
import AboutModal from './AboutModal';
import InstallPwaButton from './InstallPwaButton';

interface NavbarProps {
  user: User | null;
}

export default function Navbar({ user }: NavbarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);

  const toggleLanguage = () => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  };

  return (
    <>
      <header className="bg-white/[0.03] backdrop-blur-md border-b border-white/5 sticky top-0 z-50 shadow-md">
        <div className="max-w-6xl mx-auto px-2 sm:px-6 lg:px-8 h-13 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link to="/" className="flex items-center gap-2 sm:gap-3 group">
              <div className="bg-white/10 backdrop-blur-md p-1 sm:p-1.5 rounded-xl sm:rounded-2xl shadow-[0_0_20px_rgba(16,185,129,0.15)] group-hover:scale-110 transition-all duration-300 border border-white/20 group-hover:bg-white/15 group-hover:border-white/30">
                <img src="/logo.svg" alt="Da'watak Logo" className="w-8 h-8 sm:w-11 sm:h-11 object-contain" referrerPolicy="no-referrer" />
              </div>
              <h1 className="text-base sm:text-xl font-bold tracking-normal text-white hidden sm:block">{t('app.title')}</h1>
            </Link>
          </div>
          
          <div className="flex items-center gap-1 sm:gap-3 shrink-0 scale-95 sm:scale-100 origin-left">
            <InstallPwaButton />

            <a
              href="https://linktr.ee/daral3elm1"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors p-1.5 sm:p-2 rounded-lg sm:rounded-xl hover:bg-emerald-500/10 border border-emerald-500/20"
              title="تابع قناة دار العلم الدعوية على تيليجرام"
            >
              <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 -rotate-12 translate-x-0.5" />
              <span className="hidden md:inline-block">تيليجرام</span>
            </a>

            <button
              onClick={() => navigate('/licensing')}
              className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-teal-300 hover:text-teal-200 transition-colors p-1.5 sm:p-2 rounded-lg sm:rounded-xl hover:bg-teal-500/10 border border-teal-500/20"
              title="باقات التراخيص والدعم المالي"
            >
              <Scale className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden md:inline-block">التراخيص</span>
            </button>

            <button
              onClick={() => setIsAboutModalOpen(true)}
              className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-stone-200 hover:text-primary transition-colors p-1.5 sm:p-2 rounded-lg sm:rounded-xl hover:bg-white/5"
              title={t('nav.about')}
            >
              <Info className="w-4 h-4 sm:w-5 sm:h-5 text-stone-300" />
              <span className="hidden md:inline-block">{t('nav.about')}</span>
            </button>

            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-stone-200 hover:text-primary transition-colors p-1.5 sm:p-2 rounded-lg sm:rounded-xl hover:bg-white/5"
              title={t('common.language')}
            >
              <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-stone-300" />
              <span className="hidden sm:inline-block">{language === 'ar' ? 'English' : 'العربية'}</span>
            </button>

            <span className="text-xs sm:text-sm text-stone-300 hidden lg:inline-block font-medium">
              {user?.isAnonymous ? t('auth.guest') : user?.email}
            </span>
            {user?.isAnonymous ? (
              <button
                onClick={signInWithGoogle}
                className="text-xs sm:text-sm font-bold text-white hover:text-white/80 transition-colors bg-primary/20 hover:bg-primary/30 border border-primary/30 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl whitespace-nowrap"
              >
                {t('auth.google')}
              </button>
            ) : (
              <button
                onClick={logOut}
                className="text-stone-300 hover:text-primary transition-colors p-1.5 sm:p-2 rounded-lg sm:rounded-xl hover:bg-white/5"
                title={t('profile.logout')}
              >
                <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <AboutModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
      />
    </>
  );
}
