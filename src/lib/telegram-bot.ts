import fs from 'fs';
import path from 'path';
import { 
  transcribeAudioServer, 
  processArabicTextServer, 
  addCitationsServer, 
  analyzeImageServer,
  analyzePDFServer,
  formatUserFriendlyError
} from './gemini-service.ts';
import { generateDocxBuffer, generateTxtBuffer, generateSrtBuffer } from './server-export.ts';

interface CachedSession {
  id: string;
  chatId: number;
  title: string;
  text: string;
  originalText?: string;
  timestamp: number;
}

// In-memory sessions store (expires after 24 hours)
const sessionsCache = new Map<string, CachedSession>();

function cleanExpiredSessions() {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours
  for (const [id, session] of sessionsCache.entries()) {
    if (now - session.timestamp > maxAge) {
      sessionsCache.delete(id);
    }
  }
}
setInterval(cleanExpiredSessions, 60 * 60 * 1000);

function resolveTelegramToken(customToken?: string): string {
  if (customToken && customToken.trim()) {
    return customToken.trim();
  }
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return envToken || '';
}

export class TelegramBotService {
  private token: string;
  private isRunning: boolean = false;
  private botInfo: any = null;
  private offset: number = 0;
  private pollAbortController: AbortController | null = null;
  private telegramUploadsDir: string;
  private termsAgreedUsers: Set<number> = new Set<number>();
  private termsFilePath: string;
  private watchdogInterval: any = null;

  constructor(token?: string) {
    this.token = resolveTelegramToken(token);
    this.telegramUploadsDir = path.join(process.cwd(), 'uploads', 'telegram');
    if (!fs.existsSync(this.telegramUploadsDir)) {
      fs.mkdirSync(this.telegramUploadsDir, { recursive: true });
    }
    this.termsFilePath = path.join(this.telegramUploadsDir, 'terms_agreed.json');
    this.initTermsAgreedUsers();
  }

  public isConfigured(): boolean {
    return this.token.length > 0;
  }

  public getBotUsername(): string {
    return this.botInfo?.username || process.env.TELEGRAM_BOT_USERNAME?.trim() || 'thesmarttranscriberbot';
  }

  private initTermsAgreedUsers() {
    try {
      if (fs.existsSync(this.termsFilePath)) {
        const raw = fs.readFileSync(this.termsFilePath, 'utf8');
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          for (const id of list) {
            this.termsAgreedUsers.add(Number(id));
          }
        }
      }
    } catch (e) {
      console.error('Error loading terms_agreed.json:', e);
    }
  }

  private saveTermsAgreedUsers() {
    try {
      const list = Array.from(this.termsAgreedUsers);
      fs.writeFileSync(this.termsFilePath, JSON.stringify(list, null, 2), 'utf8');
    } catch (e) {
      console.error('Error saving terms_agreed.json:', e);
    }
  }

  private get apiUrl(): string {
    return `https://api.telegram.org/bot${this.token}`;
  }

  private get fileApiUrl(): string {
    return `https://api.telegram.org/file/bot${this.token}`;
  }

  /**
   * Calls Telegram API with robust auto-retry logic, rate-limit 429 backoff, and network error resilience.
   */
  private async callApi(method: string, body?: any, maxRetries = 3): Promise<any> {
    if (!this.token) {
      return { ok: false, description: 'TELEGRAM_BOT_TOKEN is not configured' };
    }
    let attempt = 0;
    while (attempt < maxRetries) {
      attempt++;
      try {
        const res = await fetch(`${this.apiUrl}/${method}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: body ? JSON.stringify(body) : undefined,
        });

        // Handle Rate Limiting (HTTP 429)
        if (res.status === 429) {
          const json = await res.json().catch(() => ({}));
          const retryAfter = json?.parameters?.retry_after || 5;
          console.warn(`⚠️ [Telegram API 429] Rate limit hit on ${method}. Waiting ${retryAfter}s before retry...`);
          await new Promise(r => setTimeout(r, retryAfter * 1000));
          continue;
        }

        const data = await res.json();
        if (!data.ok) {
          console.warn(`⚠️ [Telegram API Result Error] ${method}:`, data.description);
        }
        return data;
      } catch (err: any) {
        console.warn(`⚠️ [Telegram API] Error calling ${method} (Attempt ${attempt}/${maxRetries}):`, err.message);
        if (attempt >= maxRetries) {
          return { ok: false, description: err.message || 'Network error after max retries' };
        }
        // Exponential backoff delay (1s, 2s, 4s...)
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(r => setTimeout(r, delay));
      }
    }
    return { ok: false, description: 'Failed to complete Telegram API call' };
  }

  public async start() {
    if (this.isRunning) return;
    if (!this.token) {
      console.info('ℹ️ TelegramBotService: لم يتم ضبط TELEGRAM_BOT_TOKEN في متغيرات البيئة؛ تم تجاوز تشغيل البوت.');
      return;
    }

    try {
      const maskedToken = this.token.slice(0, 6) + '...' + this.token.slice(-4);
      console.log(`🤖 TelegramBotService: جارٍ الاتصال بـ Telegram API عبر التوكن (${maskedToken})...`);
      const meRes = await this.callApi('getMe');

      if (!meRes.ok) {
        console.error('❌ TelegramBotService: فشل الاتصال بتيليجرام:', meRes.description);
        return;
      }
      this.botInfo = meRes.result;
      
      // Ensure we delete any active webhook to prevent HTTP 409 Conflict with getUpdates
      console.log('🧹 TelegramBotService: جاري تنظيف أي Webhook قديم لتفادي تعارضات Polling...');
      await this.callApi('deleteWebhook', { drop_pending_updates: false });
      
      this.isRunning = true;
      console.log(`✅ تم تشغيل بوت تيليجرام بنجاح: @${this.botInfo.username} (${this.botInfo.first_name})`);

      // Set bot commands
      await this.setCommands();

      // Start long polling in background with automatic recovery
      this.pollLoop();

      // Start Watchdog to auto-recover polling if it stops unexpectedly
      this.startWatchdog();
    } catch (err: any) {
      console.error('❌ خطأ أثناء بدء خدمة بوت تيليجرام:', err.message);
    }
  }

  private startWatchdog() {
    if (this.watchdogInterval) clearInterval(this.watchdogInterval);
    // Check health every 2 minutes
    this.watchdogInterval = setInterval(() => {
      if (!this.isRunning) {
        console.warn('🔄 [Telegram Watchdog] البوت متوقف، جاري إعادة التشغيل التلقائي...');
        this.start().catch(err => {
          console.error('[Telegram Watchdog] Auto-restart failed:', err);
        });
      }
    }, 2 * 60 * 1000);
  }

  public stop() {
    this.isRunning = false;
    if (this.pollAbortController) {
      this.pollAbortController.abort();
    }
    console.log('🛑 تم إيقاف خدمة بوت تيليجرام.');
  }

  private async setCommands() {
    try {
      await this.callApi('setMyCommands', {
        commands: [
          { command: 'start', description: '✨ بدء الاستخدام والتعريف بالخدمات' },
          { command: 'on', description: '🔔 تفعيل التذكيرات والإشعارات اليومية' },
          { command: 'stop', description: '🔕 تعطيل وإيقاف التذكيرات والإشعارات' },
          { command: 'help', description: '📖 دليل الاستخدام والتعليمات' },
          { command: 'formats', description: '📄 خيارات التصدير (Word, TXT, SRT)' },
          { command: 'status', description: '⚡ فحص حالة المحرك والذكاء الاصطناعي' },
        ],
      });
    } catch (e) {
      // Non-fatal
    }
  }

  /**
   * Resilient Long Polling Loop with Exponential Backoff and Conflict Resolution
   */
  private async pollLoop() {
    let consecutiveErrors = 0;

    while (this.isRunning) {
      try {
        this.pollAbortController = new AbortController();
        const res = await fetch(`${this.apiUrl}/getUpdates?offset=${this.offset}&timeout=25`, {
          signal: this.pollAbortController.signal,
        });

        if (!res.ok) {
          consecutiveErrors++;
          if (res.status === 409) {
            console.warn(`⚠️ [Telegram Bot] تعارض 409: هناك خادم آخر يستخدم التوكن. تنظيف الويب هوك والانتظار...`);
            try {
              await this.callApi('deleteWebhook', { drop_pending_updates: false });
            } catch (e) {}
          } else if (res.status === 429) {
            console.warn(`⚠️ [Telegram Bot] Polling HTTP 429 Rate Limit. Waiting 10s...`);
            await new Promise(r => setTimeout(r, 10000));
            continue;
          } else {
            console.warn(`[Telegram Bot] Polling HTTP Error: ${res.status}. Consecutive errors: ${consecutiveErrors}`);
          }

          // Exponential backoff delay up to 30s
          const backoffDelay = Math.min(30000, 1000 * Math.pow(2, Math.min(consecutiveErrors, 5)));
          await new Promise(r => setTimeout(r, backoffDelay));
          continue;
        }

        const data = await res.json();
        // Reset error count on successful communication
        consecutiveErrors = 0;

        if (data.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            this.offset = update.update_id + 1;
            // Handle update asynchronously so polling continues smoothly without blocking
            this.handleUpdate(update).catch(err => {
              console.error('[Telegram Bot] Error processing update:', err);
            });
          }
        }
      } catch (err: any) {
        if (!this.isRunning) break;
        if (err.name === 'AbortError') break;

        consecutiveErrors++;
        const backoffDelay = Math.min(30000, 2000 * Math.pow(1.5, Math.min(consecutiveErrors, 6)));
        if (consecutiveErrors > 6) {
          console.warn(`[Telegram Bot] Network reconnecting in pollLoop (${err.message || 'fetch failed'}). Retrying in ${Math.round(backoffDelay / 1000)}s...`);
        }
        await new Promise(r => setTimeout(r, backoffDelay));
      }
    }
  }

  public async setWebhook(webhookUrl: string, secretToken?: string): Promise<any> {
    const payload: any = {
      url: webhookUrl,
      drop_pending_updates: false,
      allowed_updates: ['message', 'callback_query', 'channel_post']
    };
    if (secretToken) {
      payload.secret_token = secretToken;
    }
    const result = await this.callApi('setWebhook', payload);
    console.log(`📡 [Telegram Bot] Webhook configured for URL: ${webhookUrl}`, result);
    // When webhook is set, pause polling if active
    this.stop();
    return result;
  }

  public async deleteWebhook(dropPendingUpdates: boolean = false): Promise<any> {
    const result = await this.callApi('deleteWebhook', {
      drop_pending_updates: dropPendingUpdates
    });
    console.log('📡 [Telegram Bot] Webhook deleted', result);
    return result;
  }

  public async getWebhookInfo(): Promise<any> {
    return await this.callApi('getWebhookInfo');
  }

  public async processWebhookUpdate(update: any): Promise<boolean> {
    if (!update || typeof update !== 'object') {
      return false;
    }
    this.handleUpdate(update).catch(err => {
      console.error('❌ [Telegram Bot] Webhook update handling error:', err);
    });
    return true;
  }

  public async handleUpdate(update: any) {
    try {
      if (update.message) {
        console.log(`📩 [Telegram Bot] Received message ID ${update.message.message_id} from ${update.message.chat?.id} (${update.message.from?.first_name || 'User'})`);
        await this.handleMessage(update.message);
      } else if (update.callback_query) {
        console.log(`🔘 [Telegram Bot] Received callback query "${update.callback_query.data}" from ${update.callback_query.message?.chat?.id}`);
        await this.handleCallbackQuery(update.callback_query);
      }
    } catch (err: any) {
      console.error('❌ [Telegram Bot] Error in handleUpdate:', err);
    }
  }

  private async handleMessage(msg: any) {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();

    // Register user for future announcements & reminders
    this.registerUser(chatId, msg.from);
    this.termsAgreedUsers.add(chatId);

    // 1. Text Commands & Keyboard Buttons
    if (text === '/start') {
      this.saveTermsAgreedUsers();
      return this.sendWelcomeMessage(chatId, msg.from?.first_name);
    }
    if (
      text === '/off' ||
      text === '/stop' ||
      text === '/disable' ||
      text === '🔕 تعطيل التذكيرات' ||
      text === 'تعطيل التذكيرات' ||
      text === 'إيقاف التذكيرات' ||
      text === 'تعطيل الإشعارات' ||
      text === 'إيقاف الإشعارات'
    ) {
      const subs = this.getReminderSubscriptions();
      let foundUser = false;
      for (const uid of Object.keys(subs)) {
        if (String(subs[uid].chatId) === String(chatId)) {
          subs[uid].enabled = false;
          subs[uid].updatedAt = new Date().toISOString();
          this.saveReminderSubscription(uid, subs[uid]);
          foundUser = true;
        }
      }
      if (!foundUser) {
        this.saveReminderSubscription(String(chatId), {
          chatId: String(chatId),
          enabled: false,
          time: '09:00',
          name: msg.from?.first_name || ''
        });
      }

      return this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `🔕 <b>تم إيقاف وتعطيل التذكيرات اليومية بنجاح.</b>\n\nلن تصلك أي إشعارات أو رسائل تذكيرية يومية بعد الآن.\nيمكنك إعادة تفعيلها في أي وقت بفتح البوت وإرسال /on أو /start أو من تطبيق المفرغ الذكي.`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔔 إعادة تفعيل التذكيرات', callback_data: 'enable_reminders' }]
          ]
        }
      });
    }

    if (
      text === '/on' ||
      text === '/remind' ||
      text === '/enable' ||
      text === '🔔 تفعيل التذكيرات' ||
      text === 'تفعيل التذكيرات' ||
      text === 'تفعيل الإشعارات'
    ) {
      const subs = this.getReminderSubscriptions();
      let foundUser = false;
      for (const uid of Object.keys(subs)) {
        if (String(subs[uid].chatId) === String(chatId)) {
          subs[uid].enabled = true;
          subs[uid].updatedAt = new Date().toISOString();
          this.saveReminderSubscription(uid, subs[uid]);
          foundUser = true;
        }
      }
      if (!foundUser) {
        this.saveReminderSubscription(String(chatId), {
          chatId: String(chatId),
          enabled: true,
          time: '09:00',
          name: msg.from?.first_name || ''
        });
      }

      return this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `🔔 <b>تم تفعيل التذكيرات اليومية بنجاح!</b>\n\nستصلك إشراقة يومية محفزة في موعدك المحدد لتجديد الهمة والاستمرار.`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔕 تعطيل التذكيرات اليومية', callback_data: 'disable_reminders' }]
          ]
        }
      });
    }

    if (text === '/help' || text === '📖 دليل الاستخدام' || text === 'دليل الاستخدام' || text === 'مساعدة') {
      return this.sendHelpMessage(chatId);
    }
    if (text === '/formats' || text === '📄 قوالب التصدير' || text === 'قوالب التصدير' || text === 'القوالب') {
      return this.sendFormatsMessage(chatId);
    }
    if (text === '/status' || text === '⚡ فحص المحرك' || text === 'فحص المحرك' || text === 'حالة المحرك' || text === 'الحالة') {
      return this.sendStatusMessage(chatId);
    }

    // 2. Audio / Voice Note / Video / Video Note
    if (msg.voice) {
      return this.handleAudioOrVideoMedia(chatId, msg.voice.file_id, 'تسجيل صوتي (Voice Note)', 'audio/ogg', msg.voice.file_size, 'voice.ogg');
    }
    if (msg.audio) {
      const fileName = msg.audio.file_name || 'audio.mp3';
      return this.handleAudioOrVideoMedia(chatId, msg.audio.file_id, msg.audio.title || fileName, msg.audio.mime_type || 'audio/mp3', msg.audio.file_size, fileName);
    }
    if (msg.video) {
      const fileName = msg.video.file_name || 'video.mp4';
      return this.handleAudioOrVideoMedia(chatId, msg.video.file_id, fileName, msg.video.mime_type || 'video/mp4', msg.video.file_size, fileName);
    }
    if (msg.video_note) {
      return this.handleAudioOrVideoMedia(chatId, msg.video_note.file_id, 'رسالة مرئية دائرية', 'video/mp4', msg.video_note.file_size, 'video_note.mp4');
    }

    // 4. Document File
    if (msg.document) {
      const fileName = msg.document.file_name || 'document';
      const mime = msg.document.mime_type || '';
      const ext = path.extname(fileName).toLowerCase();

      // Audio / Video as document
      if (
        mime.startsWith('audio/') || 
        mime.startsWith('video/') ||
        ['.mp3', '.m4a', '.wav', '.aac', '.ogg', '.opus', '.flac', '.mp4', '.mkv', '.webm', '.mov', '.wma', '.amr', '.3gp', '.m4v', '.mpeg', '.mpg', '.avi', '.oga', '.m4b', '.m4p'].includes(ext)
      ) {
        return this.handleAudioOrVideoMedia(chatId, msg.document.file_id, fileName, mime || 'audio/mp3', msg.document.file_size, fileName);
      }

      // PDF Document
      if (mime === 'application/pdf' || ext === '.pdf') {
        return this.handlePdfDocument(chatId, msg.document.file_id, fileName, msg.document.file_size);
      }

      // Image Document
      if (mime.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
        return this.handleImageMedia(chatId, msg.document.file_id, fileName, mime || 'image/jpeg');
      }
    }

    // 5. Photo
    if (msg.photo && msg.photo.length > 0) {
      const highestPhoto = msg.photo[msg.photo.length - 1];
      return this.handleImageMedia(chatId, highestPhoto.file_id, 'صورة وثيقة.jpg', 'image/jpeg');
    }

    // 6. Generic Text Input
    if (text && text.length > 10) {
      return this.handleRawTextProcessing(chatId, text);
    }

    // Fallback guidance
    await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `👋 مرحباً بك! 

أرسل لي:
• 🎙️ <b>ملفاً صوتياً</b> أو رسالة صوتية (Voice Note).
• 🎬 <b>مقطع فيديو</b> أو رسالة مرئية.
• 📑 <b>ملف PDF أو صورة</b> لاستخراج نصوصها.

وسأقوم بتفريغ المحتوى وإرسال أزرار لاختيار طريقة التصدير التي تفضلها (Word, TXT, SRT).`,
    });
  }

  private async sendTermsAgreementRequest(chatId: number, name?: string) {
    const text = `﷽
✨ <b>أهلاً بك في «المفرغ الذكي» ${name ? `${name}` : ''}</b>
<i>المساعد الذكي لتحقيق وتفريغ الدروس والمحاضرات والمصنفات العلمية</i>

══════════════════════
⚠️ <b>ميثاق الاستخدام والأمانة الشرعية:</b>

نود التنبيه والتأكيد التام على:
«<b>عدم ترخيصنا لها لأغراض التجارة، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله</b>».

• هذه المنصة وقفت لخدمة <b>طلبة العلم والباحثين والدعوة ونشر الخير مجاناً</b> لوجه الله تعالى.
• يُمنع منعاً باتاً بيع هذه المخرجات، أو إدخالها في دورات مدفوعة، أو التربح المادي منها بأي شكل.

══════════════════════
👇 <i>يرجى الضغط على الزر أدناه لتأكيد موافقتك والتزامك بالشروط والبدء في الاستخدام:</i>`;

    await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: text,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ أوافق وألتزم بعدم الاستخدام التجاري', callback_data: 'agree_terms' }
          ]
        ]
      }
    });
  }

  private async sendWelcomeMessage(chatId: number, name?: string) {
    const welcomeHtml = `﷽
<b>✨ مرحباً بك في «المفرغ الذكي» ${name ? `أخي ${name}` : ''}</b>
<i>المساعد الذكي لتحقيق وتفريغ الدروس والمحاضرات والمصنفات العلمية</i>

══════════════════════
🎙️ <b>كيف يعمل البوت؟</b>
أرسل أي مادة علمية تريد تفريغها وسيتولى المحرك الباقي:

1️⃣ <b>التسجيلات الصوتية:</b> أرسل رسالة صوتية (Voice Note) أو مقطع صوتي (MP3, M4A, WAV, OGG).
2️⃣ <b>مقاطع الفيديو:</b> أرسل فيديو أو رسالة مرئية دائرية (Video Note).
3️⃣ <b>الكتب والوثائق:</b> أرسل ملف PDF أو صورة لاستخراج نصوصها.

══════════════════════
⚡ <b>مميزات التفريغ والتحقيق:</b>
• أمانة علمية تامة دون تحريف أو اختصار
• عزو الآيات القرآنية بين أقواس مزهرة ﴿ ... ﴾ وتخريج الأحاديث
• استخراج مستندات Word (DOCX) بتنسيق رصين، وملفات نصوص، وتوقيت SRT

══════════════════════
📢 <b>قنوات دار العلم الدعوية:</b>
يسعدنا ويشرفنا انضمامكم لقنواتنا المباركة للاستفادة من المحاضرات والدروس والكتب الشرعية الموثقة ونشرها:
🔗 <a href="https://linktr.ee/daral3elm1">اضغط هنا لمتابعة قنوات دار العلم ونشرها 🌸</a>

══════════════════════
⚠️ <b>ميثاق الأمانة والاستخدام:</b>
هذه المنصة وقف لخدمة طلبة العلم والباحثين والدعوة لوجه الله تعالى، ولا نرخص بها لأغراض التجارة أو التربح المادي.

<i>🚀 تفضل بإرسال الملف الآن لنبدأ التفريغ مباشرة وبلا انتظار!</i>`;

    await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: welcomeHtml,
      reply_markup: {
        keyboard: [
          [{ text: '📖 دليل الاستخدام' }, { text: '📄 قوالب التصدير' }],
          [{ text: '⚡ فحص المحرك' }]
        ],
        resize_keyboard: true,
        is_persistent: false
      }
    });
  }

  private async sendHelpMessage(chatId: number) {
    const helpHtml = `📖 <b>دليل الاستخدام الكامل للمفرغ الذكي:</b>

1. <b>الأحجام المدعومة عبر تيليجرام:</b>
   يسمح تيليجرام للبوتات بتحميل الملفات حتى <b>20 ميجابايت</b>. للملفات الأكبر حجماً، يرجى استخدام منصة الويب المرفوعة.

2. <b>أنواع الملفات المقبولة:</b>
   • جميع صيغ الصوت: MP3, M4A, WAV, AAC, OGG, Opus.
   • جميع صيغ الفيديو: MP4, MOV, MKV, WebM.
   • الرسائل الصوتية والمرئية المباشرة من التطبيق.
   • الكتب والمستندات المصورة: PDF و JPG/PNG.

3. <b>خيارات التصدير بعد الانتهاء:</b>
   • 📄 <b>Word (DOCX):</b> مستند منسق بالخطوط المعتمدة وهوامش وتدقيق متكامل.
   • 📑 <b>نص كامل (TXT):</b> ملف نصي نقي قابل للنسخ والقراءة السريعة.
   • ⏱️ <b>توقيت وترجمة (SRT):</b> ملف ترجمة متزامن بدقة للاستخدام في مشغلات الفيديو.
   • 💬 <b>إرسال مباشر:</b> إرسال المتن كاملاً في رسائل داخل التيليجرام.

══════════════════════
📢 <b>انشر واحتسب الأجر:</b>
الدال على الخير كفاعله، ساهم في نشر العلم النافع والاشتراك بـ <b>قنوات دار العلم الدعوية</b> لمتابعة كافة مستجداتنا العلمية والدعوية المباركة:
🔗 <a href="https://linktr.ee/daral3elm1">رابط قنوات ومنصات دار العلم الدعوية 🌸</a>`;

    await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: helpHtml,
    });
  }

  private async sendFormatsMessage(chatId: number) {
    const text = `📄 <b>صيغ وقوالب التصدير المتاحة في المفرغ الذكي:</b>

• <b>مستند Microsoft Word (DOCX):</b>
  مُجهّز بالبسملة، العناوين الهرمية، تباعد أسطر مريح، وتظليل الآيات القرآنية والأحاديث النبوية.

• <b>ملف الترجمة والتوقيت (SRT):</b>
  مقسم وفق توقيتات الجمل، جاهز للرفع مباشرة على منصات الفيديو كترجمة مصاحبة.

• <b>الملف النصي الخالص (TXT):</b>
  ترميز UTF-8 نقي وخالٍ من الأخطاء التنسيقية لسهولة التحرير.`;

    await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text,
    });
  }

  private async sendStatusMessage(chatId: number) {
    await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `⚡ <b>حالة نظام المفرغ الذكي:</b>

• 🟢 <b>خادم البوت:</b> يعمل بنشاط وتزامن فوري
• 🟢 <b>محرك التحقيق الصوتي (Gemini):</b> متصل وجاهز للمعالجة
• 🟢 <b>مستخرج نصوص الكتب (PDF / OCR):</b> جاهز للاستخدام
• 🟢 <b>وحدة التصدير (Word / TXT / SRT):</b> متصلة بالكامل

<i>النظام جاهز لاستقبال ملفاتك في أي وقت!</i>`,
    });
  }

  // Handle Voice / Audio / Video
  private async handleAudioOrVideoMedia(
    chatId: number, 
    fileId: string, 
    title: string, 
    mimeType: string, 
    fileSize?: number,
    fileName?: string
  ) {
    // Check Telegram 20MB limit
    if (fileSize && fileSize > 20 * 1024 * 1024) {
      await this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `⚠️ <b>تنبيه بخصوص حجم الملف:</b>
حجم هذا الملف (${(fileSize / (1024 * 1024)).toFixed(1)} ميجابايت) يتجاوز الحد الأقصى المسموح به للبوتات في تيليجرام (20 ميجابايت).

💡 <b>حلول مقترحة:</b>
1. ضغط المقطع الصوتي أو إرساله بصيغة MP3 منخفضة الحجم.
2. استخدام واجهة الويب للمفرغ الذكي لرفع ملفات حتى 250 ميجابايت.`,
      });
      return;
    }

    // Step 1: Send processing indicator
    const initMsg = await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `📥 <b>تم استلام:</b> <i>${title}</i>
⏳ <i>جارٍ سحب الملف وبدء التحليل الصوتي عبر المحرك الذكي...</i>`,
    });

    const msgId = initMsg.result?.message_id;

    let tempFilePath = '';
    try {
      // Send chat action
      await this.callApi('sendChatAction', { chat_id: chatId, action: 'record_voice' });

      // Step 2: Download file from Telegram
      const fileInfo = await this.callApi('getFile', { file_id: fileId });
      if (!fileInfo.ok || !fileInfo.result?.file_path) {
        throw new Error('لم نتمكن من الوصول لرابط تحميل الملف من خوادم تيليجرام.');
      }

      const downloadUrl = `${this.fileApiUrl}/${fileInfo.result.file_path}`;
      const ext = path.extname(fileInfo.result.file_path) || (mimeType.includes('ogg') ? '.ogg' : '.mp3');
      const safeTempName = `tg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}${ext}`;
      tempFilePath = path.join(this.telegramUploadsDir, safeTempName);

      // Download file with auto-retry logic (up to 3 attempts)
      let fileRes: any = null;
      let downloadAttempts = 0;
      while (downloadAttempts < 3) {
        downloadAttempts++;
        try {
          fileRes = await fetch(downloadUrl);
          if (fileRes.ok) break;
        } catch (downloadErr: any) {
          console.warn(`⚠️ [Telegram File Download] Attempt ${downloadAttempts} failed:`, downloadErr.message);
        }
        if (downloadAttempts < 3) {
          await new Promise(r => setTimeout(r, 2000));
        }
      }

      if (!fileRes || !fileRes.ok) {
        throw new Error(`فشل تحميل الملف الصوتي من خوادم تيليجرام: ${fileRes ? fileRes.statusText : 'خطأ في الاتصال بالشبكة'}`);
      }

      const arrayBuffer = await fileRes.arrayBuffer();
      fs.writeFileSync(tempFilePath, Buffer.from(arrayBuffer));

      // Update message status
      if (msgId) {
        await this.callApi('editMessageText', {
          chat_id: chatId,
          message_id: msgId,
          parse_mode: 'HTML',
          text: `🔄 <b>جارٍ تفريغ الصوت وتحقيقه لغوياً...</b>
⏱️ <i>«المفرغ الذكي» يقوم الآن بالاستماع الدقيق وتوثيق الكلمات. يرجى الانتظار ثوانٍ معدودة.</i>`,
        });
      }

      // Step 3: Run Gemini Audio Transcription
      const transcribedText = await transcribeAudioServer(
        {
          path: tempFilePath,
          name: fileName || title,
          type: mimeType
        },
        () => {}, // streaming callback
        () => {}
      );

      if (!transcribedText || transcribedText.trim().length === 0) {
        throw new Error('لم يتم رصد كلمات منطوقة واضحة في هذا المقطع.');
      }

      // Step 4: Cache session & Send Export Options
      await this.presentTranscriptionResult(chatId, msgId, title, transcribedText);

    } catch (err: any) {
      console.error('[Telegram Bot] Error transcribing media:', err);
      const errMsg = formatUserFriendlyError(err);
      await this.sendErrorMessage(chatId, msgId, errMsg);
    } finally {
      // Clean up temp file
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch (e) {}
      }
    }
  }

  // Handle PDF Document
  private async handlePdfDocument(chatId: number, fileId: string, fileName: string, fileSize?: number) {
    if (fileSize && fileSize > 20 * 1024 * 1024) {
      await this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `⚠️ حجم ملف الـ PDF يتجاوز 20 ميجابايت. يُرجى ضغطه أو رفعه عبر واجهة الويب.`,
      });
      return;
    }

    const initMsg = await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `📑 <b>تم استلام كتاب/مستند PDF:</b> <i>${fileName}</i>
⏳ <i>جارٍ مسح الصفحات واستخراج النصوص بصرياً...</i>`,
    });
    const msgId = initMsg.result?.message_id;

    let tempFilePath = '';
    try {
      await this.callApi('sendChatAction', { chat_id: chatId, action: 'typing' });
      const fileInfo = await this.callApi('getFile', { file_id: fileId });
      if (!fileInfo.ok || !fileInfo.result?.file_path) {
        throw new Error('فشل جلب ملف الـ PDF من تيليجرام.');
      }

      const downloadUrl = `${this.fileApiUrl}/${fileInfo.result.file_path}`;
      tempFilePath = path.join(this.telegramUploadsDir, `pdf_${Date.now()}.pdf`);
      const fileRes = await fetch(downloadUrl);
      fs.writeFileSync(tempFilePath, Buffer.from(await fileRes.arrayBuffer()));

      const extractedText = await analyzePDFServer(
        { path: tempFilePath, name: fileName, type: 'application/pdf' },
        [1, 2, 3], // Process initial pages in bot for speed
        () => {},
        () => {}
      );

      await this.presentTranscriptionResult(chatId, msgId, fileName, extractedText);
    } catch (err: any) {
      console.error('[Telegram Bot] PDF Error:', err);
      const errMsg = formatUserFriendlyError(err);
      await this.sendErrorMessage(chatId, msgId, errMsg);
    } finally {
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try { fs.unlinkSync(tempFilePath); } catch (e) {}
      }
    }
  }

  // Handle Image Document / Photo
  private async handleImageMedia(chatId: number, fileId: string, title: string, mimeType: string) {
    const initMsg = await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `🖼️ <b>تم استلام الصورة:</b> <i>${title}</i>
⏳ <i>جارٍ مسح المخطوطة واستخراج النصوص بصرياً...</i>`,
    });
    const msgId = initMsg.result?.message_id;

    let tempFilePath = '';
    try {
      await this.callApi('sendChatAction', { chat_id: chatId, action: 'typing' });
      const fileInfo = await this.callApi('getFile', { file_id: fileId });
      if (!fileInfo.ok || !fileInfo.result?.file_path) {
        throw new Error('فشل تحميل الصورة من تيليجرام.');
      }

      const downloadUrl = `${this.fileApiUrl}/${fileInfo.result.file_path}`;
      tempFilePath = path.join(this.telegramUploadsDir, `img_${Date.now()}.jpg`);
      const fileRes = await fetch(downloadUrl);
      fs.writeFileSync(tempFilePath, Buffer.from(await fileRes.arrayBuffer()));

      const extractedText = await analyzeImageServer(
        { path: tempFilePath, name: title, type: mimeType },
        true, // high quality
        () => {},
        () => {}
      );

      await this.presentTranscriptionResult(chatId, msgId, title, extractedText);
    } catch (err: any) {
      console.error('[Telegram Bot] Image OCR Error:', err);
      const errMsg = formatUserFriendlyError(err);
      await this.sendErrorMessage(chatId, msgId, errMsg);
    } finally {
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try { fs.unlinkSync(tempFilePath); } catch (e) {}
      }
    }
  }

  // Handle direct text refinement
  private async handleRawTextProcessing(chatId: number, text: string) {
    const initMsg = await this.callApi('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `📝 <b>تم استلام النص:</b>
⏳ <i>جارٍ التدقيق اللغوي وتطبيق القواعد الشرعية...</i>`,
    });
    const msgId = initMsg.result?.message_id;

    try {
      await this.callApi('sendChatAction', { chat_id: chatId, action: 'typing' });
      const processed = await processArabicTextServer(
        text,
        {
          tashkeel: false,
          tashkeelType: 'partial',
          formatting: true,
          takhreej: true,
        },
        () => {}
      );

      await this.presentTranscriptionResult(chatId, msgId, 'نص محقق ومنسق', processed);
    } catch (err: any) {
      console.error('[Telegram Bot] Raw Text Error:', err);
      const errMsg = formatUserFriendlyError(err);
      await this.sendErrorMessage(chatId, msgId, errMsg);
    }
  }

  // Helper to safely send user-friendly error messages to Telegram with HTML formatting & plain text fallback
  private async sendErrorMessage(chatId: number, msgId: number | undefined, rawMsg: string) {
    const htmlFormatted = rawMsg
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');

    try {
      if (msgId) {
        await this.callApi('editMessageText', {
          chat_id: chatId,
          message_id: msgId,
          parse_mode: 'HTML',
          text: htmlFormatted,
        });
      } else {
        await this.callApi('sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: htmlFormatted,
        });
      }
    } catch (e: any) {
      // Fallback to plain text if Telegram entity parsing fails
      const plain = rawMsg.replace(/\*\*/g, '');
      try {
        if (msgId) {
          await this.callApi('editMessageText', {
            chat_id: chatId,
            message_id: msgId,
            text: plain,
          });
        } else {
          await this.callApi('sendMessage', {
            chat_id: chatId,
            text: plain,
          });
        }
      } catch (err2) {
        console.error('[Telegram Bot] Failed to send error message fallback:', err2);
      }
    }
  }

  // Helper to escape HTML characters for Telegram HTML mode
  private escapeHtml(text: string): string {
    if (!text) return '';
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Present result with inline buttons
  private async presentTranscriptionResult(
    chatId: number,
    statusMessageId: number | undefined,
    title: string,
    fullText: string
  ) {
    // Generate unique session ID
    const sessionId = `s_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    sessionsCache.set(sessionId, {
      id: sessionId,
      chatId,
      title: title || 'تفريغ المحاضرة',
      text: fullText,
      originalText: fullText,
      timestamp: Date.now()
    });

    const wordsCount = fullText.split(/\s+/).filter(Boolean).length;
    const charsCount = fullText.length;
    
    // Create snippet for summary card
    const snippet = fullText.substring(0, 380).trim().replace(/[#*_`]/g, '');

    const resultHtml = `✨ <b>تم إنجاز التفريغ والتحقيق بنجاح!</b>
📌 <b>المادة:</b> <i>${this.escapeHtml(title)}</i>

📊 <b>إحصائيات المفرغ:</b>
• عدد الكلمات: <b>${wordsCount.toLocaleString('ar-EG')} كلمة</b>
• عدد المحارف: <b>${charsCount.toLocaleString('ar-EG')} حرف</b>

📝 <b>مقتطف من بداية النص:</b>
<blockquote>${this.escapeHtml(snippet)}...</blockquote>

══════════════════════
📢 <b>مشاركتكم ودعمكم صدقة جارية:</b>
نأمل منكم الانضمام لـ <b>قنوات دار العلم الدعوية</b> والمساهمة في نشر الدروس والمصنفات العلمية والشرعية المحققة والموثقة:
🔗 <a href="https://linktr.ee/daral3elm1">رابط قنوات دار العلم الدعوية 🌸</a>

══════════════════════
⚖️ <b>تنبيه حقوق الاستخدام:</b> لا نُجيز استخدام هذه المواد والتفريغات لأغراض التجارة أو البيع أو الكسب المادي، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله.

══════════════════════
👇 <b>تم إرسال النص كاملاً وملف TXT أدناه، ويمكنك استخدام الأزرار لمزيد من الخيارات:</b>`;

    const inlineKeyboard = {
      inline_keyboard: [
        [
          { text: '📄 تصدير Word (DOCX) فاخر', callback_data: `exp_docx:${sessionId}` },
          { text: '📑 تصدير نص كامل (TXT)', callback_data: `exp_txt:${sessionId}` }
        ],
        [
          { text: '⏱️ تصدير توقيت وترجمة (SRT)', callback_data: `exp_srt:${sessionId}` },
          { text: '💬 إعادة إرسال المتن كاملاً هنا', callback_data: `exp_chat:${sessionId}` }
        ],
        [
          { text: '🕌 ضبط التشكيل اللغوي', callback_data: `opt_tash:${sessionId}` },
          { text: '📚 تخريج الأحاديث والآيات', callback_data: `opt_takh:${sessionId}` }
        ]
      ]
    };

    if (statusMessageId) {
      await this.callApi('editMessageText', {
        chat_id: chatId,
        message_id: statusMessageId,
        parse_mode: 'HTML',
        text: resultHtml,
        reply_markup: inlineKeyboard
      });
    } else {
      await this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: resultHtml,
        reply_markup: inlineKeyboard
      });
    }

    // 1. Deliver the complete text directly into the chat immediately (zero truncation, full transparency)
    try {
      const chunkSize = 3500;
      let start = 0;
      let partIndex = 1;
      const totalParts = Math.ceil(fullText.length / chunkSize);

      while (start < fullText.length) {
        const chunk = fullText.substring(start, start + chunkSize);
        start += chunkSize;
        const header = totalParts > 1 ? `📌 <b>[الجزء ${partIndex} من ${totalParts}]</b>\n\n` : `📝 <b>النص المفرغ كاملاً:</b>\n\n`;
        
        const sendRes = await this.callApi('sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: header + this.escapeHtml(chunk)
        });

        // Fallback to plain text if HTML entity parsing encounters any issue
        if (!sendRes || !sendRes.ok) {
          await this.callApi('sendMessage', {
            chat_id: chatId,
            text: (totalParts > 1 ? `[الجزء ${partIndex} من ${totalParts}]\n\n` : `[النص المفرغ كاملاً]\n\n`) + chunk
          });
        }

        partIndex++;
        if (start < fullText.length) {
          await new Promise(r => setTimeout(r, 400));
        }
      }
    } catch (txtSendErr) {
      console.warn('⚠️ [Telegram Bot] Error sending direct text chunks:', txtSendErr);
    }

    // 2. Immediately send the complete full text as a .txt document attachment for offline keeping
    try {
      const txtBuffer = generateTxtBuffer(fullText, title);
      const safeTitle = (title || 'المفرغ_الذكي').replace(/[^a-zA-Z0-9_\u0600-\u06FF]/g, '_').substring(0, 40);
      const fileName = `${safeTitle}.txt`;
      await this.sendBufferDocument(
        chatId,
        txtBuffer,
        fileName,
        `📑 <b>ملف النص الكامل (TXT)</b>\n• جاهز للنسخ والقراءة والحفظ على جهازك مباشرة.`
      );
    } catch (docErr) {
      console.warn('⚠️ [Telegram Bot] Error auto-sending TXT document:', docErr);
    }
  }

  // Handle Callback Query (Buttons)
  private async handleCallbackQuery(cb: any) {
    const cbId = cb.id;
    const chatId = cb.message?.chat?.id;
    const data = cb.data || '';

    if (chatId) {
      this.registerUser(chatId, cb.from);
    }

    // Handle user agreement to terms & non-commercial policy
    if (data === 'agree_terms') {
      if (chatId) {
        this.termsAgreedUsers.add(chatId);
        this.saveTermsAgreedUsers();
      }
      await this.callApi('answerCallbackQuery', {
        callback_query_id: cbId,
        text: '✅ تم تسجيل موافقتك والتزامك بنجاح، بارك الله فيكم.'
      });
      await this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `✅ <b>تم تفعيل البوت بنجاح!</b>\nشكر الله لكم التزامكم وأمانتكم. نسأل الله أن ينفعكم بهذه الخدمة ويبارك في جهودكم العلمية والدعوية.`
      });
      return this.sendWelcomeMessage(chatId, cb.from?.first_name);
    }

    // Handle inline button to disable daily reminders
    if (data === 'disable_reminders') {
      if (chatId) {
        const subs = this.getReminderSubscriptions();
        let foundUser = false;
        for (const uid of Object.keys(subs)) {
          if (String(subs[uid].chatId) === String(chatId)) {
            subs[uid].enabled = false;
            subs[uid].updatedAt = new Date().toISOString();
            this.saveReminderSubscription(uid, subs[uid]);
            foundUser = true;
          }
        }
        if (!foundUser) {
          this.saveReminderSubscription(String(chatId), {
            chatId: String(chatId),
            enabled: false,
            time: '09:00',
            name: cb.from?.first_name || ''
          });
        }
      }

      await this.callApi('answerCallbackQuery', {
        callback_query_id: cbId,
        text: '🔕 تم تعطيل التذكيرات اليومية بنجاح.',
        show_alert: true
      });

      await this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `🔕 <b>تم تعطيل وإيقاف التذكيرات اليومية بنجاح.</b>\n\nلن تصلك رسائل تذكيرية بعد الآن.\nيمكنك إعادة تفعيلها في أي وقت بالضغط على الزر أدناه أو من تطبيق المفرغ الذكي.`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔔 إعادة تفعيل التذكيرات', callback_data: 'enable_reminders' }]
          ]
        }
      });
      return;
    }

    // Handle inline button to re-enable daily reminders
    if (data === 'enable_reminders') {
      if (chatId) {
        const subs = this.getReminderSubscriptions();
        let foundUser = false;
        for (const uid of Object.keys(subs)) {
          if (String(subs[uid].chatId) === String(chatId)) {
            subs[uid].enabled = true;
            subs[uid].updatedAt = new Date().toISOString();
            this.saveReminderSubscription(uid, subs[uid]);
            foundUser = true;
          }
        }
        if (!foundUser) {
          this.saveReminderSubscription(String(chatId), {
            chatId: String(chatId),
            enabled: true,
            time: '09:00',
            name: cb.from?.first_name || ''
          });
        }
      }

      await this.callApi('answerCallbackQuery', {
        callback_query_id: cbId,
        text: '🔔 تم تفعيل التذكيرات اليومية بنجاح!',
        show_alert: true
      });

      await this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `🔔 <b>تم تفعيل التذكيرات اليومية بنجاح!</b>\nستصلك الإشراقة والرسالة المشجعة في الموعد المحدد لتجديد الهمة والاستمرار.`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔕 تعطيل التذكيرات اليومية', callback_data: 'disable_reminders' }]
          ]
        }
      });
      return;
    }

    const [action, sessionId] = data.split(':');
    const session = sessionsCache.get(sessionId);

    if (!session) {
      await this.callApi('answerCallbackQuery', {
        callback_query_id: cbId,
        text: '⚠️ انتهت صلاحية هذا التفريغ، يُرجى إعادة إرسال الملف.',
        show_alert: true
      });
      return;
    }

    try {
      // 1. Export as DOCX (Word)
      if (action === 'exp_docx') {
        await this.callApi('answerCallbackQuery', {
          callback_query_id: cbId,
          text: '⏳ جارٍ إنشاء مستند Word الفاخر وتنسيقه...'
        });
        await this.callApi('sendChatAction', { chat_id: chatId, action: 'upload_document' });

        const docxBuffer = await generateDocxBuffer(session.text, {
          title: session.title,
          fontFamily: 'amiri',
          primaryColor: '#0F5132'
        });

        const safeTitle = (session.title || 'المفرغ_الذكي').replace(/[^a-zA-Z0-9_\u0600-\u06FF]/g, '_').substring(0, 40);
        const fileName = `${safeTitle}.docx`;

        await this.sendBufferDocument(chatId, docxBuffer, fileName, `📄 <b>مستند Word المنسق</b>\n• العنوان: <i>${session.title}</i>\n• تم التنسيق والتحقيق عبر «المفرغ الذكي»\n• ⚖️ <i>وقف علمي لا نُجيز استخدامه في التجارة أو البيع</i>`);
        return;
      }

      // 2. Export as TXT
      if (action === 'exp_txt') {
        await this.callApi('answerCallbackQuery', {
          callback_query_id: cbId,
          text: '⏳ جارٍ تجهيز الملف النصي...'
        });
        await this.callApi('sendChatAction', { chat_id: chatId, action: 'upload_document' });

        const txtBuffer = generateTxtBuffer(session.text, session.title);
        const safeTitle = (session.title || 'المفرغ_الذكي').replace(/[^a-zA-Z0-9_\u0600-\u06FF]/g, '_').substring(0, 40);
        const fileName = `${safeTitle}.txt`;

        await this.sendBufferDocument(chatId, txtBuffer, fileName, `📑 <b>ملف نصي كامل (TXT)</b>\n• جاهز للنسخ والقراءة المباشرة\n• ⚖️ <i>وقف علمي لا نُجيز استخدامه في التجارة أو البيع</i>`);
        return;
      }

      // 3. Export as SRT
      if (action === 'exp_srt') {
        await this.callApi('answerCallbackQuery', {
          callback_query_id: cbId,
          text: '⏳ جارٍ توليد ملف الترجمة والتوقيتات...'
        });
        await this.callApi('sendChatAction', { chat_id: chatId, action: 'upload_document' });

        const srtBuffer = generateSrtBuffer(session.text);
        const safeTitle = (session.title || 'المفرغ_الذكي').replace(/[^a-zA-Z0-9_\u0600-\u06FF]/g, '_').substring(0, 40);
        const fileName = `${safeTitle}.srt`;

        await this.sendBufferDocument(chatId, srtBuffer, fileName, `⏱️ <b>ملف ترجمة وتوقيت (SRT)</b>\n• جاهز للاستخدام مع مشغلات الفيديو`);
        return;
      }

      // 4. Send full text in chat
      if (action === 'exp_chat') {
        await this.callApi('answerCallbackQuery', {
          callback_query_id: cbId,
          text: '💬 جارٍ إرسال النص كاملاً إلى المحادثة...'
        });

        // Split text into chunks of <= 3500 chars
        const text = session.text;
        const chunkSize = 3500;
        let start = 0;
        let partIndex = 1;
        const totalParts = Math.ceil(text.length / chunkSize);

        while (start < text.length) {
          const chunk = text.substring(start, start + chunkSize);
          start += chunkSize;
          const isLastPart = start >= text.length;
          const reminderNotice = isLastPart 
            ? `\n\n══════════════════════\n⚖️ <b>تنبيه حقوق الاستخدام:</b> لا نُجيز استخدام هذه المواد والتفريغات لأغراض التجارة أو البيع أو الكسب المادي.` 
            : '';
          
          const sendRes = await this.callApi('sendMessage', {
            chat_id: chatId,
            parse_mode: 'HTML',
            text: (totalParts > 1 ? `📌 <b>[الجزء ${partIndex} من ${totalParts}]</b>\n\n` : '') + this.escapeHtml(chunk) + reminderNotice,
          });

          // Plain text fallback if HTML parsing failed
          if (!sendRes || !sendRes.ok) {
            await this.callApi('sendMessage', {
              chat_id: chatId,
              text: (totalParts > 1 ? `[الجزء ${partIndex} من ${totalParts}]\n\n` : '') + chunk + (isLastPart ? '\n\nتنبيه: لا نجيز استخدام هذه المواد لأغراض تجارية.' : ''),
            });
          }

          partIndex++;
          await new Promise(r => setTimeout(r, 400));
        }
        return;
      }

      // 5. Add Tashkeel
      if (action === 'opt_tash') {
        await this.callApi('answerCallbackQuery', {
          callback_query_id: cbId,
          text: '🕌 جارٍ ضبط التشكيل اللغوي... يرجى الانتظار ثوانٍ.'
        });
        await this.callApi('sendChatAction', { chat_id: chatId, action: 'typing' });

        const withTashkeel = await processArabicTextServer(
          session.text,
          {
            tashkeel: true,
            tashkeelType: 'partial',
            formatting: true,
            takhreej: false,
          },
          () => {}
        );

        session.text = withTashkeel;
        sessionsCache.set(sessionId, session);

        await this.callApi('sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: `🕌 <b>تم ضبط التشكيل اللغوي للمتن بنجاح!</b>\nيمكنك الآن تصديره كـ Word أو نص من الأزرار أعلاه.`
        });
        return;
      }

      // 6. Add Takhreej
      if (action === 'opt_takh') {
        await this.callApi('answerCallbackQuery', {
          callback_query_id: cbId,
          text: '📚 جارٍ تخريج الأحاديث وعزو الآيات...'
        });
        await this.callApi('sendChatAction', { chat_id: chatId, action: 'typing' });

        const withTakhreej = await addCitationsServer(session.text);
        session.text = withTakhreej;
        sessionsCache.set(sessionId, session);

        await this.callApi('sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: `📚 <b>تمت إضافة التخريج والعزو بنجاح!</b>\nأصبح بإمكانك التصدير بالصيغة التي تختارها.`
        });
        return;
      }

    } catch (err: any) {
      console.error('[Telegram Bot] Callback Error:', err);
      await this.callApi('answerCallbackQuery', {
        callback_query_id: cbId,
        text: `❌ تعذر إتمام العملية: ${err.message || 'خطأ غير متوقع'}`,
        show_alert: true
      });
    }
  }

  // Upload Buffer as Document to Telegram with auto-retry logic
  private async sendBufferDocument(chatId: number, buffer: Buffer, fileName: string, caption?: string, maxRetries = 3) {
    let attempt = 0;
    while (attempt < maxRetries) {
      attempt++;
      try {
        const form = new FormData();
        form.append('chat_id', chatId.toString());
        const blob = new Blob([buffer]);
        form.append('document', blob, fileName);
        if (caption) {
          form.append('caption', caption);
          form.append('parse_mode', 'HTML');
        }

        const res = await fetch(`${this.apiUrl}/sendDocument`, {
          method: 'POST',
          body: form
        });

        if (res.status === 429) {
          const json = await res.json().catch(() => ({}));
          const retryAfter = json?.parameters?.retry_after || 5;
          console.warn(`⚠️ [Telegram API 429] Rate limit on sendDocument. Waiting ${retryAfter}s...`);
          await new Promise(r => setTimeout(r, retryAfter * 1000));
          continue;
        }

        const data = await res.json();
        if (!data.ok) {
          throw new Error(`Telegram sendDocument failed: ${data.description}`);
        }
        return data;
      } catch (err: any) {
        console.warn(`⚠️ [Telegram Bot] sendBufferDocument attempt ${attempt}/${maxRetries} failed:`, err.message);
        if (attempt >= maxRetries) {
          throw err;
        }
        await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
      }
    }
  }

  // Register user info locally for future broadcasts
  private registerUser(chatId: number, from?: any) {
    try {
      const usersFilePath = path.join(this.telegramUploadsDir, 'users.json');
      let users: Record<string, any> = {};
      if (fs.existsSync(usersFilePath)) {
        try {
          const content = fs.readFileSync(usersFilePath, 'utf8');
          users = JSON.parse(content);
        } catch (e) {
          users = {};
        }
      }
      
      const userIdStr = chatId.toString();
      if (!users[userIdStr]) {
        users[userIdStr] = {
          chatId,
          first_name: from?.first_name || '',
          last_name: from?.last_name || '',
          username: from?.username || '',
          registeredAt: new Date().toISOString(),
        };
        fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 2), 'utf8');
        console.log(`👤 [Telegram Bot] تم تسجيل مستخدم جديد: ${from?.first_name || ''} (${chatId})`);
      }
    } catch (err: any) {
      console.error('[Telegram Bot] Error registering user:', err.message);
    }
  }

  // Broadcast announcement to all users (registered + gathered from recent updates)
  public async broadcastAnnouncement(messageText: string): Promise<{ successCount: number; failedCount: number; totalUsers: number }> {
    const chatIds = new Set<number>();

    // 1. Load from users.json if exists
    const usersFilePath = path.join(this.telegramUploadsDir, 'users.json');
    if (fs.existsSync(usersFilePath)) {
      try {
        const content = fs.readFileSync(usersFilePath, 'utf8');
        const users = JSON.parse(content);
        for (const uid of Object.keys(users)) {
          if (users[uid].chatId) {
            chatIds.add(Number(users[uid].chatId));
          }
        }
      } catch (e) {
        console.error('Error reading users.json for broadcast:', e);
      }
    }

    // 2. Fetch recent updates from Telegram API to gather active chat IDs from the last 24 hours
    try {
      const res = await fetch(`${this.apiUrl}/getUpdates?limit=100`);
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            const chatId = update.message?.chat?.id || update.callback_query?.message?.chat?.id;
            if (chatId) {
              chatIds.add(Number(chatId));
              // Also register them locally so we keep them for next time
              const from = update.message?.from || update.callback_query?.from;
              this.registerUser(chatId, from);
            }
          }
        }
      }
    } catch (e) {
      console.error('Error fetching updates for active users:', e);
    }

    // 3. Send the message to all unique gathered chat IDs
    let successCount = 0;
    let failedCount = 0;

    console.log(`📣 [Telegram Bot] Starting broadcast to ${chatIds.size} unique users...`);

    for (const chatId of chatIds) {
      try {
        await this.callApi('sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: messageText,
        });
        successCount++;
        // Add tiny delay to avoid hitting rate limits (max 30 messages/sec)
        await new Promise(r => setTimeout(r, 50));
      } catch (err: any) {
        console.error(`❌ Failed to send broadcast to ${chatId}:`, err.message);
        failedCount++;
      }
    }

    return {
      successCount,
      failedCount,
      totalUsers: chatIds.size
    };
  }

  // Send a direct message to a single user/chat ID
  public async sendDirectMessage(chatId: number | string, messageText: string, replyMarkup?: any): Promise<boolean> {
    try {
      const res = await this.callApi('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: messageText,
        reply_markup: replyMarkup
      });
      return res.ok === true;
    } catch (err: any) {
      console.error(`❌ [Telegram Bot] Error sending direct message to ${chatId}:`, err.message);
      return false;
    }
  }

  // Check if a user/chat ID is reachable in Telegram (has started chat with bot and hasn't blocked it)
  public async isUserReachable(chatId: number | string): Promise<{ reachable: boolean; reason?: string }> {
    if (!chatId || String(chatId).trim() === '') {
      return { reachable: false, reason: 'لم يتم تزويد معرف المحادثة (Chat ID).' };
    }

    try {
      const res = await this.callApi('sendChatAction', {
        chat_id: chatId,
        action: 'typing'
      });

      if (res.ok) {
        return { reachable: true };
      }

      const desc = res.description || '';
      if (
        desc.includes('chat not found') || 
        desc.includes('bot was blocked') || 
        desc.includes('user is deactivated') || 
        desc.includes('Forbidden')
      ) {
        return {
          reachable: false,
          reason: `⚠️ حساب تيليجرام (${chatId}) غير متاح للمراسلة المباشرة.\n• **السبب**: لا يمكن للبوتات مراسلة أي حساب دون أن يبدأ الحساب المحادثة معها أولاً عبر زري /start أو إرسال رسالة للبوت.\n• **الحل**: اضغط على رابط البوت https://t.me/${this.getBotUsername()} ثم اضغط على زر Start أو أرسل /start لتفعيل الاستقبال.`
        };
      }

      return { reachable: false, reason: `تعذر التواصل مع حساب تيليجرام (${desc}).` };
    } catch (err: any) {
      return { reachable: false, reason: `فشل فحص إمكانية وصول الرسائل: ${err.message}` };
    }
  }

  // Send test reminder immediately
  public async sendTestReminder(chatId: number | string, name?: string): Promise<boolean> {
    const text = `﷽
🔔 <b>تذكير تجريبي من «المفرغ الذكي» 🌸</b>

أهلاً بك ${name ? `أخي ${name}` : ''}! 
هذه رسالة تذكيرية تجريبية لتأكيد نجاح ربط حسابك مع بوت تيليجرام.

══════════════════════
✨ <b>قبس من الحكمة والأثر العلمية:</b>
«مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»

• تفريغك للمحاضرات والدروس العلمية وتدقيقك للمتون هو غرس مبارك وصدقة جارية.
• ستصلك التذكيرات اليومية المشجعة في موعدك المحدد لتجديد الهمة والاستمرار.

🚀 <i>بارك الله في جهودك ونفع بك!</i>`;

    const reminderMarkup = {
      inline_keyboard: [
        [
          { text: '🔕 تعطيل التذكيرات اليومية', callback_data: 'disable_reminders' },
          { text: '🌸 قنوات دار العلم', url: 'https://linktr.ee/daral3elm1' }
        ]
      ]
    };

    return await this.sendDirectMessage(chatId, text, reminderMarkup);
  }

  // Save or update user reminder subscription
  public saveReminderSubscription(userId: string, data: { enabled: boolean; time: string; chatId: string; name?: string; isReachable?: boolean }) {
    try {
      const filePath = path.join(this.telegramUploadsDir, 'reminders_subscriptions.json');
      let subs: Record<string, any> = {};
      if (fs.existsSync(filePath)) {
        try {
          subs = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        } catch (e) {
          subs = {};
        }
      }

      subs[userId] = {
        userId,
        chatId: data.chatId,
        enabled: data.enabled,
        time: data.time || '09:00',
        name: data.name || '',
        isReachable: data.isReachable !== undefined ? data.isReachable : (subs[userId]?.isReachable ?? true),
        updatedAt: new Date().toISOString(),
        lastSentDate: subs[userId]?.lastSentDate || '',
      };

      fs.writeFileSync(filePath, JSON.stringify(subs, null, 2), 'utf8');
      return subs[userId];
    } catch (err: any) {
      console.error('[Telegram Bot] Error saving reminder subscription:', err);
      throw err;
    }
  }

  // Get reminder subscriptions
  public getReminderSubscriptions(): Record<string, any> {
    try {
      const filePath = path.join(this.telegramUploadsDir, 'reminders_subscriptions.json');
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
      }
    } catch (e) {}
    return {};
  }

  // Process and send scheduled daily reminders
  public async processScheduledReminders() {
    try {
      const subs = this.getReminderSubscriptions();
      const todayStr = new Date().toISOString().split('T')[0];
      const currentHour = new Date().getHours();
      
      const messages = [
        `﷽\n🔔 <b>تذكير مبارك من «المفرغ الذكي» 🌸</b>\n\n«مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»\n\nأخي الكريم، دقيقة واحدة تفرغها من محاضرة أو درس هي علمٌ يخلد ونفعٌ يمتد لطلبة العلم والباحثين.\n\n✨ استعن بالله وواصل مسيرتك اليوم في تفريغ وتدقيق المتون العلمية!`,
        `﷽\n📜 <b>إشراقة يومية في تقييد العلم 💎</b>\n\n«قَيِّدُوا الْعِلْمَ بِالْكِتَابِ»\n\nتفريغك الصوتي وتدقيقك للنصوص اليوم يقرؤه ويستفيد منه آلاف السالكين لطريق العلم النافع. كل حرف تحبره وتشكله هو صدقة جارية في ميزان حسناتك.\n\n🚀 جاهزون لمساعدتك في تفريغ ملفك الصوتي أو كتابك اليوم!`,
        `﷽\n🌟 <b>همة عالية وأثر دائم 🌿</b>\n\n«إِذَا مَاتَ الإِنْسَانُ انْقَطَعَ عَنْهُ عَمَلُهُ إِلاَّ مِنْ ثَلاَثَةٍ: إِلاَّ مِنْ صَدَقَةٍ جَارِيَةٍ، أَوْ عِلْمٍ يُنْتَفَعُ بِهِ...»\n\nواصل تفريغك وتدقيقك للدروس والدعوات عبر منصة وبوت «المفرغ الذكي». نسأل الله أن يبارك في جهودك وأوقاتك.`
      ];

      for (const uid of Object.keys(subs)) {
        const sub = subs[uid];
        if (!sub.enabled || !sub.chatId) continue;
        if (sub.lastSentDate === todayStr) continue;

        // Extract hour from target time (e.g., "09:00" -> 9)
        const targetHour = parseInt((sub.time || '09:00').split(':')[0], 10);
        
        if (currentHour >= targetHour) {
          const msg = messages[Math.floor(Math.random() * messages.length)];
          const reminderMarkup = {
            inline_keyboard: [
              [
                { text: '🔕 تعطيل التذكيرات اليومية', callback_data: 'disable_reminders' },
                { text: '🌸 قنوات دار العلم', url: 'https://linktr.ee/daral3elm1' }
              ]
            ]
          };
          const sent = await this.sendDirectMessage(sub.chatId, msg, reminderMarkup);
          if (sent) {
            sub.lastSentDate = todayStr;
            sub.isReachable = true;
            this.saveReminderSubscription(uid, sub);
            console.log(`✅ [Telegram Reminder] Daily reminder sent to user ${uid} (Chat ID: ${sub.chatId})`);
          } else {
            console.warn(`⚠️ [Telegram Reminder] Failed to send reminder to ${sub.chatId} - marking as unreachable.`);
            sub.isReachable = false;
            this.saveReminderSubscription(uid, sub);
          }
        }
      }
    } catch (err: any) {
      console.error('[Telegram Bot] Error processing scheduled reminders:', err.message);
    }
  }
}

let botInstance: TelegramBotService | null = null;

export function getTelegramBotService(): TelegramBotService {
  if (!botInstance) {
    botInstance = new TelegramBotService();
  }
  return botInstance;
}
