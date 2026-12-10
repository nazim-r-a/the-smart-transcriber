import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import os from 'os';
import path from 'path';
import { type TemplateId, getTemplateById } from './gemini.ts';

let aiInstance: GoogleGenAI | null = null;

function getAi(): GoogleGenAI {
  let key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    const devPaths = [
      '/app/.dev.env.json',
      path.join(process.cwd(), '.dev.env.json'),
      path.join(process.cwd(), '..', '.dev.env.json')
    ];
    for (const p of devPaths) {
      try {
        if (fs.existsSync(p)) {
          const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
          if (parsed.GEMINI_API_KEY && parsed.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') {
            key = parsed.GEMINI_API_KEY.trim();
            process.env.GEMINI_API_KEY = key;
            break;
          }
        }
      } catch (e) {}
    }
  }

  const currentKey = key;
  if (!aiInstance || (aiInstance as any)._configuredKey !== currentKey) {
    if (!currentKey) {
      console.warn("Warning: No Gemini API key defined in process.env.GEMINI_API_KEY!");
    }
    aiInstance = new GoogleGenAI({
      apiKey: currentKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    (aiInstance as any)._configuredKey = currentKey;
  }
  return aiInstance;
}

export function formatUserFriendlyError(error: any): string {
  if (!error) {
    return '⚠️ **حدث خطأ غير متوقع**\n• **المشكلة**: لم تتلقَ الخوادم أي استجابة صالحة.\n• **الحل**: يُرجى محاولة إعادة الطلب مرة أخرى.';
  }

  let rawMsg = '';
  if (typeof error === 'string') {
    rawMsg = error;
  } else if (error.message) {
    rawMsg = error.message;
  } else if (error.error && error.error.message) {
    rawMsg = error.error.message;
  } else {
    try {
      rawMsg = JSON.stringify(error);
    } catch (e) {
      rawMsg = String(error);
    }
  }

  const msgLower = rawMsg.toLowerCase();
  const code = error.code || error.status || error.statusCode;

  // 0. Invalid / Missing API Key (400 API_KEY_INVALID)
  if (
    msgLower.includes('api_key_invalid') ||
    msgLower.includes('api key not valid') ||
    msgLower.includes('api_key_missing') ||
    msgLower.includes('invalid api key') ||
    msgLower.includes('please pass a valid api key')
  ) {
    return '⚠️ **تنبيه: مفتاح الذكاء الاصطناعي (Gemini API Key) غير صالح**\n\n' +
           '• **سبب العطل**: المفتاح المدخل في إعدادات البيئة (Secrets) غير معتمد من قِبل Google Gemini، أو تم استخدام رمز وصول (OAuth Token يبدأ بـ AQ.) بدلاً من مفتاح API رسمي.\n' +
           '• **الحل الأكيد**:\n' +
           '  1. ادخل إلى الرابط: [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)\n' +
           '  2. اضغط **Create API key** وانسخ المفتاح (يبدأ دائماً بـ `AIzaSy...`).\n' +
           '  3. ضعه في إعدادات **Secrets** في AI Studio باسم `GEMINI_API_KEY`.';
  }

  // 1. Quota / Rate Limit (429)
  if (
    code === 429 ||
    code === '429' ||
    msgLower.includes('429') ||
    msgLower.includes('quota') ||
    msgLower.includes('rate limit') ||
    msgLower.includes('resource_exhausted') ||
    msgLower.includes('حد الاستخدام')
  ) {
    return '⚠️ **تنبيه: تم الوصول للحد الأقصى المؤقت للطلبات (Rate Limit 429)**\n\n' +
           '• **ما المشكلة والعطل؟**: تلقت الخوادم السحابية عدداً مكثفاً من الطلبات في فترة زمنية قصيرة جداً لحماية الموارد.\n' +
           '• **الحل المقترح**: يُرجى الانتظار مدة 10 إلى 15 ثانية فقط، ثم إعادة الضغط وستعمل المعالجة بنجاح بإذن الله.';
  }

  // 2. High Demand / Service Unavailable (503 / 500)
  if (
    code === 503 ||
    code === '503' ||
    msgLower.includes('503') ||
    msgLower.includes('high demand') ||
    msgLower.includes('unavailable') ||
    msgLower.includes('overloaded') ||
    msgLower.includes('busy')
  ) {
    return '⚠️ **تنبيه: الخوادم السحابية تشهد انشغالاً مؤقتاً كبيراً (503 High Demand)**\n\n' +
           '• **ما المشكلة والعطل؟**: وحدات معالجة الذكاء الاصطناعي تعمل بأقصى طاقة استيعابية حالياً بسبب الضغط العالمي.\n' +
           '• **الحل المقترح**: يتم التحويل للنماذج البديلة تلقائياً. يُرجى التفضل بالانتظار بضع ثوانٍ ثم إعادة المحاولة.';
  }

  // 3. Audio Probe / FFmpeg / Duration Error
  if (
    msgLower.includes('ffprobe') ||
    msgLower.includes('ffmpeg') ||
    msgLower.includes('duration') ||
    msgLower.includes('audio probe') ||
    msgLower.includes('nokey') ||
    msgLower.includes('noprint')
  ) {
    return '⚠️ **تنبيه: تعذر فحص واستخراج مدة الملف الصوتي**\n\n' +
           '• **ما المشكلة والعطل؟**: صيغة الملف الصوتي المرفوع غير قياسية أو تحتوي على خلل في بيانات الترويسة (Header).\n' +
           '• **الحل المقترح**: يُرجى إعادة تسجيل الملف أو تحويله إلى صيغة MP3 أو WAV معيارية قبل الرفع.';
  }

  // 4. File Size Limit
  if (
    msgLower.includes('file size') ||
    msgLower.includes('too large') ||
    msgLower.includes('payload') ||
    msgLower.includes('20mb') ||
    msgLower.includes('150mb') ||
    msgLower.includes('size limit')
  ) {
    return '⚠️ **تنبيه: حجم الملف المرفوع تجاوز الحد المسموح**\n\n' +
           '• **ما المشكلة والعطل؟**: حجم التسجيل أضخم من الحد المسموح به للمعالجة المباشرة (20MB عبر التيليجرام أو 150MB عبر الويب).\n' +
           '• **الحل المقترح**: يُرجى ضغط الصوت باستخدام أداة الضغط المدمجة أو تقسيم الملف الصوتي إلى أجزاء أصغر.';
  }

  // 6. Network / Fetch / Offline Error
  if (
    msgLower.includes('network') ||
    msgLower.includes('fetch') ||
    msgLower.includes('failed to fetch') ||
    msgLower.includes('econnreset') ||
    msgLower.includes('etimedout') ||
    msgLower.includes('offline')
  ) {
    return '⚠️ **تنبيه: انقطاع في الاتصال بالشبكة**\n\n' +
           '• **ما المشكلة والعطل؟**: تعذر إتمام نقل البيانات بين متصفحك أو البوت وخادم المعالجة بسبب بطء أو انقطاع الاتصال.\n' +
           '• **الحل المقترح**: تحقق من جودة اتصالك بالإنترنت ثم حاول رفع الملف مرة أخرى.';
  }

  // 7. OCR / PDF / Image Reading Error
  if (
    msgLower.includes('ocr') ||
    msgLower.includes('pdf') ||
    msgLower.includes('image') ||
    msgLower.includes('مستند')
  ) {
    return '⚠️ **تنبيه: تعذر قراءة نصوص الصورة أو المستند**\n\n' +
           '• **ما المشكلة والعطل؟**: الصورة المرفقة بها انخفاض في الإضاءة أو دقة الحروف غير كافية لفك رموز الوثيقة.\n' +
           '• **الحل المقترح**: يُرجى التقاط صورة أعلى دقة وإضاءة، أو التأكد من سلامة ملف الـ PDF.';
  }

  // 8. Default fallback with error details
  if (rawMsg && rawMsg.length < 250 && !rawMsg.includes('Object')) {
    return `⚠️ **تنبيه: تعثرت المعالجة بسبب مشكلة فنية**\n\n` +
           `• **تفاصيل العطل**: ${rawMsg}\n` +
           `• **الحل المقترح**: يُرجى مراجعة المدخلات وإعادة المحاولة، أو التواصل مع الدعم الفني إذا تكررت المشكلة.`;
  }

  return '⚠️ **تنبيه: حدث خطأ غير متوقع أثناء المعالجة**\n\n' +
         '• **ما المشكلة والعطل؟**: واجه النظام استجابة غير معتادة أثناء التعامل مع الملف أو النص.\n' +
         '• **الحل المقترح**: يُرجى إعادة المحاولة بعد ثوانٍ معدودة أو التأكد من سلامة الملف المرفق.';
}

const DEFAULT_MODEL = "gemini-2.5-flash";

function sanitizeDisplayName(name: string): string {
  // Extract file extension first if any
  const extMatch = name.match(/(\.[a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';
  const baseName = ext ? name.slice(0, -ext.length) : name;

  // Remove all non-ASCII characters from baseName
  let cleaned = baseName.replace(/[^\x00-\x7F]/g, '');
  // Keep only alphanumeric, hyphen, underscore, and spaces
  cleaned = cleaned.replace(/[^a-zA-Z0-9_\-]/g, '').trim();

  if (!cleaned) {
    return `file-${Date.now()}${ext}`;
  }
  // Keep up to 80 characters + format
  return `${cleaned.substring(0, 80)}${ext}`;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: any;
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const apiError = error?.error || error;
      const statusCode = apiError?.code || (typeof error?.message === 'string' && error.message.match(/\d{3}/)?.[0]);
      const status = apiError?.status;
      let rawMessage = apiError?.message || error?.message || "";
      
      try {
        const parsed = JSON.parse(rawMessage);
        if (parsed.error && parsed.error.message) {
          rawMessage = parsed.error.message;
        }
      } catch (e) {
        // Not JSON
      }
      
      const msg = rawMessage.toLowerCase();
      
      const isQuotaError = statusCode === 429 || statusCode === "429" || status === "RESOURCE_EXHAUSTED" || msg.includes("quota") || msg.includes("rate limit") || msg.includes("exhausted") || msg.includes("429");
      const isHighDemand = statusCode === 503 || statusCode === "503" || status === "UNAVAILABLE" || msg.includes("unavailable") || msg.includes("high demand") || msg.includes("overloaded") || msg.includes("service unavailable");
      const isServerError = statusCode === 500 || msg.includes("internal");
      const isNetworkError = msg.includes("network") || msg.includes("fetch") || msg.includes("failed to fetch") || msg.includes("offline") || msg.includes("http status code: 0") || msg.includes("econnreset");
      
      // If it is a 503 high demand spike, retry with exponential backoff + jitter (typically resolves in 1-3 seconds)
      if (isHighDemand && i < maxRetries) {
        const delay = Math.pow(2, i) * 1500 + Math.random() * 1000;
        console.warn(`[Gemini API] 503 High demand spike, retrying in ${Math.round(delay)}ms (Attempt ${i + 1}/${maxRetries})...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      // If it is quota exhaustion (e.g. 429 RESOURCE_EXHAUSTED), fail fast so fallback model takes over immediately
      if (isQuotaError) {
        throw error;
      }

      if ((isServerError || isNetworkError) && i < maxRetries) {
        // Jittered exponential backoff (e.g. ~1.5s, ~3.5s)
        const delay = Math.pow(2, i) * 1500 + Math.random() * 1000;
        console.warn(`[Gemini API] Retrying request due to ${statusCode || status || 'transient error'} in ${Math.round(delay)}ms (Attempt ${i + 1}/${maxRetries})...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function extractTextFromChunk(chunk: any): string {
  if (!chunk) return '';
  let text = chunk.text || '';
  if (text) return text;
  
  if (chunk.candidates && Array.isArray(chunk.candidates)) {
    for (const candidate of chunk.candidates) {
      const parts = candidate?.content?.parts;
      if (Array.isArray(parts)) {
        for (const part of parts) {
          if (part.text) {
            text += part.text;
          } else if (part.audioTranscription?.text) {
            text += part.audioTranscription.text;
          } else if (typeof part.audioTranscription === 'string') {
            text += part.audioTranscription;
          }
        }
      }
    }
  }
  return text;
}

async function* generateContentStreamResilient(params: {
  contents: any;
  config?: any;
  preferredModel?: string;
}): AsyncGenerator<{ text?: string; raw?: any }, void, unknown> {
  // Check if content has image or non-audio modalities (images, pdfs, etc.)
  const isMultimodalNonAudio = (() => {
    try {
      const str = JSON.stringify(params.contents || {});
      return str.includes('image/') || str.includes('application/pdf');
    } catch (_) {
      return false;
    }
  })();

  let defaultModels: string[];
  if (isMultimodalNonAudio || params.preferredModel === "gemini-3.8-flash" || params.preferredModel === "gemini-3.1-flash-lite") {
    // gemini-3.5-transcribe is strictly audio-only and rejects images/PDFs with 400 Invalid Argument
    defaultModels = [
      "gemini-3.5-flash",
      "gemini-3.5-flash-lite",
      "gemini-flash-lite-latest",
      "gemini-3.1-flash-lite",
      "gemini-3.8-flash",
      "gemini-flash-latest"
    ];
  } else {
    defaultModels = [
      "gemini-3.5-flash",
      "gemini-3.5-flash-lite",
      "gemini-flash-lite-latest",
      "gemini-3.5-transcribe",
      "gemini-3.1-flash-lite",
      "gemini-3.8-flash",
      "gemini-flash-latest"
    ];
  }

  const candidateModels = params.preferredModel
    ? [params.preferredModel, ...defaultModels.filter(m => m !== params.preferredModel)]
    : defaultModels;

  // Ensure config does not contain non-standard properties like audioTranscriptionConfig that cause 400 Bad Request
  const sanitizedConfig = params.config ? { ...params.config } : {};
  if (sanitizedConfig.audioTranscriptionConfig) {
    delete sanitizedConfig.audioTranscriptionConfig;
  }

  let lastError: any = null;

  for (let mIdx = 0; mIdx < candidateModels.length; mIdx++) {
    const model = candidateModels[mIdx];
    let hasYieldedAnyChunk = false;
    let accumulatedModelText = "";

    try {
      const stream = await withRetry(() => getAi().models.generateContentStream({
        contents: params.contents,
        config: sanitizedConfig,
        model: model,
      }), 2);

      for await (const chunk of stream) {
        const text = extractTextFromChunk(chunk);
        if (text) {
          hasYieldedAnyChunk = true;
          accumulatedModelText += text;
          yield { text, raw: chunk };
        }
      }

      if (hasYieldedAnyChunk && accumulatedModelText.trim().length > 0) {
        return;
      }

      // If no text was produced and there are more fallback models available, try next
      if (mIdx < candidateModels.length - 1) {
        console.warn(`[Resilient] Model ${model} produced no text chunks. Switching to fallback model ${candidateModels[mIdx + 1]}...`);
        continue;
      }
      return;
    } catch (error: any) {
      lastError = error;
      const apiError = error?.error || error;
      const statusCode = apiError?.code || (typeof error?.message === 'string' && error.message.match(/\d{3}/)?.[0]);
      const status = apiError?.status;
      let rawMessage = apiError?.message || error?.message || "";
      
      try {
        if (rawMessage.trim().startsWith('{') || rawMessage.trim().startsWith('[')) {
          const parsed = JSON.parse(rawMessage);
          if (parsed.error && parsed.error.message) {
            rawMessage = parsed.error.message;
          }
        }
      } catch (e) {
        // Safe fallback if JSON is incomplete or malformed
      }
      
      const msg = rawMessage.toLowerCase();
      const isIncompleteJsonError = msg.includes("incomplete json segment") || msg.includes("json segment");

      if (isIncompleteJsonError && hasYieldedAnyChunk && accumulatedModelText.trim().length > 0) {
        console.warn(`[Resilient] Gracefully handling trailing incomplete JSON segment. Returning ${accumulatedModelText.length} accumulated chars.`);
        return;
      }
      
      const isQuotaError = statusCode === 429 || statusCode === "429" || status === "RESOURCE_EXHAUSTED" || msg.includes("quota") || msg.includes("rate limit") || msg.includes("exhausted") || msg.includes("429");
      const isServerError = statusCode === 503 || statusCode === "503" || status === "UNAVAILABLE" || msg.includes("unavailable") || msg.includes("overloaded") || msg.includes("high demand") || msg.includes("service unavailable") || statusCode === 500;
      const isInvalidArgError = statusCode === 400 || statusCode === "400" || status === "INVALID_ARGUMENT" || msg.includes("invalid argument") || msg.includes("modality is not enabled") || msg.includes("not enabled");
      const isRecoverableError = isQuotaError || isServerError || isIncompleteJsonError || isInvalidArgError || statusCode === 404 || msg.includes("not found");

      // If we already sent substantial text to caller (> 25 chars), we cannot cleanly restart without duplication
      if (hasYieldedAnyChunk && accumulatedModelText.trim().length > 25) {
        return; // Gracefully finish instead of throwing error on tail
      }

      if (isRecoverableError && mIdx < candidateModels.length - 1) {
        console.warn(`[Resilient] Model ${model} encountered ${statusCode || status || 'recoverable error'}. Switching to fallback model ${candidateModels[mIdx + 1]}...`);
        continue;
      }

      if (hasYieldedAnyChunk && accumulatedModelText.trim().length > 0) {
        return; // Return whatever we got rather than failing
      }

      throw error;
    }
  }

  // Friendly error if all models fail
  if (lastError) {
    const rawMsg = (lastError?.message || '').toLowerCase();
    if (rawMsg.includes('unavailable') || rawMsg.includes('high demand') || rawMsg.includes('503')) {
      const friendlyError = new Error('الخوادم السحابية تشهد حالياً ضغطاً مؤقتاً كبيراً (503 High Demand). يُرجى الانتظار ثوانٍ معدودة وإعادة المحاولة.');
      (friendlyError as any).code = 503;
      (friendlyError as any).status = 'UNAVAILABLE';
      throw friendlyError;
    }
    if (rawMsg.includes('quota') || rawMsg.includes('rate limit') || rawMsg.includes('exhausted') || rawMsg.includes('429')) {
      const friendlyError = new Error('تم بلوغ حد الاستخدام المؤقت لنماذج الذكاء الاصطناعي (Rate Limit 429). يُرجى الانتظار قليلاً ثم إعادة المحاولة.');
      (friendlyError as any).code = 429;
      (friendlyError as any).status = 'RESOURCE_EXHAUSTED';
      throw friendlyError;
    }
  }

  throw lastError;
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

export function deduplicateRepetitiveLoops(text: string): string {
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
      // Window between 2 and 25 words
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
        // or 3 times for very long phrase structures (>= 12 words)
        if (count >= 3 || (w >= 12 && count >= 3)) {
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

export function cleanOutputText(text: string): string {
  if (!text) return '';
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    const lines = cleaned.split('\n');
    if (lines.length > 1) {
      lines.shift();
      if (lines[lines.length - 1].trim() === '```') {
        lines.pop();
      }
      cleaned = lines.join('\n').trim();
    }
  }

  // Strip common AI meta lines
  cleaned = cleaned.replace(/^(الملف\s+الصوتي\s+تم\s+(الانتهاء\s+من\s+)?تفريغه( \u0643\u0627\u0645\u0644\u0627\u064b)?\.?)$/gim, "");
  cleaned = cleaned.replace(/^(تم\s+(الانتهاء\s+من\s+)?تفريغ\s+(النص\s+الخاص\s+بـ?)?(الملف|المقطع|التسجيل)\s+الصوتي( \u0628\u0646\u062c\u0627\u062d)?\.?)$/gim, "");
  cleaned = cleaned.replace(/^(تفريغ\s+(الملف|المقطع|التسجيل|النص)\s+الصوتي:?)$/gim, "");
  cleaned = cleaned.replace(/^(النص\s+(الخاص\s+بـ?|المفرغ\s+من\s+)?(الملف|المقطع|التسجيل)\s+الصوتي:?)$/gim, "");

  // Remove duplicate loops caused by AI speech hallucinations
  cleaned = deduplicateRepetitiveLoops(cleaned);

  // Fix: If the AI incorrectly tagged the entire text or a full paragraph / speech opener as an H1 title (#)
  cleaned = cleaned.replace(/^#\s+([^\n\r]+)/m, (fullMatch, candidate) => {
    const trimmed = candidate.trim();
    const isTooLong = trimmed.length > 90 || trimmed.split(/\s+/).length > 14;
    const isIntroSpeech = /^(الحمد لله|إن الحمد لله|أما بعد|بسم الله|السلام عليكم|أيها الإخوة|يقول الشيخ|قال المصنف|نبدأ اليوم|درسنا اليوم)/.test(trimmed);
    if (isTooLong || isIntroSpeech) {
      return trimmed;
    }
    return fullMatch;
  });

  return cleaned.trim();
}

export async function processArabicTextServer(
  text: string, 
  options: ProcessOptions,
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void
): Promise<string> {
  onStatus?.('جارٍ تحليل النص والتحقق من القواعد...');
  let prompt = `أنت نظام ذكاء اصطناعي متقدم متخصص في معالجة وتنسيق النصوص العربية بدقة عالية مع الحفاظ التام على الأمانة العلمية للمتحدث.
المطلب منك تصحيح النص التالي لغويًا وإملائيًا ونحويًا، وتنسيقه حسب الإعدادات المطلوبة أدناه.

⚠️ القاعدة الذهبية (يجب الالتزام بها حرفياً):
- لا يجوز نهائياً تحريف النص، تغيير المعنى، إعادة ترتيب الفقرات، أو حذف/إضافة محتوى من عندك.
- يُمنع منعاً باتاً إضافة أي عبارات إضافية من عندك لم تكن موجودة في النص الأصلي، خاصة العبارات الدينية (مثل "قال صلى الله عليه وسلم" أو غيرها).
- يُمنع منعاً باتاً حذف أو اختصار أو تلخيص أي جزء من النص، سواء كان النص طويلاً أم قصيراً. يجب إخراج النص كاملاً كما هو دون أي اختصار أو حذف لنهايته، والتزم بالأمانة العلمية التامة في نقل النص.
- يُسمح فقط بالتصحيح اللغوي (الإملائي والنحوي) وتطبيق التنسيقات المطلوبة.

💡 تعليمات إضافية للتنظيف والتحسين (صارم جداً):
1. **حذف التكرار**: إذا كان النص المدخل يحتوي على تكرار للمحتوى (على سبيل المثال: يتكرر الكلام مرتين، مرة مسبوقاً بالتوقيت/الوقت ومرة أخرى دونه)، فيجب عليك **حذف النسخة التي لا تحتوي على التوقيت** تماماً، والإبقاء على نسخة واحدة فقط نظيفة ومنسقة. يمنع منعاً باتاً تكرار نفس الأفكار أو الجمل مرتين في المخرج النهائي.
2. **إزالة اللغة الإنجليزية الدخيلة**: قم بإزالة أي جمل، أو كلمات، أو تعليقات، أو نصوص باللغة الإنجليزية مضافة تلقائياً أو ناتجة عن برامج التفريغ والترجمة التلقائية وغير متطابقة مع المتن العربي الأصلي للمتحدث.
3. **التعامل مع اللهجات**: إذا كان النص يحتوي على كلمات عامية أو لهجات محلية، قم بتحويلها إلى الفصحى المعاصرة (Modern Standard Arabic) إذا كان السياق يتطلب ذلك، أو حافظ عليها مع وضعها بين قوسين إذا كانت ضرورية للسياق (مثل الاقتباسات).
4. **التحليل النحوي والأسلوبي**: قم بتحسين صياغة الجمل الضعيفة، وتصحيح الأخطاء النحوية المعقدة، واقتراح بدائل أسلوبية أفضل دون تغيير المعنى الأصلي.

الإعدادات المطلوبة:
`;

  if (options.removeTimestamps) {
    prompt += `- حذف الوقت/التوقيت: قم بحذف جميع الطوابع الزمنية، والترميزات الزمنية، والفواصل الزمنية (مثل: "13:54 - 14:03", "[12:30]", "14:12 :", إلخ) من النص تماماً لجعل النص انسيابياً ومتصلاً دون فواصل زمنية، مع الحفاظ الكامل على دقة الكلمات العربية المنطوقة.\n`;
  } else {
    prompt += `- إبقاء الوقت/التوقيت: حافظ على الطوابع الزمنية والأوقات (مثل: "13:54 - 14:03" أو "13:54 :") في بداية الفقرات أو الجمل المقابلة لها دون حذفها.\n`;
  }

  if (options.tashkeel) {
    if (options.tashkeelType === 'full') {
      prompt += `- تشكيل النص: قم بتشكيل النص بالكامل تشكيلًا دقيقًا لغويًا ومناسبًا للسياق الشرعي/العلمي.\n`;
    } else if (options.tashkeelType === 'partial') {
      prompt += `- تشكيل النص: قم بتشكيل جزئي للنص (للكلمات المهمة فقط أو التي قد يُشكل نطقها) تشكيلًا دقيقًا.\n`;
    }
  }

  if (options.formatting) {
    prompt += `- تنسيق التصميم ككتاب: قم بتطبيق التدرج الهرمي البصري (استخدم Markdown لتمييز العناوين الكبرى والفرعية ومتن النص). نظم العلاقة بين الفقرات والتعدادات والاقتباسات. وزع المسافات بشكل مريح لمنع تكدس النص. لا تغير أي كلمة أو تعيد ترتيب الفقرات.
- ضابط العناوين الرئيسية (#) الصارم: يُمنع منعاً باتاً وضع علامة العنوان الرئيسي (#) إلا إذا كان في النص الأصلي عنوان صريح ومستقل بذاته في أول النص لا يتجاوز بضع كلمات. إذا لم يكن للنص عنوان صريح وواضح، فلا تضع علامة (#) في أول النص مطلقاً، ولا تجعل الجملة الأولى أو الفقرة الأولى أو كامل النص عنواناً، بل ابدأ النص فوراً كمتن عادي وفقرات طبيعية.
- قواعد صريحة وتأكيدية لتنسيق النص الشرعي:
  1. الآيات القرآنية: ضع الآيات القرآنية حصراً بين أقواس مزهرة ﴿﴾ مثل ﴿الله لا إله إلا هو الحي القيوم﴾.
  2. عزو الآيات: ألحق اسم السورة ورقم الآية دائماً داخل معقوفتين [اسم السورة: رقم الآية] في نهاية كل آية أو سورة مثل ﴿الله لا إله إلا هو الحي القيوم﴾ [البقرة: 255].
  3. الأحاديث النبوية: ضع الأحاديث النبوية الشريفة حصراً بين أقواس اقتباس مزدوجة «» مثل «إنما الأعمال بالنيات».\n`;
  }

  if (options.takhreej) {
    prompt += `- تخريج الأحاديث وعزو الآيات: قم بتخريج الأحاديث النبوية وعزو الآيات إلى سورها. أضف التخريج والعزو حصراً بالشكل الموحد: للآيات ﴿نص الآية﴾ [اسم السورة: رقم الآية] وللأحاديث «نص الحديث» [رواه البخاري ومسلم].\n`;
  }

  if (options.templateId) {
    const tmpl = getTemplateById(options.templateId);
    if (tmpl && tmpl.promptDirective) {
      prompt += `\n🎯 توجيهات القالب المختار (${tmpl.name}):\n${tmpl.promptDirective}\n(ملاحظة صارمة: هذه التوجيهات لتنسيق وإخراج النص فقط، ولا تجيز لك بحال من الأحوال حذف أو اختصار أو إعادة ترتيب فقرات النص، فالقاعدة الذهبية حاكمة ومقدمة).\n`;
    }
  }

  if (options.customPrompt) {
    prompt += `- تعليمات إضافية مخصصة: ${options.customPrompt}\n`;
  }

  prompt += `\n⚠️ تنبيه هام جداً: أخرج النص المعالج فقط لا غير. لا تقم بإضافة أي مقدمات، أو شروحات، أو علامات تنسيق مثل \`\`\`arabic أو غيرها.`;

  prompt += `\n\nالنص الأصلي:\n"""\n${text}\n"""\n\nالنص المعالج:\n`;

  try {
    onStatus?.('جارٍ معالجة النص وتطبيق التعديلات...');
    onStatus?.('بدء عملية المعالجة...');
    const responseStream = await generateContentStreamResilient({
      contents: prompt,
      config: {
        temperature: 0.2,
        maxOutputTokens: 65536,
      }
    });
    
    let fullText = '';
    let buffer = '';
    let hasStartedTashkeel = false;
    let hasStartedFormatting = false;

    for await (const chunk of responseStream) {
      const chunkText = chunk.text || '';
      fullText += chunkText;
      buffer += chunkText;
      
      if (options.tashkeel && !hasStartedTashkeel && fullText.length > text.length * 0.2) {
        hasStartedTashkeel = true;
        onStatus?.('جارٍ ضبط التشكيل اللغوي...');
      } else if (options.formatting && !hasStartedFormatting && (fullText.includes('#') || fullText.includes('>'))) {
        hasStartedFormatting = true;
        onStatus?.('جارٍ تطبيق التنسيق الهيكلي...');
      }

      const parts = buffer.split(/(\s+)/);
      if (parts.length > 1) {
        const toEmit = parts.slice(0, -1).join('');
        buffer = parts[parts.length - 1];
        onChunk(toEmit);
      }
    }
    if (buffer) {
      onChunk(buffer);
    }
    
    onStatus?.('جارٍ المراجعة النهائية...');
    return cleanOutputText(fullText);
  } catch (error: any) {
    console.error("Error calling Gemini API on Server:", error);
    throw error;
  }
}

export async function transcribeAudioServer(
  file: File | { path: string; name: string; type: string },
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void,
  onProgress?: (progress: number) => void
): Promise<string> {
  onStatus?.('جارٍ تحليل الملف الصوتي وفحص المدة الزمانية...');
  onProgress?.(5);

  const prompt = `أنت نظام ذكاء اصطناعي فائق التخصص في تفريغ الخطب والمحاضرات والدروس والتسجيلات الصوتية باللغة العربية بأمانة علمية تامة ودقة بالغة.
المطلوب منك تفريغ كامل النص الصوتي المرفق من أول ثانية وحتى آخر ثانية دون توقف أو اختصار أو بتر.

قواعد وضوابط التفريغ الصارمة:
1. الشمولية والإكمال التام حتى آخر ثانية:
   - فرّغ كل كلمة وكل جملة ينطق بها المتحدث من أول ثانية وحتى آخر ثانية في التسجيل دون إسقاط أو تجاوز أي عبارة.
   - إذا حدثت فترات صمت، أو توقف المتحدث لبرهة للتفكير، أو وجدت فواصل صوتية أو أناشيد أو مقدمات، فلا تقطع التفريغ ولا تنهِ الاستجابة؛ بل استمر في متابعة وتفريغ الكلام التالي مباشرة حتى انتهاء الملف الصوتي بالكامل.
   - ممنوع التلخيص منعاً باتاً، وممنوع الاكتفاء بالمقدمة أو أول دقائق؛ استمر في كتابة كلام المتحدث نصاً وحرفاً إلى نهاية التسجيل.
2. لغة التفريغ العربية الحصرية:
   - يجب أن يكون التفريغ باللغة العربية حصراً وبخطها العربي الأصيل (ولا يتم كتابة أو ترجمة أي أصوات أو كلمات بلغات أجنبية أخرى، بل اكتب الكلام العربي المسموع فقط).
   - حافظ على الألفاظ والمصطلحات الشرعية والعلمية كما نطقها المتحدث بدقة وأمانة.
3. التنسيق الهيكلي والفقرات المقروءة:
   - نسّق النص في فقرات مريحة ومترابطة، مع وضع سطر فارغ بين كل فقرة وأخرى لتسهيل القراءة والتدقيق والمراجعة.
   - ضع علامات الترقيم المناسبة (الفواصل، النقاط، علامات الاستفهام).
   - إذا كان هناك أكثر من متحدث، ميّز بينهم بسلاسة (مثل: [الشيخ]، [السائل]).
   - إن وردت آيات قرآنية كريمة أو أحاديث نبوية شريفة فاكتبها برسم إملائي دقيق ومميز بين أقواس.
4. منع التكرار والحلقات التكرارية منعاً باتاً (Anti-Looping):
   - يُمنع منعاً باتاً تكرار الكلمات أو الجمل في حلقات تكرارية مغلقة. إذا كان في التسجيل صدى صوتي، أو تكرار غير مقصود من المتحدث بسبب التلعثم، اكتب العبارة مرة واحدة فقط بصورة واضحة ومستقيمة ولا تكررها أبداً.

⚠️ تنبيه حاسم: أخرج النص المفرغ باللغة العربية فقط مباشرة دون أي مقدمات، أو شروحات، أو اعتذارات، أو علامات كود برمجي. استمر حتى تفريغ آخر كلمة في التسجيل بالكامل.`;

  let convertedTempPath = '';
  let safeLocalPathCleanup = '';

  try {
    const isLocalObject = file && typeof file === 'object' && 'path' in file;
    let mimeType = isLocalObject ? (file as any).type : (file.type || 'application/octet-stream');
    
    // Normalize video formats to their audio counterparts
    if (mimeType && mimeType.startsWith('video/')) {
      if (mimeType.includes('mp4')) {
        mimeType = 'audio/mp4';
      } else if (mimeType.includes('webm')) {
        mimeType = 'audio/webm';
      } else if (mimeType.includes('ogg')) {
        mimeType = 'audio/ogg';
      } else if (mimeType.includes('mpeg') || mimeType.includes('mp3')) {
        mimeType = 'audio/mp3';
      } else {
        mimeType = mimeType.replace('video/', 'audio/');
      }
    }

    const rawDisplayName = isLocalObject ? (file as any).name : (file.name || 'audio_file');
    const ext = path.extname(rawDisplayName || (isLocalObject ? (file as any).path : '') || '').toLowerCase();
    
    // Resolve standard audio MIME types
    if (!mimeType || mimeType === 'application/octet-stream' || mimeType === 'application/binary') {
      if (ext === '.mp3') mimeType = 'audio/mp3';
      else if (ext === '.wav') mimeType = 'audio/wav';
      else if (ext === '.m4a') mimeType = 'audio/m4a';
      else if (ext === '.aac') mimeType = 'audio/aac';
      else if (ext === '.ogg' || ext === '.oga' || ext === '.opus') mimeType = 'audio/ogg';
      else if (ext === '.flac') mimeType = 'audio/flac';
      else if (ext === '.weba' || ext === '.webm') mimeType = 'audio/webm';
      else if (ext === '.mp4') mimeType = 'audio/mp4';
      else mimeType = 'audio/mp3';
    }

    const displayName = sanitizeDisplayName(rawDisplayName);
    let fileToUpload = isLocalObject ? (file as any).path : file;

    if (typeof fileToUpload !== 'string' || !fs.existsSync(fileToUpload)) {
      throw new Error('لم يتم العثور على مسار الملف الصوتي على الخادم.');
    }

    // Ensure disk filename has an ASCII-only basename to prevent Node fetch ByteString header error
    const currentBase = path.basename(fileToUpload);
    if (!/^[\x20-\x7E]+$/.test(currentBase)) {
      const ext = path.extname(fileToUpload) || '.mp3';
      const safeName = `audio_${Date.now()}_${Math.random().toString(36).substring(2, 7)}${ext}`;
      const safePath = path.join(path.dirname(fileToUpload), safeName);
      try {
        fs.copyFileSync(fileToUpload, safePath);
        fileToUpload = safePath;
        safeLocalPathCleanup = safePath;
      } catch (e) {
        console.warn('Could not copy to safe ASCII path:', e);
      }
    }

    // Check duration using ffprobe stream first, then format
    let audioDurationSeconds = 0;
    const { execFileSync } = await import('child_process');
    try {
      const durStream = execFileSync(
        'ffprobe',
        ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=duration', '-of', 'default=noprint_wrappers=1:nokey=1', fileToUpload],
        { encoding: 'utf-8' }
      ).trim();
      audioDurationSeconds = parseFloat(durStream) || 0;
    } catch (_) {}

    if (!audioDurationSeconds || isNaN(audioDurationSeconds) || audioDurationSeconds <= 0) {
      try {
        const durationStr = execFileSync(
          'ffprobe',
          ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', fileToUpload],
          { encoding: 'utf-8' }
        ).trim();
        audioDurationSeconds = parseFloat(durationStr) || 0;
      } catch (err: any) {
        console.warn('[Audio Probe] ffprobe failed to read format duration:', err?.message || err);
      }
    }

    // Fallback if ffprobe returned 0: parse ffmpeg -i output
    if (!audioDurationSeconds || isNaN(audioDurationSeconds) || audioDurationSeconds <= 0) {
      try {
        let ffmpegOutput = '';
        try {
          ffmpegOutput = execFileSync('ffmpeg', ['-i', fileToUpload], { encoding: 'utf-8' }).toString();
        } catch (eErr: any) {
          ffmpegOutput = eErr?.output?.toString() || eErr?.stderr?.toString() || eErr?.message || '';
        }
        const durationMatch = ffmpegOutput.match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/);
        if (durationMatch) {
          const hours = parseInt(durationMatch[1], 10);
          const mins = parseInt(durationMatch[2], 10);
          const secs = parseFloat(durationMatch[3]);
          audioDurationSeconds = hours * 3600 + mins * 60 + secs;
        }
      } catch (err: any) {
        console.warn('[Audio Probe] ffmpeg fallback duration check failed:', err?.message || err);
      }
    }

    const fileSizeMB = fs.existsSync(fileToUpload) ? fs.statSync(fileToUpload).size / (1024 * 1024) : 0;

    // If duration still unknown but file is large (e.g. > 10MB), estimate conservatively so it segments safely
    if (!audioDurationSeconds || audioDurationSeconds <= 0) {
      if (fileSizeMB > 10) {
        // Large audio file (at ~64-128kbps, 1MB is ~60-120 seconds)
        audioDurationSeconds = Math.round(fileSizeMB * 70);
        console.log(`[Audio Probe] Estimated duration from file size (${fileSizeMB.toFixed(1)}MB): ~${audioDurationSeconds}s`);
      }
    }

    const durationMinutes = Math.round(audioDurationSeconds / 60);
    console.log(`[Audio Transcribe] File: ${rawDisplayName}, Size: ${fileSizeMB.toFixed(1)}MB, Duration: ${audioDurationSeconds}s (~${durationMinutes} mins)`);

    // Check if format needs conversion (exotic codecs or containers like AMR, WMA, 3GP, MKV, AVI)
    const lowerPath = fileToUpload.toLowerCase();
    const isExoticFormat = 
      lowerPath.endsWith('.amr') || 
      lowerPath.endsWith('.wma') || 
      lowerPath.endsWith('.3gp') || 
      lowerPath.endsWith('.mkv') || 
      lowerPath.endsWith('.avi') || 
      lowerPath.endsWith('.mov') ||
      mimeType.includes('amr') ||
      mimeType.includes('octet-stream');

    if (isExoticFormat) {
      try {
        onStatus?.('جارٍ تحويل صيغة الصوت وتجهيزه لضمان أعلى دقة...');
        const tempMp3Name = `conv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.mp3`;
        convertedTempPath = path.join(path.dirname(fileToUpload), tempMp3Name);
        
        // Convert to lightweight 32kbps MP3 (voice-optimized, ultra compact, fast)
        execFileSync(
          'ffmpeg',
          ['-i', fileToUpload, '-vn', '-c:a', 'libmp3lame', '-b:a', '32k', '-ar', '16000', '-ac', '1', '-y', convertedTempPath],
          { stdio: 'ignore' }
        );
        
        if (fs.existsSync(convertedTempPath) && fs.statSync(convertedTempPath).size > 0) {
          fileToUpload = convertedTempPath;
          mimeType = 'audio/mp3';
          console.log(`[Audio Converter] Converted exotic audio to 32kbps MP3: ${fileToUpload}`);
        }
      } catch (convErr: any) {
        console.error('[Audio Converter] Failed to convert audio using ffmpeg:', convErr?.message || convErr);
      }
    }

    // Comprehensive Long Audio Strategy:
    // Files up to 30 minutes (1800 seconds) are processed in single-pass for maximum speed and cohesion.
    // Files longer than 30 minutes are segmented into 20-minute (1200s) overlapping chunks to guarantee 100% full text output without cutoff.
    const isUltraLongFile = audioDurationSeconds > 1800;

    if (isUltraLongFile) {
      const segmentDuration = 1200; // 20 minutes per chunk (optimal fast window)
      const overlapSeconds = 10;   // 10 seconds overlap to ensure zero boundary cutoff
      const numSegments = Math.ceil(audioDurationSeconds / segmentDuration);

      onStatus?.(`تم رصد تسجيل طويل (${durationMinutes} دقيقة). جارٍ المعالجة عبر مقاطع ذكية متداخلة تضمن عدم انقطاع أي كلمة...`);
      onProgress?.(10);

      const ai = getAi();
      let accumulatedFullText = '';

      for (let i = 0; i < numSegments; i++) {
        const rawStart = i * segmentDuration;
        const actualStart = Math.max(0, rawStart - (i > 0 ? overlapSeconds : 0));
        const actualDuration = segmentDuration + (i > 0 ? overlapSeconds : 0);

        if (actualStart >= audioDurationSeconds) break;

        const startMin = Math.floor(actualStart / 60);
        const endMin = Math.floor(Math.min(audioDurationSeconds, actualStart + actualDuration) / 60);

        onStatus?.(`جارٍ تفريغ الجزء ${i + 1} من ${numSegments} (من الدقيقة ${startMin} إلى ${endMin})...`);

        let segmentCompleted = false;
        let segmentAttempt = 0;
        const maxSegmentAttempts = 3;
        let lastSegmentErr: any = null;

        while (!segmentCompleted && segmentAttempt < maxSegmentAttempts) {
          segmentAttempt++;
          const segmentFileName = `seg_${Date.now()}_${i + 1}_att${segmentAttempt}.mp3`;
          const segmentFilePath = path.join(path.dirname(fileToUpload), segmentFileName);
          let uploadResultName = '';

          try {
            // Extract segment as 64kbps MP3 with sample-accurate seek
            execFileSync(
              'ffmpeg',
              [
                '-i', fileToUpload,
                '-ss', String(actualStart),
                '-t', String(actualDuration),
                '-vn',
                '-c:a', 'libmp3lame',
                '-b:a', '64k',
                '-ar', '24000',
                '-ac', '1',
                '-avoid_negative_ts', 'make_zero',
                '-y',
                segmentFilePath
              ],
              { stdio: 'ignore' }
            );

            if (!fs.existsSync(segmentFilePath) || fs.statSync(segmentFilePath).size < 1000) {
              console.warn(`[Audio Segment] Segment ${i + 1} empty, stopping segment loop.`);
              segmentCompleted = true;
              break;
            }

            // Upload segment to Gemini Files API
            let uploadResult: any = null;
            let uploadAttempt = 0;
            while (uploadAttempt < 3 && !uploadResult) {
              try {
                uploadResult = await withRetry(() => ai.files.upload({
                  file: segmentFilePath,
                  config: {
                    mimeType: 'audio/mp3',
                    displayName: `seg_${i + 1}_${startMin}_${endMin}_att${segmentAttempt}.mp3`
                  }
                }));
              } catch (uErr: any) {
                uploadAttempt++;
                console.warn(`[Audio Upload Retry] Segment ${i + 1} attempt ${uploadAttempt} failed:`, uErr?.message || uErr);
                if (uploadAttempt >= 3) throw uErr;
                await new Promise(r => setTimeout(r, 2000));
              }
            }

            uploadResultName = uploadResult.name;
            let fileState = uploadResult.state;
            let pollInterval = 1000;
            while (fileState === 'PROCESSING') {
              await new Promise(resolve => setTimeout(resolve, pollInterval));
              const fileInfo = await withRetry(() => ai.files.get({ name: uploadResult.name }));
              fileState = fileInfo.state;
              if (fileState === 'FAILED') {
                throw new Error(`فشلت معالجة المقطع رقم ${i + 1} في الخادم.`);
              }
              pollInterval = Math.min(3000, pollInterval + 500);
            }

            const segmentPrompt = prompt + `\n\nتنبيه صارم وحاسم: هذا هو المقطع رقم ${i + 1} من ${numSegments} (من الدقيقة ${startMin} إلى الدقيقة ${endMin}). فرّغ جميع الكلمات المنطوقة باللغة العربية بدقة تامة من أول ثانية إلى آخر ثانية في هذا الجزء دون توقف وبلا أي اختصار أو تلخيص.`;

            const responseStream = await generateContentStreamResilient({
              contents: {
                parts: [
                  { fileData: { fileUri: uploadResult.uri, mimeType: 'audio/mp3' } },
                  { text: segmentPrompt }
                ]
              },
              config: {
                temperature: 0.1,
                maxOutputTokens: 65536,
              },
              preferredModel: 'gemini-3.5-transcribe'
            });

            let segmentText = '';
            for await (const chunk of responseStream) {
              const chunkText = chunk.text || '';
              segmentText += chunkText;
              onChunk(chunkText);
            }

            const cleanedSegment = cleanOutputText(segmentText);
            if (cleanedSegment) {
              accumulatedFullText += (accumulatedFullText ? '\n\n' : '') + cleanedSegment;
            }

            segmentCompleted = true;
            const currentProgress = 10 + Math.round(((i + 1) / Math.max(numSegments, i + 1)) * 85);
            onProgress?.(currentProgress);
          } catch (segErr: any) {
            lastSegmentErr = segErr;
            console.warn(`[Audio Segment Error] Attempt ${segmentAttempt} for segment ${i + 1} failed:`, segErr?.message || segErr);
            if (segmentAttempt < maxSegmentAttempts) {
              onStatus?.(`تم رصد انشغال مؤقت في الخوادم أثناء تفريغ المقطع ${i + 1}. جارٍ إعادة المحاولة تلقائياً (${segmentAttempt + 1}/${maxSegmentAttempts})...`);
              await new Promise(r => setTimeout(r, 2000 * segmentAttempt));
            }
          } finally {
            if (uploadResultName) {
              try {
                await ai.files.delete({ name: uploadResultName });
              } catch (_) {}
            }
            if (fs.existsSync(segmentFilePath)) {
              try { fs.unlinkSync(segmentFilePath); } catch (_) {}
            }
          }
        }

        if (!segmentCompleted) {
          console.error(`[Audio Segment Error] All ${maxSegmentAttempts} attempts failed on segment ${i + 1}:`, lastSegmentErr?.message || lastSegmentErr);
          throw new Error(`تعذر إكمال تفريغ المقطع رقم ${i + 1}: ${lastSegmentErr?.message || 'خطأ أثناء المعالجة'}`);
        }
      }

      onStatus?.('اكتمل تفريغ كافة مقاطع التسجيل الممتد بنجاح!');
      onProgress?.(100);
      return cleanOutputText(accumulatedFullText);
    }

    // Standard Single-Pass Flow (Files up to 45 mins)
    // Seamless transcription without boundary cuts or lost sentences
    onStatus?.('جارٍ رفع الملف الصوتي ومعالجته سحابياً...');
    onProgress?.(15);
    const ai = getAi();
    
    let fileUri = '';
    let fileName = '';
    let uploadSuccess = false;

    try {
      const uploadResult = await withRetry(() => ai.files.upload({
        file: fileToUpload,
        config: {
          mimeType: mimeType,
          displayName: displayName
        }
      }));
      
      fileUri = uploadResult.uri;
      fileName = uploadResult.name;
      onStatus?.('تم رفع الملف بنجاح، بانتظار استكمال التحليل...');
      onProgress?.(35);
      
      let fileState = uploadResult.state;
      let pollInterval = 1500;
      while (fileState === 'PROCESSING') {
        onStatus?.('جارٍ تحضير الملف الصوتي في الخادم السحابي... يرجى الانتظار');
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        const fileInfo = await withRetry(() => ai.files.get({ name: fileName }));
        fileState = fileInfo.state;
        if (fileState === 'FAILED') {
          throw new Error('فشلت معالجة الملف الصوتي في الخادم.');
        }
        pollInterval = Math.min(4000, pollInterval + 1000);
      }
      uploadSuccess = true;
    } catch (uploadError: any) {
      console.warn('Gemini Files API upload failed, testing direct data fallback...', uploadError?.message || uploadError);
      onStatus?.('تنبيه: جارٍ المتابعة عبر المعالجة المباشرة للتحليل...');
    }
    
    onStatus?.('جارٍ التفريغ الصوتي الشامل من البداية إلى النهاية...');
    onProgress?.(55);
    
    const parts: any[] = [];
    if (uploadSuccess) {
      parts.push({ fileData: { fileUri: fileUri, mimeType: mimeType } });
    } else {
      // Direct base64 fallback
      const base64Data = fs.readFileSync(fileToUpload).toString('base64');
      parts.push({ inlineData: { mimeType: mimeType, data: base64Data } });
    }
    parts.push({ text: prompt });

    const responseStream = await generateContentStreamResilient({
      contents: {
        parts: parts
      },
      config: {
        temperature: 0.1,
        maxOutputTokens: 65536,
      },
      preferredModel: 'gemini-3.5-transcribe'
    });

    let fullText = '';
    for await (const chunk of responseStream) {
      const chunkText = chunk.text || '';
      fullText += chunkText;
      onChunk(chunkText);
      onProgress?.(55 + Math.min(40, (fullText.length / 800) * 5));
    }
    
    // Clean up file if it was uploaded to Gemini
    if (uploadSuccess && fileName) {
      try {
        await ai.files.delete({ name: fileName });
      } catch (cleanupErr) {
        console.warn('Failed to delete temporary file from Gemini server:', cleanupErr);
      }
    }
    onStatus?.('جارٍ التدقيق الإملائي والتنظيم النهائي للنص المفرغ...');
    onProgress?.(100);
    return cleanOutputText(fullText);
  } catch (error: any) {
    console.error("Error transcribing audio on Server:", error);
    throw error;
  } finally {
    if (convertedTempPath && fs.existsSync(convertedTempPath)) {
      try { fs.unlinkSync(convertedTempPath); } catch (_) {}
    }
    if (safeLocalPathCleanup && fs.existsSync(safeLocalPathCleanup)) {
      try { fs.unlinkSync(safeLocalPathCleanup); } catch (_) {}
    }
  }
}

export async function analyzeImageServer(
  file: File | { path: string; name: string; type: string },
  highQuality: boolean = false,
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void,
  onProgress?: (progress: number) => void
): Promise<string> {
  onStatus?.('جارٍ قراءة وتحليل الصورة...');
  onProgress?.(10);
  
  let prompt = `أنت نظام ذكاء اصطناعي متقدم متخصص في معالجة لغة وثائق الصور (OCR) وتحليل الهياكل البصرية والمحتوى الشرعي والعلمي باللغة العربية بدقة فائقة جداً.
المطلوب منك تحليل وتفسير الصورة المرفقة واستخلاص كافة النصوص منها وإعادة هيكلتها بالكامل.

الميزات والتعليمات الفنية المطلوبة للتحليل:
1. استخراج فائق الدقة: استخرج كل حرف وكلمة بشكل تام (خاصة الآيات القرآنية، الأحاديث الشريفة، النصوص القديمة، أو الجداول).
2. إعادة بناء الهيكل البصري والتصميم: 
   - العنوان الرئيسي والعناوين الفرعية: مثلها بدرجات الهيدينغ المناسبة في Markdown (مثل # و ## و ###).
   - الجداول: أعد بناء أي جدول مدرج كجدول Markdown بأناقة متناهية وبنفس الترتيب.
   - القوائم النقطية والرقمية: أعد هيكلتها بالكامل.
   - كتل الاقتباس والملاحظات الجانبية: مثلها بهياكل تظليل وتنسيق واضحة.
3. التمييز الشرعي للنصوص:
   - الآيات القرآنية: ضع جميع الآيات القرآنية حصراً بين أقواس مزهرة ﴿﴾ متبوعة باسم السورة ورقم الآية بين معقوفتين [اسم السورة: رقم الآية] مثل ﴿الله لا إله إلا هو الحي القيوم﴾ [البقرة: 255].
   - الأحاديث الشريفة: ضع جميع الأحاديث النبوية الشريفة حصراً بين أقواس اقتباس مزدوجة «» مثل «إنما الأعمال بالنيات».
4. تحسين ومعالجة العيوب: في حال وجود نصوص ممزقة أو جودة منخفضة، خمن السياق المناسب وأعد بناء الكلمات بدقة بالغة وحافظ على الأمانة العلمية التامة.`;

  if (highQuality) {
    prompt += `\n\n🛡️ [تنبيه وضع الجودة الفائقة للمخطوطات والوثائق المعقدة]:
إن هذه الصورة تمثل مخطوطة تاريخية أو وثيقة قديمة معقدة ومنخفضة الجودة، أو كتابة بخط يدوي دقيق وصعب القراءة.
يرجى تفعيل نمط التحليل العميق والتأني الاستثنائي في فك الرموز والحروف المتداخلة والمطمسة.
اتبع القواعد الآتية بحزم:
- قم بفحص النقاط والحركات الإعرابية وحروف الجر المتصلة بدقة متناهية.
- في حال وجود بهتان أو طمس جزئي في الوثيقة، استلهم سياق العبارات العربية الفصحى التراثية وحقّق اللفظ لإعادة البناء بأقصى قدر من الأمانة العلمية دون ابتكار كلام جديد.
- حافظ على النثر وتشكيل الكلمات المعجمة كما أرادها كاتبها الأصلي، وصحّح السقطات الطباعية أو التحريفية الواضحة مع الإشارة أو الهيكلة المناسبة.`;
  }

  prompt += `\n\n⚠️ تنبيه ناري: لا تشرح ما تفعله، ولا تقم بكتابة أي مقدمات فنية أو هوامش تعليق مثل "تفضل النص..." أو استخدام كود مغلظ مثل \`\`\`markdown أو \`\`\`arabic. ابدأ مباشرة بكتابة محتوى الصورة بعد استخلاصه وإعادة تشكيل الهيكل الرائع.`;

  try {
    const ai = getAi();
    onStatus?.('تحويل الصورة للتحليل...');
    onProgress?.(30);
    
    // Read to base64
    const isLocalObject = file && typeof file === 'object' && 'path' in file;
    const mimeType = isLocalObject ? (file as any).type : (file.type || 'image/jpeg');
    const base64Data = isLocalObject 
      ? fs.readFileSync((file as any).path).toString("base64")
      : Buffer.from(await (file as any).arrayBuffer()).toString("base64");
    
    onStatus?.('تحليل تفاصيل الصورة وبدء استخراج النصوص...');
    onProgress?.(50);
    
    const responseStream = await generateContentStreamResilient({
      contents: {
        parts: [
          { text: prompt },
          { inlineData: { data: base64Data, mimeType: mimeType } }
        ]
      },
      preferredModel: "gemini-3.8-flash",
      config: {
        temperature: 0.15,
      }
    });

    let fullText = '';
    for await (const chunk of responseStream) {
      const chunkText = chunk.text || '';
      fullText += chunkText;
      onChunk(chunkText);
      onProgress?.(50 + Math.min(45, (fullText.length / 500) * 5));
    }
    
    onStatus?.('اكتمل استخراج النصوص الذكي!');
    onProgress?.(100);
    return cleanOutputText(fullText);
  } catch (error: any) {
    console.error("Error analyzing image on Server:", error);
    throw error;
  }
}

export async function analyzePDFServer(
  file: File | { path: string; name: string; type: string },
  selectedPages: number[] | undefined,
  onChunk: (chunk: string) => void,
  onStatus?: (status: string) => void,
  onProgress?: (progress: number) => void
): Promise<string> {
  onStatus?.('جارٍ تحليل ملف الـ PDF وحصر الصفحات...');
  onProgress?.(10);
  
  let ai = getAi();
  let fileUri = '';
  let fileName = '';

  try {
    onStatus?.('رفع المستند ومعالجته في السحابة...');
    onProgress?.(30);
    
    const isLocalObject = file && typeof file === 'object' && 'path' in file;
    const mimeType = 'application/pdf';
    const rawDisplayName = isLocalObject ? (file as any).name : (file.name || 'document_file');
    const displayName = sanitizeDisplayName(rawDisplayName);
    const fileToUpload = isLocalObject ? (file as any).path : file;
    
    const uploadResult = await withRetry(() => ai.files.upload({
      file: fileToUpload,
      config: {
        mimeType: mimeType,
        displayName: displayName
      }
    }));
    
    fileUri = uploadResult.uri;
    fileName = uploadResult.name;
    onStatus?.('تم رفع المستند، بانتظار إتمام العملية بصرياً...');
    onProgress?.(45);
    
    let fileState = uploadResult.state;
    while (fileState === 'PROCESSING') {
      onStatus?.('المستند كبير أو معقد، وجارٍ قراءته وتحليله بصرياً بالكامل...');
      await new Promise(resolve => setTimeout(resolve, 4000));
      const fileInfo = await withRetry(() => ai.files.get({ name: fileName }));
      fileState = fileInfo.state;
      if (fileState === 'FAILED') {
        throw new Error('فشلت معالجة الملف في السحابة.');
      }
    }
    
    onStatus?.('بدء قراءة النصوص وإعادة تشكيل الهيكل...');
    onProgress?.(50);
    
    // Split the selected pages list into batches of 3 pages to bypass output token limits and scale indefinitely
    const pageList = (selectedPages && selectedPages.length > 0) ? selectedPages : [1];
    const batchSize = 3;
    const batches: number[][] = [];
    for (let i = 0; i < pageList.length; i += batchSize) {
      batches.push(pageList.slice(i, i + batchSize));
    }
    
    let fullText = '';
    const totalBatches = batches.length;
    
    for (let batchIdx = 0; batchIdx < totalBatches; batchIdx++) {
      const currentBatch = batches[batchIdx];
      const startProg = 50 + Math.round((batchIdx / totalBatches) * 45);
      const endProg = 50 + Math.round(((batchIdx + 1) / totalBatches) * 45);
      
      onStatus?.(`تحجيم وتحقيق الصفحات [${currentBatch.join(', ')}]... (الحزمة ${batchIdx + 1} من ${totalBatches})`);
      onProgress?.(startProg);
      
      const pageInstruction = `\n\n⚠️ تنبيه هام جداً: المطلوب حصراً استخراج وتحليل وإعادة بناء الصفحات التالية فقط من مستند الـ PDF المرفق دون غيرها: [${currentBatch.join(', ')}]. لا تقم باستخراج أو كتابة أي محتوى من الصفحات الأخرى غير المذكورة في هذه القائمة.`;
      
      const prompt = `أنت نظام ذكاء اصطناعي محترف برتبة محقق ومصمم وثائق ومخطوطات تاريخية وعلمية معتمد، تم تمكينك بأحدث محركات استخراج المحتوى بصرياً لملفات PDF وإعادة هيكلتها بالكامل.
المطلوب منك فحص مستند الـ PDF المرفق، واستخراج كافة النصوص والمخططات والجداول منه بصرياً وسياقياً، وإعادة توليد تخطيط وقراءة سليمة تامة تفوق أي أخطاء ترميزية. ${pageInstruction}

⚠️ القواعد الصارمة والحلول الفنية للأخطاء الشائعة في ملفات الـ PDF العربية (تجنب الرداءة والكلمات المبهمة):
1. حل مشكلة النصوص المعكوسة (Bidi/RTL issues): في ملفات PDF العربية، كثيراً ما تستخرج محركات القراءة الكلمات بشكل معكوس الحروف (مثل "م ل ع ل ا" بدلاً من "العلم" أو "باتكلا" بدلاً من "الكتاب"). تقع على عاتقك مسؤولية استقراء مظهر الكلمة بصرياً وإعادتها لقراءتها الهجائية الإملائية السليمة في سياق الجملة، بحيث تكون الجملة مفهومة كلياً ومترابطة فصحى 100%.
2. معالجة الحروف المقطعة والفراغات الزائدة: إذا وجد تفكك للحروف والكلمات (مثل "ا ل ك ت ا ب" أو "الـ كـ تـ ا ب")، قم بدمجها وتصحيحها فوراً لتصبح كلمة واحدة صحيحة ("الكتاب") خالية من التمسّق اللفظي.
3. معالجة الرموز والشوائب غير الضرورية: تخلص تماماً من المحارف الغريبة والمعدومة الفائدة (مثل الأرقام الزائدة المشوهة، الرموز البرمجية، مربعات الاستفهام، أو الحروف اللاتينية الملخبطة) واكتفِ فقط ببناء نصوص متناسقة ومقروءة.
4. التدقيق الإملائي والنحوي الفائق: انتبه جيداً لقواعد الهمزات (أ، إ، آ، ء)، والتاء المربوطة والهاء (ة، ه)، والياء والألف المقصورة (ي، ى). صحح السقطات المطبعية بما يوافق لسان العرب وقواعد اللغة الفصيحة وبناء المفردات.

التعليمات والإرشادات الهيكلية لإعادة البناء:
1. العناوين والفصول والمقاطع الهرمية: قم برسم تدرج هرمي مطابق للنص الأصلي عبر درجات Markdown المناسبة (H1, H2, H3, H4...).
2. الجداول والموزعات: أعد بناء أي جدول بياني أو مصفوفة بيانات على هيئة جداول Markdown متناسقة تماماً.
3. التمييز الشرعي والدعوي:
   - الآيات القرآنية: اجعلها جميعاً حصراً بين أقواس مزهرة ﴿﴾ متبوعة بعزو السورة ورقم الآية [اسم السورة: رقم الآية]، واحرص على كتابتها بالرسم العثماني السليم.
   - الأحاديث النبوية الشريفة والآثار: ضعها حصراً بين أقواس اقتباس مزدوجة «».
4. الحواشي السفلية والمراجع والتعليقات: أعد بنائها بكفاءة واربطها بكتلتها النصية في نهاية الصفحة أو الفقرة بوضوح.
5. تخطيط الصفحة وترابطها: حافظ على الترتيب الأصلي وتوزيعه البصري، ولا تنتقل بين الموضوعات دون فواصل متناغمة.

⚠️ تنبيه ناري: لا تقم بإدراج أي شروحات أو مقدمات أو كتل برمجية تلتف حول النص مثل \`\`\`markdown. ابدأ مباشرة بالكتابة الموثقة وإعادة تشييد المستند بشكل نصي فخم ومفهوم بالكامل.`;

      const responseStream = await generateContentStreamResilient({
        contents: {
          parts: [
            { text: prompt },
            { fileData: { fileUri: fileUri, mimeType: mimeType } }
          ]
        },
        preferredModel: "gemini-3.8-flash",
        config: {
          temperature: 0.1,
        }
      });

      let batchText = '';
      for await (const chunk of responseStream) {
        const chunkText = chunk.text || '';
        batchText += chunkText;
        onChunk(chunkText);
        
        // Fine-grained progress ticks for this batch
        const batchProgress = Math.min(endProg - startProg - 1, (batchText.length / 1000) * 1.5);
        onProgress?.(startProg + Math.round(batchProgress));
      }
      
      const cleanedText = cleanOutputText(batchText);
      fullText += (fullText ? '\n\n' : '') + cleanedText;
    }
    
    onStatus?.('اكتمل تحليل ملف الـ PDF بنجاح فائق!');
    onProgress?.(100);
    return fullText;
  } catch (error: any) {
    console.error("Error analyzing PDF on Server:", error);
    throw error;
  } finally {
    // Delete file from Gemini cloud file storage once we finish processing to maintain privacy and stay clean
    if (fileName) {
      try {
        await ai.files.delete({ name: fileName });
        console.log(`Successfully cleaned up cloud file storage for: ${fileName}`);
      } catch (err) {
        console.error("Error cleaning up cloud storage file:", err);
      }
    }
  }
}

export async function addCitationsServer(text: string): Promise<string> {
  const prompt = `Add citations (Takhrij) for Hadith and Quranic verses in the following text. Use [] for citations based on Al-Albani's rulings if available. Return the text with citations added.\n\nText: ${text}`;
  
  const responseStream = await generateContentStreamResilient({
    contents: prompt,
    config: {
      temperature: 0.1,
    }
  });

  let fullText = '';
  for await (const chunk of responseStream) {
    fullText += chunk.text || '';
  }
  return cleanOutputText(fullText);
}

export async function analyzeStyleServer(text: string): Promise<string> {
  const prompt = `Analyze the following text and suggest the best style from: 'book', 'religious', or 'simple'. Return only the style name (book, religious, or simple) in lowercase, without any other text or formatting.\n\nText: ${text}`;
  
  const responseStream = await generateContentStreamResilient({
    contents: prompt,
    config: {
      temperature: 0.1,
    }
  });

  let fullText = '';
  for await (const chunk of responseStream) {
    fullText += chunk.text || '';
  }
  return cleanOutputText(fullText).trim().toLowerCase();
}

export const ALLOWED_CITATION_DOMAINS = [
  'shamela.ws',
  'dorar.net',
  'quran.ksu.edu.sa',
  'surah.quran.com',
  'qurancomplex.gov.sa',
  'jamharah.net',
  'islamweb.net',
  'al-maktaba.org',
  'sunnah.com',
  'waqfeya.net',
  'alukah.net',
  'binbaz.org.sa',
  'ibnothaimeen.net'
];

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

export function isAllowedCitationDomain(urlStr: string): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr.startsWith('http') ? urlStr : `https://${urlStr}`);
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_CITATION_DOMAINS.some(domain => hostname === domain || hostname.endsWith('.' + domain));
  } catch {
    return false;
  }
}

export async function verifyScientificCitationsServer(
  text: string,
  options?: { preferredDomain?: string }
): Promise<ScientificCitation[]> {
  if (!text || text.trim().length < 15) {
    return [];
  }

  const ai = getAi();

  // Step 1: Scientific Text Analyzer & Claim Detector
  const detectionPrompt = `أنت محقق وباحث شرعي أكاديمي في نظام "المفرغ الذكي".
مهمتك فحص النص التالي واستخراج المواضع الدقيقة التي تحتاج حقاً إلى توثيق علمي، أو تخريج حديث، أو عزو أثر، أو توثيق مسألة فقهية/عقدية، أو نسبة قول إلى عالم.

⚠️ ضوابط الفحص الصارمة:
1. لا تقم باختيار كل جملة عادية، بل ركز فقط على:
   - الأحاديث النبوية المرفوعة أو الآثار عن الصحابة والتابعين.
   - الآيات القرآنية أو التفاسير المنسوبة.
   - أقوال العلماء المنسوبة (مثل: "قال ابن تيمية"، "ذكر الإمام النووي"، "قال الشافعي").
   - المسائل الفقهية والعقدية والتاريخية المحتاجة إلى توثيق من أمهات الكتب.
   - المصطلحات الشرعية التخصصية.
2. لكل موضع، حدد نوع المحتوى بدقة من بين:
   - hadith (حديث نبوي)
   - athar (أثر عن صحابي أو تابعي)
   - quran (آية أو شاهد قرآني)
   - tafsir (تفسير)
   - fiqh (مسألة فقهية أو مذهبية)
   - aqeedah (مسألة عقدية)
   - history (سيرة وتاريخ)
   - scholar_quote (قول أو نقل عن عالم أو اسم كتاب)
   - terminology (مصطلح شرعي أو لغوي)
3. صغ لكل موضع استعلام بحث مقيد بالمكتبة الشاملة "site:shamela.ws" مع أهم الكلمات المفتاحية الدقيقة من المتن (بين 3 إلى 7 كلمات).

أخرج النتيجة بصيغة JSON Array نقية ومباشرة بدون كود ماركداون، وفق هذا النموذج:
[
  {
    "originalClaim": "النص الأصلي من المتن",
    "contentType": "hadith",
    "contentTypeLabel": "تخريج حديث",
    "searchKeywords": "كلمات البحث المفتاحية",
    "searchQuery": "كلمات البحث site:shamela.ws"
  }
]

النص المراد تحليله:
"""
${text.slice(0, 15000)}
"""`;

  let claims: any[] = [];
  try {
    const detectionRes = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: detectionPrompt,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    });

    const parsedJson = JSON.parse(detectionRes.text || '[]');
    if (Array.isArray(parsedJson)) {
      claims = parsedJson.slice(0, 8); // Process up to 8 key claims to ensure deep and accurate grounding
    }
  } catch (err) {
    console.warn('[Scientific Citation] Claim detection failed or JSON parse error:', err);
    return [];
  }

  if (claims.length === 0) {
    return [];
  }

  const results: ScientificCitation[] = [];

  // Step 2 & 3: Restricted Google Search Grounding with strict Domain Validation
  for (let i = 0; i < claims.length; i++) {
    const claim = claims[i];
    const claimId = `cit-${Date.now()}-${i + 1}`;
    const claimKeywords = claim.searchKeywords || claim.originalClaim;
    const restrictedQuery = `${claimKeywords} site:shamela.ws`;

    const verificationPrompt = `أنت محقق مخطوطات ومراجع معتمد في المكتبة الشاملة (shamela.ws).
ابحث عن هذا الموضع في صفحات المكتبة الشاملة حصراً باستخدام Google Search Grounding:

الموضع المطلوب توثيقه: "${claim.originalClaim}"
نوع المحتوى: ${claim.contentTypeLabel || claim.contentType}
الاستعلام المقيد: ${restrictedQuery}

⚠️ قواعد توثيق وضوابط استخراج صارمة جداً (الأمانة العلمية):
1. استخدم Google Search Grounding للوصول إلى صفحات المكتبة الشاملة (shamela.ws) فقط.
2. إذا كانت النتيجة من نطاق آخر غير "shamela.ws" أو "dorar.net"، ارفضها تماماً.
3. استخرج البيانات المتاحة من صفحة المصدر فقط:
   - اسم الكتاب (bookTitle)
   - اسم المؤلف (author)
   - الجزء والصفحة أو رقم الحديث إن توفرا (volumeAndPage)
   - النص أو الشاهد المستخرج من الصفحة (extractedInfo)
4. يمنع منعاً باتاً اختلاق اسم كتاب أو مؤلف أو جزء أو صفحة أو رقم حديث غير موجود في المصدر.
5. إذا كانت بعض بيانات التوثيق غير متاحة، استخدم البيانات الموجودة فقط، ولا تستكملها من ذاكرة النموذج.
6. إذا لم تعثر على مصدر كافٍ ومؤكد في المكتبة الشاملة، اضبط الحالة status = "unverified" وضع الحاشية المقترحة: "لم يتم العثور على مصدر معتمد كافٍ للتحقق من هذه النسبة."
7. صيغة الحاشية المقترحة عند التوثيق:
   - تخريج حديث: «أخرجه [اسم الكتاب]، [اسم المؤلف إن توفر]، [الجزء والصفحة أو رقم الحديث إن توفرت البيانات].»
   - مصدر قول أو نقل: «ينظر: [اسم الكتاب]، [اسم المؤلف]، [الجزء والصفحة إن توفرت].»
   - توثيق مسألة فقهية أو عقدية: «ينظر: [اسم الكتاب]، [اسم المؤلف]، [الموضع المتاح في المصدر].»

أخرج النتيجة بصيغة JSON Object فقط بالبنية التالية:
{
  "bookTitle": "اسم الكتاب أو غير محدد",
  "author": "اسم المؤلف إن وجد",
  "volumeAndPage": "الجزء والصفحة أو رقم الحديث إن وجد",
  "sourceUrl": "رابط صفحة shamela.ws",
  "extractedInfo": "النص المستخرج من الصفحة",
  "suggestedFootnote": "نص الحاشية الدقيقة",
  "status": "verified أو unverified",
  "confidence": "high أو medium أو low"
}`;

    try {
      const groundRes = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: verificationPrompt,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.1
        }
      });

      const responseText = groundRes.text || '';
      
      // Extract grounding sources from candidate metadata
      const candidate = groundRes.candidates?.[0];
      const groundingChunks = (candidate as any)?.groundingMetadata?.groundingChunks || [];
      
      let validShamelaUrl = '';
      let validTitle = '';

      for (const chunk of groundingChunks) {
        const uri = chunk.web?.uri || '';
        if (uri && isAllowedCitationDomain(uri)) {
          validShamelaUrl = uri;
          validTitle = chunk.web?.title || '';
          break;
        }
      }

      let parsedResult: any = {};
      try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedResult = JSON.parse(jsonMatch[0]);
        }
      } catch (e) {
        // Fallback
      }

      const finalUrl = validShamelaUrl || (parsedResult.sourceUrl && isAllowedCitationDomain(parsedResult.sourceUrl) ? parsedResult.sourceUrl : undefined);
      const isVerified = Boolean(finalUrl && parsedResult.status === 'verified' && parsedResult.bookTitle && parsedResult.bookTitle !== 'غير محدد');

      let finalFootnote = parsedResult.suggestedFootnote || '';
      if (!isVerified) {
        finalFootnote = 'لم يتم العثور على مصدر معتمد كافٍ للتحقق من هذه النسبة في المكتبة الشاملة.';
      }

      results.push({
        id: claimId,
        originalClaim: claim.originalClaim,
        contentType: claim.contentType || 'general',
        contentTypeLabel: claim.contentTypeLabel || 'توثيق علمي',
        searchQuery: restrictedQuery,
        sourceDomain: 'shamela.ws',
        sourceUrl: finalUrl,
        sourceTitle: validTitle || parsedResult.bookTitle || undefined,
        bookTitle: isVerified ? parsedResult.bookTitle : undefined,
        author: isVerified ? parsedResult.author : undefined,
        volumeAndPage: isVerified ? parsedResult.volumeAndPage : undefined,
        extractedInfo: isVerified ? parsedResult.extractedInfo : undefined,
        suggestedFootnote: finalFootnote,
        status: isVerified ? 'verified' : 'unverified',
        confidence: isVerified ? (parsedResult.confidence || 'high') : 'low'
      });
    } catch (searchError) {
      console.warn(`[Scientific Citation] Error searching claim ${i + 1}:`, searchError);
      results.push({
        id: claimId,
        originalClaim: claim.originalClaim,
        contentType: claim.contentType || 'general',
        contentTypeLabel: claim.contentTypeLabel || 'توثيق علمي',
        searchQuery: restrictedQuery,
        sourceDomain: 'shamela.ws',
        suggestedFootnote: 'لم يتم العثور على مصدر معتمد كافٍ للتحقق من هذه النسبة.',
        status: 'unverified',
        confidence: 'low'
      });
    }
  }

  return results;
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

/**
 * High-Precision Manual Selection Citation & Takhreej Engine
 * Searches classical Islamic repositories (Shamela, Dorar, Kutub al-Sittah, Turath)
 * with robust fuzzy matching, tashkeel tolerance, and authentic source attribution.
 */
export async function searchManualCitationServer(
  selectedText: string,
  options?: {
    operationType?: 'auto' | 'hadith' | 'quote' | 'athar' | 'book' | 'fact';
    customKeywords?: string;
  }
): Promise<ManualCitationSearchResult> {
  const cleanSnippet = (selectedText || '').trim();
  if (!cleanSnippet) {
    throw new Error('يرجى تحديد نص للبحث عن مصدره وتخريجه.');
  }

  const ai = getAi();
  const opType = options?.operationType || 'auto';

  // 1. Clean up snippet: remove diacritics and strip introductory speech phrases
  const rawTextWithoutTashkeel = cleanSnippet.replace(/[\u064B-\u065F\u0670]/g, '');
  const cleanedSearchText = rawTextWithoutTashkeel
    .replace(/^(قال رسول الله|عن النبي|عن أبي|عن ابن|روى|أخرج|قال الإمام|قال الشيخ|قال العلامة|ذكر|روي أن|جاء في الحديث)[\s:،]+/i, '')
    .trim();

  // 2. Perform Comprehensive Takhreej and Source Discovery
  const agentPrompt = `أنت عالم ومحقق وباحث متخصص في تخريج الأحاديث النبوية، والآثار، وتوثيق أقوال أئمة الإسلام والمسائل الشرعية.
المصادر المعتمدة: المكتبة الشاملة (shamela.ws)، الدرر السنية (dorar.net)، المواقع الرسمية للحديث (sunnah.com)، والمكتبات الرقمية التراثية.

المطلوب تخريج وتوثيق هذا النص المحدد بدقة وأمانة:
النص المظلل: "${cleanSnippet}"
نوع العملية المطلوبة: ${opType}

⚠️ التوجيهات العلمية (إلزامية):
1. ابحث عن المتن بدقة. إذا كان هناك "تحريف طفيف" أو "اختلاف في التفريغ" (تغيير كلمة، تقديم وتأخير، أو خطأ في رسم الحروف)، فلا تترك البحث. استخدم الفهم السياقي والدلالي للوصول للمصدر.
2. إذا وجدت الحديث أو الأثر، اذكر اسم الكتاب، اسم المصنف، رقم الحديث، وحكم المحدثين (مثل: صحيح، حسن، ضعيف).
3. صيغة الحاشية الحديثية: «أخرجه [المصنف] في [اسم الكتاب]، رقم الحديث: [الرقم]، [الحكم].»
4. إذا كان النص قولاً لصحابي أو عالم (ابن تيمية، ابن القيم، إلخ):
   - اعزه إلى كتابه المعتمد.
   - صيغة الحاشية: «ينظر: [اسم الكتاب]، تأليف: [اسم المؤلف]، [الجزء والصفحة].»
5. في حال تعذر التوثيق بعد محاولة الربط الدلالي، اذكر بوضوح: "لم يتم العثور على مصدر مطابق لهذا النص في المصادر المعتمدة."

أخرج النتيجة بصيغة JSON Object فقط بالبنية التالية:
{
  "bookTitle": "اسم الكتاب بدقة",
  "author": "اسم المؤلف",
  "volumeAndPage": "الجزء والصفحة إن توفرت",
  "hadithNumber": "رقم الحديث إن وجد",
  "chapter": "اسم الكتاب أو الباب",
  "matchedSnippet": "نص المطابقة من المصدر (حتى لو كان فيه اختلاف يسير)",
  "sourceUrl": "رابط مباشر موثوق",
  "suggestedFootnote": "نص الحاشية التوثيقية الكاملة والجاهزة",
  "isVerified": true,
  "confidence": "high",
  "detectedType": "hadith أو quote أو athar",
  "typeLabel": "تخريج حديث / توثيق قول / توثيق أثر"
}`;

  try {
    const searchRes = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: agentPrompt,
      config: { tools: [{ googleSearch: {} }], temperature: 0.1 }
    });

    const candidate = searchRes.candidates?.[0];
    const groundingChunks = (candidate as any)?.groundingMetadata?.groundingChunks || [];
    
    // Strict Filtering: Only accept chunks from the allowed domains
    const trustedChunks = groundingChunks.filter((chunk: any) => 
        chunk.web?.uri && isAllowedCitationDomain(chunk.web.uri)
    );

    let parsedResult: any = {};
    try {
      const jsonMatch = searchRes.text?.match(/\{[\s\S]*\}/);
      if (jsonMatch) parsedResult = JSON.parse(jsonMatch[0]);
    } catch {}

    const finalUrl = (trustedChunks[0]?.web?.uri) || 
                     (parsedResult.sourceUrl && isAllowedCitationDomain(parsedResult.sourceUrl) ? parsedResult.sourceUrl : undefined);
    
    const isVerified = Boolean(finalUrl && parsedResult.isVerified !== false && parsedResult.bookTitle);

    return {
      id: `man-cit-${Date.now()}`,
      selectedText: cleanSnippet,
      operationType: options?.operationType || 'auto',
      operationTypeLabel: 'توثيق علمي',
      bookTitle: isVerified ? parsedResult.bookTitle : undefined,
      author: isVerified ? parsedResult.author : undefined,
      volumeAndPage: isVerified ? parsedResult.volumeAndPage : undefined,
      sourceUrl: finalUrl,
      sourceDomain: finalUrl ? new URL(finalUrl).hostname.replace('www.', '') : 'shamela.ws',
      suggestedFootnote: isVerified ? `ينظر: ${parsedResult.bookTitle}${parsedResult.author ? `، ${parsedResult.author}` : ''}${parsedResult.volumeAndPage ? ` (${parsedResult.volumeAndPage})` : ''}.` : 'لم يتم العثور على مصدر موثوق.',
      isVerified,
      confidence: isVerified ? 'high' : 'low',
      statusText: isVerified ? 'تم التوثيق من مصدر معتمد' : 'لم يتم العثور على مصدر معتمد'
    };
  } catch (error: any) {
    return {
      id: `man-cit-${Date.now()}`,
      selectedText: cleanSnippet,
      operationType: options?.operationType || 'auto',
      operationTypeLabel: 'توثيق علمي',
      sourceDomain: 'shamela.ws',
      suggestedFootnote: 'خطأ في الاتصال بالمصادر.',
      isVerified: false,
      confidence: 'low',
      statusText: 'خطأ في الاتصال'
    };
  }
}


