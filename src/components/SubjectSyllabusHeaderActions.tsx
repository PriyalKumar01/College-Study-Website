// Component: compact optional Syllabus View/Download control rendered inside an opened subject's header
import { useState } from 'react';
import { FileText, Download, Eye, Trash2, ChevronDown } from 'lucide-react';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { deleteNoteCompletely } from '@/lib/noteDeletion';
import { useToast } from '@/hooks/use-toast';
import { getSyllabiForSubject, SyllabusSubjectLike } from '@/lib/subjectSyllabus';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface SubjectSyllabusHeaderActionsProps {
  subject: SyllabusSubjectLike | null | undefined;
  syllabi: any[] | undefined;
  category?: string;
  isOwner?: boolean;
  onRefresh?: () => void;
  /** Visual variant matching dark slate headers (default) or inverted foreground headers */
  tone?: 'dark' | 'adaptive';
}

export const SubjectSyllabusHeaderActions = ({
  subject,
  syllabi,
  category,
  isOwner = false,
  onRefresh,
  tone = 'adaptive',
}: SubjectSyllabusHeaderActionsProps) => {
  const { toast } = useToast();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const matched = getSyllabiForSubject(syllabi, subject, category);
  if (matched.length === 0) {
    // Strictly optional: keep subject header unchanged when no subject-specific syllabus is uploaded
    return null;
  }

  const latest = matched[0];
  const latestTitle = latest.title || `${subject?.name || 'Subject'} Syllabus`;
  const latestUrl = latest.file_url;

  const handleDelete = async (item: any) => {
    if (!isOwner || !item?.id) return;
    if (!window.confirm('Delete this subject syllabus PDF?')) return;
    setDeletingId(item.id);
    try {
      await deleteNoteCompletely({
        id: item.id,
        fileUrl: item.file_url,
        fileName: item.file_name,
      });
      toast({ title: 'Syllabus deleted', description: 'Removed from this subject.' });
      onRefresh?.();
    } catch (err: any) {
      toast({
        title: 'Delete failed',
        description: err?.message || 'Could not delete syllabus.',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const containerCls =
    tone === 'dark'
      ? 'bg-slate-800/90 border-slate-700 text-slate-100'
      : 'bg-background/10 dark:bg-slate-900 border-current/20 text-current';

  const secondaryBtnCls =
    tone === 'dark'
      ? 'hover:bg-slate-700 text-slate-100 border-slate-700'
      : 'hover:bg-background/20 dark:hover:bg-slate-800 border-current/20';

  const primaryBtnCls =
    tone === 'dark'
      ? 'bg-white text-slate-950 hover:bg-slate-200'
      : 'bg-background text-foreground dark:bg-slate-100 dark:text-slate-950 hover:opacity-90';

  return (
    <div
      className={`inline-flex items-center gap-1 p-1 rounded-lg border shrink-0 ${containerCls}`}
      aria-label="Subject syllabus actions"
    >
      <div className="inline-flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider opacity-90">
        <FileText className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline">Syllabus</span>
      </div>

      <button
        type="button"
        onClick={() => viewInBrowser(latestUrl, latestTitle)}
        className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${secondaryBtnCls}`}
        title={`View ${latestTitle}`}
      >
        <Eye className="h-3.5 w-3.5" />
        <span>View</span>
      </button>

      <button
        type="button"
        onClick={() => smartDownload(latestUrl, `${latestTitle}.pdf`)}
        className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${primaryBtnCls}`}
        title={`Download ${latestTitle}`}
      >
        <Download className="h-3.5 w-3.5" />
        <span>Download</span>
      </button>

      {matched.length > 1 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={`inline-flex items-center gap-0.5 h-7 px-2 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${secondaryBtnCls}`}
              title="More syllabus files for this subject"
            >
              <span>+{matched.length - 1}</span>
              <ChevronDown className="h-3 w-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            {matched.map((item) => {
              const title = item.title || `${subject?.name || 'Subject'} Syllabus`;
              return (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={(e) => e.preventDefault()}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <button
                    type="button"
                    onClick={() => viewInBrowser(item.file_url, title)}
                    className="text-left text-xs font-medium truncate flex-1 hover:underline cursor-pointer"
                  >
                    {title}
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => smartDownload(item.file_url, `${title}.pdf`)}
                      className="p-1 rounded hover:bg-muted text-foreground cursor-pointer"
                      title="Download"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {isOwner && item.id && (
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item)}
                        className="p-1 rounded hover:bg-red-500/10 text-red-500 cursor-pointer"
                        title="Delete syllabus"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {isOwner && matched.length === 1 && latest.id && (
        <button
          type="button"
          disabled={deletingId === latest.id}
          onClick={() => handleDelete(latest)}
          className="inline-flex items-center justify-center h-7 w-7 rounded-md text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer"
          title="Delete subject syllabus"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

export default SubjectSyllabusHeaderActions;
