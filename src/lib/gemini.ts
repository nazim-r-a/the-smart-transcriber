export type TemplateId = 'scholarly' | 'modern-lecture' | 'book-chapter' | 'summary-points' | 'custom';

export interface TemplateTypography {
  h1Font: string;
  h2Font: string;
  h3Font: string;
  bodyFont: string;
  h1FontName: string;
  h2FontName: string;
  h3FontName: string;
  bodyFontName: string;
}

export interface FormattingTemplate {
  id: TemplateId;
  name: string;
  badge: string;
  description: string;
  actionButtonText: string;
  iconName: 'BookOpen' | 'Mic' | 'BookMarked' | 'ListChecks' | 'SlidersHorizontal';
  typography: TemplateTypography;
  defaultOptions: Partial<ProcessOptions>;
  promptDirective: string;
}

export const FORMATTING_TEMPLATES: FormattingTemplate[] = [
  {
    id: 'scholarly',
    name: 'تحقيق تراثي / علمي',
    badge: 'تراثي ومحقق',
    description: 'تبويب علمي محكم، تخريج دقيق للآيات والأحاديث، تشكيل أواخر الكلم، وعناية فائقة بالحواشي السفلية.',
    actionButtonText: 'تنسيق وتحقيق علمي',
    iconName: 'BookOpen',
    typography: {
      h1Font: '"Aref Ruqaa", "Amiri", serif',
      h2Font: '"Amiri", serif',
      h3Font: '"Amiri", serif',
      bodyFont: '"Amiri", serif',
      h1FontName: 'عارف رقعة (Aref Ruqaa)',
      h2FontName: 'الأميري (Amiri)',
      h3FontName: 'الأميري (Amiri)',
      bodyFontName: 'الخط الأميري (Amiri)',
    },
    defaultOptions: {
      tashkeel: true,
      tashkeelType: 'partial',
      takhreej: true,
      formatting: true,
      removeTimestamps: true,
      quranFont: 'uthmanic',
    },
    promptDirective: `قالب التحقيق التراثي والعلمي:
- قم بهيكلة النص وتبويبه وفق المنهجية التراثية الرصينة: عناوين كبرى للمباحث والأبواب (#)، عناوين فرعية للمسائل (##)، ومطالب فرعية (###).
- ميز الآيات القرآنية بالشواهد الكريمة بوضعها حصراً بين أقواس مزهرة ﴿﴾ واضبط عزوها لسورها وأرقامها داخل معقوفتين [اسم السورة: رقم الآية] في نهاية الآية.
- ميز الأحاديث النبوية بوضعها حصراً بين أقواس اقتباس مزدوجة «» مع تخريج مختصر موثق للمصادر [رواه البخاري ومسلم وغيرهما].
- نسق الحواشي السفلية والهوامش التوثيقية بصيغة ^(1) أو في نهاية النص عند الحاجة.
- اضبط تشكيل أواخر الكلمات والعبارات التي قد يلتبس معناها مع الحفاظ الصارم على كل كلمة للمتحدث دون حذف.`,
  },
  {
    id: 'modern-lecture',
    name: 'تفريغ درس أو محاضرة معاصرة',
    badge: 'محاضرة معاصرة',
    description: 'صياغة فصيحة سلسة، تقسيم للمحاور والفقرات، تمييز الفوائد والأسئلة، وإزالة الفواصل الشفهية المربكة.',
    actionButtonText: 'تنسيق المحاضرة',
    iconName: 'Mic',
    typography: {
      h1Font: '"El Messiri", "Cairo", sans-serif',
      h2Font: '"Cairo", sans-serif',
      h3Font: '"Cairo", sans-serif',
      bodyFont: '"Noto Naskh Arabic", serif',
      h1FontName: 'المسيري (El Messiri)',
      h2FontName: 'كايرو (Cairo)',
      h3FontName: 'كايرو (Cairo)',
      bodyFontName: 'نسخ نموذجي (Noto Naskh)',
    },
    defaultOptions: {
      tashkeel: false,
      tashkeelType: 'partial',
      takhreej: true,
      formatting: true,
      removeTimestamps: true,
      quranFont: 'uthmanic',
    },
    promptDirective: `قالب تفريغ المحاضرة والدرس المعاصر:
- قسم حديث المحاضر إلى محاور وموضوعات متتابعة بعناوين معاصرة وجذابة تعبر عن متن كلامه بدقة (# للمحور الرئيسي، ## للعناوين الفرعية).
- نسق الفقرات بسلاسة مع علامات الترقيم (النقط، الفواصل، علامات الاستفهام)، وصوب الكلمات العامية إلى فصيحها دون مساس بالمحتوى.
- ميز الأسئلة والإجابات إن وجدت في فقرات أو كتل مستقلة لتوضيح مسار الحوار.
- أخرج النص كاملاً مسترسلاً دون أي بتر أو اختصار مخل.`,
  },
  {
    id: 'book-chapter',
    name: 'فصل كتاب / نشر مطبوع',
    badge: 'طباعة ونشر',
    description: 'إخراج مكتبي فاخر مهيأ للطباعة، فقرات منضبطة، فصول ومطالب متدرجة، واقتباسات مؤطرة بعناية.',
    actionButtonText: 'تنسيق كفصل كتاب',
    iconName: 'BookMarked',
    typography: {
      h1Font: '"Amiri", serif',
      h2Font: '"Markazi Text", "Amiri", serif',
      h3Font: '"Markazi Text", "Amiri", serif',
      bodyFont: '"Markazi Text", serif',
      h1FontName: 'الأميري (Amiri)',
      h2FontName: 'مركزي (Markazi Text)',
      h3FontName: 'مركزي (Markazi Text)',
      bodyFontName: 'مركزي (Markazi Text)',
    },
    defaultOptions: {
      tashkeel: true,
      tashkeelType: 'partial',
      takhreej: true,
      formatting: true,
      removeTimestamps: true,
      quranFont: 'uthmanic',
    },
    promptDirective: `قالب فصل كتاب ونشر مطبوع:
- نسق النص كفصل متكامل من كتاب مطبوع: عنوان الفصل الرئيسي (#)، المباحث (##)، والمطالب (###).
- نظم الفقرات بمسافات وتوزيع منطقي، مع تأطير الاقتباسات والأقوال في كتل مستقلة (>).
- نسق الهوامش والتوثيقات والإحالات المرجعية بنسق طباعي فاخر.
- التزم بالنص الأصلي كاملاً كما أملاه المتحدث دون أي نقص أو تبديل.`,
  },
  {
    id: 'summary-points',
    name: 'نقاط ورؤوس أقلام',
    badge: 'مبوب ومنظم',
    description: 'تنظيم محتوى الدرس في نقاط وعناصر مبوبة ومرقمة متتابعة تسهل الحفظ والمذاكرة دون تفريط في المحتوى.',
    actionButtonText: 'تنسيق في نقاط ورؤوس أقلام',
    iconName: 'ListChecks',
    typography: {
      h1Font: '"Cairo", sans-serif',
      h2Font: '"Cairo", sans-serif',
      h3Font: '"Cairo", sans-serif',
      bodyFont: '"Noto Naskh Arabic", serif',
      h1FontName: 'كايرو (Cairo)',
      h2FontName: 'كايرو (Cairo)',
      h3FontName: 'كايرو (Cairo)',
      bodyFontName: 'نسخ نموذجي (Noto Naskh)',
    },
    defaultOptions: {
      tashkeel: false,
      tashkeelType: 'partial',
      takhreej: true,
      formatting: true,
      removeTimestamps: true,
      quranFont: 'uthmanic',
    },
    promptDirective: `قالب نقاط ورؤوس أقلام:
- بوب محتوى النص في عناصر ونقاط متسلسلة ومرقمة (1. ، 2. أو - ) تسهل القراءة السريعة والمذاكرة.
- أبرز المفاهيم والمصطلحات والفوائد الأساسية بتغليظ الخط (**).
- احرص حرصاً تاماً على تضمين جميع أفكار وشواهد وأقوال المتحدث دون إغفال أي جزئية، فالهدف هو التبويب وليس الحذف أو التلخيص المخل.`,
  },
  {
    id: 'custom',
    name: 'مخصص / حر',
    badge: 'تخصيص يدوي',
    description: 'تحكم يدوي كامل في خيارات التشكيل والتخريج والخطوط والأوامر الإضافية حسب رغبتك الخاصة.',
    actionButtonText: 'ابدأ التنسيق',
    iconName: 'SlidersHorizontal',
    typography: {
      h1Font: '"Amiri", serif',
      h2Font: '"Cairo", sans-serif',
      h3Font: '"Cairo", sans-serif',
      bodyFont: '"Amiri", serif',
      h1FontName: 'الأميري (Amiri)',
      h2FontName: 'كايرو (Cairo)',
      h3FontName: 'كايرو (Cairo)',
      bodyFontName: 'الخط الأميري (Amiri)',
    },
    defaultOptions: {
      tashkeel: true,
      tashkeelType: 'partial',
      takhreej: true,
      formatting: true,
      removeTimestamps: true,
      quranFont: 'uthmanic',
    },
    promptDirective: '',
  },
];

export function getTemplateById(id?: TemplateId): FormattingTemplate {
  return FORMATTING_TEMPLATES.find((t) => t.id === id) || FORMATTING_TEMPLATES[0];
}

export interface ProcessOptions {
  tashkeel: boolean;
  tashkeelType: 'partial' | 'full' | 'ignore';
  takhreej?: boolean;
  formatting?: boolean;
  customPrompt?: string;
  quranFont?: 'uthmanic' | 'amiri-quran' | 'scheherazade' | 'amiri' | 'noto';
  removeTimestamps?: boolean;
  templateId?: TemplateId;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64Index = result.indexOf(',') + 1;
      resolve(result.substring(base64Index));
    };
    reader.onerror = error => reject(error);
  });
}

export function deduplicateRepetitiveLoopsClient(text: string): string {
  if (!text || typeof text !== "string" || text.trim().length < 5) return text;

  // 1. Remove AI meta/boilerplate header & footer lines without destroying text structure
  const lines = text.split('\n');
  const cleanedLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (
      /^(الملف|المقطع|التسجيل)\s+الصوتي\s+تم\s+(الانتهاء\s+من\s+)?تفريغه/i.test(trimmed) ||
      /^تم\s+(الانتهاء\s+من\s+)?تفريغ\s+(النص\s+الخاص\s+بـ?)?(الملف|المقطع|التسجيل)/i.test(trimmed) ||
      /^(تفريغ|نص)\s+(الملف|المقطع|التسجيل)\s+الصوتي:?$/i.test(trimmed) ||
      /^(النص\s+(الخاص\s+بـ?|المفرغ\s+من\s+)?(الملف|المقطع|التسجيل)\s+الصوتي:?)$/i.test(trimmed) ||
      /^(تكرار\s+النص\s+(الخاص\s+بـ?)?(الملف|المقطع|التسجيل)\s+الصوتي)/i.test(trimmed) ||
      /^(إليك\s+(تفاصيل\s+|تفريغ\s+|نص\s+)?(الملف|المقطع|التسجيل)\s+الصوتي:?)$/i.test(trimmed) ||
      /^(هذا\s+هو\s+(تفريغ\s+|نص\s+)?(الملف|المقطع|التسجيل)\s+الصوتي:?)$/i.test(trimmed)
    ) {
      continue;
    }
    cleanedLines.push(line);
  }

  const textWithoutMeta = cleanedLines.join('\n');

  // 2. Process paragraphs preserving ALL line breaks and paragraph spacing
  const parts = textWithoutMeta.split(/(\n+)/);

  const processedParts = parts.map((part) => {
    // If this part is a newline sequence, preserve it exactly as is
    if (/^\n+$/.test(part)) return part;
    if (!part.trim()) return part;

    let p = part;

    // Remove severe word stutter (word repeated 4+ times consecutively)
    p = p.replace(/([\u0600-\u06FFa-zA-Z0-9_]+)(?:\s+\1){3,}/gu, '$1');

    // Multi-word phrase loop detection: specifically target AI infinite repetition loops
    const words = p.split(/\s+/).filter(Boolean);
    if (words.length < 6) return p;

    let i = 0;
    const resultWords: string[] = [];
    while (i < words.length) {
      let matched = false;
      const maxW = Math.min(25, Math.floor((words.length - i) / 3));

      for (let w = 2; w <= maxW; w++) {
        const phrase = words.slice(i, i + w).join(' ');
        let count = 1;
        let nextPos = i + w;

        while (nextPos + w <= words.length) {
          if (words.slice(nextPos, nextPos + w).join(' ') === phrase) {
            count++;
            nextPos += w;
          } else {
            break;
          }
        }

        // Only collapse if repeating 3 or more times (AI degenerate loop),
        // or 2 times for very long phrase structures (>= 8 words)
        if (count >= 3 || (w >= 8 && count >= 2)) {
          for (let k = i; k < i + w; k++) {
            resultWords.push(words[k]);
          }
          i = nextPos;
          matched = true;
          break;
        }
      }

      if (!matched) {
        resultWords.push(words[i]);
        i++;
      }
    }

    return resultWords.join(' ');
  });

  return processedParts.join('').trim();
}

// Robust chunk reader helper to process newline-delimited JSON line streams
async function readResponseBodyStream(
  response: Response,
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void,
  onProgress?: (progress: number) => void
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("لا يمكن قراءة مجرى تدفق البيانات المرتجع من الخادم.");
  }

  const decoder = new TextDecoder("utf-8");
  let buffer = '';
  let fullResultText = '';
  let finalDeliveredText: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || ''; // Keep partial line in buffer

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line);
        if (parsed.type === 'chunk') {
          const chunk = parsed.content || '';
          fullResultText += chunk;
          onChunk(chunk);
        } else if (parsed.type === 'final') {
          finalDeliveredText = parsed.content;
        } else if (parsed.type === 'status') {
          onStatus?.(parsed.content);
        } else if (parsed.type === 'progress') {
          onProgress?.(parsed.content);
        } else if (parsed.type === 'error') {
          throw new Error(parsed.content);
        }
      } catch (e: any) {
        if (e.message && e.message.includes('JSON')) {
          console.warn("Skip non-NDJSON lines:", line);
        } else {
          throw e;
        }
      }
    }
  }

  // Parse remaining line in buffer if present after stream ends
  if (buffer.trim()) {
    try {
      const parsed = JSON.parse(buffer);
      if (parsed.type === 'chunk') {
        const chunk = parsed.content || '';
        fullResultText += chunk;
        onChunk(chunk);
      } else if (parsed.type === 'final') {
        finalDeliveredText = parsed.content;
      } else if (parsed.type === 'status') {
        onStatus?.(parsed.content);
      } else if (parsed.type === 'progress') {
        onProgress?.(parsed.content);
      } else if (parsed.type === 'error') {
        throw new Error(parsed.content);
      }
    } catch (e: any) {
      if (!e.message || !e.message.includes('JSON')) {
        throw e;
      }
    }
  }

  const rawResult = finalDeliveredText !== null ? finalDeliveredText : fullResultText;
  return deduplicateRepetitiveLoopsClient(rawResult);
}

async function handleResponseError(response: Response, defaultMessage: string): Promise<never> {
  const errText = await response.text().catch(() => '');
  // Detect 413 payload too large errors (Cloud Run 32MB payload network limit)
  if (response.status === 413 || errText.includes('413') || errText.includes('Too Large') || errText.includes('<html>')) {
    throw new Error('حجم الملف المرفوع يتجاوز الحد الأقصى لشبكة الخادم السحابي. قمنا برفع الحد الأقصى إلى 50 ميجابايت باستعمال الضغط الذكي؛ يرجى التأكد من تشغيل الضغط التلقائي أو فحص جودة اتصال شبكتك أو استخدام صيغ صوتية مضغوطة مسبقاً (مثل MP3 بمعدل بت منخفض).');
  }
  
  // Clean up other potential HTML tags to ensure no raw HTML leakage.
  if (errText.includes('<html>')) {
    const textMatch = errText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    throw new Error(textMatch || defaultMessage);
  }
  throw new Error(errText || defaultMessage);
}

export async function processArabicText(
  text: string, 
  options: ProcessOptions,
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void
): Promise<string> {
  onStatus?.('جارٍ تحويل ومعالجة طلبك للخادم...');
  
  const response = await fetch('/api/gemini/process-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text, options }),
  });

  if (!response.ok) {
    await handleResponseError(response, 'فشل الاتصال بالخادم لمعالجة النص العربي.');
  }

  return readResponseBodyStream(response, onChunk, onStatus);
}

export async function transcribeAudio(
  file: File,
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void,
  onProgress?: (progress: number) => void,
  onRetryRequired?: (
    chunkIndex: number,
    totalChunks: number,
    errorMsg: string,
    retry: () => void,
    cancel: () => void
  ) => void,
  onChunksInit?: (total: number) => void,
  onChunkProgress?: (index: number, status: 'pending' | 'uploading' | 'success' | 'failed', progress: number) => void,
  signal?: AbortSignal
): Promise<string> {
  const isLargeFile = file.size > 20 * 1024 * 1024; // Use chunked upload if file is larger than 20MB

  if (isLargeFile) {
    onStatus?.('الملف كبير نسبيًا؛ جارٍ تهيئة التجزئة لضمان رفع مستقر ومقاوم للانقطاع...');
    onProgress?.(5);

    // Dynamically calculate chunk size targeting at most 3-4 chunks for fast, annoyance-free uploads
    const minChunkSize = 10 * 1024 * 1024; // 10MB
    const maxChunkSize = 15 * 1024 * 1024; // 15MB
    const targetChunks = 3;
    const chunkSize = Math.min(maxChunkSize, Math.max(minChunkSize, Math.ceil(file.size / targetChunks)));
    const totalChunks = Math.ceil(file.size / chunkSize);
    
    // Call chunks initialization callback
    onChunksInit?.(totalChunks);
    
    // Deterministic upload ID based on file size, last modified, and name
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '').slice(-30);
    const uploadId = `upload-${file.size}-${file.lastModified}-${sanitizedName}`;
    let finalFileId = '';
    
    let uploadedChunks: number[] = [];
    try {
      const statusRes = await fetch(`/api/upload-status?uploadId=${uploadId}&totalChunks=${totalChunks}`);
      if (statusRes.ok) {
        const data = await statusRes.json();
        if (data.uploadedChunks && Array.isArray(data.uploadedChunks)) {
          uploadedChunks = data.uploadedChunks;
        }
      }
    } catch (e) {
      console.warn("Failed to check upload status for resume", e);
    }

    if (uploadedChunks.length > 0 && uploadedChunks.length < totalChunks) {
      onStatus?.(`استكمال الرفع من حيث توقف... تم رفع ${uploadedChunks.length} أجزاء سابقاً`);
    }

    // Pre-initialize status for all chunks
    for (let j = 0; j < totalChunks; j++) {
      if (uploadedChunks.includes(j)) {
        onChunkProgress?.(j, 'success', 100);
      } else {
        onChunkProgress?.(j, 'pending', 0);
      }
    }

    for (let i = 0; i < totalChunks; i++) {
      if (uploadedChunks.includes(i)) {
        console.log(`Skipping chunk ${i} as it's already uploaded on the server`);
        onChunkProgress?.(i, 'success', 100);
        onProgress?.(5 + Math.round((i / totalChunks) * 55));
        continue; // Skip already uploaded chunk
      }

      onStatus?.(`جارٍ رفع الجزء ${i + 1} من ${totalChunks}...`);
      onChunkProgress?.(i, 'uploading', 35);
      onProgress?.(5 + Math.round((i / totalChunks) * 50)); // 5% to 55%

      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, file.size);
      const chunkBlob = file.slice(start, end);
      const chunkFile = new File([chunkBlob], `chunk-${i}.bin`, { type: 'application/octet-stream' });

      let retryCount = 0;
      const maxRetries = 3;
      let success = false;
      let lastError: any = null;

      while (retryCount < maxRetries && !success) {
        try {
          const chunkFormData = new FormData();
          // Always append text fields before the file stream so parsers read text fields first
          chunkFormData.append('uploadId', uploadId);
          chunkFormData.append('chunkIndex', i.toString());
          chunkFormData.append('totalChunks', totalChunks.toString());
          chunkFormData.append('fileName', file.name);
          chunkFormData.append('file', chunkFile, `chunk-${i}.bin`);

          const r = await fetch('/api/upload-chunk', {
            method: 'POST',
            body: chunkFormData,
            signal,
          });

          if (!r.ok) {
            let errorMsg = `استجابة الخطأ من السيرفر بترميز: ${r.status}`;
            try {
              const errBody = await r.json();
              if (errBody && errBody.error) {
                errorMsg = errBody.error;
              }
            } catch (_) {}
            throw new Error(errorMsg);
          }

          const resData = await r.json();
          if (resData.completed) {
            finalFileId = resData.fileId;
          }
          success = true;
          onChunkProgress?.(i, 'success', 100);
        } catch (error: any) {
          retryCount++;
          lastError = error;
          console.warn(`Chunk ${i} upload failed (try ${retryCount}/${maxRetries}):`, error);
          if (retryCount < maxRetries) {
            onChunkProgress?.(i, 'uploading', 10 + retryCount * 25);
            onStatus?.(`فشلت محاولة رفع الجزء المقتطع رقم ${i + 1} بسبب ضعف شبكة الاتصال بالمخدم؛ وجارٍ إعادة المحاولة آلياً... محاولة (${retryCount}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, 2500)); // wait 2.5s before retry
          }
        }
      }

      if (!success) {
        onChunkProgress?.(i, 'failed', 0);
        if (onRetryRequired) {
          const errorDetail = lastError?.message || 'انقطاع أو ضعف شديد في شبكة اتصال الإنترنت المتاحة';
          onStatus?.(`تعذر الرفع التلقائي للجزء ${i + 1} بعد محاولات متعددة. بانتظار التأكيد اللغوي اليدوي لشبكتكم...`);
          
          await new Promise<void>((resolve, reject) => {
            onRetryRequired(
              i + 1,
              totalChunks,
              errorDetail,
              () => {
                resolve();
              },
              () => {
                reject(new Error(`تم إلغاء معالجة واستئناف الملف بواسطة الباحث عند الجزء رقم ${i + 1}`));
              }
            );
          });
          
          // Decrement 'i' because it will increment at the end of loop iteration, so we retry the same index!
          i--;
          continue;
        } else {
          throw new Error(`فشل رفع الجزء رقم ${i + 1} من الملف بعد عدة محاولات: ${lastError?.message || 'خطأ اتصال بالشبكة'}`);
        }
      }
    }

    try {
      const finishRes = await fetch('/api/upload-finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uploadId,
          totalChunks,
          fileName: file.name
        })
      });
      if (finishRes.ok) {
        const finishData = await finishRes.json();
        if (finishData.completed && finishData.fileId) {
          finalFileId = finishData.fileId;
        }
      }
    } catch (e) {
      console.warn("Failed to call upload-finish manually, relying on fallback...", e);
    }

    if (!finalFileId) {
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase() || '.mp3';
      const safeExt = /^\.[a-zA-Z0-9]+$/.test(ext) ? ext : '.mp3';
      finalFileId = `${uploadId}${safeExt}`;
    }

    onStatus?.('اكتمل رفع كافة أجزاء الملف بنجاح! وجارٍ معالجة الصوت بالذكاء الاصطناعي وتفريغه...');
    onProgress?.(65);

    const response = await fetch('/api/gemini/transcribe-audio', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fileId: finalFileId,
        fileName: file.name,
        mimeType: file.type
      }),
      signal,
    });

    if (!response.ok) {
      await handleResponseError(response, 'فشل الخادم في تفريغ المحتوى الصوتي المرفوع بالتجزئة.');
    }

    return readResponseBodyStream(response, onChunk, onStatus, onProgress);
  } else {
    // Normal single upload flow for small files
    onStatus?.('جارٍ رفع وتدقيق الملف الصوتي إلى الخادم...');
    onProgress?.(5);

    const formData = new FormData();
    const fileExt = file.name.substring(file.name.lastIndexOf('.')) || '.mp3';
    const asciiSafeName = `upload-${Date.now()}${fileExt.toLowerCase()}`;
    formData.append('file', file, asciiSafeName);
    formData.append('fileName', file.name);
    formData.append('mimeType', file.type);

    const response = await fetch('/api/gemini/transcribe-audio', {
      method: 'POST',
      body: formData,
      signal,
    });

    if (!response.ok) {
      await handleResponseError(response, 'فشل الاتصال بالخادم للتفريغ الصوتي.');
    }

    return readResponseBodyStream(response, onChunk, onStatus, onProgress);
  }
}

export async function analyzeImage(
  file: File,
  highQuality: boolean,
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void,
  onProgress?: (progress: number) => void
): Promise<string> {
  onStatus?.('جارٍ رفع الصورة والتحليل الرقمي البصري...');
  onProgress?.(5);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('highQuality', highQuality ? 'true' : 'false');

  const response = await fetch('/api/gemini/analyze-image', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    await handleResponseError(response, 'فشل الاتصال بالخادم للتحليل البصري للصورة.');
  }

  return readResponseBodyStream(response, onChunk, onStatus, onProgress);
}

export async function analyzePDF(
  file: File,
  pages: number[],
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void,
  onProgress?: (progress: number) => void
): Promise<string> {
  onStatus?.('جارٍ رفع مستند الـ PDF واستخلاص صفحاته...');
  onProgress?.(5);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('pages', JSON.stringify(pages));

  const response = await fetch('/api/gemini/analyze-pdf', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    await handleResponseError(response, 'فشل الاتصال بالخادم للتحليل الهيكلي لملف الـ PDF.');
  }

  return readResponseBodyStream(response, onChunk, onStatus, onProgress);
}

export interface ScientificCitation {
  id: string;
  originalClaim: string;
  contentType: 'hadith' | 'athar' | 'quran' | 'tafsir' | 'fiqh' | 'aqeedah' | 'history' | 'scholar_quote' | 'terminology' | 'general';
  contentTypeLabel: string;
  searchQuery: string;
  sourceDomain: string;
  sourceUrl?: string;
  sourceTitle?: string;
  bookTitle?: string;
  author?: string;
  volumeAndPage?: string;
  extractedInfo?: string;
  suggestedFootnote: string;
  status: 'verified' | 'unverified';
  confidence: 'high' | 'medium' | 'low';
}

export async function verifyScientificCitations(
  text: string,
  options?: { preferredDomain?: string }
): Promise<ScientificCitation[]> {
  const response = await fetch('/api/gemini/verify-scientific-citations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text, options }),
  });

  if (!response.ok) {
    await handleResponseError(response, 'فشل الاتصال بخدمة التحقق والتوثيق العلمي.');
  }

  const data = await response.json();
  return data.citations || [];
}

export interface ManualCitationSearchResult {
  id: string;
  selectedText: string;
  operationType: string;
  operationTypeLabel: string;
  bookTitle?: string;
  author?: string;
  volumeAndPage?: string;
  hadithNumber?: string;
  chapter?: string;
  matchedSnippet?: string;
  sourceUrl?: string;
  sourceDomain: string;
  suggestedFootnote: string;
  confidence: 'high' | 'medium' | 'low';
  isVerified: boolean;
  statusText: string;
}

export async function searchManualCitation(
  selectedText: string,
  options?: {
    operationType?: 'auto' | 'hadith' | 'quote' | 'athar' | 'book' | 'fact';
    customKeywords?: string;
  }
): Promise<ManualCitationSearchResult> {
  const response = await fetch('/api/gemini/search-manual-citation', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ selectedText, options }),
  });

  if (!response.ok) {
    await handleResponseError(response, 'فشل الاتصال بخدمة البحث والتخريج اليدوي.');
  }

  const data = await response.json();
  return data.result;
}


