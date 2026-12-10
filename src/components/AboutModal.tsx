import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, ExternalLink, Info, Shield } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AboutModal({ isOpen, onClose }: AboutModalProps) {
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
          animate={{ opacity: 1, backdropFilter: 'blur(16px)' }}
          exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 28, stiffness: 200, mass: 1 }}
            className="relative w-full max-w-lg bg-surface/90 backdrop-blur-3xl rounded-[2.5rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] border border-border overflow-hidden"
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-stone-50/50 dark:bg-stone-900/50">
              <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-2 rounded-xl">
                  <Info className="w-6 h-6 text-primary" />
                </div>
                <h2 id="modal-title" className="text-xl font-bold font-serif text-primary">{t('about.title')}</h2>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-200 dark:hover:text-stone-300 dark:hover:bg-stone-800 transition-all active:scale-90"
                aria-label={t('common.close') || 'Close'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8">
              <div className="relative">
                <div className="absolute -right-4 -top-4 opacity-5 pointer-events-none">
                  <Info className="w-24 h-24 text-primary" />
                </div>
                <p className="text-text leading-relaxed text-lg text-center font-medium font-serif italic">
                  "{t('about.desc')}"
                </p>
              </div>
            </div>

            <div className="px-6 pb-6 pt-2 space-y-3">
              <motion.a
                href="https://linktr.ee/daral3elm1"
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ y: -2, boxShadow: "0 10px 25px -5px rgba(30, 58, 52, 0.2)" }}
                whileTap={{ scale: 0.98 }}
                className="w-full flex items-center justify-center gap-3 bg-primary text-white py-4 px-6 rounded-2xl font-bold text-base transition-colors shadow-lg shadow-primary/20 cursor-pointer"
              >
                {t('about.visitButton')}
                <ExternalLink className="w-5 h-5 opacity-80" />
              </motion.a>

              <button
                onClick={() => {
                  onClose();
                  navigate('/privacy');
                }}
                className="w-full flex items-center justify-center gap-2 text-stone-500 hover:text-emerald-600 dark:text-stone-400 dark:hover:text-emerald-400 transition-colors py-2 text-sm font-bold border border-transparent hover:border-border dark:hover:border-stone-800 rounded-xl cursor-pointer"
              >
                <Shield className="w-4 h-4 text-emerald-500" />
                <span>سياسة الخصوصية وحقوق الاستخدام</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
