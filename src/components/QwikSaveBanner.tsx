// Promotion: sleek slim top announcement bar for Qwik Save shown to verified users
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ExternalLink, ChevronDown, ChevronUp, X, Sparkles, FileText, Video, QrCode, FileStack } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const DISMISS_KEY = 'qwiksave_promo_dismissed_at';
