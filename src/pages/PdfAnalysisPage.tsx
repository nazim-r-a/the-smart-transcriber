import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  UploadCloud, 
  Sparkles, 
  Copy, 
  Share2, 
  FileText, 
  ArrowRight, 
  Eye, 
  Edit3, 
  Loader2, 
  Download, 
  Trash, 
  FileDown, 
  ArrowLeftRight,
  BookOpen,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Zap,
  List
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { analyzePDF } from '../lib/gemini';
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

// Dynamically load PDF.js from Cloudflare CDN to ensure ultra-smooth native browser viewing
const loadPdfJs = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js';
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib;
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
      resolve(pdfjsLib);
    };
    script.onerror = (err) => {
      console.error('Error loading PDF.js script', err);
      reject(err);
    };
    document.head.appendChild(script);
  });
};

export default function PdfAnalysisPage({ user }: { user: any }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfObjectURL, setPdfObjectURL] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  
  // Local state caching initialization
  const [reconstructedText, setReconstructedText] = useState<string>(() => {
    return localStorage.getItem('davetk_pdf_reconstructed_text') || '';
  });
  const [cachedFileName, setCachedFileName] = useState<string>(() => {
    return localStorage.getItem('davetk_pdf_cached_file_name') || '';
  });
  const [hasCachedData, setHasCachedData] = useState<boolean>(() => {
    return !!localStorage.getItem('davetk_pdf_reconstructed_text');
  });

  const [isEditMode, setIsEditMode] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [showTOC, setShowTOC] = useState(false);
  
  // Custom interactive PDF.js viewer states
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [hasTextFeature, setHasTextFeature] = useState(false);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);

  // Sync selected pages state with total pages
  useEffect(() => {
    if (totalPages > 0) {
      setSelectedPages(Array.from({ length: totalPages }, (_, idx) => idx + 1));
    } else {
      setSelectedPages([]);
    }
  }, [totalPages]);

  // Sync state modifications to Local Storage automatically
  useEffect(() => {
    if (isProcessing) return; // Skip heavy disk writes during active streaming to prevent UI freezes
    if (reconstructedText) {
      try {
        localStorage.setItem('davetk_pdf_reconstructed_text', reconstructedText);
        setHasCachedData(true);
      } catch (err) {
        console.warn('LocalStorage Quota exceeded, caching disabled for this huge text.', err);
      }
    } else {
      localStorage.removeItem('davetk_pdf_reconstructed_text');
      setHasCachedData(false);
    }
  }, [reconstructedText, isProcessing]);

  useEffect(() => {
    if (selectedFile && selectedFile.name !== 'recovered_document.pdf') {
      try {
        localStorage.setItem('davetk_pdf_cached_file_name', selectedFile.name);
        setCachedFileName(selectedFile.name);
      } catch (err) {
        console.warn('LocalStorage error:', err);
      }
    }
  }, [selectedFile]);

  const clearCacheData = () => {
    localStorage.removeItem('davetk_pdf_reconstructed_text');
    localStorage.removeItem('davetk_pdf_cached_file_name');
    setReconstructedText('');
    setCachedFileName('');
    setHasCachedData(false);
    setSelectedFile(null);
    setPdfObjectURL(null);
    setIsEditMode(false);
    toast.success('تم مسح المسودة المحفوظة بنجاح.');
  };
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clean object URL on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      if (pdfObjectURL) {
        URL.revokeObjectURL(pdfObjectURL);
      }
    };
  }, [pdfObjectURL]);

  // Load and parse PDF file pages locally
  useEffect(() => {
    if (!selectedFile) {
      setPdfDoc(null);
      setTotalPages(0);
      setHasTextFeature(false);
      return;
    }
    
    if (selectedFile.size === 0) {
      setPdfDoc(null);
      setTotalPages(0);
      setHasTextFeature(false);
      return;
    }
    
    let isCancelled = false;
    
    const initPdf = async () => {
      setPdfLoading(true);
      try {
        const pdfjsLib = await loadPdfJs();
        if (isCancelled) return;
        
        const arrayBuffer = await selectedFile.arrayBuffer();
        if (isCancelled) return;
        
        const typedarray = new Uint8Array(arrayBuffer);
        const loadingTask = pdfjsLib.getDocument({ data: typedarray });
        const pdf = await loadingTask.promise;
        
        if (isCancelled) return;
        setPdfDoc(pdf);
        setTotalPages(pdf.numPages);
        
        // Scan initial 5 pages to detect digital versus scanned PDF
        let hasText = false;
        const checkLimit = Math.min(5, pdf.numPages);
        for (let p = 1; p <= checkLimit; p++) {
          const page = await pdf.getPage(p);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          if (pageText.trim().length > 150) {
            hasText = true;
            break;
          }
        }
        setHasTextFeature(hasText);
      } catch (err: any) {
        console.error('PDF JS initial loading failed:', err);
      } finally {
        setPdfLoading(false);
      }
    };
    
    initPdf();
    
    return () => {
      isCancelled = true;
    };
  }, [selectedFile]);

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
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('هذا الملف ليس كتاباً أو مستنداً بصيغة PDF. يرجى رفع ملف صحيح.');
      return;
    }

    if (file.size === 0) {
      toast.error('ملف الـ PDF المرفق فارغ (حجمه 0 بايت). يرجى اختيار ملف صالح.');
      return;
    }
    
    // Safety size of 32MB
    if (file.size > 32 * 1024 * 1024) {
      toast.error('الملف كبير جداً. يرجى تزويدنا بكتاب PDF أقل من 32 ميجابايت لضمان استقرار التحليل.');
      return;
    }

    if (pdfObjectURL) {
      URL.revokeObjectURL(pdfObjectURL);
    }

    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPdfObjectURL(url);
    setReconstructedText('');
    setIsEditMode(false);
    toast.success('تم تحميل مستند الـ PDF ونظام الهيكلة مستعد.');
  };

  // Super-fast native text extraction for digital text-carrying PDFs
  const extractTextLocally = async () => {
    if (!pdfDoc) return;
    if (selectedPages.length === 0) {
      toast.error('يرجى تحديد صفحة واحدة على الأقل للاستخراج.');
      return;
    }
    setIsProcessing(true);
    setProcessingStatus('جارٍ استخراج النصوص من الصفحات المحددة محلياً...');
    setProgress(5);
    setReconstructedText('');
    
    try {
      let fullText = '';
      const total = selectedPages.length;
      for (let i = 0; i < total; i++) {
        const p = selectedPages[i];
        setProgress(Math.round(((i + 1) / total) * 15) + 5);
        const page = await pdfDoc.getPage(p);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        
        if (pageText.trim()) {
          fullText += `## صفحة المستند رقم ${p}\n\n${pageText}\n\n---\n\n`;
        }
      }
      
      // Polish up double hyphens/spacing
      setReconstructedText(fullText.trim());
      toast.success('اكتمل استخراج النصوص الرقمية بنجاح فاق السرعة!');
    } catch (err: any) {
      console.error('Direct extraction failed:', err);
      toast.error('فشل الاستخراج المحلي المباشر. سنبادر بتحليله عبر الذكاء الاصطناعي.');
      startAnalysis();
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
      setProgress(100);
    }
  };

  const startAnalysis = async () => {
    if (!selectedFile) return;
    if (selectedPages.length === 0) {
      toast.error('يرجى تحديد صفحة واحدة على الأقل للاستخراج.');
      return;
    }
    setIsProcessing(true);
    setProcessingStatus('جارٍ مراجعة صفحات المستند وهيئة الخطوط...');
    setProgress(10);
    setReconstructedText('');

    try {
      const result = await analyzePDF(
        selectedFile,
        selectedPages,
        (chunk) => {
          setReconstructedText((prev) => prev + chunk);
        },
        (status) => {
          setProcessingStatus(status);
        },
        (prog) => {
          setProgress(prog);
        }
      );
      toast.success('تم إعادة هيكلة وتبييض المستند بنجاح باهر!');
    } catch (error: any) {
      toast.error(error?.message || 'فشل تحليل وتنسيق الـ PDF، يرجى إعادة محاولة رفعه');
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
      setProgress(100);
    }
  };

  const copyToClipboard = () => {
    if (!reconstructedText) return;
    navigator.clipboard.writeText(reconstructedText);
    toast.success('تم نسخ النص المعاد بناؤه بنجاح');
  };

  const shareText = () => {
    if (!reconstructedText) return;
    if (navigator.share) {
      navigator.share({
        title: 'كتاب المفرغ الذكي المرمّز',
        text: reconstructedText,
      }).catch(console.error);
    } else {
      copyToClipboard();
      toast.info('تم نسخ الكتاب للمشاركة لعدم تفعيل واجهة المشاركة في متصفحك.');
    }
  };

  const removeFile = () => {
    if (pdfObjectURL) {
      URL.revokeObjectURL(pdfObjectURL);
      setPdfObjectURL(null);
    }
    setSelectedFile(null);
    setReconstructedText('');
    setIsEditMode(false);
  };

  return (
    <div className="space-y-8 relative pb-24 min-h-screen">
      {/* Dark Theme Force Background */}
      <div className="fixed inset-0 bg-[#042421] -z-20 pointer-events-none" />

      {/* Visual Ambient Effects */}
      <div className="absolute top-10 left-10 w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none -z-10" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none -z-10" />

      {/* Header section with back button */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6 relative z-10 text-right" dir="rtl">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-stone-300 hover:text-emerald-400 transition-colors cursor-pointer w-fit mb-1 font-bold text-xs" onClick={() => navigate('/')}>
            <ArrowRight className="w-4 h-4" />
            <span>العودة للوحة القيادة</span>
          </div>
          <h1 className="text-3xl font-black text-stone-100 font-serif flex items-center gap-2">
            <span className="w-2.5 h-7 bg-primary rounded" />
            نظام تحليل وإعادة بناء مستندات الـ PDF
          </h1>
          <p className="text-stone-300 text-sm font-medium">
            تبييض وهيكلة كتب الـ PDF المصورة والجامعية، استخلاص الآيات والأحاديث والجداول مدمجة بتصديق هيكلي DOCX مطور.
          </p>
        </div>
      </header>

      {/* Local Storage Restore Banner */}
      {hasCachedData && !selectedFile && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#031d18]/75 backdrop-blur-md border border-emerald-500/20 p-4 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 text-right relative z-20 shadow-lg mb-6"
          dir="rtl"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400">
              <FileText className="w-5 h-5 flex-shrink-0" />
            </div>
            <div>
              <h4 className="text-sm font-black text-emerald-400">📂 تم العثور على مسودة تبييض سابقة في متصفحك!</h4>
              <p className="text-xs text-stone-300 font-medium mt-1">
                الملف المحفوظ: <span className="font-bold text-emerald-300">{cachedFileName || 'مستند مسترجع'}</span>. هل ترغب في تصفحها والعمل عليها؟
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setReconstructedText(localStorage.getItem('davetk_pdf_reconstructed_text') || '');
                const cachedName = localStorage.getItem('davetk_pdf_cached_file_name') || 'recovered_document.pdf';
                const mockFile = new File([""], cachedName, { type: "application/pdf" });
                setSelectedFile(mockFile);
                toast.success('تم استعادة المسودة بنجاح لمتابعة المراجعة!');
              }}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 hover:scale-102 text-white text-xs font-black rounded-xl transition-all shadow-sm cursor-pointer"
            >
              📝 استعادة المسودة ومتابعة العمل
            </button>
            <button
              onClick={clearCacheData}
              className="px-4 py-2 bg-white/5 hover:bg-red-950/30 border border-white/10 hover:border-red-500/20 text-red-400 hover:text-red-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              🗑️ مسح ومتابعة الرفع جديد
            </button>
          </div>
        </motion.div>
      )}

      {/* Upload Zone & Interactive Layout Slate */}
      <div className="relative z-10" dir="rtl">
        {!selectedFile ? (
          /* Drag and Drop Box */
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className={`min-h-[400px] glass-panel-dark border-2 border-dashed rounded-[2.5rem] p-6 sm:p-10 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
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
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-20 h-20 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-3xl flex items-center justify-center mb-6 shadow-sm">
              <UploadCloud className="w-10 h-10 animate-pulse" />
            </div>
            <h3 className="text-xl font-black font-serif text-white mb-2">اسحب كتاب الـ PDF أو انقر للاختيار</h3>
            <p className="text-stone-300 text-sm max-w-lg leading-relaxed mb-6 font-medium">
              يدعم كتب الـ PDF النصية والمصورة (Scanned Books)، مع عزل الهوامش وتحقيق الفصول وإعادة التبويب كملف وورد فاخر. <br />
              <span className="text-xs text-stone-400">ملفات PDF حتى 32 ميجابايت</span>
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <span className="text-xs bg-white/5 text-stone-200 px-3 py-1.5 rounded-xl font-bold border border-white/5">فصل الهوامش والحواشي</span>
              <span className="text-xs bg-white/5 text-stone-200 px-3 py-1.5 rounded-xl font-bold border border-white/5">إعادة تشييد الجداول</span>
              <span className="text-xs bg-white/5 text-stone-200 px-3 py-1.5 rounded-xl font-bold border border-white/5">التحقيق العلمي المبرز للآيات</span>
            </div>
          </motion.div>
        ) : (
          /* Combined Page Range Selection and Editor Workspace */
          <div className="space-y-6">
            {/* PAGE SELECTION STRIP (شريط المراجعة السريعة وتحديد الصفحات) */}
            {totalPages > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card-dark rounded-[2rem] p-5 text-right relative border border-white/10" dir="rtl"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 px-1 border-b border-white/5 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-450 animate-pulse" />
                    <span className="text-xs sm:text-sm font-black text-stone-200">📖 شريط المراجعة السريعة وتحديد صفحات الاستخراج:</span>
                  </div>
                  
                  {/* Select All / Deselect All Action buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedPages(Array.from({ length: totalPages }, (_, idx) => idx + 1));
                        toast.success('تم تحديد كافة الصفحات.');
                      }}
                      className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-400 hover:text-emerald-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
                    >
                      ✓ تحديد الكل
                    </button>
                    <button
                      onClick={() => {
                        setSelectedPages([]);
                        toast.info('تم إلغاء تحديد كافة الصفحات. يمكنك الآن اختيار صفحات محددة يدوياً.');
                      }}
                      className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                    >
                      ✗ إلغاء تحديد الكل
                    </button>
                    <span className="text-xs bg-neutral-900 border border-white/5 rounded-xl px-3 py-1.5 font-bold text-stone-300">
                      محدد: <span className="text-emerald-400 font-black">{selectedPages.length}</span> من {totalPages}
                    </span>
                  </div>
                </div>

                {/* Grid or flex horizontal layout with custom checkboxes for each page */}
                <div className="flex items-center gap-2.5 overflow-x-auto pb-3 pt-1 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent select-none">
                  {Array.from({ length: totalPages }, (_, idx) => {
                    const pageNo = idx + 1;
                    const isChecked = selectedPages.includes(pageNo);
                    return (
                      <div
                        key={pageNo}
                        onClick={() => {
                          if (isChecked) {
                            setSelectedPages(prev => prev.filter(p => p !== pageNo));
                          } else {
                            setSelectedPages(prev => [...prev, pageNo].sort((a, b) => a - b));
                          }
                        }}
                        className={`flex-none flex flex-col items-center justify-between p-3 rounded-2xl border transition-all min-w-[85px] h-20 shadow-xs focus:outline-none cursor-pointer ${
                          isChecked 
                            ? 'bg-emerald-950/40 border-emerald-500/50 text-white shadow-md shadow-emerald-950/20' 
                            : 'bg-white/5 border-white/5 hover:bg-white/10 text-stone-400'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full gap-2">
                          <span className={`text-[10px] font-black ${isChecked ? 'text-emerald-400' : 'text-stone-400'}`}>ص {pageNo}</span>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}} // handled by parent onClick
                            className="w-3.5 h-3.5 accent-emerald-500 rounded border-white/15 focus:ring-0 cursor-pointer pointer-events-none"
                          />
                        </div>
                        <FileText className={`w-5 h-5 mt-1 ${isChecked ? 'text-emerald-400' : 'text-stone-500'}`} />
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* FULL WIDTH: Extracted/Reconstructed Text editor & output choices */}
            <div className="w-full flex flex-col glass-card-dark rounded-[2rem] p-5 relative overflow-hidden min-h-[500px] border border-white/10">
              
              {/* File Info Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4" dir="rtl">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-black text-stone-100 font-serif line-clamp-1">{selectedFile.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-stone-400 font-mono">{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                  <button 
                    onClick={removeFile}
                    className="p-1.5 hover:bg-white/10 hover:text-red-400 text-stone-400 rounded-lg transition-colors cursor-pointer"
                    title="حذف الملف"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* If we are loading */}
              {isProcessing && (
                <div className="absolute inset-0 bg-stone-950/95 border border-white/10 backdrop-blur-md z-30 flex flex-col justify-center p-6 text-right overflow-y-auto" dir="rtl">
                  <div className="flex flex-col items-center text-center max-w-md mx-auto mb-5">
                    <div className="relative">
                      <div className="absolute inset-0 rounded-full bg-emerald-500/10 animate-ping" />
                      <Loader2 className="w-10 h-10 text-emerald-400 animate-spin relative z-10 mb-4" />
                    </div>
                    <h3 className="text-base font-black font-serif text-white">{processingStatus || "جارٍ المعالجة الرقمية الراقية..."}</h3>
                    <p className="text-stone-300 text-[11px] mt-1 leading-relaxed">
                      نقوم برسم الهوامش وفصل الحواشي. يتم تحديث الواجهة والخطوط فور استخلاص كل جزء.
                    </p>
                  </div>
                  
                  {/* Dynamic Progress Indicator bar */}
                  <div className="w-full max-w-md mx-auto bg-white/5 border border-white/10 h-2.5 rounded-full overflow-hidden mb-2 shadow-inner">
                    <motion.div 
                      className="bg-gradient-to-r from-emerald-600 to-indigo-600 h-full" 
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                  <div className="text-center text-[11px] font-black text-emerald-400 font-mono mb-4">{progress}% مكتمل</div>

                  {/* Step list (Progressive checklist feedback) */}
                  <div className="w-full max-w-md mx-auto space-y-2.5 bg-white/5 p-4 border border-white/10 rounded-2xl mb-4 text-xs text-stone-300">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${progress >= 15 ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`} />
                      <span className={progress >= 15 ? 'text-white font-extrabold' : 'text-stone-400'}>📁 تحميل واستخراج هيكلية صفحات الكتاب الأصلي locally</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${progress >= 45 ? 'bg-emerald-500' : progress >= 15 ? 'bg-amber-500 animate-pulse' : 'bg-stone-800'}`} />
                      <span className={progress >= 45 ? 'text-white font-extrabold' : 'text-stone-400'}>🔍 موازنة الخطوط والتحضير البصري لمعالج الذكاء الاصطناعي</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${progress >= 70 ? 'bg-emerald-500' : progress >= 45 ? 'bg-amber-500 animate-pulse' : 'bg-stone-800'}`} />
                      <span className={progress >= 70 ? 'text-white font-extrabold' : 'text-stone-400'}>📖 مسح الكلمات واستكشاف وترميز الآيات القرآنية مباركة الصنع</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${progress >= 100 ? 'bg-emerald-500' : progress >= 70 ? 'bg-amber-500 animate-pulse' : 'bg-stone-800'}`} />
                      <span className={progress >= 100 ? 'text-white font-extrabold' : 'text-stone-400'}>✍️ تبييض الحواشي والتنسيق الكلي كملف Word علميّ مطور</span>
                    </div>
                  </div>

                  {/* Live Stream Panel: Show currently decoded content in real-time under loading */}
                  {reconstructedText && (
                    <div className="w-full max-w-md mx-auto flex-1 flex flex-col bg-neutral-950/80 border border-white/10 rounded-2xl overflow-hidden shadow-xs min-h-[140px]">
                      <div className="bg-white/5 px-4 py-2 border-b border-white/10 text-[10px] font-black text-stone-300 select-none flex items-center justify-between">
                        <span>⚡ جارٍ تدفق النص المستخرج حالياً (تحديث فوري):</span>
                        <span className="animate-pulse bg-emerald-500 w-1.5 h-1.5 rounded-full" />
                      </div>
                      <div className="flex-1 p-4 overflow-y-auto text-stone-100 text-xs font-serif leading-loose text-right max-h-[150px] bg-neutral-950/40" dir="rtl">
                        <ReactMarkdown>{reconstructedText}</ReactMarkdown>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* No Text reconstructed yet */}
              {!reconstructedText && !isProcessing && (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 py-16">
                  <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-2xl flex items-center justify-center mb-4 font-sans">
                    <Sparkles className="w-8 h-8 text-emerald-400 animate-bounce" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1 font-serif">المستند جاهز للتحرير والترميم</h3>
                  <p className="text-stone-300 text-xs mb-6 max-w-md leading-relaxed">
                    اختر أسلوب استخراج وتشييد النص الملائم لهيئة الكتاب. يتيح النظام استخراجاً رقمياً فائق السرعة أو ذكاءً اصطناعياً لإعادة البناء الهيكلي.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md justify-center">
                    {hasTextFeature && (
                      <button
                        onClick={extractTextLocally}
                        className="flex-1 px-5 py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black transition-all shadow-md flex items-center justify-center gap-2 btn-physics border border-emerald-600 font-sans cursor-pointer"
                      >
                        <Zap className="w-4 h-4 text-emerald-200 animate-pulse" />
                        <span>استخلاص رقمي فوري (0 ثانية)</span>
                      </button>
                    )}
                    <button
                      onClick={startAnalysis}
                      className="flex-1 px-5 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all shadow-md flex items-center justify-center gap-2 btn-physics border border-emerald-550 cursor-pointer font-sans"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                      <span>قراءة وهيكلة بذكاء AI (دقة تامة)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Result display / Editor workspace */}
              {reconstructedText && (
                <div className="flex-1 flex flex-col space-y-4 h-full">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3" dir="rtl">
                    <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl p-0.5 self-start sm:self-auto shrink-0">
                      <button
                        onClick={() => setIsEditMode(false)}
                        className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          !isEditMode 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : 'text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>معاينة التنسيق</span>
                      </button>
                      <button
                        onClick={() => setIsEditMode(true)}
                        className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          isEditMode 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : 'text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <motion.span
                          animate={!isEditMode ? {
                            opacity: [1, 0.45, 1],
                            scale: [1, 1.05, 1]
                          } : {}}
                          transition={{
                            duration: 2,
                            repeat: Infinity,
                            ease: "easeInOut"
                          }}
                        >
                          تعديل النصوص
                        </motion.span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
                      {/* Interactive Table of Contents Button */}
                      {!isEditMode && (
                        <button 
                          onClick={() => {
                            const nextVal = !showTOC;
                            setShowTOC(nextVal);
                            if (nextVal) {
                              toast.success('تم تفعيل فهرس المحتويات الذكي للتصفح السريع والقفز بين العناوين!');
                            }
                          }}
                          className={`p-2 rounded-xl transition-all border outline-none cursor-pointer ${
                            showTOC 
                              ? 'ring-2 ring-amber-500 bg-amber-500/20 text-amber-300 border-amber-500/35' 
                              : 'bg-white/5 border-white/10 hover:border-white/20 text-stone-300 hover:text-amber-400'
                          }`}
                          title="فهرس المحتوى التفاعلي"
                        >
                          <List className="w-4 h-4" />
                        </button>
                      )}

                      <button 
                        onClick={copyToClipboard}
                        className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white rounded-xl transition-all cursor-pointer shrink-0"
                        title="نسخ النص بالكامل"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={shareText}
                        className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white rounded-xl transition-all cursor-pointer shrink-0"
                        title="مشاركة النص"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      
                      <button 
                        onClick={() => setShowExportModal(true)}
                        className="bg-emerald-600 hover:bg-emerald-700 hover:scale-102 border-none text-white text-xs px-2.5 sm:px-4 py-2 rounded-xl font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <span>تصدير الكتاب (DOCX/PDF)</span>
                        <FileDown className="w-4 h-4 text-emerald-200" />
                      </button>

                      <button 
                        onClick={startAnalysis}
                        className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 text-amber-400 rounded-xl transition-all cursor-pointer shrink-0"
                        title="إعادة بناء من جديد"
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
                              فهرس الكتاب
                            </span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-500/10 text-amber-300 rounded-full border border-amber-500/20">قائمة تفاعلية</span>
                          </div>
                          
                          <div className="space-y-1 flex-1 overflow-y-auto pr-1">
                            {getMarkdownHeadings(reconstructedText).length === 0 ? (
                              <p className="text-[10px] text-stone-400 leading-relaxed font-sans text-right py-4">
                                لم يتم العثور على عناوين رئيسية في النص لترتيب الفهرس. تلميح: استخدم رموز العناوين كـ <span className="text-amber-400 font-mono"># عنوان أول</span> أو <span className="text-amber-400 font-mono">## عنوان ثانٍ</span> في نصك لتراه مبوباً تلقائياً هنا وبشكل فوري.
                              </p>
                            ) : (
                              getMarkdownHeadings(reconstructedText).map((heading, i) => {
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
                        /* Editable Text area */
                        <textarea
                          value={reconstructedText}
                          onChange={(e) => setReconstructedText(e.target.value)}
                          className="w-full h-full min-h-[380px] p-4 bg-neutral-950/40 rounded-2xl border border-white/10 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 text-stone-100 text-sm leading-relaxed resize-none font-sans"
                          dir="auto"
                          placeholder="أدخل التعديلات أو المراجعات قبل الحفظ النهائي..."
                        />
                      ) : (
                        /* Styled Book Markdown */
                        <div className="markdown-body p-6 bg-neutral-950/40 border border-white/10 rounded-2xl min-h-[380px] text-right font-serif prose prose-emerald text-stone-200 leading-loose scroll-smooth">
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
                            {reconstructedText}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
            
          </div>
        )}
      </div>

      {/* Book design builder dialog */}
      <AnimatePresence>
        {showExportModal && (
          <ExportModal
            text={reconstructedText}
            originalText=""
            onClose={() => setShowExportModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
