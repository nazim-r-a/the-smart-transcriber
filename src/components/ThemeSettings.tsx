import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Palette, Check, RotateCcw } from 'lucide-react';
import { useTheme, PREDEFINED_THEMES, ThemeColors } from '../contexts/ThemeContext';
import { useLanguage } from '../lib/i18n';

export function ThemeSettings() {
  const { currentTheme, setTheme, customColors, setCustomColor, isCustom, resetToTheme } = useTheme();
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<'predefined' | 'custom'>('predefined');

  const colorLabels: Record<keyof ThemeColors, string> = {
    primary: t('theme.color.primary'),
    accent: t('theme.color.accent'),
    background: t('theme.color.background'),
    text: t('theme.color.text'),
    surface: t('theme.color.surface'),
    border: t('theme.color.border'),
  };

  return (
    <div className="space-y-6">
      {/* Tab Switcher */}
      <div className="flex p-1 bg-stone-100 rounded-xl">
        <button
          onClick={() => setActiveTab('predefined')}
          className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${
            activeTab === 'predefined' ? 'bg-white text-primary shadow-sm' : 'text-stone-500'
          }`}
        >
          {t('theme.predefined')}
        </button>
        <button
          onClick={() => setActiveTab('custom')}
          className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${
            activeTab === 'custom' ? 'bg-white text-primary shadow-sm' : 'text-stone-500'
          }`}
        >
          {t('theme.custom')}
        </button>
      </div>

      {/* Content */}
      <div className="min-h-[300px]">
        {activeTab === 'predefined' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {PREDEFINED_THEMES.map((theme) => (
              <motion.button
                key={theme.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setTheme(theme.id)}
                className={`p-3 rounded-xl border-2 transition-all ${language === 'ar' ? 'text-right' : 'text-left'} relative overflow-hidden ${
                  !isCustom && currentTheme.id === theme.id
                    ? 'border-primary bg-primary/5'
                    : 'border-stone-100 hover:border-stone-200 bg-white'
                }`}
              >
                <div className="flex flex-col gap-2">
                  <span className={`text-sm font-bold ${!isCustom && currentTheme.id === theme.id ? 'text-primary' : 'text-stone-700'}`}>
                    {language === 'ar' ? theme.name : theme.id.charAt(0).toUpperCase() + theme.id.slice(1)}
                  </span>
                  <div className="flex gap-1">
                    <div className="w-4 h-4 rounded-full border border-black/5" style={{ backgroundColor: theme.colors.primary }} />
                    <div className="w-4 h-4 rounded-full border border-black/5" style={{ backgroundColor: theme.colors.accent }} />
                    <div className="w-4 h-4 rounded-full border border-black/5" style={{ backgroundColor: theme.colors.background }} />
                  </div>
                </div>
                {!isCustom && currentTheme.id === theme.id && (
                  <div className={`absolute top-2 ${language === 'ar' ? 'left-2' : 'right-2'}`}>
                    <Check className="w-4 h-4 text-primary" />
                  </div>
                )}
              </motion.button>
            ))}
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-stone-800 flex items-center gap-2">
                <Palette className="w-5 h-5 text-accent" />
                {t('theme.custom')}
              </h3>
              {isCustom && (
                <button
                  onClick={() => resetToTheme(currentTheme.id)}
                  className="text-xs text-stone-500 hover:text-primary flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t('theme.reset')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-stone-50 p-4 rounded-2xl border border-stone-100">
              {(Object.keys(colorLabels) as Array<keyof ThemeColors>).map((key) => (
                <div key={key} className="flex items-center justify-between gap-4 p-2 bg-white rounded-lg border border-stone-100 shadow-sm">
                  <label className="text-sm font-medium text-stone-600">
                    {colorLabels[key]}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-stone-400 uppercase">
                      {isCustom ? customColors[key] : currentTheme.colors[key]}
                    </span>
                    <input
                      type="color"
                      value={isCustom ? customColors[key] : currentTheme.colors[key]}
                      onChange={(e) => setCustomColor(key, e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer border-0 p-0 overflow-hidden bg-transparent"
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10px] text-stone-400 text-center">
              {t('theme.saveNote')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
