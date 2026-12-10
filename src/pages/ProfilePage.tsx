import React from 'react';
import Profile from '../components/Profile';
import DraftsPage from './DraftsPage';
import { useLanguage } from '../lib/i18n';

export default function ProfilePage({ user, onLogout, onReuse, onExport }: any) {
  const { t, language } = useLanguage();
  return (
    <div className="space-y-8 text-white relative pb-10" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <Profile user={user} onLogout={onLogout} onReuse={onReuse} onExport={onExport} />
      <div className="bg-white/[0.02] backdrop-blur-md p-6 rounded-[2rem] border border-white/10 shadow-lg text-start">
        <h2 className="font-black text-white mb-6 text-lg font-serif">{t('profile.savedDraftsTitle')}</h2>
        <DraftsPage user={user} />
      </div>
    </div>
  );
}
