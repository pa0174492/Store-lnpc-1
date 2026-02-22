"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, ShieldCheck, Zap, TrendingUp, Download, Star, Loader2, Package } from 'lucide-react';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { db } from '@/lib/firebase/config';
import { collection, query, where, limit, onSnapshot } from 'firebase/firestore';
import Navbar from '@/components/layout/Navbar';

export default function LandingPage() {
  const [featuredProjects, setFeaturedProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'projects'),
      where('status', '==', 'active'),
      limit(3)
    );
    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const projects = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setFeaturedProjects(projects);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching featured projects:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 overflow-hidden bg-gradient-to-br from-white to-blue-50">
        <div className="container mx-auto px-4 relative z-10 text-center">
          <div className="inline-flex items-center space-x-2 bg-blue-100 text-blue-700 px-4 py-1.5 rounded-full text-xs font-bold mb-6">
            <Zap className="w-3.5 h-3.5" />
            <span>THE #1 HUB FOR ACADEMIC PROJECTS</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-foreground mb-6 leading-tight">
            Level Up Your Finals With <br />
            <span className="text-primary">Premium Academic Projects</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
            A secure marketplace where students buy and sell high-quality, verified academic projects. Verified documentation, clean code, and full support.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" className="h-14 px-8 rounded-full text-lg font-semibold w-full sm:w-auto shadow-lg shadow-primary/25" asChild>
              <Link href="/marketplace">Start Browsing</Link>
            </Button>
            <Button size="lg" variant="outline" className="h-14 px-8 rounded-full text-lg font-semibold w-full sm:w-auto bg-white hover:bg-slate-50 border-slate-200" asChild>
              <Link href="/register">Become a Seller</Link>
            </Button>
          </div>

          <div className="mt-16 flex items-center justify-center space-x-8 text-muted-foreground">
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-foreground">500+</span>
              <span className="text-xs uppercase tracking-wider">Students</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-foreground">100+</span>
              <span className="text-xs uppercase tracking-wider">Verified Projects</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-bold text-foreground">100%</span>
              <span className="text-xs uppercase tracking-wider">Secure Escrow</span>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Verification Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            <div className="flex flex-col items-center text-center p-8 border border-slate-100 bg-slate-50/30 rounded-3xl hover:shadow-xl hover:shadow-blue-500/5 transition-all">
              <div className="w-16 h-16 bg-blue-100 text-primary rounded-2xl flex items-center justify-center mb-6 shadow-sm">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">Verified Projects</h3>
              <p className="text-muted-foreground text-sm">Every project goes through strict admin review to ensure code quality and a working demo.</p>
            </div>
            <div className="flex flex-col items-center text-center p-8 border border-slate-100 bg-slate-50/30 rounded-3xl hover:shadow-xl hover:shadow-blue-500/5 transition-all">
              <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-2xl flex items-center justify-center mb-6 shadow-sm">
                <TrendingUp className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">AI-Scanned Integrity</h3>
              <p className="text-muted-foreground text-sm">Our AI-powered engine checks every submission for authenticity and structural quality.</p>
            </div>
            <div className="flex flex-col items-center text-center p-8 border border-slate-100 bg-slate-50/30 rounded-3xl hover:shadow-xl hover:shadow-blue-500/5 transition-all">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-2xl flex items-center justify-center mb-6 shadow-sm">
                <Download className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">Instant Delivery</h3>
              <p className="text-muted-foreground text-sm">Download source code and documentation immediately after your secure Razorpay payment.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Projects */}
      <section className="py-20 bg-slate-50/50">
        <div className="container mx-auto px-4">
          <div className="flex items-end justify-between mb-12">
            <div>
              <h2 className="text-3xl md:text-4xl font-headline font-black mb-4 tracking-tight">Recent Live Listings</h2>
              <p className="text-muted-foreground font-medium">Handpicked high-quality projects recently approved by our staff.</p>
            </div>
            <Link href="/marketplace" className="bg-primary text-white rounded-full px-6 py-2.5 text-sm font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-transform">
              Explore LNPC
            </Link>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
              <p className="text-slate-400 font-bold italic">Checking for live projects...</p>
            </div>
          ) : featuredProjects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {featuredProjects.map((project, i) => (
                <Card key={project.id} className="overflow-hidden border-none shadow-sm hover:shadow-[0_20px_50px_rgba(8,_112,_184,_0.1)] transition-all duration-500 group rounded-[2.5rem] bg-white">
                  <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                    <Image
                      src={project.thumbnailUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${project.id}`}
                      alt={project.title}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-700 opacity-90"
                    />
                    <div className="absolute top-6 right-6 bg-white/95 backdrop-blur px-4 py-1.5 rounded-2xl text-sm font-black text-primary shadow-xl">
                      ₹{project.price?.toLocaleString()}
                    </div>
                  </div>
                  <CardHeader className="p-8 pb-4">
                    <div className="flex justify-between items-start mb-4">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary bg-primary/5 px-3 py-1 rounded-full">
                        {project.category}
                      </span>
                      <div className="flex items-center text-yellow-500 text-sm font-black">
                        <Star className="w-4 h-4 fill-current mr-1" />
                        5.0
                      </div>
                    </div>
                    <CardTitle className="text-xl font-bold group-hover:text-primary transition-colors line-clamp-2 leading-tight">
                      {project.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-8 pt-0">
                    <p className="text-sm text-slate-500 line-clamp-2 mb-6 font-medium leading-relaxed">
                      {project.description}
                    </p>
                    <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-50 flex items-center justify-center font-black text-xs text-slate-400 uppercase">
                          {project.sellerName?.[0]}
                        </div>
                        <div>
                          <p className="text-xs font-black text-slate-900">{project.sellerName}</p>
                          <p className="text-[10px] text-slate-400">Verified Seller</p>
                        </div>
                      </div>
                      <Button asChild size="sm" className="rounded-xl h-10 px-6 font-bold">
                        <Link href={`/projects/${project.id}`}>View Code</Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-slate-50/50 rounded-[3rem] border-2 border-dashed border-slate-200">
              <Package className="w-16 h-16 text-slate-200 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-slate-400">No active projects live yet.</h3>
              <p className="text-slate-500 text-sm mt-1">Be the first to list a verified project!</p>
              <Button asChild className="mt-6 rounded-full px-8" variant="outline">
                <Link href="/dashboard/seller/upload">Start Selling</Link>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-16 mb-16">
            <div className="col-span-1 md:col-span-1">
              <div className="flex items-center space-x-3 mb-8">
                <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                  <span className="text-white font-bold text-xl">L</span>
                </div>
                <span className="text-2xl font-black tracking-tight italic">LNPC</span>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed font-medium">
                The premier secure marketplace for verified academic projects. Built by students, for students.
              </p>
              <p className="text-slate-500 text-sm mt-4 font-bold tracking-widest uppercase">lnpc.store</p>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-8">Marketplace</h4>
              <ul className="space-y-4 text-slate-400 text-sm font-medium">
                <li><Link href="/marketplace" className="hover:text-primary transition-colors">Web Development</Link></li>
                <li><Link href="/marketplace" className="hover:text-primary transition-colors">Data Science</Link></li>
                <li><Link href="/marketplace" className="hover:text-primary transition-colors">Mobile Engineering</Link></li>
                <li><Link href="/marketplace" className="hover:text-primary transition-colors">AI & ML</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-8">Resources</h4>
              <ul className="space-y-4 text-slate-400 text-sm font-medium">
                <li><Link href="#" className="hover:text-primary transition-colors">Seller Guide</Link></li>
                <li><Link href="#" className="hover:text-primary transition-colors">Help & Tutorials</Link></li>
                <li><Link href="#" className="hover:text-primary transition-colors">Contact Support</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-8">Stay Updated</h4>
              <p className="text-slate-400 text-sm mb-6 font-medium">Get notified when new verified projects are approved.</p>
              <div className="flex space-x-2">
                <input type="email" placeholder="Email" className="bg-slate-800 border-none rounded-2xl px-5 py-3 text-sm w-full focus:ring-1 focus:ring-primary outline-none" />
                <Button className="rounded-2xl px-6 font-bold shadow-xl shadow-primary/20">Join</Button>
              </div>
            </div>
          </div>
          <div className="pt-10 border-t border-slate-800/50 flex flex-col md:flex-row justify-between items-center text-slate-500 text-xs font-bold gap-4 uppercase tracking-widest">
            <p>© 2026 LNPC Marketplace. All rights reserved.</p>
            <div className="flex space-x-8">
              <Link href="#" className="hover:text-white transition-colors">Privacy Privacy</Link>
              <Link href="#" className="hover:text-white transition-colors">User Terms</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
