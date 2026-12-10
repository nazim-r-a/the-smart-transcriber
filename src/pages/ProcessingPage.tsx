import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Mic, 
  Edit3, 
  Save, 
  Copy, 
  Download, 
  Share2, 
  Loader2, 
  FileText, 
  Settings, 
  SlidersHorizontal, 
  Check, 
  AlertCircle, 
  BookmarkPlus, 
  Bookmark, 
  ChevronDown, 
  ChevronUp, 
  Sparkles, 
  SidebarClose, 
  SidebarOpen, 
  X, 
  BookOpen, 
  BookMarked, 
  ListChecks, 
  ArrowRight, 
  MoreHorizontal, 
  Palette, 
  CheckCircle2,
  CheckSquare,
  Clock,
  Activity,
  Layers,
  Eye,
  EyeOff,
  FileAudio,
  Headphones,
  Library,
  ShieldCheck,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { collection, addDoc, serverTimestamp, doc, setDoc, getDocs, deleteDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { processArabicText, ProcessOptions, TemplateId, FormattingTemplate, FORMATTING_TEMPLATES, getTemplateById, verifyScientificCitations, ScientificCitation, ManualCitationSearchResult } from '../lib/gemini';
import SpeechToText from '../components/SpeechToText';
import ExportModal from '../components/ExportModal';
import AudioReviewPanel from '../components/AudioReviewPanel';
import ScientificCitationReview from '../components/ScientificCitationReview';
import ManualCitationModal from '../components/ManualCitationModal';
import { saveLocalAudio, getLocalAudio } from '../lib/local-audio-store';
import ReactMarkdown from 'react-markdown';
import { useLanguage } from '../lib/i18n';
import { diffParagraphs } from '../lib/diff';
import VirtualizedDocumentViewer from '../components/VirtualizedDocumentViewer';
import VirtualizedDiffViewer from '../components/VirtualizedDiffViewer';
import { DocumentChunk, createDocument, getDocument, getChunks, saveChunk, updateDocument, getDocumentText, saveChunksBatch } from '../lib/document-store';
import { taskEngine, TaskProgressEvent } from '../lib/task-engine';
import { chunkTextAsync, countStatsAsync } from '../lib/worker-client';

interface ProcessingPageProps {
  type: 'transcription' | 'correction';
  user: any;
}

const TEMPLATE_SEGMENTS: {
  id: TemplateId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'scholarly', label: 'تحقيق علمي', shortLabel: 'تحقيق', icon: BookOpen },
  { id: 'modern-lecture', label: 'محاضرة دعوية', shortLabel: 'محاضرة', icon: Mic },
  { id: 'book-chapter', label: 'فصل كتاب', shortLabel: 'كتاب', icon: BookMarked },
  { id: 'summary-points', label: 'نقاط وتلخيص', shortLabel: 'تلخيص', icon: ListChecks },
  { id: 'custom', label: 'مخصص', shortLabel: 'مخصص', icon: SlidersHorizontal },
];

export default function ProcessingPage({ type, user }: ProcessingPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLanguage();
  
  const locState = (location.state as any) || {};
  const histState = (window.history.state?.usr as any) || {};
  
  const navText = locState.reuseText || 
                  locState.text || 
                  locState.transcriptionResult ||
                  histState.reuseText || 
                  histState.text || 
                  histState.transcriptionResult ||
                  '';
                   
  const navProjectId = locState.projectId || 
                      histState.projectId || 
                      undefined;
                    
  const navTitle = locState.title || 
                   histState.title || 
                   '';
                   
  const navLessonId = locState.lessonId || 
                   histState.lessonId || 
                   undefined;

  const navDraftId = locState.draftId || 
                     histState.draftId || 
                     undefined;

  const [projectId, setProjectId] = useState<string | undefined>(() => {
    return navProjectId || (type === 'correction' ? sessionStorage.getItem('pending_transcription_projectId') || undefined : undefined);
  });
  const [currentLessonId, setCurrentLessonId] = useState<string | undefined>(navLessonId);
  const [currentDraftId, setCurrentDraftId] = useState<string | undefined>(navDraftId);
  const [isAutosaving, setIsAutosaving] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [optionsTab, setOptionsTab] = useState<'template' | 'proofreading' | 'references' | 'appearance'>('template');
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Scientific Citations & Shamela Grounding State
  const [isVerifyingCitations, setIsVerifyingCitations] = useState(false);
  const [citationsList, setCitationsList] = useState<ScientificCitation[] | null>(null);
  const [showCitationsReview, setShowCitationsReview] = useState(false);
  const [footnoteNumberingStyle, setFootnoteNumberingStyle] = useState<'arabic_indic' | 'standard' | 'asterisk'>('arabic_indic');
  
  // Manual Selection Citation State
  const [manualSearchSnippet, setManualSearchSnippet] = useState('');
  const [showManualCitationModal, setShowManualCitationModal] = useState(false);
  const [selectedSnippetForToolbar, setSelectedSnippetForToolbar] = useState('');
  
  const [savedInstructions, setSavedInstructions] = useState<any[]>([]);
  const [instructionName, setInstructionName] = useState('');
  
  // Right sidebar toggle
  const [showPreview, setShowPreview] = useState(true);

  // References for periodic autosave comparisons
  const lastSavedTextRef = useRef<string>('');
  const lastSavedTitleRef = useRef<string>('');

  // Dual fallback values check
  const [inputText, setInputText] = useState(() => {
    if (navText) return navText;
    if (type === 'correction') {
      return sessionStorage.getItem('pending_transcription_text') || '';
    }
    return '';
  });
  const [outputText, setOutputText] = useState(() => {
    if (navText) return navText;
    if (type === 'correction') {
      return sessionStorage.getItem('pending_corrected_text') || '';
    }
    return '';
  });
  const [lessonTitle, setLessonTitle] = useState(() => {
    if (navTitle) return navTitle;
    if (type === 'correction') {
      return sessionStorage.getItem('pending_transcription_title') || '';
    }
    return '';
  });

  // Large Document Virtual Architecture State
  const [documentId, setDocumentId] = useState<string>(() => `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`);
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [activeChunkIndex, setActiveChunkIndex] = useState<number>(0);
  const [activeChunkStreamingText, setActiveChunkStreamingText] = useState<string>('');
  const [realProgressPercent, setRealProgressPercent] = useState<number>(0);
  const [completedChunksCount, setCompletedChunksCount] = useState<number>(0);
  const [totalChunksCount, setTotalChunksCount] = useState<number>(1);
  const [expandedChunkId, setExpandedChunkId] = useState<string | null>(null);
  const [stats, setStats] = useState<{ words: number; chars: number; paragraphs: number }>({
    words: 0,
    chars: 0,
    paragraphs: 0,
  });

  // Calculate stats in background Web Worker
  useEffect(() => {
    let isMounted = true;
    countStatsAsync(inputText).then((res) => {
      if (isMounted) setStats(res);
    });
    return () => {
      isMounted = false;
    };
  }, [inputText]);

  // Synchronize document chunks whenever input text changes or is loaded
  useEffect(() => {
    let isMounted = true;
    const syncDoc = async () => {
      if (!inputText.trim()) {
        if (isMounted) setChunks([]);
        return;
      }
      try {
        const chunkSegments = await chunkTextAsync(inputText, { targetWordCount: 600, maxWordCount: 900 });
        const now = Date.now();
        const docChunks: DocumentChunk[] = chunkSegments.map((c) => ({
          id: `${documentId}_chunk_${c.index}`,
          documentId,
          chunkIndex: c.index,
          sourceText: c.text,
          outputText: '',
          status: 'pending',
          progress: 0,
          wordCount: c.wordCount,
          charCount: c.charCount,
          updatedAt: now,
        }));

        if (isMounted) {
          setChunks(docChunks);
          setTotalChunksCount(docChunks.length);
        }

        await createDocument({
          id: documentId,
          title: lessonTitle || 'مستند بدون عنوان',
          type,
          projectId,
          totalChunks: docChunks.length,
          completedChunks: 0,
          status: 'draft',
          wordCount: stats.words || inputText.split(/\s+/).length,
          charCount: inputText.length,
        });

        await saveChunksBatch(docChunks);
      } catch (err) {
        console.warn('Error chunking document:', err);
      }
    };

    const timer = setTimeout(syncDoc, 300);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [inputText, documentId, lessonTitle, projectId, type]);

  const [selectedTemplateId, setSelectedTemplateId] = useState<TemplateId>(() => {
    const rawTmpl = (locState.templateId || histState.templateId || sessionStorage.getItem('pending_template_id')) as string;
    if (rawTmpl) {
      if (rawTmpl === 'lecture') return 'modern-lecture';
      if (rawTmpl === 'book') return 'book-chapter';
      if (rawTmpl === 'bullet_points') return 'summary-points';
      const match = FORMATTING_TEMPLATES.find(t => t.id === rawTmpl);
      if (match) return match.id;
    }
    return 'scholarly';
  });

  const activeTemplate = React.useMemo(() => getTemplateById(selectedTemplateId), [selectedTemplateId]);

  const handleSelectTemplate = (newTemplateId: TemplateId) => {
    if (isProcessing) {
      toast.warning('لا يمكن تغيير القالب أثناء استمرار عملية التنسيق الجارية.');
      return;
    }
    setSelectedTemplateId(newTemplateId);
    sessionStorage.setItem('pending_template_id', newTemplateId);
    const tmpl = getTemplateById(newTemplateId);
    setOptions(prev => ({
      ...prev,
      templateId: newTemplateId,
      ...(tmpl.defaultOptions || {})
    }));
    toast.success(`تم اختيار قالب: ${tmpl.name}`);
  };
  
  // Keep sessionStorage in sync live with user inputs to block data loss
  useEffect(() => {
    if (type === 'correction') {
      if (inputText) {
        sessionStorage.setItem('pending_transcription_text', inputText);
      }
      if (outputText) {
        sessionStorage.setItem('pending_corrected_text', outputText);
      }
      if (lessonTitle) {
        sessionStorage.setItem('pending_transcription_title', lessonTitle);
      }
      if (selectedTemplateId) {
        sessionStorage.setItem('pending_template_id', selectedTemplateId);
      }
    }
  }, [inputText, outputText, lessonTitle, selectedTemplateId, type]);

  // Periodic Auto-Save Engine
  useEffect(() => {
    if (!user) return;

    // Initialize tracking references
    if (!lastSavedTextRef.current && (outputText || inputText)) {
      lastSavedTextRef.current = outputText || inputText;
      lastSavedTitleRef.current = lessonTitle;
    }

    const interval = setInterval(async () => {
      const currentText = outputText || inputText;
      const currentTitle = lessonTitle;

      if (!currentText.trim()) return;
      if (isProcessing) return; // Don't save partial or incomplete texts during heavy LLM actions

      const hasTextChanged = currentText !== lastSavedTextRef.current;
      const hasTitleChanged = currentTitle !== lastSavedTitleRef.current;

      if (hasTextChanged || hasTitleChanged) {
        setIsAutosaving(true);
        try {
          const title = currentTitle.trim() || (projectId ? `الدرس ${new Date().toLocaleDateString('ar-EG')}` : 'مسودة بدون عنوان');
          const baseData = {
            title,
            content: currentText,
            transcription: currentText,
            type,
            templateId: selectedTemplateId,
            status: 'completed',
            userId: user.uid,
            updatedAt: serverTimestamp()
          };

          let savedId = '';
          if (projectId) {
            if (currentLessonId) {
              await setDoc(doc(db, `users/${user.uid}/projects/${projectId}/lessons/${currentLessonId}`), baseData, { merge: true });
              savedId = currentLessonId;
            } else {
              const fullData = { ...baseData, createdAt: serverTimestamp() };
              const docRef = await addDoc(collection(db, `users/${user.uid}/projects/${projectId}/lessons`), fullData);
              setCurrentLessonId(docRef.id);
              savedId = docRef.id;
            }
          } else {
            if (currentDraftId) {
              await setDoc(doc(db, `users/${user.uid}/drafts/${currentDraftId}`), baseData, { merge: true });
              savedId = currentDraftId;
            } else {
              const fullData = { ...baseData, createdAt: serverTimestamp() };
              const docRef = await addDoc(collection(db, `users/${user.uid}/drafts`), fullData);
              setCurrentDraftId(docRef.id);
              savedId = docRef.id;
            }
          }

          lastSavedTextRef.current = currentText;
          lastSavedTitleRef.current = currentTitle;

          // Replace browser history state to preserve the newly acquired document/draft ID across refreshes
          try {
            const stateCopy = { 
              ...(window.history.state || {}), 
              usr: { 
                ...(window.history.state?.usr || {}),
                lessonId: projectId ? savedId : undefined,
                draftId: !projectId ? savedId : undefined,
                title: currentTitle,
                text: currentText,
                reuseText: currentText,
                templateId: selectedTemplateId
              } 
            };
            window.history.replaceState(stateCopy, '');
          } catch (e) {
            console.error(e);
          }
        } catch (err) {
          console.error("Autosave failed:", err);
        } finally {
          setIsAutosaving(false);
        }
      }
    }, 20000); // Check and auto-save every 20 seconds

    return () => clearInterval(interval);
  }, [user, inputText, outputText, lessonTitle, currentLessonId, currentDraftId, projectId, type, isProcessing, selectedTemplateId]);
  
  const [options, setOptions] = useState<ProcessOptions>(() => {
    const tmpl = getTemplateById(selectedTemplateId);
    return {
      tashkeel: true,
      tashkeelType: 'partial',
      takhreej: true,
      formatting: true,
      customPrompt: '',
      quranFont: 'uthmanic',
      removeTimestamps: true,
      templateId: selectedTemplateId,
      ...(tmpl.defaultOptions || {})
    };
  });

  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [isProofreadingMode, setIsProofreadingMode] = useState(false);
  const [localAudioBlob, setLocalAudioBlob] = useState<Blob | null>(null);
  const [localAudioName, setLocalAudioName] = useState<string>('التسجيل_الصوتي.mp3');

  // Load cached audio for this session if present in local IndexedDB
  useEffect(() => {
    const loadCachedAudio = async () => {
      try {
        const cached = (await getLocalAudio('current_session_audio')) || (await getLocalAudio('latest_transcribed_audio'));
        if (cached) {
          setLocalAudioBlob(cached.blob);
          if (cached.fileName) setLocalAudioName(cached.fileName);
        }
      } catch (err) {
        console.warn('Could not load cached audio:', err);
      }
    };
    loadCachedAudio();
  }, []);

  const handleProofreaderAudioUpload = (file: File | Blob) => {
    setLocalAudioBlob(file);
    const fileName = (file as File).name || 'audio_recording.ogg';
    setLocalAudioName(fileName);
    saveLocalAudio('current_session_audio', file, fileName).catch(() => {});
    toast.success(`تم ربط وتخزين الصوتية محلياً: ${fileName}`);
  };

  const getQuranFontFamily = (font?: string) => {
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
  };

  // Realistic live document preview states
  const [previewStyle, setPreviewStyle] = useState<'markdown' | 'book' | 'diff'>('book');
  const [diffMode, setDiffMode] = useState<'side' | 'inline'>('side');
  const [previewFont, setPreviewFont] = useState<'amiri' | 'noto' | 'traditional'>('amiri');
  const [previewColor, setPreviewColor] = useState<'emerald' | 'amber' | 'indigo' | 'stone'>('emerald');
  const [previewSize, setPreviewSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [docPreset, setDocPreset] = useState<'classic-book' | 'academic-paper' | 'study-notes' | 'standard'>(() => {
    return (localStorage.getItem('default_document_preset') as any) || 'classic-book';
  });

  const handlePresetChange = (preset: 'classic-book' | 'academic-paper' | 'study-notes' | 'standard') => {
    setDocPreset(preset);
    localStorage.setItem('default_document_preset', preset);
    toast.success(`تم حفظ وتطبيق القالب الافتراضي: ${
      preset === 'classic-book' ? 'صفحة كتاب كلاسيكي' :
      preset === 'academic-paper' ? 'مقال علمي محكم' :
      preset === 'study-notes' ? 'مذكرة دراسية ميسرة' : 'قياسي افتراضي'
    }`);
  };

  const [estimatedSeconds, setEstimatedSeconds] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<any>(null);

  const lastNavKeyRef = useRef(location.key);
  useEffect(() => {
    if (location.key !== lastNavKeyRef.current) {
      lastNavKeyRef.current = location.key;
      if (navText) {
        setInputText(navText);
        setOutputText(navText);
      }
      if (navTitle) {
        setLessonTitle(navTitle);
      }
      if (navProjectId) {
        setProjectId(navProjectId);
      }
      if (navLessonId) {
        setCurrentLessonId(navLessonId);
      }
      if (navDraftId) {
        setCurrentDraftId(navDraftId);
      }
    }
  }, [location.key, navText, navTitle, navProjectId, navLessonId, navDraftId]);

  useEffect(() => {
    if (isProcessing) {
      const est = Math.max(10, Math.min(45, Math.ceil(inputText.length / 100)));
      setEstimatedSeconds(est);
      setElapsedSeconds(0);
      
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
        setEstimatedSeconds((prev) => Math.max(1, prev - 1));
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isProcessing]);

  useEffect(() => {
    if (!user) return;
    const fetchInstructions = async () => {
      try {
        const snapshot = await getDocs(collection(db, `users/${user.uid}/instructions`));
        setSavedInstructions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (err) {
        console.error(err);
      }
    };
    fetchInstructions();
  }, [user]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl + Enter or Cmd + Enter to start processing
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (!isProcessing && inputText.trim()) {
          e.preventDefault();
          handleProcess();
        }
      }

      // Ctrl + S or Cmd + S to save
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        if (!isSaving && (inputText.trim() || outputText.trim())) {
          e.preventDefault();
          handleSaveProjectLesson(outputText || inputText);
        }
      }

      // Esc to exit Proofreading Mode
      if (e.key === 'Escape') {
        if (isProofreadingMode) {
          e.preventDefault();
          setIsProofreadingMode(false);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [inputText, outputText, isProcessing, isSaving, user, lessonTitle, projectId, currentLessonId, type, options, showPreview, isProofreadingMode]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleTranscriptionComplete = (text: string, audioFile?: File | Blob | null) => {
    setInputText(text);
    if (audioFile) {
      setLocalAudioBlob(audioFile);
      const name = audioFile instanceof File ? audioFile.name : 'audio_track.mp3';
      setLocalAudioName(name);
      saveLocalAudio('current_session_audio', audioFile, name).catch(() => {});
    }
    if (text) {
      // Keep state updated in current location and history state
      try {
        const stateCopy = { 
          ...(window.history.state || {}), 
          usr: { 
            text, 
            reuseText: text, 
            transcriptionResult: text, 
            projectId 
          } 
        };
        window.history.replaceState(stateCopy, '');
      } catch (e) {
        console.error("Failed to replaceState:", e);
      }
    }
    
    if (type === 'transcription') {
      // Save to sessionStorage as a highly reliable fallback for mobile browsers
      if (text) {
        sessionStorage.setItem('pending_transcription_text', text);
        if (projectId) {
          sessionStorage.setItem('pending_transcription_projectId', projectId);
        } else {
          sessionStorage.removeItem('pending_transcription_projectId');
        }
      }
      
      const navigationState = { 
        text, 
        reuseText: text, 
        transcriptionResult: text, 
        projectId 
      };
      
      navigate('/correct', { state: navigationState });
    }
  };

  const handleProcess = async () => {
    if (!inputText.trim()) {
      toast.error('يرجى إدخال نص لمعالجته');
      return;
    }

    setIsProcessing(true);
    if (!showPreview) setShowPreview(true);
    setMobileView('preview');
    setOutputText('');
    setActiveChunkStreamingText('');
    setRealProgressPercent(5);
    setProcessingStatus('جارٍ التحضير وتقسيم المستند إلى مقاطع لغوية ذكية...');

    try {
      // 1. Break down the full text into semantic units
      let chunkSegments = await chunkTextAsync(inputText, { targetWordCount: 600, maxWordCount: 900 });
      if (!chunkSegments || chunkSegments.length === 0) {
        chunkSegments = [{
          index: 0,
          text: inputText,
          wordCount: inputText.split(/\s+/).filter(Boolean).length,
          charCount: inputText.length,
          startOffset: 0,
          endOffset: inputText.length,
        }];
      }

      const now = Date.now();
      const docChunks: DocumentChunk[] = chunkSegments.map((c) => ({
        id: `${documentId}_chunk_${c.index}`,
        documentId,
        chunkIndex: c.index,
        sourceText: c.text,
        outputText: '',
        status: 'pending',
        progress: 0,
        wordCount: c.wordCount,
        charCount: c.charCount,
        updatedAt: now,
      }));

      setChunks(docChunks);
      setTotalChunksCount(docChunks.length);
      setCompletedChunksCount(0);

      // 2. Persist initial document in IndexedDB
      await createDocument({
        id: documentId,
        title: lessonTitle || 'مستند بدون عنوان',
        type,
        projectId,
        totalChunks: docChunks.length,
        completedChunks: 0,
        status: 'processing',
        wordCount: stats.words || inputText.split(/\s+/).length,
        charCount: inputText.length,
      });
      await saveChunksBatch(docChunks);

      // 3. Subscribe to real TaskEngine progress
      const unsubscribe = taskEngine.subscribe(documentId, (evt: TaskProgressEvent) => {
        setRealProgressPercent(evt.percent);
        setCompletedChunksCount(evt.completedChunks);
        setTotalChunksCount(evt.totalChunks);
        setProcessingStatus(evt.currentStatusText);
        setActiveChunkIndex(evt.currentChunkIndex);

        if (evt.activeChunkOutput) {
          setActiveChunkStreamingText(evt.activeChunkOutput);
        }

        // Synchronize chunk list in real-time for live preview rendering
        getChunks(documentId).then((allC) => {
          if (allC && allC.length > 0) setChunks(allC);
        });

        if (evt.status === 'completed') {
          // Task completed
          getDocumentText(documentId).then((finalText) => {
            setOutputText(finalText);
            setActiveChunkStreamingText('');
            getChunks(documentId).then((allC) => setChunks(allC));
          });
        }
      });

      // 4. Start chunked execution via TaskEngine
      await taskEngine.startProcessing(documentId, {
        ...options,
        templateId: selectedTemplateId,
      });

      unsubscribe();

      // 5. Retrieve combined result
      const finalCombinedText = await getDocumentText(documentId);
      setOutputText(finalCombinedText);
      const finalChunks = await getChunks(documentId);
      setChunks(finalChunks);
      
      // Auto-extract title from first header (only if concise, valid, and not an entire paragraph or whole text)
      const titleMatch = finalCombinedText.match(/^#\s+([^\n\r]+)/m);
      if (titleMatch && titleMatch[1]) {
        const cleanTitle = titleMatch[1].replace(/[#*_`]/g, '').trim();
        const isIntro = /^(الحمد لله|إن الحمد لله|أما بعد|بسم الله|السلام عليكم|أيها الإخوة|يقول الشيخ|قال المصنف|نبدأ اليوم|درسنا اليوم)/.test(cleanTitle);
        if (
          cleanTitle.length > 0 &&
          cleanTitle.length <= 80 &&
          cleanTitle.split(/\s+/).length <= 12 &&
          !isIntro &&
          !cleanTitle.includes('...') &&
          !cleanTitle.endsWith('.') &&
          cleanTitle.length < finalCombinedText.length * 0.3
        ) {
          setLessonTitle(cleanTitle);
        } else if (!lessonTitle || lessonTitle.length > 90) {
          setLessonTitle(projectId ? `الدرس ${new Date().toLocaleDateString('ar-EG')}` : 'مسودة بدون عنوان');
        }
      } else if (!lessonTitle || lessonTitle.length > 90) {
        setLessonTitle(projectId ? `الدرس ${new Date().toLocaleDateString('ar-EG')}` : 'مسودة بدون عنوان');
      }
      
      toast.success('اكتمل التنسيق بنجاح');

      if (projectId) {
        handleSaveProjectLesson(finalCombinedText);
      }
    } catch (error: any) {
      toast.error(error.message || 'حدث خطأ أثناء المعالجة');
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
    }
  };

  const handleVerifyScientificCitations = async () => {
    const textToVerify = outputText || inputText;
    if (!textToVerify || !textToVerify.trim()) {
      toast.warning('يرجى كتابة أو معالجة نص أولاً لبدء التوثيق العلمي.');
      return;
    }

    setIsVerifyingCitations(true);
    toast.loading('جارٍ تحليل النص والبحث المقيد في المكتبة الشاملة (shamela.ws)...', { id: 'cit-loading' });

    try {
      const results = await verifyScientificCitations(textToVerify);
      toast.dismiss('cit-loading');
      
      if (!results || results.length === 0) {
        toast.info('لم يتم العثور على مواضع تحتاج إلى توثيق جديد في هذا النص.');
        return;
      }

      setCitationsList(results);
      setShowCitationsReview(true);
      toast.success(`تم استخراج والتحقق من ${results.length} موضع علمي من المكتبة الشاملة والمصادر المعتمدة.`);
    } catch (err: any) {
      toast.dismiss('cit-loading');
      toast.error(err.message || 'حدث خطأ أثناء الاتصال بنظام التوثيق العلمي.');
    } finally {
      setIsVerifyingCitations(false);
    }
  };

  const handleApplyFootnotes = (updatedText: string, acceptedList: ScientificCitation[]) => {
    setOutputText(updatedText);
    setInputText(updatedText);
    sessionStorage.setItem('pending_corrected_text', updatedText);
    sessionStorage.setItem('pending_transcription_text', updatedText);
    toast.success(`تم إدراج ${acceptedList.length} حاشية موثقة في النص بنجاح.`);
  };

  const handleOpenManualSearch = (textOverride?: string) => {
    const textToSearch = textOverride || selectedSnippetForToolbar || '';
    setManualSearchSnippet(textToSearch);
    setShowManualCitationModal(true);
  };

  const handleApplyManualFootnote = (result: ManualCitationSearchResult, customFootnote?: string) => {
    const activeText = outputText || inputText;
    if (!activeText) return;

    // Calculate next footnote number
    const existingMatches = activeText.match(/\^\(\d+\)/g) || [];
    let maxNumber = 0;
    existingMatches.forEach((m: string) => {
      const num = parseInt(m.replace(/[^\d]/g, ''), 10);
      if (!isNaN(num) && num > maxNumber) maxNumber = num;
    });
    const nextFootnoteNumber = maxNumber + 1;
    const marker = `^(${nextFootnoteNumber})`;

    let modified = activeText;
    const targetSnippet = result.selectedText.trim();

    // Use a more robust replace that handles special regex characters in the snippet
    const escapedSnippet = targetSnippet.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const snippetRegex = new RegExp(escapedSnippet, 'g');

    if (modified.match(snippetRegex)) {
      modified = modified.replace(snippetRegex, `${targetSnippet}${marker}`);
    } else {
      // Fallback: try to find the first few words if exact match fails
      const firstWords = targetSnippet.split(/\s+/).slice(0, 4).join(' ');
      const escapedFirstWords = firstWords.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const firstWordsRegex = new RegExp(escapedFirstWords, 'g');
      
      if (firstWords && modified.match(firstWordsRegex)) {
        modified = modified.replace(firstWordsRegex, `${firstWords}${marker}`);
      } else {
        modified = `${modified} ${marker}`;
      }
    }

    const footnoteBody = customFootnote?.trim() || result.suggestedFootnote;
    let urlAppended = footnoteBody;
    if (result.sourceUrl && !footnoteBody.includes(result.sourceUrl)) {
      urlAppended += ` ([المصدر الأصلي](${result.sourceUrl}))`;
    }

    // Handle footnotes section
    const footnotesSectionHeader = '### 📚 الحواشي والتوثيق:';
    const cleanBaseText = modified.replace(new RegExp(`\n\n---\n\n${footnotesSectionHeader.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*$`, 'g'), '').trim();
    
    const footnotesMatch = activeText.match(new RegExp(`${footnotesSectionHeader.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\n([\\s\\S]*)$`));
    let newFootnotesBlock = '';

    if (footnotesMatch && footnotesMatch[1]) {
      const existingEntries = footnotesMatch[1].trim();
      newFootnotesBlock = `${existingEntries}\n\n^(${nextFootnoteNumber}): ${urlAppended}`;
    } else {
      newFootnotesBlock = `^(${nextFootnoteNumber}): ${urlAppended}`;
    }

    const finalResult = `${cleanBaseText}\n\n---\n\n${footnotesSectionHeader}\n${newFootnotesBlock}`;

    setOutputText(finalResult);
    setInputText(finalResult);
    sessionStorage.setItem('pending_corrected_text', finalResult);
    sessionStorage.setItem('pending_transcription_text', finalResult);
    toast.success('تمت إضافة الحاشية بنجاح.');
  };

  const handleSaveProjectLesson = async (textToSave: string) => {
    if (!user) return;
    setIsSaving(true);
    try {
      const title = lessonTitle.trim() || (projectId ? `الدرس ${new Date().toLocaleDateString('ar-EG')}` : 'مسودة بدون عنوان');
      const baseData = {
        title,
        content: textToSave, // Drafts page uses 'content' instead of 'transcription'
        transcription: textToSave,
        type,
        templateId: selectedTemplateId,
        status: 'completed',
        userId: user.uid,
        updatedAt: serverTimestamp()
      };
      
      let savedId = '';
      if (projectId) {
        if (currentLessonId) {
          await setDoc(doc(db, `users/${user.uid}/projects/${projectId}/lessons/${currentLessonId}`), baseData, { merge: true });
          savedId = currentLessonId;
          toast.success('تم التحديث في المشروع');
        } else {
          const fullData = { ...baseData, createdAt: serverTimestamp() };
          const docRef = await addDoc(collection(db, `users/${user.uid}/projects/${projectId}/lessons`), fullData);
          setCurrentLessonId(docRef.id);
          savedId = docRef.id;
          toast.success('تم الحفظ في المشروع');
        }
      } else {
        if (currentDraftId) {
          await setDoc(doc(db, `users/${user.uid}/drafts/${currentDraftId}`), baseData, { merge: true });
          savedId = currentDraftId;
          toast.success('تم تحديث المسودة');
        } else {
          const fullData = { ...baseData, createdAt: serverTimestamp() };
          const docRef = await addDoc(collection(db, `users/${user.uid}/drafts`), fullData);
          setCurrentDraftId(docRef.id);
          savedId = docRef.id;
          toast.success('تم الحفظ كمسودة');
        }
      }

      lastSavedTextRef.current = textToSave;
      lastSavedTitleRef.current = lessonTitle;

      // Replace browser history state to preserve the newly acquired document/draft ID across refreshes
      try {
        const stateCopy = { 
          ...(window.history.state || {}), 
          usr: { 
            ...(window.history.state?.usr || {}),
            lessonId: projectId ? savedId : undefined,
            draftId: !projectId ? savedId : undefined,
            title: lessonTitle,
            text: textToSave,
            reuseText: textToSave,
            templateId: selectedTemplateId
          } 
        };
        window.history.replaceState(stateCopy, '');
      } catch (e) {
        console.error(e);
      }
      
      // Clear storage safe drafts now that the cloud contains the durable record
      sessionStorage.removeItem('pending_transcription_text');
      sessionStorage.removeItem('pending_corrected_text');
      sessionStorage.removeItem('pending_transcription_title');
      sessionStorage.removeItem('pending_transcription_projectId');
    } catch (err) {
      const errorPath = projectId ? `users/${user.uid}/projects/${projectId}/lessons` : `users/${user.uid}/drafts`;
      handleFirestoreError(err, OperationType.CREATE, errorPath);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveInstruction = async () => {
    if (!user || !instructionName.trim()) return;
    try {
      const docRef = await addDoc(collection(db, `users/${user.uid}/instructions`), {
        name: instructionName,
        options,
        createdAt: serverTimestamp()
      });
      setSavedInstructions([...savedInstructions, { id: docRef.id, name: instructionName, options }]);
      setInstructionName('');
      toast.success('تم حفظ التعليمات');
    } catch (err) {
      console.error(err);
      toast.error('حدث خطأ');
    }
  };

  const handleDeleteInstruction = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    try {
      await deleteDoc(doc(db, `users/${user.uid}/instructions/${id}`));
      setSavedInstructions(savedInstructions.filter(inst => inst.id !== id));
      toast.success('تم حذف القالب');
    } catch (err) {
      console.error(err);
      toast.error('حدث خطأ أثناء الحذف');
    }
  };

  const applyInstruction = (inst: any) => {
    setOptions(inst.options);
    toast.success(`تم تطبيق: ${inst.name}`);
  };

  const renderInlineFootnotes = (content: string) => {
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
  };

  const handleCopy = () => {
    if (!outputText) return;
    navigator.clipboard.writeText(outputText);
    toast.success('تم نسخ النص');
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto h-full flex flex-col pt-2 pb-28 lg:pb-6">
      {/* Top Header - Single Unified Line */}
      <header className="flex items-center justify-between gap-3 mb-1">
        {/* Right Section (in RTL): Back button + Title input + Autosave/project tag + More menu */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* Back button */}
          <button
            onClick={() => navigate(-1)}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
            title="رجوع للخلف"
            aria-label="رجوع"
          >
            <ArrowRight className="w-5 h-5 text-stone-300" />
          </button>

          {/* Title with status indicators */}
          <div className="flex-1 min-w-0 flex items-center gap-2 bg-black/30 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/10 focus-within:border-emerald-500/40 focus-within:ring-1 focus-within:ring-emerald-500/30 transition-all">
            <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
            <input
              type="text"
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder={projectId ? "عنوان الدرس..." : "عنوان المسودة..."}
              className="bg-transparent border-none text-white font-black outline-none placeholder:text-stone-500 text-xs sm:text-sm font-sans w-full truncate"
            />
            {/* Auto-save & project indicator */}
            <div className="shrink-0 flex items-center gap-1.5 pl-1">
              {isAutosaving ? (
                <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span className="hidden sm:inline">جارٍ الحفظ...</span>
                </span>
              ) : (
                <span
                  className="flex items-center gap-1 text-[10px] text-stone-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10 select-none"
                  title={projectId ? "يتم الحفظ تلقائياً في المشروع" : "مسودة حرة - يتم الحفظ تلقائياً"}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
                  <span className="hidden sm:inline">{projectId ? 'المشروع' : 'محفوظ'}</span>
                </span>
              )}
            </div>
          </div>

          {/* More Menu (⋯ المزيد) */}
          <div className="relative shrink-0" ref={moreMenuRef}>
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95"
              title="المزيد من الخيارات"
              aria-label="المزيد من الخيارات"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            <AnimatePresence>
              {showMoreMenu && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 5 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 5 }}
                  className="absolute left-0 top-full mt-2 w-56 bg-neutral-950/95 backdrop-blur-xl border border-white/15 rounded-2xl p-1.5 shadow-[0_15px_40px_rgba(0,0,0,0.8)] z-50 text-right space-y-1"
                  dir="rtl"
                >
                  <button
                    onClick={() => {
                      setIsProofreadingMode(true);
                      setShowMoreMenu(false);
                    }}
                    className="w-full px-3 py-2 text-xs font-bold text-amber-300 hover:text-white hover:bg-amber-500/15 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Headphones className="w-4 h-4 text-amber-400" />
                    <span>وضع التدقيق والمراجعة مع الصوت</span>
                    {localAudioBlob && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-auto" />}
                  </button>
                  <button
                    onClick={() => {
                      setShowPreview(!showPreview);
                      setShowMoreMenu(false);
                    }}
                    className="w-full px-3 py-2 text-xs font-bold text-stone-300 hover:text-white hover:bg-white/10 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                  >
                    {showPreview ? <SidebarClose className="w-4 h-4 text-stone-400" /> : <SidebarOpen className="w-4 h-4 text-stone-400" />}
                    <span>{showPreview ? 'إخفاء عمود المعاينة' : 'إظهار عمود المعاينة'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowOptions(true);
                      setShowMoreMenu(false);
                    }}
                    className="w-full px-3 py-2 text-xs font-bold text-stone-300 hover:text-white hover:bg-white/10 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
                    <span>تخصيص التنسيق والقالب</span>
                  </button>
                  <div className="border-t border-white/10 my-1" />
                  <button
                    onClick={() => {
                      handleSaveProjectLesson(outputText || inputText);
                      setShowMoreMenu(false);
                    }}
                    disabled={isSaving || (!inputText && !outputText)}
                    className="w-full px-3 py-2 text-xs font-bold text-stone-300 hover:text-emerald-400 hover:bg-white/10 rounded-xl flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-emerald-400" /> : <Save className="w-4 h-4 text-emerald-400" />}
                    <span>حفظ {projectId ? 'في المشروع' : 'كمسودة'}</span>
                  </button>
                  <button
                    onClick={() => {
                      handleCopy();
                      setShowMoreMenu(false);
                    }}
                    disabled={!outputText}
                    className="w-full px-3 py-2 text-xs font-bold text-stone-300 hover:text-white hover:bg-white/10 rounded-xl flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40"
                  >
                    <Copy className="w-4 h-4 text-stone-400" />
                    <span>نسخ النص المنسق</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowExportModal(true);
                      setShowMoreMenu(false);
                    }}
                    disabled={!outputText}
                    className="w-full px-3 py-2 text-xs font-bold text-stone-300 hover:text-white hover:bg-white/10 rounded-xl flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40"
                  >
                    <Download className="w-4 h-4 text-stone-400" />
                    <span>تصدير المستند</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Desktop Only Toolbar (lg:flex) */}
        {(type === 'correction' || inputText) && (
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            {/* Template Selector Segmented Control on Desktop */}
            <div 
              id="template-segmented-control"
              className={`p-1 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 flex items-center gap-1 transition-all ${
                isProcessing ? 'opacity-50 pointer-events-none cursor-not-allowed' : ''
              }`}
              role="radiogroup"
              aria-label="قوالب التنسيق والهوية الطباعية"
            >
              {TEMPLATE_SEGMENTS.map((seg) => {
                const isSelected = selectedTemplateId === seg.id;
                const IconComponent = seg.icon;
                const tmpl = getTemplateById(seg.id);
                return (
                  <button
                    key={seg.id}
                    id={`template-seg-${seg.id}`}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isProcessing}
                    onClick={() => handleSelectTemplate(seg.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap ${
                      isSelected
                        ? 'bg-gradient-to-r from-emerald-500/25 to-teal-500/25 text-emerald-300 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                        : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
                    } ${isProcessing ? 'cursor-not-allowed' : ''}`}
                    title={`${tmpl.name} (${tmpl.badge}) - ${tmpl.description}`}
                  >
                    <IconComponent className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-400' : 'text-stone-400'}`} />
                    <span>{seg.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Audio Proofreader Button */}
            <button
              onClick={() => setIsProofreadingMode(true)}
              className="px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:text-amber-200 cursor-pointer shadow-xs"
              title="فتح شاشة التدقيق الصوتي المباشر وتظليل النص المتزامن"
            >
              <Headphones className="w-4 h-4 text-amber-400" />
              <span>تدقيق صوتي</span>
              {localAudioBlob && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
            </button>

            {/* Scientific Citation & Shamela Grounding Button */}
            <button
              onClick={handleVerifyScientificCitations}
              disabled={isVerifyingCitations || (!inputText.trim() && !outputText.trim())}
              className="px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/50 hover:text-emerald-200 cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
              title="فحص وتوثيق الأحاديث والأقوال والمسائل عبر المكتبة الشاملة (shamela.ws)"
            >
              {isVerifyingCitations ? (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              ) : (
                <Library className="w-4 h-4 text-emerald-400" />
              )}
              <span>توثيق الشاملة</span>
              <span className="hidden xl:inline text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                shamela.ws
              </span>
            </button>

            {/* Options button (opens bottom sheet) */}
            <button
              onClick={() => setShowOptions(true)}
              className="px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold border border-white/10 bg-white/5 text-stone-200 hover:bg-white/10 hover:text-white cursor-pointer"
              title="تخصيص الخيارات المتقدمة"
            >
              <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
              <span>خيارات</span>
            </button>

            {/* Dynamic Action Button on Desktop */}
            <button
              id="start-formatting-button"
              onClick={handleProcess}
              disabled={isProcessing || !inputText.trim()}
              className="px-5 py-2 bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-[0_0_15px_rgba(20,184,166,0.3)] cursor-pointer active:scale-95 text-xs whitespace-nowrap"
              title={`${activeTemplate.actionButtonText} (Ctrl + Enter)`}
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{isProcessing ? 'جارٍ التنسيق...' : activeTemplate.actionButtonText}</span>
              <kbd className="hidden xl:inline-flex items-center gap-0.5 text-[9px] bg-white/10 px-1.5 py-0.5 rounded font-mono text-stone-300 select-none border border-white/10">
                Ctrl + Enter
              </kbd>
            </button>
          </div>
        )}
      </header>

      {type === 'transcription' && !inputText && (
        <SpeechToText onTranscriptionComplete={handleTranscriptionComplete} />
      )}

      {(type === 'correction' || inputText) && (
        <>
          {/* Mobile Segmented Control (< lg) */}
          <div 
            id="mobile-segmented-control"
            className="lg:hidden flex bg-black/60 backdrop-blur-2xl rounded-2xl p-1.5 mb-2 border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.4)]"
            role="tablist"
            aria-label="تبديل العرض بين النص والمعاينة"
          >
            <button
              id="mobile-tab-editor"
              type="button"
              role="tab"
              aria-selected={mobileView === 'editor'}
              onClick={() => setMobileView('editor')}
              className={`flex-1 py-2.5 px-3 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 min-h-[44px] ${
                mobileView === 'editor'
                  ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <Edit3 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>النص المصدر</span>
              {inputText.trim() && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-stone-300 font-mono font-normal">
                  {inputText.trim().split(/\s+/).length} كلمة
                </span>
              )}
            </button>
            <button
              id="mobile-tab-preview"
              type="button"
              role="tab"
              aria-selected={mobileView === 'preview'}
              onClick={() => setMobileView('preview')}
              className={`flex-1 py-2.5 px-3 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 min-h-[44px] ${
                mobileView === 'preview'
                  ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>المعاينة الحية</span>
              {outputText ? (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)] shrink-0" />
              ) : (
                <span className="text-[10px] text-stone-500 font-normal">(خام)</span>
              )}
            </button>
          </div>

          <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 flex-1 min-h-[500px]">
            {/* Main Editor (visible on mobile if mobileView === 'editor', always visible on lg) */}
            <div className={`flex flex-col bg-black/45 backdrop-blur-[25px] rounded-3xl border border-white/10 overflow-hidden shadow-[inset_0_1px_2px_rgba(255,255,255,0.05),0_10px_35px_rgba(0,0,0,0.4)] transition-all duration-300 ${
              mobileView === 'editor' ? 'flex flex-1' : 'hidden lg:flex lg:flex-1'
            }`}>
              <div className="flex justify-between items-center px-4 sm:px-5 py-3 border-b border-white/10 bg-white/5">
                <div className="flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs sm:text-sm font-black text-stone-200">النص المصدر</span>
                  {isProofreadingMode && (
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      متزامن مع المحرر التفاعلي
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {/* Manual Citation / Takhreej Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenManualSearch(selectedSnippetForToolbar || inputText.slice(0, 100))}
                    className="p-1.5 rounded-lg transition-all flex items-center gap-1.5 text-xs font-bold border border-emerald-500/30 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/40 hover:text-emerald-200 cursor-pointer shadow-xs"
                    title="تحديد نص والبحث عن مصدره أو تخريجه في المكتبة الشاملة"
                  >
                    <Search className="w-3.5 h-3.5 text-emerald-400" />
                    <span>بحث عن مصدر / تخريج</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsProofreadingMode(!isProofreadingMode)}
                    className={`p-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-bold border cursor-pointer ${
                      isProofreadingMode
                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                        : 'bg-white/5 border-white/10 text-stone-300 hover:text-white hover:bg-white/10'
                    }`}
                    title={isProofreadingMode ? 'إغلاق لوحة التدقيق الصوتي' : 'فتح لوحة التدقيق والمحرر الصوتي التفاعلي'}
                  >
                    <Headphones className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isProofreadingMode ? 'إغلاق التدقيق' : 'تدقيق صوتي متزامن'}</span>
                  </button>
                  {(type === 'correction' || inputText) && (
                    <button
                      onClick={() => setShowOptions(true)}
                      className="p-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-bold text-stone-400 hover:text-white hover:bg-white/5 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
                      <span>خيارات التنسيق</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Floating Selection Tool for Manual Takhreej */}
              {selectedSnippetForToolbar && (
                <div className="bg-gradient-to-l from-emerald-950/90 via-stone-900/95 to-black/90 px-4 py-2 border-b border-emerald-500/30 flex items-center justify-between gap-3 text-xs animate-fade-in shadow-md">
                  <div className="flex items-center gap-2 overflow-hidden flex-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span className="text-stone-300 font-bold shrink-0">النص المحدد:</span>
                    <span className="text-emerald-200 font-serif truncate font-bold">
                      «{selectedSnippetForToolbar}»
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenManualSearch(selectedSnippetForToolbar)}
                      className="py-1 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Search className="w-3.5 h-3.5 text-white" />
                      <span>بحث عن المصدر وتخريجه</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedSnippetForToolbar('')}
                      className="p-1 text-stone-400 hover:text-white rounded cursor-pointer"
                      title="إلغاء التحديد"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onSelect={(e) => {
                  const s = e.currentTarget.value.substring(e.currentTarget.selectionStart, e.currentTarget.selectionEnd).trim();
                  if (s.length > 2) {
                    setSelectedSnippetForToolbar(s);
                  }
                }}
                onKeyUp={(e) => {
                  const target = e.currentTarget;
                  const s = target.value.substring(target.selectionStart, target.selectionEnd).trim();
                  if (s.length > 2) {
                    setSelectedSnippetForToolbar(s);
                  }
                }}
                onMouseUp={(e) => {
                  const target = e.currentTarget;
                  const s = target.value.substring(target.selectionStart, target.selectionEnd).trim();
                  if (s.length > 2) {
                    setSelectedSnippetForToolbar(s);
                  }
                }}
                placeholder="الصق تفريغك أو نصك هنا..."
                className="flex-1 w-full p-4 sm:p-6 resize-none focus:outline-none bg-transparent leading-relaxed text-white placeholder:text-stone-500 outline-none min-h-[300px]"
                dir="auto"
              />

              {/* Helper shortcuts & word count */}
              <div className="border-t border-white/10 px-4 sm:px-5 py-3 bg-black/20 flex flex-wrap items-center justify-between text-xs text-stone-400 font-bold gap-2">
                <div className="flex gap-3 sm:gap-4 items-center flex-wrap">
                  <span>الحروف: {inputText.length}</span>
                  <span>الكلمات: {inputText.trim() ? inputText.trim().split(/\s+/).length : 0}</span>
                  {user && (
                    <span className="flex items-center gap-1.5 mr-2 sm:mr-4 border-r border-white/10 pr-2 sm:pr-4">
                      {isAutosaving ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                          <span className="text-emerald-400 font-serif">جارٍ الحفظ...</span>
                        </>
                      ) : (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                          <span className="text-stone-400 font-serif">تم الحفظ</span>
                        </>
                      )}
                    </span>
                  )}
                </div>
                <div className="hidden sm:flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 bg-white/10 text-stone-300 rounded text-[10px] font-mono select-none">Ctrl</span>
                    <span>+</span>
                    <span className="px-1.5 py-0.5 bg-white/10 text-stone-300 rounded text-[10px] font-mono select-none">Enter</span>
                    <span className="text-stone-400">للتنسيق</span>
                  </span>
                  <span className="text-white/10">|</span>
                  <span className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 bg-white/10 text-stone-300 rounded text-[10px] font-mono select-none">Ctrl</span>
                    <span>+</span>
                    <span className="px-1.5 py-0.5 bg-white/10 text-stone-300 rounded text-[10px] font-mono select-none">S</span>
                    <span className="text-stone-400">للحفظ</span>
                  </span>
                </div>
              </div>
            </div>

          {/* Live Preview / Output (visible on mobile if mobileView === 'preview', always visible on lg) */}
          {showPreview && (
            <div 
              className={`flex flex-col bg-black/45 backdrop-blur-[25px] rounded-3xl border border-white/10 overflow-hidden shadow-[inset_0_1px_2px_rgba(255,255,255,0.05),0_10px_35px_rgba(0,0,0,0.4)] transition-all duration-300 ${
                mobileView === 'preview' ? 'flex flex-1' : 'hidden lg:flex lg:flex-1'
              }`}
            >
              {/* Document Title Input */}
              <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-white/5 flex items-center">
                <input 
                  type="text" 
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  placeholder="عنوان المستند..."
                  className="w-full bg-transparent border-none text-lg font-bold text-white focus:outline-none focus:ring-0 placeholder:text-stone-500"
                  dir="auto"
                />
              </div>

              {/* Clean Preview Header with View Modes and Direct Actions */}
              <div className="flex justify-between items-center px-4 sm:px-5 py-3 border-b border-white/10 bg-white/5 gap-2">
                <div className="flex items-center gap-1.5">
                  <button 
                    onClick={() => setPreviewStyle('book')} 
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      previewStyle === 'book' 
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm' 
                        : 'text-stone-400 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                    title="عرض المستند المنسق وفق الهوية الطباعية"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                    <span>المستند المنسق</span>
                  </button>
                  <button 
                    onClick={() => setPreviewStyle('diff')} 
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      previewStyle === 'diff' 
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm' 
                        : 'text-stone-400 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                    title="مقارنة الفروق بين النص الأصلي والمنسق"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                    <span>مقارنة الفروق</span>
                  </button>
                  <button 
                    onClick={() => setPreviewStyle('markdown')} 
                    className={`hidden sm:flex px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer items-center gap-1.5 ${
                      previewStyle === 'markdown' 
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm' 
                        : 'text-stone-400 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                    title="عرض كود ماركداون خام"
                  >
                    <FileText className="w-3.5 h-3.5 text-stone-400" />
                    <span>نص خام</span>
                  </button>
                </div>

                {/* Quick Action Icons */}
                <div className="flex items-center gap-1 text-stone-400">
                  {previewStyle === 'diff' && (
                    <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-lg border border-white/10 mr-1">
                      <button 
                        onClick={() => setDiffMode('side')} 
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                          diffMode === 'side' ? 'bg-white/15 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                        }`}
                      >
                        جانبان
                      </button>
                      <button 
                        onClick={() => setDiffMode('inline')} 
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                          diffMode === 'inline' ? 'bg-white/15 text-white shadow-xs' : 'text-stone-400 hover:text-white'
                        }`}
                      >
                        مدمج
                      </button>
                    </div>
                  )}

                  <button 
                    onClick={handleCopy} 
                    disabled={!outputText} 
                    className="p-1.5 hover:text-white hover:bg-white/10 rounded-lg transition-colors disabled:opacity-30 cursor-pointer" 
                    title="نسخ إلى الحافظة"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleSaveProjectLesson(outputText || inputText)} 
                    disabled={isSaving || (!inputText && !outputText)} 
                    className="p-1.5 hover:text-emerald-400 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-30 cursor-pointer" 
                    title="حفظ المسودة (Ctrl + S)"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-emerald-400" /> : <Save className="w-4 h-4" />}
                  </button>
                  <button 
                    onClick={() => setShowExportModal(true)} 
                    disabled={!outputText} 
                    className="p-1.5 hover:text-white hover:bg-white/10 rounded-lg transition-colors disabled:opacity-30 cursor-pointer text-emerald-400" 
                    title="تصدير المستند (PDF / Word / صور)"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              {/* Presets Bar */}
              {previewStyle === 'book' && (
                <div className="px-4 py-2 border-b border-white/10 bg-black/30 flex items-center gap-2 overflow-x-auto scrollbar-none text-xs" dir="rtl">
                  <span className="text-stone-400 font-bold whitespace-nowrap">قالب العرض:</span>
                  <button
                    onClick={() => handlePresetChange('classic-book')}
                    className={`px-3 py-1 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                      docPreset === 'classic-book'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-xs'
                        : 'text-stone-400 hover:text-white bg-white/5 border border-transparent'
                    }`}
                  >
                    <span>📖 صفحة كتاب كلاسيكي</span>
                  </button>
                  <button
                    onClick={() => handlePresetChange('academic-paper')}
                    className={`px-3 py-1 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                      docPreset === 'academic-paper'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-xs'
                        : 'text-stone-400 hover:text-white bg-white/5 border border-transparent'
                    }`}
                  >
                    <span>🔬 مقال علمي محكم</span>
                  </button>
                  <button
                    onClick={() => handlePresetChange('study-notes')}
                    className={`px-3 py-1 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                      docPreset === 'study-notes'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                        : 'text-stone-400 hover:text-white bg-white/5 border border-transparent'
                    }`}
                  >
                    <span>📚 مذكرة دراسية</span>
                  </button>
                  <button
                    onClick={() => handlePresetChange('standard')}
                    className={`px-3 py-1 rounded-lg font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                      docPreset === 'standard'
                        ? 'bg-white/20 text-white border border-white/40 shadow-xs'
                        : 'text-stone-400 hover:text-white bg-white/5 border border-transparent'
                    }`}
                  >
                    <span>⚡ قياسي افتراضي</span>
                  </button>
                </div>
              )}

              <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-transparent custom-scrollbar relative" dir="auto">
                {/* Realtime visual progress tracker for audio and document chunks */}
                {isProcessing && (
                  <div className="absolute inset-0 bg-[#020e0c]/95 backdrop-blur-md z-20 flex flex-col p-4 sm:p-6 md:p-8 overflow-y-auto animate-fade-in border-t border-white/10" dir="rtl">
                    <div className="max-w-3xl mx-auto w-full space-y-6 my-auto py-2">
                      {/* Top Main Status Banner */}
                      <div className="bg-black/60 border border-emerald-500/30 rounded-3xl p-5 md:p-6 shadow-[0_10px_30px_rgba(0,0,0,0.5)] relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
                        
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(16,185,129,0.25)]">
                              <Sparkles className="w-6 h-6 text-emerald-400 animate-pulse" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-base sm:text-lg font-black text-white font-serif">
                                  {type === 'transcription' ? 'جاري معالجة وتفريغ الأجزاء الصوتية' : 'جاري معالجة وصياغة مقاطع المستند'}
                                </h3>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse">
                                  مباشر
                                </span>
                              </div>
                              <p className="text-xs text-emerald-300/90 font-medium mt-0.5 min-h-[18px]">
                                {processingStatus || 'جارٍ التحضير اللغوي...'}
                              </p>
                            </div>
                          </div>

                          <button
                            onClick={async () => {
                              await taskEngine.cancelProcessing(documentId);
                              setIsProcessing(false);
                              setProcessingStatus('تم إلغاء المعالجة بواسطة المستخدم');
                              toast.info('تم إلغاء المعالجة الجارية');
                            }}
                            className="px-3.5 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold active:scale-95 shrink-0 self-end sm:self-auto"
                            title="إلغاء العملية الحالية"
                          >
                            <X className="w-4 h-4 text-rose-400" />
                            <span>إلغاء العملية</span>
                          </button>
                        </div>

                        {/* Overall Progress Bar */}
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-xs font-bold text-stone-300 font-sans">
                            <span className="flex items-center gap-1.5">
                              <Activity className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                              <span>إجمالي التقدم: <strong className="text-white font-mono">{Math.round(realProgressPercent)}%</strong></span>
                            </span>
                            <span className="text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-lg text-[11px]">
                              مكتمل {completedChunksCount} من أصل {totalChunksCount} مقاطع
                            </span>
                          </div>

                          <div className="w-full bg-white/10 h-3 rounded-full overflow-hidden border border-white/5 relative">
                            <motion.div 
                              className="h-full bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-300 rounded-full shadow-[0_0_12px_rgba(16,185,129,0.8)]"
                              style={{ width: `${Math.max(4, Math.min(100, realProgressPercent))}%` }}
                              transition={{ duration: 0.3, ease: 'easeOut' }}
                            />
                          </div>

                          {/* Time & Speed metadata */}
                          <div className="flex items-center justify-between text-[11px] text-stone-400 font-sans pt-1">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-stone-500" />
                              <span>الوقت المنقضي: <strong className="text-stone-200 font-mono">{elapsedSeconds} ثانية</strong></span>
                            </span>
                            {estimatedSeconds > 0 && (
                              <span className="flex items-center gap-1">
                                <span>المتبقي التقديري: <strong className="text-emerald-300 font-mono">{estimatedSeconds} ثانية</strong></span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Individual Chunks Visual Progress Tracker */}
                      <div className="bg-black/50 border border-white/10 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-stone-300 border-b border-white/10 pb-3">
                          <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-emerald-400" />
                            <span className="text-sm font-black text-white font-serif">حالة الأجزاء والمقاطع ({chunks.length || totalChunksCount})</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-sans">
                            <span className="flex items-center gap-1 text-emerald-400">
                              <span className="w-2 h-2 rounded-full bg-emerald-400" />
                              {completedChunksCount} مكتمل
                            </span>
                            <span className="flex items-center gap-1 text-teal-300">
                              <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping" />
                              {isProcessing ? 1 : 0} قيد التنسيق
                            </span>
                            <span className="flex items-center gap-1 text-stone-400">
                              <span className="w-2 h-2 rounded-full bg-stone-500" />
                              {Math.max(0, totalChunksCount - completedChunksCount - (isProcessing ? 1 : 0))} معلق
                            </span>
                          </div>
                        </div>

                        {/* Chunks List */}
                        <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
                          {chunks.map((chk, idx) => {
                            const isActive = idx === activeChunkIndex && isProcessing;
                            const isCompleted = chk.status === 'completed';
                            const isFailed = chk.status === 'failed';
                            const isPending = !isCompleted && !isActive && !isFailed;
                            const isExpanded = expandedChunkId === chk.id;

                            return (
                              <motion.div
                                key={chk.id || idx}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2, delay: idx * 0.04 }}
                                className={`p-3.5 rounded-2xl border transition-all text-right font-sans ${
                                  isActive
                                    ? 'bg-gradient-to-r from-teal-950/40 via-emerald-950/30 to-black/60 border-emerald-500/60 shadow-[0_0_20px_rgba(16,185,129,0.2)] ring-1 ring-emerald-500/30'
                                    : isCompleted
                                    ? 'bg-emerald-950/20 border-emerald-500/25 text-stone-200 hover:bg-emerald-950/30'
                                    : isFailed
                                    ? 'bg-rose-950/20 border-rose-500/30 text-rose-200'
                                    : 'bg-white/5 border-white/5 text-stone-400 hover:bg-white/[0.07]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                                      isCompleted
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                        : isActive
                                        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 animate-pulse'
                                        : isFailed
                                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                        : 'bg-white/10 text-stone-400 border border-white/10'
                                    }`}>
                                      {idx + 1}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-bold text-xs text-white truncate font-serif">
                                          المقطع الرقمي #{idx + 1}
                                        </span>

                                        {/* Status Badge */}
                                        {isCompleted && (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                            <span>مكتمل</span>
                                          </span>
                                        )}

                                        {isActive && (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-200 bg-teal-500/20 border border-teal-500/40 px-2 py-0.5 rounded-full shadow-[0_0_8px_rgba(20,184,166,0.4)]">
                                            <Loader2 className="w-3 h-3 animate-spin text-teal-300" />
                                            <span>جارٍ التنسيق والتشكيل...</span>
                                          </span>
                                        )}

                                        {isPending && (
                                          <span className="inline-flex items-center gap-1 text-[10px] text-stone-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
                                            <Clock className="w-3 h-3 text-stone-500" />
                                            <span>في الانتظار</span>
                                          </span>
                                        )}

                                        {isFailed && (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300 bg-rose-500/20 border border-rose-500/30 px-2 py-0.5 rounded-full">
                                            <AlertCircle className="w-3 h-3 text-rose-400" />
                                            <span>فشلت المعالجة</span>
                                          </span>
                                        )}
                                      </div>

                                      {/* Snippet / Word count info */}
                                      <p className="text-[11px] text-stone-400 font-mono mt-0.5 truncate">
                                        {chk.wordCount ? `${chk.wordCount} كلمة` : ''} 
                                        {chk.charCount ? ` • ${chk.charCount} حرف` : ''}
                                        {chk.sourceText ? ` • "${chk.sourceText.slice(0, 45).trim()}..."` : ''}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Toggle Expansion Button */}
                                  <button
                                    onClick={() => setExpandedChunkId(isExpanded ? null : chk.id)}
                                    className="p-1.5 hover:bg-white/10 rounded-lg text-stone-400 hover:text-white transition-colors text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                                    title={isExpanded ? "إخفاء التفاصيل" : "عرض التفاصيل والمعاينة"}
                                  >
                                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </button>
                                </div>

                                {/* Active Chunk Live Progress Bar */}
                                {isActive && (
                                  <div className="mt-2.5 space-y-1.5">
                                    <div className="w-full bg-black/50 h-1.5 rounded-full overflow-hidden border border-emerald-500/20">
                                      <motion.div
                                        className="h-full bg-gradient-to-r from-teal-400 to-emerald-300"
                                        initial={{ width: '10%' }}
                                        animate={{ width: '95%' }}
                                        transition={{ duration: 8, ease: 'linear', repeat: Infinity, repeatType: 'reverse' }}
                                      />
                                    </div>

                                    {/* Live Streaming Text Output Window */}
                                    {activeChunkStreamingText && (
                                      <div className="mt-2 p-2.5 bg-black/60 rounded-xl border border-teal-500/30 text-xs font-serif text-teal-200 max-h-24 overflow-y-auto leading-relaxed relative">
                                        <span className="text-[10px] font-mono text-emerald-400/80 block mb-1">
                                          ⚡ البث المباشر للمخرج المنسق:
                                        </span>
                                        <span>{activeChunkStreamingText}</span>
                                        <span className="inline-block w-1.5 h-3 bg-emerald-400 animate-pulse mr-1 align-middle" />
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Expanded Chunk Details Panel */}
                                <AnimatePresence>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      className="mt-3 pt-3 border-t border-white/10 space-y-2 text-xs font-serif overflow-hidden"
                                    >
                                      {chk.sourceText && (
                                        <div className="bg-black/40 p-2.5 rounded-xl border border-white/5 space-y-1">
                                          <span className="text-[10px] text-stone-400 font-sans font-bold block">
                                            📄 النص الأصلي للمقطع:
                                          </span>
                                          <p className="text-stone-300 leading-relaxed max-h-28 overflow-y-auto custom-scrollbar">
                                            {chk.sourceText}
                                          </p>
                                        </div>
                                      )}

                                      {(chk.outputText || (isActive && activeChunkStreamingText)) && (
                                        <div className="bg-emerald-950/30 p-2.5 rounded-xl border border-emerald-500/20 space-y-1">
                                          <span className="text-[10px] text-emerald-400 font-sans font-bold block">
                                            ✨ النص المنسق والمخرج:
                                          </span>
                                          <p className="text-emerald-100 leading-relaxed max-h-36 overflow-y-auto custom-scrollbar">
                                            {chk.outputText || activeChunkStreamingText}
                                          </p>
                                        </div>
                                      )}
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {outputText || isProcessing || chunks.length > 0 ? (
                  previewStyle === 'book' ? (
                    <VirtualizedDocumentViewer
                      chunks={chunks.length > 0 ? chunks : [{
                        id: 'temp_0',
                        documentId: 'temp',
                        chunkIndex: 0,
                        sourceText: inputText,
                        outputText: outputText || (isProcessing ? activeChunkStreamingText : inputText),
                        status: isProcessing ? 'processing' : 'completed',
                        progress: isProcessing ? 50 : 100,
                        wordCount: inputText.split(/\s+/).length,
                        charCount: inputText.length,
                        updatedAt: Date.now(),
                      }]}
                      activeChunkIndex={isProcessing ? activeChunkIndex : undefined}
                      activeChunkStreamingText={isProcessing ? activeChunkStreamingText : undefined}
                      template={activeTemplate}
                      options={options}
                      title={lessonTitle}
                      onExportRequested={() => setShowExportModal(true)}
                      docPreset={docPreset}
                    />
                  ) : previewStyle === 'diff' ? (
                    <VirtualizedDiffViewer
                      oldText={inputText}
                      newText={outputText || (isProcessing ? activeChunkStreamingText : inputText)}
                      diffMode={diffMode}
                    />
                  ) : (
                    <motion.article 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="prose prose-invert prose-emerald prose-headings:font-serif prose-h1:text-2xl prose-h2:text-xl prose-p:leading-relaxed max-w-none text-slate-200 text-right"
                      dir="auto"
                    >
                      <div className="markdown-body">
                        <ReactMarkdown>{outputText || (isProcessing ? activeChunkStreamingText : inputText)}</ReactMarkdown>
                      </div>

                      {/* Non-commercial usage reminder footer */}
                      {(outputText || inputText) && (
                        <div className="mt-8 pt-4 border-t border-white/10 flex items-center gap-2.5 text-xs text-amber-200/90 bg-amber-950/20 px-4 py-2.5 rounded-xl border border-amber-500/20 select-none">
                          <span className="text-sm">⚖️</span>
                          <p className="leading-normal font-sans">
                            <strong className="text-amber-300 font-bold">تنبيه حقوق الاستخدام:</strong> لا نُجيز استخدام هذه المواد والتفريغات لأغراض التجارة أو البيع أو الكسب المادي، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله.
                          </p>
                        </div>
                      )}
                    </motion.article>
                  )
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-stone-500 opacity-60 py-20 animate-pulse">
                    <Sparkles className="w-12 h-12 mb-4 text-emerald-500/40" />
                    <p className="font-bold text-sm text-stone-400">النتيجة الاحترافية ستظهر هنا أثناء المعالجة</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
          </>
      )}

      {showExportModal && (
        <ExportModal
          text={outputText}
          originalText={inputText}
          templateId={selectedTemplateId}
          title={lessonTitle}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showCitationsReview && citationsList && (
        <ScientificCitationReview
          citations={citationsList}
          originalText={outputText || inputText}
          onApplyFootnotes={handleApplyFootnotes}
          onClose={() => setShowCitationsReview(false)}
        />
      )}

      {showManualCitationModal && (
        <ManualCitationModal
          isOpen={showManualCitationModal}
          selectedText={manualSearchSnippet}
          onClose={() => setShowManualCitationModal(false)}
          onApplyFootnote={handleApplyManualFootnote}
        />
      )}

      {/* Mobile Sticky Floating Action Bar (lg:hidden) */}
      {(type === 'correction' || inputText) && (
        <div 
          id="mobile-sticky-action-bar"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070b0e]/95 backdrop-blur-2xl border-t border-white/15 px-4 pt-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,0.9)]"
        >
          <div className="flex items-center gap-2.5 max-w-lg mx-auto w-full">
            {/* Options Trigger Button */}
            <button
              id="mobile-options-trigger"
              type="button"
              onClick={() => setShowOptions(true)}
              className="h-12 min-h-[48px] px-3.5 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-stone-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
              title="تخصيص القالب والخيارات"
            >
              <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-bold text-stone-300 max-w-[72px] truncate">
                {activeTemplate.name.split(' ')[0]}
              </span>
            </button>

            {/* Dynamic Primary Action Button (Start Formatting) */}
            <button
              id="mobile-start-formatting-button"
              type="button"
              onClick={handleProcess}
              disabled={isProcessing || !inputText.trim()}
              className="flex-1 h-12 min-h-[48px] rounded-2xl bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 active:scale-98 text-white font-black text-xs sm:text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(20,184,166,0.35)] cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>جارٍ التنسيق...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-emerald-200" />
                  <span className="truncate">{activeTemplate.actionButtonText}</span>
                </>
              )}
            </button>

            {/* Quick Export Button when output exists */}
            {outputText && (
              <button
                id="mobile-quick-export-trigger"
                type="button"
                onClick={() => setShowExportModal(true)}
                className="h-12 min-h-[48px] w-12 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 border border-emerald-500/40 text-emerald-300 flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.2)]"
                title="تصدير المستند"
              >
                <Download className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Advanced Options Bottom Sheet Modal */}
      <AnimatePresence>
        {showOptions && (
          <div className="fixed inset-0 z-50 flex items-end justify-center">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowOptions(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm cursor-pointer"
            />

            {/* Bottom Sheet Card */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative w-full max-w-2xl max-h-[88vh] bg-[#0c1418] border-t border-x border-white/15 rounded-t-3xl flex flex-col shadow-[0_-20px_60px_rgba(0,0,0,0.9)] z-10 overflow-hidden"
              dir="rtl"
            >
              {/* Drag Handle Indicator */}
              <div className="pt-3 pb-1 flex justify-center shrink-0">
                <div className="w-12 h-1.5 rounded-full bg-white/20" />
              </div>

              {/* Sheet Header */}
              <div className="flex items-center justify-between px-6 py-3 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-base font-black text-white font-serif">تخصيص التنسيق والقالب</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOptions(false)}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-stone-400 hover:text-white transition-colors cursor-pointer"
                  title="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 3 Horizontal Sub-tabs */}
              <div className="p-3 border-b border-white/10 bg-black/30 shrink-0">
                <div className="flex bg-black/40 p-1 rounded-2xl border border-white/10 gap-1">
                  <button
                    type="button"
                    onClick={() => setOptionsTab('template')}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      optionsTab === 'template'
                        ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    <BookMarked className="w-4 h-4" />
                    <span>القالب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptionsTab('proofreading')}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      optionsTab === 'proofreading'
                        ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>التدقيق</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptionsTab('references')}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      optionsTab === 'references'
                        ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    <Library className="w-4 h-4" />
                    <span>الحواشي والمراجع</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptionsTab('appearance')}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      optionsTab === 'appearance'
                        ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    <Palette className="w-4 h-4" />
                    <span>المظهر</span>
                  </button>
                </div>
              </div>

              {/* Sheet Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar text-stone-200">
                {/* Tab 1: القالب (Template) */}
                {optionsTab === 'template' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-stone-400 uppercase">اختر القالب والهوية الطباعية</span>
                      <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        {FORMATTING_TEMPLATES.length} قوالب تخصصية
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5">
                      {FORMATTING_TEMPLATES.map((tmpl) => {
                        const isSelected = selectedTemplateId === tmpl.id;
                        return (
                          <div
                            key={tmpl.id}
                            onClick={() => handleSelectTemplate(tmpl.id)}
                            className={`p-4 rounded-2xl border transition-all cursor-pointer text-right flex items-start gap-3.5 relative ${
                              isSelected
                                ? 'bg-gradient-to-l from-emerald-950/40 to-teal-950/20 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/30'
                                : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/[0.07]'
                            }`}
                          >
                            <div className="pt-0.5">
                              {isSelected ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                              ) : (
                                <div className="w-5 h-5 rounded-full border border-white/25" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-bold text-sm text-white">{tmpl.name}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-stone-300 border border-white/10">
                                  {tmpl.badge}
                                </span>
                              </div>
                              <p className="text-xs text-stone-400 leading-relaxed mb-2">
                                {tmpl.description}
                              </p>
                              <div className="flex items-center gap-3 text-[10px] text-stone-500 font-mono">
                                <span>خط المتن: {(tmpl.typography.bodyFontName || tmpl.typography.bodyFont).split(' ')[0]}</span>
                                <span>•</span>
                                <span>خط العناوين: {(tmpl.typography.h1FontName || tmpl.typography.h1Font).split(' ')[0]}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tab 2: التدقيق (Proofreading) */}
                {optionsTab === 'proofreading' && (
                  <div className="space-y-5">
                    {/* Basic Toggles */}
                    <div>
                      <span className="text-xs font-bold text-stone-400 uppercase tracking-normal mb-3 block">
                        خيارات التدقيق الآلي
                      </span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                        <div className="bg-black/30 p-3 rounded-xl border border-white/10 space-y-2">
                          <label className="flex items-center gap-2.5 text-xs font-bold text-stone-200 cursor-pointer group">
                            <input
                              type="checkbox"
                              className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                              checked={options.tashkeel}
                              onChange={(e) => setOptions({ ...options, tashkeel: e.target.checked })}
                            />
                            <span className="group-hover:text-emerald-300 transition-colors">تشكيل النص</span>
                          </label>
                          {options.tashkeel && (
                            <select
                              className="w-full bg-black/60 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-emerald-500/40 font-bold text-stone-300 cursor-pointer"
                              value={options.tashkeelType || 'partial'}
                              onChange={(e) => setOptions({ ...options, tashkeelType: e.target.value as any })}
                            >
                              <option value="full" className="bg-stone-900 text-white">تشكيل كلي كامل</option>
                              <option value="partial" className="bg-stone-900 text-white">أواخر الكلم (الموصى به)</option>
                            </select>
                          )}
                        </div>

                        <div className="bg-black/30 p-3 rounded-xl border border-white/10 flex items-center">
                          <label className="flex items-center gap-2.5 text-xs font-bold text-stone-200 cursor-pointer group">
                            <input
                              type="checkbox"
                              className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                              checked={options.takhreej}
                              onChange={(e) => setOptions({ ...options, takhreej: e.target.checked })}
                            />
                            <span className="group-hover:text-emerald-300 transition-colors">تخريج الآيات والأحاديث</span>
                          </label>
                        </div>

                        <div className="bg-black/30 p-3 rounded-xl border border-white/10 flex items-center sm:col-span-2">
                          <label className="flex items-center gap-2.5 text-xs font-bold text-stone-200 cursor-pointer group">
                            <input
                              type="checkbox"
                              className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                              checked={options.formatting}
                              onChange={(e) => setOptions({ ...options, formatting: e.target.checked })}
                            />
                            <span className="group-hover:text-emerald-300 transition-colors">تنسيق العناوين والفقرات تلقائياً</span>
                          </label>
                        </div>
                      </div>

                      {/* Shamela Scientific Documentation Launch Card */}
                      <div className="bg-gradient-to-l from-emerald-950/40 via-stone-900 to-black/60 p-4 rounded-2xl border border-emerald-500/40 shadow-sm space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Library className="w-4 h-4 text-emerald-400" />
                            <span className="text-xs font-bold text-white">التوثيق من المكتبة الشاملة (shamela.ws)</span>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                            بحث مقيد ومعتمد
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-300 leading-relaxed">
                          فحص المتن لاستخراج الأحاديث والآثار وأقوال العلماء والمسائل الفقهية، والتحقق منها حصراً في نطاق shamela.ws عبر Google Search Grounding.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowOptions(false);
                            handleVerifyScientificCitations();
                          }}
                          disabled={isVerifyingCitations || (!inputText.trim() && !outputText.trim())}
                          className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {isVerifyingCitations ? (
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                          ) : (
                            <ShieldCheck className="w-4 h-4 text-emerald-200" />
                          )}
                          <span>بدء التوثيق والمراجعة العلمية للشاملة</span>
                        </button>
                      </div>
                    </div>

                    {/* Timestamp Handling */}
                    <div className="border-t border-white/10 pt-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-stone-300">طوابع الوقت الزمنية (في ملفات الصوت)</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
                        <button
                          type="button"
                          onClick={() => setOptions({ ...options, removeTimestamps: true })}
                          className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            options.removeTimestamps
                              ? 'bg-emerald-600 text-white shadow-md'
                              : 'text-stone-400 hover:text-stone-200 hover:bg-white/5'
                          }`}
                        >
                          حذف التوقيت (نص متصل)
                        </button>
                        <button
                          type="button"
                          onClick={() => setOptions({ ...options, removeTimestamps: false })}
                          className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            !options.removeTimestamps
                              ? 'bg-emerald-600 text-white shadow-md'
                              : 'text-stone-400 hover:text-stone-200 hover:bg-white/5'
                          }`}
                        >
                          إبقاء التوقيت
                        </button>
                      </div>
                    </div>

                    {/* Custom Prompt & Saved Templates */}
                    <div className="border-t border-white/10 pt-4 space-y-3">
                      <span className="text-xs font-bold text-stone-400 uppercase tracking-normal block">
                        توجيه مخصص إضافي للمساعد
                      </span>

                      {savedInstructions.length > 0 && (
                        <div>
                          <span className="text-[11px] text-stone-400 block mb-2 font-bold">قوالبك المخصصة المحفوظة:</span>
                          <div className="flex flex-wrap gap-2">
                            {savedInstructions.map((inst) => (
                              <div key={inst.id} className="relative flex items-center">
                                <button
                                  type="button"
                                  onClick={() => applyInstruction(inst)}
                                  className="bg-white/5 border border-white/10 hover:border-emerald-500/40 text-stone-200 hover:text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 pr-7 cursor-pointer"
                                >
                                  <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>{inst.name}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteInstruction(inst.id, e)}
                                  className="absolute right-1 w-5 h-5 flex items-center justify-center text-stone-400 hover:text-red-400 rounded transition-colors cursor-pointer"
                                  title="حذف"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <textarea
                        value={options.customPrompt || ''}
                        onChange={(e) => setOptions({ ...options, customPrompt: e.target.value })}
                        placeholder="أخبر المساعد بأي تعليمات لغوية إضافية خاصة بك..."
                        className="w-full text-xs border border-white/10 rounded-xl p-3.5 bg-black/40 text-white placeholder:text-stone-500 focus:ring-1 focus:ring-emerald-500/30 focus:border-emerald-500/50 outline-none min-h-[90px] transition-all"
                        dir="auto"
                      />

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="اسم القالب للحفظ..."
                          value={instructionName}
                          onChange={(e) => setInstructionName(e.target.value)}
                          className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs outline-none focus:border-emerald-500/40 text-white placeholder:text-stone-500"
                        />
                        <button
                          type="button"
                          onClick={handleSaveInstruction}
                          disabled={!instructionName.trim() || !user}
                          className="bg-white/5 hover:bg-white/10 text-emerald-300 font-bold px-3 py-2 border border-emerald-500/30 rounded-lg text-xs disabled:opacity-50 flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          <span>حفظ كقالب</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab: الحواشي والمراجع (References & Citations) */}
                {optionsTab === 'references' && (
                  <div className="space-y-5 text-xs text-stone-200">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-300 uppercase">نظام الحواشي والإسناد العلمي المركزي</span>
                      <span className="text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                        إسناد حقيقي موثق
                      </span>
                    </div>

                    {/* Section 1: Checkboxes */}
                    <div className="bg-black/30 p-4 rounded-2xl border border-white/10 space-y-3">
                      <span className="font-bold text-stone-300 block mb-2 text-xs">خيارات التوثيق والإسناد</span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                            checked={options.takhreej}
                            onChange={(e) => setOptions({ ...options, takhreej: e.target.checked })}
                          />
                          <span className="font-bold">تفعيل التوثيق والتخريج</span>
                        </label>

                        <label className="flex items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                            checked={true}
                            readOnly
                          />
                          <span className="font-bold">إنشاء الحواشي السفلية الحقيقية</span>
                        </label>

                        <label className="flex items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                            checked={true}
                            readOnly
                          />
                          <span className="font-bold">استخدام المرجعية والمصادر المعتمدة</span>
                        </label>

                        <label className="flex items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                            checked={true}
                            readOnly
                          />
                          <span className="font-bold">السماح بالبحث عبر Google Grounding</span>
                        </label>

                        <label className="flex items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                            checked={false}
                            onChange={() => {}}
                          />
                          <span className="font-bold text-stone-400">إظهار المصادر داخل النص</span>
                        </label>

                        <label className="flex items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded border-white/20 text-emerald-500 focus:ring-emerald-500/30 bg-black/40 w-4 h-4 accent-emerald-500"
                            checked={true}
                            readOnly
                          />
                          <span className="font-bold">إضافة قائمة المراجع في نهاية المستند</span>
                        </label>
                      </div>
                    </div>

                    {/* Section 2: Numbering Style Selector */}
                    <div className="bg-black/30 p-4 rounded-2xl border border-white/10 space-y-2.5">
                      <span className="font-bold text-stone-300 block text-xs">نمط ترقيم الحواشي السفلية</span>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFootnoteNumberingStyle('arabic_indic');
                            toast.success('تم اختيار نمط الترقيم العربي المشرقي (١، ٢، ٣)');
                          }}
                          className={`p-2.5 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                            footnoteNumberingStyle === 'arabic_indic'
                              ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50 shadow-xs'
                              : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                          }`}
                        >
                          ١، ٢، ٣ (عربي)
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFootnoteNumberingStyle('standard');
                            toast.success('تم اختيار نمط الترقيم اللاتيني (1, 2, 3)');
                          }}
                          className={`p-2.5 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                            footnoteNumberingStyle === 'standard'
                              ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50 shadow-xs'
                              : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                          }`}
                        >
                          1, 2, 3 (لاتيني)
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFootnoteNumberingStyle('asterisk');
                            toast.success('تم اختيار نمط الترقيم بالرموز النجمية (*)');
                          }}
                          className={`p-2.5 rounded-xl font-bold transition-all text-center cursor-pointer border ${
                            footnoteNumberingStyle === 'asterisk'
                              ? 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50 shadow-xs'
                              : 'bg-white/5 text-stone-400 border-transparent hover:text-white'
                          }`}
                        >
                          * (نجمة)
                        </button>
                      </div>
                    </div>

                    {/* Section 3: Authority Level & Sources */}
                    <div className="bg-black/30 p-4 rounded-2xl border border-white/10 space-y-2.5">
                      <span className="font-bold text-stone-300 block text-xs">مصادر التوثيق المعتمدة</span>
                      <div className="flex flex-wrap gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>المصادر المعتمدة (الدرر السنية، الصحيحان، الجمهرة)</span>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-300 border border-blue-500/30 font-bold flex items-center gap-1.5">
                          <Library className="w-3.5 h-3.5" />
                          <span>المكتبة الشاملة (shamela.ws)</span>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/30 font-bold flex items-center gap-1.5">
                          <Search className="w-3.5 h-3.5" />
                          <span>Google Search Grounding (المقيد)</span>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold flex items-center gap-1.5">
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>مصادر يدوية</span>
                        </span>
                      </div>
                    </div>

                    {/* Launch Reference Manager Button */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowOptions(false);
                          handleVerifyScientificCitations();
                        }}
                        disabled={isVerifyingCitations || (!inputText.trim() && !outputText.trim())}
                        className="w-full py-3 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/25 disabled:opacity-40"
                      >
                        {isVerifyingCitations ? (
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                        ) : (
                          <Library className="w-4 h-4 text-emerald-200" />
                        )}
                        <span>فتح مدير ومراجعة المراجع والحواشي (التحقيق والتخريج)</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Tab 3: المظهر (Appearance) */}
                {optionsTab === 'appearance' && (
                  <div className="space-y-5">
                    {/* Quran Font Selector */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-stone-300">خط تمييز الشواهد والآيات القرآنية</span>
                        <span className="text-[10px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-full font-bold">
                          الهوية البصرية ✦
                        </span>
                      </div>
                      <div className="relative">
                        <select
                          className="w-full bg-black/40 border border-white/10 hover:border-white/25 focus:border-emerald-500/50 rounded-xl px-3 py-2.5 text-xs text-stone-200 font-serif outline-none appearance-none cursor-pointer"
                          value={options.quranFont || 'uthmanic'}
                          onChange={(e) => setOptions({ ...options, quranFont: e.target.value as any })}
                        >
                          <option value="uthmanic" className="bg-stone-900 text-white font-serif">الخط العثماني برواية حفص (Scheherazade New)</option>
                          <option value="amiri-quran" className="bg-stone-900 text-white font-serif">خط مصحف الأميري (Amiri Quran)</option>
                          <option value="amiri" className="bg-stone-900 text-white font-serif">الخط الأميري القياسي (Amiri)</option>
                          <option value="noto" className="bg-stone-900 text-white font-sans">خط النسخ النموذجي (Noto Naskh)</option>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                      <p className="text-[10px] text-stone-500 mt-1.5 leading-relaxed">
                        يُستخدم هذا الخط تلقائياً لتمييز الآيات والشواهد القرآنية داخل المخرجات.
                      </p>
                    </div>

                    {/* Preview Style Selector */}
                    <div className="border-t border-white/10 pt-4">
                      <span className="text-xs font-bold text-stone-300 block mb-2.5">نمط عرض المعاينة</span>
                      <div className="grid grid-cols-3 gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
                        <button
                          type="button"
                          onClick={() => setPreviewStyle('book')}
                          className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            previewStyle === 'book'
                              ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                              : 'text-stone-400 hover:text-white'
                          }`}
                        >
                          📖 محاكاة الكتاب
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewStyle('markdown')}
                          className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            previewStyle === 'markdown'
                              ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                              : 'text-stone-400 hover:text-white'
                          }`}
                        >
                          📄 مسودة خامة
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewStyle('diff')}
                          className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            previewStyle === 'diff'
                              ? 'bg-gradient-to-r from-teal-500/25 to-blue-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                              : 'text-stone-400 hover:text-white'
                          }`}
                        >
                          🔍 مقارنة التعديلات
                        </button>
                      </div>
                    </div>

                    {/* Book Style Customization */}
                    {previewStyle === 'book' && (
                      <div className="border-t border-white/10 pt-4 space-y-3">
                        <span className="text-xs font-bold text-stone-300 block">تخصيص نمط الكتاب</span>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[11px] text-stone-400 block mb-1.5 font-bold">نوع الخط:</label>
                            <select
                              value={previewFont}
                              onChange={(e: any) => setPreviewFont(e.target.value)}
                              className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-stone-200 outline-none cursor-pointer"
                            >
                              <option value="amiri" className="bg-stone-900 text-white font-serif">الأميري Serif</option>
                              <option value="noto" className="bg-stone-900 text-white">خط النسخ Naskh</option>
                              <option value="traditional" className="bg-stone-900 text-white">الخط الكلاسيكي</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] text-stone-400 block mb-1.5 font-bold">سمة الألوان:</label>
                            <select
                              value={previewColor}
                              onChange={(e: any) => setPreviewColor(e.target.value)}
                              className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-stone-200 outline-none cursor-pointer"
                            >
                              <option value="emerald" className="bg-stone-900 text-white">أخضر إسلامي</option>
                              <option value="amber" className="bg-stone-900 text-white">ذهبي فاخر</option>
                              <option value="indigo" className="bg-stone-900 text-white">نيلي وقور</option>
                              <option value="stone" className="bg-stone-900 text-white">حجري متين</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] text-stone-400 block mb-1.5 font-bold">حجم الخط:</label>
                            <select
                              value={previewSize}
                              onChange={(e: any) => setPreviewSize(e.target.value)}
                              className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-stone-200 outline-none cursor-pointer"
                            >
                              <option value="small" className="bg-stone-900 text-white">خط مريح (14px)</option>
                              <option value="medium" className="bg-stone-900 text-white">خط مثالي (17px)</option>
                              <option value="large" className="bg-stone-900 text-white">خط واسع (21px)</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Diff Style Customization */}
                    {previewStyle === 'diff' && (
                      <div className="border-t border-white/10 pt-4">
                        <span className="text-xs font-bold text-stone-300 block mb-2">طريقة عرض الفروق</span>
                        <div className="grid grid-cols-2 gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
                          <button
                            type="button"
                            onClick={() => setDiffMode('side')}
                            className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                              diffMode === 'side'
                                ? 'bg-white/15 text-white shadow-sm'
                                : 'text-stone-400 hover:text-white'
                            }`}
                          >
                            جنباً إلى جنب
                          </button>
                          <button
                            type="button"
                            onClick={() => setDiffMode('inline')}
                            className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                              diffMode === 'inline'
                                ? 'bg-white/15 text-white shadow-sm'
                                : 'text-stone-400 hover:text-white'
                            }`}
                          >
                            دمج التغييرات
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sheet Bottom Sticky Action */}
              <div className="p-4 border-t border-white/10 bg-black/50 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowOptions(false);
                    toast.success('تم تطبيق خيارات التنسيق');
                  }}
                  className="w-full h-12 rounded-2xl bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(20,184,166,0.3)] transition-all cursor-pointer active:scale-98"
                >
                  <Check className="w-4 h-4" />
                  <span>تطبيق وإغلاق</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Synchronized Audio Review & Proofreading Panel with Bidirectional Editing */}
      <AnimatePresence>
        {isProofreadingMode && (
          <AudioReviewPanel
            text={outputText || inputText}
            sourceText={inputText}
            outputText={outputText}
            onSourceTextChange={(newSource) => {
              setInputText(newSource);
            }}
            onOutputTextChange={(newOutput) => {
              setOutputText(newOutput);
            }}
            onTextChange={(newText) => {
              if (outputText) {
                setOutputText(newText);
              } else {
                setInputText(newText);
              }
            }}
            initialTarget={outputText ? 'output' : 'source'}
            audioBlob={localAudioBlob}
            audioFileName={localAudioName}
            onAudioChange={handleProofreaderAudioUpload}
            onClose={() => setIsProofreadingMode(false)}
            title={lessonTitle || 'لوحة مراجعة وتدقيق الصوت'}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
