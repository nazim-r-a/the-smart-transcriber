import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

export interface ThemeColors {
  primary: string;
  accent: string;
  background: string;
  text: string;
  surface: string;
  border: string;
}

export interface Theme {
  id: string;
  name: string;
  colors: ThemeColors;
}

export const PREDEFINED_THEMES: Theme[] = [
  {
    id: 'prestige',
    name: 'الوقار (الأصلي)',
    colors: {
      primary: '#10B981',
      accent: '#F59E0B',
      background: '#041c17',
      text: '#F1F5F9',
      surface: 'rgba(255, 255, 255, 0.04)',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  },
  {
    id: 'modern',
    name: 'عصري (أزرق)',
    colors: {
      primary: '#3B82F6',
      accent: '#06B6D4',
      background: '#051026',
      text: '#F8FAFC',
      surface: 'rgba(255, 255, 255, 0.04)',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  },
  {
    id: 'nature',
    name: 'طبيعة (أخضر)',
    colors: {
      primary: '#10B981',
      accent: '#84CC16',
      background: '#041a0e',
      text: '#ECFDF5',
      surface: 'rgba(255, 255, 255, 0.04)',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  },
  {
    id: 'sunset',
    name: 'غروب (دافئ)',
    colors: {
      primary: '#F97316',
      accent: '#F59E0B',
      background: '#1c0f08',
      text: '#FFEADB',
      surface: 'rgba(255, 255, 255, 0.04)',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  },
  {
    id: 'dark',
    name: 'ليلي (داكن)',
    colors: {
      primary: '#10B981',
      accent: '#8B5CF6',
      background: '#0a0f1d',
      text: '#F8FAFC',
      surface: 'rgba(255, 255, 255, 0.04)',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  },
];

interface ThemeContextType {
  currentTheme: Theme;
  setTheme: (themeId: string) => void;
  customColors: ThemeColors;
  setCustomColor: (key: keyof ThemeColors, value: string) => void;
  isCustom: boolean;
  resetToTheme: (themeId: string) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [currentThemeId, setCurrentThemeId] = useState(() => {
    return localStorage.getItem('theme-id') || 'prestige';
  });

  const [customColors, setCustomColors] = useState<ThemeColors>(() => {
    const saved = localStorage.getItem('custom-colors');
    if (saved) return JSON.parse(saved);
    const theme = PREDEFINED_THEMES.find(t => t.id === (localStorage.getItem('theme-id') || 'prestige')) || PREDEFINED_THEMES[0];
    return { ...theme.colors };
  });

  const [isCustom, setIsCustom] = useState(() => {
    return localStorage.getItem('is-custom-theme') === 'true';
  });

  const currentTheme = useMemo(() => {
    return PREDEFINED_THEMES.find(t => t.id === currentThemeId) || PREDEFINED_THEMES[0];
  }, [currentThemeId]);

  useEffect(() => {
    const colors = isCustom ? customColors : currentTheme.colors;
    const root = document.documentElement;
    
    Object.entries(colors).forEach(([key, value]) => {
      root.style.setProperty(`--${key}`, value);
    });

    try {
      localStorage.setItem('theme-id', currentThemeId);
      localStorage.setItem('custom-colors', JSON.stringify(customColors));
      localStorage.setItem('is-custom-theme', String(isCustom));
    } catch {
      // Ignore localStorage errors
    }
  }, [currentThemeId, customColors, isCustom, currentTheme]);

  const setTheme = useCallback((themeId: string) => {
    setCurrentThemeId(themeId);
    setIsCustom(false);
  }, []);

  const setCustomColor = useCallback((key: keyof ThemeColors, value: string) => {
    setCustomColors(prev => ({ ...prev, [key]: value }));
    setIsCustom(true);
  }, []);

  const resetToTheme = useCallback((themeId: string) => {
    const theme = PREDEFINED_THEMES.find(t => t.id === themeId) || PREDEFINED_THEMES[0];
    setCurrentThemeId(themeId);
    setCustomColors({ ...theme.colors });
    setIsCustom(false);
  }, []);

  const contextValue = useMemo(() => ({
    currentTheme,
    setTheme,
    customColors,
    setCustomColor,
    isCustom,
    resetToTheme
  }), [currentTheme, setTheme, customColors, setCustomColor, isCustom, resetToTheme]);

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
