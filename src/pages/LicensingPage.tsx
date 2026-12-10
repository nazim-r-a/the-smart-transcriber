import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Scale, 
  ShieldAlert, 
  Copy, 
  Check, 
  ExternalLink, 
  Sparkles, 
  HeartHandshake, 
  Building2, 
  GraduationCap, 
  CreditCard, 
  ArrowRight,
  HelpCircle,
  BookOpen,
  CheckCircle2
} from 'lucide-react';

export default function LicensingPage() {
  const [copied, setCopied] = useState(false);
  const qicardNumber = "9278944807";

  const handleCopyQiCard = () => {
    navigator.clipboard.writeText(qicardNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="space-y-6 py-4 max-w-4xl mx-auto text-right" dir="rtl">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-stone-900 via-stone-900/95 to-amber-950/40 border border-amber-500/30 p-5 sm:p-8 shadow-xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-60 h-60 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
            <Scale className="w-3.5 h-3.5 text-amber-400" />
            <span>باقات الاستخدام وترخيص المنصة والأمانة العلمية</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white font-serif tracking-tight leading-tight">
            تراخيص «المفرغ الذكي» وسياسة الاستخدام
          </h1>
          <p className="text-stone-300 text-xs sm:text-sm leading-relaxed font-sans">
            أُنشئت منصة <strong className="text-emerald-300">«المفرغ الذكي»</strong> لوجه الله تعالى لخدمة العلم الشرعي وطلبة العلم والباحثين مجاناً. لتغطية تكاليف التشغيل السحابي وقواعد البيانات، أتحنا باقات ترخيص واضحة تناسب مختلف الأنشطة.
          </p>
        </div>
      </div>

      {/* QiCard Direct Transfer Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-950/80 via-stone-900 to-teal-950/80 border border-emerald-500/40 p-4 sm:p-6 shadow-lg">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-right">
            <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
              <CreditCard className="w-4 h-4" />
              <span>التحويل المباشر عبر (كي كارد / QiCard)</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white font-serif">رقم حساب التحويل لرسوم التراخيص والدعم</h3>
            <p className="text-stone-300 text-xs">
              يمكنكم تحويل قيمة الاشتراك أو الدعم مباشرة عبر رقم الكي كارد أدناه وإرسال الإيصال عبر رابط الدعم:
            </p>
          </div>

          <div className="flex items-center gap-2.5 bg-black/60 border border-emerald-500/30 p-2.5 rounded-xl shrink-0">
            <div className="font-mono text-lg sm:text-xl font-black text-emerald-300 tracking-wider px-2">
              {qicardNumber}
            </div>
            <button
              onClick={handleCopyQiCard}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-md active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-200" />
                  <span>تم النسخ!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ الرقم</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Licensing Tiers Grid */}
      <div className="space-y-4">
        <div className="text-center max-w-xl mx-auto space-y-1">
          <h2 className="text-xl font-serif font-bold text-white">تفاصيل باقات الاستخدام والتراخيص</h2>
          <p className="text-stone-400 text-xs">اختر الباقة المناسبة لطبيعة نشاطك العلمي أو التجاري</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Tier 1: Free */}
          <div className="rounded-2xl bg-stone-900/90 border border-white/10 p-5 flex flex-col justify-between space-y-4 relative overflow-hidden group hover:border-emerald-500/40 transition-all shadow-md">
            <div className="absolute top-0 right-0 w-full h-1 bg-emerald-500" />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  مجاني بالكامل
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-white font-serif">الترخيص المجاني</h3>
                <div className="text-xl font-black text-emerald-400 font-sans mt-0.5">$0 <span className="text-[11px] text-stone-400 font-normal">/ دائماً</span></div>
              </div>

              <p className="text-stone-300 text-xs leading-relaxed">
                مخصص للأغراض غير التجارية تماماً: طلاب العلم، الباحثون الأكاديميون، والأغراض الشخصية أو الدعوية الخالصة.
              </p>

              <ul className="space-y-2 text-[11px] text-stone-300 pt-2 border-t border-white/10">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>تفريغ وتحقيق للاستخدام الشخصي</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>تصدير لمستندات Word و TXT</span>
                </li>
              </ul>
            </div>

            <div className="pt-3 border-t border-white/10 text-[10px] text-stone-400 italic">
              الشرط: الالتزام بعدم استخدام المخرجات لأغراض تجارية.
            </div>
          </div>

          {/* Tier 2: Solidarity / Tadamon */}
          <div className="rounded-2xl bg-stone-900/90 border border-amber-500/40 p-5 flex flex-col justify-between space-y-4 relative overflow-hidden group hover:border-amber-500/70 transition-all shadow-lg ring-1 ring-amber-500/20">
            <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-r from-amber-500 to-yellow-400" />
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <HeartHandshake className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  تضامني خيري
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-white font-serif">التجاري التضامني</h3>
                <div className="text-xl font-black text-amber-300 font-sans mt-0.5">$4 <span className="text-[11px] text-stone-400 font-normal">شهرياً (أو $40 سنوياً)</span></div>
              </div>

              <p className="text-stone-300 text-xs leading-relaxed">
                مخصص لدور النشر، والمبادرات العلمية، والمؤسسات الدعوية التي تبيع المطبوعات والمواد الصوتية بأسعار رمزية لتغطية التكاليف ونشر الخير.
              </p>

              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed font-sans">
                💡 صُمم هذا الترخيص خصيصاً للمشاريع ذات الطابع الخدمي لتغطية التكاليف التشغيلية بدعم مستدام.
              </div>
            </div>

            <div className="pt-3 border-t border-white/10">
              <a
                href="https://linktr.ee/daral3elm1"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md"
              >
                <span>طلب الترخيص التضامني</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Tier 3: Full Commercial */}
          <div className="rounded-2xl bg-stone-900/90 border border-teal-500/40 p-5 flex flex-col justify-between space-y-4 relative overflow-hidden group hover:border-teal-500/70 transition-all shadow-md">
            <div className="absolute top-0 right-0 w-full h-1 bg-teal-500" />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
                  <Building2 className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  تجاري احترافي
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-white font-serif">التجاري الكامل</h3>
                <div className="text-xl font-black text-teal-300 font-sans mt-0.5">$9 <span className="text-[11px] text-stone-400 font-normal">شهرياً (أو $85 سنوياً)</span></div>
              </div>

              <p className="text-stone-300 text-xs leading-relaxed">
                مخصص للشركات الاستثمارية، صناع المحتوى التجاري، والمترجمين المستقلين (Freelancers) لتوليد أرباح تجارية خاصة.
              </p>

              <ul className="space-y-2 text-[11px] text-stone-300 pt-2 border-t border-white/10">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span>ترخيص كامل للأعمال الربحية</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span>تقديم خدمات مدفوعة للعملاء</span>
                </li>
              </ul>
            </div>

            <div className="pt-3 border-t border-white/10">
              <a
                href="https://linktr.ee/daral3elm1"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md"
              >
                <span>طلب الترخيص التجاري الكامل</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Oath & Conscience Notice */}
      <div className="p-5 sm:p-6 rounded-2xl bg-stone-900/95 border border-amber-500/40 space-y-3 shadow-lg text-right">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white font-serif">تعهد الأمانة والذمة العلمية</h3>
            <p className="text-[11px] text-amber-300">المنصة تعتمد اعتماداً كلياً على أمانة وضمير المستخدم</p>
          </div>
        </div>

        <p className="text-stone-300 text-xs sm:text-sm leading-relaxed font-sans">
          «ننبه على عدم ترخيصنا للمنصة أو تفريغاتها لأغراض التجارة، وكل من يتاجر بالمحتوى المولد فلنا معه خصومة أمام الله تعالى يوم القيامة». عند اختيارك للترخيص المجاني فأنت تقر وتتعهد أمام الله بأنك لن تستخدم المنصة أو مخرجاتها في أي عمل تجاري أو ربحي. وإذا كان عملك تجارياً أو ذا عائد مالي، فنرجو اختيار الباقة المناسبة والتحويل عبر كي كارد رقم <strong className="text-emerald-400 font-mono">{qicardNumber}</strong> والتواصل معنا عبر رابط الدعم لتكون في حلٍّ وأمان تام.
        </p>

        <div className="pt-2 flex justify-center">
          <a
            href="https://linktr.ee/daral3elm1"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-teal-600 hover:from-amber-500 hover:to-teal-500 text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer border border-amber-400/30"
          >
            <span>التواصل عبر رابط القنوات والدعم (Linktree)</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
