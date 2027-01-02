import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Pencil,
  Lock,
  Loader2,
  FileText,
  User,
  BookOpen,
  Link2,
  Check,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { getSubjects } from '@/data/courseStructure';
import {
  buildMergedRenamedMap,
  findSharedCommonSubject,
  isSubjectDeleted,
  parseSubjectNameAndCode,
  resolveRenamedSubject,
} from '@/lib/customSubjects';

export interface EditableMaterial {
  id: string;
  title: string;
  description: string | null;
  subject: string;
  semester: string;
  year: string | null;
  material_type: string;
  status: string;
  file_url: string;
  file_name: string;
  uploaded_by: string;
  user_email: string;
  user_name: string;
  uploaded_at: string | null;
}

interface EditMaterialModalProps {
  material: EditableMaterial | null;
  onClose: () => void;
  onSaved: () => void;
}

const MATERIAL_TYPES: Array<{ value: string; label: string }> = [
  { value: 'notes', label: 'Notes' },
  { value: 'pyqs', label: 'PYQs' },
  { value: 'assignments', label: 'Assignments' },
  { value: 'book', label: 'Book' },
  { value: 'practical_file', label: 'Practical File' },
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'instructions', label: 'Instructions' },
];

interface ParsedDbTag {
  category: string;
  branch?: string;
  semester: string;
  isFirstYear: boolean;
}

function parseDbSemesterTag(rawTag: string): ParsedDbTag | null {
  const tag = (rawTag || '').trim();
  if (!tag) return null;

  const lower = tag.toLowerCase();
  if (
    lower === 'all-1st semester' ||
    lower === 'all-2nd semester' ||
    lower === 'all-first year (all subjects)' ||
    lower === 'all-1st year' ||
    lower === '1st year' ||
    lower === 'btech-first-year'
  ) {
    return {
      category: 'btech',
      branch: 'ALL',
      semester: tag.startsWith('ALL-') ? tag.slice(4) : 'First Year (All Subjects)',
      isFirstYear: true,
    };
  }

  for (const prefix of ['BSMS', 'BPHARMA', 'BBA', 'MBA']) {
    if (tag.startsWith(`${prefix}-`)) {
      return {
        category: prefix.toLowerCase(),
        semester: tag.slice(prefix.length + 1),
        isFirstYear: false,
      };
    }
  }

  // Matches e.g. "ME-4th Semester", "CSE-AIML-3rd Semester", "LFT-5th Semester"
  const btechMatch = tag.match(/^([A-Z-]+)-(\d+(?:st|nd|rd|th)\s+Semester)$/i);
  if (btechMatch) {
    return {
      category: 'btech',
      branch: btechMatch[1].toUpperCase(),
      semester: btechMatch[2],
      isFirstYear: false,
    };
  }

  return null;
}

interface SubjectOption {
  value: string;
  displayName: string;
  code: string;
  sharedCount?: number;
  isCustomOrLive?: boolean;
}

export default function EditMaterialModal({
  material,
  onClose,
  onSaved,
}: EditMaterialModalProps) {
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [materialType, setMaterialType] = useState('notes');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [remoteRows, setRemoteRows] = useState<
    Array<{ subject: string | null; material_type: string | null; description: string | null }>
  >([]);

  const dbSemester = (material?.semester || '').trim();
  const parsedTag = useMemo(() => parseDbSemesterTag(dbSemester), [dbSemester]);

  useEffect(() => {
    if (!material) return;
    setTitle(material.title || '');
    setSubject(material.subject || '');
    setMaterialType(material.material_type || 'notes');
    setDescription(material.description || '');
  }, [material]);

  useEffect(() => {
    if (!material || !dbSemester) {
      setRemoteRows([]);
      return;
    }
    let cancelled = false;
    setLoadingSubjects(true);
    const loadSubjects = async () => {
      try {
        const { data } = await supabase
          .from('notes')
          .select('subject, material_type, description')
          .eq('semester', dbSemester)
          .in('material_type', [
            'subject_placeholder',
            'subject_deleted',
            'subject_renamed',
            'notes',
            'pyqs',
            'assignments',
            'book',
            'practical_file',
            'syllabus',
          ])
          .limit(500);
        if (!cancelled) {
          setRemoteRows(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) {
          setRemoteRows([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingSubjects(false);
        }
      }
    };
    loadSubjects();

    return () => {
      cancelled = true;
    };
  }, [material, dbSemester]);

  const subjectOptions: SubjectOption[] = useMemo(() => {
    if (!material) return [];

    const deletedRows = remoteRows.filter((r) => r.material_type === 'subject_deleted' && r.subject);
    const renamedRows = remoteRows.filter(
      (r) => r.material_type === 'subject_renamed' && r.subject && r.description
    );
    const renamedMap = buildMergedRenamedMap(renamedRows);

    const seen = new Map<string, SubjectOption>();

    const register = (rawName: string, fallbackFullName?: string, isCustomOrLive = false) => {
      const trimmed = (rawName || '').trim();
      if (!trimmed) return;
      const lower = trimmed.toLowerCase();
      if (seen.has(lower)) return;
      const parsed = parseSubjectNameAndCode(trimmed, fallbackFullName);
      const shared = findSharedCommonSubject(trimmed, dbSemester || undefined);
      seen.set(lower, {
        value: trimmed,
        displayName: parsed.name || trimmed,
        code: parsed.code,
        sharedCount: shared?.branches.length,
        isCustomOrLive,
      });
    };

    // 1. Catalog subjects scoped strictly to this branch + semester
    if (parsedTag) {
      const catalogSubs = getSubjects(parsedTag.category, parsedTag.semester, parsedTag.branch);
      for (const s of catalogSubs) {
        const resolved = resolveRenamedSubject(s.name, renamedMap);
        if (
          isSubjectDeleted(s.name, parsedTag.category, parsedTag.semester, parsedTag.branch, deletedRows) ||
          isSubjectDeleted(resolved, parsedTag.category, parsedTag.semester, parsedTag.branch, deletedRows)
        ) {
          continue;
        }
        register(resolved, s.fullName, false);
      }
    }

    // 2. Live custom placeholders created by owner in this semester
    for (const r of remoteRows) {
      if (r.material_type !== 'subject_placeholder' || !r.subject) continue;
      const resolved = resolveRenamedSubject(r.subject, renamedMap);
      if (
        parsedTag &&
        (isSubjectDeleted(r.subject, parsedTag.category, parsedTag.semester, parsedTag.branch, deletedRows) ||
          isSubjectDeleted(resolved, parsedTag.category, parsedTag.semester, parsedTag.branch, deletedRows))
      ) {
        continue;
      }
      register(resolved, r.description || undefined, true);
    }

    // 3. Any existing live subject names in this semester's notes
    for (const r of remoteRows) {
      if (
        !r.subject ||
        r.material_type === 'subject_placeholder' ||
        r.material_type === 'subject_deleted' ||
        r.material_type === 'subject_renamed'
      ) {
        continue;
      }
      const trimmed = r.subject.trim();
      if (/^(syllabus|instructions)$/i.test(trimmed)) continue;
      const resolved = resolveRenamedSubject(trimmed, renamedMap);
      if (
        parsedTag &&
        isSubjectDeleted(resolved, parsedTag.category, parsedTag.semester, parsedTag.branch, deletedRows)
      ) {
        continue;
      }
      register(resolved, undefined, true);
    }

    // 4. Always keep the material's current subject selectable so dropdown never blanks out
    if (material.subject?.trim()) {
      register(material.subject.trim(), undefined, true);
    }

    return Array.from(seen.values());
  }, [material, remoteRows, parsedTag, dbSemester]);

  const activeSharedSubject = useMemo(() => {
    if (!subject || !dbSemester) return null;
    return findSharedCommonSubject(subject, dbSemester) || null;
  }, [subject, dbSemester]);

  const isDirty = useMemo(() => {
    if (!material) return false;
    return (
      title.trim() !== (material.title || '').trim() ||
      subject.trim() !== (material.subject || '').trim() ||
      materialType !== (material.material_type || 'notes') ||
      (description.trim() || '') !== (material.description || '').trim()
    );
  }, [material, title, subject, materialType, description]);

  const handleSave = async () => {
    if (!material) return;
    if (!title.trim()) {
      toast({
        title: 'Title required',
        description: 'Please enter a title for the material.',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('notes')
        .update({
          title: title.trim(),
          subject: subject.trim() || material.subject,
          material_type: materialType,
          description: description.trim() || null,
        })
        .eq('id', material.id);

      if (error) throw error;
      toast({
        title: 'Material Updated',
        description: `Saved changes under "${subject.trim() || material.subject}".`,
      });
      clearCachePrefix('notes');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyhub_notes_updated'));
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast({
        title: 'Error saving material',
        description: err?.message || 'Failed to update material.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const hasCustomType =
    Boolean(materialType) && !MATERIAL_TYPES.some((t) => t.value === materialType);

  return (
    <Dialog
      open={material !== null}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="max-w-xl w-[95vw] bg-card text-foreground border border-border p-0 rounded-2xl shadow-2xl overflow-hidden gap-0">
        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-border bg-muted/30">
          <div className="flex items-start gap-3 pr-6">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
              <Pencil className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg font-bold leading-snug text-foreground">
                Edit Study Material
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Update title, subject, material type, or description for this upload.
              </DialogDescription>
            </div>
          </div>

          {material && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background border border-border font-medium text-foreground max-w-full">
                <FileText className="h-3 w-3 text-primary shrink-0" />
                <span className="truncate max-w-[240px]">{material.file_name || 'PDF File'}</span>
              </span>
              {material.user_name && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-background border border-border text-muted-foreground">
                  <User className="h-3 w-3 shrink-0" />
                  <span className="truncate max-w-[140px]">{material.user_name}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-semibold">
                <Lock className="h-3 w-3 shrink-0" />
                {dbSemester || 'Unassigned'}
              </span>
            </div>
          )}
        </div>

        {/* Body */}
        {material && (
          <div className="px-5 sm:px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-mat-title" className="text-xs font-bold text-foreground">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="edit-mat-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Unit-1 Complete Notes"
                className="h-10 text-sm bg-background border-border"
              />
            </div>

            {/* Subject Dropdown (scoped strictly to current branch + semester) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-primary" />
                  Subject
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  {loadingSubjects
                    ? 'Loading subjects...'
                    : `${subjectOptions.length} option${subjectOptions.length === 1 ? '' : 's'} in ${dbSemester}`}
                </span>
              </div>

              {subjectOptions.length > 0 ? (
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger className="h-10 bg-background border-border text-sm">
                    <SelectValue placeholder="Choose subject" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64 bg-card border-border text-foreground z-[9999]">
                    {subjectOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-xs sm:text-sm">
                        <span className="font-semibold text-foreground">{opt.displayName}</span>
                        {opt.code && (
                          <span className="text-muted-foreground font-normal ml-1.5">
                            — {opt.code}
                          </span>
                        )}
                        {opt.sharedCount && (
                          <span className="ml-2 inline-flex items-center text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                            Common ({opt.sharedCount})
                          </span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject Name"
                  className="h-10 text-sm bg-background border-border"
                />
              )}

              {activeSharedSubject && (
                <div className="mt-1.5 px-3 py-2 rounded-xl border border-sky-500/30 bg-sky-500/10 flex items-center gap-2 text-[11px] text-sky-800 dark:text-sky-200">
                  <Link2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>
                    Common subject — synced across{' '}
                    <strong>{activeSharedSubject.branches.length} branches</strong> automatically.
                  </span>
                </div>
              )}

              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Lock className="h-3 w-3 shrink-0" />
                Semester / Tag is locked to <strong>{dbSemester}</strong>. To move to another branch or semester, re-upload there.
              </p>
            </div>

            {/* Material Type Pill Selector */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">Material Type</Label>
              <div className="flex flex-wrap gap-1.5">
                {MATERIAL_TYPES.map((t) => {
                  const active = materialType === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setMaterialType(t.value)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-background text-foreground border-border hover:bg-muted'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      {t.label}
                    </button>
                  );
                })}
                {hasCustomType && (
                  <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold border bg-primary text-primary-foreground border-primary">
                    {materialType}
                  </span>
                )}
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="edit-mat-desc" className="text-xs font-bold text-foreground">
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="edit-mat-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief note about topics covered, unit, or year..."
                rows={3}
                className="text-xs sm:text-sm resize-none bg-background border-border"
              />
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={saving || !title.trim() || !isDirty}
            className="bg-primary text-primary-foreground font-bold px-4"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
            Save Changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
