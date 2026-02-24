"use client";

import { useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ShoppingBag,
  Package,
  IndianRupee,
  TrendingUp,
  Clock,
  Star,
  ChevronRight,
  Plus,
  Wallet,
  ArrowUpRight,
  History,
  Loader2,
  AlertCircle,
  Building,
  CreditCard,
  Banknote
} from 'lucide-react';
import { auth, db } from '@/lib/firebase/config';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, onSnapshot, orderBy, limit, doc, updateDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function UserDashboard() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [myProjects, setMyProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [showBankDialog, setShowBankDialog] = useState(false);
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);

  const [bankForm, setBankForm] = useState({
    accountHolder: '',
    accountNumber: '',
    ifscCode: '',
    bankName: ''
  });
  const [withdrawAmount, setWithdrawAmount] = useState('');

  const { toast } = useToast();

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      try {
        if (u) {
          setUser(u);

          // 1. Fetch Profile for Wallet Balance
          const unsubProfile = onSnapshot(doc(db, 'users', u.uid), (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setProfile(data);
            if (data.bankDetails) {
              setBankForm(data.bankDetails);
            }
          }
        });

        let buyerTrans: any[] = [];
        let sellerTrans: any[] = [];
        let withdrawalTrans: any[] = [];

        const recomputeTransactions = () => {
          const merged = [...buyerTrans, ...sellerTrans, ...withdrawalTrans]
            .reduce((acc: any[], item: any) => {
              if (!acc.find((t) => t._mergeKey === item._mergeKey)) {
                acc.push(item);
              }
              return acc;
            }, [])
            .sort((a, b) => {
              const timeA = a.createdAt?.seconds || 0;
              const timeB = b.createdAt?.seconds || 0;
              return timeB - timeA;
            })
            .slice(0, 5);
          setTransactions(merged);
        };

        const qBuyerTrans = query(
          collection(db, 'transactions'),
          where('buyerId', '==', u.uid)
        );
        const unsubBuyerTrans = onSnapshot(qBuyerTrans,
          (snapshot) => {
            buyerTrans = snapshot.docs.map(d => ({ id: d.id, _mergeKey: `buyer-${d.id}`, ...d.data() } as any));
            recomputeTransactions();
          },
          (error: any) => {
            console.error("Dashboard Buyer Transaction Error:", error);
          }
        );

        const qSellerTrans = query(
          collection(db, 'transactions'),
          where('sellerId', '==', u.uid)
        );
        const unsubSellerTrans = onSnapshot(qSellerTrans,
          (snapshot) => {
            sellerTrans = snapshot.docs.map(d => ({ id: d.id, _mergeKey: `seller-${d.id}`, ...d.data() } as any));
            recomputeTransactions();
          },
          (error: any) => {
            console.error("Dashboard Seller Transaction Error:", error);
          }
        );

        const qWithdrawals = query(
          collection(db, 'withdrawals'),
          where('sellerId', '==', u.uid)
        );
        const unsubWithdrawals = onSnapshot(qWithdrawals,
          (snapshot) => {
            withdrawalTrans = snapshot.docs.map(d => ({
              id: d.id,
              _mergeKey: `withdrawal-${d.id}`,
              type: 'withdrawal',
              status: d.data().status || 'pending',
              amount: d.data().amount || 0,
              createdAt: d.data().createdAt,
              projectTitle: 'Withdrawal Request',
              sellerId: u.uid
            }));
            recomputeTransactions();
          },
          (error: any) => {
            console.error("Dashboard Withdrawals Error:", error);
          }
        );

        // 3. Fetch My Projects (For Sales Context)
        const qProjects = query(collection(db, 'projects'), where('sellerId', '==', u.uid));
        const unsubProjects = onSnapshot(qProjects,
          (snapshot) => {
            setMyProjects(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
            setLoading(false);
          },
          (error) => {
            console.error("Dashboard Projects Listener Error:", error);
            setLoading(false);
          }
        );

        return () => {
          unsubProfile();
          unsubBuyerTrans();
          unsubSellerTrans();
          unsubWithdrawals();
          unsubProjects();
        };
        } else {
          setLoading(false);
        }
      } catch (error) {
        console.error('Error initializing dashboard:', error);
        toast({
          variant: "destructive",
          title: "Dashboard Error",
          description: "Failed to load dashboard. Please try refreshing the page.",
        });
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, [toast]);

  const handleSaveBankDetails = async () => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        bankDetails: bankForm
      });
      toast({
        title: "Success",
        description: "Bank details updated successfully.",
      });
      setShowBankDialog(false);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    }
  };

  const handleRequestWithdrawal = async () => {
    if (!user || !profile) return;
    const amount = Number(withdrawAmount);

    if (isNaN(amount) || amount <= 0) {
      toast({ variant: "destructive", title: "Invalid Amount", description: "Please enter a valid amount." });
      return;
    }

    if (amount > (profile.walletBalance || 0)) {
      toast({ variant: "destructive", title: "Insufficient Balance", description: "You cannot withdraw more than your wallet balance." });
      return;
    }

    if (!profile.bankDetails?.accountNumber) {
      toast({ variant: "destructive", title: "Bank Details Missing", description: "Please add your bank details first." });
      setShowBankDialog(true);
      return;
    }

    setWithdrawLoading(true);
    try {
      // 1. Create Withdrawal Request
      await addDoc(collection(db, 'withdrawals'), {
        sellerId: user.uid,
        sellerName: profile.fullName || user.displayName,
        sellerEmail: user.email,
        amount: amount,
        bankDetails: profile.bankDetails,
        status: 'pending',
        createdAt: serverTimestamp()
      });

      // 2. Deduct from balance and move to pending
      await updateDoc(doc(db, 'users', user.uid), {
        walletBalance: (profile.walletBalance || 0) - amount,
        pendingBalance: (profile.pendingBalance || 0) + amount
      });

      toast({
        title: "Withdrawal Requested",
        description: `Your request for ₹${amount.toLocaleString()} has been submitted.`,
      });
      setShowWithdrawDialog(false);
      setWithdrawAmount('');
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Withdrawal Failed",
        description: error.message,
      });
    } finally {
      setWithdrawLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-12 h-12 text-primary animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-4">
        <h1 className="text-2xl font-bold">Please sign in to view your dashboard</h1>
        <Button asChild className="rounded-full px-8">
          <Link href="/login">Login Now</Link>
        </Button>
      </div>
    );
  }

  const stats = [
    { label: 'Purchased', value: profile?.purchaseCount || 0, icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Live Projects', value: myProjects.length, icon: Package, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Total Sales', value: profile?.totalSales || 0, icon: TrendingUp, color: 'text-primary', bg: 'bg-blue-50' },
    { label: 'Avg Rating', value: '4.9', icon: Star, color: 'text-yellow-600', bg: 'bg-yellow-50' },
  ];

  return (
    <div className="bg-slate-50 min-h-screen pb-20">
      <Navbar />

      <main className="container mx-auto px-4 pt-24">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-6">
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">Personal Hub</h1>
            <p className="text-slate-500 mt-1">Hello, {profile?.fullName || user.displayName}! Here's your platform activity.</p>
          </div>
          <div className="flex items-center space-x-3">
            <Button asChild variant="outline" className="rounded-2xl border-slate-200 bg-white h-12 px-6 font-bold shadow-sm">
              <Link href="/marketplace">Explore Marketplace</Link>
            </Button>
            <Button asChild className="rounded-2xl h-12 px-6 font-bold shadow-lg shadow-primary/20">
              <Link href="/dashboard/seller/upload"><Plus className="w-4 h-4 mr-2" /> Sell New Project</Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Col: Main Stats & Wallet */}
          <div className="lg:col-span-2 space-y-8">
            <Card className="border-none shadow-xl rounded-[2.5rem] bg-slate-900 text-white overflow-hidden relative">
              <CardContent className="p-10 flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
                <div className="relative z-10">
                  <p className="text-slate-400 font-bold uppercase tracking-widest text-xs mb-2">Available Balance</p>
                  <h2 className="text-6xl font-black tracking-tighter">₹{(profile?.walletBalance || 0).toLocaleString()}</h2>
                  <div className="flex flex-wrap items-center mt-6 gap-3 justify-center md:justify-start">
                    <Badge className="bg-green-500/20 text-green-400 border-none font-black px-3 py-1">READY TO WITHDRAW</Badge>
                    <div className="flex items-center space-x-2 bg-white/5 px-3 py-1 rounded-full border border-white/10">
                      <Clock className="w-3 h-3 text-orange-400" />
                      <span className="text-[10px] text-slate-300 font-bold uppercase tracking-tight">Pending: ₹{(profile?.pendingBalance || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-3 w-full md:w-auto relative z-10">
                  <Button
                    onClick={() => setShowWithdrawDialog(true)}
                    className="bg-white text-slate-900 hover:bg-slate-100 rounded-2xl h-14 px-8 font-black text-lg shadow-xl"
                  >
                    Withdraw Funds
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setShowBankDialog(true)}
                    className="text-slate-400 hover:text-white font-bold"
                  >
                    {profile?.bankDetails ? 'Update Bank Details' : 'Add Payment Method'}
                  </Button>
                </div>
              </CardContent>
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-[100px] -mr-32 -mt-32"></div>
              <div className="absolute bottom-0 left-0 w-40 h-40 bg-blue-500/10 rounded-full blur-[80px] -ml-20 -mb-20"></div>
            </Card>

            {/* Stats Mini Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats.map((s, i) => (
                <Card key={i} className="border-none shadow-sm rounded-3xl bg-white p-6">
                  <div className={`w-10 h-10 rounded-xl ${s.bg} ${s.color} flex items-center justify-center mb-4`}>
                    <s.icon className="w-5 h-5" />
                  </div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
                  <p className="text-xl font-black text-slate-900">{s.value}</p>
                </Card>
              ))}
            </div>

            {/* Recent Activity List */}
            <Card className="border-none shadow-sm rounded-3xl bg-white overflow-hidden">
              <CardHeader className="p-8 border-b border-slate-50 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-xl font-black text-slate-900">Recent Transactions</CardTitle>
                  <CardDescription>Track purchases, sales, and payouts in one place.</CardDescription>
                </div>
                <Button variant="ghost" className="text-primary font-bold rounded-xl" asChild>
                  <Link href="/dashboard/buyer/purchases">See All <ArrowUpRight className="ml-2 w-4 h-4" /></Link>
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-50">
                  {transactions.length === 0 ? (
                    <div className="p-20 text-center text-slate-400 font-medium">
                      {transactions.length === 0 && !loading ? "No transactions found. Items will appear once you purchase or add an index." : "Checking for updates..."}
                    </div>
                  ) : (
                    transactions.map(t => {
                      const isSale = t.type === 'purchase' && t.sellerId === user?.uid;
                      const isPurchase = t.type === 'purchase' && t.buyerId === user?.uid;
                      const label = t.type === 'payout'
                        ? 'PAYOUT'
                        : t.type === 'withdrawal'
                          ? 'WITHDRAWAL'
                          : isSale
                            ? 'SALE'
                            : 'PURCHASE';
                      const statusText = (t.status || 'completed').toString().toUpperCase();
                      const badgeColor = t.status === 'pending'
                        ? 'bg-orange-100 text-orange-700'
                        : 'bg-green-100 text-green-700';

                      return (
                      <div key={`${t.type}-${t.id}`} className="p-6 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 bg-primary/5 rounded-2xl flex items-center justify-center text-primary font-black text-xs border border-primary/10">LOG</div>
                          <div>
                            <p className="font-bold text-slate-900 leading-tight">{t.projectTitle || 'Transaction'}</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter mt-1">{t.createdAt ? new Date(t.createdAt.seconds * 1000).toLocaleDateString() : 'Just now'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400 font-black tracking-widest mb-1">{label}</p>
                          <p className="font-black text-slate-900 tracking-tight">₹{Number(t.amount || 0).toLocaleString()}</p>
                          <Badge className={`${badgeColor} border-none font-black text-[10px] rounded-full px-3`}>{statusText}</Badge>
                        </div>
                      </div>
                    )})
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Col: Seller Overview & Quick Actions */}
          <div className="space-y-8">
            <Card className="border-none shadow-sm rounded-3xl bg-white p-8">
              <h3 className="text-xl font-black text-slate-900 mb-6 flex items-center">
                <TrendingUp className="w-5 h-5 mr-3 text-primary" />
                Sales Insights
              </h3>
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-2">My Best Listing</p>
                  {myProjects.length > 0 ? (
                    <>
                      <p className="font-bold text-slate-900 truncate">{myProjects[0].title}</p>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t">
                        <span className="text-xs font-bold text-slate-500">{myProjects[0].salesCount || 0} Sales</span>
                        <span className="text-sm font-black text-primary">₹{(myProjects[0].totalRevenue || 0).toLocaleString()}</span>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-400 italic">No projects listed yet.</p>
                  )}
                </div>

                <div className="space-y-4">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Digital Merchant</p>
                  <div className="flex items-center space-x-3 p-4 bg-blue-50/50 rounded-2xl border border-blue-100">
                    <History className="w-5 h-5 text-primary" />
                    <p className="text-[10px] text-slate-500 leading-tight">Your wallet is updated instantly after every successful buyer transaction.</p>
                  </div>
                </div>

                <Button className="w-full rounded-2xl h-12 shadow-sm border-slate-200" variant="outline" asChild>
                  <Link href="/dashboard/seller/my-projects">Manage Listings</Link>
                </Button>
              </div>
            </Card>

            <Card className="border-none shadow-xl rounded-3xl bg-primary text-white p-8 overflow-hidden relative">
              <div className="relative z-10">
                <h4 className="text-xl font-black mb-2">Become Pro</h4>
                <p className="text-slate-100/70 text-sm mb-6">Unlock priority support and lower commission rates with our Pro Merchant tier.</p>
                <Button className="w-full bg-slate-900 text-white hover:bg-slate-800 rounded-2xl h-12 font-bold border-none shadow-lg">
                  Upgrade Hub
                </Button>
              </div>
              <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
            </Card>
          </div>
        </div>
      </main>

      {/* Bank Details Dialog */}
      <Dialog open={showBankDialog} onOpenChange={setShowBankDialog}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Bank Account Details</DialogTitle>
            <DialogDescription>Payments will be sent to this account upon withdrawal approval.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase">Account Holder Name</Label>
              <Input
                placeholder="Legal Name"
                className="rounded-xl h-12"
                value={bankForm.accountHolder}
                onChange={(e) => setBankForm({ ...bankForm, accountHolder: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase">Account Number</Label>
              <Input
                placeholder="XXXXXXXXXXXXXXXX"
                className="rounded-xl h-12"
                value={bankForm.accountNumber}
                onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase">IFSC Code</Label>
                <Input
                  placeholder="SBIN00XXXXX"
                  className="rounded-xl h-12"
                  value={bankForm.ifscCode}
                  onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase">Bank Name</Label>
                <Input
                  placeholder="e.g. SBI"
                  className="rounded-xl h-12"
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowBankDialog(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleSaveBankDetails} className="rounded-xl px-8 font-bold">Save Details</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdrawal Dialog */}
      <Dialog open={showWithdrawDialog} onOpenChange={setShowWithdrawDialog}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <div className="w-16 h-16 bg-blue-100 text-primary rounded-full flex items-center justify-center mb-4">
              <Banknote className="w-8 h-8" />
            </div>
            <DialogTitle className="text-2xl font-black">Request Withdrawal</DialogTitle>
            <DialogDescription>Submit your funds for processing. Transfers usually take 1-3 business days.</DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Available to Withdraw</span>
                <span className="text-lg font-black text-slate-900">₹{(profile?.walletBalance || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center h-4">
                <span className="text-[10px] text-slate-400">Locked in Review</span>
                <span className="text-[10px] font-bold text-slate-500">₹{(profile?.pendingBalance || 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Withdrawal Amount (₹)</Label>
              <div className="relative">
                <Input
                  type="number"
                  placeholder="Enter amount"
                  className="rounded-2xl h-16 text-2xl font-black pl-8"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                />
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xl">₹</div>
              </div>
              <p className="text-[10px] text-slate-500">Platform commission of 2% applies to manual withdrawals.</p>
            </div>

            {!profile?.bankDetails && (
              <div className="p-4 bg-orange-50 border border-orange-100 rounded-2xl flex items-start space-x-3">
                <AlertCircle className="w-5 h-5 text-orange-600 shrink-0" />
                <p className="text-xs text-orange-800">You need to add bank details before you can withdraw.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowWithdrawDialog(false)} className="rounded-xl">Cancel</Button>
            <Button
              onClick={handleRequestWithdrawal}
              disabled={withdrawLoading || !profile?.bankDetails}
              className="rounded-xl px-10 h-14 font-black text-lg shadow-lg shadow-primary/20"
            >
              {withdrawLoading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : 'Confirm Withdrawal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
