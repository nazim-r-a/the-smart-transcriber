import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FileText, Trash2, Clock, Edit3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useLanguage } from '../lib/i18n';
import { toast } from 'sonner';

export default function DraftsPage({ user }: { user: any }) {
  const { t, language } = useLanguage();
  const [drafts, setDrafts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'transcription' | 'correction'>('all');

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const path = `users/${user.uid}/drafts`;
    const colRef = collection(db, 'users', user.uid, 'drafts');

    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const draftsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      draftsData.sort((a: any, b: any) => {
        const getT = (x: any) => x?.updatedAt?.toMillis ? x.updatedAt.toMillis() : (x?.createdAt?.toMillis ? x.createdAt.toMillis() : 0);
        return getT(b) - getT(a);
      });
      setDrafts(draftsData);
      setIsLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'drafts', id));
      toast.success(t('drafts.delete.success'));
      setDeleteConfirmId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/drafts/${id}`);
      toast.error(t('drafts.delete.error'));
    }
  };

  const filteredDrafts = drafts.filter(draft => {
    const matchesSearch = draft.title?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          draft.content?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || draft.type === filterType;
    return matchesSearch && matchesFilter;
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64 text-white">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-white pb-20 relative" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <header className="mb-8 relative z-10">
        <h1 className="text-3xl font-black text-white font-serif mb-2">{t('drafts.title')}</h1>
        <p className="text-stone-300">{t('drafts.desc')}</p>
      </header>

      {drafts.length === 0 ? (
        <div className="text-center py-16 bg-white/[0.02] backdrop-blur-md rounded-[2.5rem] border border-white/10 text-white relative z-10">
          <FileText className="w-16 h-16 text-stone-400 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2 font-serif">{t('drafts.empty.title')}</h3>
          <p className="text-stone-300">{t('drafts.empty.desc')}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 relative z-10">
          <AnimatePresence>
            {filteredDrafts.map((draft) => (
              <motion.div
                key={draft.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white/[0.03] backdrop-blur-md p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-white/5 shadow-sm hover:border-emerald-500/40 hover:shadow-lg transition-all relative group flex flex-col"
              >
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2 text-xs text-stone-300">
                    <Clock className="w-4 h-4 text-emerald-400" />
                    <span>{draft.updatedAt?.toDate().toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US')}</span>
                  </div>
                  <button
                    onClick={() => setDeleteConfirmId(draft.id)}
                    className="text-stone-400 hover:text-red-400 transition-colors p-1 bg-transparent border-none cursor-pointer"
                    title={t('drafts.deleteBtn')}
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                
                <h3 className="font-extrabold text-white mb-2 line-clamp-1 font-serif text-lg text-start">
                  {draft.title || t('drafts.untitled')}
                </h3>
                
                <p className="text-stone-300 text-sm line-clamp-3 mb-4 h-16 leading-relaxed text-start">
                  {draft.content}
                </p>
                
                <div className="flex justify-between items-center pt-4 border-t border-white/10 mt-auto">
                  <span className="text-xs font-semibold px-2.5 py-1 bg-white/5 text-stone-200 rounded-md border border-white/5">
                    {draft.type === 'correction' ? t('drafts.type.correction') : t('drafts.type.transcription')}
                  </span>
                  
                  <Link 
                    to={`/${draft.type === 'correction' ? 'correct' : 'transcribe'}`}
                    state={{ reuseText: draft.content, draftId: draft.id, title: draft.title }}
                    className="flex items-center gap-1 text-sm text-[#10B981] hover:text-[#34D399] font-bold font-sans"
                  >
                    <Edit3 className="w-4 h-4" />
                    {t('drafts.continue')}
                  </Link>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#042421]/95 backdrop-blur-xl border border-white/10 rounded-3xl p-6 max-w-sm w-full shadow-2xl text-white text-start"
              dir={language === 'ar' ? 'rtl' : 'ltr'}
            >
              <h3 className="font-extrabold text-lg text-white mb-2 font-serif">{t('drafts.confirmDelete.title')}</h3>
              <p className="text-stone-300 text-sm mb-6">{t('drafts.confirmDelete.desc')}</p>
              
              <div className="flex gap-3">
                <button 
                  type="button"
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 px-4 py-3 bg-white/5 text-stone-200 border border-white/10 font-bold rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {t('profile.cancel')}
                </button>
                <button 
                  type="button"
                  onClick={() => handleDelete(deleteConfirmId)}
                  className="flex-1 px-4 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-500 transition-colors border border-white/10 cursor-pointer"
                >
                  {t('drafts.deleteBtn')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
