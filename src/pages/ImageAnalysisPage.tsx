import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  UploadCloud, 
  Sparkles, 
  Copy, 
  Share2, 
  FileText, 
  ArrowRight, 
  Image as ImageIcon, 
  Loader2, 
  Download, 
  Edit3, 
  Check, 
  Trash, 
  Eye, 
  FileDown, 
  Maximize2,
  RefreshCw,
  X,
  Columns,
  List,
  Keyboard,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { analyzeImage } from '../lib/gemini';
import { useLanguage } from '../lib/i18n';
import ExportModal from '../components/ExportModal';
import ReactMarkdown from 'react-markdown';

// Dynamic helper to extract headings for the Interactive table of contents
const getMarkdownHeadings = (markdownText: string) => {
  if (!markdownText) return [];
  const lines = markdownText.split('\n');
  const headings: { id: string; text: string; level: number }[] = [];
  
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) {
      const match = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (match) {
        const level = match[1].length;
        const text = match[2].trim();
        const id = text
          .trim()
          .replace(/\s+/g, '-')
          .replace(/[^\u0600-\u06FFa-zA-Z0-9-]/g, '');
        headings.push({ id, text, level });
      }
    }
  });
  return headings;
};

// Specialized Heading component to attach target selectors
const Heading = ({ level, children }: { level: number; children: React.ReactNode }) => {
  const textContent = (node: React.ReactNode): string => {
    if (!node) return '';
    if (typeof node === 'string') return node;
    if (typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textContent).join('');
    if (typeof node === 'object' && 'props' in node) {
      return textContent((node as any).props.children);
    }
    return '';
  };

  const text = textContent(children);
  const id = text
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9-]/g, '');

  const Tag = `h${level}` as any;
  
  return (
    <Tag id={id} className="scroll-mt-24 group relative">
      <a 
        href={`#${id}`} 
        onClick={(e) => {
          e.preventDefault();
          const target = document.getElementById(id);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }}
        className="absolute -right-5 opacity-0 group-hover:opacity-100 transition-opacity text-amber-500 font-sans font-light no-underline"
      >
        §
      </a>
      {children}
    </Tag>
  );
};

// Processing hints content to educate user
const PROCESSING_TIPS = [
  "اضغط على زر (تصدير احترافي) لحفظ المستند كملف Word منسق بهوامش بديعة وطباعة فاخرة.",
  "يمكنك استخدام زر (فهرس المحتوى التفاعلي) للتنقل السريع بين العناوين والانتقال الفوري للفقرات الطويلة.",
  "يتعرف محركنا تلقائياً وبدقة فائقة على الآيات القرآنية الكريمة ويقوم بتبويبها وتنسيقها تيسيراً لقراءتها.",
  "اختصار ذكي: يمكنك الضغط على Ctrl+S لنسخ النص كاملاً وحفظه، مما يفعل الحفظ التلقائي الفوري لمسودة مستندك.",
  "وضع الجودة الفائقة ممتاز لفك طلاسم الخطوط القديمة، ومطالعة المخطوطات الأثرية غير الواضحة بدقة علمية."
];

export default function ImageAnalysisPage({ user }: { user: any }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [highQuality, setHighQuality] = useState(false);
  const [mobileComparison, setMobileComparison] = useState(false);
  const [showTOC, setShowTOC] = useState(false);
  
  // Local state caching initialization for images
  const [extractedText, setExtractedText] = useState<string>(() => {
    return (location.state as any)?.reuseText || localStorage.getItem('davetk_image_reconstructed_text') || '';
  });
  const [cachedFileName, setCachedFileName] = useState<string>(() => {
    return localStorage.getItem('davetk_image_cached_file_name') || '';
  });
  const [hasCachedData, setHasCachedData] = useState<boolean>(() => {
    return !!((location.state as any)?.reuseText || localStorage.getItem('davetk_image_reconstructed_text'));
  });

  const [isEditMode, setIsEditMode] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [activeTipIndex, setActiveTipIndex] = useState(0);

  // Stats calculate helpers
  const getWordCount = (text: string) => {
    if (!text) return 0;
    return text.trim().split(/\s+/).filter(Boolean).length;
  };

  const getCharCount = (text: string) => {
    if (!text) return 0;
    return text.length;
  };

  const getReadingTime = (text: string) => {
    const words = getWordCount(text);
    if (words === 0) return '0 دقيقة';
    const minutes = words / 150;
    if (minutes < 1) {
      const seconds = Math.round(minutes * 60);
      if (seconds < 10) return 'أقل من ١٠ ثوانٍ';
      return `حوالي ${seconds} ثانية`;
    }
    const roundedMinutes = Math.ceil(minutes);
    if (roundedMinutes === 1) return 'دقيقة واحدة';
    if (roundedMinutes === 2) return 'دقيقتان';
    if (roundedMinutes >= 3 && roundedMinutes <= 10) return `${roundedMinutes} دقائق`;
    return `${roundedMinutes} دقيقة`;
  };

  // Cycle tips during processing
  useEffect(() => {
    if (!isProcessing) return;
    const interval = setInterval(() => {
      setActiveTipIndex((prev) => (prev + 1) % PROCESSING_TIPS.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [isProcessing]);

  // Keyboard Shortcuts integration
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmdOrCtrl = e.ctrlKey || e.metaKey;

      if (isCmdOrCtrl && e.key === 'Enter') {
        if (selectedFile && !isProcessing && !extractedText) {
          e.preventDefault();
          startAnalysis();
        }
      }

      if (isCmdOrCtrl && e.key.toLowerCase() === 's') {
        if (extractedText) {
          e.preventDefault();
          copyToClipboard();
          toast.success('تم نسخ النص لتقديم الدعم لعملك، مع حفظ المسودة في مستندك!');
        }
      }

      if (isCmdOrCtrl && e.key.toLowerCase() === 'e') {
        if (extractedText) {
          e.preventDefault();
          setIsEditMode(prev => !prev);
          toast.info(!isEditMode ? 'تم الانتقال لنمط تعديل النص' : 'تم الانتقال لنمط معاينة التنسيق');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedFile, isProcessing, extractedText, isEditMode]);

  // Sync state modifications to Local Storage automatically
  useEffect(() => {
    if (isProcessing) return; // Skip heavy disk writes during active streaming to prevent UI freezes
    if (extractedText) {
      try {
        localStorage.setItem('davetk_image_reconstructed_text', extractedText);
        setHasCachedData(true);
      } catch (err) {
        console.warn('LocalStorage Quota exceeded, caching disabled for this huge text.', err);
      }
    } else {
      localStorage.removeItem('davetk_image_reconstructed_text');
      setHasCachedData(false);
    }
  }, [extractedText, isProcessing]);

  useEffect(() => {
    if (selectedFile && selectedFile.name !== 'recovered_image.png') {
      try {
        localStorage.setItem('davetk_image_cached_file_name', selectedFile.name);
        setCachedFileName(selectedFile.name);
      } catch (err) {
        console.warn('LocalStorage error:', err);
      }
    }
  }, [selectedFile]);

  const clearCacheData = () => {
    localStorage.removeItem('davetk_image_reconstructed_text');
    localStorage.removeItem('davetk_image_cached_file_name');
    setExtractedText('');
    setCachedFileName('');
    setHasCachedData(false);
    setSelectedFile(null);
    setImagePreviewUrl(null);
    setIsEditMode(false);
    toast.success('تم مسح المسودة المحفوظة بنجاح.');
  };
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      validateAndSetFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file: File) => {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/tiff'];
    if (!validTypes.includes(file.type)) {
      toast.error('صيغة الملف غير مدعومة. يرجى رفع صورة بصيغة PNG, JPG, JPEG, WEBP, TIFF');
      return;
    }
    
    // Check file size limit (GEMINI handles big ones, but let's keep it safe at 15MB)
    if (file.size > 15 * 1024 * 1024) {
      toast.error('حجم الصورة كبير جداً. يرجى تزويدنا بصورة أقل من 15 ميجابايت.');
      return;
    }

    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setImagePreviewUrl(url);
    setExtractedText('');
    setIsEditMode(false);
    toast.success('تم تحميل الصورة بنجاح');
  };

  const startAnalysis = async () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setProcessingStatus('جارٍ تهيئة محرك التحليل البصري...');
    setProgress(15);
    setExtractedText('');

    try {
      const result = await analyzeImage(
        selectedFile,
        highQuality,
        (chunk) => {
          setExtractedText((prev) => prev + chunk);
        },
        (status) => {
          setProcessingStatus(status);
        },
        (prog) => {
          setProgress(prog);
        }
      );
      toast.success('تم تحليل الصورة واستخراج النص بدقة فاخرة!');
    } catch (error: any) {
      toast.error(error?.message || 'فشل تحليل الصورة، يرجى المحاولة لاحقاً');
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
      setProgress(100);
    }
  };

  const copyToClipboard = () => {
    if (!extractedText) return;
    navigator.clipboard.writeText(extractedText);
    toast.success('تم نسخ النص المستخرج بنجاح');
  };

  const shareText = () => {
    if (!extractedText) return;
    if (navigator.share) {
      navigator.share({
        title: 'النص المستخرج من المفرغ الذكي',
        text: extractedText,
      }).catch(console.error);
    } else {
      copyToClipboard();
      toast.info('تم نسخ النص للمشاركة لعدم دعم متصفحك لواجهة المشاركة الذكية.');
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    setImagePreviewUrl(null);
    setExtractedText('');
    setIsEditMode(false);
  };

  return (
    <div className="space-y-8 relative pb-24 min-h-screen">
      {/* Dark Theme Force Background */}
      <div className="fixed inset-0 bg-[#042421] -z-20 pointer-events-none" />

      {/* Visual Accent Orbs for Glass depth */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none -z-10" />
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-amber-500/10 rounded-full blur-[100px] pointer-events-none -z-10" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-500/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      {/* Header section with back support */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6 relative z-10 text-right" dir="rtl">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-stone-300 hover:text-emerald-400 transition-colors cursor-pointer w-fit mb-1 font-bold text-xs" onClick={() => navigate('/')}>
            <ArrowRight className="w-4 h-4" />
            <span>العودة للوحة القيادة</span>
          </div>
          <h1 className="text-3xl font-black text-stone-100 font-serif flex items-center gap-2">
            <span className="w-2.5 h-7 bg-primary rounded" />
            نظام تحليل الصور واستخراج النصوص الذكي
          </h1>
          <p className="text-stone-300 text-sm font-medium">
            خاصية التدقيق والـ OCR البصري الحديث المخصص للمخطوطات والقرطاسيات والصور الدعوية بترميز عربي فخم.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-center">
          <button
            onClick={() => setShowShortcutsModal(true)}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-emerald-500/30 text-stone-200 text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer active:scale-95 duration-200"
          >
            <Keyboard className="w-4 h-4 text-emerald-400" />
            <span>اختصارات لوحة المفاتيح</span>
          </button>
        </div>
      </header>

      {/* Local Storage Restore Banner for Image OCR */}
      {hasCachedData && !selectedFile && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-emerald-900/30 border border-emerald-500/20 p-4 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 text-right relative z-20 shadow-xs mb-6"
          dir="rtl"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400">
              <ImageIcon className="w-5 h-5 flex-shrink-0" />
            </div>
            <div>
              <h4 className="text-sm font-black text-emerald-300">📂 تم العثور على مسودة استخراج نصوص محفوظة!</h4>
              <p className="text-xs text-stone-400 font-medium mt-0.5">
                الصورة المحفوظة: <span className="font-bold text-emerald-200">{cachedFileName || 'صورة مسترجعة'}</span>. هل ترغب في تصفحها والعمل عليها؟
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setExtractedText(localStorage.getItem('davetk_image_reconstructed_text') || '');
                const cachedName = localStorage.getItem('davetk_image_cached_file_name') || 'recovered_image.png';
                const mockFile = new File([""], cachedName, { type: "image/png" });
                setSelectedFile(mockFile);
                toast.success('تم استعادة المسودة بنجاح لمتابعة المراجعة!');
              }}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl transition-all shadow-sm"
            >
              📝 استعادة المسودة ومتابعة العمل
            </button>
            <button
              onClick={clearCacheData}
              className="px-4 py-2 bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/30 text-red-400 text-xs font-bold rounded-xl transition-all"
            >
              🗑️ مسح ومتابعة الرفع جديد
            </button>
          </div>
        </motion.div>
      )}

      {/* Upload Zone & Comparative Interactive Slate */}
      <div className="relative z-10" dir="rtl">
        {!selectedFile ? (
          /* Drag and Drop Box */
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className={`min-h-[400px] glass-panel-dark border-2 border-dashed rounded-[2.5rem] p-10 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
              isDragActive 
                ? 'border-emerald-500 bg-emerald-500/5 scale-[1.01]' 
                : 'border-white/10 hover:border-emerald-500/50 hover:bg-white/5'
            }`}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-20 h-20 shadow-inner bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-3xl flex items-center justify-center mb-6">
              <UploadCloud className="w-10 h-10 animate-pulse" />
            </div>
            <h3 className="text-xl font-black font-serif text-stone-100 mb-2">اسحب الصورة أو اضغط هنا لرفعها</h3>
            <p className="text-stone-300 text-sm max-w-lg leading-relaxed mb-6 font-medium">
              يدعم التحليل وقراءة المخطوطات والوثائق المصورة والكتب الدعوية القديمة والجديدة. <br />
              <span className="text-xs text-stone-400 opacity-70">(PNG, JPG, JPEG, WEBP, TIFF) حتى 15 ميجابايت</span>
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <span className="text-xs bg-emerald-500/10 text-emerald-300 px-3 py-1.5 rounded-xl font-bold border border-emerald-500/20">التعرف التلقائي على الآيات</span>
              <span className="text-xs bg-emerald-500/10 text-emerald-300 px-3 py-1.5 rounded-xl font-bold border border-emerald-500/20">إعادة بناء الجداول</span>
              <span className="text-xs bg-emerald-500/10 text-emerald-300 px-3 py-1.5 rounded-xl font-bold border border-emerald-500/20">ترميز العناوين بالذكاء البصري</span>
            </div>
          </motion.div>
        ) : (
          /* Comparative Workspace */
          <div className="grid gap-6 lg:gap-8 items-stretch grid-cols-1 lg:grid-cols-12">
            
            {/* RIGHT SIDE: The Original Loaded Image */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 200 }}
              className={`lg:col-span-6 flex flex-col space-y-4 glass-card-dark rounded-[2.5rem] p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] ${!mobileComparison ? 'hidden lg:flex' : 'flex'}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-4 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-500/10 text-emerald-400 rounded-xl flex items-center justify-center border border-emerald-500/20 shadow-sm">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <span className="text-sm md:text-base font-black text-stone-100 font-serif line-clamp-1">{selectedFile.name}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* High Quality Mode */}
                  <div className="flex items-center gap-2 bg-black/20 border border-white/10 px-3 py-1.5 rounded-xl shadow-sm">
                    <span className="text-[11px] font-black text-emerald-300">جودة فائقة</span>
                    <button
                      onClick={() => {
                        const nextVal = !highQuality;
                        setHighQuality(nextVal);
                        toast.info(nextVal ? 'تم تفعيل معالجة المخطوطات والمنشورات المعقدة عميقاً' : 'تم تفعيل المعالجة القياسية');
                      }}
                      className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        highQuality ? 'bg-emerald-500' : 'bg-stone-500'
                      }`}
                      title="نمط الجودة الفائقة"
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                          highQuality ? 'translate-x-[16px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-1.5 bg-black/20 border border-white/10 p-1 rounded-xl shadow-sm z-10 text-stone-300">
                    <button 
                      onClick={() => setZoomLevel(prev => Math.max(50, prev - 25))}
                      disabled={zoomLevel <= 50}
                      className="w-7 h-7 flex items-center justify-center hover:bg-white/10 text-xs rounded-lg font-mono font-bold transition-all disabled:opacity-30"
                    >
                      -
                    </button>
                    <span className="text-xs font-bold font-mono text-stone-300 px-1">{zoomLevel}%</span>
                    <button 
                      onClick={() => setZoomLevel(prev => Math.min(200, prev + 25))}
                      disabled={zoomLevel >= 200}
                      className="w-7 h-7 flex items-center justify-center hover:bg-white/10 text-xs rounded-lg font-mono font-bold transition-all disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                  <button 
                    onClick={removeFile}
                    className="w-9 h-9 flex items-center justify-center hover:bg-red-500/20 hover:text-red-400 text-stone-400 rounded-xl transition-colors border border-white/10 bg-black/20 shadow-sm"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Box Image content */}
              <div className="flex-1 min-h-[300px] lg:min-h-[500px] max-h-[600px] overflow-auto bg-black/30 rounded-[1.5rem] flex items-center justify-center shadow-inner relative p-4 group">
                {imagePreviewUrl && (
                  <img
                    src={imagePreviewUrl}
                    alt="Original Uploaded Source"
                    className="object-contain duration-300 transition-all rounded-md max-h-full"
                    style={{ transform: `scale(${zoomLevel / 100})` }}
                  />
                )}
              </div>
            </motion.div>

            {/* LEFT SIDE: Extracted Workspace (Text, Rich view, or processing states) */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 200, delay: 0.1 }}
              className={`lg:col-span-6 flex flex-col glass-card-dark rounded-[2.5rem] p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden ${mobileComparison ? 'hidden lg:flex' : 'flex'}`}
            >
              
              {/* If we are loading */}
              {isProcessing && (
                <div className="absolute inset-0 bg-[#042421]/95 backdrop-blur-md z-30 flex flex-col p-6 text-right overflow-y-auto" dir="rtl">
                  <div className="flex flex-col items-center text-center max-w-md mx-auto mb-5 mt-10">
                    <div className="relative">
                      <div className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping" />
                      <Loader2 className="w-10 h-10 text-emerald-400 animate-spin relative z-10 mb-4" />
                    </div>
                    <h3 className="text-base font-black font-serif text-stone-100">{processingStatus || "جارٍ تفعيل التحليل البصري..."}</h3>
                    <p className="text-stone-400 text-[11px] mt-1 leading-relaxed">
                      نستعين بأقوى تقنيات الذكاء الفائق Gemini Vision لتحليل الخطوط والكتابات وتنسيق الفقرات فورياً.
                    </p>
                  </div>
                  
                  {/* Dynamic Progress Indicator bar */}
                  <div className="w-full max-w-md mx-auto bg-black/40 h-2.5 rounded-full overflow-hidden mb-2 shadow-inner">
                    <motion.div 
                      className="bg-gradient-to-r from-emerald-500 to-emerald-400 h-full" 
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                  <div className="text-center text-[11px] font-black text-emerald-400 font-mono mb-4">{progress}% مكتمل</div>

                  {/* Step list (Progressive checklist feedback) */}
                  <div className="w-full max-w-md mx-auto space-y-2.5 bg-white/5 border border-white/10 p-4 rounded-2xl mb-4 text-xs text-stone-400">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full shadow-sm ${progress >= 15 ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`} />
                      <span className={progress >= 15 ? 'text-emerald-300 font-bold' : 'text-stone-300'}>📁 استيراد الصورة وتدقيق التباين اللوني</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full shadow-sm ${progress >= 50 ? 'bg-emerald-500' : progress >= 15 ? 'bg-amber-500 animate-pulse' : 'bg-white/20'}`} />
                      <span className={progress >= 50 ? 'text-emerald-300 font-bold' : 'text-stone-300'}>🔬 مراجعة وتتبع المخطوطات والرموز العربية</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full shadow-sm ${progress >= 85 ? 'bg-emerald-500' : progress >= 50 ? 'bg-amber-500 animate-pulse' : 'bg-white/20'}`} />
                      <span className={progress >= 85 ? 'text-emerald-300 font-bold' : 'text-stone-300'}>📖 التعرف البصري الفائق (Gemini Vision Engine)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full shadow-sm ${progress >= 100 ? 'bg-emerald-500' : progress >= 85 ? 'bg-amber-500 animate-pulse' : 'bg-white/20'}`} />
                      <span className={progress >= 100 ? 'text-emerald-300 font-bold' : 'text-stone-300'}>✍️ التحقيق الأثري والتبويب المبارك للآيات وتنسيق العناوين</span>
                    </div>
                  </div>

                  {/* Gentle explanatory processing tips */}
                  <div className="w-full max-w-md mx-auto bg-emerald-950/40 border border-emerald-500/20 rounded-2xl p-4 mt-2 mb-4 text-right shadow-sm select-none">
                    <div className="flex items-center gap-2 border-b border-white/5 pb-2 mb-2 text-xs font-bold text-amber-300">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                      <span>💡 تلميحات مفيدة أثناء الانتظار:</span>
                    </div>
                    <div className="min-h-[50px] flex items-center">
                      <AnimatePresence mode="wait">
                        <motion.p
                          key={activeTipIndex}
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{ duration: 0.3 }}
                          className="text-[11px] text-stone-300 leading-relaxed font-serif"
                        >
                          {PROCESSING_TIPS[activeTipIndex]}
                        </motion.p>
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Live Stream Panel: Show currently decoded content in real-time under loading */}
                  {extractedText && (
                    <div className="w-full max-w-md mx-auto flex-1 flex flex-col bg-black/20 border border-white/10 rounded-2xl overflow-hidden shadow-xs min-h-[140px]">
                      <div className="bg-white/5 px-4 py-2 border-b border-white/10 text-[10px] font-black text-emerald-400 select-none flex items-center justify-between">
                        <span>⚡ جارٍ تدفق النص المستخرج حالياً (تحديث فوري):</span>
                        <span className="animate-pulse bg-emerald-500 w-1.5 h-1.5 rounded-full" />
                      </div>
                      <div className="flex-1 p-4 overflow-y-auto text-stone-300 text-xs font-serif leading-loose text-right max-h-[150px] bg-black/20" dir="rtl">
                        <ReactMarkdown>{extractedText}</ReactMarkdown>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* No Text yet */}
              {!extractedText && !isProcessing && (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 py-16">
                  <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-2xl flex items-center justify-center mb-4 shadow-inner">
                    <Sparkles className="w-8 h-8 text-emerald-400 animate-bounce" />
                  </div>
                  <h3 className="text-lg font-bold text-stone-100 mb-1 font-serif">الصورة جاهزة للتحليل</h3>
                  <p className="text-stone-400 text-xs mb-6 max-w-sm leading-relaxed">
                    إبدأ الان بتفعيل الذكاء البصري المتقدم، واستخلص النصوص من غلاف أو محتوى الصورة مع إعادة التشكيل البصري الفاخر.
                  </p>
                  <button
                    onClick={startAnalysis}
                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md flex items-center gap-2 btn-physics shadow-emerald-900/50"
                  >
                    <span>ابدأ التحليل البصري الذكي للقرطاسية</span>
                    <Sparkles className="w-4 h-4 text-emerald-300" />
                  </button>
                </div>
              )}

              {/* Result display / Editor workspace */}
              {extractedText && (
                <div className="flex-1 flex flex-col space-y-4 h-full">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4 gap-2 flex-wrap">
                    <div className="flex items-center gap-1 bg-black/20 rounded-xl p-1 shadow-inner border border-white/5" dir="rtl">
                      <button
                        onClick={() => setIsEditMode(false)}
                        className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          !isEditMode 
                            ? 'bg-white/10 text-white shadow-sm border border-white/10' 
                            : 'text-stone-400 hover:text-stone-200 hover:bg-white/5'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>معاينة التنسيق</span>
                      </button>
                      <button
                        onClick={() => setIsEditMode(true)}
                        className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          isEditMode 
                            ? 'bg-white/10 text-white shadow-sm border border-white/10' 
                            : 'text-stone-400 hover:text-stone-200 hover:bg-white/5'
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تصحيح النص</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap drop-shadow-sm">
                      {/* Interactive Table of Contents Button (Gold/Amber Spectrum Style) */}
                      {!isEditMode && (
                        <button 
                          onClick={() => {
                            const nextVal = !showTOC;
                            setShowTOC(nextVal);
                            if (nextVal) {
                              toast.success('تم تفعيل فهرس المحتويات الذكي للتصفح السريع والقفز بين العناوين!');
                            }
                          }}
                          className={`p-2 rounded-xl transition-all border outline-none cursor-pointer shadow-sm ${
                            showTOC 
                              ? 'ring-1 ring-amber-500/50 bg-amber-500/20 text-amber-400 border-amber-500/30' 
                              : 'bg-white/5 hover:bg-white/10 border-white/10 text-stone-300 hover:text-amber-400'
                          }`}
                          title="فهرس المحتوى التفاعلي"
                        >
                          <List className="w-4 h-4" />
                        </button>
                      )}

                      {/* View Toggle button for Mobile & Tablet */}
                      <button 
                        onClick={() => {
                          const nextVal = !mobileComparison;
                          setMobileComparison(nextVal);
                          // No toast needed, it's just a tab switch
                        }}
                        className={`lg:hidden p-2 rounded-xl transition-all border outline-none cursor-pointer shadow-sm ${
                          mobileComparison 
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                            : 'bg-white/5 border-white/10 hover:bg-white/10 text-stone-300'
                        }`}
                        title={mobileComparison ? "العودة للنتائج" : "عرض الصورة الأصلية"}
                      >
                        {mobileComparison ? <FileText className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
                      </button>

                      <button 
                        onClick={copyToClipboard}
                        className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 rounded-xl transition-all cursor-pointer shadow-sm"
                        title="نسخ النص كاملاً"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={shareText}
                        className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 rounded-xl transition-all cursor-pointer shadow-sm"
                        title="مشاركة النص"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      
                      <button 
                        onClick={() => setShowExportModal(true)}
                        className="bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/30 text-white text-xs px-4 py-2 rounded-xl font-bold transition-all shadow-[0_4px_12px_rgba(16,185,129,0.2)] flex items-center gap-2 cursor-pointer active:scale-95"
                      >
                        <span>تصدير احترافي (DOCX/PDF)</span>
                        <FileDown className="w-4 h-4 text-emerald-200" />
                      </button>

                      <button 
                        onClick={startAnalysis}
                        className="p-2 bg-white/5 hover:bg-amber-500/10 border border-white/10 text-amber-500 rounded-xl transition-all cursor-pointer shadow-sm"
                        title="أعد التحليل من جديد"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Body workspace content */}
                  <div className="flex-1 flex gap-4 min-h-[300px] lg:min-h-[420px] max-h-[500px] overflow-hidden p-1" dir="rtl">
                    {/* Collapsible Interactive Table of Contents Sidebar */}
                    <AnimatePresence>
                      {showTOC && !isEditMode && (
                        <motion.div
                          initial={{ opacity: 0, width: 0, x: 20 }}
                          animate={{ opacity: 1, width: 220, x: 0 }}
                          exit={{ opacity: 0, width: 0, x: 20 }}
                          className="hidden md:flex flex-col glass-gold border border-amber-500/10 rounded-2xl p-4 overflow-y-auto h-full text-right shrink-0 shadow-lg"
                        >
                          <div className="flex items-center justify-between border-b border-stone-100/10 pb-2 mb-3">
                            <span className="text-xs font-black text-amber-400 flex items-center gap-1.5 font-serif">
                              <List className="w-3.5 h-3.5" />
                              محتوى المخطوط
                            </span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-500/10 text-amber-300 rounded-full border border-amber-500/20">قائمة تفاعلية</span>
                          </div>
                          
                          <div className="space-y-1 flex-1 overflow-y-auto pr-1">
                            {getMarkdownHeadings(extractedText).length === 0 ? (
                              <p className="text-[10px] text-stone-400 leading-relaxed font-sans text-right py-4">
                                لم يتم العثور على عناوين رئيسية في النص لترتيب الفهرس. تلميح: استخدم رموز العناوين كـ <span className="text-amber-400 font-mono"># عنوان أول</span> أو <span className="text-amber-400 font-mono">## عنوان ثانٍ</span> في نصك لتراه مبوباً تلقائياً هنا وبشكل فوري.
                              </p>
                            ) : (
                              getMarkdownHeadings(extractedText).map((heading, i) => {
                                const paddingRight = heading.level === 1 ? 'pr-0' : heading.level === 2 ? 'pr-3' : 'pr-6';
                                const fontSize = heading.level === 1 ? 'text-xs font-black text-stone-100' : 'text-[11px] text-stone-300';
                                return (
                                  <button
                                    key={i}
                                    onClick={() => {
                                      const el = document.getElementById(heading.id);
                                      if (el) {
                                        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                        toast.success(`تم القفز إلى: ${heading.text}`);
                                      }
                                    }}
                                    className={`w-full text-right ${paddingRight} ${fontSize} py-1.5 px-2 rounded-lg hover:bg-amber-500/10 hover:text-amber-300 transition-all block truncate cursor-pointer font-serif border border-transparent hover:border-amber-500/15`}
                                    title={heading.text}
                                  >
                                    <span className="text-amber-500/50 font-mono text-[9px] ml-1 select-none">
                                      {'.'.repeat(heading.level)}
                                    </span>
                                    {heading.text}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Main Text Content Column */}
                    <div className="flex-1 overflow-y-auto h-full scroll-smooth">
                      {isEditMode ? (
                        /* Editable Area */
                        <textarea
                          value={extractedText}
                          onChange={(e) => setExtractedText(e.target.value)}
                          className="w-full h-full min-h-[380px] p-4 bg-black/20 rounded-2xl border border-white/10 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 text-stone-200 text-sm leading-relaxed resize-none font-sans"
                          dir="auto"
                          placeholder="النص المستخرج يظهر هنا للتعديل والتحوير..."
                        />
                      ) : (
                        /* Markdown View styled precisely like a real printed document book */
                        <div className="markdown-body p-6 bg-[#031c19] border border-white/10 rounded-2xl min-h-[380px] text-right font-serif prose prose-emerald text-stone-300 leading-loose scroll-smooth">
                          <ReactMarkdown
                            components={{
                              h1: ({ children }) => <Heading level={1}>{children}</Heading>,
                              h2: ({ children }) => <Heading level={2}>{children}</Heading>,
                              h3: ({ children }) => <Heading level={3}>{children}</Heading>,
                              h4: ({ children }) => <Heading level={4}>{children}</Heading>,
                              h5: ({ children }) => <Heading level={5}>{children}</Heading>,
                              h6: ({ children }) => <Heading level={6}>{children}</Heading>,
                            }}
                          >
                            {extractedText}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Stats & Keyboard Shortcut Info Bar */}
                  <div className="border-t border-white/10 pt-3 mt-3 px-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-400 select-none bg-black/5 rounded-xl p-3" dir="rtl">
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="flex items-center gap-1.5" title="عدد الكلمات المستخرجة">
                        <FileText className="w-3.5 h-3.5 text-emerald-500" />
                        <span>عدد الكلمات:</span>
                        <span className="font-mono font-bold text-stone-200">{getWordCount(extractedText)}</span>
                      </div>
                      <div className="flex items-center gap-1.5" title="عدد الحروف مع الفراغات">
                        <span>عدد الحروف:</span>
                        <span className="font-mono font-semibold text-stone-300">{getCharCount(extractedText)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 border-r border-white/10 pr-4" title="الوقت التقريبي لقراءة هذا النص بصوت معتدل">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        <span>وقت القراءة المتوقع:</span>
                        <span className="font-serif font-black text-amber-300">{getReadingTime(extractedText)}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => setShowShortcutsModal(true)}
                      className="text-[11px] text-stone-400 hover:text-emerald-400 transition-colors flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      <span>عرض اختصارات التحكم ⌘</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
            
          </div>
        )}
      </div>

      {/* Modern PDF / Word design builder dialog */}
      <AnimatePresence>
        {showExportModal && (
          <ExportModal
            text={extractedText}
            originalText=""
            onClose={() => setShowExportModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Keyboard Shortcuts Modal */}
      <AnimatePresence>
        {showShortcutsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowShortcutsModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />

            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 250 }}
              className="relative w-full max-w-sm bg-[#042421] border border-emerald-500/20 rounded-[2rem] p-6 shadow-2xl z-10 text-right"
              dir="rtl"
            >
              {/* Close Button */}
              <button
                onClick={() => setShowShortcutsModal(false)}
                className="absolute top-5 left-5 w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3 border-b border-white/10 pb-4 mb-5">
                <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400 shadow-inner">
                  <Keyboard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black font-serif text-white">اختصارات لوحة المفاتيح</h3>
                  <p className="text-[11px] text-stone-400 mt-0.5">وفر وقتك وأنجز سريعا باستخدام هذه الاختصارات المباشرة للمحرر</p>
                </div>
              </div>

              <div className="space-y-3.5">
                <div className="flex items-center justify-between p-3 bg-white/5 border border-white/5 rounded-xl">
                  <span className="text-xs font-bold text-stone-300">تحليل فوري وتدقيق الصورة</span>
                  <div className="flex items-center gap-1 font-mono">
                    <kbd className="px-1.5 py-0.5 bg-black/30 text-[10px] font-bold text-white rounded border border-white/10">Ctrl</kbd>
                    <span className="text-stone-400 text-xs">+</span>
                    <kbd className="px-1.5 py-0.5 bg-black/30 text-[10px] font-bold text-white rounded border border-white/10">Enter</kbd>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 bg-white/5 border border-white/5 rounded-xl">
                  <span className="text-xs font-bold text-stone-300">نسخ النص وحفظ المسودة</span>
                  <div className="flex items-center gap-1 font-mono">
                    <kbd className="px-1.5 py-0.5 bg-black/30 text-[10px] font-bold text-white rounded border border-white/10">Ctrl</kbd>
                    <span className="text-stone-400 text-xs">+</span>
                    <kbd className="px-1.5 py-0.5 bg-black/30 text-[10px] font-bold text-white rounded border border-white/10">S</kbd>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 bg-white/5 border border-white/5 rounded-xl">
                  <span className="text-xs font-bold text-stone-300">تبديل بين التحرير/المعاينة</span>
                  <div className="flex items-center gap-1 font-mono">
                    <kbd className="px-1.5 py-0.5 bg-black/30 text-[10px] font-bold text-white rounded border border-white/10">Ctrl</kbd>
                    <span className="text-stone-400 text-xs">+</span>
                    <kbd className="px-1.5 py-0.5 bg-black/30 text-[10px] font-bold text-white rounded border border-white/10">E</kbd>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 text-center text-[10px] font-medium text-stone-400">
                ملاحظة: تعمل هذه الاختصارات فورياً أثناء تفاعلك مع واجهة المحقق ومراجع النصوص.
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
