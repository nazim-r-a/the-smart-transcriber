import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Mic, 
  Sparkles, 
  Image as ImageIcon, 
  FileText, 
  FolderPlus, 
  BookOpen, 
  Wand2, 
  FileDown, 
  ArrowLeft,
  ArrowRight,
  Plus, 
  Sparkle,
  Layers,
  FileCheck,
  CheckCircle2,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { recordToolUsage } from '../lib/tools-tracker';
import { useLanguage } from '../lib/i18n';
import { toast } from 'sonner';
import ExportModal from '../components/ExportModal';

export default function ToolsPage() {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const isRtl = language === 'ar';
  
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState(() => {
    return localStorage.getItem('draft_project_name_tools') || '';
  });
  
  // Instant Book Formatting Modal & Input
  const [showExportModal, setShowExportModal] = useState(false);
  const [showInstantInputModal, setShowInstantInputModal] = useState(false);
  const [exportModalText, setExportModalText] = useState('');

  useEffect(() => {
    localStorage.setItem('draft_project_name_tools', newProjectName);
  }, [newProjectName]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim() || !auth.currentUser) return;
    try {
      const docRef = await addDoc(collection(db, `users/${auth.currentUser.uid}/projects`), {
        title: newProjectName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        userId: auth.currentUser.uid,
        status: 'active',
        lessonsCount: 0,
      });
      setIsCreatingProject(false);
      setNewProjectName('');
      localStorage.removeItem('draft_project_name_tools');
      recordToolUsage('create-project');
      navigate(`/projects/${docRef.id}`);
      toast.success(t('home.project.create.success'));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${auth.currentUser.uid}/projects`);
    }
  };

  const handleLaunchInstantExport = () => {
    if (!exportModalText.trim()) {
      toast.error(t('tools.instantBook.toastError'));
      return;
    }
    setShowInstantInputModal(false);
    setShowExportModal(true);
  };

  // Modern, clean tools list with unified aesthetic (no jarring square boxes)
  const coreTools = [
    {
      id: 'transcribe',
      path: '/transcribe',
      title: t('tools.transcribeTitle'),
      subtitle: t('tools.transcribeTag'),
      desc: t('tools.transcribeDesc'),
      icon: Mic,
      color: 'blue',
      glowClass: 'from-blue-500/10 via-blue-500/5 to-transparent',
      borderHover: 'hover:border-blue-500/40',
      badgeColor: 'text-blue-400',
      buttonText: isRtl ? 'بدء التفريغ الصوتي والمرئي' : 'Start Audio/Video Transcription',
      features: isRtl ? [
        'تفريغ المحاضرات والدروس الطويلة حتى ساعتين',
        'تقسيم تلقائي ومنطقي للفقرات حسب انتقال المعاني',
        'تصدير مباشر إلى Word (DOCX) وتوقيت ترجمة SRT'
      ] : [
        'Transcription of lectures & sermons up to 2 hours',
        'Intelligent paragraph breaks by thematic shift',
        'Export to Word (DOCX) and synchronized SRT'
      ]
    },
    {
      id: 'correct',
      path: '/correct',
      title: t('tools.correct.label'),
      subtitle: t('tools.correct.tag'),
      desc: t('tools.correct.desc'),
      icon: Sparkles,
      color: 'amber',
      glowClass: 'from-amber-500/10 via-amber-500/5 to-transparent',
      borderHover: 'hover:border-amber-500/40',
      badgeColor: 'text-amber-400',
      buttonText: isRtl ? 'تدقيق وتنسيق النص' : 'Correct & Style Text',
      features: isRtl ? [
        'ضبط التشكيل الكامل أو الجزئي بدقة نحوية فائقة',
        'عزو الآيات بين أقواس مزهرة ﴿...﴾ وتخريج الأحاديث',
        'تنسيق هرمي على نمط الكتب والمصنفات العلمية'
      ] : [
        'Full or partial vocalization (Tashkeel)',
        'Quranic verse citing and Hadith takhrij',
        'Scholarly book typesetting with footnotes'
      ]
    },
    {
      id: 'image-ocr',
      path: '/image-ocr',
      title: t('tools.image-ocr.label'),
      subtitle: t('tools.image-ocr.tag'),
      desc: t('tools.image-ocr.desc'),
      icon: ImageIcon,
      color: 'emerald',
      glowClass: 'from-emerald-500/10 via-emerald-500/5 to-transparent',
      borderHover: 'hover:border-emerald-500/40',
      badgeColor: 'text-emerald-400',
      buttonText: isRtl ? 'استخراج النص من الصورة' : 'Extract Text From Image',
      features: isRtl ? [
        'قراءة صور المخطوطات والكتب المطبوعة القديمة والحديثة',
        'تمييز الجداول والشروح والهوامش بدقة بصرية متقدمة',
        'تحويل فوري إلى نص محرر قابل للنسخ والتصدير'
      ] : [
        'Read classical manuscripts and printed book scans',
        'Visual recognition of tables, borders, and margins',
        'Instant editable text output for citation'
      ]
    },
    {
      id: 'pdf-analysis',
      path: '/pdf-analysis',
      title: t('tools.pdf-analysis.label'),
      subtitle: t('tools.pdf-analysis.tag'),
      desc: t('tools.pdf-analysis.desc'),
      icon: FileText,
      color: 'teal',
      glowClass: 'from-teal-500/10 via-teal-500/5 to-transparent',
      borderHover: 'hover:border-teal-500/40',
      badgeColor: 'text-teal-400',
      buttonText: isRtl ? 'تحليل وإعادة هيكلة PDF' : 'Reconstruct & Clean PDF',
      features: isRtl ? [
        'فصل هوامش الصفحات وأرقامها عن المتن الأصلي للكتاب',
        'إعادة بناء المستند كملف نصي موحد ومنظم',
        'تبييض الصفحات المصورة وتجهيزها للنشر الرقمي'
      ] : [
        'Isolate margins and page numbers from main body',
        'Reconstruct document into unified continuous flow',
        'Clean scanned text for digital publication'
      ]
    },
    {
      id: 'view-projects',
      path: '/projects',
      title: t('tools.viewProjectsTitle'),
      subtitle: t('tools.view-projects.tag'),
      desc: t('tools.view-projects.desc'),
      icon: BookOpen,
      color: 'indigo',
      glowClass: 'from-indigo-500/10 via-indigo-500/5 to-transparent',
      borderHover: 'hover:border-indigo-500/40',
      badgeColor: 'text-indigo-400',
      buttonText: isRtl ? 'استعراض أرشيف المشاريع' : 'Browse Projects Archive',
      features: isRtl ? [
        'أرشفة سلاسل المحاضرات والدروس في مجلدات موحدة',
        'متابعة نسب إنجاز التفريغ والتدقيق لكل درس',
        'تصدير جماعي أو فردي للمواد المكتملة'
      ] : [
        'Archive lecture series into categorized folders',
        'Track transcription completion for each lesson',
        'Batch export of scholarly series'
      ]
    },
    {
      id: 'instant-book',
      action: () => setShowInstantInputModal(true),
      title: isRtl ? 'محول الكتب والتنسيق الفوري' : 'Instant Book Typesetting',
      subtitle: t('tools.instantBook.tag'),
      desc: t('tools.instantBook.desc'),
      icon: Wand2,
      color: 'amber',
      glowClass: 'from-amber-500/10 via-amber-500/5 to-transparent',
      borderHover: 'hover:border-amber-500/40',
      badgeColor: 'text-amber-400',
      buttonText: isRtl ? 'فتح لوحة التنسيق الفوري' : 'Open Typesetting Studio',
      features: isRtl ? [
        'معاينة حية لشكل الكتاب وهوامشه وزخارفه الإسلامية',
        'توليد ملف Word منسق بالخطوط التقليدية المعتمدة',
        'تصدير فوري بدون الحاجة لإنشاء مشروع مسبق'
      ] : [
        'Live preview of book margins and Islamic motifs',
        'Generate Word document with verified font sets',
        'Instant export without creating a project'
      ]
    }
  ];

  return (
    <div className="space-y-8 pb-20 relative" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Refined Glass Header */}
      <header className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white/[0.02] backdrop-blur-md border border-white/10 p-5 sm:p-8 md:p-10 shadow-[0_20px_40px_rgba(0,0,0,0.4)]">
        <div className="absolute inset-0 islamic-pattern-bg opacity-[0.025] pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Sparkle className="w-3.5 h-3.5 text-amber-400 animate-spin-slow" />
              <span>{t('tools.badge')}</span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="text-stone-400">{isRtl ? 'منصة العمليات الشاملة' : 'Comprehensive Suite'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black font-serif leading-tight text-white">
              {t('tools.title')}
            </h1>
            <p className="text-stone-300 text-xs sm:text-sm md:text-base leading-relaxed font-sans font-medium">
              {t('tools.description')}
            </p>
          </div>

          {/* Quick Header Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setIsCreatingProject(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-emerald-900/30 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <FolderPlus className="w-4 h-4 text-emerald-200" />
              <span>{t('tools.createProjectTitle')}</span>
            </button>
            <button
              onClick={() => setShowInstantInputModal(true)}
              className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-stone-200 hover:text-white border border-white/10 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Wand2 className="w-4 h-4 text-amber-400" />
              <span>{isRtl ? 'تنسيق كتاب فوري' : 'Instant Book'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Project Creator Form inline modal card */}
      <AnimatePresence>
        {isCreatingProject && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -15 }}
            className="p-6 rounded-2xl bg-stone-900/90 border border-teal-500/30 shadow-2xl relative overflow-hidden text-white backdrop-blur-xl"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-teal-400" />
                <h2 className="text-base font-black font-serif text-white">{t('tools.createProjectDialogTitle')}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreatingProject(false);
                  setNewProjectName('');
                  localStorage.removeItem('draft_project_name_tools');
                }}
                className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateProject} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder={t('tools.createProjectPlaceholder')}
                className="flex-1 px-4 py-3 bg-black/40 border border-white/10 rounded-xl focus:ring-1 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all text-xs sm:text-sm text-white placeholder-stone-500 font-sans"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!newProjectName.trim()}
                  className="px-5 py-3 bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 text-xs shadow-lg cursor-pointer"
                >
                  {t('tools.createProjectSave')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingProject(false);
                    setNewProjectName('');
                    localStorage.removeItem('draft_project_name_tools');
                  }}
                  className="px-4 py-3 bg-white/5 text-stone-300 border border-white/10 font-medium rounded-xl hover:bg-white/10 transition-colors text-xs cursor-pointer"
                >
                  {t('profile.cancel')}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean, Unified Tools Directory (Eliminates the clunky nested boxes) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-stone-300 text-xs font-bold font-sans">
            <Layers className="w-4 h-4 text-emerald-400" />
            <span>{isRtl ? 'منظومة الأدوات المتخصصة' : 'Specialized Tools Catalog'}</span>
          </div>
          <span className="text-[11px] text-stone-500 font-mono">
            {coreTools.length} {isRtl ? 'أدوات نشطة' : 'Active Tools'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {coreTools.map((tool) => {
            const Icon = tool.icon;
            
            const cardInner = (
              <div className={`h-full flex flex-col justify-between p-6 rounded-2xl bg-stone-900/40 hover:bg-stone-900/70 border border-white/5 ${tool.borderHover} transition-all duration-300 backdrop-blur-md relative overflow-hidden group shadow-lg shadow-black/20`}>
                {/* Subtle Ambient Radial Glow */}
                <div className={`absolute top-0 right-0 w-44 h-44 bg-gradient-to-bl ${tool.glowClass} blur-2xl pointer-events-none opacity-40 group-hover:opacity-75 transition-opacity`} />
                
                <div className="relative z-10 space-y-4">
                  {/* Card Header: Icon & Category Label */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors bg-white/5 group-hover:bg-white/10 text-stone-200`}>
                        <Icon className="w-5 h-5 group-hover:scale-110 transition-transform duration-300" />
                      </div>
                      <div>
                        <span className={`text-[11px] font-bold ${tool.badgeColor} tracking-normal`}>
                          {tool.subtitle}
                        </span>
                        <h2 className="text-base sm:text-lg font-black text-white font-serif group-hover:text-stone-100 transition-colors">
                          {tool.title}
                        </h2>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-stone-300 text-xs leading-relaxed font-sans line-clamp-3">
                    {tool.desc}
                  </p>

                  {/* Highlights / Features List */}
                  <div className="pt-2 border-t border-white/5 space-y-1.5">
                    {tool.features.map((feature, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-[11px] text-stone-400 font-sans">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400/80 shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Action Button */}
                <div className="relative z-10 pt-5 mt-4 border-t border-white/5 flex items-center justify-between text-xs font-bold text-stone-200 group-hover:text-white">
                  <span>{tool.buttonText}</span>
                  <div className="w-7 h-7 rounded-lg bg-white/5 group-hover:bg-white/15 flex items-center justify-center transition-all">
                    {isRtl ? (
                      <ArrowLeft className="w-3.5 h-3.5 text-stone-400 group-hover:text-white group-hover:-translate-x-0.5 transition-transform" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
                    )}
                  </div>
                </div>
              </div>
            );

            if (tool.path) {
              return (
                <Link
                  key={tool.id}
                  to={tool.path}
                  onClick={() => recordToolUsage(tool.id)}
                  className="block h-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl"
                >
                  {cardInner}
                </Link>
              );
            }

            return (
              <button
                key={tool.id}
                type="button"
                onClick={tool.action}
                className="block h-full text-start cursor-pointer w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl"
              >
                {cardInner}
              </button>
            );
          })}
        </div>
      </div>

      {/* Discrete Instant Book Input Modal (Replaces the raw embedded textarea box) */}
      <AnimatePresence>
        {showInstantInputModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="w-full max-w-xl bg-stone-900 border border-white/10 rounded-2xl p-6 shadow-2xl space-y-4 relative text-stone-100"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-black font-serif text-white">
                    {t('tools.instantBook.title')}
                  </h3>
                </div>
                <button
                  onClick={() => setShowInstantInputModal(false)}
                  className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-stone-300 font-sans leading-relaxed">
                {t('tools.instantBook.desc')}
              </p>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-stone-400 font-sans">
                  {isRtl ? 'المحتوى المراد تنسيقه وتصديره:' : 'Content to format and export:'}
                </label>
                <textarea
                  value={exportModalText}
                  onChange={(e) => setExportModalText(e.target.value)}
                  placeholder={t('tools.instantBook.placeholder')}
                  className="w-full h-44 p-3.5 bg-black/50 rounded-xl border border-white/10 focus:ring-1 focus:ring-amber-500 focus:border-amber-500 outline-none text-xs text-white leading-relaxed resize-none font-sans placeholder:text-stone-600"
                  dir="auto"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-stone-500 font-mono">
                  {exportModalText.trim().length} {isRtl ? 'حرف' : 'chars'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowInstantInputModal(false)}
                    className="px-4 py-2 bg-white/5 hover:bg-white/10 text-stone-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    {t('profile.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleLaunchInstantExport}
                    disabled={!exportModalText.trim()}
                    className="px-5 py-2 bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-stone-950 font-black rounded-xl text-xs transition-all shadow-md disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{t('tools.instantBook.button')}</span>
                    <Wand2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Live Export Formatter Modal Overlay */}
      <AnimatePresence>
        {showExportModal && (
          <ExportModal
            text={exportModalText}
            originalText=""
            onClose={() => setShowExportModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
