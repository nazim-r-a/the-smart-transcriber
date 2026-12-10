import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, X, Sparkles, Wand2, Mic, FolderPlus } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

interface Step {
  title: string;
  description: string;
  icon: React.ReactNode;
  selector?: string;
}

export default function Onboarding() {
  const { t, language } = useLanguage();
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  const steps: Step[] = [
    {
      title: t('onboarding.step1.title'),
      description: t('onboarding.step1.desc'),
      icon: <Sparkles className="w-8 h-8 text-primary" />,
    },
    {
      title: t('onboarding.step2.title'),
      description: t('onboarding.step2.desc'),
      icon: <FolderPlus className="w-8 h-8 text-primary" />,
      selector: '[data-tour="new-project"]'
    },
    {
      title: t('onboarding.step3.title'),
      description: t('onboarding.step3.desc'),
      icon: <Mic className="w-8 h-8 text-primary" />,
      selector: '[data-tour="transcribe"]'
    },
    {
      title: t('onboarding.step4.title'),
      description: t('onboarding.step4.desc'),
      icon: <Wand2 className="w-8 h-8 text-primary" />,
      selector: '[data-tour="correct"]'
    }
  ];

  useEffect(() => {
    const hasSeenTour = localStorage.getItem('hasSeenOnboarding_v1');
    if (!hasSeenTour) {
      const timer = setTimeout(() => setIsVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem('hasSeenOnboarding_v1', 'true');
    setIsVisible(false);
  };

  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleComplete();
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  if (!isVisible) return null;

  const step = steps[currentStep];

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div 
          initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
          animate={{ opacity: 1, backdropFilter: 'blur(16px)' }}
          exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 28, stiffness: 200, mass: 1 }}
            className="w-full max-w-md bg-white/90 backdrop-blur-3xl rounded-[2.5rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] border border-stone-200/50 overflow-hidden relative"
            dir={language === 'ar' ? 'rtl' : 'ltr'}
          >
            <button 
              onClick={handleComplete}
              className="absolute top-5 right-5 p-2 text-stone-400 hover:text-stone-600 rounded-full hover:bg-stone-100 transition-all border border-transparent hover:border-stone-200 shadow-sm"
            >
          <X className="w-5 h-5" />
        </button>

        <div className="p-8 text-center">
          <div className="w-16 h-16 bg-primary/5 rounded-2xl flex items-center justify-center mx-auto mb-6">
            {step.icon}
          </div>
          
          <h3 className="text-2xl font-bold text-stone-900 mb-2 font-serif">{step.title}</h3>
          <p className="text-stone-500 leading-relaxed">{step.description}</p>
        </div>

        <div className="px-8 pb-8 flex flex-col gap-6">
          {/* Progress dots */}
          <div className="flex justify-center gap-2">
            {steps.map((_, idx) => (
              <div 
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${idx === currentStep ? 'w-8 bg-primary' : 'w-1.5 bg-stone-200'}`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-4">
            <button
              onClick={prevStep}
              className={`px-4 py-3 text-stone-500 font-bold hover:bg-stone-50 rounded-2xl transition-all ${currentStep === 0 ? 'invisible' : ''}`}
            >
              {t('onboarding.prev')}
            </button>
            <button
              onClick={nextStep}
              className="flex-1 bg-stone-900 text-white font-bold py-4 rounded-2xl hover:bg-stone-800 transition-all flex items-center justify-center gap-2"
            >
              {currentStep === steps.length - 1 ? t('onboarding.start') : t('onboarding.next')}
              {language === 'ar' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
