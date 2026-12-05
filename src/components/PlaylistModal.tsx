// Video: embedded YouTube course playlist viewer modal
import React, { useMemo, useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Play, ListVideo, AlertCircle, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { RecommendationBadge } from '@/components/RecommendationBadge';

export interface Playlist {
  id?: string;
  title: string;
  url: string;
  recommended?: boolean;
  isCommunity?: boolean;
}

export interface PlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subjectName?: string;
  playlists?: Playlist[] | Record<string, any>;
  subjectPlaylists?: Record<string, { detailed?: Playlist[]; oneshot?: Playlist[]; workshop?: Playlist[] }>;
  type?: 'detailed' | 'oneshot' | 'workshop';
  playlistType?: 'detailed' | 'oneshot' | 'workshop';
  onRefresh?: () => void;
}

const getGradient = (_str: string, index: number) => {
  const gradients = [
    'from-blue-500 to-purple-600',
    'from-emerald-500 to-teal-600',
    'from-orange-500 to-red-600',
    'from-pink-500 to-rose-600',
    'from-indigo-500 to-blue-600',
    'from-cyan-500 to-blue-600',
    'from-violet-500 to-purple-600',
    'from-amber-500 to-orange-600',
    'from-lime-500 to-green-600',
    'from-fuchsia-500 to-pink-600',
  ];
  return gradients[index % gradients.length];
};

function getYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/
  );
  return match ? match[1] : null;
}

const PlaylistThumbnail = ({
  playlist,
  index,
  modalType,
}: {
  playlist: Playlist;
  index: number;
  modalType: 'detailed' | 'oneshot' | 'workshop';
}) => {
  const videoId = getYouTubeVideoId(playlist.url);
  const isPlaylistOnly = playlist.url.includes('playlist?list=') && !videoId;
  const [thumbSrc, setThumbSrc] = useState<string | null>(() =>
    videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : null
  );
  const [failed, setFailed] = useState(false);

  // For pure playlist URLs without a video ID, try fetching thumbnail via noembed (CORS-friendly)
  useEffect(() => {
    setFailed(false);
    if (videoId) {
      setThumbSrc(`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`);
      return;
    }
    setThumbSrc(null);
    if (!isPlaylistOnly) return;

    let cancelled = false;
    fetch(`https://noembed.com/embed?url=${encodeURIComponent(playlist.url)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.thumbnail_url) {
          setThumbSrc(data.thumbnail_url);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [playlist.url, videoId, isPlaylistOnly]);

  const handleImgError = () => {
    if (videoId && thumbSrc && thumbSrc.includes('maxresdefault.jpg')) {
      setThumbSrc(`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`);
      return;
    }
    setFailed(true);
  };

  if (!thumbSrc || failed) {
    return (
      <div
        className={`w-full h-32 rounded-lg mb-3 bg-gradient-to-br ${getGradient(
          playlist.title,
          index
        )} flex flex-col items-center justify-center text-white p-3`}
      >
        <ListVideo className="h-10 w-10 mb-2 opacity-90" />
        <p className="text-xs font-medium text-center leading-tight opacity-90 line-clamp-2">
          {playlist.title}
        </p>
      </div>
    );
  }

  return (
    <img
      src={thumbSrc}
      alt={playlist.title}
      className="w-full h-32 object-cover rounded-lg mb-3 bg-muted"
      onError={handleImgError}
    />
  );
};

export const PlaylistModal = ({
  isOpen,
  onClose,
  title,
  subjectName,
  playlists,
  subjectPlaylists,
  type,
  playlistType,
  onRefresh,
}: PlaylistModalProps) => {
  const { isOwner } = useAuth();
  const { toast } = useToast();
  const modalTitle = title || subjectName || 'Playlists';
  const modalType: 'detailed' | 'oneshot' | 'workshop' = type || playlistType || 'detailed';
  const [deletedIds, setDeletedIds] = useState<string[]>([]);

  const normalizedPlaylists: Playlist[] = useMemo(() => {
    let raw: Playlist[] = [];
    if (Array.isArray(playlists)) {
      raw = playlists;
    } else {
      const sourceObj = subjectPlaylists || (playlists && typeof playlists === 'object' ? playlists : null);
      if (sourceObj) {
        if (Array.isArray(sourceObj[modalType])) {
          raw = sourceObj[modalType];
        } else {
          const subjectData = sourceObj[modalTitle] || Object.values(sourceObj)[0];
          if (subjectData && typeof subjectData === 'object' && Array.isArray((subjectData as any)[modalType])) {
            raw = (subjectData as any)[modalType];
          }
        }
      }
    }
    return raw.filter((item) => item && item.url && item.url !== '#' && (!item.id || !deletedIds.includes(item.id)));
  }, [playlists, subjectPlaylists, modalTitle, modalType, deletedIds]);

  const typeLabel: Record<'detailed' | 'oneshot' | 'workshop', string> = {
    detailed: 'Detailed Playlists',
    oneshot: 'One Shot Videos',
    workshop: 'Workshop Videos',
  };

  const handleDeletePlaylist = async (e: React.MouseEvent, item: Playlist) => {
    e.stopPropagation();
    if (!isOwner || !item.id) return;
    if (!window.confirm(`Remove "${item.title}" from playlists?`)) return;
    try {
      const { error } = await supabase.from('notes').delete().eq('id', item.id);
      if (error) throw error;
      setDeletedIds((prev) => [...prev, item.id!]);
      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }
      toast({ title: 'Removed', description: 'Playlist removed successfully.' });
      onRefresh?.();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message || 'Failed to delete playlist.', variant: 'destructive' });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Play className="h-5 w-5 text-primary" />
            {modalTitle} - {typeLabel[modalType]}
          </DialogTitle>
          <DialogDescription>
            Click on any video or playlist to watch on YouTube
          </DialogDescription>
        </DialogHeader>

        {normalizedPlaylists.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-border rounded-xl bg-muted/20">
            <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
            <p className="text-sm font-semibold text-foreground">No curated {typeLabel[modalType].toLowerCase()} available yet.</p>
            <p className="text-xs text-muted-foreground mt-1">We are actively sourcing top video lectures for this subject.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {normalizedPlaylists.map((playlist, index) => (
              <Card
                key={playlist.id || index}
                className="p-4 cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/50 flex flex-col justify-between group relative"
                onClick={() => window.open(playlist.url, '_blank', 'noopener,noreferrer')}
              >
                <div>
                  <div className="relative">
                    <PlaylistThumbnail playlist={playlist} index={index} modalType={modalType} />
                    <RecommendationBadge note={playlist} isOwner={isOwner} />
                    {isOwner && playlist.isCommunity && playlist.id && (
                      <button
                        type="button"
                        onClick={(e) => handleDeletePlaylist(e, playlist)}
                        className="absolute top-2 left-2 bg-red-600/90 hover:bg-red-600 text-white p-1.5 rounded-lg shadow-sm z-10 cursor-pointer"
                        title="Delete uploaded playlist"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <div className="absolute inset-0 bg-black/25 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                      <Play className="h-12 w-12 text-white" fill="white" />
                    </div>
                  </div>

                  <h3 className="font-semibold text-sm leading-snug mb-3 line-clamp-2 text-foreground">
                    {playlist.title}
                  </h3>
                </div>

                <Button
                  size="sm"
                  className="w-full group-hover:bg-foreground group-hover:text-background transition-colors"
                  variant="outline"
                >
                  <Play className="h-3 w-3 mr-2" />
                  Watch on YouTube
                </Button>
              </Card>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
