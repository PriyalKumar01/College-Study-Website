import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Trash2, ListChecks, Sparkles } from 'lucide-react';

export interface InstructionPoint {
  heading: string;
  text: string;
}

export interface ParsedInstructions {
  intro?: string;
  points: InstructionPoint[];
}

export function serializeInstructionsPayload(intro: string, points: InstructionPoint[]): string {
  const cleanedPoints = points
    .map(p => ({ heading: p.heading.trim(), text: p.text.trim() }))
    .filter(p => p.text.length > 0 || p.heading.length > 0);
  return JSON.stringify({
    intro: intro.trim(),
    points: cleanedPoints,
  });
}

export function parseInstructionsPayload(raw: string | null | undefined): ParsedInstructions {
  if (!raw || !raw.trim()) {
    return { intro: '', points: [] };
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.points)) {
      return {
        intro: typeof parsed.intro === 'string' ? parsed.intro : '',
        points: parsed.points
          .map((p: any) => ({
            heading: typeof p?.heading === 'string' ? p.heading : '',
            text: typeof p?.text === 'string' ? p.text : String(p || ''),
          }))
          .filter((p: InstructionPoint) => p.text.trim().length > 0 || p.heading.trim().length > 0),
      };
    }
  } catch {
    // Fallback to plain-text line parsing
  }

  const lines = raw
    .split(/\r?\n/)
    .map(l => l.replace(/^[\s•\-*\d.)]+/, '').trim())
    .filter(Boolean);

  return {
    intro: '',
    points: lines.map(line => {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0 && colonIdx < 45) {
        return {
          heading: line.slice(0, colonIdx).trim(),
          text: line.slice(colonIdx + 1).trim(),
        };
      }
      return { heading: '', text: line };
    }),
  };
}

interface InstructionsEditorFieldsProps {
  title: string;
  onTitleChange: (val: string) => void;
  intro: string;
  onIntroChange: (val: string) => void;
  points: InstructionPoint[];
  onPointsChange: (points: InstructionPoint[]) => void;
  titlePlaceholder?: string;
}

export const InstructionsEditorFields = ({
  title,
  onTitleChange,
  intro,
  onIntroChange,
  points,
  onPointsChange,
  titlePlaceholder = 'e.g., 7th Semester PT — Subject-wise Preparation Guide',
}: InstructionsEditorFieldsProps) => {
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const handleAddPoint = () => {
    onPointsChange([...points, { heading: '', text: '' }]);
  };

  const handleUpdatePoint = (index: number, field: 'heading' | 'text', value: string) => {
    const next = points.map((p, i) => (i === index ? { ...p, [field]: value } : p));
    onPointsChange(next);
  };

  const handleRemovePoint = (index: number) => {
    if (points.length <= 1) {
      onPointsChange([{ heading: '', text: '' }]);
      return;
    }
    onPointsChange(points.filter((_, i) => i !== index));
  };

  const handleApplyBulk = () => {
    const parsed = parseInstructionsPayload(bulkText);
    if (parsed.points.length > 0) {
      const existingNonEmpty = points.filter(p => p.heading.trim() || p.text.trim());
      onPointsChange([...existingNonEmpty, ...parsed.points]);
      setBulkText('');
      setBulkMode(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="instr-title" className="text-xs sm:text-sm font-bold text-foreground">
          Instructions Title *
        </Label>
        <Input
          id="instr-title"
          value={title}
          onChange={e => onTitleChange(e.target.value)}
          placeholder={titlePlaceholder}
          className="h-9 sm:h-10 bg-background border-border text-foreground text-xs sm:text-sm rounded-md"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="instr-intro" className="text-xs sm:text-sm font-semibold text-foreground">
          Intro / Overview Note (optional)
        </Label>
        <Textarea
          id="instr-intro"
          value={intro}
          onChange={e => onIntroChange(e.target.value)}
          placeholder="e.g., Important tips for scoring 8.5+ SGPA in this semester..."
          rows={2}
          className="bg-background border-border text-foreground rounded-md text-xs sm:text-sm"
        />
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Label className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
            <ListChecks className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Point-wise Instructions *
          </Label>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBulkMode(v => !v)}
              className="h-7 text-[11px] font-semibold"
            >
              <Sparkles className="h-3 w-3 mr-1" />
              {bulkMode ? 'Close Paste Box' : 'Paste Multiple Lines'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddPoint}
              className="h-7 text-[11px] font-bold border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add Point
            </Button>
          </div>
        </div>

        {bulkMode && (
          <div className="p-3 rounded-lg border border-primary/30 bg-primary/5 space-y-2">
            <p className="text-[11px] text-muted-foreground">
              Paste one instruction per line (use <code className="px-1 bg-muted rounded">Subject: tip</code> format to auto-fill Subject heading):
            </p>
            <Textarea
              value={bulkText}
              onChange={e => setBulkText(e.target.value)}
              placeholder={"RCC: Solve all numerical examples from Unit 1-3 and PYQs\nCorrosion Control: Focus on electrochemical mechanisms and diagrams"}
              rows={4}
              className="bg-background text-xs"
            />
            <div className="flex justify-end">
              <Button type="button" size="sm" onClick={handleApplyBulk} className="h-7 text-xs font-bold">
                Convert Lines to Points
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          {points.map((pt, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl border border-border bg-background space-y-2 relative"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Point #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemovePoint(idx)}
                  className="text-muted-foreground hover:text-red-500 p-1 rounded transition-colors cursor-pointer"
                  title="Remove point"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  value={pt.heading}
                  onChange={e => handleUpdatePoint(idx, 'heading', e.target.value)}
                  placeholder="Subject / Topic (optional)"
                  className="h-8 text-xs bg-card"
                />
                <Textarea
                  value={pt.text}
                  onChange={e => handleUpdatePoint(idx, 'text', e.target.value)}
                  placeholder="Write what & how to study for this subject/exam..."
                  rows={2}
                  className="sm:col-span-2 text-xs bg-card min-h-[34px]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
