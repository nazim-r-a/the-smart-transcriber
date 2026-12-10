import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, Shield, Sparkles, BookOpen, User, Lock, Scale, AlertCircle, 
  HelpCircle, ChevronDown, ChevronUp, Printer, ArrowRight, Share2, Mail, 
  MessageSquare, Globe, Cpu, CheckCircle2, AlertTriangle, PlayCircle, ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '../lib/i18n';

interface AccordionItemProps {
  number: string;
  title: string;
  children: React.ReactNode;
}

function AccordionItem({ number, title, children }: AccordionItemProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border border-white/5 rounded-2xl overflow-hidden bg-white/[0.01] hover:bg-white/[0.02] transition-colors mb-4 print:border-stone-200 print:bg-white">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-5 text-start font-serif font-black text-white focus:outline-none focus:ring-1 focus:ring-emerald-500/30 print:text-stone-900 cursor-pointer"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-4">
          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg print:bg-stone-100 print:text-stone-700">
            {number}
          </span>
          <span className="text-base sm:text-lg text-stone-100 print:text-stone-900">{title}</span>
        </div>
        <div>
          {isOpen ? (
            <ChevronUp className="w-5 h-5 text-stone-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-stone-400" />
          )}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
          >
            <div className="px-6 pb-6 pt-1 text-sm sm:text-base text-stone-300 leading-relaxed space-y-4 border-t border-white/5 font-sans text-start print:text-stone-800 print:border-stone-100">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function PrivacyPage() {
  const { language } = useLanguage();
  const navigate = useNavigate();

  // Actual date of policy adoption
  const lastUpdatedDate = "١٩ سبتمبر ٢٠٢٦ م";

  const handlePrint = () => {
    window.print();
  };

  return (
    <div 
      className="min-h-screen text-white pb-24 px-4 sm:px-6 lg:px-8 font-sans" 
      dir="rtl"
    >
      {/* Printable Style Overlay */}
      <style>{`
        @media print {
          body {
            background: white !important;
            color: #1c1917 !important;
          }
          header, footer, nav, button, .no-print {
            display: none !important;
          }
          .print-full-width {
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: transparent !important;
          }
          .accordion-content {
            display: block !important;
            height: auto !important;
            opacity: 1 !important;
          }
          .print-dark-text {
            color: #1c1917 !important;
          }
        }
      `}</style>

      <div className="max-w-4xl mx-auto print-full-width">
        {/* Navigation & Print Actions */}
        <div className="flex items-center justify-between mb-8 no-print pt-4">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-stone-300 hover:text-white bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl transition-all cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/15 rounded-xl transition-all cursor-pointer"
            title="طباعة هذه الصفحة"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة السياسة</span>
          </button>
        </div>

        {/* Page Header */}
        <div className="text-center mb-10 pb-6 border-b border-white/10 print:border-stone-200">
          <div className="inline-flex p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 mb-4 print:bg-stone-100">
            <Shield className="w-8 h-8 text-emerald-400 print:text-stone-700" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-serif text-white mb-2 print:text-stone-900">
            سياسة الخصوصية وحقوق الاستخدام
          </h1>
          <p className="text-emerald-400 font-bold font-serif text-lg mb-1 print:text-stone-800">
            المفرغ الذكي للأبحاث والتحقيق
          </p>
          <p className="text-stone-400 text-xs sm:text-sm font-sans">
            آخر تحديث معتمد للسياسة: <span className="font-bold text-stone-200 print:text-stone-900 font-mono">{lastUpdatedDate}</span>
          </p>
        </div>

        {/* Status Cards (Bento-Style Highlights) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10 no-print">
          <div className="p-6 rounded-[2rem] border border-emerald-500/30 bg-emerald-500/5 relative overflow-hidden shadow-lg text-start group hover:border-emerald-500/40 transition-colors">
            <div className="absolute top-0 left-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-emerald-500/15 p-2 rounded-xl text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-base sm:text-lg text-white font-serif">الاستخدام غير التجاري متاح</h3>
            </div>
            <p className="text-sm text-stone-200 leading-relaxed font-sans">
              يمكنك استخدام المفرغ الذكي للاستخدام الشخصي والتعليمي والبحثي والدعوي والخيري، بما في ذلك نشر التفريغات مجانًا، مع الالتزام التام بحقوق أصحاب المواد الصوتية والمرئية الأصلية.
            </p>
          </div>

          <div className="p-6 rounded-[2rem] border border-amber-500/40 bg-amber-950/20 relative overflow-hidden shadow-lg text-start group hover:border-amber-500/60 transition-colors">
            <div className="absolute top-0 left-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-amber-500/20 p-2 rounded-xl text-amber-300">
                <Scale className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-base sm:text-lg text-amber-200 font-serif">حظر الاستخدام التجاري والتربح</h3>
            </div>
            <p className="text-sm text-stone-200 leading-relaxed font-sans font-medium">
              «ننبه على عدم ترخيصنا لها لأغراض التجارة، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله». الخدمة وُقفت لخدمة العلم والدعوة والخير مجاناً.
            </p>
          </div>
        </div>

        {/* Printable Warning Cards fallback */}
        <div className="hidden print:block space-y-4 mb-8 text-stone-900 text-start">
          <div className="p-4 border border-stone-300 rounded-xl">
            <h3 className="font-bold font-serif text-lg mb-1">الاستخدام غير التجاري متاح</h3>
            <p className="text-sm leading-relaxed">
              «يمكنك استخدام المفرغ الذكي للاستخدام الشخصي والتعليمي والبحثي والدعوي والخيري، بما في ذلك نشر التفريغات مجانًا، مع الالتزام بحقوق أصحاب المواد الأصلية.»
            </p>
          </div>
          <div className="p-4 border border-stone-300 rounded-xl">
            <h3 className="font-bold font-serif text-lg mb-1">الاستخدام التجاري يحتاج إلى ترخيص</h3>
            <p className="text-sm leading-relaxed">
              «استخدام الخدمة لتحقيق إيرادات أو تقديم خدمات مدفوعة للغير يخضع لترخيص تجاري من إدارة المفرغ الذكي.»
            </p>
          </div>
        </div>

        {/* Collapsible Policy Sections */}
        <div className="space-y-4">
          <AccordionItem number="01" title="مقدمة">
            <p>
              يعد <strong>«المفرغ الذكي»</strong> منصة تقنية رائدة ومتطورة متخصصة في تفريغ المواد الصوتية والمرئية، وتدقيق النصوص لغوياً وإملائياً ونحوياً، وتنسيقها بشكل بديع، تيسيراً وتسهيلاً للباحثين وطلبة العلم والدعاة في خدمة المحتوى العلمي والشرعي وتفريغ المحاضرات والدروس النافعة بدقة واحترافية متناهية.
            </p>
          </AccordionItem>

          <AccordionItem number="02" title="ما الذي نسمح به؟">
            <p>يسمح المفرغ الذكي للمستخدمين بالاستفادة من كافة أدوات وخدمات المنصة في المجالات والأغراض التالية:</p>
            <ul className="list-disc list-inside space-y-2 pr-2">
              <li>الاستخدام الشخصي والذاتي لتسهيل الدراسة والتنظيم.</li>
              <li>الاستخدام التعليمي لشرح المحاضرات وتدوين الدروس المسموعة.</li>
              <li>الاستخدام البحثي لإعداد الأوراق والرسائل العلمية والأكاديمية.</li>
              <li>الاستخدام الدعوي لتسهيل نشر المحاضرات الشرعية والتربوية والخطب المكتوبة.</li>
              <li>الاستخدام الخيري وغير الربحي لدعم المشاريع والجمعيات والمؤسسات الأهلية.</li>
              <li>نشر التفريغات الناتجة وتداولها ومشاركتها مع العامة مجانًا.</li>
            </ul>
            <p className="text-amber-300 font-semibold flex items-center gap-1.5 mt-2 print:text-stone-900">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 print:text-stone-700" />
              تنبيه مهم: الاستخدام المسموح به للمنصة لا يمنح المستخدم بأي حال من الأحوال أي حقوق ملكية أو نشر لا يملكها بالأصل في المادة الصوتية أو المرئية التي قام برفعها وتفريغها.
            </p>
          </AccordionItem>

          <AccordionItem number="03" title="حقوق المواد التي يرفعها المستخدم">
            <p>
              يتحمل المستخدم وحده كامل المسؤولية القانونية والأخلاقية عن أي مواد صوتية أو مرئية أو مستندات يقوم برفعها أو معالجتها عبر منصة المفرغ الذكي، ويجب عليه التأكد من امتلاكه لكامل الحقوق أو الإذن والتصريح اللازم لمعالجتها ونشرها من أصحابها الأصليين.
            </p>
            <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/20 text-red-200 text-sm font-semibold print:bg-stone-100 print:text-stone-900 print:border-stone-300">
              ⚠️ تنبيه حاسم: المفرغ الذكي لا يمنحك تلقائيًا حق نسخ أو نشر أو مشاركة المواد التي لا تملك حقوق استخدامها ونشرها قانوناً وشرعاً.
            </div>
          </AccordionItem>

          <AccordionItem number="04" title="الاستخدام التجاري وحقوق الترخيص">
            <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-sm font-semibold">
              ⚖️ «ننبه على عدم ترخيصنا لها لأغراض التجارة، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله».
            </div>
            <p className="font-bold text-stone-100 print:text-stone-900 mt-2">
              «لا نجيز ولا نرخص استخدام منصة المفرغ الذكي أو مخرجاتها في الأعمال التجارية أو التربح المادي بأي وجه من الوجوه.»
            </p>
            <p>يُعد استخدامًا تجاريًا محظوراً كل من الأنشطة التالية:</p>
            <ul className="list-disc list-inside space-y-1.5 pr-2">
              <li>تقديم خدمات تفريغ، تدقيق، أو تنسيق مدفوعة الأجر للغير بالاعتماد على التطبيق.</li>
              <li>بيع أو تسويق التفريغات والنصوص الناتجة عن الخدمة بشكل مباشر أو غير مباشر مقابل المال.</li>
              <li>استخدام المنصة لصالح العملاء أو الشركات الاستشارية والتجارية مقابل اشتراكات أو أجر مادي.</li>
              <li>دمج أو ربط وظائف الخدمة البرمجية (APIs) في أي تطبيق، موقع، أو منتج تجاري آخر.</li>
              <li>استخدام المنصة ضمن أعمال الشركات أو المؤسسات الهادفة للربح لتحسين الكفاءة أو زيادة الإيرادات.</li>
              <li>الاستخدام واسع النطاق (الكثيف والمستمر) لصالح نشاط تجاري أو إعلاني.</li>
            </ul>
            
            <h4 className="font-extrabold text-stone-100 mt-4 font-serif print:text-stone-900">خيارات وترخيص الاستخدام التجاري والتضامني</h4>
            <div className="mt-3 p-5 rounded-2xl bg-stone-900/60 border border-amber-500/30 space-y-4">
              <p className="text-stone-300 text-sm leading-relaxed">
                منصة <strong>«المفرغ الذكي»</strong> أُنشئت لخدمة العلم وأهله وتيسير تفريغ المحتوى الصوتي والمرئي. لتغطية تكاليف التشغيل السحابي وقواعد البيانات وضمان استمرار الخدمة وتطويرها، تم تقسيم التراخيص بناءً على طبيعة الاستخدام:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-4 rounded-xl bg-stone-800/80 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">الترخيص المجاني</span>
                    <span className="text-xs font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">$0</span>
                  </div>
                  <p className="text-xs text-stone-300 leading-relaxed">للأغراض غير التجارية: طلاب العلم، الباحثون الأكاديميون، والأغراض الشخصية أو الدعوية الخالصة.</p>
                </div>

                <div className="p-4 rounded-xl bg-stone-800/80 border border-amber-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">التجاري التضامني</span>
                    <span className="text-xs font-black px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">$4 / شهرياً</span>
                  </div>
                  <p className="text-xs text-stone-300 leading-relaxed">مخصص لدور النشر، والمبادرات العلمية أو الدعوية التي تبيع المواد بأسعار رمزية لتغطية التكاليف أو إعادة استثمار الأرباح في نشر الخير (أو $40 سنوياً).</p>
                </div>

                <div className="p-4 rounded-xl bg-stone-800/80 border border-teal-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">التجاري الكامل</span>
                    <span className="text-xs font-black px-2 py-0.5 rounded bg-teal-500/20 text-teal-300">$9 / شهرياً</span>
                  </div>
                  <p className="text-xs text-stone-300 leading-relaxed">للشركات، صناع المحتوى التجاري، والمترجمين المستقلين لتوليد أرباح تجارية خاصة (أو $85 سنوياً).</p>
                </div>
              </div>

              {/* Detailed Solidarity Explanation */}
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200/90 leading-relaxed space-y-2">
                <p className="font-bold">💡 إيضاح بشأن «التجاري التضامني»:</p>
                <p>
                  هذا الترخيص صُم خصيصاً للتخفيف عن المشاريع العلمية والدعوية ودور النشر التي لا تستهدف الثراء التجاري، بل تبيع الكتب أو المحاضرات المفرغة بهدف أساسي يتركز على تغطية التكاليف التشغيلية أو إعادة ضخ الأرباح البسيطة في نشر العلم وخدمة الشريعة. يمنحك هذا الترخيص غطاءً شرعياً وقانونياً كاملاً بمساهمة رمزية مستدامة تدعم ديمومة استمرار المنصة.
                </p>
              </div>

              {/* QiCard transfer info */}
              <div className="p-4 rounded-xl bg-black/50 border border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-emerald-400">رقم التحويل المباشر للرسوم (كي كارد / QiCard):</p>
                  <p className="font-mono text-xl font-black text-white tracking-wider select-all mt-1">9278944807</p>
                </div>
                <a
                  href="https://linktr.ee/daral3elm1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <span>رابط طلب الترخيص والتواصل</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </AccordionItem>

          <AccordionItem number="05" title="النشر المجاني">
            <p>
              «يجوز للمستخدم نشر وتداول التفريغات التي أنشأها باستخدام الخدمة مجانًا لأغراض شخصية أو تعليمية أو دعوية أو بحثية أو خيرية، بشرط عدم انتهاك حقوق صاحب المادة الأصلية.»
            </p>
            <p>
              يُشترط عند النشر الأمانة العلمية ونسب المادة لأصحابها وتجنب تعديلها بما يخل بالمعنى، مع الحرص التام على عدم تسييل هذه المواد أو جني مكاسب مادية منها دون إذن صريح من ملاكها الحقيقيين ومن إدارة الخدمة.
            </p>
          </AccordionItem>

          <AccordionItem number="06" title="ملكية المفرغ الذكي">
            <p>
              تظل جميع العناصر والمكونات البرمجية والتشغيلية الخاصة بهذا المشروع خاضعة بالكامل لملكية وحقوق مطوري وملاك منصة المفرغ الذكي. ويشمل ذلك على سبيل المثال لا الحصر:
            </p>
            <ul className="list-disc list-inside space-y-1.5 pr-2 text-stone-300 print:text-stone-800">
              <li>اسم العلامة التجارية والمنصة <strong>«المفرغ الذكي»</strong>.</li>
              <li>الشعارات والرموز والعناصر البصرية الفنية المبتكرة الملحقة به.</li>
              <li>واجهات المستخدم وطريقة تنظيم شاشات التطبيق ومظهره البصري المميز.</li>
              <li>البرمجيات الأصلية، وأكواد التصميم، ومحركات الربط السحابية والأدوات المبتكرة.</li>
              <li>هياكل قواعد البيانات والمكونات والمحتويات الأصلية المطورة خصيصاً للمشروع.</li>
            </ul>
            <p className="text-red-300 font-semibold print:text-stone-900 mt-2">
              🚨 لا يجوز قانونياً أو شرعياً إعادة نسخ الخدمة، أو إعادة بيع أكوادها، أو تقليدها بطريقة مضللة توحي للمستخدمين بأنها الخدمة الأصلية.
            </p>
          </AccordionItem>

          <AccordionItem number="07" title="النصوص الناتجة عن التفريغ">
            <p>
              يُعد المفرغ الذكي أداة تقنية وسيطة لمعالجة وتفصيل وتحرير المواد التي يقدمها ويرفعها المستخدم بنفسه. وبناءً على ذلك:
            </p>
            <ul className="list-disc list-inside space-y-2 pr-2">
              <li><strong>لا تدعي المنصة</strong> بأي حال من الأحوال ملكيتها الفكرية للنصوص أو المواد الأصلية التي يعالجها المستخدم.</li>
              <li>يظل المستخدم هو المسؤول الأول والأخير عن مراجعة ومراعاة حقوق النشر والملكية الفكرية للمواد الأصلية عند النشر أو الاستخدام.</li>
            </ul>
          </AccordionItem>

          <AccordionItem number="08" title="دقة النتائج">
            <p>
              تعتمد عمليات التفريغ الصوتي والتدقيق اللغوي بالكامل على تقنيات الذكاء الاصطناعي والمعالجة الآلية المتقدمة. ورغم سعينا المستمر لتقديم أفضل جودة، فإن هذه المعالجة الآلية قد تحتمل الخطأ أو السهو البشري والتقني.
            </p>
            <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-200 text-sm space-y-2 print:bg-stone-100 print:text-stone-900 print:border-stone-300">
              <p className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                تنبيه هام ومسؤولية دينية وعلمية:
              </p>
              <p>
                يجب على المستخدم مراجعة وتدقيق النتائج جيداً قبل اعتمادها أو نشرها للعامة، وخاصة فيما يتعلق بـ:
              </p>
              <ul className="list-disc list-inside grid grid-cols-2 gap-1.5 pr-2 font-semibold">
                <li>الآيات القرآنية الكريمة.</li>
                <li>الأحاديث النبوية الشريفة.</li>
                <li>أسماء العلماء والأعلام والبلدان.</li>
                <li>المصطلحات الفقهية والعلمية الدقيقة.</li>
                <li>الأرقام والتواريخ والنسب والأسعار.</li>
                <li>النصوص العلمية والشرعية والتوثيقية الحساسة.</li>
              </ul>
            </div>
          </AccordionItem>

          <AccordionItem number="09" title="البيانات والخصوصية">
            <p>
              نحن نلتزم بأعلى معايير الأمان لحماية بياناتك الشخصية والتقنية. ونود توضيح كيف يتم تداول ومعالجة بياناتك داخل التطبيق بمصداقية ووفقاً لسلوكه الفعلي كالتالي:
            </p>
            <div className="space-y-3 mt-3">
              <div className="bg-white/5 p-4 rounded-xl border border-white/5 print:bg-stone-105 print:border-stone-200">
                <h4 className="font-extrabold text-white text-sm mb-1.5 font-serif print:text-stone-900">الملفات والمستندات المرفوعة:</h4>
                <p className="text-stone-300 text-xs sm:text-sm leading-relaxed print:text-stone-800">
                  عند رفع ملف صوتي، أو صورة (OCR)، أو مستند PDF لمعالجته وتفريغه، يتم إرسال الملف بشكل مشفر بالكامل إلى خوادمنا المؤقتة لمعالجته واستخراج نصوصه عبر خوارزميات الذكاء الاصطناعي، ثم نقوم بمسح وحذف الملفات المرفوعة المؤقتة بشكل دوري لضمان خصوصيتك وعدم تراكمها.
                </p>
              </div>

              <div className="bg-white/5 p-4 rounded-xl border border-white/5 print:bg-stone-105 print:border-stone-200">
                <h4 className="font-extrabold text-white text-sm mb-1.5 font-serif print:text-stone-900">النصوص والمسودات الناتجة:</h4>
                <p className="text-stone-300 text-xs sm:text-sm leading-relaxed print:text-stone-800">
                  تُحفظ سجلات أعمالك ونصوصك ومسوداتك ومشاريعك بشكل آمن ومحمي داخل خوادم وقاعدة بيانات <strong>Firebase Firestore</strong> السحابية، ومرتبطة بشكل حصري بحسابك الشخصي لتمكينك من استكمال ومراجعة وتصدير أعمالك من أي جهاز وحمايتها من الضياع المفاجئ. كما يتاح لك التحكم الكامل بمسح وحذف هذا السجل نهائياً متى شئت بضغطة زر واحدة من لوحة ملفك الشخصي.
                </p>
              </div>

              <div className="bg-white/5 p-4 rounded-xl border border-white/5 print:bg-stone-105 print:border-stone-200">
                <h4 className="font-extrabold text-white text-sm mb-1.5 font-serif print:text-stone-900">بيانات الحساب والمصادقة:</h4>
                <p className="text-stone-300 text-xs sm:text-sm leading-relaxed print:text-stone-800">
                  نستخدم خدمة <strong>Firebase Authentication</strong> الآمنة لإدارة وتسجيل الدخول (سواء عبر حساب Google، أو البريد الإلكتروني، أو كزائر مجهول) لحماية هويتك وضمان خصوصية بياناتك وتفرد مساحة حفظك الشخصية.
                </p>
              </div>

              <div className="bg-white/5 p-4 rounded-xl border border-white/5 print:bg-stone-105 print:border-stone-200">
                <h4 className="font-extrabold text-white text-sm mb-1.5 font-serif print:text-stone-900">الذاكرة المحلية للتفضيلات (localStorage):</h4>
                <p className="text-stone-300 text-xs sm:text-sm leading-relaxed print:text-stone-800">
                  لحفظ إعدادات المظهر الشخصي للألوان واللغة المفضلة وحالة جولة البدء الإرشادية وحالة تجاهل التنبيهات، نقوم بتخزين هذه الإعدادات البسيطة محلياً على جهازك الخاص عبر تقنية <code>localStorage</code> لتوفير استهلاك خوادم الويب وتقديم تجربة استخدام فورية وسريعة جداً.
                </p>
              </div>
            </div>
          </AccordionItem>

          <AccordionItem number="10" title="معالجة الملفات">
            <p>
              لحماية خصوصيتك وسلامة بياناتك، نرجو منك الحرص على عدم رفع أو معالجة أي مستندات أو ملفات صوتية تحتوي على معلومات بالغة الحساسية، أو أسرار شخصية أو مالية أو عائلية لا يتطلبها الغرض البحثي أو الدعوي للتطبيق.
            </p>
            <p>
              إن التزامك برفع الملفات الضرورية فقط يدعم أمان حسابك ويحافظ على أعلى درجات الخصوصية وحماية هويتك الرقمية.
            </p>
          </AccordionItem>

          <AccordionItem number="11" title="خدمات الذكاء الاصطناعي والخدمات الخارجية">
            <p>
              تعتمد منصة المفرغ الذكي في تشغيل بعض أهم وظائفها على الاتصال بالخدمات السحابية والنماذج الخارجية الرائدة لضمان تقديم أعلى دقة معالجة ممكنة:
            </p>
            <div className="bg-white/5 p-4 rounded-xl border border-white/5 space-y-3 print:bg-stone-100 print:border-stone-200">
              <p className="text-sm font-semibold flex items-center gap-1.5 text-emerald-300 print:text-stone-900">
                <Cpu className="w-5 h-5 text-emerald-400" />
                نظام معالجة نصوص وتقنيات Google Gemini:
              </p>
              <p className="text-stone-300 text-xs sm:text-sm print:text-stone-800">
                يتم إرسال النصوص والملفات المرفوعة بشكل مشفر بالكامل لمعالجتها آلياً عبر خادم آمن يستدعي المكتبات الرسمية لـ <strong>Google Gen AI SDK</strong> المخصصة للمطورين. لا تُستخدم هذه البيانات لتدريب نماذج الذكاء الاصطناعي العامة لشركة Google، بل تتم معالجتها لحظياً ومسحها فور انتهاء طلب التشغيل، وذلك التزاماً بشروط وسياسات الخصوصية والأمان المطبقة للمطورين.
              </p>
            </div>
          </AccordionItem>

          <AccordionItem number="12" title="المحتوى المخالف وإساءة الاستخدام">
            <p>
              يُحظر تمامًا استخدام منصة المفرغ الذكي لمعالجة أو تفريغ أو نشر أي مواد تخالف الشريعة الإسلامية السمحاء، أو تنتهك القوانين والأنظمة المعمول بها، أو تنشر الفاحشة والرذيلة، أو تحرض على العنف والكراهية والفتن، أو تهدف للتعدي على حقوق الآخرين.
            </p>
            <p>
              كذلك، يُمنع تمامًا محاولة التلاعب بالبنية التقنية للموقع، أو إغراق الخادم بالطلبات الوهمية (DDoS)، أو استغلال الثغرات، أو محاولة قرصنة بيانات المستخدمين الآخرين.
            </p>
          </AccordionItem>

          <AccordionItem number="13" title="تعليق أو تقييد الاستخدام التجاري غير المرخص">
            <p>
              تحتفظ إدارة منصة المفرغ الذكي بكامل الحق في تقييد، أو تعليق، أو إنهاء صلاحية استخدام أي حساب يتبين إساءة استخدامه للأدوات التقنية أو قيامه بأنشطة تجارية واستثمارية واسعة النطاق دون الحصول على ترخيص تجاري رسمي ومكتوب من الإدارة، وذلك حفاظاً على استقرار وجودة الخدمة لكافة الباحثين والدعاة مجاناً.
            </p>
          </AccordionItem>

          <AccordionItem number="14" title="تحديث السياسة">
            <p>
              قد نقوم بتحديث وتعديل بنود سياسة الخصوصية وحقوق الاستخدام دورياً لمواكبة التحديثات البرمجية والخدمات الجديدة التي نطلقها أو التغيرات التنظيمية والقانونية. 
            </p>
            <p>
              عند إجراء أي تعديل، سنقوم فوراً بتحديث تاريخ "آخر تحديث" في رأس هذه الصفحة، ويُعتبر استمرار استخدامك للمنصة إقراراً واطلاعاً على البنود المحدثة.
            </p>
          </AccordionItem>
        </div>

        {/* User Rights Section */}
        <div className="mt-12 text-start">
          <h2 className="text-xl sm:text-2xl font-black font-serif text-white mb-6 flex items-center gap-2.5 print:text-stone-900">
            <User className="w-6 h-6 text-emerald-400" />
            حقوق المستخدم
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              "معرفة تفاصيل وطبيعة البيانات التي تتم معالجتها بوضوح ومصداقية.",
              "معرفة غرض وكيفية استخدام الخدمة لبياناتك الشخصية وتفضيلاتك.",
              "الحق التام في طلب حذف ومسح كافة محفوظاتك ومسوداتك وسجلات معالجتك.",
              "التواصل بشأن حقوق محتواك وتقديم الاستفسارات والطلبات.",
              "الإبلاغ عن وجود أي مواد تنتهك حقوق الملكية الفكرية الخاصة بك.",
              "طلب ترخيص تجاري لاستخدام وتوظيف أدوات المنصة تجارياً ومؤسسياً."
            ].map((right, idx) => (
              <div 
                key={idx}
                className="p-4 rounded-2xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.02] transition-colors flex items-start gap-3 print:border-stone-200 print:bg-white print:text-stone-900"
              >
                <div className="bg-emerald-500/10 text-emerald-400 p-1 rounded-lg mt-0.5 shrink-0 print:bg-stone-100 print:text-stone-700">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span className="text-stone-300 text-sm leading-relaxed print:text-stone-800">{right}</span>
              </div>
            ))}
          </div>
        </div>

        {/* IP and Reporting Card */}
        <div className="mt-12 p-6 sm:p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.02] text-start relative overflow-hidden shadow-xl print:border-stone-300 print:bg-white">
          <div className="absolute top-0 left-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2 max-w-xl">
              <h3 className="font-black text-lg sm:text-xl text-white font-serif print:text-stone-900">
                هل تعتقد أن مادة أو محتوى ينتهك حقوقك؟
              </h3>
              <p className="text-stone-300 text-sm leading-relaxed print:text-stone-800">
                إذا كنت صاحب حق أو وكيلاً معتمداً عنه، وتعتقد أن مادة صوتية أو مرئية أو نصية يتم تداولها أو معالجتها أو نشرها من خلال هذه الخدمة تنتهك حقوقك الملكية أو الفكرية، يسعدنا تواصلك معنا مباشرة عبر قنواتنا الرسمية لتقديم بلاغ مدعوم بالوثائق والمستندات للتحقق واتخاذ اللازم فوراً.
              </p>
            </div>
            <div className="shrink-0">
              <motion.a
                href="https://linktr.ee/daral3elm1"
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white font-extrabold text-sm transition-all cursor-pointer shadow-md print:border-stone-400 print:text-stone-900"
              >
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <span>التواصل بشأن حقوق الملكية</span>
              </motion.a>
            </div>
          </div>
        </div>

        {/* Commercial License CTA Card */}
        <div className="mt-8 p-6 sm:p-8 rounded-[2.5rem] border border-amber-500/20 bg-amber-500/5 text-start relative overflow-hidden shadow-xl print:border-stone-300 print:bg-white">
          <div className="absolute top-0 left-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2 max-w-xl">
              <h3 className="font-black text-lg sm:text-xl text-white font-serif print:text-stone-900">
                هل تريد استخدام المفرغ الذكي تجاريًا؟
              </h3>
              <p className="text-stone-300 text-sm leading-relaxed print:text-stone-800">
                إذا كنت تمثل شركة ربحية، أو مؤسسة خاصة، أو مركز ترجمة، أو تقدم خدمات معالجة وتدقيق مدفوعة للعملاء، وتريد الاعتماد الكامل والمستمر على خدمات المفرغ الذكي، يرجى التواصل معنا للحصول على صيغة ترخيص تجاري معتمد وداعم لاحتياجاتكم.
              </p>
            </div>
            <div className="shrink-0">
              <motion.a
                href="https://linktr.ee/daral3elm1"
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-extrabold text-sm transition-all cursor-pointer shadow-lg shadow-amber-500/10 print:border-stone-400 print:text-stone-900"
              >
                <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
                <span>طلب ترخيص تجاري</span>
              </motion.a>
            </div>
          </div>
        </div>

        {/* Footer Acknowledgement */}
        <div className="mt-12 text-center text-stone-400 text-xs sm:text-sm pt-6 border-t border-white/5 print:border-stone-200">
          <p className="leading-relaxed font-serif text-stone-300 print:text-stone-700">
            باستخدامك للمفرغ الذكي، فإنك تقر بأنك اطلعت على سياسة الخصوصية وحقوق الاستخدام، وأنك مسؤول عن المواد التي تقوم برفعها واستخدامها ونشرها.
          </p>
          <p className="mt-2 text-[11px] text-stone-500 print:text-stone-600">
            صُنع بحب لخدمة ونشر العلم النافع والدعوة السلفية ومساعدة الباحثين والدعاة مجاناً.
          </p>
        </div>
      </div>
    </div>
  );
}
