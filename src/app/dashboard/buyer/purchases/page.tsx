"use client";

import { useEffect, useMemo, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, Code, Star, MoreVertical, Search, Filter, Loader2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { auth, db } from '@/lib/firebase/config';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function BuyerPurchasesPage() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setPurchases([]);
        setLoading(false);
        return;
      }

      const q = query(
        collection(db, 'transactions'),
        where('buyerId', '==', user.uid),
        where('type', '==', 'purchase')
      );

      const unsubTrans = onSnapshot(q, (snapshot) => {
        const docs = snapshot.docs
          .map(d => ({ id: d.id, ...d.data() } as any))
          .sort((a, b) => {
            const timeA = a.createdAt?.seconds || 0;
            const timeB = b.createdAt?.seconds || 0;
            return timeB - timeA;
          });
        setPurchases(docs);
        setLoading(false);
      }, () => {
        setLoading(false);
      });

      return () => unsubTrans();
    });

    return () => unsubAuth();
  }, []);

  const filteredPurchases = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return purchases;
    return purchases.filter(item =>
      String(item.projectTitle || '').toLowerCase().includes(term) ||
      String(item.sellerName || '').toLowerCase().includes(term)
    );
  }, [purchases, search]);

  const formatDate = (createdAt: any) => {
    if (!createdAt?.seconds) return 'Just now';
    return new Date(createdAt.seconds * 1000).toLocaleDateString();
  };

  const formatCurrency = (value: any) => `₹${Number(value || 0).toLocaleString()}`;

  const handleOpenInvoice = (purchase: any) => {
    setSelectedInvoice(purchase);
    setInvoiceOpen(true);
  };

  const handlePrintInvoice = (invoice: any) => {
    if (!invoice) return;
    const invoiceHtml = `
      <html>
        <head>
          <title>Invoice ${invoice.id}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; padding: 32px; }
            h1 { font-size: 24px; margin-bottom: 8px; }
            .meta { color: #64748b; font-size: 12px; margin-bottom: 24px; }
            .section { margin-bottom: 24px; }
            .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #94a3b8; }
            .value { font-size: 14px; font-weight: 600; margin-top: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            th, td { text-align: left; padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
            th { background: #f8fafc; color: #475569; text-transform: uppercase; font-size: 11px; letter-spacing: 0.06em; }
            .total { font-size: 16px; font-weight: 700; }
          </style>
        </head>
        <body>
          <h1>Invoice</h1>
          <div class="meta">Invoice ID: ${invoice.id}</div>
          <div class="section">
            <div class="label">Purchase Date</div>
            <div class="value">${formatDate(invoice.createdAt)}</div>
          </div>
          <div class="section">
            <div class="label">Buyer</div>
            <div class="value">${invoice.buyerName || 'Buyer'}</div>
            <div class="value">${invoice.buyerEmail || '-'}</div>
          </div>
          <div class="section">
            <div class="label">Seller</div>
            <div class="value">${invoice.sellerName || '-'}</div>
            ${invoice.supportPhone ? `<div class="label" style="margin-top: 8px;">Support Phone</div><div class="value">${invoice.supportPhone}</div>` : ''}
          </div>
          <div class="section">
            <div class="label">Project</div>
            <div class="value">${invoice.projectTitle || '-'}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${invoice.projectTitle || 'Project Purchase'}</td>
                <td>${formatCurrency(invoice.amount)}</td>
              </tr>
              <tr>
                <td>Platform Commission</td>
                <td>${formatCurrency(invoice.commission)}</td>
              </tr>
              <tr>
                <td class="total">Total Paid</td>
                <td class="total">${formatCurrency(invoice.amount)}</td>
              </tr>
            </tbody>
          </table>
          <div class="section">
            <div class="label">Payment Reference</div>
            <div class="value">Order: ${invoice.razorpayOrderId || '-'}</div>
            <div class="value">Payment: ${invoice.razorpayPaymentId || '-'}</div>
          </div>
          <div class="section">
            <div class="label">Status</div>
            <div class="value">${(invoice.status || 'completed').toString().toUpperCase()}</div>
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.open();
    printWindow.document.write(invoiceHtml);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  return (
    <div className="bg-slate-50 min-h-screen">
      <Navbar userRole="buyer" />
      
      <main className="container mx-auto px-4 pt-24 pb-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4">
          <div>
            <h1 className="text-3xl font-headline font-bold text-slate-900">My Purchases</h1>
            <p className="text-muted-foreground text-sm">Download your projects and manage your collection.</p>
          </div>
          <div className="flex items-center space-x-2">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Find a purchase..." 
                className="bg-white border rounded-full py-2 pl-10 pr-4 text-sm w-full outline-none focus:ring-1 focus:ring-primary"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <Button variant="outline" size="icon" className="rounded-full bg-white">
              <Filter className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {loading && (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2" />
              Loading purchases...
            </div>
          )}
          {!loading && filteredPurchases.map((item) => (
            <Card key={item.id} className="border-none shadow-sm rounded-3xl overflow-hidden bg-white group">
              <CardContent className="p-0 flex flex-col md:flex-row h-full">
                <div className="relative w-full md:w-72 aspect-video md:aspect-auto overflow-hidden bg-slate-100">
                  <Image
                    src={item.projectThumbnail || `https://api.dicebear.com/7.x/shapes/svg?seed=${item.projectId || item.id}`}
                    alt={item.projectTitle}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="flex-1 p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex space-x-2">
                        <Badge variant="secondary" className="bg-slate-100 text-slate-500 border-none font-bold text-[10px]">#PURCHASED</Badge>
                        <Badge className={`${item.status === 'pending' ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'} hover:bg-green-100 border-none font-bold text-[10px]`}>
                          {(item.status || 'completed').toString().toUpperCase()}
                        </Badge>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-1 group-hover:text-primary transition-colors">{item.projectTitle}</h3>
                    <p className="text-sm text-slate-400 font-medium">
                      Purchased on {formatDate(item.createdAt)} • ₹{Number(item.amount || 0).toLocaleString()}
                    </p>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row items-center gap-3 mt-6">
                    {item.driveLink ? (
                      <Button asChild className="w-full sm:w-auto rounded-full bg-primary hover:bg-primary/90 h-11 px-6 font-bold shadow-lg shadow-primary/20">
                        <a href={item.driveLink} target="_blank" rel="noreferrer">
                          <Code className="w-4 h-4 mr-2" /> Download Source Code
                        </a>
                      </Button>
                    ) : (
                      <Button className="w-full sm:w-auto rounded-full bg-primary hover:bg-primary/90 h-11 px-6 font-bold shadow-lg shadow-primary/20" disabled>
                        <Code className="w-4 h-4 mr-2" /> Download Source Code
                      </Button>
                    )}
                    <Button variant="outline" className="w-full sm:w-auto rounded-full border-slate-200 h-11 px-6 font-bold" asChild>
                      <Link href={`/projects/${item.projectId}`}>
                        <FileText className="w-4 h-4 mr-2 text-slate-400" /> Documentation
                      </Link>
                    </Button>
                    <Button variant="ghost" className="w-full sm:w-auto rounded-full text-yellow-600 hover:text-yellow-700 hover:bg-yellow-50 h-11 font-bold" asChild>
                      <Link href={`/projects/${item.projectId}`}>
                        <Star className="w-4 h-4 mr-2" /> Rate & Review
                      </Link>
                    </Button>
                    <Button variant="outline" className="w-full sm:w-auto rounded-full border-slate-200 h-11 px-6 font-bold" onClick={() => handleOpenInvoice(item)}>
                      <Download className="w-4 h-4 mr-2 text-slate-400" /> Invoice
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {!loading && filteredPurchases.length === 0 && (
          <div className="text-center py-32 space-y-4">
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-300">
              <Download className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold">No purchases yet</h2>
            <p className="text-muted-foreground max-w-sm mx-auto">Explore our marketplace and find the perfect project for your needs.</p>
            <Button asChild className="rounded-full h-12 px-8">
              <Link href="/marketplace">Go to Marketplace</Link>
            </Button>
          </div>
        )}
      </main>

      <Dialog open={invoiceOpen} onOpenChange={setInvoiceOpen}>
        <DialogContent className="rounded-3xl max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">Invoice</DialogTitle>
            <DialogDescription>Download a copy for your records.</DialogDescription>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Invoice ID</p>
                  <p className="text-sm font-bold text-slate-900 mt-2">{selectedInvoice.id}</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Purchase Date</p>
                  <p className="text-sm font-bold text-slate-900 mt-2">{formatDate(selectedInvoice.createdAt)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-white rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Buyer</p>
                  <p className="text-sm font-bold text-slate-900 mt-2">{selectedInvoice.buyerName || 'Buyer'}</p>
                  <p className="text-xs text-slate-500">{selectedInvoice.buyerEmail || '-'}</p>
                </div>
                <div className="p-4 bg-white rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Seller</p>
                  <p className="text-sm font-bold text-slate-900 mt-2">{selectedInvoice.sellerName || '-'}</p>
                </div>
              </div>

              <div className="p-4 bg-white rounded-2xl border border-slate-100">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Project</p>
                <p className="text-sm font-bold text-slate-900 mt-2">{selectedInvoice.projectTitle || '-'}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm font-medium text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(selectedInvoice.amount)}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-medium text-slate-600">
                  <span>Platform Commission</span>
                  <span>{formatCurrency(selectedInvoice.commission)}</span>
                </div>
                <div className="flex items-center justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-100">
                  <span>Total Paid</span>
                  <span>{formatCurrency(selectedInvoice.amount)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Order ID</p>
                  <p className="text-sm font-bold text-slate-900 mt-2">{selectedInvoice.razorpayOrderId || '-'}</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Payment ID</p>
                  <p className="text-sm font-bold text-slate-900 mt-2">{selectedInvoice.razorpayPaymentId || '-'}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="mt-6 flex flex-col sm:flex-row gap-3 sm:justify-between">
            <Button variant="ghost" onClick={() => setInvoiceOpen(false)} className="rounded-xl">Close</Button>
            <Button onClick={() => handlePrintInvoice(selectedInvoice)} className="rounded-xl px-8 font-bold">Download Invoice</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
