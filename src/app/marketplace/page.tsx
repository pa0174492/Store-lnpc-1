
"use client";

import { useState, useEffect } from 'react';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { Star, Filter, Search, Grid, List, Zap, Loader2, Package } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { recommendProjects } from '@/ai/flows/ai-project-recommendations';

const categories = ["Web Development", "Mobile Apps", "Data Science", "AI/ML", "Blockchain", "Cloud Computing"];
const categoryMap: Record<string, string> = {
  web: "Web Development",
  mobile: "Mobile Apps",
  data: "Data Science",
  ml: "AI/ML",
};

export default function MarketplacePage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [priceRange, setPriceRange] = useState([0, 50000]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [recommendedIds, setRecommendedIds] = useState<string[]>([]);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const normalizeCategory = (value: string) => categoryMap[value] || value;

  // 1. Fetch Real Projects from Firestore
  useEffect(() => {
    const q = query(collection(db, 'projects'), where('status', '==', 'active'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedProjects = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setProjects(fetchedProjects);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 2. Fetch AI Recommendations
  useEffect(() => {
    if (projects.length === 0) return;

    async function getRecommendations() {
      setIsLoadingRecs(true);
      try {
        const result = await recommendProjects({
          browsingHistory: [],
          pastPurchases: [],
          allAvailableProjects: projects.map(p => ({
            id: p.id,
            title: p.title,
            description: p.description,
            category: p.category,
            techStack: p.techStacks || []
          }))
        });
        setRecommendedIds(result.recommendedProjectIds);
      } catch (error) {
        console.error("AI REC ERROR:", error);
      } finally {
        setIsLoadingRecs(false);
      }
    }
    getRecommendations();
  }, [projects]);

  // Filter Logic
  const filteredProjects = projects.filter(project => {
    const matchesSearch = project.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPrice = (project.price || 0) >= priceRange[0] && (project.price || 0) <= priceRange[1];
    const normalizedCategory = normalizeCategory(project.category);
    const matchesCategory = selectedCategories.length === 0 || selectedCategories.includes(normalizedCategory);
    return matchesSearch && matchesPrice && matchesCategory;
  });

  const toggleCategory = (cat: string) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const recommendations = projects.filter(p => recommendedIds.includes(p.id));

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 space-y-4">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
        <p className="text-slate-500 font-bold animate-pulse">Scanning the Marketplace...</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen pb-20">
      <Navbar />

      <main className="container mx-auto px-4 pt-24">
        <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">Project Explorer</h1>
            <p className="text-slate-500 mt-1">Discover verified, high-quality projects for your next big idea.</p>
          </div>
          <div className="bg-white px-4 py-2 rounded-2xl shadow-sm border border-slate-200">
            <span className="text-sm font-bold text-slate-400">Showing {filteredProjects.length} results</span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar */}
          <aside className="w-full lg:w-80 space-y-8 h-fit lg:sticky lg:top-24">
            <Card className="border-none shadow-sm rounded-3xl bg-white p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-black text-xs uppercase tracking-widest text-slate-400">Filters</h3>
                <Filter className="w-4 h-4 text-slate-300" />
              </div>

              <div className="space-y-8">
                <div>
                  <h4 className="text-sm font-bold mb-4 flex items-center">
                    Categories
                  </h4>
                  <div className="space-y-2">
                    {categories.map(cat => (
                      <div key={cat} className="flex items-center space-x-3 group cursor-pointer" onClick={() => toggleCategory(cat)}>
                        <div className={`w-5 h-5 rounded-md border-2 transition-all flex items-center justify-center ${selectedCategories.includes(cat) ? 'bg-primary border-primary' : 'border-slate-200 group-hover:border-primary'}`}>
                          {selectedCategories.includes(cat) && <div className="w-2 h-2 bg-white rounded-full" />}
                        </div>
                        <span className={`text-sm font-medium transition-colors ${selectedCategories.includes(cat) ? 'text-slate-900 font-bold' : 'text-slate-500 group-hover:text-primary'}`}>{cat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-bold">Price Range</h4>
                    <span className="text-[10px] font-black text-primary bg-primary/5 px-2 py-0.5 rounded-full">₹{priceRange[0]} - ₹{priceRange[1]}</span>
                  </div>
                  <Slider
                    value={priceRange}
                    max={50000}
                    step={1000}
                    onValueChange={setPriceRange}
                    className="my-6"
                  />
                </div>

                <Button variant="ghost" className="w-full text-xs text-slate-400 hover:text-red-500" onClick={() => {
                  setSelectedCategories([]);
                  setPriceRange([0, 50000]);
                  setSearchQuery("");
                }}>Clear All Filters</Button>
              </div>
            </Card>
          </aside>

          {/* Main List */}
          <div className="flex-1 space-y-8">
            <div className="flex items-center space-x-4">
              <div className="relative flex-1">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                <Input
                  placeholder="Search by title, technology or seller..."
                  className="pl-14 h-14 rounded-3xl border-none bg-white shadow-sm text-lg placeholder:text-slate-300"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="bg-white p-1 rounded-2xl shadow-sm border border-slate-200 flex space-x-1">
                <Button variant={viewMode === 'grid' ? 'secondary' : 'ghost'} size="icon" className="h-12 w-12 rounded-xl" onClick={() => setViewMode('grid')}><Grid className="w-5 h-5" /></Button>
                <Button variant={viewMode === 'list' ? 'secondary' : 'ghost'} size="icon" className="h-12 w-12 rounded-xl" onClick={() => setViewMode('list')}><List className="w-5 h-5" /></Button>
              </div>
            </div>

            {filteredProjects.length > 0 ? (
              <div className={viewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-8" : "space-y-6"}>
                {filteredProjects.map(project => (
                  <Card key={project.id} className={`${viewMode === 'grid' ? 'flex flex-col' : 'flex flex-row h-64'} border-none shadow-sm hover:shadow-2xl transition-all duration-500 overflow-hidden bg-white rounded-[2.5rem] group`}>
                    <div className={`relative ${viewMode === 'grid' ? 'aspect-[5/4]' : 'w-80 h-full'} overflow-hidden bg-slate-100`}>
                      <Image
                        src={project.thumbnailUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${project.id}`}
                        alt={project.title}
                        fill
                        className="object-cover group-hover:scale-110 transition-transform duration-700 opacity-90"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-end p-6">
                        <Button asChild className="w-full rounded-2xl bg-white text-slate-900 hover:bg-white/90 font-bold shadow-xl">
                          <Link href={`/projects/${project.id}`}>Inspect Code Details</Link>
                        </Button>
                      </div>
                      <div className="absolute top-6 right-6 bg-white/95 backdrop-blur shadow-xl px-4 py-1.5 rounded-2xl text-sm font-black text-primary tracking-tight">₹{project.price?.toLocaleString()}</div>
                    </div>

                    <div className="p-8 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <Badge className="bg-primary/5 text-primary border-none text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">{normalizeCategory(project.category)}</Badge>
                          <div className="flex items-center text-yellow-500 font-black text-sm">
                            <Star className="w-4 h-4 fill-current mr-1" />
                            5.0
                          </div>
                        </div>
                        <h3 className="text-xl font-black text-slate-900 line-clamp-2 leading-tight mb-4 group-hover:text-primary transition-colors">{project.title}</h3>

                        <div className="flex flex-wrap gap-2 mb-6">
                          {(project.techStacks || []).slice(0, 3).map((t: string) => (
                            <span key={t} className="text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-lg">#{t.toUpperCase()}</span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-black text-xs text-slate-400 border border-slate-50 uppercase">
                            {project.sellerName?.[0]}
                          </div>
                          <div>
                            <p className="text-xs font-black text-slate-900">{project.sellerName}</p>
                            <p className="text-[10px] text-slate-400">Top Rated Seller</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="rounded-full bg-slate-50 hover:bg-primary/10 hover:text-primary">
                          <Zap className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-32 bg-white rounded-[3rem] border-4 border-dashed border-slate-50">
                <Package className="w-20 h-20 text-slate-100 mx-auto mb-6" />
                <h2 className="text-3xl font-black text-slate-300">No Projects Found</h2>
                <p className="text-slate-400 font-medium max-w-xs mx-auto mt-2">Adjust your filters or try searching for something else.</p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Recommendations Section */}
      {recommendations.length > 0 && (
        <section className="mt-32 pt-20 border-t bg-white">
          <div className="container mx-auto px-4">
            <div className="flex items-center space-x-4 mb-12">
              <div className="w-12 h-12 bg-primary/10 text-primary rounded-3xl flex items-center justify-center font-black text-xl">AI</div>
              <div>
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">Personalized for You</h2>
                <p className="text-slate-500">Intelligent recommendations based on your profile.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {recommendations.map(p => (
                <Link key={p.id} href={`/projects/${p.id}`} className="group block">
                  <div className="relative aspect-video rounded-[2rem] overflow-hidden bg-slate-100 mb-4 shadow-sm group-hover:shadow-2xl transition-all duration-500">
                    <Image
                      src={p.thumbnailUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${p.id}&backgroundColor=ffffff`}
                      alt={p.title}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-700"
                    />
                    <div className="absolute bottom-4 right-4 bg-white px-3 py-1 rounded-xl text-xs font-black text-primary shadow-lg group-hover:bg-primary group-hover:text-white transition-colors">₹{p.price?.toLocaleString()}</div>
                  </div>
                  <h4 className="font-bold text-slate-900 group-hover:text-primary transition-colors px-2">{p.title}</h4>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
