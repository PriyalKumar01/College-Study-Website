import { Play, ChevronDown, ChevronRight } from 'lucide-react';

export interface SubjectPlaylistData {
  detailed?: { title: string; url: string; recommended?: boolean }[];
  oneshot?: { title: string; url: string; recommended?: boolean }[];
  workshop?: { title: string; url: string; recommended?: boolean }[];
}

interface SubjectPlaylistSectionProps {
  subjectId: string;
  playlists?: SubjectPlaylistData;
  isExpanded: boolean;
  onToggleExpand: (subjectId: string) => void;
  onOpenPlaylist: (subjectId: string, type: 'detailed' | 'oneshot' | 'workshop') => void;
}

export const SubjectPlaylistSection = ({
  subjectId,
  playlists,
  isExpanded,
  onToggleExpand,
  onOpenPlaylist,
}: SubjectPlaylistSectionProps) => {
  const validDetailed = (playlists?.detailed || []).filter((p) => p?.url && p.url !== '#');
  const validOneshot = (playlists?.oneshot || []).filter((p) => p?.url && p.url !== '#');
  const validWorkshop = (playlists?.workshop || []).filter((p) => p?.url && p.url !== '#');
  const totalCount = validDetailed.length + validOneshot.length + validWorkshop.length;

  return (
    <div className="mt-3 pt-2.5 border-t border-border/70">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleExpand(subjectId);
        }}
        className={`flex items-center justify-between w-full text-xs font-semibold px-3 py-2 rounded-xl transition-all duration-200 cursor-pointer ${
          isExpanded
            ? 'bg-muted text-foreground'
            : 'bg-muted/50 text-foreground/85 hover:bg-muted hover:text-foreground'
        }`}
      >
        <span className="flex items-center gap-2">
          <Play className="h-3.5 w-3.5 text-primary fill-primary/20 shrink-0" />
          <span>Curated Playlists</span>
          {totalCount > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
              {totalCount}
            </span>
          )}
        </span>
        {isExpanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        )}
      </button>

      {isExpanded && (
        <div className="mt-2 space-y-1">
          <button
            type="button"
            className="w-full text-left text-xs py-2 px-2.5 rounded-lg bg-card hover:bg-muted transition-all text-foreground flex items-center justify-between cursor-pointer font-medium"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPlaylist(subjectId, 'detailed');
            }}
          >
            <span className="flex items-center gap-1.5">📚 Detailed Topics</span>
            <span className="text-[10px] font-mono font-bold bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
              {validDetailed.length}
            </span>
          </button>

          <button
            type="button"
            className="w-full text-left text-xs py-2 px-2.5 rounded-lg bg-card hover:bg-muted transition-all text-foreground flex items-center justify-between cursor-pointer font-medium"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPlaylist(subjectId, 'oneshot');
            }}
          >
            <span className="flex items-center gap-1.5">⚡ One Shot</span>
            <span className="text-[10px] font-mono font-bold bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
              {validOneshot.length}
            </span>
          </button>

          {validWorkshop.length > 0 && (
            <button
              type="button"
              className="w-full text-left text-xs py-2 px-2.5 rounded-lg bg-card hover:bg-muted transition-all text-foreground flex items-center justify-between cursor-pointer font-medium"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPlaylist(subjectId, 'workshop');
              }}
            >
              <span className="flex items-center gap-1.5">🔨 Workshop Practicals</span>
              <span className="text-[10px] font-mono font-bold bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                {validWorkshop.length}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
