// src/components/VirtualizedDocumentViewer.tsx
// High-performance virtualized continuous document renderer for massive Arabic texts

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Download } from 'lucide-react';
import { DocumentChunk } from '../lib/document-store';
import { FormattingTemplate, ProcessOptions } from '../lib/gemini';

interface VirtualizedDocumentViewerProps {
  chunks: DocumentChunk[];
  activeChunkIndex?: number;
  activeChunkStreamingText?: string;
  template: FormattingTemplate;
  options?: ProcessOptions;
  title?: string;
  onExportRequested?: () => void;
  docPreset?: 'classic-book' | 'academic-paper' | 'study-notes' | 'standard';
}

export function renderInlineFootnotes(content: string) {
  const parts = content.split(/(\[\^[0-9]+\]|\[[0-9]+\])/g);
  return parts.map((part, i) => {
    if (/^(\[\^[0-9]+\]|\[[0-9]+\])$/.test(part)) {
      const num = part.replace(/[^0-9]/g, '');
      return (
        <sup key={i} className="text-emerald-400 font-bold px-0.5 text-xs select-none">
          [{num}]
        </sup>
      );
    }
    return part;
  });
}

export function getQuranFontFamily(font?: string) {
  switch (font) {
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
}

interface ChunkItemProps {
  chunk: DocumentChunk;
  chunkIndex: number;
  text: string;
  isStreaming: boolean;
  template: FormattingTemplate;
  options?: ProcessOptions;
  isVisible: boolean;
  onMeasuredHeight?: (index: number, height: number) => void;
  cachedHeight?: number;
  docPreset?: 'classic-book' | 'academic-paper' | 'study-notes' | 'standard';
}

const ChunkItem = React.memo(function ChunkItem({
  chunk,
  chunkIndex,
  text,
  isStreaming,
  template,
  options,
  isVisible,
  onMeasuredHeight,
  cachedHeight,
  docPreset = 'classic-book',
}: ChunkItemProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current && isVisible) {
      const h = containerRef.current.getBoundingClientRect().height;
      if (h > 0) {
        onMeasuredHeight?.(chunkIndex, h);
      }
    }
  }, [isVisible, text, onMeasuredHeight, chunkIndex]);

  // If not visible and we have a cached height or estimated height, render an efficient placeholder to save DOM nodes
  if (!isVisible && cachedHeight && cachedHeight > 0) {
    return (
      <div
        data-chunk-index={chunkIndex}
        style={{ height: `${cachedHeight}px` }}
        className="w-full opacity-0 pointer-events-none"
        aria-hidden="true"
      />
    );
  }

  // Parse lines for formatting
  const lines = (text || '').split('\n');

  // Preset-based styles
  const isBook = docPreset === 'classic-book';
  const isAcademic = docPreset === 'academic-paper';
  const isStudy = docPreset === 'study-notes';

  return (
    <div
      ref={containerRef}
      data-chunk-index={chunkIndex}
      className={`transition-opacity duration-200 ${
        isBook ? 'space-y-6' : isAcademic ? 'space-y-4' : 'space-y-4'
      } ${isStreaming ? 'border-b border-emerald-500/20 pb-4' : ''}`}
      dir="rtl"
    >
      {lines.map((line, blockIdx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={blockIdx} className={isBook ? 'h-5' : 'h-3'} />;

        // Heading 1 (# ...)
        if (trimmed.startsWith('# ')) {
          return (
            <h1
              key={blockIdx}
              className={
                isBook
                  ? 'text-2xl sm:text-4xl font-serif font-black border-b-2 border-amber-500/40 pb-4 mb-8 text-center leading-snug text-amber-200 tracking-wide'
                  : isAcademic
                  ? 'text-2xl sm:text-3xl font-sans font-black border-b border-cyan-500/30 pb-3 mb-6 text-right leading-snug text-cyan-200'
                  : isStudy
                  ? 'text-2xl sm:text-3xl font-bold bg-emerald-500/15 border border-emerald-500/30 py-3 px-4 rounded-xl mb-6 text-center text-emerald-300'
                  : 'text-2xl sm:text-3xl font-black border-b border-emerald-500/30 pb-3 mb-6 text-center leading-snug text-emerald-300'
              }
              style={{ fontFamily: template.typography.h1Font }}
            >
              {trimmed.substring(2)}
            </h1>
          );
        }

        // Heading 2 (## ...)
        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={blockIdx}
              className={
                isBook
                  ? 'text-xl sm:text-2xl font-serif font-bold mt-10 mb-4 leading-snug border-r-4 border-amber-500 pr-3 text-amber-300'
                  : isAcademic
                  ? 'text-xl sm:text-2xl font-sans font-bold mt-7 mb-3 leading-snug border-r-4 border-cyan-400 pr-3 text-cyan-300'
                  : isStudy
                  ? 'text-xl sm:text-2xl font-bold mt-6 mb-3 text-emerald-400 pr-2 border-r-4 border-emerald-500'
                  : 'text-xl sm:text-2xl font-bold mt-7 mb-3 leading-snug border-r-4 border-emerald-500 pr-3 text-emerald-400'
              }
              style={{ fontFamily: template.typography.h2Font }}
            >
              {trimmed.substring(3)}
            </h2>
          );
        }

        // Heading 3 (### ...)
        if (trimmed.startsWith('### ')) {
          return (
            <h3
              key={blockIdx}
              className={
                isBook
                  ? 'text-lg sm:text-xl font-serif font-bold mt-7 mb-3 leading-snug pr-2 text-amber-200/90'
                  : isAcademic
                  ? 'text-lg sm:text-xl font-sans font-bold mt-5 mb-2 leading-snug pr-2 text-teal-300'
                  : 'text-lg sm:text-xl font-bold mt-5 mb-2 leading-snug pr-2 text-teal-300'
              }
              style={{ fontFamily: template.typography.h3Font }}
            >
              {trimmed.substring(4)}
            </h3>
          );
        }

        // Quranic Verses (> ...)
        if (trimmed.startsWith('>')) {
          let inner = trimmed.substring(1).trim();
          let citation = '';
          const citMatch = inner.match(/\[(.*?:.*?)\]\s*$/);
          if (citMatch) {
            citation = citMatch[1];
            inner = inner.replace(/\[(.*?:.*?)\]\s*$/, '').trim();
          }
          if (inner.startsWith('﴿')) inner = inner.substring(1).trim();
          if (inner.endsWith('﴾')) inner = inner.substring(0, inner.length - 1).trim();

          return (
            <blockquote
              key={blockIdx}
              className={`border-r-4 ${
                isBook ? 'border-amber-400 bg-amber-950/25 text-amber-200' : 'border-emerald-400 bg-emerald-950/25 text-emerald-200'
              } px-5 py-3.5 rounded-l-2xl my-4 select-text leading-loose text-lg shadow-sm text-center`}
              style={{ fontFamily: getQuranFontFamily(options?.quranFont) }}
            >
              <span>﴿ {inner} ﴾</span>
              {citation && <span className="text-sm font-sans mr-2 text-emerald-400/90 font-normal"> [{citation}]</span>}
            </blockquote>
          );
        }

        // Quranic Verses starting with ﴿
        if (trimmed.startsWith('﴿')) {
          let inner = trimmed;
          let citation = '';
          const citMatch = inner.match(/\[(.*?:.*?)\]\s*$/);
          if (citMatch) {
            citation = citMatch[1];
            inner = inner.replace(/\[(.*?:.*?)\]\s*$/, '').trim();
          }
          if (inner.startsWith('﴿')) inner = inner.substring(1).trim();
          if (inner.endsWith('﴾')) inner = inner.substring(0, inner.length - 1).trim();

          return (
            <div
              key={blockIdx}
              className={`border-2 ${
                isBook ? 'border-amber-500/30 bg-amber-950/30 text-amber-100' : 'border-emerald-500/30 bg-emerald-950/30 text-emerald-100'
              } px-6 py-4 rounded-2xl my-4 select-text leading-loose text-xl shadow-sm text-center font-bold`}
              style={{ fontFamily: getQuranFontFamily(options?.quranFont) }}
            >
              <span>﴿ {inner} ﴾</span>
              {citation && <span className="text-sm font-sans mr-2.5 text-emerald-400/90 font-normal"> [{citation}]</span>}
            </div>
          );
        }

        // Hadith lines starting with «
        if (trimmed.startsWith('«')) {
          let inner = trimmed;
          if (inner.startsWith('«')) inner = inner.substring(1).trim();
          if (inner.endsWith('»')) inner = inner.substring(0, inner.length - 1).trim();

          return (
            <div
              key={blockIdx}
              className="text-amber-100 bg-red-950/20 py-3 px-5 rounded-xl border-r-4 border-red-500 my-4 select-text leading-relaxed font-bold text-lg"
              style={{ fontFamily: template.typography.bodyFont }}
            >
              « {inner} »
            </div>
          );
        }

        // Hadith or Bold Emphasis (**...**)
        if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
          return (
            <div
              key={blockIdx}
              className="text-amber-200 bg-amber-950/20 py-2.5 px-4 rounded-xl border-r-4 border-amber-400 my-3.5 select-text leading-relaxed font-bold text-base"
              style={{ fontFamily: template.typography.bodyFont }}
            >
              {trimmed.substring(2, trimmed.length - 2)}
            </div>
          );
        }

        // Footnote lines: [^1]: or [1]: or هامش: or حاشية:
        if (/^(\[\^[0-9]+\]:|\[[0-9]+\]:|(هامش|حاشية)\s*[0-9]*:)/.test(trimmed)) {
          return (
            <div
              key={blockIdx}
              className="text-xs text-stone-400 pt-2 mt-3 border-t border-white/10 leading-normal flex items-start gap-2 select-text"
              style={{ fontFamily: template.typography.bodyFont }}
            >
              <span className="text-emerald-400 font-bold select-none text-[11px]">[حاشية]</span>
              <span className="flex-1">{trimmed}</span>
            </div>
          );
        }

        // Standard Paragraph
        return (
          <p
            key={blockIdx}
            className={`text-stone-200 select-text text-justify ${
              isBook
                ? 'leading-[2.2] text-[17px] sm:text-[18px] mb-4'
                : isAcademic
                ? 'leading-relaxed text-[16px] sm:text-[17px] mb-3'
                : 'leading-relaxed text-[16px] mb-3'
            }`}
            style={{ fontFamily: template.typography.bodyFont }}
          >
            {renderInlineFootnotes(trimmed)}
          </p>
        );
      })}

      {isStreaming && (
        <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono animate-pulse pt-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>جارٍ التشكيل والإخراج في هذا الجزء...</span>
        </div>
      )}
    </div>
  );
});

export default function VirtualizedDocumentViewer({
  chunks,
  activeChunkIndex,
  activeChunkStreamingText,
  template,
  options,
  title,
  onExportRequested,
  docPreset = 'classic-book',
}: VirtualizedDocumentViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleIndices, setVisibleIndices] = useState<Set<number>>(new Set([0, 1, 2]));
  const heightsRef = useRef<Map<number, number>>(new Map());

  const handleMeasuredHeight = (index: number, height: number) => {
    heightsRef.current.set(index, height);
  };

  // Setup intersection observer on chunks to dynamically mount/unmount DOM nodes
  useEffect(() => {
    const rootEl = containerRef.current;
    if (!rootEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setVisibleIndices((prev) => {
          const next = new Set(prev);
          for (const entry of entries) {
            const idxStr = entry.target.getAttribute('data-chunk-index');
            if (idxStr !== null) {
              const idx = parseInt(idxStr, 10);
              if (entry.isIntersecting) {
                // Add index and 1-neighbor buffer
                next.add(idx);
                if (idx > 0) next.add(idx - 1);
                next.add(idx + 1);
              } else {
                // Only unmount if not active streaming chunk
                if (idx !== activeChunkIndex) {
                  // Keep a minimum set around viewport
                }
              }
            }
          }
          return next;
        });
      },
      {
        root: rootEl,
        rootMargin: '600px 0px 600px 0px', // Pre-render 600px buffer above & below
        threshold: 0,
      }
    );

    const chunkEls = rootEl.querySelectorAll('[data-chunk-index]');
    chunkEls.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, [chunks.length, activeChunkIndex]);

  // Ensure active chunk is always in visibleIndices
  useEffect(() => {
    if (activeChunkIndex !== undefined && activeChunkIndex >= 0) {
      setVisibleIndices((prev) => {
        if (prev.has(activeChunkIndex)) return prev;
        const next = new Set(prev);
        next.add(activeChunkIndex);
        return next;
      });
    }
  }, [activeChunkIndex]);

  // If there are no chunks yet (or single chunk mode), display gracefully
  if (chunks.length === 0) {
    return (
      <div className="p-8 text-center text-stone-500 font-bold">
        لا توجد أجزاء للعرض حالياً
      </div>
    );
  }

  const isBook = docPreset === 'classic-book';
  const isAcademic = docPreset === 'academic-paper';
  const isStudy = docPreset === 'study-notes';

  return (
    <div
      ref={containerRef}
      className={`relative overflow-y-auto max-h-[720px] transition-all duration-300 select-text text-stone-100 custom-scrollbar ${
        isBook 
          ? 'p-6 sm:p-12 rounded-3xl bg-[#0a1210] border-2 border-amber-500/25 shadow-2xl' 
          : isAcademic 
          ? 'p-6 sm:p-10 rounded-2xl bg-[#071115] border border-cyan-500/30 shadow-xl' 
          : isStudy 
          ? 'p-6 sm:p-8 rounded-2xl bg-[#0c1813] border border-emerald-500/30 shadow-xl'
          : 'p-5 sm:p-8 rounded-2xl shadow-xl bg-[#091114]/90 border border-emerald-500/20'
      }`}
      style={{
        fontFamily: template.typography.bodyFont,
        fontSize: isBook ? '18px' : '17px',
        lineHeight: isBook ? '2.2' : '1.9',
      }}
    >
      {/* Document Header matching Export Styling */}
      <div
        className="border-b border-white/10 pb-3 mb-6 flex flex-wrap justify-between items-center text-xs font-bold text-stone-400 select-none font-sans gap-2"
        dir="rtl"
      >
        <div className="flex items-center gap-2">
          <span className="text-white font-bold">{title || 'مستند بدون عنوان'}</span>
          <span className="text-[10px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 px-2 py-0.5 rounded font-mono">
            {template.name}
          </span>
          {chunks.length > 1 && (
            <span className="text-[10px] bg-teal-500/10 text-teal-300 border border-teal-500/20 px-2 py-0.5 rounded font-mono">
              {chunks.length} أجزاء معالجة
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[10px] text-stone-400 font-mono">
          <span>{template.typography.bodyFontName}</span>
        </div>
      </div>

      {/* Formatted Content with True Typography - Continuous Chunks */}
      <div className={isBook ? 'space-y-8' : 'space-y-6'}>
        {chunks.map((chunk, idx) => {
          const isStreaming = idx === activeChunkIndex && activeChunkStreamingText !== undefined;
          const textToRender = isStreaming
            ? activeChunkStreamingText || ''
            : chunk.outputText || chunk.sourceText || '';

          const isVisible = visibleIndices.has(idx) || isStreaming;
          const cachedH = heightsRef.current.get(idx);

          return (
            <ChunkItem
              key={chunk.id || `chunk_${idx}`}
              chunk={chunk}
              chunkIndex={idx}
              text={textToRender}
              isStreaming={isStreaming}
              template={template}
              options={options}
              isVisible={isVisible}
              onMeasuredHeight={handleMeasuredHeight}
              cachedHeight={cachedH}
              docPreset={docPreset}
            />
          );
        })}
      </div>

      {/* Clean Document Footer */}
      <div
        className="border-t border-white/10 pt-3 mt-8 flex justify-between text-[11px] font-bold text-stone-400 select-none font-sans"
        dir="rtl"
      >
        <span>معاينة حية للمستند المنسق ({chunks.length} جزء)</span>
        {onExportRequested && (
          <button
            onClick={onExportRequested}
            className="text-emerald-400 hover:text-emerald-300 font-black flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>تصدير نهائي (PDF / Word)</span>
            <Download className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
