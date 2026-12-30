// Admin: contributor uploaded study material verification status monitor
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { FileText, BookOpen } from 'lucide-react';

interface Material {
  id: string;
  title: string;
  subject: string;
  semester: string;
  year: string | null;
  material_type: string;
  status: string;
  file_url: string;
  file_name: string;
  description: string | null;
  uploaded_at: string | null;
}

const statusConfig: Record<string, { label: string; rowClass: string; badgeClass: string }> = {
  approved: {
    label: 'Accepted',
    rowClass: 'bg-emerald-500/[0.08] border-emerald-500/25 dark:bg-emerald-500/[0.10] dark:border-emerald-500/30',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  rejected: {
    label: 'Rejected',
    rowClass: 'bg-rose-500/[0.08] border-rose-500/25 dark:bg-rose-500/[0.10] dark:border-rose-500/30',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  pending: {
    label: 'Pending',
    rowClass: 'bg-amber-500/[0.07] border-amber-500/25 dark:bg-amber-500/[0.10] dark:border-amber-500/30',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
};

interface MySubmissionsProps {
  refreshTrigger?: number;
}

const MySubmissions = ({ refreshTrigger }: MySubmissionsProps) => {
  const { user } = useAuth();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSubmissions = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('notes')
        .select('*')
        .or(`uploaded_by.eq.${user.id},user_email.ilike.${user.email?.toLowerCase().trim()}`)
        .order('uploaded_at', { ascending: false });

      if (error) throw error;
      setMaterials((data || []).filter((m: any) => m.material_type !== 'subject_placeholder' && m.material_type !== 'subject_deleted' && m.material_type !== 'subject_renamed' && m.material_type !== 'static_note_deleted' && m.material_type !== 'static_syllabus_deleted'));
    } catch (err) {
      console.error('Error fetching submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
    const handleNotesUpdate = () => fetchSubmissions();
    window.addEventListener('studyhub_notes_updated', handleNotesUpdate);
    return () => window.removeEventListener('studyhub_notes_updated', handleNotesUpdate);
  }, [user, refreshTrigger]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (materials.length === 0) {
    return (
      <div className="border border-border bg-card rounded-lg text-center py-10 px-4">
        <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-2.5" />
        <h3 className="text-base font-semibold">No submissions yet</h3>
      </div>
    );
  }

  return (
    <div className="border border-border bg-card shadow-sm rounded-lg p-3.5 sm:p-5 space-y-3">
      <div className="border-b border-border pb-2.5 flex justify-between items-center gap-2">
        <h2 className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary shrink-0" />
          My Submissions
        </h2>
        <span className="border border-primary/30 text-primary bg-primary/5 font-bold text-[11px] px-2.5 py-0.5 rounded-md">
          {materials.length} Total
        </span>
      </div>

      <div className="space-y-1.5 select-none pointer-events-none">
        {materials.map((item) => {
          const status = statusConfig[item.status] || statusConfig.pending;
          const dateStr = item.uploaded_at
            ? new Date(item.uploaded_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: '2-digit',
              })
            : null;
          const typeLabel = item.material_type === 'pyqs'
            ? 'PYQ'
            : item.material_type === 'assignments'
              ? 'Assignment'
              : item.material_type === 'book'
                ? 'Book'
                : item.material_type === 'syllabus'
                  ? 'Syllabus'
                  : item.material_type === 'instructions'
                    ? 'Instructions'
                    : item.material_type === 'practical_file'
                      ? 'Lab File'
                      : item.material_type === 'playlist'
                        ? 'Playlist'
                        : 'Notes';

          return (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-md border text-xs ${status.rowClass}`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="shrink-0 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-background/70 border border-border/60 text-foreground">
                  {typeLabel}
                </span>
                <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-2">
                  <span className="font-semibold text-foreground truncate text-xs">
                    {item.title}
                  </span>
                  <span className="text-[11px] text-muted-foreground truncate">
                    {item.subject} · {item.semester}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {dateStr && (
                  <span className="hidden sm:inline text-[10px] text-muted-foreground tabular-nums">
                    {dateStr}
                  </span>
                )}
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${status.badgeClass}`}>
                  {status.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MySubmissions;
