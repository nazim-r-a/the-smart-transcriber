import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import {
  processArabicTextServer,
  transcribeAudioServer,
  analyzeImageServer,
  analyzePDFServer,
  addCitationsServer,
  analyzeStyleServer,
  verifyScientificCitationsServer,
  searchManualCitationServer,
  formatUserFriendlyError
} from './src/lib/gemini-service.ts';
import { getTelegramBotService } from './src/lib/telegram-bot.ts';

let currentFilename = '';
let currentDirname = '';

try {
  if (typeof __filename !== 'undefined') {
    currentFilename = __filename;
  } else if (import.meta && import.meta.url) {
    currentFilename = fileURLToPath(import.meta.url);
  }
} catch (e) {
  // Safe fallback
}

try {
  if (typeof __dirname !== 'undefined') {
    currentDirname = __dirname;
  } else if (currentFilename) {
    currentDirname = path.dirname(currentFilename);
  } else {
    currentDirname = process.cwd();
  }
} catch (e) {
  currentDirname = process.cwd();
}

// Ensure the uploads directory exists
const uploadsDir = path.resolve(process.cwd(), 'uploads');
const chunksBaseDir = path.resolve(uploadsDir, 'chunks');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(chunksBaseDir)) {
  fs.mkdirSync(chunksBaseDir, { recursive: true });
}

function sanitizeSafeId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(trimmed)) return null;
  return trimmed;
}

function resolveInside(baseDir: string, ...segments: string[]): string | null {
  const target = path.resolve(baseDir, ...segments);
  const normalizedBase = baseDir.endsWith(path.sep) ? baseDir : baseDir + path.sep;
  if (!target.startsWith(normalizedBase)) return null;
  return target;
}

function getFirebaseApiKey(): string {
  if (process.env.VITE_FIREBASE_API_KEY) return process.env.VITE_FIREBASE_API_KEY.trim();
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      return (cfg?.apiKey || '').trim();
    }
  } catch (_) {}
  return '';
}

async function verifyFirebaseIdTokenEmail(idToken: string): Promise<string | null> {
  const apiKey = getFirebaseApiKey();
  if (!apiKey || !idToken) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const userRecord = data?.users?.[0];
    return typeof userRecord?.email === 'string' ? userRecord.email.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

const upload = multer({ 
  dest: 'uploads/',
  limits: {
    fileSize: 250 * 1024 * 1024 // 250MB file size limit
  }
});

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: '100mb' }));
  app.use(express.urlencoded({ limit: '100mb', extended: true }));

  // API Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Telegram Bot status endpoint
  app.get('/api/telegram/status', async (req, res) => {
    try {
      const botService = getTelegramBotService();
      const configured = botService.isConfigured();
      const botUsername = botService.getBotUsername();
      const webhookInfo = configured ? await botService.getWebhookInfo().catch((): any => null) : null;
      res.json({
        status: configured ? 'active' : 'unconfigured',
        botUsername,
        configured,
        webhook: webhookInfo || { url: '' }
      });
    } catch (e) {
      const botService = getTelegramBotService();
      res.json({
        status: botService.isConfigured() ? 'active' : 'unconfigured',
        botUsername: botService.getBotUsername(),
        configured: botService.isConfigured()
      });
    }
  });

  // Telegram Webhook Handler (Receives updates from Telegram)
  app.post('/api/telegram/webhook', async (req, res) => {
    try {
      const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
      if (expectedSecret) {
        const receivedSecret = req.headers['x-telegram-bot-api-secret-token'];
        if (receivedSecret !== expectedSecret) {
          return res.status(401).json({ error: 'Unauthorized webhook request' });
        }
      }

      const update = req.body;
      if (!update || typeof update !== 'object') {
        return res.status(400).json({ error: 'Invalid update payload' });
      }

      const botService = getTelegramBotService();
      botService.processWebhookUpdate(update);

      // Telegram requires a 200 OK fast response
      res.status(200).json({ ok: true });
    } catch (error: any) {
      console.error('Error handling Telegram webhook update:', error);
      res.status(200).json({ ok: true });
    }
  });

  // Telegram Webhook Status endpoint
  app.get('/api/telegram/webhook', async (req, res) => {
    try {
      const botService = getTelegramBotService();
      const webhookInfo = await botService.getWebhookInfo();
      res.json({
        status: 'success',
        webhook: webhookInfo
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to get webhook info' });
    }
  });

  // Configure / Set Webhook endpoint
  app.post('/api/telegram/set-webhook', async (req, res) => {
    try {
      let { url, secretToken } = req.body || {};
      
      // Auto-construct url if not provided
      if (!url || typeof url !== 'string' || !url.trim()) {
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
        const host = req.headers['x-forwarded-host'] || req.headers.host;
        url = `${protocol}://${host}/api/telegram/webhook`;
      }

      const resolvedSecret = (typeof secretToken === 'string' && secretToken.trim())
        ? secretToken.trim()
        : process.env.TELEGRAM_WEBHOOK_SECRET?.trim();

      const botService = getTelegramBotService();
      const result = await botService.setWebhook(url.trim(), resolvedSecret);
      res.json({
        status: 'success',
        url: url.trim(),
        data: result
      });
    } catch (error: any) {
      console.error('Set webhook error:', error);
      res.status(500).json({ error: error.message || 'Failed to set webhook' });
    }
  });

  // Delete / Remove Webhook endpoint (falls back to polling)
  app.all('/api/telegram/delete-webhook', async (req, res) => {
    try {
      const botService = getTelegramBotService();
      const result = await botService.deleteWebhook(true);
      botService.start(); // Resume long polling
      res.json({
        status: 'success',
        message: 'Webhook removed and polling resumed',
        data: result
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to delete webhook' });
    }
  });

  // Telegram Bot broadcast endpoint
  app.post('/api/telegram/broadcast', async (req, res) => {
    try {
      const { message, email } = req.body || {};
      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (!adminEmail) {
        return res.status(403).json({ error: 'لم يتم تهيئة بريد المشرف (ADMIN_EMAIL) على الخادم.' });
      }

      const authHeader = req.headers.authorization;
      const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      let verifiedEmail: string | null = null;
      if (bearerToken) {
        verifiedEmail = await verifyFirebaseIdTokenEmail(bearerToken);
      }

      const effectiveEmail = verifiedEmail || (typeof email === 'string' ? email.trim().toLowerCase() : '');
      if (getFirebaseApiKey() && !verifiedEmail) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول بحساب مشرف موثق.' });
      }

      if (effectiveEmail !== adminEmail) {
        return res.status(403).json({ error: 'غير مصرح لك بإجراء هذا التعميم.' });
      }

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ error: 'الرجاء تزويد نص التعميم.' });
      }

      const botService = getTelegramBotService();
      const result = await botService.broadcastAnnouncement(message);
      
      res.json({
        status: 'success',
        ...result
      });
    } catch (error: any) {
      console.error('Telegram broadcast error:', error);
      res.status(500).json({ error: error.message || 'حدث خطأ أثناء إرسال التعميم' });
    }
  });

  // Save user daily reminder settings
  app.post('/api/telegram/save-reminder-settings', async (req, res) => {
    try {
      const { userId, chatId, enabled, time, name } = req.body;
      if (!userId) {
        return res.status(400).json({ error: 'معرف المستخدم غير محدد' });
      }

      const botService = getTelegramBotService();
      const result = botService.saveReminderSubscription(userId, {
        chatId: chatId || '',
        enabled: !!enabled,
        time: time || '09:00',
        name: name || ''
      });

      res.json({ status: 'success', data: result });
    } catch (error: any) {
      console.error('Save reminder settings error:', error);
      res.status(500).json({ error: error.message || 'حدث خطأ أثناء حفظ إعدادات التذكير' });
    }
  });

  // Get user daily reminder settings
  app.get('/api/telegram/get-reminder-settings', async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ error: 'معرف المستخدم غير محدد' });
      }

      const botService = getTelegramBotService();
      const subs = botService.getReminderSubscriptions();
      const userSub = subs[userId] || { enabled: false, time: '09:00', chatId: '' };

      res.json({ status: 'success', data: userSub });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'حدث خطأ أثناء جلب إعدادات التذكير' });
    }
  });

  // Check user telegram reachability
  app.get('/api/telegram/check-reachability', async (req, res) => {
    try {
      const chatId = req.query.chatId as string;
      if (!chatId) {
        return res.status(400).json({ error: 'معرف المحادثة (Chat ID) غير محدد' });
      }

      const botService = getTelegramBotService();
      const result = await botService.isUserReachable(chatId);
      res.json({ status: 'success', ...result });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'حدث خطأ أثناء فحص إمكانية المراسلة' });
    }
  });

  // Toggle user reminder status (enable / disable)
  app.post('/api/telegram/toggle-reminder-status', async (req, res) => {
    try {
      const { userId, enabled } = req.body;
      if (!userId) {
        return res.status(400).json({ error: 'معرف المستخدم غير محدد' });
      }

      const botService = getTelegramBotService();
      const subs = botService.getReminderSubscriptions();
      const userSub = subs[userId] || { chatId: '', time: '09:00', name: '' };

      userSub.enabled = !!enabled;
      const updated = botService.saveReminderSubscription(userId, userSub);

      res.json({ status: 'success', data: updated });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'حدث خطأ أثناء تغيير حالة الإشعارات' });
    }
  });

  // Send test reminder endpoint
  app.post('/api/telegram/send-test-reminder', async (req, res) => {
    try {
      const { chatId, name } = req.body;
      if (!chatId) {
        return res.status(400).json({ error: 'معرف المحادثة (Chat ID) مطلوب لإرسال التذكير التجريبي' });
      }

      const botService = getTelegramBotService();

      // First check if user is reachable
      const reachability = await botService.isUserReachable(chatId);
      if (!reachability.reachable) {
        return res.status(400).json({ error: reachability.reason || 'تعذر التواصل مع حساب تيليجرام. يرجى الضغط على Start في البوت أولاً.' });
      }

      const success = await botService.sendTestReminder(chatId, name);

      if (success) {
        res.json({ status: 'success', message: 'تم إرسال التذكير التجريبي بنجاح عبر تيليجرام' });
      } else {
        res.status(400).json({ error: `فشل إرسال التذكير التجريبي. يرجى التأكد من الضغط على Start في البوت https://t.me/${botService.getBotUsername()}` });
      }
    } catch (error: any) {
      console.error('Send test reminder error:', error);
      res.status(500).json({ error: error.message || 'حدث خطأ أثناء إرسال التذكير التجريبي' });
    }
  });

  // Citations / Takhrij endpoint
  app.post('/api/gemini/add-citations', async (req, res) => {
    const { text } = req.body;
    try {
      const result = await addCitationsServer(text);
      res.json({ text: result });
    } catch (error: any) {
      console.error("Error adding citations in API route:", error);
      res.status(500).json({ error: formatUserFriendlyError(error) });
    }
  });

  // Scientific Citation & Shamela Grounding endpoint
  app.post('/api/gemini/verify-scientific-citations', async (req, res) => {
    const { text, options } = req.body;
    try {
      const results = await verifyScientificCitationsServer(text, options);
      res.json({ citations: results });
    } catch (error: any) {
      console.error("Error verifying scientific citations in API route:", error);
      res.status(500).json({ error: formatUserFriendlyError(error) });
    }
  });

  // Manual Selection Citation & Shamela Search endpoint
  app.post('/api/gemini/search-manual-citation', async (req, res) => {
    const { selectedText, options } = req.body;
    try {
      const result = await searchManualCitationServer(selectedText, options);
      res.json({ result });
    } catch (error: any) {
      console.error("Error searching manual citation in API route:", error);
      res.status(500).json({ error: formatUserFriendlyError(error) });
    }
  });

  // Style Analyzer endpoint
  app.post('/api/gemini/analyze-style', async (req, res) => {
    const { text } = req.body;
    try {
      const result = await analyzeStyleServer(text);
      res.json({ style: result });
    } catch (error: any) {
      console.error("Error analyzing style in API route:", error);
      res.status(500).json({ error: formatUserFriendlyError(error) });
    }
  });

  // 1. Text processing streaming endpoint
  app.post('/api/gemini/process-text', async (req, res) => {
    req.setTimeout(0);
    res.setTimeout(0);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Cache-Control', 'no-cache');

    const { text, options } = req.body;

    try {
      const finalText = await processArabicTextServer(
        text,
        options,
        (chunk) => {
          res.write(JSON.stringify({ type: 'chunk', content: chunk }) + '\n');
        },
        (status) => {
          res.write(JSON.stringify({ type: 'status', content: status }) + '\n');
        }
      );

      if (finalText) {
        res.write(JSON.stringify({ type: 'final', content: finalText }) + '\n');
      }
    } catch (error: any) {
      console.error("Error processing Arabic text in API route:", error);
      res.write(JSON.stringify({ type: 'error', content: formatUserFriendlyError(error) }) + '\n');
    } finally {
      res.end();
    }
  });

  // Chunk upload status endpoint (for resuming)
  app.get('/api/upload-status', (req, res) => {
    try {
      const safeUploadId = sanitizeSafeId(req.query.uploadId);
      const total = parseInt(String(req.query.totalChunks || ''), 10);
      if (!safeUploadId || !Number.isInteger(total) || total <= 0 || total > 10000) {
        return res.status(400).json({ error: 'Invalid upload parameters' });
      }

      const chunksDir = resolveInside(chunksBaseDir, safeUploadId);
      if (!chunksDir) {
        return res.status(400).json({ error: 'Invalid upload directory' });
      }
      const uploadedChunks: number[] = [];

      if (fs.existsSync(chunksDir)) {
        for (let i = 0; i < total; i++) {
          if (fs.existsSync(path.join(chunksDir, `chunk-${i}`))) {
            uploadedChunks.push(i);
          }
        }
      }

      res.json({ uploadedChunks });
    } catch (error) {
      console.error('Error fetching upload status:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Finish upload endpoint (assembles chunks manually if skipped)
  app.post('/api/upload-finish', (req, res) => {
    try {
      const { uploadId, totalChunks, fileName } = req.body || {};
      const safeUploadId = sanitizeSafeId(uploadId);
      const total = parseInt(String(totalChunks || ''), 10);
      if (!safeUploadId || !Number.isInteger(total) || total <= 0 || total > 10000 || typeof fileName !== 'string') {
        return res.status(400).json({ error: 'Invalid upload finish parameters' });
      }

      const chunksDir = resolveInside(chunksBaseDir, safeUploadId);
      const safeFileName = path.basename(fileName);
      const ext = path.extname(safeFileName);
      const safeExt = /^\.[a-zA-Z0-9]+$/.test(ext) ? ext : '.mp3';
      const finalFileName = `${safeUploadId}${safeExt}`;
      const finalPath = resolveInside(uploadsDir, finalFileName);
      if (!chunksDir || !finalPath) {
        return res.status(400).json({ error: 'Invalid target path' });
      }

      // If already assembled, just return success
      if (fs.existsSync(finalPath) && !fs.existsSync(chunksDir)) {
        return res.json({ completed: true, fileId: finalFileName });
      }

      let allUploaded = true;
      for (let i = 0; i < total; i++) {
        if (!fs.existsSync(path.join(chunksDir, `chunk-${i}`))) {
          allUploaded = false;
          break;
        }
      }

      if (allUploaded) {
        if (fs.existsSync(finalPath)) {
          fs.unlinkSync(finalPath);
        }

        for (let i = 0; i < total; i++) {
          const currentChunkPath = path.join(chunksDir, `chunk-${i}`);
          const data = fs.readFileSync(currentChunkPath);
          fs.appendFileSync(finalPath, data);
          try {
            fs.unlinkSync(currentChunkPath);
          } catch (err) {}
        }

        try {
          fs.rmdirSync(chunksDir);
        } catch (err) {}

        return res.json({ completed: true, fileId: finalFileName, fileName: safeFileName });
      } else {
        return res.status(400).json({ error: 'Not all chunks are uploaded yet' });
      }
    } catch (err: any) {
      console.error('Error in upload-finish:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  // Chunk upload endpoint
  app.post('/api/upload-chunk', upload.single('file'), async (req, res) => {
    try {
      const { uploadId, chunkIndex, totalChunks, fileName } = req.body || {};
      const file = req.file;
      const safeUploadId = sanitizeSafeId(uploadId);
      const parsedChunkIndex = parseInt(String(chunkIndex ?? ''), 10);
      const total = parseInt(String(totalChunks ?? ''), 10);

      if (
        !safeUploadId ||
        !Number.isInteger(parsedChunkIndex) ||
        parsedChunkIndex < 0 ||
        !Number.isInteger(total) ||
        total <= 0 ||
        total > 10000 ||
        parsedChunkIndex >= total ||
        typeof fileName !== 'string' ||
        !file
      ) {
        if (file?.path && fs.existsSync(file.path)) {
          try { fs.unlinkSync(file.path); } catch (_) {}
        }
        return res.status(400).json({ error: 'من فضلك أرسل جميع بيانات مجزئ الرفع بشكل صحيح.' });
      }

      const chunksDir = resolveInside(chunksBaseDir, safeUploadId);
      if (!chunksDir) {
        if (file?.path && fs.existsSync(file.path)) {
          try { fs.unlinkSync(file.path); } catch (_) {}
        }
        return res.status(400).json({ error: 'معرف الرفع غير صالح.' });
      }

      if (!fs.existsSync(chunksDir)) {
        fs.mkdirSync(chunksDir, { recursive: true });
      }

      // Move chunk to a sorted path
      const chunkPath = path.join(chunksDir, `chunk-${parsedChunkIndex}`);
      try {
        fs.renameSync(file.path, chunkPath);
      } catch (err: any) {
        console.warn("fs.renameSync failed, falling back to copy and delete:", err);
        fs.copyFileSync(file.path, chunkPath);
        fs.unlinkSync(file.path);
      }

      // Verify if all chunks are uploaded
      let allUploaded = true;
      for (let i = 0; i < total; i++) {
        if (!fs.existsSync(path.join(chunksDir, `chunk-${i}`))) {
          allUploaded = false;
          break;
        }
      }

      if (allUploaded) {
        const safeFileName = path.basename(fileName);
        const ext = path.extname(safeFileName);
        const safeExt = /^\.[a-zA-Z0-9]+$/.test(ext) ? ext : '.mp3';
        // Use a strictly ASCII file name for the physical file on the server's disk to prevent
        // "TypeError: Cannot convert argument to a ByteString..." when uploading via `@google/genai`
        const finalFileName = `${safeUploadId}${safeExt}`;
        const finalPath = resolveInside(uploadsDir, finalFileName);
        if (!finalPath) {
          return res.status(400).json({ error: 'مسار الملف النهائي غير صالح.' });
        }

        // Ensure any existing file in this path is removed before assembling
        if (fs.existsSync(finalPath)) {
          fs.unlinkSync(finalPath);
        }

        for (let i = 0; i < total; i++) {
          const currentChunkPath = path.join(chunksDir, `chunk-${i}`);
          const data = fs.readFileSync(currentChunkPath);
          fs.appendFileSync(finalPath, data);
          try {
            fs.unlinkSync(currentChunkPath); // Delete chunk
          } catch (err) {
            console.error("Failed to delete temp chunk file:", err);
          }
        }

        // Clean up chunks folder
        try {
          fs.rmdirSync(chunksDir);
        } catch (err) {
          console.error("Failed to delete temp chunks folder:", err);
        }

        return res.json({ completed: true, fileId: finalFileName, fileName: safeFileName });
      }

      return res.json({ completed: false, status: `تم رفع الجزء ${parsedChunkIndex + 1} من ${total}` });
    } catch (e: any) {
      console.error('Error uploading chunk:', e);
      return res.status(500).json({ error: e.message || 'حدث خطأ أثناء رفع جزء الملف.' });
    }
  });

  // 2. Audio transcription streaming endpoint (supports file upload or pre-uploaded chunked file via fileId)
  app.post('/api/gemini/transcribe-audio', upload.single('file'), async (req, res) => {
    req.setTimeout(0);
    res.setTimeout(0);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Cache-Control', 'no-cache');

    const rawFileId = typeof req.body.fileId === 'string' ? path.basename(req.body.fileId) : null;
    const safeFilePath = rawFileId && /^[a-zA-Z0-9._-]+$/.test(rawFileId)
      ? resolveInside(uploadsDir, rawFileId)
      : null;
    const tempPath = req.file?.path || safeFilePath || undefined;
    const originalName = req.file?.originalname || req.body.fileName || 'audio_file.mp3';
    
    let mimeType = req.file?.mimetype || req.body.mimeType || '';
    if (!mimeType || mimeType === 'application/octet-stream' || mimeType.includes('plain')) {
      const ext = (path.extname(originalName) || path.extname(tempPath || '')).toLowerCase();
      const mimeMap: { [key: string]: string } = {
        '.mp3': 'audio/mp3',
        '.mpeg': 'audio/mp3',
        '.wav': 'audio/wav',
        '.m4a': 'audio/m4a',
        '.mp4': 'audio/mp4',
        '.ogg': 'audio/ogg',
        '.opus': 'audio/opus',
        '.webm': 'audio/webm',
        '.aac': 'audio/aac',
        '.flac': 'audio/flac',
      };
      mimeType = mimeMap[ext] || 'audio/mp3';
    }

    // Keep-alive heartbeat interval to keep HTTP connection alive during heavy processing
    const keepAlive = setInterval(() => {
      try {
        res.write(JSON.stringify({ type: 'ping' }) + '\n');
      } catch (_) {}
    }, 12000);

    try {
      if (!tempPath || !fs.existsSync(tempPath)) {
        clearInterval(keepAlive);
        res.write(JSON.stringify({ type: 'error', content: 'لم يتم العثور على الملف الصوتي المرفوع.' }) + '\n');
        res.end();
        return;
      }

      const finalText = await transcribeAudioServer(
        {
          path: tempPath,
          name: originalName,
          type: mimeType
        },
        (chunk) => {
          res.write(JSON.stringify({ type: 'chunk', content: chunk }) + '\n');
        },
        (status) => {
          res.write(JSON.stringify({ type: 'status', content: status }) + '\n');
        },
        (progress) => {
          res.write(JSON.stringify({ type: 'progress', content: progress }) + '\n');
        }
      );

      if (finalText) {
        res.write(JSON.stringify({ type: 'final', content: finalText }) + '\n');
      }
    } catch (error: any) {
      console.error("Error transcribing audio in API route:", error);
      res.write(JSON.stringify({ type: 'error', content: formatUserFriendlyError(error) }) + '\n');
    } finally {
      clearInterval(keepAlive);
      if (tempPath && fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch (err) {
          console.error("Error cleaning up temporary file:", err);
        }
      }
      res.end();
    }
  });

  // 3. Image analysis streaming endpoint
  app.post('/api/gemini/analyze-image', upload.single('file'), async (req, res) => {
    req.setTimeout(0);
    res.setTimeout(0);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Cache-Control', 'no-cache');

    const tempPath = req.file?.path;
    const highQuality = req.body?.highQuality === 'true';

    try {
      if (!req.file || !tempPath) {
        res.write(JSON.stringify({ type: 'error', content: 'لم يتم رفع صورة صالحة للتحليل.' }) + '\n');
        res.end();
        return;
      }

      await analyzeImageServer(
        {
          path: tempPath,
          name: req.file.originalname,
          type: req.file.mimetype
        },
        highQuality,
        (chunk) => {
          res.write(JSON.stringify({ type: 'chunk', content: chunk }) + '\n');
        },
        (status) => {
          res.write(JSON.stringify({ type: 'status', content: status }) + '\n');
        },
        (progress) => {
          res.write(JSON.stringify({ type: 'progress', content: progress }) + '\n');
        }
      );
    } catch (error: any) {
      console.error("Error analyzing image in API route:", error);
      res.write(JSON.stringify({ type: 'error', content: formatUserFriendlyError(error) }) + '\n');
    } finally {
      if (tempPath && fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch (err) {
          console.error("Error cleaning up temporary file:", err);
        }
      }
      res.end();
    }
  });

  // 4. PDF analysis streaming endpoint
  app.post('/api/gemini/analyze-pdf', upload.single('file'), async (req, res) => {
    req.setTimeout(0);
    res.setTimeout(0);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Cache-Control', 'no-cache');

    const tempPath = req.file?.path;

    try {
      if (!req.file || !tempPath) {
        res.write(JSON.stringify({ type: 'error', content: 'لم يتم رفع مِلَفّ PDF صالح.' }) + '\n');
        res.end();
        return;
      }

      let selectedPages: number[] | undefined;
      if (req.body.pages) {
        try {
          selectedPages = JSON.parse(req.body.pages);
        } catch (e) {
          console.error("Error parsing pages from request:", e);
        }
      }

      await analyzePDFServer(
        {
          path: tempPath,
          name: req.file.originalname,
          type: req.file.mimetype
        },
        selectedPages,
        (chunk) => {
          res.write(JSON.stringify({ type: 'chunk', content: chunk }) + '\n');
        },
        (status) => {
          res.write(JSON.stringify({ type: 'status', content: status }) + '\n');
        },
        (progress) => {
          res.write(JSON.stringify({ type: 'progress', content: progress }) + '\n');
        }
      );
    } catch (error: any) {
      console.error("Error analyzing PDF in API route:", error);
      res.write(JSON.stringify({ type: 'error', content: formatUserFriendlyError(error) }) + '\n');
    } finally {
      if (tempPath && fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch (err) {
          console.error("Error cleaning up temporary file:", err);
        }
      }
      res.end();
    }
  });

  // Global Error Handler to guarantee JSON responses of any unhandled router errors (e.g. from multer)
  app.use((err: any, req: any, res: any, next: any) => {
    console.error("Global Express Error Handler Caught:", err);
    // If headers have already been sent, delegate to standard handler
    if (res.headersSent) {
      return next(err);
    }
    res.status(err.status || 500).json({
      error: formatUserFriendlyError(err)
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    try {
      const botService = getTelegramBotService();
      botService.start();
      // Check for scheduled daily reminders every 15 minutes
      setInterval(() => {
        botService.processScheduledReminders().catch(err => {
          console.error('Scheduled reminders check error:', err);
        });
      }, 15 * 60 * 1000);
    } catch (botErr) {
      console.error('Failed to start Telegram Bot service:', botErr);
    }
  });
}

startServer();
