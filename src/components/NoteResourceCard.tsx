import React from 'react';
import { Download, Eye, Trash2 } from 'lucide-react';
import { PdfCardBadge } from '@/components/PdfCardBadge';
import { RecommendationBadge } from '@/components/RecommendationBadge';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';

export interface UnifiedCardNote {
  id?: string;
  title: string;
  url: string;
  isCommunity?: boolean;
  recommended?: boolean;
  fileName?: string;
  uploadedBy?: string;
  userName?: string;
  materialType?: string;
  material_type?: string;
  branchSemester?: string;
}

export interface NoteResourceCardProps {
  note: UnifiedCardNote;
  isOwner: boolean;
  onDeleteCommunity?: (note: UnifiedCardNote) => void;
  onDeleteStatic?: (note: UnifiedCardNote) => void;
  formatTitle?: (title: string) => string;
  defaultTypeLabel?: string;
}

function resolveTypeLabel(note: UnifiedCardNote, fallback = 'Notes'): string {
  const mt = String(note.materialType ?? note.material_type ?? '').trim().toLowerCase();
  if (mt === 'pyqs' || mt === 'pyq') return 'PYQ';
  if (mt === 'assignments' || mt === 'assignment') return 'Assignment';
  if (mt === 'book') return 'Book';
  if (mt === 'practical_file' || mt === 'lab') return 'Lab File';
  if (mt === 'notes') return 'Notes';

  const t = (note.title || '').toLowerCase();
  if (/\bpyq\b|previous year/.test(t)) return 'PYQ';
  if (/\bassignment\b/.test(t)) return 'Assignment';
  if (/\bbook\b/.test(t)) return 'Book';
  if (/\blab file\b|\bpractical\b|\blab experiment\b/.test(t)) return 'Lab File';
  return fallback;
}

export const NoteResourceCard: React.FC<NoteResourceCardProps> = ({
  note,
  isOwner,
  onDeleteCommunity,
  onDeleteStatic,
  formatTitle,
  defaultTypeLabel = 'Notes',
}) => {
  const canDelete = isOwner && Boolean(note.isCommunity ? onDeleteCommunity : onDeleteStatic);
  const displayTitle = formatTitle ? formatTitle(note.title) : note.title;
  const typeLabel = resolveTypeLabel(note, defaultTypeLabel);
  const isDisabled = !note.url || note.url === '#';
  const uploaderLabel = note.userName || (note.isCommunity ? 'Community' : 'College Study');

  const handleDelete = () => {
    if (note.isCommunity) {
      onDeleteCommunity?.(note);
    } else {
      onDeleteStatic?.(note);
    }
  };

  return (
    <div className="group border border-border bg-card hover:border-foreground/30 rounded-xl p-3.5 sm:p-4 transition-all duration-200 hover:shadow-md flex flex-col justify-between gap-3 h-full relative">
      <div className="flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-2.5 min-h-[26px]">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {canDelete && (
              <button
                type="button"
                className="inline-flex items-center justify-center text-red-500 hover:text-red-700 bg-red-50 dark:bg-red-950/30 p-1 rounded-md border border-red-200/70 dark:border-red-900/50 transition-colors cursor-pointer shrink-0"
                onClick={handleDelete}
                title={note.isCommunity ? 'Delete material' : 'Remove link card'}
                aria-label={note.isCommunity ? 'Delete material' : 'Remove link card'}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <PdfCardBadge />
            {note.isCommunity ? (
              <span className="text-[10px] font-bold tracking-wide uppercase bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded border border-blue-100 dark:border-blue-900/50 whitespace-nowrap">
                Community
              </span>
            ) : (
              <span className="text-[10px] font-bold tracking-wide uppercase bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-200/70 dark:border-emerald-900/50 whitespace-nowrap">
                Curated
              </span>
            )}
            <span className="text-[10px] font-bold tracking-wide uppercase bg-amber-500/10 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20 whitespace-nowrap">
              {typeLabel}
            </span>
            {note.branchSemester?.startsWith('CSE-AIML') && (
              <span className="text-[10px] font-bold tracking-wide uppercase bg-purple-600 text-white px-1.5 py-0.5 rounded shadow-xs whitespace-nowrap">
                AI/ML
              </span>
            )}
          </div>
          <RecommendationBadge note={note} isOwner={isOwner} inline />
        </div>

        <h3
          className="font-semibold text-foreground text-sm leading-snug line-clamp-2"
          title={displayTitle}
        >
          {displayTitle}
        </h3>
      </div>

      <div className="mt-auto pt-2.5 border-t border-border/60 space-y-2">
        <p className="text-[10px] text-muted-foreground truncate">
          Uploaded by: {uploaderLabel}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => viewInBrowser(note.url)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase py-2 px-3 rounded-md bg-foreground text-background hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-50"
            disabled={isDisabled}
          >
            <Eye className="h-3.5 w-3.5" /> View
          </button>
          <button
            type="button"
            onClick={() => smartDownload(note.url, note.title)}
            className="inline-flex items-center justify-center p-2 rounded-md border border-border hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
            disabled={isDisabled}
            title="Download PDF"
          >
            <Download className="h-3.5 w-3.5 text-foreground" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default NoteResourceCard;
