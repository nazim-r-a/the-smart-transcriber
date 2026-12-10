import React, { useState, useEffect } from 'react';
import { 
  Search, 
  BookOpen, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Loader2, 
  ShieldCheck, 
  Sparkles, 
  BookMarked,
  Library,
  Layers,
  Edit3,
  RefreshCw,
  Bookmark
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { searchManualCitation, ManualCitationSearchResult } from '../lib/gemini';

interface ManualCitationModalProps {
  isOpen: boolean;
  selectedText: string;
  onClose: () => void;
  onApplyFootnote: (result: ManualCitationSearchResult, customFootnote?: string) => void;
}

export default function ManualCitationModal({
  isOpen,
  selectedText: initialSelectedText,
  onClose,
  onApplyFootnote
}: ManualCitationModalProps) {
  const [selectedText, setSelectedText] = useState(initialSelectedText || '');
  const [operationType, setOperationType] = useState<'auto' | 'hadith' | 'quote' | 'athar' | 'book' | 'fact'>('auto');
  const [customKeywords, setCustomKeywords] = useState('');
  
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<ManualCitationSearchResult | null>(null);
  const [editedFootnote, setEditedFootnote] = useState('');
  const [isEditingFootnote, setIsEditingFootnote] = useState(false);

  useEffect(() => {
    if (initialSelectedText) {
      setSelectedText(initialSelectedText);
      setCustomKeywords('');
      setResult(null);
    }
  }, [initialSelectedText, isOpen]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedText.trim()) {
      toast.warning('يرجى كتابة أو تحديد نص للبحث عنه.');
      return;
    }

    setIsSearching(true);
    setResult(null);
    
    try {
      const res = await searchManualCitation(selectedText.trim(), {
        operationType,
        customKeywords: customKeywords.trim() || undefined
      });
      setResult(res);
      setEditedFootnote(res.suggestedFootnote);
      if (res.isVerified) {
        toast.success('تم العثور على مصدر موثق في المكتبة الشاملة!');
      } else {
        toast.info('لم يتم العثور على موضع مطابق كافٍ في النطاقات المعتمدة.');
      }
    } catch (err: any) {
      toast.error(err.message || 'فشل البحث عن المصدر');
    } finally {
      setIsSearching(false);
    }
  };

  const handleUseSource = () => {
    if (!result) return;
    onApplyFootnote(result, editedFootnote.trim() || result.suggestedFootnote);
    toast.success('تمت إضافة الحاشية بنجاح.');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl bg-stone-900/98 border border-emerald-500/40 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85),0_0_35px_rgba(16,185,129,0.2)] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-white/10 bg-gradient-to-l from-emerald-950/60 via-stone-900 to-stone-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.3)]">
              <Search className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white font-serif">بحث عن مصدر / تخريج للنص المحدد</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  shamela.ws
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                البحث المقيد في المكتبة الشاملة والمصادر المعتمدة عبر Google Search Grounding
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white transition-all border border-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar text-xs">
          {/* Selected Text Box */}
          <div className="bg-black/50 p-3.5 rounded-2xl border border-white/10 space-y-1.5">
            <span className="text-[11px] font-bold text-stone-400 font-sans block">
              النص المحدد المراد توثيقه وتخريجه:
            </span>
            <p className="text-sm font-serif text-emerald-200 leading-relaxed max-h-28 overflow-y-auto custom-scrollbar">
              «{selectedText || 'لم يتم تحديد نص'}»
            </p>
          </div>

          {/* Operation Type Selector */}
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-stone-300 block">نوع العملية:</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'auto', label: 'تلقائي (حسب النص)' },
                { id: 'hadith', label: 'تخريج حديث' },
                { id: 'quote', label: 'توثيق قول عالم' },
                { id: 'athar', label: 'توثيق أثر' },
                { id: 'book', label: 'مصدر كتاب / نقل' },
                { id: 'fact', label: 'توثيق معلومة / مسألة' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOperationType(t.id as any)}
                  className={`py-2 px-2.5 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                    operationType === t.id
                      ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50 shadow-xs'
                      : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Custom Keywords Input */}
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-stone-400 block">
              تخصيص كلمات البحث أو اسم المصدر / القائل (اختياري):
            </span>
            <input
              type="text"
              value={customKeywords}
              onChange={(e) => setCustomKeywords(e.target.value)}
              placeholder="مثال: البخاري طلب العلم، أو ابن تيمية الفتاوى..."
              className="w-full p-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-xs outline-none focus:border-emerald-500/50"
            />
          </div>

          {/* Search Trigger Button */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => handleSearch()}
              disabled={isSearching || !selectedText.trim()}
              className="w-full py-3 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/25 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>جارٍ البحث والتحقق في المكتبة الشاملة...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 text-emerald-200" />
                  <span>بحث في المصادر المعتمدة والشاملة</span>
                </>
              )}
            </button>
          </div>

          {/* Results Box */}
          {result && (
            <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-emerald-400" />
                  <span>نتائج البحث والتحقق:</span>
                </span>
                
                {result.isVerified ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>تم التحقق من {result.sourceDomain}</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    <span>لم يتم العثور على موضع كافٍ</span>
                  </span>
                )}
              </div>

              {/* Found Source Card */}
              <div className="bg-black/40 p-4 rounded-2xl border border-white/10 space-y-3">
                {result.bookTitle && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                      <span className="text-stone-400 block text-[10px]">اسم الكتاب / المصدر:</span>
                      <span className="font-bold text-emerald-300">{result.bookTitle}</span>
                    </div>

                    {result.author && (
                      <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                        <span className="text-stone-400 block text-[10px]">المؤلف:</span>
                        <span className="font-bold text-stone-200">{result.author}</span>
                      </div>
                    )}

                    {result.volumeAndPage && (
                      <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                        <span className="text-stone-400 block text-[10px]">الجزء والصفحة:</span>
                        <span className="font-bold text-amber-200">{result.volumeAndPage}</span>
                      </div>
                    )}

                    {result.hadithNumber && (
                      <div className="bg-white/5 p-2.5 rounded-xl border border-white/5">
                        <span className="text-stone-400 block text-[10px]">رقم الحديث:</span>
                        <span className="font-bold text-amber-200">{result.hadithNumber}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Matched Snippet */}
                {result.matchedSnippet && (
                  <div className="bg-emerald-950/20 p-2.5 rounded-xl border border-emerald-500/20 space-y-1">
                    <span className="text-[10px] text-stone-400 block font-bold">المطابقة من صفحة المصدر:</span>
                    <p className="font-serif text-stone-200 leading-relaxed text-xs">
                      «{result.matchedSnippet}»
                    </p>
                  </div>
                )}

                {/* Suggested Footnote */}
                <div className="bg-emerald-950/40 p-3 rounded-xl border border-emerald-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                      <BookMarked className="w-3.5 h-3.5" />
                      <span>صيغة الحاشية السفلية:</span>
                    </span>
                    
                    <div className="flex items-center gap-2">
                      {result.sourceUrl && (
                        <a 
                          href={result.sourceUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 underline"
                        >
                          <span>فتح المصدر الأصلي</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => setIsEditingFootnote(!isEditingFootnote)}
                        className="text-stone-400 hover:text-white p-1 rounded transition-colors cursor-pointer"
                        title="تعديل نص الحاشية"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {isEditingFootnote ? (
                    <textarea
                      value={editedFootnote}
                      onChange={(e) => setEditedFootnote(e.target.value)}
                      className="w-full p-2 bg-black/60 border border-emerald-500/50 rounded-lg text-xs text-white font-serif outline-none"
                      rows={2}
                      dir="rtl"
                    />
                  ) : (
                    <p className="font-serif text-stone-200 leading-relaxed text-xs">
                      {editedFootnote || result.suggestedFootnote}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-black/60 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 text-xs font-bold transition-all border border-white/5 cursor-pointer"
          >
            إلغاء
          </button>

          {result && (
            <button
              type="button"
              onClick={handleUseSource}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>استخدام هذا المصدر كحاشية سفلية</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
