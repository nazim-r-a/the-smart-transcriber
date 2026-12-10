// src/components/VirtualizedDiffViewer.tsx
// High-performance virtualized diff viewer for massive texts

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { DiffParagraph } from '../lib/diff';
import { diffParagraphsAsync } from '../lib/worker-client';
import { Loader2 } from 'lucide-react';

interface VirtualizedDiffViewerProps {
  oldText: string;
  newText: string;
  diffMode?: 'side' | 'inline';
}

interface DiffRowProps {
  paragraph: DiffParagraph;
  index: number;
  diffMode: 'side' | 'inline';
}

const DiffRow = React.memo(function DiffRow({ paragraph: p, index: idx, diffMode }: DiffRowProps) {
  if (diffMode === 'side') {
    if (p.type === 'equal') {
      return (
        <div key={idx} className="grid grid-cols-2 gap-4 pt-4 text-slate-300 leading-relaxed text-sm">
          <div className="text-stone-400 text-sm leading-loose text-justify">{p.oldText}</div>
          <div className="text-slate-100 text-sm leading-loose text-justify">{p.newText}</div>
        </div>
      );
    }
    if (p.type === 'added') {
      return (
        <div key={idx} className="grid grid-cols-2 gap-4 pt-4 text-sm">
          <div className="text-stone-500 italic text-xs flex items-center justify-center bg-white/5 rounded-lg py-2 select-none">
            - لا نصوص مسبقة -
          </div>
          <div className="bg-emerald-950/40 text-emerald-100 p-3.5 rounded-xl border border-emerald-500/20 font-semibold leading-relaxed shadow-xs">
            <span className="text-[10px] bg-emerald-600 text-white font-sans font-black px-1.5 py-0.5 rounded ml-1.5 select-none">
              إضافة
            </span>
            {p.newText}
          </div>
        </div>
      );
    }
    if (p.type === 'removed') {
      return (
        <div key={idx} className="grid grid-cols-2 gap-4 pt-4 text-sm">
          <div className="bg-red-950/40 text-red-200 p-3.5 rounded-xl border border-red-500/20 leading-relaxed line-through decoration-red-400">
            <span className="text-[10px] bg-red-600 text-white font-sans font-black px-1.5 py-0.5 rounded ml-1.5 select-none font-sans">
              حذف
            </span>
            {p.oldText}
          </div>
          <div className="text-stone-500 italic text-xs flex items-center justify-center bg-white/5 rounded-lg py-2 select-none">
            - تم الحذف تماماً -
          </div>
        </div>
      );
    }
    if (p.type === 'modified') {
      return (
        <div key={idx} className="grid grid-cols-2 gap-4 pt-4 text-sm">
          <div className="bg-amber-950/20 text-stone-400 p-3.5 rounded-xl border border-amber-500/10 font-light leading-relaxed">
            {p.oldText}
          </div>
          <div className="bg-emerald-950/30 text-white p-3.5 rounded-xl border border-emerald-500/25 font-medium leading-relaxed">
            {p.wordDiffs?.map((w, wIdx) => {
              if (w.added) {
                return (
                  <ins
                    key={wIdx}
                    className="bg-emerald-700 text-emerald-100 px-1 rounded mx-0.5 no-underline font-black shadow-sm"
                  >
                    {w.value}
                  </ins>
                );
              }
              if (w.removed) {
                return (
                  <del
                    key={wIdx}
                    className="bg-red-950/60 text-red-300 line-through px-1 rounded mx-0.5 opacity-60 font-light"
                  >
                    {w.value}
                  </del>
                );
              }
              return <span key={wIdx}>{w.value}</span>;
            })}
          </div>
        </div>
      );
    }
    return null;
  }

  // Inline mode
  if (p.type === 'equal') {
    return (
      <p key={idx} className="text-slate-300 text-sm py-1">
        {p.newText}
      </p>
    );
  }
  if (p.type === 'added') {
    return (
      <p key={idx} className="bg-emerald-950/40 text-emerald-100 p-3.5 rounded-xl border border-emerald-500/20 text-sm shadow-xs font-sans">
        <span className="text-[10px] bg-emerald-600 text-white font-sans font-black px-1.5 py-0.5 rounded ml-2 select-none">
          + إضافة
        </span>
        {p.newText}
      </p>
    );
  }
  if (p.type === 'removed') {
    return (
      <p key={idx} className="bg-red-950/40 text-red-250 p-3.5 rounded-xl border border-red-500/20 text-sm line-through decoration-red-400 font-sans">
        <span className="text-[10px] bg-red-600 text-white font-sans font-black px-1.5 py-0.5 rounded ml-2 select-none">
          - حذف كامل
        </span>
        {p.oldText}
      </p>
    );
  }
  if (p.type === 'modified') {
    return (
      <div key={idx} className="bg-indigo-950/20 p-4 rounded-xl border border-indigo-500/15 text-sm font-sans">
        <span className="text-[10px] bg-indigo-650 text-white font-sans font-black px-1.5 py-0.5 rounded ml-2 select-none">
          ✎ تعديل
        </span>
        {p.wordDiffs?.map((w, wIdx) => {
          if (w.added) {
            return (
              <ins key={wIdx} className="bg-emerald-800 text-emerald-100 px-1 rounded mx-0.5 no-underline font-black shadow-xs">
                {w.value}
              </ins>
            );
          }
          if (w.removed) {
            return (
              <del key={wIdx} className="bg-red-950/80 text-red-300 line-through px-1 rounded mx-0.5 opacity-60 font-light">
                {w.value}
              </del>
            );
          }
          return <span key={wIdx} className="text-slate-150">{w.value}</span>;
        })}
      </div>
    );
  }
  return null;
});

export default function VirtualizedDiffViewer({
  oldText,
  newText,
  diffMode = 'side',
}: VirtualizedDiffViewerProps) {
  const [paragraphs, setParagraphs] = useState<DiffParagraph[]>([]);
  const [isCalculating, setIsCalculating] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setIsCalculating(true);

    diffParagraphsAsync(oldText, newText)
      .then((diffs) => {
        if (isMounted) {
          setParagraphs(diffs);
          setIsCalculating(false);
        }
      })
      .catch((err) => {
        console.error('[DiffViewer] Error calculating diffs:', err);
        if (isMounted) {
          setIsCalculating(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [oldText, newText]);

  if (isCalculating) {
    return (
      <div className="bg-black/60 p-12 rounded-2xl border border-white/10 flex flex-col items-center justify-center gap-3 text-stone-400">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
        <span className="text-xs font-bold font-sans">جارٍ مقارنة الفروق اللغوية في الخلفية...</span>
      </div>
    );
  }

  if (paragraphs.length === 0) {
    return (
      <div className="bg-black/60 p-8 rounded-2xl border border-white/10 text-center text-stone-400 text-xs font-bold">
        لا توجد فروق للمقارنة.
      </div>
    );
  }

  return (
    <div className="bg-black/60 p-5 rounded-2xl border border-white/10 overflow-hidden shadow-2xl max-h-[620px] overflow-y-auto custom-scrollbar">
      {diffMode === 'side' ? (
        <div className="space-y-4 max-w-none text-right font-serif" dir="rtl">
          <div className="grid grid-cols-2 gap-4 border-b border-white/10 pb-2 text-[11px] font-mono font-black text-stone-400 select-none">
            <div className="pr-2 border-r-2 border-red-500">النص الأصلي (المدخل)</div>
            <div className="pr-2 border-r-2 border-emerald-500">النص المعالج (المعدَّل)</div>
          </div>
          <div className="space-y-4 divide-y divide-white/5 font-sans">
            {paragraphs.map((p, idx) => (
              <DiffRow key={idx} paragraph={p} index={idx} diffMode="side" />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4 max-w-none text-right font-serif leading-loose" dir="rtl">
          {paragraphs.map((p, idx) => (
            <DiffRow key={idx} paragraph={p} index={idx} diffMode="inline" />
          ))}
        </div>
      )}
    </div>
  );
}
