import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FolderPlus, FileAudio, ChevronLeft, ChevronRight, Tag, X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';
import { toast } from 'sonner';

export default function ProjectsPage() {
  const { t, language } = useLanguage();
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [editingTagsProjectId, setEditingTagsProjectId] = useState<string | null>(null);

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

  const handleToggleTag = async (projectId: string, currentTags: string[] | undefined, tag: string, forceAdd = false) => {
    if (!auth.currentUser) return;
    const tagsArray = currentTags || [];
    let newTags = [...tagsArray];
    if (newTags.includes(tag)) {
      if (forceAdd) return; // already exists
      newTags = newTags.filter(t => t !== tag);
    } else {
      newTags.push(tag);
    }
    
    try {
      const docRef = doc(db, `users/${auth.currentUser.uid}/projects/${projectId}`);
      await updateDoc(docRef, { tags: newTags });
      toast.success(t('projects.updateTagsSuccess'));
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}/projects/${projectId}`);
    }
  };

  const getLocalizedTag = (tag: string) => {
    if (tag === 'all' || tag === 'الكل') return t('projects.allTag');
    if (tag === 'فقه' || tag.toLowerCase() === 'jurisprudence') return t('projects.preset.feqh');
    if (tag === 'تفسير' || tag.toLowerCase() === 'tafsir') return t('projects.preset.tafsir');
    if (tag === 'حديث' || tag.toLowerCase() === 'hadith') return t('projects.preset.hadith');
    if (tag === 'سيرة' || tag.toLowerCase() === 'seerah' || tag.toLowerCase() === 'prophetic biography') return t('projects.preset.seerah');
    if (tag === 'عقيدة' || tag.toLowerCase() === '3aqeedah' || tag.toLowerCase() === 'creed') return t('projects.preset.3aqeedah');
    if (tag === 'أدعية' || tag.toLowerCase() === 'ad3eyah' || tag.toLowerCase() === 'supplications') return t('projects.preset.ad3eyah');
    return tag;
  };

  const defaultPresets = ['فقه', 'تفسير', 'أدعية', 'حديث', 'سيرة', 'عقيدة'];
  const uniqueProjectTags = Array.from(new Set(projects.flatMap(p => p.tags || [])));
  const filterTags = ['all', ...Array.from(new Set([...defaultPresets, ...uniqueProjectTags]))];

  const filteredProjects = projects.filter(project => {
    if (selectedTag === 'all') return true;
    return project.tags?.includes(selectedTag);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 pb-20 text-white relative" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between relative z-10 text-start">
        <div>
          <h1 className="text-3xl font-black font-serif text-white">{t('projects.title')}</h1>
          <p className="text-stone-300 mt-2">{t('projects.subtitle')}</p>
        </div>
      </div>
      
      {projects.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-24 bg-white/[0.02] backdrop-blur-md rounded-[2.5rem] border border-white/10 shadow-sm flex flex-col items-center justify-center text-white"
        >
          <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mb-6 border border-white/10">
            <FolderPlus className="w-10 h-10 text-stone-300" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2 font-serif">{t('projects.emptyTitle')}</h3>
          <p className="text-stone-300 max-w-xs mx-auto">{t('projects.emptyDesc')}</p>
        </motion.div>
      ) : (
        <div className="space-y-6">
          {/* Filtering Section */}
          <div className="flex flex-col gap-3 relative z-10 bg-white/[0.01] border border-white/5 p-4 rounded-2xl sm:rounded-3xl backdrop-blur-sm text-start">
            <div className="flex items-center gap-2 text-stone-300 text-xs sm:text-sm font-bold">
              <Tag className="w-4 h-4 text-emerald-400" />
              <span>{t('projects.filterLabel')}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {filterTags.map((tag) => {
                const count = tag === 'all' 
                  ? projects.length 
                  : projects.filter(p => p.tags?.includes(tag)).length;
                
                const isActive = selectedTag === tag;
                
                // Only render tags that exist, or are default presets (to show as options)
                if (tag !== 'all' && count === 0 && !defaultPresets.includes(tag)) return null;

                return (
                  <button
                    key={tag}
                    onClick={() => setSelectedTag(tag)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                      isActive
                        ? 'bg-emerald-500 text-stone-900 font-bold shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                        : 'bg-white/5 border border-white/5 text-stone-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>{getLocalizedTag(tag)}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                      isActive ? 'bg-stone-900/20 text-stone-900' : 'bg-white/5 text-stone-400'
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="py-16 text-center bg-white/[0.01] border border-white/5 rounded-[2rem] flex flex-col items-center justify-center relative z-10 text-start">
              <Tag className="w-12 h-12 text-stone-500 mb-3" />
              <h3 className="text-lg font-bold text-white mb-1">{t('projects.emptyFilterTitle')}</h3>
              <p className="text-stone-300 text-sm mb-4">{t('projects.emptyFilterDesc').replace('{selectedTag}', getLocalizedTag(selectedTag))}</p>
              <button
                onClick={() => setSelectedTag('all')}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-stone-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                {t('projects.showAllButton')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr relative z-10 text-start">
              <AnimatePresence mode="popLayout">
                {filteredProjects.map((project: any, index: number) => (
                  <motion.div
                    key={project.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ 
                      opacity: 1, 
                      scale: 1, 
                      y: 0,
                      transition: { delay: index * 0.05 }
                    }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                  >
                    <Link to={`/projects/${project.id}`} className="block h-full">
                      <motion.div
                        whileHover={{ 
                          y: -8, 
                          scale: 1.02,
                          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' 
                        }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        className="bg-white/[0.03] backdrop-blur-md p-4 sm:p-7 rounded-xl sm:rounded-[2rem] shadow-lg border border-white/5 hover:border-emerald-500/40 transition-colors group h-full flex flex-col relative overflow-hidden text-white"
                      >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 transition-all group-hover:bg-primary/5"></div>
                        
                        <div className="flex justify-between items-start mb-6 relative z-10">
                          <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center text-primary group-hover:bg-primary/20 transition-colors border border-primary/20">
                            <FileAudio className="w-6 h-6 text-emerald-300" />
                          </div>
                          <div className="p-2 opacity-0 group-hover:opacity-100 transition-all bg-white/5 text-stone-300 rounded-xl translate-x-2 group-hover:translate-x-0 border border-white/10">
                            {language === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </div>
                        </div>
                        
                        <h3 className="text-xl font-bold text-white mb-2 font-serif relative z-10 line-clamp-1">{project.title}</h3>
                        <p className="text-sm text-stone-300 mb-3 relative z-10 flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                          <span>{project.lessonsCount || 0} {t('projects.lessonCountLabel')}</span>
                        </p>

                        {/* Project tags list */}
                        <div className="flex flex-wrap gap-1.5 mb-5 relative z-10" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                          {project.tags && project.tags.map((tag: string) => (
                            <span key={tag} className="px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/20 text-emerald-300 rounded-full text-[10px] font-extrabold flex items-center gap-1 animate-fade-in">
                              {getLocalizedTag(tag)}
                              <button
                                onClick={() => handleToggleTag(project.id, project.tags, tag)}
                                className="hover:text-red-400 ml-1 font-normal transition-colors text-xs"
                                title={t('projects.removeTagTooltip')}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <button 
                            onClick={() => {
                              setEditingTagsProjectId(editingTagsProjectId === project.id ? null : project.id);
                            }}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 transition-colors ${
                              editingTagsProjectId === project.id
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-white/5 hover:bg-white/10 border border-white/5 text-stone-300 hover:text-white'
                            }`}
                          >
                            <Tag className="w-2.5 h-2.5 text-amber-400" />
                            {project.tags?.length ? t('projects.editTagButton') : t('projects.tagButton')}
                          </button>
                        </div>

                        {/* Inline Tag Manager Dropdown */}
                        <AnimatePresence>
                          {editingTagsProjectId === project.id && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="bg-black/40 border border-white/10 rounded-2xl p-3 space-y-3 relative z-20 mb-5 overflow-hidden"
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
                            >
                              <div className="flex items-center justify-between text-[11px] font-black text-emerald-300 uppercase">
                                 <span>{t('projects.selectTagLabel')}</span>
                                 <button onClick={() => setEditingTagsProjectId(null)} className="text-stone-400 hover:text-white">
                                   <X className="w-3.5 h-3.5" />
                                 </button>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                 {defaultPresets.map((preset) => {
                                    const isTagged = project.tags?.includes(preset);
                                    return (
                                       <button
                                         key={preset}
                                         type="button"
                                         onClick={() => handleToggleTag(project.id, project.tags, preset)}
                                         className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                           isTagged 
                                             ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-extrabold' 
                                             : 'bg-white/5 text-stone-300 border border-white/5 hover:bg-white/10 hover:text-white font-medium'
                                         }`}
                                       >
                                         {getLocalizedTag(preset)}
                                         {isTagged && <Check className="w-2.5 h-2.5 text-emerald-300" />}
                                       </button>
                                    );
                                 })}
                              </div>
                              <div className="flex gap-1.5">
                                 <input
                                   type="text"
                                   placeholder={t('projects.customTagPlaceholder')}
                                   className="bg-black/30 border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white placeholder-stone-500 focus:outline-none focus:border-emerald-500/50 flex-1"
                                   onKeyDown={(e) => {
                                     if (e.key === 'Enter') {
                                       e.preventDefault();
                                       e.stopPropagation();
                                       const value = (e.currentTarget as HTMLInputElement).value.trim();
                                       if (value) {
                                         handleToggleTag(project.id, project.tags, value, true);
                                         (e.currentTarget as HTMLInputElement).value = '';
                                       }
                                     }
                                   }}
                                 />
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                        
                        <div className="mt-auto pt-6 border-t border-white/10 flex items-center justify-between text-[11px] text-stone-300 font-bold uppercase tracking-normal relative z-10 font-sans">
                          <span>{t('projects.updatedAtLabel')}</span>
                          <span className="text-white">
                            {project.updatedAt?.toDate() ? new Date(project.updatedAt.toDate()).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US') : t('projects.now')}
                          </span>
                        </div>
                      </motion.div>
                    </Link>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
