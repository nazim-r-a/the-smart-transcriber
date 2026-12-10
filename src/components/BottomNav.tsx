import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, FolderKanban, FileText, User } from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../lib/i18n';

export default function BottomNav() {
  const location = useLocation();
  const { t, language } = useLanguage();

  const navItems = [
    { path: '/', icon: Home, label: t('nav.home') },
    { path: '/tools', icon: LayoutGrid, label: t('nav.tools') },
    { path: '/projects', icon: FolderKanban, label: t('nav.projects') },
    { path: '/drafts', icon: FileText, label: t('nav.drafts') },
    { path: '/profile', icon: User, label: t('profile.title') },
  ];

  const isProcessingPage = location.pathname === '/correct' || location.pathname === '/transcribe';

  return (
    <>
      <div className={`fixed bottom-0 left-0 right-0 z-50 px-4 pb-6 items-end justify-center ${isProcessingPage ? 'hidden lg:flex' : 'flex'}`}>
        <div 
          className="bg-black/45 backdrop-blur-3xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.6)] border border-white/10 rounded-3xl p-1.5 flex items-center justify-around gap-1.5 max-w-md w-[calc(100%-32px)] mx-auto"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (item.path === '/projects' && location.pathname.startsWith('/projects'));
            
            const content = (
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`flex flex-col items-center justify-center px-1 xs:px-2 sm:px-4 py-2 sm:py-3 rounded-2xl transition-all duration-300 relative ${
                  isActive 
                    ? 'text-primary' 
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Icon className={`w-5 h-5 sm:w-5.5 sm:h-5.5 transition-transform duration-300 ${isActive ? 'scale-110 drop-shadow-[0_2px_8px_var(--primary)] text-primary' : ''} z-10`} />
                <span className={`text-[9.5px] xs:text-[10.5px] sm:text-[11px] font-black mt-1 sm:mt-1.5 transition-all duration-300 ${isActive ? 'opacity-100' : 'opacity-80'} z-10 text-center whitespace-nowrap`}>
                  {item.label}
                </span>
                
                {isActive && (
                  <motion.div
                    layoutId="activeNav"
                    className="absolute inset-0 bg-primary/10 rounded-2xl border border-primary/30 shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
              </motion.div>
            );

            return (
              <Link key={item.path} to={item.path!} className="flex-1 max-w-[85px] sm:max-w-[100px]">
                {content}
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
