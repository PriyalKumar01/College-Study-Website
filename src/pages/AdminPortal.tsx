// Administrator management portal
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Upload, FileText, ShieldAlert, ShieldCheck, GraduationCap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Navbar from '@/components/Navbar';
import UploadMaterialForm from '@/components/admin/UploadMaterialForm';
import MySubmissions from '@/components/admin/MySubmissions';
import SubmitScholarshipForm from '@/components/admin/SubmitScholarshipForm';
import { useTheme } from '@/providers/ThemeProvider';

const AdminPortal = () => {
  const { user, isAdmin, loading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const navigate = useNavigate();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  if (loading) {
    return (
      <div className={isDark ? 'min-h-screen bg-slate-950 text-slate-100' : 'min-h-screen bg-sky-50/40 text-slate-900'}>
        <Navbar />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className={isDark ? 'min-h-screen bg-slate-950 text-slate-100' : 'min-h-screen bg-sky-50/40 text-slate-900'}>
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <Card className="gradient-card text-center">
            <CardHeader>
              <ShieldAlert className="h-16 w-16 text-destructive mx-auto mb-4" />
              <CardTitle className="text-2xl text-destructive">Access Denied</CardTitle>
              <CardDescription>
                You don't have admin privileges. Only admins and the owner can access the Admin Portal.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <Navbar />
      <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 pb-28 md:py-8 md:pb-10 flex-1 w-full overflow-x-hidden">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-4 sm:mb-6 p-3.5 sm:p-5 rounded-lg border border-border bg-card shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-md bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded mb-1">
                <ShieldCheck className="h-3 w-3" /> Authorized Admin Console
              </span>
              <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                Admin Management Portal
              </h1>
            </div>
          </div>
        </motion.div>

        <Tabs defaultValue="upload" className="space-y-4 sm:space-y-6">
          <TabsList className="grid w-full grid-cols-3 bg-muted/80 p-1 rounded-lg border border-border shadow-sm h-auto min-h-[44px]">
            <TabsTrigger value="upload" className="flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1.5 sm:px-3 text-[11px] sm:text-sm font-bold rounded-md transition-all data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm min-w-0">
              <Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span className="truncate">Upload</span>
            </TabsTrigger>
            <TabsTrigger value="scholarship" className="flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1.5 sm:px-3 text-[11px] sm:text-sm font-bold rounded-md transition-all data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm min-w-0">
              <GraduationCap className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span className="truncate">Scholarship</span>
            </TabsTrigger>
            <TabsTrigger value="submissions" className="flex items-center justify-center gap-1 sm:gap-2 py-2.5 px-1.5 sm:px-3 text-[11px] sm:text-sm font-bold rounded-md transition-all data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm min-w-0">
              <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span className="truncate">Submissions</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload">
            <UploadMaterialForm onUploadSuccess={() => setRefreshTrigger(prev => prev + 1)} />
          </TabsContent>

          <TabsContent value="scholarship">
            <SubmitScholarshipForm onSuccess={() => setRefreshTrigger(prev => prev + 1)} />
          </TabsContent>

          <TabsContent value="submissions">
            <MySubmissions refreshTrigger={refreshTrigger} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminPortal;
// Reviewed: academic catalog & interface consistency check (v2.0.152)
