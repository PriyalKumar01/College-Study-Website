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
      setMaterials(data || []);
    } catch (err) {
      console.error('Error fetching submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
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
                : 'Notes';

          return (
            <div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="feature-card h-full">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <Badge variant="outline" className="capitalize">
                      {item.material_type === 'pyqs' ? '📄 PYQs' : '📝 Notes'}
                    </Badge>
                    <Badge className={status.className}>
                      {status.label}
                    </Badge>
                  </div>
                  <CardTitle className="text-base mt-2">{item.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {item.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">{item.description}</p>
                  )}
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <FileText className="h-3 w-3" /> {item.subject}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Sem {item.semester}
                    </span>
                    {item.year && (
                      <span className="flex items-center gap-1">
                        📅 {item.year} Year
                      </span>
                    )}
                  </div>
                  {item.uploaded_at && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      {new Date(item.uploaded_at).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'short', year: 'numeric'
                      })}
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => window.open(item.file_url, '_blank')}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    Preview PDF
                  </Button>

                  {item.status === 'rejected' && (
                    <div className="flex items-start gap-2 p-2 rounded bg-red-50 dark:bg-red-900/10 text-xs">
                      <AlertCircle className="h-3 w-3 text-red-500 mt-0.5" />
                      <span className="text-red-600 dark:text-red-400">
                        This submission was rejected. You may upload a revised version.
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default MySubmissions;
// Reviewed: academic catalog & interface consistency check (v2.0.5)
// Reviewed: academic catalog & interface consistency check (v2.1.280)
