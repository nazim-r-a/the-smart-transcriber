import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FolderPlus, 
  Plus, 
  FileAudio, 
  ChevronLeft, 
  ChevronRight,
  ArrowLeft,
  FileText,
  BookOpen,
  CheckCircle,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';
import { toast } from 'sonner';
import Onboarding from '../components/Onboarding';
import { getRecentTools, recordToolUsage, ToolItem } from '../lib/tools-tracker';
import { TelegramReminder } from '../components/TelegramReminder';

export default function HomePage() {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[]>([]);
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState(() => {
    return localStorage.getItem('draft_project_name') || '';
  });
  
  const [recentTools, setRecentTools] = useState<ToolItem[]>([]);

  useEffect(() => {
    localStorage.setItem('draft_project_name', newProjectName);
  }, [newProjectName]);

  // Load recent tools on mount and keep updated
  useEffect(() => {
    setRecentTools(getRecentTools());
  }, []);

  // Subscribe to Projects
  useEffect(() => {
    if (!auth.currentUser) return;
    const path = `users/${auth.currentUser.uid}/projects`;
    const colRef = collection(db, path);
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      items.sort((a: any, b: any) => {
        const getT = (x: any) => x?.updatedAt?.toMillis ? x.updatedAt.toMillis() : (x?.createdAt?.toMillis ? x.createdAt.toMillis() : 0);
        return getT(b) - getT(a);
      });
      setProjects(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to Drafts
  useEffect(() => {
    if (!auth.currentUser) return;
    const path = `users/${auth.currentUser.uid}/drafts`;
    const colRef = collection(db, path);
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      items.sort((a: any, b: any) => {
        const getT = (x: any) => x?.updatedAt?.toMillis ? x.updatedAt.toMillis() : (x?.createdAt?.toMillis ? x.createdAt.toMillis() : 0);
        return getT(b) - getT(a);
      });
      setDrafts(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    });
    return () => unsubscribe();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim() || !auth.currentUser) return;
    try {
      const docRef = await addDoc(collection(db, `users/${auth.currentUser.uid}/projects`), {
        title: newProjectName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        userId: auth.currentUser.uid,
        status: 'active',
        lessonsCount: 0,
      });
      setIsCreatingProject(false);
      setNewProjectName('');
      localStorage.removeItem('draft_project_name');
      navigate(`/projects/${docRef.id}`);
      toast.success(t('home.project.create.success'));
      // Record usage of create project tool
      recordToolUsage('create-project');
      setRecentTools(getRecentTools());
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${auth.currentUser.uid}/projects`);
    }
  };

  const handleShortcutClick = (tool: ToolItem) => {
    recordToolUsage(tool.id);
    if (tool.id === 'create-project') {
      setIsCreatingProject(true);
    } else {
      navigate(tool.path);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-10 pb-20 relative" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <Onboarding />
      
      {/* Premium Hero and Greeting Banner */}
      <div className="hidden sm:block relative overflow-hidden rounded-2xl sm:rounded-3xl md:rounded-[2.5rem] bg-white/[0.02] backdrop-blur-md border border-white/5 sm:border-white/10 text-white p-3.5 sm:p-8 md:p-12 shadow-none sm:shadow-[0_30px_60px_rgba(0,0,0,0.5)] animate-fade-in w-full max-w-full flex-col scale-95 sm:scale-100 origin-center">
        {/* Subtle Geometric Overlay */}
        <div className="absolute inset-0 islamic-pattern-bg opacity-[0.03] pointer-events-none" />
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 max-w-2xl space-y-3.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 rounded-full text-[10px] sm:text-xs font-bold uppercase tracking-normal backdrop-blur animate-pulse">
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
            {t('home.badge')}
          </div>
          <h1 className="text-xl sm:text-3xl md:text-5xl font-black font-serif leading-tight text-white">
            {t('home.hero.title')}
          </h1>
          <p className="text-stone-200 text-xs sm:text-sm md:text-lg leading-relaxed font-sans font-medium">
            {t('home.hero.desc')}
          </p>
          <div className="flex flex-wrap gap-2 sm:gap-4 pt-1 sm:pt-2">
            <span className="flex items-center gap-1.5 text-[10px] sm:text-xs text-stone-300 font-bold bg-white/5 px-2.5 py-1 rounded-xl border border-white/5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> {t('home.hero.bullet1')}
            </span>
            <span className="flex items-center gap-1.5 text-[10px] sm:text-xs text-stone-300 font-bold bg-white/5 px-2.5 py-1 rounded-xl border border-white/5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> {t('home.hero.bullet2')}
            </span>
            <span className="flex items-center gap-1.5 text-[10px] sm:text-xs text-stone-300 font-bold bg-white/5 px-2.5 py-1 rounded-xl border border-white/5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> {t('home.hero.bullet3')}
            </span>
          </div>
        </div>
      </div>

      {/* Telegram Channel Reminder Card */}
      <div className="hidden sm:block">
        <TelegramReminder variant="card" />
      </div>

      {/* Inline Project Creator Input Popup - Premium Glass Teal Dialog */}
      <AnimatePresence>
        {isCreatingProject && (
          <motion.div
             initial={{ opacity: 0, scale: 0.98, y: 15 }}
             animate={{ opacity: 1, scale: 1, y: 0 }}
             exit={{ opacity: 0, scale: 0.98, y: 15 }}
             className="glass-teal p-7 rounded-[2rem] border border-teal-500/20 shadow-2xl relative overflow-hidden text-white"
          >
            <div className="absolute top-0 left-0 w-2 h-full bg-teal-500" />
            <h2 className="text-xl font-black font-serif mb-4 text-white">{t('home.project.create.title')}</h2>
            <form onSubmit={handleCreateProject} className="flex flex-col md:flex-row gap-4">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder={t('home.project.create.placeholder')}
                className="flex-1 px-5 py-3.5 bg-white/[0.02] border border-white/10 rounded-full focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none transition-all text-base text-white placeholder-stone-500"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!newProjectName.trim()}
                  className="px-6 py-3.5 bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-400 hover:to-blue-500 text-white font-black rounded-full transition-all disabled:opacity-50 min-w-[120px] text-sm shadow-lg shadow-teal-500/20 border border-white/15 cursor-pointer"
                >
                  {t('home.project.create.confirm')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingProject(false);
                    setNewProjectName('');
                    localStorage.removeItem('draft_project_name');
                  }}
                  className="px-6 py-3.5 bg-white/5 text-stone-200 border border-white/10 font-bold rounded-full hover:bg-white/10 transition-colors text-sm cursor-pointer"
                >
                  {t('profile.cancel')}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Elegant Quick Shortcuts Section (Hidden on mobile to prioritize drafts/projects visibility) */}
      <div className="space-y-4 hidden sm:block">
        <div className="flex items-center justify-between hidden">
          <h2 className="text-xs sm:text-sm font-extrabold text-stone-900 bg-white px-3.5 py-1.5 rounded-xl tracking-normal inline-flex items-center gap-2">
            <span className="w-1.5 h-4 sm:h-4.5 rounded bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
            {t('home.quickActions.title')}
          </h2>
        </div>
        
        {recentTools.length === 0 ? (
          <div className="py-8 px-6 text-center bg-white/[0.01] rounded-2xl border border-white/5 text-stone-400 text-xs hidden">
            {t('home.quickActions.empty')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 hidden">
            {recentTools.map((tool) => {
              const Icon = tool.icon;
              const isBlue = tool.glowColor === 'blue';
              const isTeal = tool.glowColor === 'teal';
              return (
                <div
                  key={tool.id}
                  onClick={() => handleShortcutClick(tool)}
                  className={`cursor-pointer rounded-xl sm:rounded-2xl p-3 sm:p-4 border transition-all card-physics flex items-center justify-between group relative overflow-hidden text-white ${
                    isBlue 
                      ? 'glass-blue hover:border-blue-500/40 shadow-[0_8px_25px_rgba(59,130,246,0.15)] border-blue-500/10' 
                      : isTeal
                      ? 'glass-teal hover:border-teal-500/40 shadow-[0_8px_25px_rgba(20,184,166,0.15)] border-teal-500/10'
                      : 'glass-gold hover:border-amber-500/40 shadow-[0_8px_25px_rgba(245,158,11,0.15)] border-amber-500/10'
                  }`}
                >
                  <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full -mr-12 -mt-12 transition-all group-hover:bg-white/10 pointer-events-none" />
                  
                  <div className="flex items-center gap-3 sm:gap-4 relative z-10 w-full min-w-0">
                    <div className={`w-9 h-9 sm:w-10 sm:h-11 rounded-lg sm:rounded-xl flex items-center justify-center border transition-all shrink-0 ${
                      isBlue 
                        ? 'bg-blue-500/20 border-blue-500/40 text-blue-300' 
                        : isTeal
                        ? 'bg-teal-500/20 border-teal-500/30 text-teal-300'
                        : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    }`}>
                      <Icon className="w-4.5 h-4.5 sm:w-5 sm:h-5.5" />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <span className={`text-[8px] sm:text-[9px] font-black px-1.5 py-0.5 rounded-full border mb-1 inline-block ${
                        isBlue
                          ? 'bg-blue-500/20 border-blue-500/30 text-blue-200'
                          : isTeal
                          ? 'bg-teal-500/20 border-teal-500/30 text-teal-200'
                          : 'bg-amber-500/20 border-amber-500/30 text-amber-200'
                      }`}>
                        {t(`tools.${tool.id}.tag`) || tool.tag}
                      </span>
                      <h3 className="text-xs sm:text-sm font-black text-white font-serif group-hover:text-emerald-300 transition-colors truncate">{t(`tools.${tool.id}.label`) || tool.label}</h3>
                      <p className="text-[10px] text-stone-300 font-medium leading-relaxed mt-0.5 font-sans truncate pr-0.5">{t(`tools.${tool.id}.desc`) || tool.description}</p>
                    </div>
                  </div>
                  
                  {language === 'ar' ? (
                    <ChevronLeft className="w-4 h-4 text-stone-400 group-hover:translate-x-[-3px] transition-transform shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-stone-400 group-hover:translate-x-[3px] transition-transform shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Summary View of Active Projects and Recent Drafts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
         
         {/* Active Projects Summary */}
         <div className="space-y-4">
            <div className="flex items-center justify-between">
               <h3 className="text-base font-black text-white tracking-normal flex items-center gap-2">
                  <BookOpen className="w-4.5 h-4.5 text-teal-400" />
                  {t('home.projects.heading')}
               </h3>
               <Link to="/projects" className="text-xs font-bold text-teal-400 hover:underline">
                  {t('home.projects.viewAll')}
               </Link>
            </div>
            
            {projects.length === 0 ? (
               <div className="py-12 px-6 text-center glass-teal rounded-2xl border border-teal-500/10 text-stone-400 text-xs">
                  {t('home.projects.empty')}
               </div>
            ) : (
               <div className="space-y-3">
                  {projects.slice(0, 3).map((project) => (
                     <Link key={project.id} to={`/projects/${project.id}`} className="block">
                        <div className="glass-teal p-4 rounded-2xl border border-white/5 hover:border-teal-500/40 transition-all flex items-center justify-between group text-white">
                           <div className="flex items-center gap-3">
                              <div className="w-9 h-9 bg-teal-500/10 rounded-lg flex items-center justify-center text-teal-300 border border-teal-500/25">
                                 <FileAudio className="w-4.5 h-4.5 text-teal-300" />
                              </div>
                              <div>
                                 <h4 className="text-sm font-bold text-white line-clamp-1 font-serif">{project.title}</h4>
                                 <p className="text-[10px] text-stone-300 font-sans">{project.lessonsCount || 0} {t('home.drafts.count')}</p>
                              </div>
                           </div>
                           {language === 'ar' ? (
                             <ChevronLeft className="w-4 h-4 text-stone-400 group-hover:text-teal-300 transition-colors" />
                           ) : (
                             <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-teal-300 transition-colors" />
                           )}
                        </div>
                     </Link>
                  ))}
               </div>
            )}
         </div>

         {/* Recent Drafts Summary */}
         <div className="space-y-4">
            <div className="flex items-center justify-between">
               <h3 className="text-base font-black text-white tracking-normal flex items-center gap-2">
                  <FileText className="w-4.5 h-4.5 text-emerald-400" />
                  {t('home.drafts.heading')}
               </h3>
               <Link to="/drafts" className="text-xs font-bold text-emerald-400 hover:underline">
                  {t('home.projects.viewAll')}
               </Link>
            </div>
            
            {drafts.length === 0 ? (
               <div className="py-12 px-6 text-center glass-blue rounded-2xl border border-blue-500/10 text-stone-400 text-xs">
                  {t('home.drafts.empty')}
               </div>
            ) : (
               <div className="space-y-3">
                  {drafts.slice(0, 3).map((draft) => (
                     <Link key={draft.id} to={`/${draft.type === 'correction' ? 'correct' : 'transcribe'}`} state={{ reuseText: draft.content, draftId: draft.id, title: draft.title }} className="block">
                        <div className="glass-blue p-4 rounded-2xl border border-white/5 hover:border-blue-500/40 transition-all flex items-center justify-between group text-white">
                           <div className="flex items-center gap-3">
                              <div className="w-9 h-9 bg-blue-500/10 rounded-lg flex items-center justify-center text-blue-300 border border-blue-500/25">
                                 <FileText className="w-4.5 h-4.5 text-blue-300" />
                              </div>
                              <div>
                                 <h4 className="text-sm font-bold text-white line-clamp-1 font-serif">{draft.title || t('home.drafts.untitled')}</h4>
                                 <p className="text-[10px] text-stone-300 font-sans">{draft.type === 'correction' ? t('home.drafts.type.correction') : t('home.drafts.type.transcription')}</p>
                              </div>
                           </div>
                           {language === 'ar' ? (
                             <ChevronLeft className="w-4 h-4 text-stone-400 group-hover:text-blue-300 transition-colors" />
                           ) : (
                             <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-blue-300 transition-colors" />
                           )}
                        </div>
                     </Link>
                  ))}
               </div>
            )}
         </div>
         
      </div>

    </div>
  );
}
