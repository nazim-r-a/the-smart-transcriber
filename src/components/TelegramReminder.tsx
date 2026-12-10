import React, { useState, useEffect } from 'react';
import { Send, X, ExternalLink, Bell } from 'lucide-react';

interface TelegramReminderProps {
  variant?: 'card' | 'banner';
  className?: string;
}

const TELEGRAM_CHANNEL_LINK = 'https://linktr.ee/daral3elm1';
const TELEGRAM_BOT_LINK = 'https://t.me/thesmarttranscriberbot';
const DISMISS_KEY = 'telegram_reminder_dismissed';

export const TelegramReminder: React.FC<TelegramReminderProps> = ({
  variant = 'card',
  className = '',
}) => {
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    try {
      const dismissedUntil = localStorage.getItem(DISMISS_KEY);
      if (dismissedUntil) {
        const timestamp = parseInt(dismissedUntil, 10);
        // If dismissed less than 7 days ago, hide
        if (!isNaN(timestamp) && Date.now() < timestamp) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  });

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsDismissed(true);
    try {
      // Hide for 7 days
      const hideDuration = 7 * 24 * 60 * 60 * 1000;
      localStorage.setItem(DISMISS_KEY, (Date.now() + hideDuration).toString());
    } catch {
      // Ignore quota errors
    }
  };

  if (isDismissed) return null;

  if (variant === 'banner') {
    return (
      <div className={`relative overflow-hidden bg-gradient-to-r from-emerald-950/70 via-teal-900/50 to-cyan-950/70 border-b border-emerald-500/20 px-4 py-2 text-stone-200 text-xs shadow-sm ${className}`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 dir-rtl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0 text-emerald-400">
              <Send className="w-3 h-3 -rotate-12 translate-x-0.5" />
            </div>
            <p className="font-medium text-stone-200 truncate text-[11px] sm:text-xs">
              <span className="font-bold text-emerald-300">جديد: بوت «المفرغ الذكي» على تيليجرام (@thesmarttranscriberbot)</span>
              <span className="hidden md:inline text-stone-300 font-sans me-1"> — أرسل صوتك أو فيديوك ليفرغه ويصدره كـ Word فوراً!</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={TELEGRAM_BOT_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-stone-950 font-black text-[11px] rounded-lg shadow transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <span>تجربة البوت</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="إغلاق التنبيه"
              className="p-1 text-stone-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-emerald-950/40 via-stone-900/60 to-teal-950/30 border border-emerald-500/25 rounded-2xl p-4 sm:p-5 shadow-lg backdrop-blur-md ${className}`}>
      {/* Background Subtle Accent */}
      <div className="absolute top-0 left-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="إغلاق"
        className="absolute top-3 left-3 p-1.5 text-stone-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer z-10"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-0">
        <div className="flex items-start gap-3.5 max-w-xl">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5 shadow-inner">
            <Send className="w-5 h-5 -rotate-12 translate-x-0.5" />
          </div>
          <div className="space-y-1 text-right">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-black text-white font-serif">
                تطبيق المفرغ الذكي متاح الآن عبر تيليجرام
              </h4>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] text-emerald-300 font-bold">
                <Bell className="w-2.5 h-2.5" />
                رسمي
              </span>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed font-sans">
              أرسل التسجيلات الصوتية ومقاطع الفيديو من هاتفك مباشرة ليتم تفريغها وتحقيقها وتصديرها بملفات Word (DOCX) فورياً.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <a
            href={TELEGRAM_BOT_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-stone-950 font-black text-xs rounded-xl shadow-[0_4px_15px_rgba(16,185,129,0.25)] transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>بدء المحادثة مع البوت</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>
      </div>
    </div>
  );
};

