import { Mic, Sparkles, Image, FileText, FolderPlus, BookOpen } from 'lucide-react';

export interface ToolItem {
  id: string;
  path: string;
  label: string;
  tag: string;
  icon: any;
  bg: string;
  glowColor: string; // blue, gold, teal
  description: string;
}

export const TOOLS_LIST: ToolItem[] = [
  {
    id: 'transcribe',
    path: '/transcribe',
    label: 'تفريغ صوتي وتفريغ ذكي',
    tag: 'تفريغ مباشر',
    icon: Mic,
    bg: 'glass-blue',
    glowColor: 'blue',
    description: 'ارفع دروسك الصوتية أو ملفات الفيديو، أو سجّل مباشرة؛ ليقوم النموذج باستخلاص الكلمات بدقة بالغة بنقرة واحدة فقط.'
  },
  {
    id: 'correct',
    path: '/correct',
    label: 'تصحيح وتنسيق النصوص',
    tag: 'تدقيق وتشكيل',
    icon: Sparkles,
    bg: 'glass-gold',
    glowColor: 'gold',
    description: 'تشكيل جزئي أو كلي، تخريج الأحاديث، ترشيد لغوي، عزو الآيات للسور، وتنسيق فقرات الكتب بأسلوب هرمي رائع.'
  },
  {
    id: 'image-ocr',
    path: '/image-ocr',
    label: 'تحليل الصور وقراءة المخطوطات',
    tag: 'التعرف الضوئي OCR',
    icon: Image,
    bg: 'glass-gold',
    glowColor: 'gold',
    description: 'استخرج النصوص من صور الكتب الورقية، المخطوطات، واللوحات الدعوية بدقة فائقة مع تمييز الآيات والأحاديث والجداول بصرياً.'
  },
  {
    id: 'pdf-analysis',
    path: '/pdf-analysis',
    label: 'تبييض وإعادة بناء ملفات PDF',
    tag: 'إعادة هيكلة الكتب',
    icon: FileText,
    bg: 'glass-gold',
    glowColor: 'gold',
    description: 'ارفع كتب الـ PDF المصورة ليقوم المعالج بفصل الهوامش، تحقيق الآيات، وترتيب الصفحات وتحويلها لملفات Word مجهزة.'
  },
  {
    id: 'create-project',
    path: '/?create=true',
    label: 'إنشاء مشروع دعوي جديد',
    tag: 'تبويب منظم',
    icon: FolderPlus,
    bg: 'glass-teal',
    glowColor: 'teal',
    description: 'نظّم سلسلة محاضراتك، شروحات الكتب، واللقاءات الدعوية الطويلة داخل مجلدات مؤرشفة بشكل موحد وبدقة فائقة.'
  },
  {
    id: 'view-projects',
    path: '/projects',
    label: 'مستعرض المشاريع العلمية',
    tag: 'أرشيف المشاريع',
    icon: BookOpen,
    bg: 'glass-teal',
    glowColor: 'teal',
    description: 'تصفح كتبك التي تترجمها، ومجلداتك النشطة، وتابع نسب الإنجاز في كل درس، مع إمكانية تعديل وتحيين المحتوى في أي لحظة.'
  }
];

export function recordToolUsage(toolId: string) {
  try {
    const list = JSON.parse(localStorage.getItem('recent_tools') || '[]');
    const updated = [toolId, ...list.filter((x: string) => x !== toolId)].slice(0, 2);
    localStorage.setItem('recent_tools', JSON.stringify(updated));
  } catch (e) {
    console.error(e);
  }
}

export function getRecentTools(): ToolItem[] {
  try {
    const ids = JSON.parse(localStorage.getItem('recent_tools') || '[]');
    const validIds = Array.isArray(ids) && ids.length > 0 ? ids : ['transcribe', 'correct'];
    const resolved = validIds
      .map(id => TOOLS_LIST.find(t => t.id === id))
      .filter((t): t is ToolItem => !!t);

    if (resolved.length === 0) {
      return [TOOLS_LIST[0], TOOLS_LIST[1]];
    }
    if (resolved.length === 1) {
      const remaining = TOOLS_LIST.find(t => t.id !== resolved[0].id);
      if (remaining) resolved.push(remaining);
    }
    return resolved.slice(0, 2);
  } catch (e) {
    return [TOOLS_LIST[0], TOOLS_LIST[1]];
  }
}
