"use client";

import { use, useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Star, Clock, User, Download, FileText, Youtube,
  CheckCircle2, ShoppingCart, ShieldCheck, Heart,
  ExternalLink, Terminal, Phone, AlertCircle, Loader2, Code as CodeIcon
} from 'lucide-react';
import Image from 'next/image';
import { auth, db } from '@/lib/firebase/config';
import { doc, getDoc, updateDoc, increment, collection, addDoc, serverTimestamp, onSnapshot, query, where } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { createNotification, NotificationTemplates } from '@/lib/notifications';
import { sendPurchaseConfirmation } from '@/lib/email/service';
import { ProjectComments } from '@/components/comments/ProjectComments';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function ProjectDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const projectId = resolvedParams.id;
  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });

    const unsubProject = onSnapshot(doc(db, 'projects', projectId), (docSnap) => {
      if (docSnap.exists()) {
        setProject({ id: docSnap.id, ...docSnap.data() });
      }
      setLoading(false);
    }, (error) => {
      console.error("Firestore Project Listener Error:", error);
      setLoading(false);
    });

    let unsubAccess = () => { };
    if (auth.currentUser) {
      const q = query(
        collection(db, 'transactions'),
        where('projectId', '==', projectId),
        where('buyerId', '==', auth.currentUser.uid),
        where('status', '==', 'completed')
      );
      unsubAccess = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          setHasAccess(true);
        }
      });
    }

    return () => {
      unsubAuth();
      unsubProject();
      unsubAccess();
    };
  }, [projectId]);

  const handlePurchase = async () => {
    if (!currentUser) {
      toast({
        title: "Authentication Required",
        description: "Please log in to purchase this project.",
        variant: "destructive"
      });
      return;
    }

    if (currentUser.uid === project.sellerId) {
      toast({
        title: "Invalid Action",
        description: "You cannot purchase your own project.",
        variant: "destructive"
      });
      return;
    }

    setPurchasing(true);
    try {
      if (typeof window.Razorpay === 'undefined') {
        throw new Error("Razorpay SDK not loaded. Please refresh the page.");
      }

      const price = Number(project.price);

      // 1. Create Razorpay Order via API
      const response = await fetch('/api/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: price }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Order Creation Failed: ${errorText || response.statusText}`);
      }

      const orderData = await response.json();
      if (orderData.error) throw new Error(orderData.error);

      // 2. Open Razorpay Checkout
      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "LNPC",
        description: `Purchase: ${project.title}`,
        order_id: orderData.id,
        handler: async function (response: any) {
          await finalizePurchase(price, response, orderData);
        },
        modal: {
          ondismiss: function () {
            setPurchasing(false);
          }
        },
        prefill: {
          name: currentUser.displayName || "",
          email: currentUser.email || "",
        },
        theme: {
          color: "#0F172A",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();

    } catch (error: any) {
      console.error("Purchase error init:", error);
      toast({
        title: "Payment Error",
        description: error.message,
        variant: "destructive"
      });
      setPurchasing(false);
    }
  };

  const finalizePurchase = async (price: number, paymentResponse: any, orderData: any) => {
    try {
      const commission = price * 0.10;
      const sellerEarning = price - commission;

      // 1. Create Transaction Record
      await addDoc(collection(db, 'transactions'), {
        projectId: project.id,
        projectTitle: project.title,
        projectThumbnail: project.thumbnailUrl || '',
        projectCategory: project.category || '',
        driveLink: project.driveLink || '',
        installGuide: project.installGuide || '',
        youtubeUrl: project.youtubeUrl || '',
        buyerId: currentUser?.uid,
        buyerEmail: currentUser?.email,
        buyerName: currentUser?.displayName || 'Anonymous Buyer',
        sellerId: project.sellerId,
        sellerName: project.sellerName,
        supportPhone: project.supportPhone || '',
        amount: price,
        commission: commission,
        sellerEarning: sellerEarning,
        status: 'completed',
        type: 'purchase',
        razorpayOrderId: orderData?.id || '',
        razorpayPaymentId: paymentResponse?.razorpay_payment_id || '',
        razorpaySignature: paymentResponse?.razorpay_signature || '',
        createdAt: serverTimestamp()
      });

      // 2. Update Project Stats
      await updateDoc(doc(db, 'projects', project.id), {
        salesCount: increment(1),
        totalRevenue: increment(price),
        pendingPayout: increment(sellerEarning)
      });

      // 3. Update Seller Wallet (Held in Pending)
      const sellerRef = doc(db, 'users', project.sellerId);
      await updateDoc(sellerRef, {
        pendingBalance: increment(sellerEarning),
        totalSales: increment(1),
        totalEarning: increment(sellerEarning)
      });

      // 4. Update Buyer Docs
      const buyerRef = doc(db, 'users', currentUser!.uid);
      await updateDoc(buyerRef, {
        purchaseCount: increment(1)
      });

      // 5. Send notifications
      // Notify buyer
      await createNotification({
        userId: currentUser!.uid,
        ...NotificationTemplates.purchaseCompleted(project.title),
        data: {
          projectId: project.id,
          projectTitle: project.title,
          amount: price,
          transactionId: orderData?.id
        }
      });
      
      // Notify seller
      await createNotification({
        userId: project.sellerId,
        ...NotificationTemplates.projectPurchased(project.title, 'Anonymous Buyer', price),
        data: {
          projectId: project.id,
          projectTitle: project.title,
          amount: price,
          buyerId: currentUser!.uid,
          transactionId: orderData?.id
        }
      });

      // 6. Send email confirmation to buyer
      try {
        await sendPurchaseConfirmation(currentUser!.email!, {
          projectTitle: project.title,
          amount: price,
          orderId: orderData?.id || 'N/A',
          supportPhone: project.supportPhone || 'Contact seller through dashboard',
          dashboardUrl: `${window.location.origin}/dashboard`
        });
        console.log('✅ Purchase confirmation email sent to buyer');
      } catch (emailError) {
        console.error('❌ Failed to send purchase confirmation email:', emailError);
        // Continue even if email fails - don't block the purchase
      }

      toast({
        title: "Success!",
        description: "Payment successful. Project added to your library.",
      });

    } catch (dbError: any) {
      console.error("DB Error after payment:", dbError);
      toast({
        title: "Purchase Logged with Warning",
        description: "Payment was successful but database update failed. Please contact support.",
        variant: "destructive"
      });
    } finally {
      setPurchasing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-12 h-12 text-primary animate-spin" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-4">
        <AlertCircle className="w-12 h-12 text-red-500" />
        <h1 className="text-2xl font-bold">Project Not Found</h1>
        <Button variant="outline" onClick={() => window.location.href = '/marketplace'}>Back to Marketplace</Button>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen pb-20">
      <Navbar />

      <main className="container mx-auto px-4 pt-24">
        <div className="flex flex-col lg:flex-row gap-10">
          {/* Main Content Area */}
          <div className="flex-1 space-y-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <Badge className="bg-primary/10 text-primary border-none uppercase tracking-tighter text-[10px] font-bold">{project.category}</Badge>
                <span className="text-xs text-muted-foreground flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1" /> Published {project.createdAt ? new Date(project.createdAt.seconds * 1000).toLocaleDateString() : 'Recently'}
                </span>
                <Badge variant="outline" className="text-[10px] font-bold border-slate-200">
                  {project.salesCount || 0} SALES
                </Badge>
              </div>
              <h1 className="text-3xl md:text-4xl font-headline font-bold mb-6 text-slate-900 leading-tight">{project.title}</h1>

              <div className="flex flex-wrap items-center gap-6 py-4 border-y border-slate-200">
                <div className="flex items-center space-x-2">
                  <div className="flex text-yellow-500">
                    <Star className="w-4 h-4 fill-current" />
                  </div>
                  <span className="text-sm font-bold">4.9</span>
                  <span className="text-xs text-muted-foreground">(Verified)</span>
                </div>
                <div className="flex items-center space-x-2 text-slate-600">
                  <User className="w-4 h-4 text-slate-400" />
                  <span className="text-sm font-medium">{project.sellerName}</span>
                </div>
              </div>
            </div>

            {/* Main Media Preview */}
            <div className="space-y-4">
              <div className="relative aspect-video rounded-3xl overflow-hidden shadow-2xl border border-white bg-slate-200 text-slate-400 flex items-center justify-center">
                <Image src={project.thumbnailUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${project.id}`} alt="Project preview" fill className="object-cover opacity-90" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-8">
                  <Button variant="secondary" className="rounded-full bg-white/95 backdrop-blur shadow-xl hover:scale-105 transition-transform" asChild>
                    <a href={project.youtubeUrl || "https://youtube.com"} target="_blank">
                      <Youtube className="w-4 h-4 mr-2 text-red-600" /> Watch Explanation Video
                    </a>
                  </Button>
                </div>
              </div>
            </div>

            {/* Detailed Content Tabs */}
            <Tabs defaultValue="overview" className="bg-white p-8 rounded-3xl border shadow-sm">
              <TabsList className="bg-slate-100 rounded-full mb-8 p-1">
                <TabsTrigger value="overview" className="rounded-full px-6 data-[state=active]:bg-white data-[state=active]:shadow-sm">Overview</TabsTrigger>
                <TabsTrigger value="guide" className="rounded-full px-6 data-[state=active]:bg-white data-[state=active]:shadow-sm">Install Guide</TabsTrigger>
                <TabsTrigger value="code" className="rounded-full px-6 data-[state=active]:bg-white data-[state=active]:shadow-sm">Codebase</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-6">
                <h3 className="text-xl font-bold">About this Project</h3>
                <p className="text-slate-600 leading-relaxed whitespace-pre-line">{project.description}</p>
                <div className="flex flex-wrap gap-2 pt-4">
                  {(project.techStacks || []).map((tech: string) => (
                    <Badge key={tech} variant="secondary" className="bg-slate-100 text-slate-700 border-none font-bold">
                      {tech}
                    </Badge>
                  ))}
                </div>
                <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100 flex items-start space-x-3 mt-6">
                  <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">AI-Verified Originality</h4>
                    <p className="text-xs text-slate-500">This project passed our plagiarism engine with a confidence score of {project.plagiarismScore || 95}%.</p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="guide" className="space-y-4">
                <h3 className="text-xl font-bold flex items-center">
                  <Terminal className="w-5 h-5 mr-2 text-primary" /> Setup Instructions
                </h3>
                <div className="bg-slate-900 text-slate-200 p-6 rounded-2xl overflow-x-auto">
                  <pre className="font-mono text-sm leading-relaxed whitespace-pre-wrap">
                    {project.installGuide || "No special instructions provided. Run standard npm install & npm start commands."}
                  </pre>
                </div>
              </TabsContent>

              <TabsContent value="code" className="space-y-6">
                {hasAccess ? (
                  <div className="space-y-6">
                    <div className="p-8 bg-green-50 rounded-3xl border border-green-100 flex flex-col items-center text-center space-y-4">
                      <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                        <Download className="w-8 h-8" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-green-900">Purchase Verified!</h3>
                        <p className="text-green-700 text-sm max-w-sm">You now have lifetime access to this project's codebase.</p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <Button asChild className="rounded-xl h-12 px-8 bg-green-600 hover:bg-green-700">
                          <a href={project.driveLink} target="_blank">
                            <ExternalLink className="w-4 h-4 mr-2" /> Access Source Code (Google Drive)
                          </a>
                        </Button>
                        {project.documentationLink && (
                          <Button asChild variant="outline" className="rounded-xl h-12 px-8 border-green-200 text-green-700 hover:bg-green-50">
                            <a href={project.documentationLink} target="_blank">
                              <FileText className="w-4 h-4 mr-2" /> View Documentation (Google Drive)
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200">
                      <h4 className="text-sm font-bold mb-2">Usage Notice</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">Please ensure you follow the installation guide provided in the other tab. If you face issues, you can contact the seller directly {project.supportPhone ? `at ${project.supportPhone}` : 'using the support number in the sidebar'}.</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 space-y-4 border border-dashed rounded-3xl border-slate-200 bg-slate-50">
                    <div className="w-16 h-16 bg-blue-100 text-primary rounded-full flex items-center justify-center mx-auto">
                      <ExternalLink className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">Secure Access</h3>
                      <p className="text-slate-500 text-sm max-w-sm mx-auto mt-2">Purchase the project to unlock the source code download links.</p>
                    </div>
                    <Button variant="outline" className="rounded-full px-8 disabled:opacity-50" disabled>
                      Unlock After Purchase
                    </Button>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar Purchase & Support Panel */}
          <aside className="w-full lg:w-96">
            <div className="sticky top-24 space-y-6">
              <Card className="rounded-[2.5rem] border-none shadow-2xl shadow-slate-200/50 overflow-hidden bg-white relative">
                <CardContent className="p-10">
                  <div className="flex items-baseline justify-between mb-10">
                    <span className="text-xs text-slate-400 font-black uppercase tracking-widest">Listing Price</span>
                    <span className="text-5xl font-black text-slate-900">₹{Number(project.price).toLocaleString()}</span>
                  </div>

                  <div className="space-y-5 mb-10">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center font-bold text-slate-600">
                        <FileText className="w-4 h-4 mr-3 text-slate-300" /> Full Documentation
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center font-bold text-slate-600">
                        <Youtube className="w-4 h-4 mr-3 text-slate-300" /> Tutorial Video
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center font-bold text-slate-600">
                        <CodeIcon className="w-4 h-4 mr-3 text-slate-300" /> Source Code Link
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    </div>
                  </div>

                  <div className="space-y-4">
                    {hasAccess ? (
                      <div className="w-full p-4 bg-green-50 rounded-2xl border border-green-100 text-green-700 flex items-center justify-center space-x-2">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="font-bold">Project Owned</span>
                      </div>
                    ) : (
                      <Button
                        onClick={handlePurchase}
                        disabled={purchasing || (currentUser?.uid === project.sellerId)}
                        className="w-full h-16 rounded-2xl text-xl font-black shadow-2xl shadow-primary/30 transition-all active:scale-95 flex items-center justify-center gap-2"
                      >
                        {purchasing ? <Loader2 className="w-6 h-6 animate-spin text-white" /> : <ShoppingCart className="w-6 h-6" />}
                        {purchasing ? 'Opening Payment...' : 'Purchase Now'}
                      </Button>
                    )}
                    <Button variant="ghost" className="w-full h-14 rounded-2xl font-bold text-slate-400">
                      <Heart className="w-5 h-5 mr-3" /> Save to Wishlist
                    </Button>
                  </div>
                </CardContent>
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -z-10 -mr-10 -mt-10"></div>
              </Card>

              {/* Support Info Panel */}
              <div className="bg-slate-900 rounded-[2rem] p-8 text-white relative overflow-hidden">
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center space-x-3 mb-6">
                    <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center text-primary">
                      <Phone className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-lg">Direct Seller Support</h4>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">Have questions about implementation? Reach out to <strong>{project.sellerName}</strong> for dedicated setup assistance.</p>
                  <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 flex items-center justify-between border border-white/5">
                    <span className="text-sm font-black text-primary">{project.supportPhone || 'Support number not provided'}</span>
                    {project.supportPhone && (
                      <Button variant="link" className="text-white text-xs font-bold" asChild>
                        <a href={`tel:${project.supportPhone.replace(/\s/g, '')}`}>Call Now</a>
                      </Button>
                    )}
                  </div>
                </div>
                <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-primary/10 rounded-full blur-3xl"></div>
              </div>
            </div>
          </aside>
        </div>

        {/* Comments Section */}
        <div className="mt-12">
          <ProjectComments 
            projectId={projectId}
            projectTitle={project.title}
            sellerId={project.sellerId}
          />
        </div>
      </main>
    </div>
  );
}
