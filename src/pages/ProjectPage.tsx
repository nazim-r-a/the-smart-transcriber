import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, orderBy, onSnapshot, deleteDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, UploadCloud, Edit3, Merge, Trash2, Clock, CheckCircle2, ChevronRight, FileText, ArrowUp, ArrowDown, Edit2, ShieldAlert, Tag, X, Check } from 'lucide-react';
import { toast } from 'sonner';
import ExportModal from '../components/ExportModal';

export default function ProjectPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  
  const [project, setProject] = useState<any>(null);
  const [lessons, setLessons] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  
  const [showExportModal, setShowExportModal] = useState(false);
  const [mergedText, setMergedText] = useState('');

  useEffect(() => {
    if (!auth.currentUser || !id) return;
    
    // Fetch Project
    const fetchProject = async () => {
      try {
        const docRef = doc(db, `users/${auth.currentUser?.uid}/projects/${id}`);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProject({ id: docSnap.id, ...docSnap.data() });
        } else {
          toast.error("المشروع غير موجود");
          navigate('/');
        }
      } catch (e) {
        handleFirestoreError(e, OperationType.GET, `users/${auth.currentUser?.uid}/projects/${id}`);
      }
    };
    
    fetchProject();

    // Fetch Lessons
    const q = query(
      collection(db, `users/${auth.currentUser.uid}/projects/${id}/lessons`)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      let fetchedLessons = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      fetchedLessons.sort((a, b) => {
        const orderA = a.order !== undefined ? a.order : (a.createdAt?.toMillis() || Number.MAX_SAFE_INTEGER);
        const orderB = b.order !== undefined ? b.order : (b.createdAt?.toMillis() || Number.MAX_SAFE_INTEGER);
        return orderA - orderB;
      });
      setLessons(fetchedLessons);
      setIsLoading(false);
    }, (error) => {
      setIsLoading(false);
      handleFirestoreError(error, OperationType.LIST, `users/${auth.currentUser?.uid}/projects/${id}/lessons`);
    });

    return () => unsubscribe();
  }, [id, navigate]);

  const handleDeleteLesson = async (lessonId: string) => {
    if (!auth.currentUser || !id) return;
    try {
      await deleteDoc(doc(db, `users/${auth.currentUser.uid}/projects/${id}/lessons/${lessonId}`));
      toast.success("تم حذف الدرس");
      setDeleteConfirmId(null);
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `users/${auth.currentUser.uid}/projects/${id}/lessons/${lessonId}`);
    }
  };

  const handleMoveLesson = async (index: number, direction: 'up' | 'down') => {
    if (!auth.currentUser || !id) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === lessons.length - 1) return;

    const newIndex = direction === 'up' ? index - 1 : index + 1;
    const currentLesson = lessons[index];
    const targetLesson = lessons[newIndex];

    try {
      // Basic swap of order property. If it doesn't exist, we assign array indexes
      // To ensure a full consistent ordering, let's update everything that needs it
      const currentOrder = currentLesson.order !== undefined ? currentLesson.order : index;
      const targetOrder = targetLesson.order !== undefined ? targetLesson.order : newIndex;

      let nextCurrentOrder = targetOrder;
      let nextTargetOrder = currentOrder;

      // if they are magically the same, force them
      if (nextCurrentOrder === nextTargetOrder) {
        nextCurrentOrder = newIndex;
        nextTargetOrder = index;
      }

      await updateDoc(doc(db, `users/${auth.currentUser.uid}/projects/${id}/lessons/${currentLesson.id}`), { order: nextCurrentOrder });
      await updateDoc(doc(db, `users/${auth.currentUser.uid}/projects/${id}/lessons/${targetLesson.id}`), { order: nextTargetOrder });
      toast.success("تم إعادة الترتيب");
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}/projects/${id}/lessons`);
    }
  };

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [showDeleteProjectModal, setShowDeleteProjectModal] = useState(false);
  const [isEditingTags, setIsEditingTags] = useState(false);

  const handleToggleProjectPageTag = async (tag: string, forceAdd = false) => {
    if (!auth.currentUser || !id || !project) return;
    const tagsArray = project.tags || [];
    let newTags = [...tagsArray];
    if (newTags.includes(tag)) {
      if (forceAdd) return;
      newTags = newTags.filter(t => t !== tag);
    } else {
      newTags.push(tag);
    }
    
    try {
      const docRef = doc(db, `users/${auth.currentUser.uid}/projects/${id}`);
      await updateDoc(docRef, { tags: newTags });
      setProject({ ...project, tags: newTags });
      toast.success("تم تحديث وسوم المشروع");
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}/projects/${id}`);
    }
  };

  const handleRenameProject = async () => {
    if (!auth.currentUser || !id || !newTitle.trim() || newTitle === project.title) {
      setIsEditingTitle(false);
      return;
    }
    try {
      await updateDoc(doc(db, `users/${auth.currentUser.uid}/projects/${id}`), { title: newTitle.trim() });
      setProject({ ...project, title: newTitle.trim() });
      toast.success("تم تغيير اسم المشروع");
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}/projects/${id}`);
    } finally {
      setIsEditingTitle(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!auth.currentUser || !id) return;
    try {
      await deleteDoc(doc(db, `users/${auth.currentUser.uid}/projects/${id}`));
      toast.success("تم حذف المشروع");
      navigate('/');
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `users/${auth.currentUser.uid}/projects/${id}`);
    }
  };

  const handleMergeAndExport = () => {
    if (lessons.length === 0) {
      toast.error("لا توجد دروس مفرغة للدمج");
      return;
    }
    
    // Simply concatenate the transcribed texts with headers
    let combined = "";
    lessons.forEach((lesson, index) => {
      if (lesson.transcription) {
        combined += `# الدرس ${index + 1}: ${lesson.title}\n\n`;
        combined += lesson.transcription + "\n\n";
        combined += "---\n\n";
      }
    });
    
    if (!combined.trim()) {
      toast.error("لم يتم تفريغ أي درس حتى الآن");
      return;
    }
    
    setMergedText(combined);
    setShowExportModal(true);
  };

  if (isLoading || !project) {
    return <div className="animate-pulse flex space-x-4"><div className="flex-1 space-y-6 py-1"><div className="h-8 bg-slate-200 rounded w-1/4"></div><div className="space-y-3"><div className="grid grid-cols-3 gap-4"><div className="h-24 bg-slate-200 rounded col-span-2"></div><div className="h-24 bg-slate-200 rounded col-span-1"></div></div><div className="h-24 bg-slate-200 rounded"></div></div></div></div>;
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-sm border border-stone-100">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/')} className="p-2 hover:bg-stone-100 rounded-full transition-colors">
            <ChevronRight className="w-6 h-6 text-stone-600" />
          </button>
          <div className="flex-1">
            {isEditingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="text-3xl font-bold font-serif text-stone-900 bg-stone-50 border border-stone-200 rounded-lg px-2 py-1 outline-none focus:border-primary flex-1 max-w-sm"
                  autoFocus
                />
                <button onClick={handleRenameProject} className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-bold">حفظ</button>
                <button onClick={() => setIsEditingTitle(false)} className="px-4 py-2 bg-stone-100 text-stone-600 rounded-lg text-sm font-bold">إلغاء</button>
              </div>
            ) : (
              <div className="flex items-center gap-3 group/title">
                <h1 className="text-3xl font-bold font-serif text-stone-900">{project.title}</h1>
                <button 
                  onClick={() => { setNewTitle(project.title); setIsEditingTitle(true); }}
                  className="opacity-0 group-hover/title:opacity-100 p-1.5 text-stone-400 hover:text-primary transition-all rounded-md hover:bg-primary/5"
                  title="تعديل اسم المشروع"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setShowDeleteProjectModal(true)}
                  className="opacity-0 group-hover/title:opacity-100 p-1.5 text-stone-400 hover:text-red-500 transition-all rounded-md hover:bg-red-50"
                  title="حذف المشروع"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
            <p className="text-stone-500 mt-1">مشروع تفريغ الدروس وتجميعها</p>
            
            {/* Project Tags */}
            <div className="flex flex-wrap items-center gap-1.5 mt-3 relative z-20">
              {project.tags && project.tags.map((tag: string) => (
                <span key={tag} className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full text-[11px] font-bold flex items-center gap-1">
                  {tag}
                  <button
                    onClick={() => handleToggleProjectPageTag(tag)}
                    className="hover:text-red-600 transition-colors text-xs font-semibold"
                    title="إزالة الوسم"
                  >
                    ×
                  </button>
                </span>
              ))}
              <div className="relative">
                <button
                  onClick={() => setIsEditingTags(!isEditingTags)}
                  className={`px-2.5 py-0.5 border rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors ${
                    isEditingTags
                      ? 'bg-amber-50 text-amber-700 border-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.2)]'
                      : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-600 hover:text-stone-900 shadow-sm'
                  }`}
                >
                  <Tag className="w-3 h-3 text-amber-500" />
                  {project.tags?.length ? 'تعديل الوسوم' : 'إضافة وسم +'}
                </button>
                {isEditingTags && (
                  <div className="absolute right-0 top-full mt-2 z-35 bg-white border border-stone-200 rounded-2xl p-3.5 shadow-xl w-60 space-y-3 font-sans">
                    <div className="flex items-center justify-between text-[11px] font-bold text-stone-700">
                      <span>تصنيف المشروع</span>
                      <button onClick={() => setIsEditingTags(false)} className="text-stone-400 hover:text-stone-900 p-0.5 rounded">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {['فقه', 'تفسير', 'أدعية', 'حديث', 'سيرة', 'عقيدة'].map((preset) => {
                        const isTagged = project.tags?.includes(preset);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleToggleProjectPageTag(preset)}
                            className={`px-2 py-1 rounded-xl text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                              isTagged 
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-350 font-extrabold shadow-sm' 
                                : 'bg-stone-50 text-stone-600 border border-stone-200 hover:bg-stone-100 font-medium'
                            }`}
                          >
                            {preset}
                            {isTagged && <Check className="w-3 h-3 text-emerald-600" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="وسم مخصص..."
                        className="bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1 text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-emerald-500 flex-1"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const value = (e.currentTarget as HTMLInputElement).value.trim();
                            if (value) {
                              handleToggleProjectPageTag(value, true);
                              (e.currentTarget as HTMLInputElement).value = '';
                            }
                          }
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 sm:gap-3 w-full md:w-auto">
          <button
            onClick={handleMergeAndExport}
            className="flex-1 md:flex-none min-w-[85px] sm:min-w-0 flex items-center justify-center gap-1 sm:gap-2 px-2.5 py-2 sm:px-6 sm:py-2.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 rounded-xl font-bold transition-all text-xs sm:text-sm whitespace-nowrap"
          >
            <Merge className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>دمج وتصدير</span>
          </button>
          <button
            onClick={() => navigate('/transcribe', { state: { projectId: id } })}
            className="flex-1 md:flex-none min-w-[85px] sm:min-w-0 flex items-center justify-center gap-1 sm:gap-2 px-2.5 py-2 sm:px-6 sm:py-2.5 bg-primary text-white hover:bg-primary/90 rounded-xl font-bold transition-all shadow-sm text-xs sm:text-sm whitespace-nowrap"
          >
            <Mic className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>تفريغ جديد</span>
          </button>
          <button
            onClick={() => navigate('/correct', { state: { projectId: id } })}
            className="flex-1 md:flex-none min-w-[85px] sm:min-w-0 flex items-center justify-center gap-1 sm:gap-2 px-2.5 py-2 sm:px-6 sm:py-2.5 bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl font-bold transition-all shadow-sm text-xs sm:text-sm whitespace-nowrap"
          >
            <Edit3 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span>تصحيح جديد</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 justify-center items-center flex flex-col rounded-2xl border border-stone-100 shadow-sm">
          <FileText className="w-6 h-6 text-stone-400 mb-2" />
          <span className="text-2xl font-bold text-stone-800">{lessons.length}</span>
          <span className="text-xs text-stone-500 font-bold">إجمالي الدروس</span>
        </div>
        {/* We can add more stats later */}
      </div>

      {/* Lessons List */}
      <div className="pb-16">
        <h2 className="text-xl font-bold font-serif mb-4 text-stone-800">محتوى المشروع</h2>
        {lessons.length === 0 ? (
          <div className="text-center py-10 sm:py-16 px-4 bg-stone-50 rounded-3xl border border-stone-200 border-dashed">
            <UploadCloud className="w-10 h-10 sm:w-12 sm:h-12 text-stone-300 mx-auto mb-4" />
            <h3 className="text-base sm:text-lg font-bold text-stone-600">هذا المشروع فارغ الآن</h3>
            <p className="text-xs sm:text-sm text-stone-400 mt-2 mb-6">ابدأ برفع الدروس وتفريغها ليتم جمعها هنا.</p>
            <button
               onClick={() => navigate('/transcribe', { state: { projectId: id } })}
               className="px-5 py-2 text-xs sm:text-sm sm:px-6 sm:py-2 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition-all cursor-pointer"
            >
              إضافة درس جديد
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {lessons.map((lesson, idx) => (
              <motion.div
                key={lesson.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-4 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-stone-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 font-bold">
                    {idx + 1}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-stone-900">{lesson.title}</h3>
                    <div className="flex items-center gap-3 mt-1 text-sm text-stone-500">
                      <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {lesson.duration || 'غير محدد'}</span>
                      {lesson.status === 'completed' ? (
                        <span className="flex items-center gap-1 text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" /> مفرغ</span>
                      ) : (
                        <span className="flex items-center gap-1 text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-full"><Clock className="w-3 h-3" /> قيد العمل</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-auto opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                  <div className="flex flex-col border-l border-stone-200 pl-2 mr-2">
                    <button 
                      onClick={() => handleMoveLesson(idx, 'up')}
                      disabled={idx === 0}
                      className="p-1 text-stone-400 hover:text-primary hover:bg-stone-100 rounded transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                      title="تحريك لأعلى"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => handleMoveLesson(idx, 'down')}
                      disabled={idx === lessons.length - 1}
                      className="p-1 text-stone-400 hover:text-primary hover:bg-stone-100 rounded transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                      title="تحريك لأسفل"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                  <button 
                    onClick={() => navigate('/correct', { state: { text: lesson.transcription, title: lesson.title, lessonId: lesson.id, projectId: id } })}
                    className="p-2 text-stone-500 hover:text-primary hover:bg-primary/10 rounded-xl transition-all"
                    title="تعديل وتصحيح"
                  >
                    <Edit3 className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={() => setDeleteConfirmId(lesson.id)}
                    className="p-2 text-stone-500 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                    title="حذف الدرس"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {showExportModal && (
        <ExportModal 
          text={mergedText} 
          originalText="" 
          onClose={() => setShowExportModal(false)} 
        />
      )}

      {/* Delete Project Confirmation Modal */}
      <AnimatePresence>
        {showDeleteProjectModal && (
          <div className="fixed inset-0 z-[200] bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl"
            >
              <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-stone-800 mb-2">حذف المشروع بالكامل؟</h3>
              <p className="text-stone-500 text-sm mb-6">هل أنت متأكد من حذف مشروع "{project.title}"؟ سيتم حذف جميع الدروس داخله نهائياً ولا يمكن التراجع.</p>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowDeleteProjectModal(false)}
                  className="flex-1 px-4 py-3 bg-stone-100 text-stone-700 font-bold rounded-xl hover:bg-stone-200 transition-colors"
                >
                  إلغاء
                </button>
                <button 
                  onClick={handleDeleteProject}
                  className="flex-1 px-4 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors"
                >
                  حذف المشروع
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Lesson Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[200] bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl"
            >
              <h3 className="font-bold text-lg text-stone-800 mb-2">هل أنت متأكد من حذف هذا الدرس؟</h3>
              <p className="text-stone-500 text-sm mb-6">هذا الإجراء لا يمكن التراجع عنه.</p>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 px-4 py-3 bg-stone-100 text-stone-700 font-bold rounded-xl hover:bg-stone-200 transition-colors"
                >
                  إلغاء
                </button>
                <button 
                  onClick={() => handleDeleteLesson(deleteConfirmId)}
                  className="flex-1 px-4 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors"
                >
                  حذف
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
