import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot, writeBatch, doc, getDocs, deleteDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { User, History, Mic, Edit3, ChevronRight, Calendar, Loader2, LogOut, Maximize2, X, Trash2, AlertTriangle, Copy, Check, Download, FileText, Share2, Palette, ExternalLink, Sparkles, Shield, Award, BookOpen, Clock, TrendingUp, Quote, Bell, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';
import { ThemeSettings } from './ThemeSettings';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../lib/i18n';
import InstallPwaButton from './InstallPwaButton';

function Tooltip({ children, text }: { children: React.ReactNode; text: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative flex items-center justify-center" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 5, scale: 0.95 }}
            className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-stone-950 text-white border border-white/10 text-[10px] rounded-lg shadow-lg whitespace-nowrap z-50 pointer-events-none font-sans"
          >
            {text}
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-stone-950" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface ProfileProps {
  user: any;
  onLogout: () => void;
  onReuse?: (text: string, type: string) => void;
  onExport?: (text: string) => void;
}

interface HistoryItem {
  id: string;
  originalText: string;
  processedText: string;
  type: string;
  createdAt: any;
}

export default function Profile({ user, onLogout, onReuse, onExport }: ProfileProps) {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [draftsList, setDraftsList] = useState<any[]>([]);

  // Bot Broadcast states
  const [broadcastText, setBroadcastText] = useState('📣 السلام عليكم ورحمة الله وبركاته،\n\nبفضل الله تعالى وعونه، تم الانتهاء من أعمال الصيانة والتحديث لبوت «المفرغ الذكي» على تيليجرام وعاد للعمل بكامل طاقته وسرعته المعهودة 🚀.\n\nيمكنكم الآن استخدامه وتفريغ دروسكم ومحاضراتكم وملفاتكم العلمية والشرعية بكل سهولة ويسر كما تشاءون.\n\nنسأل الله أن ينفع بنا وبكم، ولا تنسوا الانضمام لقنوات دار العلم الدعوية ونشرها احتساباً للأجر 🌸.');
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<{ successCount: number; failedCount: number; totalUsers: number } | null>(null);

  const handleSendBroadcast = async () => {
    if (!broadcastText.trim()) {
      toast.error('الرجاء كتابة نص التعميم');
      return;
    }
    
    setIsSendingBroadcast(true);
    setBroadcastResult(null);
    
    try {
      const idToken = typeof user?.getIdToken === 'function' ? await user.getIdToken().catch(() => '') : '';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (idToken) {
        headers['Authorization'] = `Bearer ${idToken}`;
      }

      const response = await fetch('/api/telegram/broadcast', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: broadcastText,
          email: user?.email,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'فشل إرسال التعميم');
      }

      setBroadcastResult({
        successCount: data.successCount,
        failedCount: data.failedCount,
        totalUsers: data.totalUsers,
      });
      toast.success('تم إرسال التعميم بنجاح لجميع المستخدمين النشطين!');
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ أثناء إرسال التعميم');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShare = async (text: string) => {
    if (!text) return;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('profile.shareTitle'),
          text: text,
          url: window.location.href,
        });
      } catch (err) {
        // Ignore abort errors
      }
    } else {
      navigator.clipboard.writeText(text);
      toast.success(t('profile.shareManual'));
    }
  };

  useEffect(() => {
    if (!user) return;

    const path = `users/${user.uid}/processedTexts`;
    const colRef = collection(db, path);

    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const items: HistoryItem[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        items.push({
          id: doc.id,
          originalText: data.originalText,
          processedText: data.processedText,
          type: data.type || 'transcription', // Default to transcription for older records
          createdAt: data.createdAt,
        });
      });
      items.sort((a, b) => {
        const getT = (x: any) => x?.createdAt?.toMillis ? x.createdAt.toMillis() : (x?.createdAt ? new Date(x.createdAt).getTime() : 0);
        return getT(b) - getT(a);
      });
      setHistory(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Fetch saved drafts for comprehensive calculation
  useEffect(() => {
    if (!user) return;
    const qDrafts = query(
      collection(db, `users/${user.uid}/drafts`),
      orderBy('updatedAt', 'desc')
    );
    const unsubscribe = onSnapshot(qDrafts, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      setDraftsList(list);
    }, (error) => {
      console.warn('Drafts subscription warning:', error);
    });

    return () => unsubscribe();
  }, [user]);

  // Aggregate stats: Total audio minutes transcribed & Total pages processed
  const statsData = React.useMemo(() => {
    let audioMinutes = 0;
    let pagesProcessed = 0;
    let totalWords = 0;

    // Aggregate from processedTexts (history)
    history.forEach((item: any) => {
      const text = item.processedText || item.originalText || '';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      totalWords += words;

      if (item.durationMinutes) {
        audioMinutes += Number(item.durationMinutes);
      } else if (item.type === 'transcription' || item.type === 'audio') {
        const estMinutes = Math.max(1, Math.round(words / 130));
        audioMinutes += estMinutes;
      }

      if (item.pageCount) {
        pagesProcessed += Number(item.pageCount);
      } else if (item.type === 'pdf' || item.type === 'image' || item.type === 'ocr') {
        const estPages = Math.max(1, Math.ceil(words / 250));
        pagesProcessed += estPages;
      } else if (words > 0) {
        const estPages = Math.ceil(words / 250);
        pagesProcessed += estPages;
      }
    });

    // Aggregate from drafts
    draftsList.forEach((item: any) => {
      const text = item.content || item.transcription || item.originalText || '';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      totalWords += words;

      if (item.durationMinutes) {
        audioMinutes += Number(item.durationMinutes);
      } else if (item.type === 'transcription') {
        const estMinutes = Math.max(1, Math.round(words / 130));
        audioMinutes += estMinutes;
      }

      if (item.pageCount) {
        pagesProcessed += Number(item.pageCount);
      } else if (words > 0) {
        const estPages = Math.ceil(words / 250);
        pagesProcessed += estPages;
      }
    });

    // Aggregate from local cached PDF if present
    const cachedPdf = localStorage.getItem('davetk_pdf_reconstructed_text');
    if (cachedPdf && cachedPdf.trim()) {
      const pdfWords = cachedPdf.trim().split(/\s+/).length;
      pagesProcessed += Math.max(1, Math.ceil(pdfWords / 250));
      totalWords += pdfWords;
    }

    // Determine Dawah honor rank badge
    let rankBadge = "طالب علم مجتهد";
    let rankDescription = "بداية مباركة في طريق تقييد الشواهد ونشر المعرفة";
    
    if (audioMinutes >= 120 || pagesProcessed >= 50 || totalWords >= 20000) {
      rankBadge = "سفير الحكمة والبيان 🌟";
      rankDescription = "أثر علمي ودعوي راسخ في تفريغ وتبييض متون الشريعة";
    } else if (audioMinutes >= 45 || pagesProcessed >= 20 || totalWords >= 8000) {
      rankBadge = "حافظ الأثر العلمي 📜";
      rankDescription = "همة عالية في خدمة المجالس والكتب وتوثيق الدروس";
    } else if (audioMinutes >= 15 || pagesProcessed >= 5 || totalWords >= 2000) {
      rankBadge = "جامع الفوائد والدرر 💎";
      rankDescription = "خطوات متقدمة في تقييد صيد العلم وحفظه من الضياع";
    }

    return {
      audioMinutes,
      pagesProcessed,
      totalWords,
      totalRecords: history.length + draftsList.length,
      rankBadge,
      rankDescription
    };
  }, [history, draftsList]);


  const handleClearHistory = async () => {
    if (!auth.currentUser) return;
    setIsClearing(true);
    try {
      const q = query(collection(db, `users/${auth.currentUser.uid}/processedTexts`));
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      setShowClearConfirm(false);
      toast.success('تم مسح سجل المحفوظات بالكامل');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${auth.currentUser.uid}/processedTexts`);
    } finally {
      setIsClearing(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!auth.currentUser) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, `users/${auth.currentUser.uid}/processedTexts`, id));
      setDeleteConfirmId(null);
      if (selectedItem?.id === id) {
        setSelectedItem(null);
      }
      toast.success('تم حذف السجل بنجاح');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${auth.currentUser.uid}/processedTexts/${id}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedItems(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const historyTypes = [
    { id: 'drafts', label: t('profile.savedDrafts'), icon: FileText, color: 'text-emerald-300', bg: 'bg-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.1)] border border-emerald-500/20', path: '/drafts' },
    { id: 'theme', label: t('profile.themeCustomization'), icon: Palette, color: 'text-teal-300', bg: 'bg-teal-500/20 shadow-[0_0_10px_rgba(20,184,166,0.1)] border border-teal-500/20' },
  ];

  const filteredHistory = activeTab && activeTab !== 'drafts'
    ? history.filter(item => {
        const matchesTab = item.type === activeTab;
        const matchesSearch = item.originalText.includes(searchQuery) || item.processedText.includes(searchQuery);
        
        const itemDate = item.createdAt?.toDate ? item.createdAt.toDate() : new Date(item.createdAt);
        const start = startDate ? new Date(startDate) : null;
        const end = endDate ? new Date(endDate) : null;
        
        if (start) start.setHours(0, 0, 0, 0);
        if (end) end.setHours(23, 59, 59, 999);
        
        const matchesDate = (!start || itemDate >= start) && (!end || itemDate <= end);
        
        return matchesTab && matchesSearch && matchesDate;
      }) 
    : [];

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  return (
    <div className="bg-white/[0.03] backdrop-blur-xl rounded-[2.5rem] border border-white/10 overflow-hidden min-h-[600px] shadow-[0_30px_60px_rgba(0,0,0,0.5)] text-white relative">
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
      
      <div className="p-6 border-b border-white/10 bg-white/5 flex justify-between items-center relative z-10">
        <h2 className="font-extrabold text-white flex items-center gap-2.5 text-lg font-serif">
          <User className="w-5 h-5 text-emerald-400" />
          {t('profile.title')}
        </h2>
        <div className="flex items-center gap-2">
          <InstallPwaButton />
          <Tooltip text={t('profile.clearHistoryTooltip')}>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowClearConfirm(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-stone-200 hover:bg-white/10 rounded-xl transition-all hidden sm:flex bg-white/5 border border-white/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-stone-300" />
              {t('profile.clearHistory')}
            </motion.button>
          </Tooltip>
          <Tooltip text={t('profile.logoutTooltip')}>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-red-300 bg-red-500/10 border border-red-500/25 hover:bg-red-500/20 rounded-xl transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline-block">{t('profile.logout')}</span>
            </motion.button>
          </Tooltip>
        </div>
      </div>

      <div className="p-6 relative z-10 space-y-6">
        <div className="flex flex-col md:flex-row items-center gap-5 p-5 bg-white/[0.02] rounded-[2rem] border border-white/10">
          <div className="w-16 h-16 bg-gradient-to-tr from-emerald-500/20 to-teal-500/20 border border-white/10 rounded-2xl flex items-center justify-center text-emerald-400 p-0.5 shadow-lg">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="Profile" className="w-full h-full rounded-2xl object-cover" referrerPolicy="no-referrer" />
            ) : (
              <User className="w-8 h-8" />
            )}
          </div>
          <div className={`text-center ${language === 'ar' ? 'md:text-right' : 'md:text-left'}`}>
            <h3 className="font-black text-xl text-white font-serif">{user?.displayName || t('profile.guestUser')}</h3>
            <p className="text-stone-300 text-sm mt-0.5">{user?.email || t('profile.noEmail')}</p>
          </div>
          <div className={`${language === 'ar' ? 'mr-auto' : 'ml-auto'} flex items-center gap-1.5 text-xs bg-emerald-500/15 border border-emerald-500/25 rounded-full px-3 py-1 font-bold`}>
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            {t('profile.activeAccountBadge')}
          </div>
        </div>

        {/* Dawah Encouraging Mini Statistics Dashboard */}
        <div className="p-6 rounded-[2.5rem] border border-emerald-500/25 bg-gradient-to-br from-[#042d28]/90 via-[#03221e]/85 to-[#021815]/90 relative overflow-hidden shadow-[0_20px_50px_rgba(4,45,40,0.4)] text-right" dir="rtl">
          {/* Ambient Glows */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-white/10 pb-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shadow-md">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="font-black text-lg text-white font-serif flex items-center gap-2">
                  حصاد التفريغ والأثر الدعوي
                  <span className="text-[10px] font-sans font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300">
                    بركة الأثر 🌸
                  </span>
                </h3>
                <p className="text-xs text-stone-300 font-medium font-sans">إحصائيات إنجازك في خدمة وتقييد المحتوى العلمي والشرعي</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 self-start sm:self-auto bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-xl text-xs font-bold text-amber-300 font-serif shadow-sm">
              <Award className="w-4 h-4 text-amber-400" />
              <span>الرتبة: {statsData.rankBadge}</span>
            </div>
          </div>

          {/* Encouraging Hadith / Dawah Quote Box */}
          <div className="p-4 rounded-2xl bg-black/40 border border-emerald-500/20 mb-6 relative overflow-hidden shadow-inner">
            <div className="flex items-start gap-3">
              <Quote className="w-5 h-5 text-amber-400/80 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-black text-amber-300 font-serif leading-relaxed">
                  «مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»
                </p>
                <p className="text-xs text-stone-300 leading-relaxed font-sans">
                  هنيئاً لك هذا المحصول المبارك في تقييد وتبييض متون العلم. كل دقيقة صوّتت مفرغة وسطر محبّر هو صدقة جارية ونفع مستمر بإذن الله.
                </p>
              </div>
            </div>
          </div>

          {/* 4 Cards Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 relative z-10">
            {/* Card 1: Total Audio Minutes */}
            <motion.div
              whileHover={{ y: -3 }}
              className="p-4 rounded-2xl bg-white/[0.03] border border-emerald-500/20 hover:border-emerald-500/40 transition-all flex flex-col justify-between space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-stone-300 text-xs font-bold font-serif">دقائق الصوت المفرغة</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Mic className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-black text-emerald-400 font-mono tracking-tight">
                  {statsData.audioMinutes} <span className="text-xs font-serif font-bold text-stone-300">دقيقة</span>
                </div>
                <p className="text-[10px] text-stone-400 mt-1 font-sans">تفريغ صوتي متقن للمجالس</p>
              </div>
            </motion.div>

            {/* Card 2: Processed Pages */}
            <motion.div
              whileHover={{ y: -3 }}
              className="p-4 rounded-2xl bg-white/[0.03] border border-teal-500/20 hover:border-teal-500/40 transition-all flex flex-col justify-between space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-stone-300 text-xs font-bold font-serif">الصفحات المعالجة</span>
                <div className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-500/20 text-teal-400 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-black text-teal-300 font-mono tracking-tight">
                  {statsData.pagesProcessed} <span className="text-xs font-serif font-bold text-stone-300">صفحة</span>
                </div>
                <p className="text-[10px] text-stone-400 mt-1 font-sans">كتب ومستندات محققة</p>
              </div>
            </motion.div>

            {/* Card 3: Total Words */}
            <motion.div
              whileHover={{ y: -3 }}
              className="p-4 rounded-2xl bg-white/[0.03] border border-blue-500/20 hover:border-blue-500/40 transition-all flex flex-col justify-between space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-stone-300 text-xs font-bold font-serif">المفردات والكلمات</span>
                <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/20 text-blue-400 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-black text-blue-300 font-mono tracking-tight">
                  {statsData.totalWords.toLocaleString('ar-EG')} <span className="text-xs font-serif font-bold text-stone-300">كلمة</span>
                </div>
                <p className="text-[10px] text-stone-400 mt-1 font-sans">مادة علمية محبرة ومشكولة</p>
              </div>
            </motion.div>

            {/* Card 4: Honor Rank Badge */}
            <motion.div
              whileHover={{ y: -3 }}
              className="p-4 rounded-2xl bg-white/[0.03] border border-amber-500/20 hover:border-amber-500/40 transition-all flex flex-col justify-between space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-stone-300 text-xs font-bold font-serif">وسام خدمة العلم</span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/20 text-amber-400 flex items-center justify-center">
                  <Award className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-sm font-black text-amber-300 font-serif truncate">
                  {statsData.rankBadge}
                </div>
                <p className="text-[10px] text-stone-400 mt-1 font-sans line-clamp-1">{statsData.rankDescription}</p>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Admin Broadcast Section */}
        {Boolean(import.meta.env.VITE_ADMIN_EMAIL) && user?.email?.toLowerCase() === String(import.meta.env.VITE_ADMIN_EMAIL).trim().toLowerCase() && (
          <div className="p-6 rounded-[2rem] border border-amber-500/30 bg-amber-500/5 relative overflow-hidden shadow-lg text-start">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-white font-serif">لوحة الإدارة: تعميم بوت تيليجرام 📣</h3>
                <p className="text-xs text-amber-200/85 font-sans">ميزة حصرية لمالك البوت لإرسال رسائل جماعية فورية للمستخدمين</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-300 mb-1.5">محتوى الرسالة (يدعم تنسيق HTML لتيليجرام):</label>
                <textarea
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  rows={6}
                  placeholder="اكتب هنا الرسالة الدعوية أو الخدمية التي تود تعميمها على كافة مستخدمي البوت..."
                  className="w-full p-4 rounded-xl border border-white/10 bg-black/30 text-white placeholder-stone-500 text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all leading-relaxed custom-scrollbar font-sans"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-stone-400">
                  ⚠️ سيتم الإرسال لجميع المستخدمين المسجلين والنشطين فوراً.
                </div>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleSendBroadcast}
                  disabled={isSendingBroadcast}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-extrabold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/15"
                >
                  {isSendingBroadcast ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>جاري تعميم الرسالة...</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" />
                      <span>إرسال تعميم فوري 🚀</span>
                    </>
                  )}
                </motion.button>
              </div>

              {broadcastResult && (
                <div className="mt-4 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-start space-y-1.5">
                  <h4 className="text-sm font-extrabold text-emerald-300 flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    تقرير الإرسال والمشاركة:
                  </h4>
                  <div className="grid grid-cols-3 gap-2 text-xs font-semibold text-stone-200 pt-1">
                    <div className="bg-white/5 p-2 rounded-lg text-center">
                      <p className="text-stone-400 font-bold mb-0.5">المستهدفين</p>
                      <p className="text-sm font-black text-white font-mono">{broadcastResult.totalUsers}</p>
                    </div>
                    <div className="bg-emerald-500/5 p-2 rounded-lg text-center">
                      <p className="text-emerald-400 font-bold mb-0.5">تم بنجاح</p>
                      <p className="text-sm font-black text-emerald-300 font-mono">{broadcastResult.successCount}</p>
                    </div>
                    <div className="bg-red-500/5 p-2 rounded-lg text-center">
                      <p className="text-red-400 font-bold mb-0.5">فشل</p>
                      <p className="text-sm font-black text-red-300 font-mono">{broadcastResult.failedCount}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Social Media Links Section */}
        <div>
          <h3 className="font-extrabold text-white mb-4 flex items-center gap-2.5 text-lg font-serif">
            <ExternalLink className="w-5 h-5 text-emerald-400" />
            {t('profile.darAlElmLinksTitle')}
          </h3>
          <motion.a
            href="https://linktr.ee/daral3elm1"
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ y: -4, scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className={`flex items-center justify-between p-5 rounded-[2rem] border border-white/10 bg-white/[0.02] hover:bg-white/10 transition-all group w-full ${language === 'ar' ? 'text-right' : 'text-left'}`}
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.15)] group-hover:rotate-3 transition-transform">
                <ExternalLink className="w-6 h-6" />
              </div>
              <div className={language === 'ar' ? 'text-right' : 'text-left'}>
                <h4 className="font-black text-lg text-white font-serif">{t('profile.darAlElmAccounts')}</h4>
                <p className="text-sm text-stone-300 mt-0.5 italic font-sans">{t('profile.darAlElmAccountsDesc')}</p>
              </div>
            </div>
            <div className="bg-white/10 p-2.5 rounded-full shadow-sm group-hover:bg-emerald-600 transition-colors">
              <ChevronRight className={`w-5 h-5 text-stone-300 group-hover:text-white transition-all ${language === 'ar' ? 'rotate-180' : ''}`} />
            </div>
          </motion.a>
        </div>

        <AnimatePresence mode="wait">
          {!activeTab ? (
            <motion.div
              key="menu"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-4"
            >
              <h3 className="font-extrabold text-white mb-4 flex items-center gap-2.5">
                <History className="w-5 h-5 text-stone-300" />
                {t('profile.usageHistory')}
              </h3>
              <div className="grid gap-4 md:grid-cols-3">
                {historyTypes.map((type) => {
                  const Icon = type.icon;
                  const count = type.id === 'theme'
                    ? ''
                    : history.filter(h => h.type === type.id).length;
                  
                  // Use premium semantic glass effects
                  const glassClass = type.id === 'drafts' 
                    ? 'glass-blue hover:border-emerald-400/40' 
                    : 'glass-teal hover:border-teal-400/40';

                  return (
                    <Tooltip key={type.id} text={type.id === 'theme' ? t('profile.changeAppAppearance') : `${t('profile.showDetailsTooltip')} ${type.label}`}>
                      <motion.button
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => {
                          if (type.path) {
                            navigate(type.path);
                          } else {
                            setActiveTab(type.id);
                          }
                        }}
                        className={`flex flex-col justify-between p-6 rounded-[2rem] border border-white/5 bg-white/[0.02] transition-all group h-44 w-full text-right cursor-pointer ${glassClass} ${language === 'ar' ? 'text-right' : 'text-left'}`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${type.bg}`}>
                            <Icon className="w-6 h-6 text-white" />
                          </div>
                          <ChevronRight className={`w-5 h-5 text-stone-300 group-hover:text-white transition-colors ${language === 'ar' ? 'rotate-180' : ''}`} />
                        </div>
                        <div className="mt-auto space-y-1">
                          <h4 className="font-extrabold text-base text-white font-serif">{type.label}</h4>
                          {type.id === 'drafts' && <p className="text-xs text-stone-300 font-sans">{t('drafts.desc')}</p>}
                          {type.id === 'theme' && <p className="text-xs text-stone-300 font-sans">{t('profile.changeAppAppearance')}</p>}
                        </div>
                      </motion.button>
                    </Tooltip>
                  );
                })}
              </div>

              {/* General Settings & Privacy Section */}
              <div className="mt-8 pt-6 border-t border-white/5 text-start">
                <h3 className="font-extrabold text-white mb-4 flex items-center gap-2.5 text-lg font-serif">
                  <Shield className="w-5 h-5 text-emerald-400" />
                  {language === 'ar' ? 'الإعدادات والخصوصية' : 'Settings & Privacy'}
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => navigate('/privacy')}
                    className="flex items-center justify-between p-5 rounded-[2rem] border border-white/5 bg-white/[0.02] hover:bg-white/5 transition-all group w-full cursor-pointer glass-teal text-right"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-emerald-500/20 text-emerald-300 border border-emerald-500/10">
                        <FileText className="w-6 h-6 text-emerald-400" />
                      </div>
                      <div className="text-right">
                        <h4 className="font-extrabold text-base text-white font-serif">سياسة الخصوصية وحقوق الاستخدام</h4>
                        <p className="text-xs text-stone-300 mt-0.5">شروط الخدمة، حماية البيانات، والترخيص التجاري</p>
                      </div>
                    </div>
                    <ChevronRight className={`w-5 h-5 text-stone-300 group-hover:text-emerald-400 transition-colors ${language === 'ar' ? 'rotate-180' : ''}`} />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <Tooltip text={t('profile.backToListTooltip')}>
                <motion.button
                  whileHover={{ x: language === 'ar' ? -4 : 4 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setActiveTab(null)}
                  className="flex items-center gap-1.5 text-stone-300 hover:text-white mb-6 transition-all font-bold text-sm bg-white/5 border border-white/10 px-4 py-2 rounded-xl"
                >
                  <ChevronRight className={`w-4 h-4 ${language === 'ar' ? '' : 'rotate-180'}`} />
                  {t('profile.backToList')}
                </motion.button>
              </Tooltip>
              
              <div className="flex items-center gap-3 mb-6">
                {(() => {
                  const typeInfo = historyTypes.find(t => t.id === activeTab);
                  const Icon = typeInfo?.icon || History;
                  return (
                    <>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${typeInfo?.bg}`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <h3 className="font-black text-white text-lg font-serif">{typeInfo?.label}</h3>
                    </>
                  );
                })()}
              </div>

              {activeTab === 'theme' ? (
                <ThemeSettings />
              ) : (
                <>
                  <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                      type="text"
                      placeholder={t('profile.searchPlaceholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="md:col-span-2 w-full p-4 rounded-xl border border-white/10 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all bg-black/20 text-white placeholder-stone-500"
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-stone-300 shrink-0">{t('profile.from')}</span>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full p-3.5 rounded-xl border border-white/10 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all bg-black/20 text-white"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-stone-300 shrink-0">{t('profile.to')}</span>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full p-3.5 rounded-xl border border-white/10 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all bg-black/20 text-white"
                      />
                    </div>
                  </div>

                  {loading ? (
                    <div className="flex justify-center py-12">
                      <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
                    </div>
                  ) : filteredHistory.length === 0 ? (
                    <div className="text-center py-16 bg-white/[0.02] rounded-[2.5rem] border border-white/10 border-dashed">
                      <History className="w-12 h-12 text-stone-400 mx-auto mb-3" />
                      <p className="text-stone-300 text-sm font-medium">{t('profile.noHistory')}</p>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[450px] overflow-y-auto pr-2 custom-scrollbar">
                      {filteredHistory.map((item) => {
                        const isExpanded = expandedItems[item.id];
                        const needsExpand = item.processedText.length > 150 || item.originalText.length > 150;
                        const glassClass = item.type === 'transcription' ? 'glass-blue' : 'glass-gold';

                        return (
                          <motion.div 
                            key={item.id} 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                            layout
                            className={`p-5 rounded-[2rem] border border-white/5 ${glassClass} pr-6 transition-all relative group flex flex-col`}
                          >
                            <Tooltip text={t('profile.showFullDetailsTooltip')}>
                              <button 
                                onClick={() => setSelectedItem(item)}
                                className={`absolute top-4 ${language === 'ar' ? 'left-4' : 'right-4'} p-2.5 bg-white/10 hover:bg-emerald-500/20 text-white rounded-xl opacity-0 group-hover:opacity-100 transition-all cursor-pointer border border-white/5`}
                              >
                                <Maximize2 className="w-4 h-4 text-white" />
                              </button>
                            </Tooltip>
                            
                            <div className="flex items-center gap-2 text-xs text-stone-300 mb-3 font-medium">
                              <Calendar className={`w-3.5 h-3.5 ${item.type === 'transcription' ? 'text-blue-400' : 'text-amber-400'}`} />
                              <span className="font-sans">{formatDate(item.createdAt)}</span>
                              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${item.type === 'transcription' ? 'bg-blue-500/10 border-blue-500/20 text-blue-300' : 'bg-amber-500/10 border-amber-500/20 text-amber-300'}`}>
                                {item.type === 'transcription' ? t('profile.operationType.transcription') : t('profile.operationType.correction')}
                              </span>
                            </div>

                            <div className="space-y-3">
                              <div>
                                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-normal mb-1 block font-sans">{t('profile.originalText')}</span>
                                <p className={`text-sm text-stone-200 bg-black/20 p-3 rounded-xl transition-all duration-300 font-medium ${isExpanded ? '' : 'line-clamp-2'}`}>
                                  {item.originalText}
                                </p>
                              </div>
                              <div>
                                <span className={`text-[10px] font-bold ${item.type === 'transcription' ? 'text-blue-400' : 'text-amber-400'} uppercase tracking-normal mb-1 block font-sans`}>{t('profile.result')}</span>
                                <div className="relative">
                                  <p className={`text-sm text-white ${item.type === 'transcription' ? 'bg-blue-500/5 border-blue-500/10' : 'bg-amber-500/5 border-amber-500/10'} border p-3 rounded-xl leading-relaxed font-serif transition-all duration-300 ${isExpanded ? '' : 'line-clamp-3'}`}>
                                    {item.processedText}
                                  </p>
                                  {needsExpand && (
                                    <button 
                                      onClick={(e) => toggleExpand(item.id, e)}
                                      className={`text-[11px] font-bold ${item.type === 'transcription' ? 'text-blue-300' : 'text-amber-300'} mt-2 hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-none outline-none`}
                                    >
                                      {isExpanded ? t('profile.showLess') : t('profile.showMore')}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                            
                            {/* Quick Actions */}
                            <div className="mt-5 pt-4 border-t border-white/5 flex flex-wrap items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                              <Tooltip text={t('profile.copyResultTooltip')}>
                                <button
                                  onClick={() => handleCopy(item.processedText, item.id)}
                                  className="flex-1 py-2 px-3 rounded-xl bg-white/5 border border-white/5 text-stone-200 text-xs font-semibold hover:bg-white/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                  {copiedId === item.id ? t('profile.copied') : t('profile.copy')}
                                </button>
                              </Tooltip>
                              <Tooltip text={t('profile.shareResultTooltip')}>
                                <button
                                  onClick={() => handleShare(item.processedText)}
                                  className="flex-1 py-2 px-3 rounded-xl bg-white/5 border border-white/5 text-stone-200 text-xs font-semibold hover:bg-white/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                  {t('profile.share')}
                                </button>
                              </Tooltip>
                              <Tooltip text={t('profile.exportTooltip')}>
                                <button
                                  onClick={() => onExport?.(item.processedText)}
                                  className="flex-1 py-2 px-3 rounded-xl bg-white/5 border border-white/5 text-stone-200 text-xs font-semibold hover:bg-white/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  {t('profile.export')}
                                </button>
                              </Tooltip>
                              <Tooltip text={t('profile.reuseTooltip')}>
                                <button
                                  onClick={() => onReuse?.(item.processedText, item.type)}
                                  className={`flex-[1.2] py-2 px-4 rounded-xl ${item.type === 'transcription' ? 'bg-blue-500/20 text-blue-300 border-blue-500/20 hover:bg-blue-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/20 hover:bg-amber-500/30'} border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer`}
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                  {t('profile.reuse')}
                                </button>
                              </Tooltip>
                              <Tooltip text={t('profile.deleteRecordTooltip')}>
                                <button
                                  onClick={() => setDeleteConfirmId(item.id)}
                                  className="p-2 rounded-xl bg-red-500/15 border border-red-500/25 text-red-300 hover:bg-red-500/25 transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </Tooltip>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Single Item Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              animate={{ opacity: 1, backdropFilter: 'blur(16px)' }}
              exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              transition={{ duration: 0.2 }}
              onClick={() => setDeleteConfirmId(null)}
              className="fixed inset-0 bg-black/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", damping: 28, stiffness: 200, mass: 1 }}
              className="relative w-full max-w-sm bg-[#042421]/90 text-white border border-white/10 rounded-[2.5rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] p-6 text-center backdrop-blur-3xl"
            >
              <div className="w-16 h-16 bg-red-500/15 border border-red-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8 text-red-400" />
              </div>
              <h3 className="font-extrabold text-lg text-white font-serif mb-2">{t('profile.deleteConfirmTitle')}</h3>
              <p className="text-stone-300 text-sm mb-6 leading-relaxed">{t('profile.deleteConfirmMessage')}</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 py-2.5 rounded-xl border border-white/10 text-stone-200 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {t('profile.cancel')}
                </button>
                <button
                  onClick={() => handleDeleteItem(deleteConfirmId)}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 border border-white/10 text-white hover:bg-red-500 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : t('profile.delete')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clear History Confirmation Modal */}
      <AnimatePresence>
        {showClearConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              animate={{ opacity: 1, backdropFilter: 'blur(16px)' }}
              exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              transition={{ duration: 0.2 }}
              onClick={() => setShowClearConfirm(false)}
              className="fixed inset-0 bg-black/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", damping: 28, stiffness: 200, mass: 1 }}
              className="relative w-full max-w-sm bg-[#042421]/90 text-white border border-white/10 rounded-[2.5rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] p-6 text-center backdrop-blur-3xl"
            >
              <div className="w-16 h-16 bg-red-500/15 border border-red-500/25 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-8 h-8 text-red-400" />
              </div>
              <h3 className="font-extrabold text-lg text-white font-serif mb-2">{t('profile.clearConfirmTitle')}</h3>
              <p className="text-stone-300 text-sm mb-6 leading-relaxed">{t('profile.clearConfirmMessage')}</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl border border-white/10 text-stone-200 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {t('profile.cancel')}
                </button>
                <button
                  onClick={handleClearHistory}
                  disabled={isClearing}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 border border-white/10 text-white hover:bg-red-500 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isClearing ? <Loader2 className="w-4 h-4 animate-spin" /> : t('profile.clearAll')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Full View Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              animate={{ opacity: 1, backdropFilter: 'blur(16px)' }}
              exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              transition={{ duration: 0.2 }}
              onClick={() => setSelectedItem(null)}
              className="fixed inset-0 bg-black/40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", damping: 28, stiffness: 200, mass: 1 }}
              className="relative w-full max-w-3xl max-h-[90vh] bg-[#042421]/90 text-white border border-white/10 rounded-[2.5rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden backdrop-blur-3xl"
            >
              <div className="p-4 border-b border-white/10 bg-white/5 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/10 border border-white/10">
                    {selectedItem.type === 'transcription' ? <Mic className="w-5 h-5 text-emerald-400" /> : <Edit3 className="w-5 h-5 text-amber-400" />}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-white font-serif">{t('profile.recordDetails')}</h3>
                    <p className="text-xs text-stone-300 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                      {formatDate(selectedItem.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="p-2 text-stone-300 hover:text-white bg-white/10 hover:bg-white/20 rounded-full transition-colors border border-white/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto space-y-6">
                <div>
                  <h4 className="font-extrabold text-white mb-3 flex items-center gap-2 font-serif">
                    <span className="w-2.5 h-2.5 rounded-full bg-stone-500" />
                    {t('profile.originalText')}
                  </h4>
                  <div className="bg-black/20 border border-white/5 p-4 rounded-xl text-stone-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                    {selectedItem.originalText}
                  </div>
                </div>
                
                <div>
                  <h4 className="font-extrabold text-white mb-3 flex items-center gap-2 font-serif">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    {t('profile.result')}
                  </h4>
                  <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl text-white text-sm leading-relaxed max-w-none shadow-inner markdown-body">
                    <ReactMarkdown>{selectedItem.processedText}</ReactMarkdown>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-white/10 bg-white/5 flex flex-wrap gap-2.5 shrink-0">
                <Tooltip text={t('profile.deleteRecordTooltip')}>
                  <button
                    onClick={() => setDeleteConfirmId(selectedItem.id)}
                    className="p-3 rounded-xl bg-red-500/15 border border-red-500/25 text-red-300 hover:bg-red-500/25 transition-all flex items-center justify-center cursor-pointer animate-pulse-once"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </Tooltip>
                
                <Tooltip text={t('profile.copyResultTooltip')}>
                  <button
                    onClick={() => handleCopy(selectedItem.processedText, selectedItem.id)}
                    className="flex-1 py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-stone-200 font-extrabold text-xs md:text-sm hover:bg-white/10 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedId === selectedItem.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    {copiedId === selectedItem.id ? t('profile.copied') : t('profile.copyResult')}
                  </button>
                </Tooltip>
                
                <Tooltip text={t('profile.exportTooltip')}>
                  <button
                    onClick={() => onExport?.(selectedItem.processedText)}
                    className="flex-1 py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-stone-200 font-extrabold text-xs md:text-sm hover:bg-white/10 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-emerald-400" />
                    {t('profile.exportAndDownload')}
                  </button>
                </Tooltip>
                
                <Tooltip text={t('profile.reuseTooltip')}>
                  <button
                    onClick={() => onReuse?.(selectedItem.processedText, selectedItem.type)}
                    className="flex-[1.5] py-3 px-4 rounded-xl bg-[#10B981] text-white font-extrabold text-xs md:text-sm hover:bg-emerald-600 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 border border-white/10 cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" />
                    {t('profile.reuse')}
                  </button>
                </Tooltip>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
