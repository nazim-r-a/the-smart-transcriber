import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, logOut } from './lib/firebase';
import { Toaster } from 'sonner';
import { Loader2 } from 'lucide-react';
import { LanguageProvider } from './lib/i18n';

// Components
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import Auth from './components/Auth';

// Pages
import HomePage from './pages/HomePage';
import ToolsPage from './pages/ToolsPage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectPage from './pages/ProjectPage';
import DraftsPage from './pages/DraftsPage';
import ProfilePage from './pages/ProfilePage';
import LicensingPage from './pages/LicensingPage';
import PrivacyPage from './pages/PrivacyPage';
import ProcessingPage from './pages/ProcessingPage';
import PdfAnalysisPage from './pages/PdfAnalysisPage';
import ImageAnalysisPage from './pages/ImageAnalysisPage';

export default function App() {
  const [user, setUser] = useState<User | any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if there is an active local guest session
    const savedLocalUser = localStorage.getItem('local_guest_user');
    if (savedLocalUser) {
      try {
        setUser(JSON.parse(savedLocalUser));
      } catch (e) {
        localStorage.removeItem('local_guest_user');
      }
    }

    const timer = setTimeout(() => {
      setLoading(false);
    }, 3000);

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      clearTimeout(timer);
      if (currentUser) {
        setUser(currentUser);
        localStorage.removeItem('local_guest_user');
      } else {
        const local = localStorage.getItem('local_guest_user');
        if (local) {
          try {
            setUser(JSON.parse(local));
          } catch (e) {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      }
      setLoading(false);
    }, (error) => {
      clearTimeout(timer);
      console.warn("Auth initialization error/timeout:", error);
      setLoading(false);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  return (
    <LanguageProvider>
      <Toaster position="top-center" theme="dark" />
      {loading ? (
        <div className="min-h-screen bg-stone-950 flex flex-col items-center justify-center text-stone-100 gap-4" dir="rtl">
          <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
          <p className="text-sm font-sans font-medium text-stone-400">جارٍ تهيئة الاتصال السحابي الآمن...</p>
        </div>
      ) : !user ? (
        <Auth />
      ) : (
        <BrowserRouter>
          <AppContent user={user} onLogout={() => setUser(null)} />
        </BrowserRouter>
      )}
    </LanguageProvider>
  );
}

function AppContent({ user, onLogout }: { user: User | any; onLogout: () => void }) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    localStorage.removeItem('local_guest_user');
    await logOut();
    onLogout();
  };

  const handleReuse = (text: string, type: string) => {
    navigate(type === 'correction' ? '/correct' : '/transcribe', {
      state: { reuseText: text }
    });
  };

  const handleExport = (text: string) => {
    navigate('/tools', { state: { text } });
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans pb-24" dir="rtl">
      {/* Navigation Bar */}
      <Navbar user={user} />

      {/* Main Routed Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route path="/drafts" element={<DraftsPage user={user} />} />
          <Route path="/profile" element={
            <ProfilePage 
              user={user} 
              onLogout={handleLogout} 
              onReuse={handleReuse} 
              onExport={handleExport} 
            />
          } />
          <Route path="/licensing" element={<LicensingPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          
          {/* Core AI Tools Processing Routes */}
          <Route path="/transcribe" element={<ProcessingPage type="transcription" user={user} />} />
          <Route path="/correct" element={<ProcessingPage type="correction" user={user} />} />
          <Route path="/pdf" element={<PdfAnalysisPage user={user} />} />
          <Route path="/pdf-analysis" element={<PdfAnalysisPage user={user} />} />
          <Route path="/image" element={<ImageAnalysisPage user={user} />} />
          <Route path="/image-ocr" element={<ImageAnalysisPage user={user} />} />

          {/* Fallback to Home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Bottom Navigation for Mobile and Easy Access */}
      <BottomNav />
    </div>
  );
}
