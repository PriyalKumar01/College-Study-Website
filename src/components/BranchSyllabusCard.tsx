import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  FileText, Download, Eye, Plus, Upload, Loader2, CheckCircle2, Trash2, Sparkles
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { smartDownload, viewInBrowser } from '@/lib/downloadUtils';
import { clearCachePrefix } from '@/lib/cacheUtils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BranchSyllabusCardProps {
  title: string;
  subtitle?: string;
  staticUrl?: string;
  uploadedSyllabi?: any[];
  dbSemester: string;
  category?: string;
  year?: string;
  onRefresh?: () => void;
}

export const BranchSyllabusCard = ({
  title,
  subtitle = 'Official HBTU curriculum & syllabus PDF',
  staticUrl,
  uploadedSyllabi = [],
  dbSemester,
  category = 'btech',
  year,
  onRefresh,
}: BranchSyllabusCardProps) => {
  const { user, isOwner, isAdmin } = useAuth();
  const { toast } = useToast();
  const canManage = isOwner || isAdmin;

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState(title);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);