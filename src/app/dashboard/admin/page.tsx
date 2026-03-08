"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Users as UsersIcon, Package, IndianRupee, TrendingUp, Clock, AlertCircle, CheckCircle, ArrowUpRight,
  Search, Filter, MoreHorizontal, XCircle, Loader2, RefreshCcw, LayoutDashboard, ShieldCheck, UserCheck,
  ShoppingBag, DollarSign, Eye, Youtube, Link as LinkIcon, Phone, Terminal, Building, CreditCard, Banknote, FileText, MessageCircle, Mail
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import Image from 'next/image';
import { auth, db } from '@/lib/firebase/config';
import { collection, query, where, getDocs, doc, getDoc, updateDoc, onSnapshot, orderBy, limit, QuerySnapshot, DocumentData, serverTimestamp, addDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { createNotification, NotificationTemplates } from '@/lib/notifications';
import { useToast } from '@/hooks/use-toast';
import { ErrorBoundary } from '@/components/error-boundary';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

type AdminTab = 'overview' | 'projects' | 'users' | 'transactions' | 'payouts';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [pendingProjects, setPendingProjects] = useState<any[]>([]);
  const [allProjects, setAllProjects] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRevenue: 0,
    commission: 0,
    pendingApprovals: 0,
    totalPendingPayouts: 0,
    pendingWithdrawals: 0
  });
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectDialog, setShowRejectDialog] = useState(false);

  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      try {
        if (!user) {
          router.push('/login');
          return;
        }

      // Check for Admin role
      try {
        const userDocRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userDocRef);
        
        if (!userDoc.exists() || userDoc.data()?.role !== 'admin') {
          toast({
            variant: "destructive",
            title: "Access Denied",
            description: "This portal is restricted to administrators only.",
          });
          router.push('/dashboard');
          return;
        }
      } catch (error) {
        console.error('Error checking admin role:', error);
        toast({
          variant: "destructive",
          title: "Access Error",
          description: "Unable to verify admin access. Please try again.",
        });
        router.push('/dashboard');
        return;
      }

      // 1. Pending Projects Listener (Queue)
      const qPending = query(collection(db, 'projects'), where('status', '==', 'pending'));
      const unsubPending = onSnapshot(qPending, (snapshot: QuerySnapshot<DocumentData>) => {
        const projects = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setPendingProjects(projects.sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      });

      // 2. All Projects Listener (For Inventory/Stats)
      const qAllProjects = query(collection(db, 'projects'));
      const unsubAllProjects = onSnapshot(qAllProjects, (snapshot: QuerySnapshot<DocumentData>) => {
        setAllProjects(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      });

      // 3. Users Listener
      const qUsers = query(collection(db, 'users'));
      const unsubUsers = onSnapshot(qUsers, (snapshot: QuerySnapshot<DocumentData>) => {
        const users = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setAllUsers(users);
        setLoading(false);
      });

      // 4. Transactions Listener
      const qTrans = query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100));
      const unsubTrans = onSnapshot(qTrans, (snapshot: QuerySnapshot<DocumentData>) => {
        const trans = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setTransactions(trans);
      });

      // 5. Withdrawals Listener
      const qWithdrawals = query(collection(db, 'withdrawals'), orderBy('createdAt', 'desc'));
      const unsubWithdrawals = onSnapshot(qWithdrawals, (snapshot: QuerySnapshot<DocumentData>) => {
        setWithdrawals(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      });

      // 6. User Inquiries Listener (Questions from FAQ)
      const qQuestions = query(collection(db, 'questions'), orderBy('createdAt', 'desc'));
      const unsubQuestions = onSnapshot(qQuestions, (snapshot: QuerySnapshot<DocumentData>) => {
        setInquiries(prev => prev.filter(item => item.type !== 'question')); // Clear old questions
        const questions = snapshot.docs.map(d => ({ 
          id: `question_${d.id}`, // Prefix to ensure unique keys
          originalId: d.id,
          type: 'question',
          ...d.data() 
        }));
        setInquiries(prev => [...prev.filter(item => item.type !== 'question'), ...questions]);
      });

      // 7. Contact Form Submissions Listener
      const qContacts = query(collection(db, 'contacts'), orderBy('createdAt', 'desc'));
      const unsubContacts = onSnapshot(qContacts, (snapshot: QuerySnapshot<DocumentData>) => {
        setInquiries(prev => prev.filter(item => item.type !== 'contact')); // Clear old contacts
        const contacts = snapshot.docs.map(d => ({ 
          id: `contact_${d.id}`, // Prefix to ensure unique keys
          originalId: d.id,
          type: 'contact',
          ...d.data() 
        }));
        setInquiries(prev => [...prev.filter(item => item.type !== 'contact'), ...contacts]);
      });

      fetchGlobalStats();

      return () => {
        unsubPending();
        unsubAllProjects();
        unsubUsers();
        unsubTrans();
        unsubWithdrawals();
        unsubQuestions();
        unsubContacts();
      };
      } catch (error) {
        console.error('Error initializing admin dashboard:', error);
        toast({
          variant: "destructive",
          title: "Dashboard Error",
          description: "Failed to load admin dashboard. Please try refreshing the page.",
        });
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, [router, toast]);

  const fetchGlobalStats = async () => {
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      const transSnap = await getDocs(collection(db, 'transactions'));

      let totalRev = 0;
      let totalComm = 0;
      transSnap.docs.forEach(d => {
        totalRev += d.data().amount || 0;
        totalComm += d.data().commission || 0;
      });

      let totalPending = 0;
      usersSnap.docs.forEach(d => {
        totalPending += d.data().pendingBalance || 0;
      });

      // Count pending withdrawals
      const pendingWithdrawalsCount = withdrawals.filter(w => w.status === 'pending').length;

      setStats({
        totalUsers: usersSnap.size,
        totalRevenue: totalRev,
        commission: totalComm,
        pendingApprovals: pendingProjects.length,
        totalPendingPayouts: totalPending,
        pendingWithdrawals: pendingWithdrawalsCount
      });
    } catch (err: any) {
      console.error("Dashboard error:", err);
      toast({ variant: "destructive", title: "Action Failed", description: err.message });
      setActionLoading(null);
    }
  };

  const handleApproveWithdrawal = async (withdrawalId: string, sellerId: string, amount: number) => {
    setActionLoading(withdrawalId);
    try {
      // 1. Update Withdrawal Record
      await updateDoc(doc(db, 'withdrawals', withdrawalId), {
        status: 'completed',
        processedAt: serverTimestamp()
      });

      // 2. Decrement Pending Balance
      const sellerRef = doc(db, 'users', sellerId);
      const sellerSnap = await getDocs(query(collection(db, 'users'), where('__name__', '==', sellerId)));
      const currentPending = sellerSnap.docs[0].data().pendingBalance || 0;
      await updateDoc(sellerRef, {
        pendingBalance: Math.max(0, currentPending - amount)
      });

      // 3. Create Transaction for Ledger
      await addDoc(collection(db, 'transactions'), {
        type: 'payout',
        sellerId: sellerId,
        amount: amount,
        status: 'completed',
        createdAt: serverTimestamp(),
        projectTitle: 'Balance Withdrawal'
      });

      // 4. Send notification to seller
      await createNotification({
        userId: sellerId,
        ...NotificationTemplates.payoutCompleted(amount),
        type: 'payout_released',
        data: {
          withdrawalId: withdrawalId,
          amount: amount,
          status: 'completed'
        }
      });

      toast({ title: "Payout Released", description: "Funds have been marked as transferred." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectWithdrawal = async (withdrawalId: string, sellerId: string, amount: number) => {
    setActionLoading(withdrawalId);
    try {
      // 1. Mark as Rejected
      await updateDoc(doc(db, 'withdrawals', withdrawalId), {
        status: 'rejected',
        processedAt: serverTimestamp()
      });

      // 2. Return funds to seller's wallet and decrement pending
      const sellerRef = doc(db, 'users', sellerId);
      const sellerSnap = await getDocs(query(collection(db, 'users'), where('__name__', '==', sellerId)));
      const data = sellerSnap.docs[0].data();
      const currentBal = data.walletBalance || 0;
      const currentPending = data.pendingBalance || 0;

      await updateDoc(sellerRef, {
        walletBalance: currentBal + amount,
        pendingBalance: Math.max(0, currentPending - amount)
      });

      toast({ title: "Withdrawal Rejected", description: "Funds have been returned to the seller's wallet." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleReleaseProjectRevenue = async (projectId: string, sellerId: string, amount: number) => {
    if (amount <= 0) return;
    setActionLoading(projectId);
    try {
      const sellerRef = doc(db, 'users', sellerId);
      const sellerSnap = await getDocs(query(collection(db, 'users'), where('__name__', '==', sellerId)));
      const sellerData = sellerSnap.docs[0].data();

      // 1. Move from Pending to Wallet
      await updateDoc(sellerRef, {
        walletBalance: (sellerData.walletBalance || 0) + amount,
        pendingBalance: Math.max(0, (sellerData.pendingBalance || 0) - amount)
      });

      // 2. Clear project's pendingPayout
      await updateDoc(doc(db, 'projects', projectId), {
        pendingPayout: 0
      });

      toast({ title: "Revenue Released", description: `₹${amount.toLocaleString()} moved to seller's withdrawable balance.` });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Release Failed", description: error.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleApprove = async (projectId: string) => {
    setActionLoading(projectId);
    try {
      // Get project details for notification
      const projectDoc = await getDoc(doc(db, 'projects', projectId));
      const projectData = projectDoc.data();
      
      await updateDoc(doc(db, 'projects', projectId), {
        status: 'active',
        updatedAt: serverTimestamp(),
        rejectionReason: null
      });
      
      // Send notification to seller
      if (projectData?.sellerId) {
        await createNotification({
          userId: projectData.sellerId,
          ...NotificationTemplates.projectApproved(projectData.title || 'Your project'),
          type: 'project_approved',
          data: {
            projectId: projectId,
            projectTitle: projectData.title,
            projectPrice: projectData.price
          }
        });
      }
      
      toast({ title: "Project Approved", description: "The project is now live on the marketplace." });
      setSelectedProject(null);
    } catch (e: any) {
      toast({ variant: "destructive", title: "Failed", description: e.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!selectedProject || !rejectionReason.trim()) {
      toast({ variant: "destructive", title: "Reason Required", description: "Please explain why the project is being rejected." });
      return;
    }

    setActionLoading(selectedProject.id);
    try {
      await updateDoc(doc(db, 'projects', selectedProject.id), {
        status: 'rejected',
        rejectionReason: rejectionReason.trim(),
        updatedAt: serverTimestamp()
      });
      
      // Send notification to seller
      if (selectedProject.sellerId) {
        await createNotification({
          userId: selectedProject.sellerId,
          ...NotificationTemplates.projectRejected(selectedProject.title || 'Your project', rejectionReason.trim()),
          type: 'project_rejected',
          data: {
            projectId: selectedProject.id,
            projectTitle: selectedProject.title,
            rejectionReason: rejectionReason.trim()
          }
        });
      }
      
      toast({ title: "Project Rejected", description: "The seller has been notified of the rejection." });
      setShowRejectDialog(false);
      setSelectedProject(null);
      setRejectionReason("");
    } catch (e: any) {
      toast({ variant: "destructive", title: "Failed", description: e.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleUserRoleChange = async (userId: string, newRole: string) => {
    setActionLoading(userId);
    try {
      await updateDoc(doc(db, 'users', userId), { role: newRole });
      toast({ title: "Role Updated", description: `User role changed to ${newRole}` });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Failed", description: e.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleExportReport = () => {
    try {
      const reportData = {
        timestamp: new Date().toISOString(),
        stats: {
          totalUsers: allUsers.length,
          totalProjects: allProjects.length,
          pendingProjects: pendingProjects.length,
          totalRevenue: stats.totalRevenue,
          totalCommission: stats.commission,
          pendingPayouts: stats.totalPendingPayouts
        },
        users: allUsers.map(u => ({
          id: u.id,
          email: u.email,
          role: u.role,
          createdAt: u.createdAt
        })),
        projects: allProjects.map(p => ({
          id: p.id,
          title: p.title,
          status: p.status,
          price: p.price,
          sellerId: p.sellerId
        }))
      };

      const dataStr = JSON.stringify(reportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `lnpc-admin-report-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      
      toast({ title: "Report Exported", description: "Admin report downloaded successfully." });
    } catch (error) {
      console.error('Export error:', error);
      toast({ variant: "destructive", title: "Export Failed", description: "Failed to generate report." });
    }
  };

  const handleRespondToInquiry = async (inquiry: any) => {
    // Open email client or show response dialog
    const email = inquiry.email || inquiry.userEmail;
    const subject = inquiry.subject || 'Re: Your Question';
    const message = inquiry.question || inquiry.message;
    
    const mailtoLink = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
      `Dear ${inquiry.name || inquiry.userName || 'User'},\n\n` +
      `Thank you for reaching out to LNPC.\n\n` +
      `Your inquiry: "${message.substring(0, 100)}..."\n\n` +
      `Please find our response below:\n\n` +
      `[Your response here]\n\n` +
      `Best regards,\n` +
      `LNPC Support Team`
    )}`;
    
    window.open(mailtoLink);
    
    // Mark as responded if it was pending
    if (inquiry.status === 'pending') {
      try {
        const collectionName = inquiry.type === 'question' ? 'questions' : 'contacts';
        await updateDoc(doc(db, collectionName, inquiry.originalId), {
          status: 'responded',
          respondedAt: serverTimestamp()
        });
        
        toast({ title: "Inquiry Marked", description: "Inquiry marked as responded." });
      } catch (error) {
        console.error('Error updating inquiry status:', error);
      }
    }
  };

  const handleMarkAsResponded = async (inquiryId: string, inquiryType: string) => {
    try {
      // Remove the prefix to get the original ID
      const originalId = inquiryId.replace(/^(question_|contact_)/, '');
      const collectionName = inquiryType === 'question' ? 'questions' : 'contacts';
      await updateDoc(doc(db, collectionName, originalId), {
        status: 'responded',
        respondedAt: serverTimestamp()
      });
      
      toast({ title: "Inquiry Updated", description: "Inquiry marked as responded." });
    } catch (error) {
      console.error('Error marking inquiry as responded:', error);
      toast({ variant: "destructive", title: "Update Failed", description: "Failed to update inquiry status." });
    }
  };

  const handleViewAnalytics = () => {
    toast({ 
      title: "Analytics Dashboard", 
      description: "Detailed analytics view coming soon. For now, use the export feature for data analysis." 
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-12 h-12 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="bg-slate-50 min-h-screen pb-20">
        <Navbar />

        <main className="container mx-auto px-4 pt-24">
        {/* Admin Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-6">
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">Admin Control</h1>
            <p className="text-slate-500 mt-1">Manage users, approve projects, and monitor growth.</p>
          </div>

          <div className="flex bg-white p-1.5 rounded-3xl shadow-sm border border-slate-100 overflow-x-auto whitespace-nowrap scrollbar-hide">
            <Button variant={activeTab === 'overview' ? 'default' : 'ghost'} onClick={() => setActiveTab('overview')} className="rounded-2xl px-6 h-12 font-bold"><LayoutDashboard className="w-4 h-4 mr-2" /> Overview</Button>
            <Button variant={activeTab === 'projects' ? 'default' : 'ghost'} onClick={() => setActiveTab('projects')} className="rounded-2xl px-6 h-12 font-bold flex items-center">
              <Package className="w-4 h-4 mr-2" />
              Under Review
              {pendingProjects.length > 0 && <Badge className="ml-2 bg-primary/20 text-primary border-none">{pendingProjects.length}</Badge>}
            </Button>
            <Button variant={activeTab === 'users' ? 'default' : 'ghost'} onClick={() => setActiveTab('users')} className="rounded-2xl px-6 h-12 font-bold"><UsersIcon className="w-4 h-4 mr-2" /> Accounts</Button>
            <Button variant={activeTab === 'payouts' ? 'default' : 'ghost'} onClick={() => setActiveTab('payouts')} className="rounded-2xl px-6 h-12 font-bold flex items-center">
              <IndianRupee className="w-4 h-4 mr-2" />
              Payouts
              {stats.pendingWithdrawals > 0 && <Badge className="ml-2 bg-orange-100 text-orange-600 border-none">{stats.pendingWithdrawals}</Badge>}
            </Button>
            <Button variant={activeTab === 'transactions' ? 'default' : 'ghost'} onClick={() => setActiveTab('transactions')} className="rounded-2xl px-6 h-12 font-bold"><ShoppingBag className="w-4 h-4 mr-2" /> Ledger</Button>
            <Button variant={activeTab === 'inquiries' ? 'default' : 'ghost'} onClick={() => setActiveTab('inquiries')} className="rounded-2xl px-6 h-12 font-bold flex items-center">
              <MessageCircle className="w-4 h-4 mr-2" />
              Inquiries
              {inquiries.filter(i => i.status === 'pending').length > 0 && <Badge className="ml-2 bg-red-100 text-red-600 border-none">{inquiries.filter(i => i.status === 'pending').length}</Badge>}
            </Button>
          </div>
        </div>

        {activeTab === 'overview' && (stats && (
          <div className="space-y-10">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Platform Users', value: stats.totalUsers, icon: UsersIcon, color: 'text-blue-600', bg: 'bg-blue-50', onClick: () => setActiveTab('users') },
                { label: 'Total Volume', value: `₹${stats.totalRevenue.toLocaleString()}`, icon: IndianRupee, color: 'text-green-600', bg: 'bg-green-50', onClick: () => setActiveTab('transactions') },
                { label: 'Net Commission', value: `₹${stats.commission.toLocaleString()}`, icon: TrendingUp, color: 'text-primary', bg: 'bg-blue-50', onClick: () => setActiveTab('transactions') },
                { label: 'Escrow Funds', value: `₹${stats.totalPendingPayouts.toLocaleString()}`, icon: ShieldCheck, color: 'text-orange-600', bg: 'bg-orange-50', onClick: () => setActiveTab('users') },
              ].map((s, i) => (
                <Card
                  key={i}
                  className={`border-none shadow-sm rounded-3xl cursor-pointer hover:scale-[1.03] transition-transform ${s.onClick ? 'active:scale-95' : ''}`}
                  onClick={s.onClick}
                >
                  <CardContent className="p-8">
                    <div className={`w-14 h-14 rounded-2xl ${s.bg} ${s.color} flex items-center justify-center mb-6`}>
                      <s.icon className="w-8 h-8" />
                    </div>
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
                    <p className="text-3xl font-black text-slate-900">{s.value}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="border-none shadow-sm rounded-3xl bg-white p-8">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-bold">Platform Health</h3>
                <Button 
                  variant="ghost" 
                  className="text-primary font-bold"
                  onClick={() => handleExportReport()}
                  disabled={loading}
                >
                  Export Report <ArrowUpRight className="ml-2 w-4 h-4" />
                </Button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="space-y-6">
                  <p className="text-sm text-slate-500">Global control node for marketplace operations. Manage user tiering, project verification, and financial settlements.</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-xs font-bold text-slate-400">Total Transactions</p>
                      <p className="text-2xl font-black">{transactions.length}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-xs font-bold text-slate-400">Avg Comm/Sale</p>
                      <p className="text-2xl font-black">₹{(stats.commission / (transactions.length || 1)).toFixed(0)}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-3xl p-8 border border-blue-100">
                  <div className="mb-6">
                    <Badge className="bg-blue-100 text-blue-700 border-none mb-4">System Monitor</Badge>
                    <h4 className="text-xl font-bold mb-2 text-slate-900">Platform Analytics</h4>
                    <p className="text-slate-600 text-sm mb-4">Real-time system health and performance metrics.</p>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 bg-white rounded-xl border">
                      <span className="text-sm font-medium text-slate-700">Active Sessions</span>
                      <Badge className="bg-green-100 text-green-700">{allUsers.filter(u => u.lastLogin?.seconds > Date.now()/1000 - 3600).length} Online</Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-white rounded-xl border">
                      <span className="text-sm font-medium text-slate-700">Queue Processing</span>
                      <Badge className="bg-orange-100 text-orange-700">{pendingProjects.length} Pending</Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-white rounded-xl border">
                      <span className="text-sm font-medium text-slate-700">Revenue Today</span>
                      <Badge className="bg-blue-100 text-blue-700">₹{transactions.filter(t => new Date(t.createdAt?.seconds * 1000).toDateString() === new Date().toDateString()).reduce((sum, t) => sum + (t.amount || 0), 0).toLocaleString()}</Badge>
                    </div>
                  </div>
                  <Button 
                     className="w-full mt-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                     onClick={() => handleViewAnalytics()}
                   >
                     View Detailed Analytics
                   </Button>
                </div>
              </div>
            </Card>
          </div>
        ))}

        {activeTab === 'projects' && (
          <div className="space-y-8">
            {/* Pending Approvals Table */}
            {pendingProjects.length > 0 && (
              <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white border-l-4 border-l-orange-500">
                <CardHeader className="p-8 border-b bg-orange-50/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-2xl font-black">Review Queue</CardTitle>
                      <CardDescription>Projects awaiting platform verification.</CardDescription>
                    </div>
                    <Badge className="bg-orange-100 text-orange-600 px-4 py-1.5 rounded-xl font-black">{pendingProjects.length} PENDING</Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="px-8 py-5 text-xs font-black text-slate-400 uppercase">Project</TableHead>
                        <TableHead className="text-xs font-black text-slate-400 uppercase">Seller</TableHead>
                        <TableHead className="text-xs font-black text-slate-400 uppercase">Details</TableHead>
                        <TableHead className="text-xs font-black text-slate-400 uppercase">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingProjects.map(p => (
                        <TableRow key={p.id}>
                          <TableCell className="px-8 py-6">
                            <div className="flex items-center space-x-4">
                              <div className="w-12 h-12 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                                <Image
                                  src={p.thumbnailUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${p.id}`}
                                  alt={p.title}
                                  width={48}
                                  height={48}
                                  className="object-cover w-full h-full"
                                />
                              </div>
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-900 line-clamp-1">{p.title}</span>
                                <span className="text-[10px] font-black text-primary uppercase tracking-widest">{p.category}</span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm font-medium text-slate-500">{p.sellerName}</TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" onClick={() => setSelectedProject(p)} className="rounded-xl border border-slate-200">
                              <Eye className="w-4 h-4 mr-2" /> View Details
                            </Button>
                          </TableCell>
                          <TableCell className="px-8 space-x-2">
                            <Button size="sm" onClick={() => handleApprove(p.id)} disabled={actionLoading === p.id} className="bg-green-600 hover:bg-green-700 rounded-xl px-4 font-bold">Approve</Button>
                            <Button variant="ghost" size="sm" onClick={() => { setSelectedProject(p); setShowRejectDialog(true); }} disabled={actionLoading === p.id} className="text-red-500 hover:bg-red-50 rounded-xl px-4 font-bold">Reject</Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            {/* Inventory Table (All Active Projects with Stats) */}
            <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white">
              <CardHeader className="p-8 border-b bg-slate-50/50 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-2xl font-black">Project Inventory</CardTitle>
                  <CardDescription>Performance tracking for all live projects.</CardDescription>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="bg-primary/10 text-primary rounded-xl px-4 py-2 flex items-center space-x-2">
                    <ShoppingBag className="w-4 h-4" />
                    <span className="font-black text-sm">{allProjects.filter(p => p.status === 'active').length} ACTIVE</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="px-8 py-5 text-xs font-black text-slate-400 uppercase">Details</TableHead>
                      <TableHead className="text-xs font-black text-slate-400 uppercase">Status</TableHead>
                      <TableHead className="text-xs font-black text-slate-400 uppercase">Buyers</TableHead>
                      <TableHead className="text-xs font-black text-slate-400 uppercase">Pending Payout</TableHead>
                      <TableHead className="text-xs font-black text-slate-400 uppercase text-right px-8">Net Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allProjects.map(p => (
                      <TableRow key={p.id}>
                        <TableCell className="px-8 py-6">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
                              <Image
                                src={p.thumbnailUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${p.id}`}
                                alt={p.title}
                                width={40}
                                height={40}
                                className="object-cover w-full h-full"
                              />
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-900 line-clamp-1">{p.title}</span>
                              <span className="text-[10px] text-slate-400 font-bold uppercase">{p.sellerName}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={`rounded-full px-3 py-0.5 text-[10px] font-black ${p.status === 'active' ? 'bg-green-100 text-green-700' : p.status === 'rejected' ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>
                            {p.status?.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <UsersIcon className="w-3 h-3 text-slate-400" />
                            <span className="font-bold text-slate-700">{p.salesCount || 0}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-bold">
                          <div className="flex items-center space-x-2">
                            <span className="text-orange-600">₹{(p.pendingPayout || 0).toLocaleString()}</span>
                            {p.pendingPayout > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[10px] font-black border-orange-200 text-orange-600 hover:bg-orange-50 rounded-lg"
                                onClick={() => handleReleaseProjectRevenue(p.id, p.sellerId, p.pendingPayout)}
                                disabled={actionLoading === p.id}
                              >
                                {actionLoading === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Release'}
                              </Button>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right px-8 font-black text-primary">₹{(p.totalRevenue || 0).toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === 'users' && (
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white">
            <CardHeader className="p-8 border-b bg-slate-50/50 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-2xl font-black">User Directory</CardTitle>
                <CardDescription>Manage platform roles and access levels.</CardDescription>
              </div>
              <div className="relative w-72">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input placeholder="Search users by name or email..." className="pl-12 h-12 rounded-2xl border-none bg-white shadow-inner" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="px-8 py-5 text-xs font-black text-slate-400 uppercase">User Identity</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Portfolio</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Pending Payout</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Role</TableHead>
                    <TableHead className="text-right px-8 text-xs font-black text-slate-400 uppercase">Management</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allUsers.map(u => (
                    <TableRow key={u.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell className="px-8 py-6">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 rounded-full border-4 border-slate-100 bg-slate-200 overflow-hidden">
                            <img src={u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.email}`} alt="" />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900">{u.fullName || 'New Member'}</span>
                            <span className="text-xs text-slate-400">{u.email}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-1 font-black text-slate-700">
                          <Package className="w-4 h-4 text-primary" />
                          {(u.totalSales || 0).toLocaleString()} S
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-1 font-black text-orange-600">
                          <IndianRupee className="w-4 h-4" />
                          {(u.pendingBalance || 0).toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`rounded-full px-4 py-1 font-bold ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : u.role === 'seller' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                          {u.role?.toUpperCase() || 'USER'}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-8 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleUserRoleChange(u.id, u.role === 'admin' ? 'user' : 'admin')}
                            className={`h-10 w-10 flex items-center justify-center rounded-xl border transition-colors ${u.role === 'admin' ? 'bg-purple-50 text-purple-600 border-purple-100' : 'bg-white text-slate-500 border-slate-200 hover:text-purple-600 hover:border-purple-100'}`}
                            title="Toggle Admin Role"
                          >
                            <ShieldCheck className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => handleUserRoleChange(u.id, u.role === 'seller' ? 'user' : 'seller')}
                            className={`h-10 w-10 flex items-center justify-center rounded-xl border transition-colors ${u.role === 'seller' ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-white text-slate-500 border-slate-200 hover:text-blue-600 hover:border-blue-100'}`}
                            title="Toggle Seller Role"
                          >
                            <Package className="w-5 h-5" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Payouts Tab */}
        {activeTab === 'payouts' && (
          <Card className="border-none shadow-xl rounded-[2.5rem] bg-white overflow-hidden">
            <CardHeader className="p-10 border-b border-slate-50">
              <CardTitle className="text-3xl font-black text-slate-900">Withdrawal Requests</CardTitle>
              <CardDescription>Process payments to sellers' bank accounts.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="px-8 py-5 text-xs font-black text-slate-400 uppercase">Seller</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Bank Account Details</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Amount</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Status</TableHead>
                    <TableHead className="text-right px-8 text-xs font-black text-slate-400 uppercase">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawals.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="py-20 text-center text-slate-400 font-bold">No withdrawal requests found.</TableCell></TableRow>
                  ) : (
                    withdrawals.map(w => (
                      <TableRow key={w.id} className="hover:bg-slate-50/20 transition-colors">
                        <TableCell className="px-8 py-6">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900">{w.sellerName}</span>
                            <span className="text-xs text-slate-400">{w.sellerEmail}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col text-xs space-y-1">
                            <div className="flex items-center space-x-2">
                              <Building className="w-3 h-3 text-slate-400" />
                              <span className="font-bold text-slate-700">{w.bankDetails.bankName}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <CreditCard className="w-3 h-3 text-slate-400" />
                              <span className="text-slate-500">{w.bankDetails.accountNumber}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest bg-slate-100 self-start px-2 rounded">IFSC: {w.bankDetails.ifscCode}</div>
                          </div>
                        </TableCell>
                        <TableCell className="font-black text-lg">₹{w.amount.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge className={`rounded-full px-3 py-1 font-bold ${w.status === 'completed' ? 'bg-green-100 text-green-700' :
                            w.status === 'rejected' ? 'bg-red-100 text-red-700' :
                              'bg-orange-100 text-orange-700'
                            }`}>
                            {w.status?.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-8 text-right space-x-2">
                          {w.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="rounded-xl text-red-600 hover:bg-red-50"
                                disabled={actionLoading === w.id}
                                onClick={() => handleRejectWithdrawal(w.id, w.sellerId, w.amount)}
                              >
                                Reject
                              </Button>
                              <Button
                                size="sm"
                                className="rounded-xl px-5"
                                disabled={actionLoading === w.id}
                                onClick={() => handleApproveWithdrawal(w.id, w.sellerId, w.amount)}
                              >
                                {actionLoading === w.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Release Payout'}
                              </Button>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {activeTab === 'transactions' && (
          <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white">
            <CardHeader className="p-8 border-b bg-slate-50/50 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-2xl font-black">Platform Ledger</CardTitle>
                <CardDescription>Real-time audit log of all financial movements.</CardDescription>
              </div>
              <Badge className="bg-green-100 text-green-700 font-black px-4 py-2 rounded-xl">₹{stats.totalRevenue.toLocaleString()} TOTAL VOLUME</Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="px-8 py-5 text-xs font-black text-slate-400 uppercase">Item/Type</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Parties</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Amount</TableHead>
                    <TableHead className="text-xs font-black text-slate-400 uppercase">Fees/Comm</TableHead>
                    <TableHead className="text-right px-8 text-xs font-black text-slate-400 uppercase">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="py-20 text-center text-slate-400 font-bold">No transactions recorded yet.</TableCell></TableRow>
                  ) : (
                    transactions.map(t => (
                      <TableRow key={t.id} className="hover:bg-slate-50/20 transition-colors">
                        <TableCell className="px-8 py-6">
                          <div className="flex items-center space-x-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${t.type === 'payout' ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'}`}>
                              {t.type === 'payout' ? <Banknote className="w-5 h-5" /> : <ShoppingBag className="w-5 h-5" />}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-900">{t.projectTitle}</span>
                              <span className="text-[10px] text-slate-400 font-black tracking-widest uppercase">{t.type || 'sale'}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col text-xs">
                            {t.type !== 'payout' && (
                              <div className="flex items-center space-x-1">
                                <span className="font-bold text-blue-600">B:</span>
                                <span className="text-slate-500">{t.buyerEmail || 'Anonymous'}</span>
                              </div>
                            )}
                            <div className="flex items-center space-x-1">
                              <span className="font-bold text-green-600">S:</span>
                              <span className="text-slate-500">{t.sellerName || t.sellerId?.substring(0, 10)}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className={`font-black ${t.type === 'payout' ? 'text-orange-600' : 'text-slate-900'}`}>
                          {t.type === 'payout' ? '-' : ''}₹{t.amount?.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-slate-400 font-bold">
                          {t.type === 'payout' ? '0' : `₹${t.commission?.toLocaleString()}`}
                        </TableCell>
                        <TableCell className="px-8 text-right">
                          <Badge className="bg-green-100 text-green-700 border-none font-black text-[10px] rounded-full px-3 py-1">COMPLETED</Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* User Inquiries Section */}
        {activeTab === 'inquiries' && (
          <div className="space-y-6">
            {/* Inquiries Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Card className="border-none shadow-sm rounded-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center">
                    <MessageCircle className="w-5 h-5 mr-2 text-blue-600" />
                    Total Inquiries
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-slate-900">{inquiries.length}</div>
                  <p className="text-sm text-slate-500 mt-1">All user questions and contact forms</p>
                </CardContent>
              </Card>
              
              <Card className="border-none shadow-sm rounded-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center">
                    <AlertCircle className="w-5 h-5 mr-2 text-orange-600" />
                    Pending Response
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-orange-600">{inquiries.filter(i => i.status === 'pending').length}</div>
                  <p className="text-sm text-slate-500 mt-1">Awaiting admin response</p>
                </CardContent>
              </Card>
              
              <Card className="border-none shadow-sm rounded-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center">
                    <CheckCircle className="w-5 h-5 mr-2 text-green-600" />
                    Responded
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-600">{inquiries.filter(i => i.status === 'responded').length}</div>
                  <p className="text-sm text-slate-500 mt-1">Already addressed</p>
                </CardContent>
              </Card>
            </div>

            {/* Inquiries List */}
            <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white">
              <CardHeader className="p-8 border-b bg-slate-50/50 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-2xl font-black">User Inquiries</CardTitle>
                  <CardDescription>Manage user questions and contact form submissions</CardDescription>
                </div>
                <Badge className="bg-blue-100 text-blue-700 font-black px-4 py-2 rounded-xl">
                  {inquiries.filter(i => i.status === 'pending').length} New
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="px-8 py-5 text-xs font-black text-slate-400 uppercase">User/Type</TableHead>
                      <TableHead className="text-xs font-black text-slate-400 uppercase">Subject</TableHead>
                      <TableHead className="text-xs font-black text-slate-400 uppercase">Message</TableHead>
                      <TableHead className="text-xs font-black text-slate-400 uppercase">Status</TableHead>
                      <TableHead className="text-right px-8 text-xs font-black text-slate-400 uppercase">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inquiries.length === 0 ? (
                      <TableRow><TableCell colSpan={5} className="py-20 text-center text-slate-400 font-bold">No inquiries yet.</TableCell></TableRow>
                    ) : (
                      inquiries.map(inquiry => (
                        <TableRow key={inquiry.id} className="hover:bg-slate-50/20 transition-colors">
                          <TableCell className="px-8 py-6">
                            <div className="flex items-center space-x-3">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                                inquiry.type === 'question' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'
                              }`}>
                                {inquiry.type === 'question' ? <MessageCircle className="w-5 h-5" /> : <Mail className="w-5 h-5" />}
                              </div>
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-900">{inquiry.name || inquiry.userName || 'Anonymous'}</span>
                                <span className="text-[10px] text-slate-400 font-black tracking-widest uppercase">
                                  {inquiry.type === 'question' ? 'FAQ Question' : 'Contact Form'}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-900 text-sm">{inquiry.subject || 'General Question'}</span>
                              <span className="text-xs text-slate-500">{inquiry.userEmail || inquiry.email}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm text-slate-700 line-clamp-2 max-w-md">{inquiry.question || inquiry.message}</p>
                          </TableCell>
                          <TableCell>
                            <Badge className={
                              inquiry.status === 'pending' 
                                ? 'bg-orange-100 text-orange-700 border-none font-black text-[10px] rounded-full px-3 py-1'
                                : 'bg-green-100 text-green-700 border-none font-black text-[10px] rounded-full px-3 py-1'
                            }>
                              {inquiry.status === 'pending' ? 'PENDING' : 'RESPONDED'}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-8 text-right">
                            <div className="flex justify-end space-x-2">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="rounded-xl text-xs"
                                onClick={() => handleRespondToInquiry(inquiry)}
                              >
                                {inquiry.status === 'pending' ? 'Respond' : 'View'}
                              </Button>
                              {inquiry.status === 'pending' && (
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="rounded-xl text-xs text-slate-500"
                                  onClick={() => handleMarkAsResponded(inquiry.id, inquiry.type)}
                                >
                                  Mark Done
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        )}

      </main>

      {/* Project Details Dialog */}
      <Dialog open={!!selectedProject && !showRejectDialog} onOpenChange={(open) => !open && setSelectedProject(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-[2rem]">
          {selectedProject && (
            <>
              <DialogHeader>
                <DialogTitle className="text-2xl font-black">{selectedProject.title}</DialogTitle>
                <DialogDescription>Review details for {selectedProject.sellerName} ({selectedProject.sellerEmail})</DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-6">
                <div className="space-y-6">
                  {selectedProject.thumbnailUrl && (
                    <div className="relative aspect-video rounded-2xl overflow-hidden border border-slate-200">
                      <Image
                        src={selectedProject.thumbnailUrl}
                        alt="Thumbnail"
                        fill
                        className="object-cover"
                      />
                    </div>
                  )}
                  <div className="p-4 bg-slate-50 rounded-2xl border">
                    <h4 className="text-xs font-black uppercase text-slate-400 mb-2">Description</h4>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{selectedProject.description}</p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl border">
                    <h4 className="text-xs font-black uppercase text-slate-400 mb-2">Tech Stack</h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedProject.techStacks?.map((tech: string) => (
                        <Badge key={tech} className="bg-white border-slate-200 text-slate-700">{tech}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl border">
                    <h4 className="text-xs font-black uppercase text-slate-400 mb-2">Installation Guide</h4>
                    <pre className="text-xs font-mono bg-slate-900 text-slate-300 p-4 rounded-xl overflow-x-auto whitespace-pre-wrap">
                      {selectedProject.installGuide}
                    </pre>
                  </div>
                </div>
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border">
                      <h4 className="text-xs font-black uppercase text-slate-400 mb-1">Pricing</h4>
                      <p className="text-xl font-black text-primary">₹{selectedProject.price}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border">
                      <h4 className="text-xs font-black uppercase text-slate-400 mb-1">Category</h4>
                      <p className="text-sm font-bold uppercase tracking-tighter">{selectedProject.category}</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Button variant="outline" className="w-full justify-start h-12 rounded-xl" asChild>
                      <a href={selectedProject.driveLink} target="_blank"><LinkIcon className="w-4 h-4 mr-3 text-blue-500" /> View Source Code (Drive)</a>
                    </Button>
                    {selectedProject.documentationLink && (
                      <Button variant="outline" className="w-full justify-start h-12 rounded-xl" asChild>
                        <a href={selectedProject.documentationLink} target="_blank"><FileText className="w-4 h-4 mr-3 text-indigo-500" /> View Documentation (Drive)</a>
                      </Button>
                    )}
                    <Button variant="outline" className="w-full justify-start h-12 rounded-xl" asChild>
                      <a href={selectedProject.youtubeUrl} target="_blank"><Youtube className="w-4 h-4 mr-3 text-red-500" /> Watch Demo (YouTube)</a>
                    </Button>
                    <Button variant="outline" className="w-full justify-start h-12 rounded-xl" asChild>
                      <a href={`tel:${selectedProject.supportPhone}`}><Phone className="w-4 h-4 mr-3 text-green-500" /> Test Support: {selectedProject.supportPhone}</a>
                    </Button>
                  </div>
                  <div className="p-4 bg-orange-50 rounded-2xl border border-orange-100">
                    <h4 className="text-xs font-black uppercase text-orange-600 mb-2">AI Verification Stats</h4>
                    <div className="flex items-center space-x-2">
                      <Terminal className="w-4 h-4 text-orange-400" />
                      <span className="text-sm font-bold">Conf. Score: {selectedProject.plagiarismScore}%</span>
                    </div>
                  </div>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setSelectedProject(null)} className="rounded-xl px-6">Close</Button>
                <Button variant="ghost" onClick={() => setShowRejectDialog(true)} className="rounded-xl px-6 text-red-500 hover:bg-red-50">Reject with Reason</Button>
                <Button onClick={() => handleApprove(selectedProject.id)} className="rounded-xl px-8 bg-green-600 hover:bg-green-700">Approve Project</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Reason Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent className="rounded-[2rem]">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-red-600">Rejection Reason</DialogTitle>
            <DialogDescription>Please provide a detailed reason for rejecting this project. This will be visible to the seller.</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="e.g. Drive link is not public, description lacks detail, codebase contains errors..."
              className="min-h-[120px] rounded-2xl"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleReject} disabled={actionLoading === selectedProject?.id} className="rounded-xl bg-red-600 hover:bg-red-700 px-8">Confirm Rejection</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </ErrorBoundary>
  );
}
