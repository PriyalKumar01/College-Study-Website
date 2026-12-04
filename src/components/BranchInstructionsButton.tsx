import { useState } from 'react';
import { Sparkles, Plus, Trash2, BookOpen, Loader2, ListChecks } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { clearCachePrefix } from '@/lib/cacheUtils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  InstructionsEditorFields,
  InstructionPoint,
  serializeInstructionsPayload,
  parseInstructionsPayload,
} from '@/components/admin/InstructionsEditorFields';

interface BranchInstructionsButtonProps {
  branchLabel: string;
  dbSemester: string;
  category?: string;
  year?: string;
  uploadedInstructions?: any[];
  staticInstructions?: React.ReactNode;
  onRefresh?: () => void;
  className?: string;