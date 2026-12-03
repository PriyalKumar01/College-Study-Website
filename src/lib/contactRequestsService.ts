// Support: contact-us callback & support request service persisted via Supabase notifications
import { supabase } from '@/integrations/supabase/client';

export interface ContactRequest {
  id: string;
  name: string;
  email: string;
