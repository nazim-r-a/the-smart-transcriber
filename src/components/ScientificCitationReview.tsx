import React, { useState, useMemo } from 'react';
import { 
  BookOpen, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Copy, 
  Edit3, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  Search, 
  Layers,
  ArrowRight,
  Filter,
  FileCheck2,
  Library,
  BookMarked,
  Plus,
  Trash2,
  Settings2,
  ListOrdered,
  FileText,
  Sliders,
  Bookmark
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { ScientificCitation } from '../lib/gemini';
import { 
  Source, 
  Citation, 
  FootnoteOptions, 
  DEFAULT_FOOTNOTE_OPTIONS, 
  ReferenceManager, 
  formatFootnoteNumber,
  NumberingStyle,
  CitationStyle
} from '../lib/referenceManager';

interface ScientificCitationReviewProps {
  citations: ScientificCitation[];
  onClose: () => void;
  onApplyFootnotes: (updatedText: string, acceptedCitations: ScientificCitation[]) => void;
  originalText: string;
}

export default function ScientificCitationReview({
  citations: initialCitations,
  onClose,
  onApplyFootnotes,
  originalText
}: ScientificCitationReviewProps) {
  const [activeTab, setActiveTab] = useState<'citations' | 'sources' | 'bibliography' | 'manual' | 'settings'>('citations');
  const [citations, setCitations] = useState<ScientificCitation[]>(initialCitations);
  const [filter, setFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  
  const [footnoteOptions, setFootnoteOptions] = useState<FootnoteOptions>(DEFAULT_FOOTNOTE_OPTIONS);

  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(() => {
    const initialAccepted = new Set<string>();
    initialCitations.forEach(c => {
      if (c.status === 'verified') {
        initialAccepted.add(c.id);
      }
    });
    return initialAccepted;
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingFootnote, setEditingFootnote] = useState<string>('');

  // Manual source entry state
  const [manualTitle, setManualTitle] = useState('');
  const [manualAuthor, setManualAuthor] = useState('');
  const [manualVolume, setManualVolume] = useState('');
  const [manualPage, setManualPage] = useState('');
  const [manualHadithNo, setManualHadithNo] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualClaim, setManualClaim] = useState('');
  const [manualType, setManualType] = useState<string>('fiqh');

  // Build Central ReferenceManager state
  const refManager = useMemo(() => {
    const mgr = new ReferenceManager();
    citations.forEach((cit, idx) => {
      const srcId = `src-${cit.id}`;
      const isAccepted = acceptedIds.has(cit.id);
      
      const source: Source = {
        id: srcId,
        title: cit.bookTitle || cit.sourceTitle || 'مرجع علمي',
        author: cit.author,
        volume: cit.volumeAndPage?.includes('ج') ? cit.volumeAndPage : undefined,
        page: cit.volumeAndPage?.includes('ص') ? cit.volumeAndPage : (!cit.volumeAndPage?.includes('ج') ? cit.volumeAndPage : undefined),
        url: cit.sourceUrl,
        domain: cit.sourceDomain || 'shamela.ws',
        sourceType: cit.sourceDomain === 'shamela.ws' ? 'approved_internal' : 'web_search',
        authorityLevel: 'primary',
        retrievedAt: Date.now(),
        isVerified: cit.status === 'verified'
      };

      const citationRecord: Citation = {
        id: cit.id,
        sourceId: srcId,
        claim: cit.originalClaim,
        anchorText: cit.originalClaim,
        citationType: (cit.contentType as any) || 'general',
        confidence: cit.confidence || 'high',
        status: isAccepted ? 'accepted' : (cit.status as any),
        suggestedFootnote: cit.suggestedFootnote
      };

      mgr.addSource(source);
      mgr.addCitation(citationRecord);
    });

    return mgr;
  }, [citations, acceptedIds]);

  const toggleAccept = (id: string) => {
    setAcceptedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleStartEdit = (citation: ScientificCitation) => {
    setEditingId(citation.id);
    setEditingFootnote(citation.suggestedFootnote);
  };

  const handleSaveEdit = (id: string) => {
    setCitations(prev => prev.map(c => c.id === id ? { ...c, suggestedFootnote: editingFootnote } : c));
    setEditingId(null);
    toast.success('تم حفظ تعديل الحاشية بنجاح.');
  };

  const handleAddManualCitation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualClaim.trim()) {
      toast.warning('يرجى كتابة عنوان المصدر والنص المراد توثيقه.');
      return;
    }

    const newId = `manual-${Date.now()}`;
    let autoFootnote = `ينظر: ${manualTitle.trim()}`;
    if (manualAuthor.trim()) autoFootnote += `، ${manualAuthor.trim()}`;
    if (manualVolume.trim() || manualPage.trim()) {
      autoFootnote += ` (${[manualVolume.trim() ? `ج: ${manualVolume.trim()}` : '', manualPage.trim() ? `ص: ${manualPage.trim()}` : ''].filter(Boolean).join('، ')})`;
    }
    if (manualHadithNo.trim()) autoFootnote += `، رقم: ${manualHadithNo.trim()}`;
    autoFootnote += '.';

    const newCit: ScientificCitation = {
      id: newId,
      originalClaim: manualClaim.trim(),
      contentType: manualType as any,
      contentTypeLabel: manualType === 'hadith' ? 'تخريج حديث' : manualType === 'quran' ? 'قرآن كريم' : 'توثيق يدوي',
      searchQuery: 'إدخال يدوي',
      sourceDomain: manualUrl.trim() ? new URL(manualUrl.startsWith('http') ? manualUrl : `https://${manualUrl}`).hostname : 'توثيق يدوي',
      sourceUrl: manualUrl.trim() || undefined,
      bookTitle: manualTitle.trim(),
      author: manualAuthor.trim() || undefined,
      volumeAndPage: [manualVolume.trim() ? `ج: ${manualVolume.trim()}` : '', manualPage.trim() ? `ص: ${manualPage.trim()}` : ''].filter(Boolean).join('، ') || undefined,
      suggestedFootnote: autoFootnote,
      status: 'verified',
      confidence: 'high'
    };

    setCitations(prev => [newCit, ...prev]);
    setAcceptedIds(prev => new Set(prev).add(newId));
    
    // Reset form
    setManualTitle('');
    setManualAuthor('');
    setManualVolume('');
    setManualPage('');
    setManualHadithNo('');
    setManualUrl('');
    setManualClaim('');
    setActiveTab('citations');
    toast.success('تمت إضافة المرجع بنجاح!');
  };

  const verifiedCount = citations.filter(c => c.status === 'verified').length;
  const unverifiedCount = citations.filter(c => c.status === 'unverified').length;

  const filteredCitations = citations.filter(c => {
    if (filter === 'verified') return c.status === 'verified';
    if (filter === 'unverified') return c.status === 'unverified';
    return true;
  });

  const bibliographyList = useMemo(() => {
    return refManager.generateBibliography();
  }, [refManager]);

  const handleApplyToText = () => {
    const acceptedList = citations.filter(c => acceptedIds.has(c.id));
    if (acceptedList.length === 0) {
      toast.warning('يرجى اختيار حاشية واحدة على الأقل لتضمينها في النص.');
      return;
    }

    const integratedText = refManager.injectIntoText(originalText, footnoteOptions);
    onApplyFootnotes(integratedText, acceptedList);
    toast.success(`تم تضمين ${acceptedList.length} حاشية ومراجع علمية في النص بنجاح!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-5xl bg-stone-900/98 border border-emerald-500/30 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85),0_0_35px_rgba(16,185,129,0.18)] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-white/10 bg-gradient-to-l from-emerald-950/50 via-stone-900 to-stone-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.3)]">
              <Library className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-white font-serif">مدير المراجع والإسناد العلمي والحواشي</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>المرجعية العلمية المعتمدة & الشاملة</span>
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                نظام مركزي للتحقيق والتخريج الآلي والحواشي السفلية الاحترافية المتوافقة مع أصول التحقيق والطباعة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white transition-all border border-white/5 self-end sm:self-auto cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Navigation Tabs */}
        <div className="px-6 py-2.5 bg-black/50 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
            <button
              type="button"
              onClick={() => setActiveTab('citations')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'citations'
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <BookMarked className="w-4 h-4 text-emerald-400" />
              <span>الحواشي والمواضع ({citations.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sources')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'sources'
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <Layers className="w-4 h-4 text-emerald-400" />
              <span>سجل المصادر ({refManager.getAllSources().length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('bibliography')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'bibliography'
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <ListOrdered className="w-4 h-4 text-emerald-400" />
              <span>قائمة المصادر والمراجع ({bibliographyList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'manual'
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>إضافة مرجع يدوي</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <Settings2 className="w-4 h-4 text-emerald-400" />
              <span>خيارات الترقيم والإخراج</span>
            </button>
          </div>

          <div className="text-xs text-stone-400 font-sans hidden md:block">
            المعتمد للتضمين: <b className="text-emerald-400 font-mono">{acceptedIds.size}</b>
          </div>
        </div>

        {/* Tab 1: Citations List */}
        {activeTab === 'citations' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Filter Bar */}
            <div className="px-6 py-2.5 bg-black/30 border-b border-white/5 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    filter === 'all' 
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                      : 'bg-white/5 text-stone-400 hover:text-stone-200 border border-transparent'
                  }`}
                >
                  الكل ({citations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('verified')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    filter === 'verified' 
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
                      : 'bg-white/5 text-stone-400 hover:text-stone-200 border border-transparent'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>موثق ({verifiedCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('unverified')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    filter === 'unverified' 
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' 
                      : 'bg-white/5 text-stone-400 hover:text-stone-200 border border-transparent'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                  <span>غير موثق ({unverifiedCount})</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-stone-400">
                <span>نمط الترقيم الحالي:</span>
                <span className="font-mono text-emerald-300 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  {formatFootnoteNumber(1, footnoteOptions.numberingStyle)}، {formatFootnoteNumber(2, footnoteOptions.numberingStyle)}، {formatFootnoteNumber(3, footnoteOptions.numberingStyle)}
                </span>
              </div>
            </div>

            {/* List */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar">
              {filteredCitations.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-stone-800 flex items-center justify-center text-stone-500">
                    <BookOpen className="w-8 h-8" />
                  </div>
                  <p className="text-stone-300 font-bold">لا توجد مواضع تطابق الفلتر المحدد.</p>
                </div>
              ) : (
                filteredCitations.map((citation, index) => {
                  const isAccepted = acceptedIds.has(citation.id);
                  const isVerified = citation.status === 'verified';
                  const isEditing = editingId === citation.id;
                  const formattedNum = formatFootnoteNumber(index + 1, footnoteOptions.numberingStyle);

                  return (
                    <div 
                      key={citation.id}
                      className={`p-5 rounded-2xl border transition-all ${
                        isAccepted
                          ? 'bg-emerald-950/20 border-emerald-500/40 shadow-[0_4px_20px_rgba(16,185,129,0.08)]'
                          : 'bg-black/30 border-white/10 opacity-75'
                      }`}
                    >
                      {/* Card Top Row */}
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-mono flex items-center justify-center font-bold">
                            {formattedNum}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                            {citation.contentTypeLabel || citation.contentType}
                          </span>
                          {isVerified ? (
                            <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{citation.sourceDomain || 'موثق'}</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>يحتاج تحقق</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleAccept(citation.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                              isAccepted
                                ? 'bg-emerald-500 text-white border-emerald-400 shadow-md shadow-emerald-500/20'
                                : 'bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white border-white/10'
                            }`}
                          >
                            <Check className={`w-3.5 h-3.5 ${isAccepted ? 'text-white' : 'text-stone-500'}`} />
                            <span>{isAccepted ? 'معتمدة للحاشية' : 'استبعاد الحاشية'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Claim Text */}
                      <div className="mb-3.5 bg-black/40 p-3.5 rounded-xl border border-white/5">
                        <p className="text-xs text-stone-400 font-sans mb-1 font-bold">الموضع في المتن:</p>
                        <p className="text-sm font-serif text-stone-200 leading-relaxed">
                          «{citation.originalClaim}»
                        </p>
                      </div>

                      {/* Metadata Grid */}
                      {isVerified && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3.5 text-xs">
                          {citation.bookTitle && (
                            <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                              <span className="text-stone-400 block text-[11px]">اسم الكتاب / المصدر:</span>
                              <span className="font-bold text-emerald-300">{citation.bookTitle}</span>
                            </div>
                          )}
                          {citation.author && (
                            <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                              <span className="text-stone-400 block text-[11px]">المؤلف:</span>
                              <span className="font-bold text-stone-200">{citation.author}</span>
                            </div>
                          )}
                          {citation.volumeAndPage && (
                            <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                              <span className="text-stone-400 block text-[11px]">الجزء والصفحة:</span>
                              <span className="font-bold text-amber-200">{citation.volumeAndPage}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Footnote Box */}
                      <div className="bg-emerald-950/30 border border-emerald-500/20 rounded-xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                            <BookMarked className="w-3.5 h-3.5" />
                            <span>الحاشية المقترحة ({formattedNum}):</span>
                          </span>

                          <div className="flex items-center gap-2">
                            {citation.sourceUrl && (
                              <a
                                href={citation.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 underline underline-offset-2"
                              >
                                <span>فتح المصدر</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}

                            {!isEditing && (
                              <button
                                type="button"
                                onClick={() => handleStartEdit(citation)}
                                className="p-1 text-stone-400 hover:text-stone-200 rounded-lg transition-colors cursor-pointer"
                                title="تعديل نص الحاشية"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2 pt-1">
                            <textarea
                              value={editingFootnote}
                              onChange={(e) => setEditingFootnote(e.target.value)}
                              className="w-full p-2.5 bg-black/60 border border-emerald-500/50 rounded-lg text-xs text-white font-serif outline-none focus:ring-1 focus:ring-emerald-400"
                              rows={2}
                              dir="rtl"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-2.5 py-1 text-xs text-stone-400 hover:text-white rounded-lg bg-white/5 cursor-pointer"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(citation.id)}
                                className="px-3 py-1 text-xs text-white font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 cursor-pointer"
                              >
                                حفظ
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs font-serif text-emerald-100/90 leading-relaxed">
                            {citation.suggestedFootnote}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Sources Registry */}
        {activeTab === 'sources' && (
          <div className="p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-white font-serif">سجل المصادر والمراجع الموحد (Sources Registry)</h3>
              <span className="text-xs text-stone-400">إجمالي المصادر: {refManager.getAllSources().length}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {refManager.getAllSources().map((src) => (
                <div key={src.id} className="bg-black/40 border border-white/10 rounded-2xl p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300 text-sm">{src.title}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 text-stone-300">
                      {src.sourceType === 'approved_internal' ? 'مرجع معتمد' : 'مصدر إلكتروني'}
                    </span>
                  </div>
                  {src.author && <p className="text-stone-300">المؤلف: {src.author}</p>}
                  {(src.volume || src.page) && (
                    <p className="text-amber-200">
                      {[src.volume ? `الجزء: ${src.volume}` : '', src.page ? `الصفحة: ${src.page}` : ''].filter(Boolean).join(' | ')}
                    </p>
                  )}
                  {src.url && (
                    <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline flex items-center gap-1">
                      <span>رابط المصدر</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Bibliography Preview */}
        {activeTab === 'bibliography' && (
          <div className="p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar">
            <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-300 font-bold font-serif text-base border-b border-emerald-500/20 pb-2">
                <ListOrdered className="w-5 h-5 text-emerald-400" />
                <span>معاينة قائمة المصادر والمراجع الموحدة (Bibliography)</span>
              </div>
              
              {bibliographyList.length === 0 ? (
                <p className="text-xs text-stone-400 py-6 text-center">لا توجد مراجع معتمدة بعد لإنشاء القائمة.</p>
              ) : (
                <div className="space-y-2.5 font-serif text-sm text-stone-200 leading-relaxed">
                  {bibliographyList.map((entry, idx) => (
                    <div key={idx} className="p-2.5 bg-black/40 rounded-xl border border-white/5">
                      {entry}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Manual Source Addition Form */}
        {activeTab === 'manual' && (
          <form onSubmit={handleAddManualCitation} className="p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar text-xs">
            <h3 className="text-sm font-bold text-white font-serif mb-2">إضافة مرجع أو حاشية يدوياً</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-stone-300 font-bold mb-1.5">عنوان الكتاب / المرجع *</label>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="مثال: فتح الباري شرح صحيح البخاري"
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-xl text-white outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-stone-300 font-bold mb-1.5">اسم المؤلف</label>
                <input
                  type="text"
                  value={manualAuthor}
                  onChange={(e) => setManualAuthor(e.target.value)}
                  placeholder="مثال: الحافظ ابن حجر العسقلاني"
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-xl text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-300 font-bold mb-1.5">الجزء</label>
                <input
                  type="text"
                  value={manualVolume}
                  onChange={(e) => setManualVolume(e.target.value)}
                  placeholder="مثال: 1"
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-xl text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-300 font-bold mb-1.5">الصفحة / رقم الحديث</label>
                <input
                  type="text"
                  value={manualPage}
                  onChange={(e) => setManualPage(e.target.value)}
                  placeholder="مثال: 154"
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-xl text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-stone-300 font-bold mb-1.5">النص أو العبارة في المتن المراد ربط الحاشية بها *</label>
                <input
                  type="text"
                  value={manualClaim}
                  onChange={(e) => setManualClaim(e.target.value)}
                  placeholder="انسخ جزءاً من الجملة في المتن التي ترغب بوضع رقم الحاشية عندها"
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-xl text-white outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-stone-300 font-bold mb-1.5">رابط إلكتروني (اختياري)</label>
                <input
                  type="url"
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="https://shamela.ws/..."
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-xl text-white outline-none focus:border-emerald-500 text-left font-mono"
                />
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                className="py-2.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all flex items-center gap-2 cursor-pointer shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة وتثبيت الحاشية في القائمة</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 5: Footnote & Typography Settings */}
        {activeTab === 'settings' && (
          <div className="p-6 overflow-y-auto space-y-5 flex-1 custom-scrollbar text-xs">
            <h3 className="text-sm font-bold text-white font-serif">إعدادات الحواشي والإخراج الطباعي</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Numbering Style */}
              <div className="bg-black/40 p-4 rounded-2xl border border-white/10 space-y-2">
                <span className="font-bold text-stone-200 block">نمط ترقيم الحواشي</span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFootnoteOptions(prev => ({ ...prev, numberingStyle: 'arabic_indic' }))}
                    className={`p-2.5 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                      footnoteOptions.numberingStyle === 'arabic_indic'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                    }`}
                  >
                    ١، ٢، ٣ (عربي)
                  </button>

                  <button
                    type="button"
                    onClick={() => setFootnoteOptions(prev => ({ ...prev, numberingStyle: 'standard' }))}
                    className={`p-2.5 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                      footnoteOptions.numberingStyle === 'standard'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                    }`}
                  >
                    1, 2, 3 (لاتيني)
                  </button>

                  <button
                    type="button"
                    onClick={() => setFootnoteOptions(prev => ({ ...prev, numberingStyle: 'asterisk' }))}
                    className={`p-2.5 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                      footnoteOptions.numberingStyle === 'asterisk'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                    }`}
                  >
                    * (نجمة)
                  </button>
                </div>
              </div>

              {/* Citation Mode */}
              <div className="bg-black/40 p-4 rounded-2xl border border-white/10 space-y-2">
                <span className="font-bold text-stone-200 block">نمط الإسناد في المستند</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFootnoteOptions(prev => ({ ...prev, citationStyle: 'footnotes' }))}
                    className={`p-2 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                      footnoteOptions.citationStyle === 'footnotes'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                    }`}
                  >
                    حواشي سفلية
                  </button>

                  <button
                    type="button"
                    onClick={() => setFootnoteOptions(prev => ({ ...prev, citationStyle: 'both' }))}
                    className={`p-2 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                      footnoteOptions.citationStyle === 'both'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                    }`}
                  >
                    حواشي + قائمة مراجع
                  </button>

                  <button
                    type="button"
                    onClick={() => setFootnoteOptions(prev => ({ ...prev, citationStyle: 'inline' }))}
                    className={`p-2 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                      footnoteOptions.citationStyle === 'inline'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                    }`}
                  >
                    توثيق مدمج بالمتن
                  </button>

                  <button
                    type="button"
                    onClick={() => setFootnoteOptions(prev => ({ ...prev, citationStyle: 'bibliography_only' }))}
                    className={`p-2 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                      footnoteOptions.citationStyle === 'bibliography_only'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                    }`}
                  >
                    قائمة مراجع فقط
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="p-5 sm:p-6 border-t border-white/10 bg-black/60 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-stone-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>نظام الحواشي يولد تذييلاً حقيقياً متوافقاً مع ملفات Word و PDF والتصميم الطباعي الاحترافي.</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 text-xs font-bold transition-all border border-white/5 cursor-pointer"
            >
              إغلاق
            </button>

            <button
              type="button"
              onClick={handleApplyToText}
              disabled={acceptedIds.size === 0}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-lg cursor-pointer ${
                acceptedIds.size > 0
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20 active:scale-95'
                  : 'bg-white/5 text-stone-500 border border-white/5 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <span>تضمين الحواشي والمراجع في المستند ({acceptedIds.size})</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
