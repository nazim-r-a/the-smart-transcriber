import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  FileText, 
  FileType, 
  Loader2, 
  Palette, 
  Type as TypeIcon, 
  Settings2, 
  ChevronDown, 
  Sparkles, 
  Layout, 
  Download, 
  FileUp, 
  CheckCircle, 
  Paintbrush,
  BookOpen,
  Printer,
  Eye,
  ChevronRight,
  ChevronLeft,
  ZoomIn,
  ZoomOut,
  AlignRight,
  AlignCenter,
  AlignLeft,
  AlignJustify,
  Check,
  Layers,
  SlidersHorizontal
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { toPng, toJpeg } from 'html-to-image';
import html2canvas from 'html2canvas';
import { toast } from 'sonner';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { exportToWordPro, parseMarkdownBlocks } from '../lib/export';
import { useLanguage } from '../lib/i18n';
import { TemplateId, getTemplateById, FORMATTING_TEMPLATES, FormattingTemplate } from '../lib/gemini';

const RubElHizb = ({ color, size = 26 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ display: 'block' }}>
    <rect x="5.5" y="5.5" width="13" height="13" rx="1.5" stroke={color} strokeWidth="1.5" fill="none" />
    <rect x="5.5" y="5.5" width="13" height="13" rx="1.5" stroke={color} strokeWidth="1.5" fill="none" transform="rotate(45 12 12)" />
    <circle cx="12" cy="12" r="2.5" fill="none" stroke={color} strokeWidth="1" />
  </svg>
);

const IslamicCorner = ({ color, size = 42 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" style={{ display: 'block' }}>
    <rect x="10" y="10" width="28" height="28" stroke={color} strokeWidth="1.8" fill="none" />
    <rect x="10" y="10" width="28" height="28" stroke={color} strokeWidth="1.8" fill="none" transform="rotate(45 24 24)" />
    <rect x="14" y="14" width="20" height="20" stroke={color} strokeWidth="1" fill="none" />
    <rect x="14" y="14" width="20" height="20" stroke={color} strokeWidth="1" fill="none" transform="rotate(45 24 24)" />
    <circle cx="24" cy="24" r="3.5" fill="none" stroke={color} strokeWidth="1" />
  </svg>
);

const IslamicDecorativeBorder = ({ color }: { color: string }) => {
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none', boxSizing: 'border-box' }}>
      {/* 1. Thin outer boundary */}
      <div style={{ position: 'absolute', top: '10px', left: '10px', right: '10px', bottom: '10px', border: `1.5px solid ${color}`, boxSizing: 'border-box' }} />
      
      {/* 2. Secondary fine inlaid line */}
      <div style={{ position: 'absolute', top: '15px', left: '15px', right: '15px', bottom: '15px', border: `1px solid ${color}`, opacity: 0.6, boxSizing: 'border-box' }} />
      
      {/* 3. Outer Ornate Geometric Double-thin Frame */}
      <div style={{ position: 'absolute', top: '24px', left: '24px', right: '24px', bottom: '24px', border: `3.5px double ${color}`, boxSizing: 'border-box' }} />

      {/* 4. Fine interior framing line */}
      <div style={{ position: 'absolute', top: '36px', left: '36px', right: '36px', bottom: '36px', border: `1.2px solid ${color}`, boxSizing: 'border-box' }} />

      {/* 5. Intricate Rub El Hizb Corner Stars */}
      <div style={{ position: 'absolute', top: '15px', left: '15px', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <IslamicCorner color={color} size={32} />
      </div>
      <div style={{ position: 'absolute', top: '15px', right: '15px', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <IslamicCorner color={color} size={32} />
      </div>
      <div style={{ position: 'absolute', bottom: '15px', left: '15px', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <IslamicCorner color={color} size={32} />
      </div>
      <div style={{ position: 'absolute', bottom: '15px', right: '15px', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <IslamicCorner color={color} size={32} />
      </div>

      {/* Star motifs nested inside the frame line */}
      <div style={{ position: 'absolute', top: '20px', left: '50%', transform: 'translateX(-50%)', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <RubElHizb color={color} size={22} />
      </div>
      <div style={{ position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <RubElHizb color={color} size={22} />
      </div>
      <div style={{ position: 'absolute', left: '20px', top: '50%', transform: 'translateY(-50%)', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <RubElHizb color={color} size={22} />
      </div>
      <div style={{ position: 'absolute', right: '20px', top: '50%', transform: 'translateY(-50%)', backgroundColor: '#FFFFFF', padding: '2px', zIndex: 10 }}>
        <RubElHizb color={color} size={22} />
      </div>

      {/* Traditional arched dome outline */}
      <svg style={{ position: 'absolute', top: '48px', left: '32px', right: '32px', bottom: '48px', opacity: 0.05, width: 'calc(100% - 64px)', height: 'calc(100% - 96px)' }} viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M 0,100 L 0,40 C 0,18 25,0 50,0 C 75,0 100,18 100,40 L 100,100" stroke={color} strokeWidth="1.5" fill="none" />
        <path d="M 4,100 L 4,42 C 4,22 27,4 50,4 C 73,4 96,22 96,42 L 96,100" stroke={color} strokeWidth="0.8" fill="none" strokeDasharray="1.5 1.5" />
      </svg>
    </div>
  );
};

const captureElementToImage = async (element: HTMLElement, scale: number = 2.2, quality: number = 0.92) => {
  try {
    // 1. Primary engine: html2canvas captures Arabic glyphs, ligatures, and loaded fonts accurately
    const canvas = await html2canvas(element, {
      scale: Math.min(scale, 2.5),
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true,
      allowTaint: true,
      windowWidth: element.offsetWidth || 794,
      windowHeight: element.offsetHeight || 1123,
    });
    return canvas.toDataURL('image/jpeg', quality);
  } catch (error) {
    console.warn("html2canvas failed, falling back to toJpeg", error);
    try {
      return await toJpeg(element, {
        pixelRatio: scale,
        quality: quality,
        backgroundColor: '#ffffff',
        skipFonts: true,
        fontEmbedCSS: '',
        cacheBust: false,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left'
        }
      });
    } catch (jpegError) {
      console.warn("toJpeg failed, falling back to toPng", jpegError);
      return await toPng(element, {
        pixelRatio: scale,
        backgroundColor: '#ffffff',
        skipFonts: true,
        fontEmbedCSS: '',
        cacheBust: false,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left'
        }
      });
    }
  }
};

interface ExportModalProps {
  text: string;
  originalText: string;
  onClose: () => void;
  templateId?: TemplateId;
  title?: string;
}

export default function ExportModal({ text, originalText, onClose, templateId, title }: ExportModalProps) {
  const { t, language } = useLanguage();
  const [selectedTemplateId, setSelectedTemplateId] = useState<TemplateId>(() => templateId || 'scholarly');
  const activeTemplate = useMemo(() => getTemplateById(selectedTemplateId), [selectedTemplateId]);
  const [activeTab, setActiveTab] = useState<'style' | 'layout'>('style');
  const [mobileActiveTab, setMobileActiveTab] = useState<'settings' | 'preview'>('preview');
  const [includeOriginal, setIncludeOriginal] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [style, setStyle] = useState<'smart' | 'book' | 'religious' | 'simple'>('smart');
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [primaryColor, setPrimaryColor] = useState<'emerald' | 'indigo' | 'amber' | 'stone' | 'rose'>('emerald');
  const [fontFamily, setFontFamily] = useState<'amiri' | 'noto' | 'cairo' | 'traditional' | 'ruqaa' | 'messiri' | 'tajawal'>('amiri');
  const [quranFontFamily, setQuranFontFamily] = useState<'uthmanic' | 'amiri-quran' | 'amiri' | 'noto'>('uthmanic');

  const getQuranFontFamily = (family: string) => {
    switch (family) {
      case 'uthmanic':
        return '"Scheherazade New", "Amiri Quran", serif';
      case 'amiri-quran':
        return '"Amiri Quran", "Scheherazade New", serif';
      case 'amiri':
        return '"Amiri", serif';
      case 'noto':
        return '"Noto Naskh Arabic", serif';
      default:
        return '"Scheherazade New", "Amiri Quran", serif';
    }
  };

  const resolvedBodyFont = useMemo(() => {
    switch (fontFamily) {
      case 'amiri':
        return '"Amiri", serif';
      case 'noto':
        return '"Noto Naskh Arabic", serif';
      case 'cairo':
        return '"Cairo", sans-serif';
      case 'traditional':
        return '"Noto Kufi Arabic", "Traditional Arabic", serif';
      case 'ruqaa':
        return '"Aref Ruqaa", "Amiri", serif';
      case 'messiri':
        return '"El Messiri", sans-serif';
      case 'tajawal':
        return '"Tajawal", sans-serif';
      default:
        return '"Amiri", serif';
    }
  }, [fontFamily]);

  const resolvedHeadingFont = useMemo(() => {
    switch (fontFamily) {
      case 'amiri':
      case 'ruqaa':
        return '"Aref Ruqaa", "Amiri", serif';
      case 'cairo':
      case 'messiri':
        return '"El Messiri", "Cairo", sans-serif';
      case 'traditional':
        return '"Noto Kufi Arabic", serif';
      case 'noto':
        return '"Noto Naskh Arabic", serif';
      case 'tajawal':
        return '"Tajawal", sans-serif';
      default:
        return '"Aref Ruqaa", "Amiri", serif';
    }
  }, [fontFamily]);

  const fontSizePx = useMemo(() => {
    if (fontSize === 'small') return '15px';
    if (fontSize === 'large') return '23px';
    return '19px';
  }, [fontSize]);

  const [lineSpacing, setLineSpacing] = useState<'normal' | 'relaxed' | 'loose'>('normal');

  const lineHeightVal = useMemo(() => {
    if (lineSpacing === 'normal') return '1.6';
    if (lineSpacing === 'loose') return '2.45';
    return '2.0';
  }, [lineSpacing]);

  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [margins, setMargins] = useState<'small' | 'normal' | 'wide'>('normal');
  const [textColor, setTextColor] = useState('#374151');
  const [quranHadithColor, setQuranHadithColor] = useState('#166534');
  const [includeCover, setIncludeCover] = useState(true);
  const [imageExportType, setImageExportType] = useState<'zip' | 'single'>('zip');
  const [documentTitle, setDocumentTitle] = useState(title || '');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right' | 'justify'>(language === 'ar' ? 'right' : 'left');
  const [exportText, setExportText] = useState(text);

  const exportImage = async () => {
    setIsExporting(true);
    setExportProgress('جارٍ التحضير...');
    await new Promise(resolve => setTimeout(resolve, 50));
    try {
      if (imageExportType === 'zip') {
        const zip = new JSZip();
        
        // Dynamically scale/compress based on file size to prevent crash
        let zipScale = 1.5;
        let zipQuality = 0.82;
        if (totalPages > 15) {
          zipScale = 1.0;
          zipQuality = 0.70;
        } else if (totalPages > 8) {
          zipScale = 1.25;
          zipQuality = 0.75;
        } else if (totalPages > 4) {
          zipScale = 1.5;
          zipQuality = 0.80;
        }

        // Export Cover if included
        if (includeCover) {
          setExportProgress('معالجة الغلاف...');
          await new Promise(resolve => setTimeout(resolve, 10));
          const coverElement = document.getElementById('export-cover-page');
          if (coverElement) {
            const imgDataUrl = await captureElementToImage(coverElement, zipScale, zipQuality);
            const imgData = imgDataUrl.split(',')[1];
            zip.file('cover.jpg', imgData, { base64: true });
          }
        }

        for (let page = 1; page <= totalPages; page++) {
          setExportProgress(`معالجة ${page} / ${totalPages}`);
          
          const pageElement = document.getElementById(`export-page-template-${page}`);
          if (pageElement) {
            const imgDataUrl = await captureElementToImage(pageElement, zipScale, zipQuality);
            const imgData = imgDataUrl.split(',')[1];
            zip.file(`page-${page}.jpg`, imgData, { base64: true });
          }
        }
        
        const content = await zip.generateAsync({ type: 'blob' });
        saveAs(content, `${documentTitle || 'transcription'}.zip`);
      } else {
        setExportProgress('تهيئة معالجة الصفحات...');
        await new Promise(resolve => setTimeout(resolve, 50));

        // Scale down very aggressively for extremely long single image stitching to prevent OOM
        let singleScale = 1.5;
        let singleQuality = 0.82;
        if (totalPages > 15) {
          singleScale = 0.6;
          singleQuality = 0.65;
        } else if (totalPages > 8) {
          singleScale = 0.8;
          singleQuality = 0.70;
        } else if (totalPages > 4) {
          singleScale = 1.0;
          singleQuality = 0.75;
        }

        const imgDataUrls: string[] = [];

        // 1. Capture cover page if included
        if (includeCover) {
          const coverElement = document.getElementById('export-cover-page');
          if (coverElement) {
            setExportProgress('جارٍ تحويل الغلاف إلى صورة...');
            await new Promise(resolve => setTimeout(resolve, 30));
            const dataUrl = await captureElementToImage(coverElement, singleScale, singleQuality);
            imgDataUrls.push(dataUrl);
          }
        }

        // 2. Capture all subsequent content pages sequentially
        for (let page = 1; page <= totalPages; page++) {
          setExportProgress(`جارٍ تحويل الصفحة ${page} من ${totalPages}...`);
          await new Promise(resolve => setTimeout(resolve, 15));
          const pageElement = document.getElementById(`export-page-template-${page}`);
          if (pageElement) {
            const dataUrl = await captureElementToImage(pageElement, singleScale, singleQuality);
            imgDataUrls.push(dataUrl);
          }
        }

        // 3. Stitch captured image segments together onto an offscreen canvas
        if (imgDataUrls.length > 0) {
          setExportProgress('جارٍ دمج الصفحات في صورة واحدة ممتدة...');
          await new Promise(resolve => setTimeout(resolve, 50));

          // Load all images sequentially to avoid browser load concurrency bottlenecks
          const loadedImages: HTMLImageElement[] = [];
          for (let i = 0; i < imgDataUrls.length; i++) {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
              const image = new Image();
              image.onload = () => resolve(image);
              image.onerror = () => reject(new Error(`Failed to load segment ${i + 1}`));
              image.src = imgDataUrls[i];
            });
            loadedImages.push(img);
          }

          // Calculate total canvas dimensions
          const canvasWidth = loadedImages[0].width;
          let canvasHeight = 0;
          for (const img of loadedImages) {
            // Standardize widths: height scales proportionally if widths differ slightly
            const proportionalHeight = img.height * (canvasWidth / img.width);
            canvasHeight += proportionalHeight;
          }

          // Generate offline canvas
          const canvas = document.createElement('canvas');
          canvas.width = canvasWidth;
          canvas.height = canvasHeight;
          const ctx = canvas.getContext('2d');
          
          if (!ctx) {
            throw new Error('Failed to create canvas 2D rendering context');
          }

          // Base color fill
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);

          // Draw segments sequentially down the vertical Y axis
          let currentY = 0;
          for (const img of loadedImages) {
            const heightToDraw = img.height * (canvasWidth / img.width);
            ctx.drawImage(img, 0, currentY, canvasWidth, heightToDraw);
            currentY += heightToDraw;
          }

          const stitchedDataUrl = canvas.toDataURL('image/jpeg', singleQuality);
          saveAs(stitchedDataUrl, `${documentTitle || 'transcription'}.jpg`);
        }
      }
    } catch (e) {
      console.error('Failed to export Images', e);
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  const addCitations = async () => {
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/gemini/add-citations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: exportText })
      });
      if (!response.ok) {
        throw new Error('Failed to fetch from server');
      }
      const data = await response.json();
      if (data.text) {
        setExportText(data.text);
      }
    } catch (e) {
      console.error('Failed to add citations', e);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectTemplate = (tmpl: FormattingTemplate) => {
    setSelectedTemplateId(tmpl.id);
    if (tmpl.id === 'scholarly') {
      setFontFamily('amiri');
      setQuranFontFamily('uthmanic');
      setPrimaryColor('emerald');
      setLineSpacing('relaxed');
      setTextAlign('justify');
      setMargins('normal');
    } else if (tmpl.id === 'modern-lecture') {
      setFontFamily('cairo');
      setQuranFontFamily('noto');
      setPrimaryColor('indigo');
      setLineSpacing('normal');
      setTextAlign('right');
      setMargins('normal');
    } else if (tmpl.id === 'book-chapter') {
      setFontFamily('traditional');
      setQuranFontFamily('amiri-quran');
      setPrimaryColor('amber');
      setLineSpacing('relaxed');
      setTextAlign('justify');
      setMargins('wide');
    } else if (tmpl.id === 'summary-points') {
      setFontFamily('tajawal');
      setQuranFontFamily('noto');
      setPrimaryColor('stone');
      setLineSpacing('normal');
      setTextAlign('right');
      setMargins('small');
    }
    toast.success(`تم تفعيل هوية قالب: ${tmpl.name}`);
  };

  const handleStyleChange = (newStyle: 'smart' | 'book' | 'religious' | 'simple') => {
    setStyle(newStyle);
    if (newStyle === 'book') {
      setFontFamily('traditional');
      setPrimaryColor('amber');
      setTextAlign('justify');
      setLineSpacing('relaxed');
      setFontSize('medium');
      setMargins('normal');
      toast.success('تم تفعيل نمط الكتاب الكلاسيكي (خط كوفي، سمة ذهبية، ضبط الهوامش)');
    } else if (newStyle === 'religious') {
      setFontFamily('amiri');
      setQuranFontFamily('uthmanic');
      setPrimaryColor('emerald');
      setTextAlign('justify');
      setLineSpacing('loose');
      setFontSize('medium');
      setMargins('wide');
      toast.success('تم تفعيل نمط البحث الإسلامي (خط أميري ومصحفي، سمة زمردية، هوامش واسعة)');
    } else if (newStyle === 'simple') {
      setFontFamily('noto');
      setPrimaryColor('stone');
      setTextAlign(language === 'ar' ? 'right' : 'left');
      setLineSpacing('normal');
      setFontSize('small');
      setMargins('small');
      toast.success('تم تفعيل النمط العملي البسيط (خط نسخ معتدل، سمة حيادية، وهوامش مرنة)');
    }
  };

  const analyzeStyle = async () => {
    setIsAnalyzing(true);
    setStyle('smart');
    try {
      const hasQuran = exportText.includes('﴿') || /قال الله|سورة|آية/i.test(exportText);
      const hasHeadings = exportText.includes('#');

      // Immediate heuristic application for instant visual feedback
      if (hasQuran) {
        handleStyleChange('religious');
      } else if (hasHeadings) {
        handleStyleChange('book');
      } else {
        handleStyleChange('simple');
      }
      setStyle('smart');
      toast.info('جارٍ التحليل الذكي لمحتوى المستند واختيار التنسيق الأنسب...');

      const response = await fetch('/api/gemini/analyze-style', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: text.substring(0, 500) })
      });
      if (response.ok) {
        const data = await response.json();
        const suggestedStyle = data.style;
        if (['book', 'religious', 'simple'].includes(suggestedStyle)) {
          handleStyleChange(suggestedStyle);
          setStyle('smart');
          toast.success(`اكتمل التحليل الذكي: تم ضبط التنسيق على (${suggestedStyle === 'religious' ? 'بحث إسلامي' : suggestedStyle === 'book' ? 'كتاب كلاسيكي' : 'عملي بسيط'})`);
        }
      }
    } catch (e) {
      console.error('Failed to analyze style', e);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const exportPDF = async () => {
    setIsExporting(true);
    setExportProgress('تهيئة مستند PDF...');
    const toastId = toast.loading('جارٍ توليد وتبييض ملف الـ PDF الفاخر الخاص بكم، يرجى الانتظار...');
    await new Promise(resolve => setTimeout(resolve, 80));
    try {
      const pdf = new jsPDF(orientation === 'portrait' ? 'p' : 'l', 'mm', pageSize);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      // Optimize scale and quality for excellent sharpness while preventing OOM
      let pdfScale = 3.2; // High quality pixel ratio
      let pdfQuality = 0.95; // High JPEG quality
      if (totalPages > 40) {
        pdfScale = 1.8;
        pdfQuality = 0.80;
      } else if (totalPages > 20) {
        pdfScale = 2.2;
        pdfQuality = 0.85;
      } else if (totalPages > 8) {
        pdfScale = 2.8;
        pdfQuality = 0.90;
      }

      // Export Cover if included (target the hidden unscaled high quality element)
      if (includeCover) {
        setExportProgress('رسم صفحة الغلاف الفنية بجمالية عالية...');
        await new Promise(resolve => setTimeout(resolve, 100));
        const coverElement = document.getElementById('export-cover-page');
        if (coverElement) {
          const imgData = await captureElementToImage(coverElement, pdfScale, pdfQuality);
          pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
        }
      }

      // Export subsequent content pages (target the hidden unscaled high quality element)
      let addedFirstContentPage = false;
      for (let page = 1; page <= totalPages; page++) {
        setExportProgress(`معالجة وتحسين الصفحة رقم ${page} من أصل ${totalPages}...`);
        // Yield execution to key frame tasks and keep UI flowing but reduce delay for speed
        await new Promise(resolve => setTimeout(resolve, 25));
        
        const pageElement = document.getElementById(`export-page-template-${page}`);
        if (pageElement) {
          const imgData = await captureElementToImage(pageElement, pdfScale, pdfQuality);
          
          // Add a page construct for everything after cover OR after the first page
          if (includeCover || addedFirstContentPage) {
            pdf.addPage();
          } else {
            addedFirstContentPage = true;
          }
          
          pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
        }
      }

      setExportProgress('جارٍ حفظ وتوليد ملف PDF النهائي الخاص بكم...');
      await new Promise(resolve => setTimeout(resolve, 150));
      pdf.save(`${documentTitle || 'المفرغ الذكي_تصدير'}.pdf`);
      toast.success('تم تصدير مستند الـ PDF الفاخر بنجاح وتنزيله على جهازكم!', { id: toastId });
    } catch (e: any) {
      console.error('Failed to export PDF', e);
      toast.error(`عذراً، فشل تصدير الـ PDF بسبب: ${e?.message || 'مشكلة في تحميل الموارد الرسومية'}. يرجى محاولة التصدير كملف Word بدلاً من ذلك.`, { id: toastId, duration: 6000 });
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  const exportWord = async () => {
    setIsExporting(true);
    setExportProgress('تهيئة ملف Word...');
    await new Promise(resolve => setTimeout(resolve, 50));
    try {
      await exportToWordPro(exportText, {
        title: documentTitle || t('app.title'),
        style: style === 'smart' ? 'simple' : style,
        fontFamily,
        fontSize,
        lineSpacing,
        includeCover,
        color: primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48',
        templateId: selectedTemplateId
      });
    } catch (e) {
      console.error('Failed to export Word', e);
    } finally {
      setIsExporting(false);
      setExportProgress('');
    }
  };

  const isRTL = (str: string) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  


  const mmToPx = 3.779527559;
  const pageWidthMm = orientation === 'portrait' ? (pageSize === 'a4' ? 210 : 215.9) : (pageSize === 'a4' ? 297 : 279.4);
  const pageHeightMm = orientation === 'portrait' ? (pageSize === 'a4' ? 297 : 279.4) : (pageSize === 'a4' ? 210 : 215.9);
  const marginMm = margins === 'small' ? 10 : margins === 'normal' ? 20 : 30;

  const headerHeightMm = 15;
  const footerHeightMm = 15;

  const usablePageHeightMm = pageHeightMm - (marginMm * 2) - headerHeightMm - footerHeightMm;
  const contentWidthMm = pageWidthMm - (marginMm * 2);

  const pageWidthPx = pageWidthMm * mmToPx;
  const pageHeightPx = pageHeightMm * mmToPx;
  const marginPx = marginMm * mmToPx;
  const headerHeightPx = headerHeightMm * mmToPx;
  const footerHeightPx = footerHeightMm * mmToPx;
  const usablePageHeightPx = usablePageHeightMm * mmToPx;
  const contentWidthPx = contentWidthMm * mmToPx;

  const [previewScale, setPreviewScale] = useState(0.8);
  const [previewMode, setPreviewMode] = useState<'all' | 'single'>('all');
  const [selectedPageIndex, setSelectedPageIndex] = useState<number>(0);
  const [zoomLevel, setZoomLevel] = useState<'fit' | '75' | '100'>('fit');
  const [pageGroups, setPageGroups] = useState<number[][]>([]);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const effectiveScale = useMemo(() => {
    if (zoomLevel === '100') return 1.0;
    if (zoomLevel === '75') return 0.75;
    return previewScale;
  }, [zoomLevel, previewScale]);

  const parsedBlocks = useMemo(() => {
    return parseMarkdownBlocks(includeOriginal ? `${originalText}\n\n---\n\n${exportText}` : exportText);
  }, [exportText, includeOriginal, originalText]);

  const escapeHtml = (value: string): string =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const sanitizeHref = (url?: string): string => {
    if (!url) return '#';
    const trimmed = url.trim();
    if (trimmed.startsWith('#') || trimmed.startsWith('/')) return escapeHtml(trimmed);
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
        return escapeHtml(parsed.href);
      }
    } catch {}
    return '#';
  };

  const getSingleBlockHtml = React.useCallback((block: any) => {
    const themeColor = primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48';
    
    const compileInlinesToHtml = (inlines: any[], accentC: string): string => {
      return inlines.map(node => {
        const safeText = escapeHtml(node.text || '');
        if (node.type === 'bold') {
          return `<strong style="font-weight: bold; color: inherit;">${safeText}</strong>`;
        }
        if (node.type === 'italic') {
          return `<em style="font-style: italic; color: inherit;">${safeText}</em>`;
        }
        if (node.type === 'code') {
          return `<code style="font-family: monospace, Courier; background-color: rgba(0,0,0,0.05); padding: 2px 6px; border-radius: 4px; font-size: 0.9em; border: 1px solid rgba(0,0,0,0.08);">${safeText}</code>`;
        }
        if (node.type === 'link') {
          return `<a href="${sanitizeHref(node.url)}" style="color: ${accentC}; text-decoration: underline; font-weight: 500;" target="_blank" rel="noopener noreferrer">${safeText}</a>`;
        }
        if (node.type === 'quran_inline') {
          const wrapped = safeText.startsWith('﴿') && safeText.endsWith('﴾') ? safeText : `﴿${safeText}﴾`;
          return `<span style="color: #166534; font-weight: bold; font-family: ${getQuranFontFamily(quranFontFamily)};">${wrapped}</span>`;
        }
        if (node.type === 'hadith_inline') {
          const wrapped = safeText.startsWith('«') && safeText.endsWith('»') ? safeText : `«${safeText}»`;
          return `<span style="color: #991B1B; font-weight: bold; font-family: ${getQuranFontFamily(quranFontFamily)};">${wrapped}</span>`;
        }
        if (node.type === 'footnote_ref') {
          return `<sup class="pdf-footnote-ref" style="font-size: 0.72em; font-weight: bold; color: ${accentC}; padding: 0 2px;">[${escapeHtml(String(node.footnoteId ?? ''))}]</sup>`;
        }
        return safeText;
      }).join('');
    };

    const dir = block.isRtl ? 'rtl' : 'ltr';
    let align = textAlign === 'justify' ? 'justify' : (textAlign === 'center' ? 'center' : (textAlign === 'left' ? 'left' : 'right'));
    const h1Font = resolvedHeadingFont;
    const h2Font = resolvedHeadingFont;
    const h3Font = resolvedHeadingFont;
    const bodyFont = resolvedBodyFont;
    
    let baseStyle = `direction: ${dir}; text-align: ${align}; font-family: ${bodyFont}; font-size: ${fontSizePx}; line-height: ${lineHeightVal}; word-break: break-word; box-sizing: border-box;`;

    if (block.type === 'h1') {
      let h1Style = `direction: ${dir}; text-align: center; font-family: ${h1Font}; font-size: calc(${fontSizePx} * 1.75); font-weight: 900; color: ${themeColor}; margin-top: 0.8em; margin-bottom: 0.5em; line-height: 1.35; border-bottom: 1px solid ${themeColor}22; padding-bottom: 8px;`;
      return `<h1 class="document-h1" style="${h1Style}">${compileInlinesToHtml(block.inlines || [], themeColor)}</h1>`;
    } 
    else if (block.type === 'h2') {
      let h2Style = `direction: ${dir}; text-align: ${align}; font-family: ${h2Font}; font-size: calc(${fontSizePx} * 1.4); font-weight: 800; color: ${themeColor}; margin-top: 0.7em; margin-bottom: 0.4em; line-height: 1.4; border-right: 4px solid ${themeColor}; padding-right: 12px;`;
      return `<h2 class="document-h2" style="${h2Style}">${compileInlinesToHtml(block.inlines || [], themeColor)}</h2>`;
    } 
    else if (block.type === 'h3') {
      let h3Style = `direction: ${dir}; text-align: ${align}; font-family: ${h3Font}; font-size: calc(${fontSizePx} * 1.15); font-weight: 700; color: ${textColor}; margin-top: 0.6em; margin-bottom: 0.3em; line-height: 1.4; padding-right: 6px;`;
      return `<h3 class="document-h3" style="${h3Style}">${compileInlinesToHtml(block.inlines || [], themeColor)}</h3>`;
    } 
    else if (block.type === 'footnote') {
      let fnStyle = `direction: ${dir}; text-align: right; font-family: ${bodyFont}; font-size: calc(${fontSizePx} * 0.82); color: #4B5563; margin-top: 0.8em; margin-bottom: 0.3em; line-height: 1.6; border-top: 1px solid #E5E7EB; padding-top: 6px;`;
      return `<div class="document-footnote" style="${fnStyle}">${compileInlinesToHtml(block.inlines || [], themeColor)}</div>`;
    } 
    else if (block.type === 'quran') {
      let quranStyle = `${baseStyle} color: ${quranHadithColor}; text-align: center; font-weight: bold; font-size: calc(${fontSizePx} * 1.25); font-family: ${getQuranFontFamily(quranFontFamily)}; margin: 0.8em auto; background: rgba(22,101,52,0.03); border: 1.5px double rgba(22,101,52,0.15); border-radius: 16px; padding: 16px 20px; line-height: calc(${lineHeightVal} * 1.1); max-width: 85%; box-shadow: 0 4px 10px rgba(0,0,0,0.02);`;
      let innerContent = compileInlinesToHtml(block.inlines || [], themeColor);
      let citationHtml = '';
      const citMatch = innerContent.match(/\[(.*?:.*?)\]\s*$/);
      if (citMatch) {
        citationHtml = ` <span style="font-size: 0.85em; color: #047857; font-weight: normal;">[${citMatch[1]}]</span>`;
        innerContent = innerContent.replace(/\[(.*?:.*?)\]\s*$/, '').trim();
      }
      if (innerContent.startsWith('﴿')) innerContent = innerContent.substring(1).trim();
      if (innerContent.endsWith('﴾')) innerContent = innerContent.substring(0, innerContent.length - 1).trim();

      return `<div class="quran-block" style="${quranStyle}">﴿ ${innerContent} ﴾${citationHtml}</div>`;
    } 
    else if (block.type === 'hadith') {
      let hadithStyle = `${baseStyle} color: #991B1B; font-size: calc(${fontSizePx} * 1.05); line-height: 1.7; background: rgba(153,27,27,0.02); border-right: 3px solid #991B1B; border-radius: 4px; padding: 10px 14px; margin: 0.8em 0;`;
      let innerHadith = compileInlinesToHtml(block.inlines || [], themeColor);
      if (innerHadith.startsWith('«')) innerHadith = innerHadith.substring(1).trim();
      if (innerHadith.endsWith('»')) innerHadith = innerHadith.substring(0, innerHadith.length - 1).trim();

      return `<div class="hadith-block" style="${hadithStyle}">« ${innerHadith} »</div>`;
    } 
    else if (block.type === 'blockquote') {
      let bqStyle = `${baseStyle} color: #4B5563; font-style: italic; background: #F9FAFB; border-right: 4.5px solid ${themeColor}; padding: 12px 16px; border-radius: 8px; margin: 0.9em 0; line-height: 1.75; font-size: calc(${fontSizePx} * 1.02); font-family: ${getQuranFontFamily(quranFontFamily)};`;
      return `<blockquote class="document-blockquote" style="${bqStyle}">${escapeHtml(block.content || '')}</blockquote>`;
    } 
    else if (block.type === 'list') {
      let listContainerStyle = `${baseStyle} margin-bottom: 0.8em; padding-right: 24px; line-height: ${lineHeightVal};`;
      let listHtml = `<ul style="${listContainerStyle} list-style-type: ${block.listType === 'ordered' ? 'decimal' : 'disc'};">`;
      
      block.listItems?.forEach((item: any) => {
        listHtml += `<li style="margin-bottom: 0.4em; padding-right: 4px;">${compileInlinesToHtml(item.inlines, themeColor)}</li>`;
      });
      
      listHtml += `</ul>`;
      return listHtml;
    } 
    else if (block.type === 'table') {
      let tableContainerStyle = `margin: 1.0em 0; width: 100%; border-collapse: collapse; font-size: calc(${fontSizePx} * 0.95); direction: ${dir}; text-align: right; box-shadow: 0 4px 12px rgba(0,0,0,0.02); border-radius: 12px; overflow: hidden; border: 1px solid #E5E7EB;`;
      let tableHtml = `<table style="${tableContainerStyle}">`;
      
      if (block.headers && block.headers.length > 0) {
        tableHtml += `<thead style="background-color: ${themeColor}; color: #FFFFFF;"><tr>`;
        block.headers.forEach((h: any) => {
          tableHtml += `<th style="padding: 10px 14px; font-weight: bold; border-bottom: 2px solid rgba(0,0,0,0.1); text-align: center;">${escapeHtml(h.text || '')}</th>`;
        });
        tableHtml += `</tr></thead>`;
      }
      
      if (block.rows && block.rows.length > 0) {
        tableHtml += `<tbody>`;
        block.rows.forEach((r: any, rIdx: number) => {
          let rowBg = rIdx % 2 === 0 ? '#FFFFFF' : '#F9FAFB';
          tableHtml += `<tr style="background-color: ${rowBg}; border-bottom: 1px solid #E5E7EB; transition: background-color 0.15s ease;">`;
          r.cells.forEach((cell: any) => {
            tableHtml += `<td style="padding: 8px 14px; color: #374151; line-height: 1.6;">${compileInlinesToHtml(cell.inlines, themeColor)}</td>`;
          });
          tableHtml += `</tr>`;
        });
        tableHtml += `</tbody>`;
      }
      
      tableHtml += `</table>`;
      return tableHtml;
    } 
    else if (block.type === 'code-block') {
      let blockStyle = `direction: ltr; text-align: left; font-family: monospace, Courier; font-size: calc(${fontSizePx} * 0.9); background: #F3F4F6; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 14px; line-height: 1.5; margin: 0.8em 0; overflow-x: auto; color: #1F2937;`;
      return `<pre style="${blockStyle}"><code>${escapeHtml(block.content || '')}</code></pre>`;
    } 
    else if (block.type === 'divider') {
      return `<hr style="border: 0; border-top: 1px solid #E5E7EB; margin: 1.5em 0;" />`;
    } 
    else if (block.type === 'callout') {
      let colStyle = `${baseStyle} background: linear-gradient(135deg, ${themeColor}0A, ${themeColor}12); border: 1px solid ${themeColor}22; border-right: 4px solid ${themeColor}; padding: 12px 16px; border-radius: 12px; margin: 0.9em 0; box-shadow: 0 4px 15px rgba(0,0,0,0.015);`;
       return `<div class="callout-box" style="${colStyle}">
         <div style="color: #374151; line-height: inherit; font-size: 0.98em;">${compileInlinesToHtml(block.inlines || [], themeColor)}</div>
       </div>`;
    } 
    else {
      // Standard Paragraph
      let pStyle = `${baseStyle} font-size: ${fontSizePx}; line-height: ${lineHeightVal}; margin-bottom: 0.6em; color: ${textColor}; text-align: ${textAlign === 'justify' ? 'justify' : textAlign}; text-justify: inter-word;`;
      return `<p class="document-paragraph" style="${pStyle}">${compileInlinesToHtml(block.inlines || [], themeColor)}</p>`;
    }
  }, [fontFamily, quranFontFamily, primaryColor, quranHadithColor, textAlign, textColor, fontSizePx, lineHeightVal, resolvedBodyFont, resolvedHeadingFont]);

  const measurerBlockIndices = useMemo(() => {
    return parsedBlocks.map((_, i) => i);
  }, [parsedBlocks]);

  const measureAndPaginate = React.useCallback(() => {
    const container = document.getElementById('block-measurer');
    if (!container) return;
    const elements = container.querySelectorAll('[data-block-idx]');
    if (elements.length === 0) return;

    const groups: number[][] = [];
    let currentGroup: number[] = [];
    let currentHeight = 0;
    const gap = 16; // 16px spacing gap between blocks
    const effectiveMaxHeight = usablePageHeightPx - 10; // Safe height to avoid clipping text

    elements.forEach((el) => {
      const idxAttr = el.getAttribute('data-block-idx');
      if (idxAttr === null) return;
      const idx = parseInt(idxAttr, 10);
      const height = (el as HTMLElement).offsetHeight;

      if (currentGroup.length > 0 && currentHeight + height + gap > effectiveMaxHeight) {
        groups.push(currentGroup);
        currentGroup = [idx];
        currentHeight = height;
      } else {
        currentGroup.push(idx);
        currentHeight += height + (currentGroup.length > 1 ? gap : 0);
      }
    });

    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }

    setPageGroups(groups);
  }, [usablePageHeightPx]);

  useEffect(() => {
    // Wait a brief tick for the DOM elements to update and styles to apply
    const timer = setTimeout(() => {
      measureAndPaginate();
    }, 60);
    return () => clearTimeout(timer);
  }, [
    exportText, 
    includeOriginal, 
    originalText, 
    style, 
    fontSize, 
    lineSpacing, 
    fontFamily, 
    quranFontFamily, 
    textAlign, 
    usablePageHeightPx, 
    contentWidthPx, 
    selectedTemplateId, 
    primaryColor, 
    margins, 
    pageSize, 
    orientation, 
    measureAndPaginate
  ]);

  useEffect(() => {
    if (!previewContainerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const containerWidth = entry.contentRect.width;
        // Keep a healthy 48px padding buffer for clean framing
        const availableWidth = Math.max(200, containerWidth - 48);
        const scale = Math.max(0.2, Math.min(1, availableWidth / pageWidthPx));
        setPreviewScale(scale);
      }
    });
    observer.observe(previewContainerRef.current);
    return () => observer.disconnect();
  }, [pageWidthPx]);

  const handlePrintDocument = () => {
    const printContainer = document.getElementById('pdf-pages-container');
    if (!printContainer) {
      toast.error('لم يتم العثور على صفحات المستند للطباعة');
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>${escapeHtml(documentTitle || 'مستند المفرغ الذكي')}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Noto+Naskh+Arabic:wght@400;700&family=Cairo:wght@400;700&display=swap">
        <style>
          @page {
            size: ${pageSize === 'letter' ? 'letter' : 'A4'} ${orientation};
            margin: 0;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #111827;
          }
          .print-page-wrapper {
            page-break-after: always;
            break-after: page;
            box-sizing: border-box;
            width: ${pageWidthPx}px;
            height: ${pageHeightPx}px;
            padding: ${marginPx}px;
            margin: 0 auto;
            position: relative;
            background: #ffffff;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            overflow: hidden;
          }
          @media print {
            .print-page-wrapper {
              page-break-after: always;
              break-after: page;
              height: 100vh;
            }
          }
        </style>
      </head>
      <body>
        ${printContainer.innerHTML}
      </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        try {
          document.body.removeChild(iframe);
        } catch (e) {}
      }, 2000);
    }, 400);
  };

  const activePageGroups = pageGroups.length > 0 ? pageGroups : [measurerBlockIndices];
  const totalPages = activePageGroups.length;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  const CoverPage = () => {
    const themeColor = primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48';
    
    return (
      <div 
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '80px 60px',
          backgroundColor: '#FFFFFF',
          position: 'relative',
          overflow: 'hidden',
          boxSizing: 'border-box',
          color: themeColor,
          direction: language === 'ar' ? 'rtl' : 'ltr',
          fontFamily: resolvedBodyFont
        }}
      >
        {/* Modular Islamic Decorative border with corners, guides & domes */}
        <IslamicDecorativeBorder color={themeColor} />
        
        {/* Ambient watermark pattern */}
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.04, backgroundImage: `radial-gradient(${themeColor} 1.2px, transparent 1.2px)`, backgroundSize: '24px 24px', pointerEvents: 'none' }} />
        
        <div style={{ marginBottom: '60px', position: 'relative', zIndex: 10 }}>
          <div 
            style={{ 
              width: '80px', 
              height: '80px', 
              borderRadius: '9999px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              marginBottom: '16px', 
              marginLeft: 'auto', 
              marginRight: 'auto', 
              boxShadow: '0 4px 12px rgba(0,0,0,0.06)', 
              backgroundColor: '#FFFFFF', 
              border: `2.5px solid ${themeColor}` 
            }}
          >
            <BookOpen style={{ width: '40px', height: '40px', color: themeColor }} />
          </div>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: themeColor, fontFamily: resolvedHeadingFont, letterSpacing: '1px' }}>منصة المفرغ الذكي للأبحاث والتحقيق</div>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'relative', zIndex: 10, maxWidth: '90%' }}>
          <h1 
            style={{ 
              fontSize: '44px', 
              fontWeight: 900, 
              color: themeColor, 
              fontFamily: resolvedHeadingFont, 
              marginBottom: '20px',
              lineHeight: 1.25,
              textShadow: '0 2px 5px rgba(0,0,0,0.04)',
              wordBreak: 'break-word'
            }}
          >
            {documentTitle || t('app.title')}
          </h1>
          <div style={{ width: '160px', height: '3px', backgroundColor: themeColor, margin: '15px auto 25px', borderRadius: '2px', opacity: 0.7 }} />
          <p style={{ fontSize: '18px', color: '#1f2937', fontWeight: 600 }}>{t('export.style.' + style)}</p>
        </div>

        <div style={{ marginTop: 'auto', textAlign: 'center', position: 'relative', zIndex: 10 }}>
          <div style={{ width: '180px', height: '1px', backgroundColor: `${themeColor}22`, margin: '0 auto 16px' }} />
          <p style={{ fontSize: '14px', color: themeColor, fontWeight: 'bold', letterSpacing: '0.5px', direction: 'ltr' }}>
            https://the-smart-transcriber.ai.studio/
          </p>
          <p style={{ fontSize: '12px', color: '#374151', fontWeight: 500, marginTop: '6px' }}>
            {t('export.footer')}
          </p>
        </div>
      </div>
    );
  };

  const documentHtml = useMemo(() => {
    let html = '';
    const themeColor = primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48';
    
    // Support inline nodes renderer inside
    const compileInlinesToHtml = (inlines: any[], accentC: string): string => {
      return inlines.map(node => {
        const safeText = escapeHtml(node.text || '');
        if (node.type === 'bold') {
          return `<strong style="font-weight: bold; color: inherit;">${safeText}</strong>`;
        }
        if (node.type === 'italic') {
          return `<em style="font-style: italic; color: inherit;">${safeText}</em>`;
        }
        if (node.type === 'code') {
          return `<code style="font-family: monospace, Courier; background-color: rgba(0,0,0,0.05); padding: 2px 6px; border-radius: 4px; font-size: 0.9em; border: 1px solid rgba(0,0,0,0.08);">${safeText}</code>`;
        }
        if (node.type === 'link') {
          return `<a href="${sanitizeHref(node.url)}" style="color: ${accentC}; text-decoration: underline; font-weight: 500;" target="_blank" rel="noopener noreferrer">${safeText}</a>`;
        }
        if (node.type === 'quran_inline') {
          const wrapped = safeText.startsWith('﴿') && safeText.endsWith('﴾') ? safeText : `﴿${safeText}﴾`;
          return `<span style="color: #166534; font-weight: bold; font-family: ${getQuranFontFamily(quranFontFamily)};">${wrapped}</span>`;
        }
        if (node.type === 'hadith_inline') {
          const wrapped = safeText.startsWith('«') && safeText.endsWith('»') ? safeText : `«${safeText}»`;
          return `<span style="color: #991B1B; font-weight: bold; font-family: ${getQuranFontFamily(quranFontFamily)};">${wrapped}</span>`;
        }
        if (node.type === 'footnote_ref') {
          return `<sup class="pdf-footnote-ref" style="font-size: 0.72em; font-weight: bold; color: ${accentC}; padding: 0 2px;">[${escapeHtml(String(node.footnoteId ?? ''))}]</sup>`;
        }
        return safeText;
      }).join('');
    };

    if (style === 'religious') {
      html += `<div style="text-align: center; margin-bottom: 40px; font-size: 34px; color: ${quranHadithColor}; font-weight: bold; font-family: ${getQuranFontFamily(quranFontFamily)};">﷽</div>`;
    }
    
    // Parse markdown blocks perfectly using our imported advanced parser
    const parsedBlocksArray = parseMarkdownBlocks(includeOriginal ? `${originalText}\n\n---\n\n${exportText}` : exportText);

    parsedBlocksArray.forEach((block) => {
      const dir = block.isRtl ? 'rtl' : 'ltr';
      let align = textAlign === 'justify' ? 'justify' : (textAlign === 'center' ? 'center' : (textAlign === 'left' ? 'left' : 'right'));
      const fallbackFont = fontFamily === 'amiri' ? 'Amiri, serif' : fontFamily === 'traditional' ? 'Traditional Arabic, serif' : 'Noto Naskh Arabic, sans-serif';
      const h1Font = activeTemplate ? activeTemplate.typography.h1Font : fallbackFont;
      const h2Font = activeTemplate ? activeTemplate.typography.h2Font : fallbackFont;
      const h3Font = activeTemplate ? activeTemplate.typography.h3Font : fallbackFont;
      const bodyFont = activeTemplate ? activeTemplate.typography.bodyFont : fallbackFont;
      
      let baseStyle = `direction: ${dir}; text-align: ${align}; font-family: ${bodyFont}; word-break: break-word; box-sizing: border-box;`;

      if (block.type === 'h1') {
        let h1Style = `direction: ${dir}; text-align: center; font-family: ${h1Font}; font-size: 1.85em; font-weight: 900; color: ${themeColor}; margin-top: 1.6em; margin-bottom: 0.9em; line-height: 1.35; border-bottom: 1px solid ${themeColor}22; padding-bottom: 8px;`;
        html += `<h1 class="document-h1" style="${h1Style}">${compileInlinesToHtml(block.inlines || [], themeColor)}</h1>`;
      } 
      else if (block.type === 'h2') {
        let h2Style = `direction: ${dir}; text-align: ${align}; font-family: ${h2Font}; font-size: 1.45em; font-weight: 800; color: ${themeColor}; margin-top: 1.3em; margin-bottom: 0.7em; line-height: 1.4; border-right: 4px solid ${themeColor}; padding-right: 12px;`;
        html += `<h2 class="document-h2" style="${h2Style}">${compileInlinesToHtml(block.inlines || [], themeColor)}</h2>`;
      } 
      else if (block.type === 'h3') {
        let h3Style = `direction: ${dir}; text-align: ${align}; font-family: ${h3Font}; font-size: 1.25em; font-weight: 700; color: ${textColor}; margin-top: 1.1em; margin-bottom: 0.5em; line-height: 1.4; padding-right: 6px;`;
        html += `<h3 class="document-h3" style="${h3Style}">${compileInlinesToHtml(block.inlines || [], themeColor)}</h3>`;
      } 
      else if (block.type === 'footnote') {
        let fnStyle = `direction: ${dir}; text-align: right; font-family: ${bodyFont}; font-size: 0.82em; color: #4B5563; margin-top: 1.0em; margin-bottom: 0.4em; line-height: 1.6; border-top: 1px solid #E5E7EB; padding-top: 6px;`;
        html += `<div class="document-footnote" style="${fnStyle}">${compileInlinesToHtml(block.inlines || [], themeColor)}</div>`;
      }
      else if (block.type === 'quran') {
        let quranStyle = `${baseStyle} color: #166534; text-align: center; font-weight: bold; font-size: 1.25em; font-family: ${getQuranFontFamily(quranFontFamily)}; margin: 1.5em auto; background: rgba(22,101,52,0.03); border: 1.5px double rgba(22,101,52,0.15); border-radius: 16px; padding: 20px 24px; line-height: 1.8; max-width: 85%; box-shadow: 0 4px 10px rgba(0,0,0,0.02);`;
        let innerText = compileInlinesToHtml(block.inlines || [], themeColor);
        let citationHtml = '';
        const citMatch = innerText.match(/\[(.*?:.*?)\]\s*$/);
        if (citMatch) {
          citationHtml = ` <span style="font-size: 0.85em; color: #047857; font-weight: normal;">[${citMatch[1]}]</span>`;
          innerText = innerText.replace(/\[(.*?:.*?)\]\s*$/, '').trim();
        }
        if (innerText.startsWith('﴿')) innerText = innerText.substring(1).trim();
        if (innerText.endsWith('﴾')) innerText = innerText.substring(0, innerText.length - 1).trim();

        html += `<div class="quran-block" style="${quranStyle}">﴿ ${innerText} ﴾${citationHtml}</div>`;
      } 
      else if (block.type === 'hadith') {
        let hadithStyle = `${baseStyle} color: #991B1B; font-size: 1.05em; line-height: 1.7; background: rgba(153,27,27,0.02); border-right: 3px solid #991B1B; border-radius: 4px; padding: 12px 18px; margin: 1.2em 0;`;
        let innerHadith = compileInlinesToHtml(block.inlines || [], themeColor);
        if (innerHadith.startsWith('«')) innerHadith = innerHadith.substring(1).trim();
        if (innerHadith.endsWith('»')) innerHadith = innerHadith.substring(0, innerHadith.length - 1).trim();

        html += `<div class="hadith-block" style="${hadithStyle}">« ${innerHadith} »</div>`;
      } 
      else if (block.type === 'blockquote') {
        let bqStyle = `${baseStyle} color: #4B5563; font-style: italic; background: #F9FAFB; border-right: 4.5px solid ${themeColor}; padding: 16px 20px; border-radius: 8px; margin: 1.4em 0; line-height: 1.75; font-size: 1.02em; font-family: ${getQuranFontFamily(quranFontFamily)};`;
        html += `<blockquote class="document-blockquote" style="${bqStyle}">${escapeHtml(block.content || '')}</blockquote>`;
      } 
      else if (block.type === 'list') {
        let listContainerStyle = `${baseStyle} margin-bottom: 1.2em; padding-right: 28px; line-height: 1.7;`;
        let listHtml = `<ul style="${listContainerStyle} list-style-type: ${block.listType === 'ordered' ? 'decimal' : 'disc'};">`;
        
        block.listItems?.forEach((item) => {
          listHtml += `<li style="margin-bottom: 0.5em; padding-right: 4px;">${compileInlinesToHtml(item.inlines, themeColor)}</li>`;
        });
        
        listHtml += `</ul>`;
        html += listHtml;
      } 
      else if (block.type === 'table') {
        let tableContainerStyle = `margin: 1.5em 0; width: 100%; border-collapse: collapse; font-size: 0.95em; direction: ${dir}; text-align: right; box-shadow: 0 4px 12px rgba(0,0,0,0.02); border-radius: 12px; overflow: hidden; border: 1px solid #E5E7EB;`;
        let tableHtml = `<table style="${tableContainerStyle}">`;
        
        if (block.headers && block.headers.length > 0) {
          tableHtml += `<thead style="background-color: ${themeColor}; color: #FFFFFF;"><tr>`;
          block.headers.forEach(h => {
            tableHtml += `<th style="padding: 12px 16px; font-weight: bold; border-bottom: 2px solid rgba(0,0,0,0.1); text-align: center;">${escapeHtml(h.text || '')}</th>`;
          });
          tableHtml += `</tr></thead>`;
        }
        
        if (block.rows && block.rows.length > 0) {
          tableHtml += `<tbody>`;
          block.rows.forEach((r, rIdx) => {
            let rowBg = rIdx % 2 === 0 ? '#FFFFFF' : '#F9FAFB';
            tableHtml += `<tr style="background-color: ${rowBg}; border-bottom: 1px solid #E5E7EB; transition: background-color 0.15s ease;">`;
            r.cells.forEach(cell => {
              tableHtml += `<td style="padding: 10px 16px; color: #374151; line-height: 1.6;">${compileInlinesToHtml(cell.inlines, themeColor)}</td>`;
            });
            tableHtml += `</tr>`;
          });
          tableHtml += `</tbody>`;
        }
        
        tableHtml += `</table>`;
        html += tableHtml;
      } 
      else if (block.type === 'code-block') {
        let blockStyle = `direction: ltr; text-align: left; font-family: monospace, Courier; font-size: 0.9em; background: #F3F4F6; border: 1px solid #E5E7EB; border-radius: 8px; padding: 14px 18px; line-height: 1.5; margin: 1.2em 0; overflow-x: auto; color: #1F2937;`;
        html += `<pre style="${blockStyle}"><code>${escapeHtml(block.content || '')}</code></pre>`;
      } 
      else if (block.type === 'divider') {
        html += `<hr style="border: 0; border-top: 1px solid #E5E7EB; margin: 2em 0;" />`;
      } 
      else if (block.type === 'callout') {
        let colStyle = `${baseStyle} background: linear-gradient(135deg, ${themeColor}0A, ${themeColor}12); border: 1px solid ${themeColor}22; border-right: 4px solid ${themeColor}; padding: 16px 20px; border-radius: 12px; margin: 1.3em 0; box-shadow: 0 4px 15px rgba(0,0,0,0.015);`;
         html += `<div class="callout-box" style="${colStyle}">
           <div style="color: #374151; line-height: inherit; font-size: 0.98em;">${compileInlinesToHtml(block.inlines || [], themeColor)}</div>
         </div>`;
      } 
      else {
        // Standard Paragraph
        let pStyle = `${baseStyle} font-size: 1em; margin-bottom: 1.1em; color: ${textColor}; line-height: inherit; text-align: ${textAlign === 'justify' ? 'justify' : textAlign}; text-justify: inter-word;`;
        html += `<p class="document-paragraph" style="${pStyle}">${compileInlinesToHtml(block.inlines || [], themeColor)}</p>`;
      }
    });

    return html;
  }, [exportText, includeOriginal, originalText, style, quranHadithColor, textColor, fontFamily, quranFontFamily, textAlign, fontSize, lineSpacing, primaryColor]);

  const DocumentContent = () => (
    <div 
      id="export-preview-content"
      className="export-preview-content"
      style={{
        width: `${contentWidthPx}px`,
        maxWidth: '100%',
        fontFamily: resolvedBodyFont,
        fontSize: fontSizePx,
        lineHeight: lineHeightVal,
        color: textColor,
        direction: language === 'ar' ? 'rtl' : 'ltr',
        textAlign: textAlign,
        whiteSpace: 'pre-wrap',
        boxSizing: 'border-box',
        overflow: 'hidden',
        wordBreak: 'break-word',
      }}
      dangerouslySetInnerHTML={{ __html: documentHtml }}
    />
  );

  // Map of all footnote definitions in document text
  const docFootnotesDefinitions = useMemo(() => {
    const map: Record<number, string> = {};
    const fnRegex = /^\[\^(\d+)\]:\s*(.*)$/gm;
    let match;
    while ((match = fnRegex.exec(exportText)) !== null) {
      const num = parseInt(match[1], 10);
      map[num] = match[2].trim();
    }
    return map;
  }, [exportText]);

  const getFootnotesForPage = (pageIndex: number): { id: number; text: string }[] => {
    const blockIdxs = activePageGroups[pageIndex] || [];
    const fnIdsOnPage = new Set<number>();
    blockIdxs.forEach(bIdx => {
      const blk = parsedBlocks[bIdx];
      if (blk && blk.type !== 'footnote') {
        const text = blk.content || '';
        const matches = text.match(/\[\^(\d+)\]/g);
        if (matches) {
          matches.forEach(m => {
            const num = parseInt(m.replace(/[^\d]/g, ''), 10);
            if (num) fnIdsOnPage.add(num);
          });
        }
      }
    });

    const list: { id: number; text: string }[] = [];
    Array.from(fnIdsOnPage).sort((a, b) => a - b).forEach(id => {
      if (docFootnotesDefinitions[id]) {
        list.push({ id, text: docFootnotesDefinitions[id] });
      }
    });
    return list;
  };

  const PageContent = ({ pageIndex }: { pageIndex: number }) => {
    const blocksIdxs = activePageGroups[pageIndex] || [];
    const pageFootnotes = getFootnotesForPage(pageIndex);

    return (
      <div 
        id="export-preview-content"
        className="export-preview-content"
        style={{
          width: `${contentWidthPx}px`,
          maxWidth: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily: resolvedBodyFont,
          fontSize: fontSizePx,
          lineHeight: lineHeightVal,
          color: textColor,
          direction: language === 'ar' ? 'rtl' : 'ltr',
          textAlign: textAlign,
          boxSizing: 'border-box',
          wordBreak: 'break-word',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {blocksIdxs.map((blockIdx) => {
            const block = parsedBlocks[blockIdx];
            if (!block) return null;
            if (block.type === 'footnote' && Object.keys(docFootnotesDefinitions).length > 0) return null;
            return (
              <div 
                key={blockIdx}
                dangerouslySetInnerHTML={{ __html: getSingleBlockHtml(block) }}
              />
            );
          })}
        </div>

        {pageFootnotes.length > 0 && (
          <div style={{ marginTop: 'auto', paddingTop: '10px', direction: 'rtl', textAlign: 'right' }}>
            <div style={{ width: '100px', height: '1.2px', backgroundColor: '#9CA3AF', marginBottom: '8px' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {pageFootnotes.map(fn => (
                <div key={fn.id} style={{ fontSize: `calc(${fontSizePx} * 0.75)`, lineHeight: 1.4, color: '#4B5563' }}>
                  <sup style={{ fontWeight: 'bold', color: primaryColor === 'emerald' ? '#0F5132' : '#374151', marginLeft: '4px' }}>[{fn.id}]</sup>
                  <span>{fn.text}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderActionsArea = () => (
    <div className="p-4 sm:p-5 bg-neutral-900/60 backdrop-blur-2xl border-t border-white/10 shrink-0 w-full relative z-50 rounded-b-[2.5rem] md:rounded-bl-none shadow-[0_-10px_40px_rgba(0,0,0,0.3)]" dir="rtl">
      <div className="flex flex-col gap-3">
        {/* Primary download buttons */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
          {/* PDF */}
          <button 
            onClick={exportPDF} 
            disabled={isExporting} 
            className="h-12 sm:h-14 rounded-2xl bg-gradient-to-t from-amber-900 to-amber-700 hover:from-amber-800 hover:to-amber-600 border border-amber-500/30 text-white font-black text-xs sm:text-sm transition-all flex flex-col items-center justify-center gap-1 shadow-lg shadow-amber-900/20 disabled:opacity-40 cursor-pointer active:scale-95 shrink-0"
          >
            {isExporting ? (
              <div className="flex flex-col items-center gap-0.5">
                <Loader2 className="w-4 h-4 animate-spin text-amber-200" />
                {exportProgress && <span className="text-[9px] text-amber-200/80 truncate max-w-[80px]">{exportProgress}</span>}
              </div>
            ) : <><FileText className="w-5 h-5 text-amber-300 drop-shadow-md" /> PDF</>}
          </button>

          {/* Word */}
          <button 
            onClick={exportWord} 
            disabled={isExporting} 
            className="h-12 sm:h-14 rounded-2xl bg-gradient-to-t from-cyan-900 to-cyan-700 hover:from-cyan-800 hover:to-cyan-600 border border-cyan-500/30 text-white font-black text-xs sm:text-sm transition-all flex flex-col items-center justify-center gap-1 shadow-lg shadow-cyan-900/20 disabled:opacity-40 cursor-pointer active:scale-95 shrink-0"
          >
            {isExporting ? (
              <div className="flex flex-col items-center gap-0.5">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-200" />
                {exportProgress && <span className="text-[9px] text-cyan-200/80 truncate max-w-[80px]">{exportProgress}</span>}
              </div>
            ) : <><FileType className="w-5 h-5 text-cyan-300 drop-shadow-md" /> Word</>}
          </button>

          {/* Image */}
          <button 
            onClick={exportImage} 
            disabled={isExporting} 
            className="h-12 sm:h-14 rounded-2xl bg-gradient-to-t from-emerald-900 to-emerald-700 hover:from-emerald-800 hover:to-emerald-600 border border-emerald-500/30 text-white font-black text-xs sm:text-sm transition-all flex flex-col items-center justify-center gap-1 shadow-lg shadow-emerald-900/20 disabled:opacity-40 cursor-pointer active:scale-95 shrink-0"
          >
            {isExporting ? (
              <div className="flex flex-col items-center gap-0.5">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-200" />
                {exportProgress && <span className="text-[9px] text-emerald-200/80 truncate max-w-[80px]">{exportProgress}</span>}
              </div>
            ) : <><Paintbrush className="w-5 h-5 text-emerald-300 drop-shadow-md" /> صورة</>}
          </button>
        </div>

        {/* ZIP/Single selector */}
        <div className="flex bg-black/40 border border-white/10 p-1 rounded-xl gap-1 shrink-0 h-10 w-full font-serif text-[10px] sm:text-xs">
          <button
            onClick={() => setImageExportType('zip')}
            className={`rounded-lg font-black transition-all cursor-pointer flex-1 flex items-center justify-center gap-2 ${imageExportType === 'zip' ? 'bg-white/10 text-emerald-400 border border-emerald-500/30 shadow-sm' : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'}`}
          >
            حزمة ZIP
          </button>
          <button
            onClick={() => setImageExportType('single')}
            className={`rounded-lg font-black transition-all cursor-pointer flex-1 flex items-center justify-center gap-2 ${imageExportType === 'single' ? 'bg-white/10 text-emerald-400 border border-emerald-500/30 shadow-sm' : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'}`}
          >
            صورة ممتدة
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
      animate={{ opacity: 1, backdropFilter: 'blur(16px)' }}
      exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
      transition={{ type: "spring", damping: 30, stiffness: 155 }}
      className="fixed inset-0 z-[150] bg-black/40 flex flex-col justify-end md:items-center md:justify-center p-0 md:p-6 overflow-hidden md:overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 40 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 40 }}
        transition={{ type: "spring", damping: 28, stiffness: 200, mass: 1 }}
        className="bg-neutral-900/80 backdrop-blur-3xl border-t md:border-t-0 md:border border-white/10 shadow-[0_-15px_60px_-15px_rgba(0,0,0,0.6)] md:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] w-full h-fit max-h-[90dvh] md:h-[90vh] rounded-t-[2.5rem] md:rounded-[2.5rem] md:max-w-5xl flex flex-col md:flex-row-reverse text-stone-100 relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* Mobile Unified Top Nav Switcher */}
        <div className="md:hidden flex flex-col items-center gap-4 px-5 py-5 bg-neutral-900/40 border-b border-white/10 shrink-0 w-full" dir="rtl">
          {/* Handle bar for bottom sheet look */}
          <div className="w-12 h-1.5 bg-white/20 rounded-full absolute top-2.5 left-1/2 -translate-x-1/2" />
          
          <div className="w-full flex items-center justify-between mt-2">
            <h2 className="text-xl font-black text-white font-serif tracking-normal flex items-center gap-2">
              <span className="w-2 h-5 rounded bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.7)]" />
              تصدير المستند
            </h2>
            <button 
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center text-stone-400 hover:text-white bg-white/5 border border-white/10 hover:bg-white/10 rounded-full active:scale-95 transition-all shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex bg-black/40 border border-white/10 p-1.5 rounded-2xl gap-1.5 h-12 w-full shadow-inner">
            <button
              onClick={() => setMobileActiveTab('preview')}
              className={`rounded-xl text-xs font-black transition-all cursor-pointer flex-1 flex flex-row items-center justify-center gap-2 ${mobileActiveTab === 'preview' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-[0_4px_12px_rgba(16,185,129,0.15)]' : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'}`}
            >
              <span>المعاينة</span>
              <span className="opacity-70 font-sans tracking-normal text-[9px] bg-black/30 px-1.5 py-0.5 rounded-md">{totalPages} ص</span>
            </button>
            <button
              onClick={() => setMobileActiveTab('settings')}
              className={`rounded-xl text-xs font-black transition-all cursor-pointer flex-1 flex flex-row items-center justify-center gap-1 ${mobileActiveTab === 'settings' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-[0_4px_12px_rgba(16,185,129,0.15)]' : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'}`}
            >
              خيارات التنسيق
            </button>
          </div>
        </div>

        {/* RIGHT SIDEBAR: Formatting Options & Actions */}
        <div className={`w-full md:w-[380px] lg:w-[420px] shrink-0 border-l border-white/10 flex flex-col bg-neutral-900/50 h-full md:h-full overflow-hidden ${mobileActiveTab === 'settings' ? 'flex' : 'hidden md:flex'}`}>
          
          {/* Header */}
          <div className="hidden md:flex px-6 py-5 border-b border-white/10 items-center justify-between shrink-0">
            <div className="space-y-1">
              <h2 className="text-lg font-black text-white font-serif tracking-normal flex items-center gap-2">
                <span className="w-1.5 h-5 rounded bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                تنسيق وتصدير العمل
              </h2>
              <p className="text-[10px] text-stone-400 font-medium">صياغة وتنسيق وتصدير المستند بلمسات احترافية</p>
            </div>
            
            {/* Close Button - Responsive & Visible */}
            <button 
              onClick={onClose} 
              className="md:hidden w-8 h-8 flex items-center justify-center text-stone-400 hover:text-white hover:bg-white/5 rounded-full transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="px-6 pt-3 pb-1 border-b border-white/5 flex gap-4 shrink-0 bg-neutral-950/20 text-xs font-bold">
            <button
              onClick={() => setActiveTab('style')}
              className={`pb-2.5 transition-all text-sm font-black relative ${
                activeTab === 'style' ? 'text-emerald-400' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <span>الأسلوب والسمات</span>
              {activeTab === 'style' && (
                <motion.div layoutId="activeTabUnderline" className="absolute bottom-0 right-0 left-0 h-[2px] bg-emerald-500" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('layout')}
              className={`pb-2.5 transition-all text-sm font-black relative ${
                activeTab === 'layout' ? 'text-emerald-400' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <span>تخطيط وهوامش الصفحة</span>
              {activeTab === 'layout' && (
                <motion.div layoutId="activeTabUnderline" className="absolute bottom-0 right-0 left-0 h-[2px] bg-emerald-500" />
              )}
            </button>
          </div>

          {/* Tab Options Content - Scrollable container */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 sm:space-y-6 custom-scrollbar">
            
            <AnimatePresence mode="wait">
              {activeTab === 'style' ? (
                <motion.div
                  key="style-opts"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-6"
                >
                  {/* Document Title Input */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-stone-300 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      اسم وهيكل الملف
                    </label>
                    <input 
                      type="text"
                      value={documentTitle}
                      onChange={(e) => setDocumentTitle(e.target.value)}
                      className="w-full bg-black/30 border border-white/10 hover:border-white/20 focus:border-emerald-500/50 rounded-xl px-4 py-3 text-sm text-white font-serif outline-none focus:ring-1 focus:ring-emerald-500/30 placeholder-stone-600 transition-all shadow-inner"
                      placeholder={t('app.title')}
                    />
                  </div>

                  {/* Template Identity & Typography trio */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-stone-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        قالب الهوية والخطوط الثلاثية
                      </label>
                      <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        {activeTemplate.name}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {FORMATTING_TEMPLATES.map((tmpl) => {
                        const isSel = selectedTemplateId === tmpl.id;
                        return (
                          <button
                            key={tmpl.id}
                            type="button"
                            onClick={() => handleSelectTemplate(tmpl)}
                            className={`p-2.5 rounded-xl border text-right transition-all flex flex-col justify-between gap-1 cursor-pointer select-none ${
                              isSel 
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-white shadow-[0_0_12px_rgba(16,185,129,0.2)] ring-1 ring-emerald-500/30' 
                                : 'border-white/5 bg-black/20 text-stone-400 hover:bg-white/[0.06] hover:text-stone-200'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black text-stone-200">{tmpl.name}</span>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${isSel ? 'bg-emerald-500 text-stone-950' : 'bg-white/10 text-stone-400'}`}>
                                {tmpl.badge}
                              </span>
                            </div>
                            <div className="text-[10px] text-stone-400 flex items-center gap-1 font-mono">
                              <span>ع1: {tmpl.typography.h1FontName.split(' ')[0]}</span>
                              <span>•</span>
                              <span>ع2: {tmpl.typography.h2FontName.split(' ')[0]}</span>
                              <span>•</span>
                              <span>متن: {tmpl.typography.bodyFontName.split(' ')[0]}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Format Presets Cards */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-black text-stone-300 block">الأنماط والمظاهر التنسيقية</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'smart', emoji: '🤖', title: 'تنسيق ذكي', desc: 'توازن تلقائي للخط والسمة' },
                        { id: 'book', emoji: '📖', title: 'كتاب كلاسيكي', desc: 'مناسب للنشر والكتيبات' },
                        { id: 'religious', emoji: '🕌', title: 'بحث إسلامي', desc: 'مظهر وقور لطلبة العلم' },
                        { id: 'simple', emoji: '📝', title: 'عملي بسيط', desc: 'توزيع مريح وتصميم مرن' }
                      ].map((s) => (
                        <button
                          key={s.id}
                          onClick={() => s.id === 'smart' ? analyzeStyle() : handleStyleChange(s.id as any)}
                          className={`p-3 rounded-2xl border text-right transition-all flex flex-col gap-1.5 relative overflow-hidden group cursor-pointer shadow-sm ${
                            style === s.id 
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 shadow-[0_4px_20px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/20' 
                              : 'border-white/5 bg-black/20 text-stone-400 hover:bg-white/[0.06] hover:text-stone-200 hover:border-white/10'
                          }`}
                        >
                          <span className="text-xs font-black flex items-center gap-2">
                            <span className="text-base drop-shadow-sm">{s.emoji}</span>
                            {t(`export.style.${s.id}` as any)}
                          </span>
                          <span className="text-[10px] opacity-70 leading-normal font-sans pr-1">{s.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Family & Spacing */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-stone-300 flex items-center justify-between">
                        <span>نوع الخط العربي الأساسي</span>
                        <span className="text-[10px] text-emerald-400 font-mono font-bold">{fontFamily}</span>
                      </label>
                      <div className="relative">
                        <select 
                          value={fontFamily}
                          onChange={(e) => {
                            setFontFamily(e.target.value as any);
                            toast.success(`تم تغيير الخط إلى: ${e.target.options[e.target.selectedIndex].text}`);
                          }}
                          className="w-full bg-black/40 border border-white/10 hover:border-emerald-500/40 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-xs text-stone-100 font-serif outline-none appearance-none cursor-pointer focus:ring-1 focus:ring-emerald-500/30 shadow-inner transition-all"
                        >
                          <option value="amiri" className="bg-neutral-900 text-stone-100 font-serif">الخط الأميري الملكي (Amiri)</option>
                          <option value="noto" className="bg-neutral-900 text-stone-100">خط النسخ النموذجي (Noto Naskh)</option>
                          <option value="cairo" className="bg-neutral-900 text-stone-100">خط كايرو الحديث (Cairo)</option>
                          <option value="traditional" className="bg-neutral-900 text-stone-100 font-serif">الخط الكوفي الرصين (Noto Kufi)</option>
                          <option value="ruqaa" className="bg-neutral-900 text-stone-100 font-serif">خط عارف رقعة التراثي (Aref Ruqaa)</option>
                          <option value="messiri" className="bg-neutral-900 text-stone-100">خط المسيري الأندلسي (El Messiri)</option>
                          <option value="tajawal" className="bg-neutral-900 text-stone-100">خط تجوال الصحفي (Tajawal)</option>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-black text-stone-300">مسافات الأسطر</label>
                      <div className="flex bg-black/40 shadow-inner border border-white/10 rounded-xl p-1 h-10 shrink-0">
                        {[
                          { id: 'normal', label: 'متراص 1.6x' },
                          { id: 'relaxed', label: 'متوازن 2.0x' },
                          { id: 'loose', label: 'رحب 2.4x' }
                        ].map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setLineSpacing(s.id as any);
                              toast.success(`تم ضبط تباعد الأسطر على: ${s.label}`);
                            }}
                            className={`flex-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                              lineSpacing === s.id 
                                ? 'bg-emerald-500 text-neutral-950 shadow-sm' 
                                : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Specialized Quranic Font */}
                  <div className="space-y-2 mt-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-black text-stone-300">خط النصوص القرآنية المتخصّص</label>
                      <span className="text-[9px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-1.5 py-0.5 rounded-md font-bold">الهوية البصرية ✦</span>
                    </div>
                    <div className="relative">
                      <select 
                        value={quranFontFamily}
                        onChange={(e) => setQuranFontFamily(e.target.value as any)}
                        className="w-full bg-black/30 border border-white/10 hover:border-white/20 focus:border-emerald-500/50 rounded-xl px-3 py-2.5 text-xs text-stone-200 font-serif outline-none appearance-none cursor-pointer focus:ring-1 focus:ring-emerald-500/10 shadow-inner"
                      >
                        <option value="uthmanic" className="bg-neutral-900 text-stone-100 font-serif">الخط العثماني برواية حفص (Scheherazade New)</option>
                        <option value="amiri-quran" className="bg-neutral-900 text-stone-100 font-serif">خط مصحف الأميري (Amiri Quran)</option>
                        <option value="amiri" className="bg-neutral-900 text-stone-100 font-serif">الخط الأميري القياسي (Amiri)</option>
                        <option value="noto" className="bg-neutral-900 text-stone-100 font-sans">خط النسخ النموذجي (Noto Naskh)</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    <p className="text-[10px] text-stone-500 pr-1 leading-relaxed">تُعرّف الشواهد القرآنية والمقتبسات في الوثيقة بهذا الخط المتخصص لإبراز رونقها القرآني.</p>
                  </div>

                  {/* Theme Accent Picker */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-stone-300">السمة اللونية للوثيقة</label>
                      <span className="text-[10px] text-stone-400 font-bold">
                        {primaryColor === 'emerald' ? 'زمردي إسلامي' : primaryColor === 'indigo' ? 'كحلي ملكي' : primaryColor === 'amber' ? 'ذهبي أندلسي' : primaryColor === 'stone' ? 'فحمي وقور' : 'قرمزي ياقوتي'}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2 bg-black/30 shadow-inner border border-white/10 rounded-2xl p-2.5">
                      {[
                        { id: 'emerald', color: '#0F5132', label: 'زمرد' },
                        { id: 'indigo', color: '#3730A3', label: 'كحلي' },
                        { id: 'amber', color: '#B45309', label: 'ذهبي' },
                        { id: 'stone', color: '#374151', label: 'فحمي' },
                        { id: 'rose', color: '#E11D48', label: 'قرمزي' }
                      ].map((c) => {
                        const isAct = primaryColor === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setPrimaryColor(c.id as any);
                              toast.success(`تم تفعيل السمة اللونية: ${c.label}`);
                            }}
                            className={`h-11 rounded-xl transition-all flex flex-col items-center justify-center relative cursor-pointer group ${
                              isAct ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-neutral-900 scale-105 shadow-lg' : 'opacity-75 hover:opacity-100 hover:scale-102'
                            }`}
                            style={{ backgroundColor: c.color }}
                            title={c.label}
                          >
                            {isAct ? (
                              <Check className="w-4 h-4 text-white drop-shadow-md stroke-[3]" />
                            ) : (
                              <span className="text-[10px] text-white/90 font-black drop-shadow">{c.label}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Specific colors customized */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-stone-300">لون المخطوطة العام</label>
                      <div className="flex items-center gap-2 bg-black/30 shadow-inner border border-white/10 rounded-xl p-2 h-11 transition-all focus-within:border-emerald-500/50">
                        <input 
                          type="color" 
                          value={textColor} 
                          onChange={(e) => setTextColor(e.target.value)} 
                          className="w-7 h-7 rounded-md cursor-pointer border-0 bg-transparent shrink-0" 
                        />
                        <span className="text-[10px] font-mono text-stone-400 select-all truncate uppercase">{textColor}</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-black text-stone-300">لون الفقرات الشرعية</label>
                      <div className="flex items-center gap-2 bg-black/30 shadow-inner border border-white/10 rounded-xl p-2 h-11 transition-all focus-within:border-emerald-500/50">
                        <input 
                          type="color" 
                          value={quranHadithColor} 
                          onChange={(e) => setQuranHadithColor(e.target.value)} 
                          className="w-7 h-7 rounded-md cursor-pointer border-0 bg-transparent shrink-0" 
                        />
                        <span className="text-[10px] font-mono text-stone-400 select-all truncate uppercase">{quranHadithColor}</span>
                      </div>
                    </div>
                  </div>

                </motion.div>
              ) : (
                <motion.div
                  key="layout-opts"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-6"
                >
                  
                  {/* Text Size Segmented Control */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-stone-300">حجم ومخرجات الخط</label>
                      <span className="text-[10px] text-emerald-400 font-mono font-bold">
                        {fontSize === 'small' ? '15px (صغير)' : fontSize === 'medium' ? '19px (قياسي)' : '23px (كبير)'}
                      </span>
                    </div>
                    <div className="flex bg-black/40 shadow-inner border border-white/10 rounded-xl p-1.5 h-12 shrink-0 gap-1">
                      {[
                        { id: 'small', label: 'خط صغير', sub: '15px كثيف' },
                        { id: 'medium', label: 'خط متوسط', sub: '19px قياسي' },
                        { id: 'large', label: 'خط عريض', sub: '23px كبير' }
                      ].map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setFontSize(s.id as any);
                            toast.success(`تم تعديل حجم الخط: ${s.label}`);
                          }}
                          className={`flex-1 rounded-lg text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center ${
                            fontSize === s.id 
                              ? 'bg-emerald-500 text-neutral-950 shadow-md scale-[1.02]' 
                              : 'text-stone-400 hover:text-stone-200 hover:bg-white/5'
                          }`}
                        >
                          <span>{s.label}</span>
                          <span className={`text-[8px] font-mono ${fontSize === s.id ? 'text-neutral-800 font-bold' : 'text-stone-500'}`}>{s.sub}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Align Segments */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-stone-300">محاذاة المتن وحواشي الصفحة</label>
                    <div className="flex bg-black/40 shadow-inner border border-white/10 rounded-xl p-1.5 h-12 shrink-0 gap-1">
                      {[
                        { id: 'right', label: 'يمين', icon: AlignRight },
                        { id: 'center', label: 'توسيط', icon: AlignCenter },
                        { id: 'left', label: 'يسار', icon: AlignLeft },
                        { id: 'justify', label: 'ضبط الهوامش', icon: AlignJustify }
                      ].map((a) => {
                        const Icon = a.icon;
                        const isAct = textAlign === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setTextAlign(a.id as any);
                              toast.success(`تم ضبط المحاذاة: ${a.label}`);
                            }}
                            className={`flex-1 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                              isAct 
                                ? 'bg-emerald-500 text-neutral-950 shadow-md scale-[1.02]' 
                                : 'text-stone-400 hover:text-stone-200 hover:bg-white/5'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{a.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Toggles for Covers & Text */}
                  <div className="space-y-3">
                    <label className="text-xs font-black text-stone-300 block">شروط وأعمدة المستند</label>
                    <div className="flex flex-col gap-2.5">
                      
                      {/* Cover toggle with rich visual button feedback */}
                      <button
                        onClick={() => {
                          const next = !includeCover;
                          setIncludeCover(next);
                          toast.success(next ? 'تم تفعيل صفحة الغلاف الفاخر' : 'تم إلغاء صفحة الغلاف');
                        }}
                        className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer shadow-sm ${
                          includeCover 
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-white shadow-[0_4px_20px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/20' 
                            : 'border-white/5 bg-black/20 text-stone-400 hover:bg-white/[0.06] hover:border-white/10'
                        }`}
                      >
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-black text-stone-200">تضمين غلاف فاخر</span>
                          <span className="text-[10px] text-stone-400">إلحاق صفحة ترويجية وغلاف مزخرف للمصنف</span>
                        </div>
                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0 ${
                          includeCover 
                            ? 'bg-emerald-500 border-emerald-500 text-stone-900' 
                            : 'border-stone-600 bg-transparent'
                        }`}>
                          {includeCover && (
                            <svg className="w-3.5 h-3.5 stroke-[3] text-stone-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </div>
                      </button>

                      {/* Original text toggle */}
                      <button
                        onClick={() => {
                          const next = !includeOriginal;
                          setIncludeOriginal(next);
                          toast.success(next ? 'تم إدراج النص الأصلي في نهاية الملف' : 'تم إخفاء النص الأصلي');
                        }}
                        className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer shadow-sm ${
                          includeOriginal 
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-white shadow-[0_4px_20px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/20' 
                            : 'border-white/5 bg-black/20 text-stone-400 hover:bg-white/[0.06] hover:border-white/10'
                        }`}
                      >
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-black text-stone-200">تضمين النص المقسم الأصلي</span>
                          <span className="text-[10px] text-stone-400">حفظ النسخة الصوتية الأولية في أسفل المسودة</span>
                        </div>
                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0 ${
                          includeOriginal 
                            ? 'bg-emerald-500 border-emerald-500 text-stone-900' 
                            : 'border-stone-600 bg-transparent'
                        }`}>
                          {includeOriginal && (
                            <svg className="w-3.5 h-3.5 stroke-[3] text-stone-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </div>
                      </button>

                    </div>
                  </div>

                  {/* AI Citation Box */}
                  <div className="p-4 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 border border-emerald-500/15 rounded-xl space-y-2.5 text-right">
                    <div className="space-y-1">
                      <h4 className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                        <span className="p-1 rounded bg-emerald-500/20 text-emerald-400">✨</span>
                        محقق التخريج والتحقيق الرقمي الذكي
                      </h4>
                      <p className="text-[9px] text-stone-400 leading-normal">
                        مقارنة النصوص بالشبكة النبوية والقرآنية واستخلاص المراجع والأحاديث بدقة بالغة.
                      </p>
                    </div>
                    
                    <button
                      onClick={addCitations}
                      disabled={isAnalyzing || isExporting}
                      className="w-full h-9 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black rounded-lg flex items-center justify-center gap-1.5 shadow transition-all cursor-pointer active:scale-[0.98]"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          جارٍ استخراج الشواهد...
                        </>
                      ) : (
                        'إدراج شواهد التحقيق (تخريج)'
                      )}
                    </button>
                  </div>

                  {/* Page Structure Formats */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-stone-300">مقاس وحجم الصفحة والاتجاه</label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex bg-black/40 shadow-inner border border-white/10 rounded-xl p-1 h-11 gap-1">
                        {[{ id: 'a4', label: 'A4 القياسي' }, { id: 'letter', label: 'Letter عريض' }].map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setPageSize(p.id as any);
                              toast.success(`تم اختيار مقاس الورق: ${p.label}`);
                            }}
                            className={`flex-1 rounded-lg text-xs font-black cursor-pointer transition-all ${pageSize === p.id ? 'bg-emerald-500 text-neutral-950 shadow-sm' : 'text-stone-400 hover:text-stone-200'}`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex bg-black/40 shadow-inner border border-white/10 rounded-xl p-1 h-11 gap-1">
                        {[{ id: 'portrait', label: 'رأسي عمودي' }, { id: 'landscape', label: 'أفقي ممتد' }].map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              setOrientation(o.id as any);
                              toast.success(`تم اختيار الاتجاه: ${o.label}`);
                            }}
                            className={`flex-1 rounded-lg text-xs font-black cursor-pointer transition-all ${orientation === o.id ? 'bg-emerald-500 text-neutral-950 shadow-sm' : 'text-stone-400 hover:text-stone-200'}`}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Margins */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-stone-300">محاذاة الهوامش والمسافات الجانبية</label>
                    <div className="flex bg-black/40 shadow-inner border border-white/10 rounded-xl p-1 h-11 gap-1">
                      {[
                        { id: 'small', label: 'ضيقة (10mm)' },
                        { id: 'normal', label: 'معتدلة (20mm)' },
                        { id: 'wide', label: 'واسعة (30mm)' }
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setMargins(m.id as any);
                            toast.success(`تم ضبط الهوامش على: ${m.label}`);
                          }}
                          className={`flex-1 rounded-lg text-xs font-black cursor-pointer transition-all ${margins === m.id ? 'bg-emerald-500 text-neutral-950 shadow-sm' : 'text-stone-400 hover:text-stone-200'}`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                </motion.div>
              )}
            </AnimatePresence>

          </div>

          {/* Action Export Buttons Pinned Footer - Standard desktop footer */}
          {renderActionsArea()}

        </div>

        {/* LEFT CANVAS: Live Document Preview & Controller */}
        <div className={`flex-1 bg-stone-950 relative overflow-hidden flex flex-col h-full md:h-full ${mobileActiveTab === 'preview' ? 'flex' : 'hidden md:flex'}`}>
          
          {/* Top toolbar displaying preview context, zoom, navigation & print */}
          <div className="px-4 py-3 border-b border-white/10 bg-neutral-900/80 backdrop-blur flex flex-wrap gap-3 justify-between items-center shrink-0 z-20 select-none" dir="rtl">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-stone-200 flex items-center gap-1.5 font-sans">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                معاينة حية للمستند
              </span>
              <span className="text-[11px] text-stone-400 bg-stone-800/80 px-2 py-0.5 rounded border border-white/5 font-mono">
                {totalPages} {totalPages === 1 ? 'صفحة' : totalPages === 2 ? 'صفحتان' : 'صفحات'}
              </span>
            </div>

            {/* Middle Controls: Mode & Navigation */}
            <div className="flex items-center gap-2">
              <div className="flex bg-stone-800/90 rounded-lg p-0.5 border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewMode('all')}
                  className={`px-2.5 py-1 rounded-md transition-all font-medium ${previewMode === 'all' ? 'bg-emerald-600 text-white shadow-sm' : 'text-stone-400 hover:text-stone-200'}`}
                >
                  جميع الصفحات
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('single')}
                  className={`px-2.5 py-1 rounded-md transition-all font-medium ${previewMode === 'single' ? 'bg-emerald-600 text-white shadow-sm' : 'text-stone-400 hover:text-stone-200'}`}
                >
                  صفحة بصفحة
                </button>
              </div>

              {previewMode === 'single' && (
                <div className="flex items-center gap-1 bg-stone-800/90 rounded-lg p-0.5 border border-white/10 text-xs text-stone-200">
                  <button
                    type="button"
                    disabled={selectedPageIndex <= (includeCover ? -1 : 0)}
                    onClick={() => setSelectedPageIndex(prev => Math.max(includeCover ? -1 : 0, prev - 1))}
                    className="p-1 hover:bg-white/10 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                    title="الصفحة السابقة"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-mono text-xs">
                    {selectedPageIndex === -1 ? 'الغلاف' : `${selectedPageIndex + 1} / ${totalPages}`}
                  </span>
                  <button
                    type="button"
                    disabled={selectedPageIndex >= totalPages - 1}
                    onClick={() => setSelectedPageIndex(prev => Math.min(totalPages - 1, prev + 1))}
                    className="p-1 hover:bg-white/10 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                    title="الصفحة التالية"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Right Controls: Zoom & Direct Print */}
            <div className="flex items-center gap-2">
              <div className="flex bg-stone-800/90 rounded-lg p-0.5 border border-white/10 text-xs text-stone-300">
                <button
                  type="button"
                  onClick={() => setZoomLevel('fit')}
                  className={`px-2 py-1 rounded-md transition-all ${zoomLevel === 'fit' ? 'bg-stone-700 text-white font-bold' : 'hover:text-stone-100'}`}
                  title="ملاءمة حجم الشاشة"
                >
                  ملاءمة
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel('75')}
                  className={`px-2 py-1 rounded-md transition-all ${zoomLevel === '75' ? 'bg-stone-700 text-white font-bold' : 'hover:text-stone-100'}`}
                >
                  75%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel('100')}
                  className={`px-2 py-1 rounded-md transition-all ${zoomLevel === '100' ? 'bg-stone-700 text-white font-bold' : 'hover:text-stone-100'}`}
                >
                  100%
                </button>
              </div>

              <button
                type="button"
                onClick={handlePrintDocument}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 border border-white/10 text-xs font-bold transition-all shadow-sm"
                title="طباعة فورية أو حفظ PDF نصي عالي الدقة"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-400" />
                <span>طباعة المستند</span>
              </button>
            </div>
          </div>

          {/* Actual Pages Scrollable Viewport */}
          <div 
            ref={previewContainerRef}
            className="flex-1 bg-[#0d1210] p-4 sm:p-6 md:p-8 overflow-y-auto overflow-x-auto custom-scrollbar flex flex-col items-center gap-8 relative select-none"
          >
            {/* Ambient subtle glow */}
            <div className="absolute top-10 right-10 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-10 left-10 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

            {/* Render Cover Page if enabled and in view */}
            {includeCover && (previewMode === 'all' || selectedPageIndex === -1) && (
              <div 
                className="relative flex justify-center shrink-0 transition-all duration-200"
                style={{
                  width: `${Math.round(pageWidthPx * effectiveScale)}px`,
                  height: `${Math.round(pageHeightPx * effectiveScale)}px`
                }}
              >
                <div 
                  className="bg-white rounded-md shadow-[0_15px_50px_rgba(0,0,0,0.65)] border border-stone-200/40 shrink-0 relative overflow-hidden origin-top-left"
                  style={{
                    width: `${pageWidthPx}px`,
                    height: `${pageHeightPx}px`,
                    transform: `scale(${effectiveScale})`,
                    transformOrigin: 'top left',
                    position: 'absolute',
                    top: 0,
                    left: 0
                  }}
                >
                  <CoverPage />
                </div>
              </div>
            )}

            {/* Render Content Pages */}
            {pages.map((page, pIdx) => {
              if (previewMode === 'single' && selectedPageIndex !== pIdx) {
                return null;
              }
              return (
                <div 
                  key={page}
                  className="relative flex justify-center shrink-0 transition-all duration-200"
                  style={{
                    width: `${Math.round(pageWidthPx * effectiveScale)}px`,
                    height: `${Math.round(pageHeightPx * effectiveScale)}px`
                  }}
                >
                  <div 
                    id={`pdf-page-${page}`}
                    className="bg-white rounded-md shadow-[0_15px_50px_rgba(0,0,0,0.65)] border border-stone-200/40 shrink-0 relative overflow-hidden origin-top-left text-stone-900"
                    style={{
                      width: `${pageWidthPx}px`,
                      height: `${pageHeightPx}px`,
                      padding: `${marginPx}px`,
                      transform: `scale(${effectiveScale})`,
                      transformOrigin: 'top left',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      boxSizing: 'border-box',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      backgroundColor: '#FFFFFF'
                    }}
                  >
                    {/* Decorative Document Accent line */}
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', backgroundColor: primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48' }} />

                    {/* Document Page Header */}
                    <div style={{ height: `${headerHeightPx}px`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: 0.35, fontSize: '11px', fontWeight: 'bold', direction: language === 'ar' ? 'rtl' : 'ltr', color: primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48' }}>
                      <span style={{ fontFamily: 'serif' }}>{documentTitle || t('app.title')}</span>
                      <div style={{ height: '1px', backgroundColor: 'currentColor', flex: 1, margin: '0 20px', opacity: 0.15 }} />
                    </div>

                    {/* Content Area */}
                    <div style={{ height: `${usablePageHeightPx}px`, overflow: 'hidden', position: 'relative' }}>
                      <PageContent pageIndex={pIdx} />
                    </div>

                    {/* Document Page Footer */}
                    <div style={{ height: `${footerHeightPx}px`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: 0.5, fontSize: '11px', direction: language === 'ar' ? 'rtl' : 'ltr', color: primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48' }}>
                      <span>{t('export.footer')}</span>
                      <span className="font-mono">{language === 'ar' ? `${totalPages} / ${page}` : `${page} / ${totalPages}`}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Export Buttons Pinned Footer - Mobile preview tab footer */}
          <div className="md:hidden shrink-0">
            {renderActionsArea()}
          </div>

        </div>

        {/* HIDDEN HIGH-PRECISION MEASURER & PRINT ENGINE: Kept at top-left with minimal opacity for perfect metric resolution */}
        <div 
          className="pointer-events-none select-none overflow-hidden"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            zIndex: -999,
            opacity: 0.001,
            pointerEvents: 'none'
          }}
        >
          {/* Invisible measurer to determine block-by-block pagination heights */}
          <div 
            id="block-measurer" 
            style={{ 
              backgroundColor: 'white', 
              color: textColor, 
              width: `${contentWidthPx}px`,
              fontFamily: resolvedBodyFont,
              fontSize: fontSizePx,
              lineHeight: lineHeightVal,
              direction: language === 'ar' ? 'rtl' : 'ltr',
              textAlign: textAlign,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              padding: '0px'
            }}
          >
            {measurerBlockIndices.map((blockIdx) => {
              const block = parsedBlocks[blockIdx];
              if (!block) return null;
              return (
                <div 
                  key={blockIdx}
                  data-block-idx={blockIdx}
                  style={{
                    boxSizing: 'border-box',
                    wordBreak: 'break-word',
                    width: '100%'
                  }}
                  dangerouslySetInnerHTML={{ __html: getSingleBlockHtml(block) }}
                />
              );
            })}
          </div>
          
          <div id="pdf-pages-container" style={{ color: 'black', backgroundColor: 'white' }}>
            {includeCover && (
              <div 
                id="export-cover-page"
                className="print-page-wrapper"
                style={{ 
                  width: `${pageWidthPx}px`, 
                  height: `${pageHeightPx}px`, 
                  backgroundColor: 'white',
                  position: 'relative',
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                  direction: language === 'ar' ? 'rtl' : 'ltr'
                }}
              >
                <CoverPage />
              </div>
            )}
            
            {pages.map((page, pIdx) => (
              <div 
                key={page}
                id={`export-page-template-${page}`}
                className="print-page-wrapper"
                style={{ 
                  width: `${pageWidthPx}px`, 
                  height: `${pageHeightPx}px`, 
                  backgroundColor: 'white',
                  padding: `${marginPx}px`,
                  position: 'relative',
                  boxSizing: 'border-box',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  overflow: 'hidden',
                  direction: language === 'ar' ? 'rtl' : 'ltr'
                }}
              >
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', backgroundColor: primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48' }} />

                <div style={{ height: `${headerHeightPx}px`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: 0.35, fontSize: '11px', fontWeight: 'bold', direction: language === 'ar' ? 'rtl' : 'ltr', color: primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48' }}>
                  <span style={{ fontFamily: 'serif' }}>{documentTitle || t('app.title')}</span>
                  <div style={{ height: '1px', backgroundColor: 'currentColor', flex: 1, margin: '0 20px', opacity: 0.2 }} />
                </div>

                <div style={{ height: `${usablePageHeightPx}px`, overflow: 'hidden', position: 'relative' }}>
                  <PageContent pageIndex={pIdx} />
                </div>

                <div style={{ height: `${footerHeightPx}px`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: 0.5, fontSize: '11px', direction: language === 'ar' ? 'rtl' : 'ltr', color: primaryColor === 'emerald' ? '#0F5132' : primaryColor === 'indigo' ? '#3730A3' : primaryColor === 'amber' ? '#B45309' : primaryColor === 'stone' ? '#374151' : '#E11D48' }}>
                  <span>{t('export.footer')}</span>
                  <span>{language === 'ar' ? `${totalPages} / ${page}` : `${page} / ${totalPages}`}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </motion.div>
    </motion.div>
  );
}
