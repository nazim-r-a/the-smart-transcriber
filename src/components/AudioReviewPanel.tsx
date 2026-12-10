import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Clock,
  Upload,
  FileAudio,
  Sparkles,
  Eye,
  EyeOff,
  Edit3,
  Check,
  X,
  Sliders,
  RefreshCw,
  Search,
  Plus,
  Maximize2,
  Minimize2,
  Undo2,
  Redo2,
  Columns,
  FileText,
  Headphones,
  Copy,
  Replace,
  Eraser,
  Wand2,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { saveLocalAudio } from '../lib/local-audio-store';

export interface AudioReviewPanelProps {
  text?: string;
  onTextChange?: (newText: string) => void;
  sourceText?: string;
  onSourceTextChange?: (newSourceText: string) => void;
  outputText?: string;
  onOutputTextChange?: (newOutputText: string) => void;
  initialTarget?: 'source' | 'output';
  audioBlob?: Blob | null;
  audioFileName?: string;
  onAudioChange?: (newAudio: File | Blob) => void;
  onClose?: () => void;
  title?: string;
  className?: string;
  isEmbedded?: boolean;
}

export interface ReviewSegment {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  hasTimestamp: boolean;
}

// Helper: Parse "00:01:25" or "01:25" or "1:25" into seconds
export function parseTimestampToSeconds(timeStr: string): number | null {
  const parts = timeStr.trim().split(':').map(Number);
  if (parts.some(isNaN)) return null;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return null;
}

// Helper: Format seconds to HH:MM:SS or MM:SS
export function formatSecondsToTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const AudioReviewPanel: React.FC<AudioReviewPanelProps> = ({
  text,
  onTextChange,
  sourceText,
  onSourceTextChange,
  outputText,
  onOutputTextChange,
  initialTarget = 'source',
  audioBlob: initialAudioBlob,
  audioFileName: initialFileName = 'audio_track.mp3',
  onAudioChange,
  onClose,
  title = 'لوحة مراجعة وتدقيق الصوت',
  className = '',
  isEmbedded = false
}) => {
  // Target toggle: whether we are currently reviewing and editing the Source Text or Output Text
  const [targetType, setTargetType] = useState<'source' | 'output'>(initialTarget);

  // Dynamically resolve active text based on active target
  const activeText = useMemo(() => {
    if (targetType === 'source') {
      return sourceText !== undefined ? sourceText : (text ?? '');
    } else {
      return outputText !== undefined ? outputText : (text ?? '');
    }
  }, [targetType, sourceText, outputText, text]);

  // Propagate changes outward to the parent page (two-way sync)
  const propagateChange = useCallback(
    (newText: string) => {
      if (targetType === 'source') {
        if (onSourceTextChange) onSourceTextChange(newText);
        if (onTextChange) onTextChange(newText);
      } else {
        if (onOutputTextChange) onOutputTextChange(newText);
        if (onTextChange) onTextChange(newText);
      }
    },
    [targetType, onSourceTextChange, onOutputTextChange, onTextChange]
  );

  // Audio state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentAudioBlob, setCurrentAudioBlob] = useState<Blob | null>(initialAudioBlob || null);
  const [currentAudioName, setCurrentAudioName] = useState<string>(initialFileName);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(1.0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [audioOffset, setAudioOffset] = useState<number>(0); // Time shift offset in seconds

  // View modes: 'split' (side-by-side), 'editor' (interactive direct text editor), 'segments' (karaoke cards)
  const [viewMode, setViewMode] = useState<'split' | 'editor' | 'segments'>('split');
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(-1);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAudioSettings, setShowAudioSettings] = useState<boolean>(false);
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg' | 'xl'>('lg');
  const [isFullScreen, setIsFullScreen] = useState<boolean>(!isEmbedded);

  // Find & Replace state
  const [showFindReplace, setShowFindReplace] = useState<boolean>(false);
  const [findText, setFindText] = useState<string>('');
  const [replaceText, setReplaceText] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // Editor cursor & stats
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 1 });

  // Refs
  const segmentsContainerRef = useRef<HTMLDivElement | null>(null);
  const activeSegmentRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editorTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // --- UNDO / REDO HISTORY ENGINE ---
  const [history, setHistory] = useState<string[]>([activeText]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastEmittedTextRef = useRef<string>(activeText);

  // Synchronize incoming prop text if altered outside (e.g. typing in the source text interface)
  useEffect(() => {
    if (activeText === lastEmittedTextRef.current) {
      return;
    }
    lastEmittedTextRef.current = activeText;
    setHistory(prev => {
      if (prev[prev.length - 1] === activeText) return prev;
      const branch = prev.slice(0, historyIndex + 1);
      branch.push(activeText);
      if (branch.length > 50) branch.shift();
      return branch;
    });
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, [activeText, historyIndex]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  // Execute Undo
  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      const targetContent = history[prevIdx];
      lastEmittedTextRef.current = targetContent;
      setHistoryIndex(prevIdx);
      propagateChange(targetContent);
      toast.info('تراجع ↩', { duration: 1000 });
    }
  }, [history, historyIndex, propagateChange]);

  // Execute Redo
  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      const targetContent = history[nextIdx];
      lastEmittedTextRef.current = targetContent;
      setHistoryIndex(nextIdx);
      propagateChange(targetContent);
      toast.info('إعادة ↪', { duration: 1000 });
    }
  }, [history, historyIndex, propagateChange]);

  // Push new text change into document and history stack with bidirectional propagation
  const pushTextChange = useCallback(
    (newText: string, immediate: boolean = false) => {
      lastEmittedTextRef.current = newText;
      propagateChange(newText);

      if (immediate) {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        setHistory(prev => {
          const branch = prev.slice(0, historyIndex + 1);
          branch.push(newText);
          if (branch.length > 50) branch.shift();
          return branch;
        });
        setHistoryIndex(prev => Math.min(prev + 1, 49));
      } else {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = setTimeout(() => {
          setHistory(prev => {
            if (prev[prev.length - 1] === newText) return prev;
            const branch = prev.slice(0, historyIndex + 1);
            branch.push(newText);
            if (branch.length > 50) branch.shift();
            return branch;
          });
          setHistoryIndex(prev => Math.min(prev + 1, 49));
        }, 400);
      }
    },
    [historyIndex, propagateChange]
  );

  // Switch between Source Text and Output Text
  const handleSwitchTarget = (newTarget: 'source' | 'output') => {
    if (newTarget === targetType) return;
    setTargetType(newTarget);
    const newText = newTarget === 'source' ? (sourceText ?? text ?? '') : (outputText ?? text ?? '');
    lastEmittedTextRef.current = newText;
    setHistory([newText]);
    setHistoryIndex(0);
    toast.info(newTarget === 'source' ? 'تم التبديل لمحرر النص المصدر (متزامن لحظياً)' : 'تم التبديل لمحرر النص المنسق');
  };

  // Sync prop audio blob to state
  useEffect(() => {
    if (initialAudioBlob) {
      setCurrentAudioBlob(initialAudioBlob);
      if (initialFileName) setCurrentAudioName(initialFileName);
    }
  }, [initialAudioBlob, initialFileName]);

  // Object URL lifecycle
  useEffect(() => {
    if (!currentAudioBlob) {
      setAudioUrl(null);
      return;
    }

    const url = URL.createObjectURL(currentAudioBlob);
    setAudioUrl(url);
    setCurrentTime(0);
    setIsPlaying(false);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [currentAudioBlob]);

  // Parse text into structured segments with timestamp extraction
  const segments: ReviewSegment[] = useMemo(() => {
    if (!activeText || !activeText.trim()) return [];

    const lines = activeText.split('\n');
    const result: ReviewSegment[] = [];

    // Regex support for:
    // [START: 00:01:15] [END: 00:01:28] or [00:01:15]
    const explicitRangeRegex = /\[(?:START:?\s*)?(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(?:(?:[-–—]|to|إلى)\s*|\[(?:END:?\s*)?(\d{1,2}:\d{2}(?::\d{2})?)\])?/i;

    let hasExplicit = false;

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      const match = trimmed.match(explicitRangeRegex);
      if (match && match[1]) {
        hasExplicit = true;
        const startSec = parseTimestampToSeconds(match[1]);
        const endSec = match[2] ? parseTimestampToSeconds(match[2]) : null;

        const cleanText = trimmed.replace(explicitRangeRegex, '').trim();

        if (startSec !== null) {
          result.push({
            id: `seg_${idx}`,
            text: cleanText || trimmed,
            startTime: startSec,
            endTime: endSec !== null ? endSec : startSec + 10,
            hasTimestamp: true
          });
        }
      }
    });

    if (hasExplicit && result.length > 0) {
      for (let i = 0; i < result.length; i++) {
        if (i < result.length - 1 && (!result[i].endTime || result[i].endTime <= result[i].startTime)) {
          result[i].endTime = result[i + 1].startTime;
        } else if (i === result.length - 1 && (!result[i].endTime || result[i].endTime <= result[i].startTime)) {
          result[i].endTime = duration > result[i].startTime ? duration : result[i].startTime + 15;
        }
      }
      return result;
    }

    // Fallback: estimate timings based on character weight
    const paragraphs = activeText
      .split(/\n{2,}/)
      .map(p => p.trim())
      .filter(Boolean);

    const effectiveDuration = duration > 0 ? duration : Math.max(60, activeText.length * 0.08);
    const totalChars = Math.max(1, activeText.length);

    let cumulativeChars = 0;

    paragraphs.forEach((para, pIdx) => {
      const sentences = para
        .split(/(?<=[.،؟!؛\n])\s+/)
        .map(s => s.trim())
        .filter(s => s.length > 5);

      const units = sentences.length > 0 ? sentences : [para];

      units.forEach((unit, sIdx) => {
        const uLength = unit.length;
        const startFrac = cumulativeChars / totalChars;
        cumulativeChars += uLength;
        const endFrac = cumulativeChars / totalChars;

        const startSec = startFrac * effectiveDuration;
        const endSec = Math.max(startSec + 2, endFrac * effectiveDuration);

        result.push({
          id: `seg_est_${pIdx}_${sIdx}`,
          text: unit.trim(),
          startTime: Math.round(startSec * 10) / 10,
          endTime: Math.round(endSec * 10) / 10,
          hasTimestamp: false
        });
      });
    });

    return result;
  }, [activeText, duration]);

  // Adjust effective time with offset
  const effectiveCurrentTime = Math.max(0, currentTime - audioOffset);

  // Find active segment matching playback time
  useEffect(() => {
    if (!segments.length) {
      setActiveSegmentIndex(-1);
      return;
    }

    const idx = segments.findIndex(
      seg => effectiveCurrentTime >= seg.startTime && effectiveCurrentTime < seg.endTime
    );

    if (idx !== -1) {
      setActiveSegmentIndex(idx);
    } else {
      let lastPassed = -1;
      for (let i = 0; i < segments.length; i++) {
        if (effectiveCurrentTime >= segments[i].startTime) {
          lastPassed = i;
        } else {
          break;
        }
      }
      setActiveSegmentIndex(lastPassed);
    }
  }, [effectiveCurrentTime, segments]);

  // Auto-scroll to active segment
  useEffect(() => {
    if (autoScroll && activeSegmentRef.current && segmentsContainerRef.current) {
      activeSegmentRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
  }, [activeSegmentIndex, autoScroll]);

  // HTML5 Audio Playback controls
  const togglePlay = useCallback(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(err => {
        console.warn('Playback error:', err);
      });
    }
  }, [isPlaying]);

  // Jump to specific time (Click-to-Seek)
  const seekTo = useCallback(
    (timeInSeconds: number) => {
      if (!audioRef.current) return;
      const targetTime = Math.max(0, Math.min(duration, timeInSeconds + audioOffset));
      audioRef.current.currentTime = targetTime;
      setCurrentTime(targetTime);
      if (!isPlaying) {
        audioRef.current.play().catch(() => {});
      }
    },
    [duration, audioOffset, isPlaying]
  );

  // Jump relative (seconds)
  const seekRelative = useCallback(
    (delta: number) => {
      if (!audioRef.current) return;
      const newTime = Math.max(0, Math.min(duration, audioRef.current.currentTime + delta));
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    },
    [duration]
  );

  // Change playback speed
  const handleRateChange = (rate: number) => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      setPlaybackRate(rate);
      toast.info(`سرعة الصوت: ${rate}x`);
    }
  };

  // Replace / upload audio file locally
  const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCurrentAudioBlob(file);
    setCurrentAudioName(file.name);
    setAudioOffset(0);

    // Save in IndexedDB for resilience
    await saveLocalAudio('current_session_audio', file, file.name);

    if (onAudioChange) {
      onAudioChange(file);
    }

    toast.success(`تم ربط وتعديل الصوت محلياً: ${file.name}`);
  };

  // Save inline text edit on a segment card
  const handleSaveSegmentEdit = (segment: ReviewSegment) => {
    const oldText = segment.text;
    const newText = editingText.trim();
    if (!newText) {
      toast.error('لا يمكن ترك الفقرة فارغة');
      return;
    }

    if (oldText !== newText) {
      const updatedFullText = activeText.replace(oldText, newText);
      pushTextChange(updatedFullText, true);
      toast.success('تم تعديل الفقرة ومزامنتها فورياً');
    }
    setEditingSegmentId(null);
  };

  // Insert current timestamp at cursor position inside the interactive editor
  const insertTimestampAtCursor = () => {
    const stamp = `[${formatSecondsToTime(effectiveCurrentTime)}] `;
    const textarea = editorTextareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const updated = activeText.substring(0, start) + stamp + activeText.substring(end);
      pushTextChange(updated, true);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + stamp.length;
        textarea.focus();
      }, 30);
    } else {
      pushTextChange(activeText + '\n' + stamp, true);
    }
    toast.success(`تم إدراج التوقيت [${formatSecondsToTime(effectiveCurrentTime)}]`);
  };

  // Find & Replace Handler
  const handleReplaceAll = () => {
    if (!findText.trim()) {
      toast.error('يرجى إدخال الكلمة المراد البحث عنها');
      return;
    }
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'g');
    const count = (activeText.match(regex) || []).length;

    if (count === 0) {
      toast.error('لم يتم العثور على أي تطابق');
      return;
    }

    const updated = activeText.replace(regex, replaceText);
    pushTextChange(updated, true);
    toast.success(`تم استبدال ${count} موضع بنجاح (يمكنك التراجع بـ Ctrl+Z)`);
  };

  // Quick Format: Clean whitespace & normalize paragraph breaks
  const handleCleanWhitespace = () => {
    const cleaned = activeText
      .split('\n')
      .map(line => line.replace(/[ \t]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (cleaned !== activeText) {
      pushTextChange(cleaned, true);
      toast.success('تم تنظيف الفراغات والأسطر الزائدة');
    } else {
      toast.info('النص منسق بالفعل');
    }
  };

  // Quick Format: Polish Arabic punctuation
  const handlePolishPunctuation = () => {
    let formatted = activeText
      // Fix spaces before punctuation
      .replace(/\s+([،؛.؟!])/g, '$1')
      // Ensure space after punctuation if followed by Arabic/word character
      .replace(/([،؛.؟!])([^\s\d،؛.؟!])/g, '$1 $2')
      // Normalize comma types
      .replace(/,/g, '،')
      .replace(/;/g, '؛')
      .replace(/\?/g, '؟');

    if (formatted !== activeText) {
      pushTextChange(formatted, true);
      toast.success('تم ضبط علامات الترقيم العربية');
    } else {
      toast.info('علامات الترقيم مضبوطة');
    }
  };

  // Copy all text
  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      toast.success('تم نسخ النص المفرغ بالكامل');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('تعذر نسخ النص');
    }
  };

  // Track cursor position in interactive editor
  const handleTextareaSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    const value = target.value.substring(0, target.selectionStart);
    const lines = value.split('\n');
    setCursorPos({
      line: lines.length,
      col: lines[lines.length - 1].length + 1
    });
  };

  // Global & Textarea Keyboard Shortcuts (Undo, Redo, Space play/pause)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      // Undo: Ctrl+Z or Cmd+Z
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      // Redo: Ctrl+Y or Cmd+Y
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Alt + Space to toggle audio play anywhere
      if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        togglePlay();
        return;
      }

      // Space to toggle play only when outside textarea
      if (!isInput) {
        if (e.code === 'Space') {
          e.preventDefault();
          togglePlay();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          seekRelative(-5); // RTL rewind 5s
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          seekRelative(5); // RTL forward 5s
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [togglePlay, seekRelative, handleUndo, handleRedo]);

  // Filter segments by search query
  const filteredSegments = useMemo(() => {
    if (!searchQuery.trim()) return segments;
    const q = searchQuery.toLowerCase();
    return segments.filter(seg => seg.text.toLowerCase().includes(q));
  }, [segments, searchQuery]);

  // Typography font size mapping
  const fontClass = {
    sm: 'text-sm leading-relaxed',
    base: 'text-base leading-relaxed',
    lg: 'text-lg leading-loose',
    xl: 'text-xl leading-loose font-medium'
  }[fontSize];

  // Document word/character counters
  const stats = useMemo(() => {
    const trimmed = activeText.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = activeText.length;
    const lines = activeText.split('\n').length;
    return { words, chars, lines };
  }, [activeText]);

  return (
    <>
      {!isFullScreen && !isEmbedded && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/75 backdrop-blur-md z-[119] transition-opacity"
        />
      )}
      <div
        className={`flex flex-col bg-[#020e0c]/95 backdrop-blur-2xl border border-white/10 text-stone-100 overflow-hidden shadow-2xl font-sans select-text transition-all ${
          isFullScreen 
            ? 'fixed inset-0 z-[120] rounded-none' 
            : isEmbedded 
            ? 'w-full h-full flex-1 min-h-0 rounded-3xl' 
            : 'fixed inset-3 sm:inset-6 md:inset-10 z-[120] rounded-3xl max-w-7xl mx-auto shadow-[0_25px_70px_rgba(0,0,0,0.85)] ring-1 ring-white/10'
        } ${className}`}
        dir="rtl"
      >
        {/* 1. TOP HEADER & MULTI-FEATURE TOOLBAR */}
        <div className="px-4 sm:px-6 py-3 bg-black/60 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0 backdrop-blur-md">
          {/* Title & Audio File Info */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-500/20 to-emerald-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
              <Sparkles className="w-4.5 h-4.5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-white font-serif truncate">{title}</h3>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                  HTML5 Audio API
                </span>
              </div>
              <p className="text-xs text-stone-400 truncate flex items-center gap-2 mt-0.5">
                <span className="text-amber-400/90 font-mono text-[11px] truncate">{currentAudioName}</span>
                {audioOffset !== 0 && (
                  <span className="text-emerald-400 font-mono text-[10px]">
                    (إزاحة: {audioOffset > 0 ? `+${audioOffset}` : audioOffset}s)
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Center: Synchronized Target Selector (Source Text vs Output Text) & View Mode */}
          <div className="flex items-center gap-2 flex-wrap justify-center">
            {/* Target Synchronizer Selector: Source Text vs Formatted Output */}
            <div className="flex items-center bg-black/60 p-1 rounded-2xl border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => handleSwitchTarget('source')}
                className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  targetType === 'source'
                    ? 'bg-emerald-500 text-stone-950 shadow-md ring-1 ring-emerald-400'
                    : 'text-stone-300 hover:text-white'
                }`}
                title="تكامل ومزامنة حية ومباشرة مع واجهة النص المصدر"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>النص المصدر</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-950 animate-pulse" />
              </button>

              {outputText !== undefined && outputText.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => handleSwitchTarget('output')}
                  className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    targetType === 'output'
                      ? 'bg-amber-500 text-stone-950 shadow-md ring-1 ring-amber-400'
                      : 'text-stone-300 hover:text-white'
                  }`}
                  title="مراجعة وتعديل النص المنسق النهائي"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>النص المنسق</span>
                </button>
              )}
            </div>

            {/* View Mode Switcher (Split, Editor, Segments) */}
            <div className="flex items-center bg-black/50 p-1 rounded-2xl border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'split'
                    ? 'bg-amber-500 text-stone-950 shadow-md'
                    : 'text-stone-300 hover:text-white'
                }`}
                title="تقسيم متزامن: المحرر التفاعلي بجانب المقاطع الصوتية"
              >
                <Columns className="w-3.5 h-3.5" />
                <span className="hidden md:inline">عرض مزدوج</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('editor')}
                className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'editor'
                    ? 'bg-amber-500 text-stone-950 shadow-md'
                    : 'text-stone-300 hover:text-white'
                }`}
                title="المحرر النصي التفاعلي المباشر مع التراجع والإعادة"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>المحرر التفاعلي</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('segments')}
                className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  viewMode === 'segments'
                    ? 'bg-amber-500 text-stone-950 shadow-md'
                    : 'text-stone-300 hover:text-white'
                }`}
                title="عرض الفقرات والمقاطع المتزامنة مع الصوت"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>المقاطع المتزامنة</span>
              </button>
            </div>
          </div>

        {/* Right Toolbar Controls: Undo, Redo, Search, Font size, Settings, Fullscreen, Close */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Undo Button */}
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none text-stone-200 hover:text-white transition-all flex items-center gap-1 text-xs font-bold cursor-pointer"
            title="تراجع (Ctrl + Z)"
          >
            <Undo2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden lg:inline text-[11px]">تراجع</span>
          </button>

          {/* Redo Button */}
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none text-stone-200 hover:text-white transition-all flex items-center gap-1 text-xs font-bold cursor-pointer"
            title="إعادة (Ctrl + Y)"
          >
            <Redo2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden lg:inline text-[11px]">إعادة</span>
          </button>

          {/* Search/Filter Trigger */}
          <div className="hidden lg:flex items-center relative">
            <Search className="w-3.5 h-3.5 absolute right-2.5 text-stone-400 pointer-events-none" />
            <input
              type="text"
              placeholder="تصفية المقاطع..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pr-8 pl-3 py-1 bg-white/5 border border-white/10 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-amber-500 w-36"
            />
          </div>

          {/* Font Size Selector */}
          <div className="hidden sm:flex items-center gap-0.5 bg-black/40 p-1 rounded-xl border border-white/10 text-[11px]">
            {(['sm', 'base', 'lg', 'xl'] as const).map(size => (
              <button
                key={size}
                onClick={() => setFontSize(size)}
                className={`px-2 py-0.5 rounded font-bold transition-all cursor-pointer ${
                  fontSize === size ? 'bg-amber-500/30 text-amber-300 border border-amber-500/40' : 'text-stone-400 hover:text-white'
                }`}
              >
                {size === 'sm' ? 'صغير' : size === 'base' ? 'عادي' : size === 'lg' ? 'كبير' : 'ضخم'}
              </button>
            ))}
          </div>

          {/* Auto Scroll Toggle */}
          <button
            type="button"
            onClick={() => {
              setAutoScroll(!autoScroll);
              toast.info(autoScroll ? 'تم إيقاف التمرير التلقائي' : 'تم تفعيل التمرير التلقائي');
            }}
            className={`p-2 rounded-xl border transition-all cursor-pointer ${
              autoScroll
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-stone-400 hover:text-white'
            }`}
            title={autoScroll ? 'إيقاف التمرير التلقائي' : 'تفعيل التمرير التلقائي أثناء الاستماع'}
          >
            {autoScroll ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>

          {/* Modify/Replace Audio Button */}
          <button
            type="button"
            onClick={() => setShowAudioSettings(!showAudioSettings)}
            className={`p-2 rounded-xl border transition-all cursor-pointer ${
              showAudioSettings
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-white/5 border-white/10 text-stone-300 hover:text-white'
            }`}
            title="تعديل واستبدال الملف الصوتي أو ضبط التزامن"
          >
            <Sliders className="w-4 h-4" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={() => setIsFullScreen(!isFullScreen)}
            className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-stone-300 hover:text-white transition-all cursor-pointer"
            title={isFullScreen ? 'تصغير اللوحة' : 'ملء الشاشة'}
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Close Button */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-red-500/20 hover:border-red-500/40 hover:text-red-300 text-stone-300 transition-all cursor-pointer"
              title="إغلاق لوحة التدقيق"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. AUDIO MODIFICATION & ADJUSTMENT DRAWER */}
      <AnimatePresence>
        {showAudioSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-black/75 border-b border-white/10 px-5 py-3.5 shrink-0 overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 max-w-5xl mx-auto text-xs">
              {/* Replace / Upload Audio */}
              <div className="flex items-center gap-3">
                <span className="font-bold text-amber-300 flex items-center gap-1.5">
                  <FileAudio className="w-4 h-4" />
                  <span>تعديل واستبدال الصوتية:</span>
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,video/*"
                  onChange={handleAudioFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع ملف صوتي بديل</span>
                </button>
                <span className="text-stone-400 font-mono text-[11px] truncate max-w-[200px]">
                  {currentAudioName}
                </span>
              </div>

              {/* Offset Calibration */}
              <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-xl border border-white/10">
                <span className="text-stone-300">إزاحة التزامن:</span>
                <button
                  type="button"
                  onClick={() => setAudioOffset(prev => Math.round((prev - 0.5) * 10) / 10)}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-mono cursor-pointer"
                  title="تأخير نصف ثانية"
                >
                  -0.5s
                </button>
                <span className="font-mono text-amber-400 font-bold min-w-[45px] text-center">
                  {audioOffset > 0 ? `+${audioOffset}` : audioOffset}s
                </span>
                <button
                  type="button"
                  onClick={() => setAudioOffset(prev => Math.round((prev + 0.5) * 10) / 10)}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-mono cursor-pointer"
                  title="تقديم نصف ثانية"
                >
                  +0.5s
                </button>
                {audioOffset !== 0 && (
                  <button
                    type="button"
                    onClick={() => setAudioOffset(0)}
                    className="p-1 rounded text-stone-400 hover:text-white cursor-pointer"
                    title="إعادة ضبط الإزاحة"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. MAIN WORKSPACE: SPLIT, DIRECT EDITOR, OR SYNCHRONIZED SEGMENTS */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* === SECTION A: INTERACTIVE DIRECT TEXT EDITOR === */}
        {(viewMode === 'split' || viewMode === 'editor') && (
          <div
            className={`flex flex-col border-b md:border-b-0 md:border-l border-white/10 bg-black/40 ${
              viewMode === 'split' ? 'w-full md:w-1/2 h-1/2 md:h-full' : 'w-full h-full'
            }`}
          >
            {/* Editor Action Bar */}
            <div className="px-4 py-2.5 bg-black/60 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className={`w-4 h-4 ${targetType === 'source' ? 'text-emerald-400' : 'text-amber-400'}`} />
                <span className="text-xs sm:text-sm font-black text-stone-200 font-serif">
                  {targetType === 'source' ? 'محرر النص المصدر التفاعلي' : 'محرر النص المنسق التفاعلي'}
                </span>
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)] animate-pulse" />
                  {targetType === 'source' ? 'تكامل حي ومباشر مع واجهة النص المصدر' : 'تعديل النص المنسق'}
                </span>
              </div>

              {/* Editor Tools */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Insert Current Audio Timestamp */}
                <button
                  type="button"
                  onClick={insertTimestampAtCursor}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                  title="إدراج توقيت الصوت الحالي عند مؤشر الفأرة"
                >
                  <Clock className="w-3 h-3" />
                  <span>+ وسم [{formatSecondsToTime(effectiveCurrentTime)}]</span>
                </button>

                {/* Find & Replace Toggle */}
                <button
                  type="button"
                  onClick={() => setShowFindReplace(!showFindReplace)}
                  className={`px-2 py-1 rounded-lg border text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    showFindReplace
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-stone-300 hover:text-white hover:bg-white/10'
                  }`}
                  title="البحث والاستبدال"
                >
                  <Replace className="w-3 h-3" />
                  <span className="hidden sm:inline">بحث واستبدال</span>
                </button>

                {/* Clean Whitespace */}
                <button
                  type="button"
                  onClick={handleCleanWhitespace}
                  className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-stone-300 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                  title="إزالة المسافات والأسطر الفارغة الزائدة"
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>

                {/* Polish Punctuation */}
                <button
                  type="button"
                  onClick={handlePolishPunctuation}
                  className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-stone-300 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                  title="ضبط علامات الترقيم العربية"
                >
                  <Wand2 className="w-3.5 h-3.5 text-amber-400" />
                </button>

                {/* Copy All Text */}
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-stone-300 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                  title="نسخ النص بالكامل"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Find & Replace Sub-Bar */}
            <AnimatePresence>
              {showFindReplace && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="bg-black/80 border-b border-white/10 px-4 py-2.5 shrink-0 overflow-hidden"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <input
                      type="text"
                      placeholder="ابحث عن كلمة أو جملة..."
                      value={findText}
                      onChange={e => setFindText(e.target.value)}
                      className="px-3 py-1.5 bg-white/5 border border-white/15 rounded-xl text-white placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 flex-1 min-w-[140px]"
                    />
                    <input
                      type="text"
                      placeholder="استبدل بـ..."
                      value={replaceText}
                      onChange={e => setReplaceText(e.target.value)}
                      className="px-3 py-1.5 bg-white/5 border border-white/15 rounded-xl text-white placeholder-stone-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 flex-1 min-w-[140px]"
                    />
                    <button
                      type="button"
                      onClick={handleReplaceAll}
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black rounded-xl cursor-pointer transition-all whitespace-nowrap"
                    >
                      استبدال الكل
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFindReplace(false)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-white cursor-pointer"
                      title="إغلاق شريط البحث والاستبدال"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Interactive Textarea with Undo/Redo tracking */}
            <div className="flex-1 relative overflow-hidden flex flex-col">
              <textarea
                ref={editorTextareaRef}
                value={activeText}
                onChange={e => pushTextChange(e.target.value, false)}
                onSelect={handleTextareaSelect}
                onClick={handleTextareaSelect}
                onKeyUp={handleTextareaSelect}
                placeholder="اكتب أو عدّل النص المفرغ مباشرة هنا... يمكنك استخدام Ctrl+Z للتراجع و Ctrl+Y للإعادة في أي وقت."
                className={`flex-1 w-full p-4 sm:p-6 bg-transparent text-stone-100 placeholder-stone-500 resize-none focus:outline-none font-serif select-text ${fontClass} leading-loose custom-scrollbar`}
                dir="auto"
                spellCheck={false}
              />
            </div>

            {/* Editor Footer Status Bar */}
            <div className="px-4 py-2 bg-black/70 border-t border-white/10 flex flex-wrap items-center justify-between text-xs text-stone-400 font-mono gap-2 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-emerald-400 font-sans font-bold flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {targetType === 'source' ? 'تزامن ثنائي مع النص المصدر' : 'تعديل النص المنسق'}
                </span>
                <span>الكلمات: <strong className="text-stone-200">{stats.words}</strong></span>
                <span>الحروف: <strong className="text-stone-200">{stats.chars}</strong></span>
                <span>الأسطر: <strong className="text-stone-200">{stats.lines}</strong></span>
                <span className="hidden sm:inline">المؤشر: سطر {cursorPos.line}، عمود {cursorPos.col}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-stone-400">
                  سجل التراجع: {historyIndex}/{history.length - 1}
                </span>
                <span className="hidden lg:inline text-[10px] text-stone-400 bg-white/5 px-2 py-0.5 rounded">
                  Ctrl+Z تراجع | Ctrl+Y إعادة
                </span>
              </div>
            </div>
          </div>
        )}

        {/* === SECTION B: SYNCHRONIZED TIMELINE & SEGMENTS STREAM === */}
        {(viewMode === 'split' || viewMode === 'segments') && (
          <div
            className={`flex-1 flex flex-col overflow-hidden relative ${
              viewMode === 'split' ? 'w-full md:w-1/2 h-1/2 md:h-full' : 'w-full h-full'
            }`}
          >
            {!audioUrl ? (
              <div className="flex-1 flex items-center justify-center p-6 text-center">
                <div className="max-w-md bg-black/60 border border-white/15 rounded-3xl p-8 space-y-4 shadow-2xl">
                  <div className="w-14 h-14 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
                    <FileAudio className="w-7 h-7 animate-pulse" />
                  </div>
                  <h4 className="text-base font-bold text-white font-serif">لم يتم ربط ملف صوتي للتدقيق</h4>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    ارفع أو اختر الملف الصوتي الخاص بهذه المادة لتشغيله محلياً عبر متصفحك وتظليل الفقرات المتزامنة بالصوت أثناء التحرير.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,video/*"
                    onChange={handleAudioFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-5 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs flex items-center justify-center gap-2 mx-auto cursor-pointer shadow-md transition-all"
                  >
                    <Upload className="w-4 h-4" />
                    <span>اختيار الملف الصوتي للمراجعة</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                ref={segmentsContainerRef}
                className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 custom-scrollbar"
              >
                <div className="max-w-3xl mx-auto space-y-2.5 pb-24">
                  {/* Instructional bar */}
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 text-xs text-amber-300 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
                      <span className="truncate">
                        انقر على أي فقرة أو توقيت للقفز بالصوت فوراً إليها، أو استخدم القلم للتصحيح.
                      </span>
                    </div>
                    <span className="text-[10px] text-amber-400/80 font-mono shrink-0">
                      {filteredSegments.length} مقطع
                    </span>
                  </div>

                  {/* Segment Cards List */}
                  {filteredSegments.map((segment, index) => {
                    const isActive = index === activeSegmentIndex;
                    const isEditing = editingSegmentId === segment.id;

                    return (
                      <div
                        key={segment.id}
                        ref={isActive ? activeSegmentRef : null}
                        id={`segment-${segment.id}`}
                        onClick={() => {
                          if (!isEditing) {
                            seekTo(segment.startTime);
                          }
                        }}
                        className={`group relative rounded-2xl transition-all duration-200 p-4 border cursor-pointer ${
                          isActive
                            ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/15 to-transparent border-amber-500/60 shadow-[0_0_25px_rgba(245,158,11,0.2)] ring-1 ring-amber-500/40'
                            : 'bg-black/30 hover:bg-black/50 border-white/5 hover:border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-2">
                          {/* Timestamp button (Seek) */}
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              seekTo(segment.startTime);
                            }}
                            className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                              isActive
                                ? 'bg-amber-500 text-stone-950 shadow-md'
                                : 'bg-white/10 text-stone-400 hover:text-amber-300 hover:bg-white/15'
                            }`}
                            title="انقر لتشغيل هذه الفقرة بالصوت"
                          >
                            <Clock className="w-3 h-3" />
                            <span>{formatSecondsToTime(segment.startTime)}</span>
                            {segment.endTime > segment.startTime && (
                              <span className="opacity-75">➔ {formatSecondsToTime(segment.endTime)}</span>
                            )}
                          </button>

                          {/* Quick inline edit trigger */}
                          <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                            {!isEditing && (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  setEditingSegmentId(segment.id);
                                  setEditingText(segment.text);
                                }}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-amber-500/20 hover:text-amber-300 text-stone-300 transition-colors flex items-center gap-1 text-[11px] cursor-pointer"
                                title="تعديل سريع لهذه الفقرة"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span className="hidden sm:inline">تعديل</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Text or Inline Editor */}
                        {isEditing ? (
                          <div className="space-y-2.5 mt-2" onClick={e => e.stopPropagation()}>
                            <textarea
                              value={editingText}
                              onChange={e => setEditingText(e.target.value)}
                              rows={3}
                              autoFocus
                              className="w-full bg-black/70 border border-amber-500/60 rounded-xl p-3 text-white text-base font-serif focus:outline-none focus:ring-1 focus:ring-amber-500 leading-loose"
                              dir="auto"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingSegmentId(null)}
                                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-stone-300 cursor-pointer"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveSegmentEdit(segment)}
                                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center gap-1 shadow-sm cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>حفظ التعديل</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p
                            className={`font-serif select-text transition-colors duration-200 ${fontClass} ${
                              isActive
                                ? 'text-white font-medium drop-shadow-sm'
                                : 'text-stone-300/90 hover:text-stone-100'
                            }`}
                            dir="auto"
                          >
                            {segment.text}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. HTML5 AUDIO PLAYER CONTROLLER DOCK */}
      <div className="p-3 sm:p-4 bg-black/90 backdrop-blur-xl border-t border-white/10 shrink-0 z-20 shadow-[0_-10px_25px_rgba(0,0,0,0.6)]">
        <div className="max-w-4xl mx-auto space-y-2">
          {/* HTML5 Audio element */}
          {audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              onTimeUpdate={() => {
                if (audioRef.current) {
                  setCurrentTime(audioRef.current.currentTime);
                }
              }}
              onLoadedMetadata={() => {
                if (audioRef.current) {
                  setDuration(audioRef.current.duration);
                }
              }}
              onEnded={() => setIsPlaying(false)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
            />
          )}

          {/* Scrubber Progress Bar */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-amber-400 font-bold min-w-[50px] text-left">
              {formatSecondsToTime(currentTime)}
            </span>
            <div className="flex-1 relative flex items-center group">
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={e => {
                  const val = parseFloat(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) {
                    audioRef.current.currentTime = val;
                  }
                }}
                className="w-full h-2 bg-white/15 rounded-lg appearance-none cursor-pointer accent-amber-500 hover:bg-white/25 transition-all"
              />
            </div>
            <span className="font-mono text-xs text-stone-400 min-w-[50px] text-right">
              {formatSecondsToTime(duration)}
            </span>
          </div>

          {/* Audio Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {/* Speed selection */}
            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10 text-xs">
              {[0.75, 1.0, 1.25, 1.5, 2.0].map(rate => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => handleRateChange(rate)}
                  className={`px-2 py-0.5 rounded-lg font-bold font-mono transition-all cursor-pointer ${
                    playbackRate === rate
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            {/* Play, Rewind, Forward */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => seekRelative(-5)}
                className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 hover:text-white transition-all cursor-pointer flex items-center gap-1 text-xs font-bold active:scale-95"
                title="تراجع 5 ثوانٍ"
              >
                <RotateCcw className="w-4 h-4" />
                <span className="hidden sm:inline">5-</span>
              </button>

              <button
                type="button"
                onClick={togglePlay}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black flex items-center justify-center shadow-[0_0_25px_rgba(245,158,11,0.4)] transition-all cursor-pointer active:scale-95"
                title={isPlaying ? 'إيقاف مؤقت (Space)' : 'تشغيل (Space)'}
              >
                {isPlaying ? <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" /> : <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => seekRelative(5)}
                className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 hover:text-white transition-all cursor-pointer flex items-center gap-1 text-xs font-bold active:scale-95"
                title="تقديم 5 ثوانٍ"
              >
                <span className="hidden sm:inline">+5</span>
                <RotateCw className="w-4 h-4" />
              </button>
            </div>

            {/* Volume & Audio file switch */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-stone-300 hover:text-white transition-all cursor-pointer"
                title="تعديل أو استبدال الملف الصوتي"
              >
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>تعديل الصوت</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.muted = !isMuted;
                    setIsMuted(!isMuted);
                  }
                }}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-stone-300 hover:text-white transition-all cursor-pointer"
                title={isMuted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </>
  );
};

export default AudioReviewPanel;
