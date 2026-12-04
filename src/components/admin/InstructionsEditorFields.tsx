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