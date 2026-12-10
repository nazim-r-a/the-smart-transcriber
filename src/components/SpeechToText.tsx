import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  Link as LinkIcon, 
  Loader2, 
  Check, 
  FileText, 
  Mic, 
  Sparkles, 
  Quote, 
  Brain, 
  Activity, 
  Clock, 
  Heart, 
  Volume2, 
  AlertTriangle,
  Wifi,
  WifiOff,
  Signal,
  Zap,
  X,
  Copy,
  ArrowLeft,
  RotateCcw,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { transcribeAudio } from '../lib/gemini';
import { compressAudioFile } from '../lib/audio-compressor';
import { saveLocalAudio } from '../lib/local-audio-store';
import { toast } from 'sonner';

interface SpeechToTextProps {
  onTranscriptionComplete: (text: string, audioFile?: File | Blob | null) => void;
}

const INSPIRING_QUOTES = [
  { text: "«اقرأ باسم ربك الذي خلق»", sub: "طلب العلم فريضة، وتقييد شواهده عبادة مستمرة." },
  { text: "«من صبر ظفر، ومن ثبت نبت»", sub: "رحلة البحث والتفريغ تحتاج صبراً، والنتيجة تستحق العناء." },
  { text: "«العلم صيد والكتابة قيده»", sub: "الآن يَقوم الذكاء الاصطناعي بتقييد شواهد مادتك الصوتية وتثبيتها بدقة." },
  { text: "«وقل رب زدني علماً»", sub: "المعرفة والتحقيق رونق الباحث الصادق وسراجه المنير." },
  { text: "«يرفع الله الذين آمنوا منكم والذين أوتوا العلم درجات»", sub: "خطوة متقنة في سبيل تدوين المحتوى وتسهيل وصول مقاصده للأجيال." },
  { text: "«إن الله يحب إذا عمل أحدكم عملاً أن يتقنه»", sub: "نحرص على دقة مخارج الحروف العربية وتشكيل الكلمات باحترافية تامة." },
  { text: "«تقييد العلم تدوينه، ورونق التحقيق تبيينه»", sub: "جارٍ مطابقة الصيغة الصوتية مع لغة الضاد الفصيحة." },
  { text: "«خير جليس في الزمان كتاب، وخير عونٍ عقل لبيب»", sub: "توطين المعرفة وتفريغ الدروس والمجالس يحفظ الأثر العلمي للأمة." }
];

const ENGAGING_STATUS_LINES = [
  "جارٍ فحص الترويسة الرقمية للملف الصوتي وتحديد المسارات...",
  "جارٍ تنقية الذبذبات الصوتية وعزل الضوضاء الخلفية ذكياً...",
  "جارٍ رفع الحزمة الصوتية تدريجياً لغرفة المعالجة بأمان تام...",
  "جارٍ التعرف الذكي على مخارج الحروف ومطابقتها مع المعجم العربي...",
  "جارٍ تمييز الآيات القرآنية الكريمة وتخريج مواضعها آلياً...",
  "جارٍ تصفيف الفقرات وضبط قواعد الترقيم للتعبير الدقيق عن المحتوى...",
  "جارٍ الصياغة اللغوية والتوجيه النحوي النهائي قبل التسليم..."
];

export default function SpeechToText({ onTranscriptionComplete }: SpeechToTextProps) {
  const [file, setFile] = useState<File | null>(null);
  const [sourceType, setSourceType] = useState<'file' | 'mic'>('file');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<any>(null);

  const startRecording = async () => {
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const recordedFile = new File([audioBlob], `microphone-recording-${Date.now()}.webm`, { type: 'audio/webm' });
        setFile(recordedFile);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
      toast.success('بدء التسجيل الصوتي المباشر...');
    } catch (err) {
      console.error("Microphone access error:", err);
      toast.error('تعذر الوصول إلى الميكروفون. يرجى التحقق من أذونات المتصفح.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      toast.success('تم إيقاف التسجيل وتجهيز المقطع للتفريغ');
    }
  };
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sendToCorrection, setSendToCorrection] = useState(true);
  const [transcriptionResult, setTranscriptionResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Chunk state container to isolate status of each chunk
  const [chunksState, setChunksState] = useState<{
    index: number;
    status: 'pending' | 'uploading' | 'success' | 'failed';
    progress: number;
  }[]>([]);

  // Network Quality Detector states
  const [networkQuality, setNetworkQuality] = useState<'excellent' | 'good' | 'poor'>('excellent');
  const [suggestedMode, setSuggestedMode] = useState<string | null>(null);
  const [forceAggressiveCompress, setForceAggressiveCompress] = useState(false);
  const [directUploadBypass, setDirectUploadBypass] = useState(false);

  const [retryAction, setRetryAction] = useState<{
    chunkIndex: number;
    totalChunks: number;
    errorMsg: string;
    onRetry: () => void;
    onCancel: () => void;
  } | null>(null);

  // Rotating quote and status intervals
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [statusIdx, setStatusIdx] = useState(0);
  const [breathingPhase, setBreathingPhase] = useState<'inhale' | 'exhale'>('inhale');

  // Network Quality Detection logic: Pings health endpoint and tracks effective browser network speed
  useEffect(() => {
    const checkNetworkSpeed = async () => {
      try {
        const start = performance.now();
        // Ping our simple health API or a small package
        const res = await fetch('/api/health?t=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
        const latency = performance.now() - start;

        let quality: 'excellent' | 'good' | 'poor' = 'excellent';
        
        if (latency > 550) {
          quality = 'poor';
        } else if (latency > 220) {
          quality = 'good';
        }

        // Check navigator attributes if supported in modern browser context
        const conn = (navigator as any).connection;
        if (conn) {
          if (conn.effectiveType === '2g' || conn.effectiveType === '3g' || conn.saveData) {
            quality = 'poor';
          }
        }

        if (!navigator.onLine) {
          quality = 'poor';
        }

        setNetworkQuality(quality);

        // Smart alerts: Suggest aggressive dynamic optimization on weak RTT
        if (quality === 'poor' && file && file.size > 8 * 1024 * 1024) {
          setSuggestedMode('compress_or_direct');
        } else {
          setSuggestedMode(null);
        }
      } catch (err) {
        console.warn("Network Latency check bypassed:", err);
      }
    };

    checkNetworkSpeed();
    const timer = setInterval(checkNetworkSpeed, 12000);
    return () => clearInterval(timer);
  }, [file]);

  useEffect(() => {
    if (!isProcessing || retryAction) return;

    const quoteInterval = setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % INSPIRING_QUOTES.length);
    }, 7000);

    const statusInterval = setInterval(() => {
      setStatusIdx((prev) => (prev + 1) % ENGAGING_STATUS_LINES.length);
    }, 4500);

    const breathingInterval = setInterval(() => {
      setBreathingPhase((prev) => (prev === 'inhale' ? 'exhale' : 'inhale'));
    }, 4000);

    return () => {
      clearInterval(quoteInterval);
      clearInterval(statusInterval);
      clearInterval(breathingInterval);
    };
  }, [isProcessing, retryAction]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isCancelledRef = useRef<boolean>(false);

  const handleCancelProcessing = () => {
    isCancelledRef.current = true;
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch (e) {
        console.warn("Failed to abort transcription request:", e);
      }
    }
    setIsProcessing(false);
    setProcessingStatus(null);
    setProcessingProgress(0);
    setRetryAction(null);
    setChunksState([]);
    toast.info('تم إلغاء عملية التفريغ الصوتي بناءً على طلبك.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleExtract = async () => {
    if (!file) {
      setError('يرجى رفع ملف صوتي أو تسجيل مقطع عبر الميكروفون أولاً.');
      return;
    }

    setIsProcessing(true);
    setProcessingStatus('جارٍ رفع الملف...');
    setError(null);
    setProcessingProgress(0);
    isCancelledRef.current = false;
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      // Check file size limit (increased to 250MB for long audio files)
      if (file.size > 250 * 1024 * 1024) {
        setError('حجم الملف يتجاوز الحد الأقصى المسموح به (250 ميجابايت). يرجى تقديم ملف أصغر.');
        setIsProcessing(false);
        setProcessingStatus(null);
        return;
      }

        let fileToUpload = file;
        const fileExt = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        const compressedExtensions = ['.mp3', '.m4a', '.aac', '.ogg', '.opus', '.webm', '.amr', '.mp4'];
        const isAlreadyCompressed = compressedExtensions.includes(fileExt);

        // Under weak conditions, respect manual user preferences
        if (directUploadBypass) {
          setProcessingStatus('البدء المباشر في رفع الملف الصوتي دون ضغط بناءً على تفضيلكم...');
        } else if (forceAggressiveCompress && file.size <= 15 * 1024 * 1024) {
          try {
            setProcessingStatus('جارٍ ضغط الملف الصوتي ذكياً وبأقصى درجات الضغط الموفر لباقة ونطاق الإنترنت...');
            fileToUpload = await compressAudioFile(file, (msg) => setProcessingStatus(msg));
          } catch (compressErr) {
            console.warn('Audio compression failed, uploading original file:', compressErr);
          }
        } else if (isAlreadyCompressed || file.size > 10 * 1024 * 1024) {
          console.log(`Bypassing browser-side audio compression for ${file.name} to preserve device memory`);
        } else {
          try {
            setProcessingStatus('جارٍ ضغط الملف الصوتي ذكياً لتقليل وقت الرفع وتسريع التفريغ اللغوي...');
            fileToUpload = await compressAudioFile(file, (msg) => setProcessingStatus(msg));
          } catch (compressErr) {
            console.warn('Audio compression failed, uploading original file:', compressErr);
          }
        }

        setProcessingStatus('جارٍ التحضير لرفع وتفريغ الملف الصوتي...');
        setProcessingProgress(0);

        const transcribedText = await transcribeAudio(
          fileToUpload,
          (chunk) => {
            // Live chunk received
          },
          (status) => {
            setProcessingStatus(status);
          },
          (progress) => {
            setProcessingProgress(progress);
          },
          (chunkIndex, totalChunks, errorMsg, retryCallback, cancelCallback) => {
            setRetryAction({
              chunkIndex,
              totalChunks,
              errorMsg,
              onRetry: () => {
                setRetryAction(null);
                // Also reset chunks state indicator to uploading
                setChunksState(prev => {
                  const next = [...prev];
                  const targetIdx = chunkIndex - 1;
                  if (next[targetIdx]) {
                    next[targetIdx] = { ...next[targetIdx], status: 'uploading' };
                  }
                  return next;
                });
                retryCallback();
              },
              onCancel: () => {
                setRetryAction(null);
                setChunksState(prev => {
                  const next = [...prev];
                  const targetIdx = chunkIndex - 1;
                  if (next[targetIdx]) {
                    next[targetIdx] = { ...next[targetIdx], status: 'failed' };
                  }
                  return next;
                });
                cancelCallback();
              }
            });
          },
          (total) => {
            if (typeof total === 'number' && total > 0) {
              setChunksState(Array.from({ length: total }, (_, i) => ({
                index: i,
                status: 'pending',
                progress: 0
              })));
            }
          },
          (index, chunkStatus, progress) => {
            setChunksState((prev) => {
              const next = [...prev];
              // Ensure no sparse undefined gaps exist
              for (let i = 0; i <= index; i++) {
                if (!next[i]) {
                  next[i] = { index: i, status: 'pending', progress: 0 };
                }
              }
              next[index] = { index, status: chunkStatus || 'pending', progress: progress ?? 0 };
              return next;
            });
          },
          abortController.signal
        );

        if (isCancelledRef.current) return;

        // Crucial Safety Guard: check if result is empty or blank
        if (!transcribedText || !transcribedText.trim()) {
          throw new Error('لم نستطع تفريغ نص لغوي واضح من هذه الصوتية بنجاح؛ قد تكون جودة الصوت منخفضة أو فارغة.');
        }

        setProcessingProgress(100);
        setProcessingStatus('اكتمل التفريغ');

        if (file) {
          saveLocalAudio('latest_transcribed_audio', file, file.name).catch(() => {});
        }

        if (sendToCorrection) {
          onTranscriptionComplete(transcribedText, file);
        } else {
          setTranscriptionResult(transcribedText);
          toast.success('تم استخراج النص بنجاح!');
        }
        return;
    } catch (err: any) {
      if (isCancelledRef.current || err?.name === 'AbortError' || err?.message?.includes('aborted') || err?.message?.includes('إلغاء')) {
        console.log("Audio transcription cancelled by user");
        return;
      }
      setError(err.message || 'حدث خطأ غير متوقع أثناء معالجة الملف الصوتي.');
    } finally {
      if (!isCancelledRef.current) {
        setIsProcessing(false);
        setProcessingStatus(null);
        setProcessingProgress(0);
        setRetryAction(null);
      }
    }
  };

  return (
    <div className="bg-black/50 backdrop-blur-[25px] rounded-3xl p-6 md:p-8 space-y-6 border border-white/10 shadow-[inset_0_1px_3px_rgba(255,255,255,0.1),0_20px_50px_rgba(0,0,0,0.5)] relative overflow-hidden" dir="rtl">
      {/* Subtle ambient light source */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-[60px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-teal-500/10 blur-[60px] rounded-full pointer-events-none" />

      {/* RENDER THE ENGAGING WAIT THEATRE DURING PROCESSING */}
      <AnimatePresence mode="wait">
        {isProcessing ? (
          <motion.div 
            key="processing-view"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="space-y-6 py-4 relative z-10 text-center"
          >
            {/* Pulsing Breathing Sphere */}
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* Breathing ring */}
                <motion.div 
                  className="absolute inset-0 rounded-full bg-gradient-to-tr from-teal-500/15 via-blue-500/20 to-indigo-500/15 border border-blue-500/30"
                  animate={{
                    scale: breathingPhase === 'inhale' ? 1.25 : 0.95,
                    opacity: breathingPhase === 'inhale' ? 0.95 : 0.4
                  }}
                  transition={{ duration: 4.0, ease: "easeInOut" }}
                />
                
                {/* Inner glowing icon container */}
                <div className="w-16 h-16 rounded-full bg-blue-500/20 border border-blue-500/40 shadow-[0_0_25px_rgba(59,130,246,0.4)] flex items-center justify-center z-10 relative">
                  <Activity className="w-8 h-8 text-blue-400 animate-pulse" />
                </div>

                {/* Simulated live spectrum waves playing */}
                <div className="absolute -bottom-1 flex gap-1 justify-center items-end h-6">
                  {[...Array(6)].map((_, i) => (
                    <motion.div
                      key={i}
                      className="w-1 bg-blue-400/80 rounded-full"
                      animate={{
                        height: [8, Math.floor(Math.random() * 18) + 8, 8]
                      }}
                      transition={{
                        duration: 0.8 + i * 0.1,
                        repeat: Infinity,
                        ease: "easeInOut"
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Dynamic Breathing Phrase for mental relaxation */}
              <div className="text-stone-300 text-xs font-serif font-black flex items-center gap-2 bg-white/5 px-4 py-1.5 rounded-full border border-white/5 shadow-inner">
                <Heart className="w-3.5 h-3.5 text-teal-400 animate-beat" />
                <span>تمرين تنفّس الباحث:</span>
                <motion.span
                  key={breathingPhase}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-teal-300 transition-all duration-300"
                >
                  {breathingPhase === 'inhale' ? 'شهيـق... استنشق الطمأنينة ✦' : 'زفيــر... أطلق التعب والضجر ✧'}
                </motion.span>
              </div>
            </div>

            {/* Rotating Inspirational Quotes Box */}
            <div className="bg-black/40 border border-white/10 rounded-2xl p-5 max-w-lg mx-auto shadow-inner relative overflow-hidden min-h-[140px] flex flex-col justify-center">
              <Quote className="w-6 h-6 text-blue-500/30 absolute top-3 right-3" />
              <Quote className="w-6 h-6 text-blue-500/30 absolute bottom-3 left-3 transform rotate-180" />
              <motion.div
                key={quoteIdx}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5 }}
                className="space-y-2.5 px-4 text-right"
              >
                <p className="text-sm md:text-base font-black text-white font-serif leading-relaxed pr-6 text-center">
                  {INSPIRING_QUOTES[quoteIdx].text}
                </p>
                <p className="text-[11px] md:text-xs text-stone-400 font-sans leading-relaxed text-center">
                  {INSPIRING_QUOTES[quoteIdx].sub}
                </p>
              </motion.div>
            </div>

            {/* Micro progress status loader and bar */}
            <div className="space-y-3.5 max-w-lg mx-auto bg-white/5 p-4 rounded-2xl border border-white/5">
              <div className="flex justify-between text-xs font-bold font-sans">
                {/* Secondary engaging message */}
                <span className="text-stone-300 flex items-center gap-1.5 font-sans">
                  <Loader2 className="animate-spin w-3.5 h-3.5 text-blue-400" />
                  <span className="font-serif text-blue-300">{ENGAGING_STATUS_LINES[statusIdx]}</span>
                </span>
                <span className="font-mono text-teal-400">{Math.round(processingProgress)}%</span>
              </div>
              
              {/* Actual Progress Bar */}
              <div className="h-2 bg-black/40 rounded-full overflow-hidden border border-white/5 shadow-inner">
                <motion.div
                  className="h-full bg-gradient-to-r from-teal-400 via-blue-500 to-indigo-500 shadow-[0_0_12px_rgba(56,189,248,0.6)]"
                  initial={{ width: 0 }}
                  animate={{ width: `${processingProgress}%` }}
                />
              </div>

              {/* Server raw status state */}
              <p className="text-[10px] text-stone-400 font-serif leading-relaxed text-right flex items-center justify-end gap-1 px-1">
                <Clock className="w-3 h-3 text-stone-500" />
                <span>حالة الخادم الفورية:</span>
                <span className="text-white font-bold">{processingStatus}</span>
              </p>
            </div>

            {/* Live Chunk-by-Chunk Upload Tracking Status Grid */}
            {Array.isArray(chunksState) && chunksState.length > 0 && (
              <div className="space-y-2 max-w-lg mx-auto bg-black/35 p-4 rounded-2xl border border-white/5 text-right font-sans">
                <div className="flex justify-between items-center text-[11px] text-stone-300 border-b border-white/5 pb-2 mb-2 font-serif font-black">
                  <span>تتبع أجزاء الملف الصوتي الفورية (حالة مجزأة مقاومة للانقطاع)</span>
                  <span className="bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 rounded text-blue-300 font-mono text-[10px]">مجهّزة: {chunksState.length} أجزاء</span>
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {chunksState
                    .filter((ch) => ch && typeof ch === 'object')
                    .map((ch, idx) => {
                      const status = ch.status || 'pending';
                      const chunkNumber = (ch.index !== undefined ? ch.index : idx) + 1;
                      return (
                        <motion.div
                          key={ch.index !== undefined ? ch.index : idx}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: idx * 0.05 }}
                          className={`px-2.5 py-2 rounded-xl border flex flex-col justify-between text-right space-y-1.5 transition-all text-xs font-serif ${
                            status === 'success'
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300 shadow-[inset_0_1px_1px_rgba(56,189,248,0.02)]'
                              : status === 'uploading'
                              ? 'bg-blue-500/10 border-blue-500/35 text-blue-300 shadow-[0_0_8px_rgba(59,130,246,0.15)]'
                              : status === 'failed'
                              ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 font-bold animate-pulse'
                              : 'bg-white/5 border-white/5 text-stone-500'
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-[10px] text-stone-100">الجزء {chunkNumber}</span>
                            {status === 'success' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                            {status === 'uploading' && <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />}
                            {status === 'failed' && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                            {status === 'pending' && <Clock className="w-3 h-3 text-stone-600" />}
                          </div>
                          
                          <div className="flex justify-between text-[9px] text-stone-400 font-sans">
                            <span>الحالة:</span>
                            <span className="font-serif">
                              {status === 'success' && 'اكتمل الرفع'}
                              {status === 'uploading' && 'جارٍ الرفع...'}
                              {status === 'failed' && 'فشل الاتصال'}
                              {status === 'pending' && 'في الانتظار'}
                            </span>
                          </div>
                        </motion.div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* RETRY OVERLAY OR ALERT CARD FOR INTERNET CONNECTION ISSUES */}
            <div className="relative z-20">
              {retryAction && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  className="bg-black/85 backdrop-blur-2xl border border-amber-500/30 rounded-3xl p-5 md:p-6 max-w-lg mx-auto shadow-[0_20px_50px_rgba(245,158,11,0.15)] text-right space-y-4 relative overflow-hidden"
                >
                  {/* Glowing warning edge */}
                  <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-transparent via-amber-500 to-transparent" />
                  
                  <div className="flex items-center gap-2.5 text-amber-400 font-serif font-black text-sm md:text-base">
                    <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse" />
                    <span>تنبيه لغوي: ضعف أو انقطاع شبكة الاتصال بالمخدم</span>
                  </div>
                  
                  <p className="text-xs md:text-[13px] text-stone-200 leading-relaxed font-sans pr-1">
                    تعذر رفع جزء الصوت رقم <strong className="text-amber-300 font-mono text-sm">({retryAction.chunkIndex} من {retryAction.totalChunks})</strong> تلقائياً بعد محاولات تصحيحية متعددة بسبب ضعف جودة الإنترنت أو انقطاع في الاستجابة.
                  </p>
                  
                  <div className="text-[10px] text-stone-400 font-mono bg-white/5 p-2 rounded-xl border border-white/5 break-all max-h-16 overflow-y-auto">
                    {retryAction.errorMsg}
                  </div>
                  
                  <div className="flex items-center gap-2.5 justify-end pt-2">
                    <button
                      type="button"
                      onClick={retryAction.onCancel}
                      className="px-4 py-2 bg-white/5 hover:bg-white/10 text-stone-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-white/5 cursor-pointer"
                    >
                      إلغاء واسترجاع لاحقاً
                    </button>
                    
                    <button
                      type="button"
                      onClick={retryAction.onRetry}
                      className="px-5 py-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-450 hover:to-orange-500 text-stone-950 font-black rounded-xl text-[11px] md:text-xs transition-all shadow-[0_4px_20px_rgba(245,158,11,0.25)] flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>إعادة محاولة الرفع الآن</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </div>

            {/* CANCEL OPERATION BUTTON */}
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={handleCancelProcessing}
                className="px-5 py-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/35 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 active:scale-95 shadow-md hover:shadow-rose-500/10"
                title="إلغاء عملية التفريغ الصوتي الحالية"
              >
                <X className="w-4 h-4 text-rose-400" />
                <span>إلغاء العملية</span>
              </button>
            </div>
          </motion.div>
        ) : transcriptionResult ? (
          /* RESULT PREVIEW VIEW */
          <motion.div
            key="result-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6 relative z-10"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-white/10 pb-4 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center border border-emerald-500/30 text-emerald-400">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white font-serif">تم تفريغ النص الصوتي بنجاح</h3>
                  <p className="text-xs text-stone-400">
                    {transcriptionResult.split(/\s+/).filter(Boolean).length} كلمة • {transcriptionResult.length} حرف
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(transcriptionResult);
                    setCopied(true);
                    toast.success('تم نسخ النص المفرغ إلى الحافظة');
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-stone-200 hover:text-white rounded-xl text-xs font-bold transition-all border border-white/10 flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-stone-400" />}
                  <span>{copied ? 'تم النسخ!' : 'نسخ النص'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTranscriptionResult(null);
                    setFile(null);
                  }}
                  className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-stone-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-white/5 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-stone-400" />
                  <span>تفريغ ملف آخر</span>
                </button>
              </div>
            </div>

            <div className="bg-black/40 border border-white/10 rounded-2xl p-5 max-h-96 overflow-y-auto font-serif text-base text-stone-200 leading-relaxed whitespace-pre-wrap selection:bg-blue-500/30 text-right">
              {transcriptionResult}
            </div>

            {/* Non-commercial usage reminder footer */}
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-200/90 select-none">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>⚖️ <b>تنبيه حقوق الاستخدام:</b> لا نُجيز استخدام هذه المواد والتفريغات لأغراض التجارة أو البيع أو الكسب المادي، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله.</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => onTranscriptionComplete(transcriptionResult, file)}
                className="flex-1 py-3.5 bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 text-white rounded-xl font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                <Sparkles className="w-4.5 h-4.5" />
                <span>الانتقال للمحرر والتدقيق اللغوي الذكي</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ) : (
          /* STANDARD FORM CONTROLS: FILE PICKER AND LINK LOADER */
          <motion.div 
            key="form-view"
            className="space-y-6"
          >
            <h2 className="text-xl md:text-2xl font-black text-white flex items-center gap-3 font-serif relative z-10">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center border border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.3)]">
                <Mic className="w-5 h-5 text-blue-400" />
              </div>
              <span 
                className="bg-gradient-to-l from-white via-stone-100 to-blue-200 bg-clip-text text-transparent"
                style={{ WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
              >
                تحويل الصوت إلى نص
              </span>
            </h2>

            <div className="space-y-5 relative z-10">
              <div>
                <label className="block text-sm font-bold text-stone-200 mb-3 font-sans">اختر مصدر الملف</label>
                <div className="flex flex-wrap gap-2.5 mb-4">
                  {(['file', 'mic'] as const).map((type) => {
                    const isActive = sourceType === type;
                    return (
                      <button
                        key={type}
                        onClick={() => { setSourceType(type); if (type !== 'file') setFile(null); }}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                          isActive 
                            ? 'bg-gradient-to-r from-teal-500/20 to-blue-600/20 text-blue-300 border border-blue-500/40 shadow-[0_0_15px_rgba(56,189,248,0.2)]' 
                            : 'bg-white/5 hover:bg-white/10 text-stone-300 border border-white/5 hover:border-white/10'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-blue-400 animate-pulse' : 'bg-transparent'}`} />
                        {type === 'file' ? (
                          <span className="font-sans">رفع ملف صوتي</span>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Mic className="w-3.5 h-3.5 text-teal-400" />
                            <span className="font-sans">تسجيل بالميكروفون</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
                
                {sourceType === 'mic' ? (
                  <div className="bg-black/30 border border-white/10 rounded-xl p-6 text-center space-y-4">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-rose-500/20 border-2 border-rose-500 text-rose-400 animate-pulse shadow-[0_0_30px_rgba(244,63,94,0.4)]' : 'bg-blue-500/20 border border-blue-500/40 text-blue-400'}`}>
                        <Mic className="w-8 h-8" />
                      </div>
                      
                      {isRecording ? (
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-rose-400 animate-pulse">جاري التسجيل الصوتي المباشر...</p>
                          <p className="font-mono text-lg text-white font-black">
                            {Math.floor(recordingDuration / 60)}:{String(recordingDuration % 60).padStart(2, '0')}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-stone-300">
                          {file ? `تم تسجيل مقطع بنجاح (${(file.size / (1024 * 1024)).toFixed(2)} MB)` : 'انقر فوق زر التسجيل أدناه وابدأ بالكلام'}
                        </p>
                      )}
                    </div>

                    <div className="flex justify-center gap-3">
                      {!isRecording ? (
                        <button
                          type="button"
                          onClick={startRecording}
                          className="px-6 py-2.5 bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
                        >
                          <Mic className="w-4 h-4" />
                          <span>{file ? 'إعادة التسجيل' : 'بدء التسجيل'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="px-6 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer animate-pulse"
                        >
                          <X className="w-4 h-4" />
                          <span>إيقاف التسجيل</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label className="cursor-pointer flex flex-col items-center justify-center gap-2.5 px-4 py-7 bg-black/30 hover:bg-black/45 rounded-xl transition-all border border-dashed border-white/10 hover:border-blue-500/30 group shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] relative">
                    <Upload className="w-9 h-9 text-blue-400 group-hover:text-blue-300 transition-colors" />
                    <span className="text-xs font-black text-stone-200 group-hover:text-white transition-colors">
                      {file ? file.name : 'اسحب الملف الصوتي أو انقر للتصفح'}
                    </span>
                    {file && (
                      <span className="text-[10px] bg-blue-500/10 text-blue-300 border border-blue-500/20 px-2 py-0.5 rounded-full font-mono">
                        {(file.size / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    )}
                    <span className="text-[10px] text-stone-500 font-sans text-center">يدعم ملفات MP3, WAV, M4A حتى 250 ميجابايت (مع ضغط وتفريغ فائق السرعة عبر gemini-3.5-transcribe)</span>
                    <input type="file" className="hidden" onChange={handleFileChange} accept="audio/*,video/*,.wav,.ogg,.mp3,.m4a,.aac,.flac,.opus,.webm" />
                  </label>
                )}
              </div>

              {/* Network Quality Detector Widget */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 bg-black/40 px-4 py-3 rounded-xl border border-white/5 text-xs text-stone-300">
                <div className="flex items-center gap-1.5 font-sans font-bold">
                  {networkQuality === 'poor' ? (
                    <>
                      <WifiOff className="w-4 h-4 text-rose-400 animate-pulse" />
                      <span className="text-rose-300 font-serif font-black">جودة اتصال الإنترنت: ضعيفة</span>
                    </>
                  ) : networkQuality === 'good' ? (
                    <>
                      <Signal className="w-4 h-4 text-amber-400" />
                      <span className="text-amber-300 font-serif font-black">جودة اتصال الإنترنت: متوسطة</span>
                    </>
                  ) : (
                    <>
                      <Wifi className="w-4 h-4 text-teal-400 animate-pulse" />
                      <span className="text-teal-300 font-serif font-black">جودة اتصال الإنترنت: ممتازة</span>
                    </>
                  )}
                </div>
                <div className="text-[9px] text-stone-400 font-sans leading-relaxed text-right sm:text-left">
                  تتبع فوري ومستمر لزمن الاستجابة (RTT) بالمخدم
                </div>
              </div>

              {/* Smart alert suggestions for poor networks */}
              <div>
                {suggestedMode === 'compress_or_direct' && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-amber-500/10 border border-amber-500/20 text-stone-200 text-xs rounded-xl p-3.5 space-y-2.5 text-right relative overflow-hidden"
                  >
                    <div className="flex items-center gap-2 text-amber-400 font-serif font-black">
                      <AlertTriangle className="w-4.5 h-4.5 animate-pulse" />
                      <span>مقترحات ذكية لشبكتكم الضعيفة:</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-stone-300 pr-1 font-sans">
                      لقد رصدنا انخفاضاً ملحوظاً في اتصال الإنترنت لديكم، نقترح تعديل أحد تفضيلات الرفع لحماية الرفع من الفشل أو البطء:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 font-sans">
                      <label className="flex items-center gap-2.5 bg-white/5 hover:bg-white/10 p-2.5 rounded-lg cursor-pointer transition-colors border border-white/5 select-none text-right">
                        <input 
                          type="checkbox" 
                          checked={forceAggressiveCompress}
                          onChange={(e) => {
                            setForceAggressiveCompress(e.target.checked);
                            if (e.target.checked) setDirectUploadBypass(false);
                          }}
                          className="rounded border-white/20 text-amber-500 focus:ring-amber-500/20 bg-black/40 accent-amber-500 w-4.5 h-4.5 cursor-pointer"
                        />
                        <div className="flex flex-col">
                          <span className="font-bold text-[11px] text-white">الضغط الذكي الفائق (موصى به)</span>
                          <span className="text-[9px] text-stone-400 leading-normal">تقليل حجم الصوت لتقليص استهلاك الباقة</span>
                        </div>
                      </label>
                      
                      <label className="flex items-center gap-2.5 bg-white/5 hover:bg-white/10 p-2.5 rounded-lg cursor-pointer transition-colors border border-white/5 select-none text-right">
                        <input 
                          type="checkbox" 
                          checked={directUploadBypass}
                          onChange={(e) => {
                            setDirectUploadBypass(e.target.checked);
                            if (e.target.checked) setForceAggressiveCompress(false);
                          }}
                          className="rounded border-white/20 text-amber-500 focus:ring-amber-500/20 bg-black/40 accent-amber-500 w-4.5 h-4.5 cursor-pointer"
                        />
                        <div className="flex flex-col">
                          <span className="font-bold text-[11px] text-white">التحويل لنمط الرفع المباشر</span>
                          <span className="text-[9px] text-stone-400 leading-normal">تجاوز الضغط والبدء الفوري برفع الملف</span>
                        </div>
                      </label>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Automatic Correction Chain Option */}
              <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
                <input
                  type="checkbox"
                  id="send-to-correction"
                  checked={sendToCorrection}
                  onChange={(e) => setSendToCorrection(e.target.checked)}
                  className="rounded border-white/20 text-blue-500 focus:ring-blue-500/30 bg-black/40 w-4.5 h-4.5 accent-blue-500 cursor-pointer"
                />
                <label htmlFor="send-to-correction" className="text-xs md:text-sm font-bold text-stone-200 cursor-pointer select-none">
                  متابعة الصياغة والتصحيح اللغوي الذكي تلقائياً
                </label>
              </div>

              {/* Form Submission Button */}
              <button
                onClick={handleExtract}
                className="w-full py-4 bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 text-white rounded-xl font-bold transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] relative overflow-hidden"
              >
                <FileText className="w-4.5 h-4.5" />
                <span className="font-sans">ابدأ استخراج النصوص والتفريغ الآن</span>
              </button>

              {/* Error Box with Retry Option and advice */}
              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-300 text-xs font-serif leading-relaxed text-right space-y-2 relative">
                  <div className="flex items-center gap-2 text-red-400 font-black">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 text-red-400" />
                    <span>تنبيه لغوي / أمن الاتصال:</span>
                  </div>
                  <p className="font-sans text-stone-300 pr-6">{error}</p>
                  
                  {file && (
                    <div className="pt-2 flex justify-start">
                      <button
                        onClick={handleExtract}
                        className="px-3.5 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-white rounded-lg text-[10px] font-black transition-all border border-red-500/30 hover:border-red-500/50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Loader2 className="w-3 h-3 hover:animate-spin" />
                        <span>أعد محاولة الرفع الآمن (تستأنف الأجزاء تلقائياً)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
