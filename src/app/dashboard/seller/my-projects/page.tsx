"use client";

import { useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import Link from 'next/link';
import Image from 'next/image';
import { Package, Plus, Search, Filter, MoreHorizontal, ExternalLink, Edit3, Trash2, AlertCircle, Clock, CheckCircle, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { auth, db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';

export default function MyProjectsPage() {
    const [projects, setProjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedRejection, setSelectedRejection] = useState<any | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const { toast } = useToast();

    const handleDeleteProject = async (projectId: string, title: string) => {
        if (!confirm(`Are you sure you want to delete "${title}"? This action cannot be undone.`)) return;

        setDeletingId(projectId);
        try {
            await deleteDoc(doc(db, 'projects', projectId));
            toast({
                title: "Project Deleted",
                description: "Your listing has been permanently removed.",
            });
        } catch (error: any) {
            toast({
                variant: "destructive",
                title: "Delete Failed",
                description: error.message,
            });
        } finally {
            setDeletingId(null);
        }
    };

    useEffect(() => {
        const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
            if (user) {
                const q = query(collection(db, 'projects'), where('sellerId', '==', user.uid));
                const unsubscribeProjects = onSnapshot(q, (snapshot) => {
                    const projectData = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));
                    setProjects(projectData.sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
                    setLoading(false);
                }, (error) => {
                    console.error("Error fetching projects:", error);
                    setLoading(false);
                });

                return () => unsubscribeProjects();
            } else {
                setLoading(false);
            }
        });

        return () => unsubscribeAuth();
    }, []);

    const getStatusBadge = (project: any) => {
        switch (project.status) {
            case 'active':
                return <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-none px-3 py-1 rounded-full text-[10px] font-black tracking-wider"><CheckCircle className="w-3 h-3 mr-1" /> LIVE</Badge>;
            case 'pending':
                return <Badge className="bg-orange-100 text-orange-600 hover:bg-orange-100 border-none px-3 py-1 rounded-full text-[10px] font-black tracking-wider"><Clock className="w-3 h-3 mr-1" /> PENDING</Badge>;
            case 'rejected':
                return (
                    <div className="flex flex-col items-start gap-1">
                        <Badge className="bg-red-100 text-red-600 hover:bg-red-100 border-none px-3 py-1 rounded-full text-[10px] font-black tracking-wider cursor-pointer" onClick={() => setSelectedRejection(project)}>
                            <AlertCircle className="w-3 h-3 mr-1" /> REJECTED
                        </Badge>
                        <button className="text-[9px] font-black text-red-400 hover:text-red-600 underline" onClick={() => setSelectedRejection(project)}>View Reason</button>
                    </div>
                );
            default:
                return <Badge className="bg-slate-100 text-slate-500 border-none px-3 py-1 rounded-full text-[10px] font-black tracking-wider">{project.status?.toUpperCase() || 'UNKNOWN'}</Badge>;
        }
    };

    return (
        <div className="bg-slate-50 min-h-screen pb-20">
            <Navbar />

            <main className="container mx-auto px-4 pt-24">
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4">
                    <div>
                        <h1 className="text-3xl font-headline font-bold text-slate-900 tracking-tight">My Listings</h1>
                        <p className="text-slate-500 text-sm mt-1">Manage, edit and monitor your project performance.</p>
                    </div>
                    <Button asChild className="rounded-full shadow-lg shadow-primary/20 h-12 px-6">
                        <Link href="/dashboard/seller/upload">
                            <Plus className="w-5 h-5 mr-2" /> List New Project
                        </Link>
                    </Button>
                </div>

                <Card className="border-none shadow-sm rounded-3xl bg-white overflow-hidden">
                    <CardHeader className="border-b bg-slate-50/50 p-6 md:p-8">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="relative flex-1 max-w-md">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <Input
                                    placeholder="Search your listings..."
                                    className="pl-10 h-11 rounded-xl border-slate-200 focus-visible:ring-primary shadow-sm bg-white"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <Badge variant="outline" className="rounded-xl border-slate-200 h-11 px-6 font-bold flex items-center bg-white shadow-sm">
                                    Total: {projects.length}
                                </Badge>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        {loading ? (
                            <div className="p-20 text-center">
                                <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                                <p className="text-slate-400 text-sm">Loading your masterpieces...</p>
                            </div>
                        ) : projects.length === 0 ? (
                            <div className="p-20 text-center flex flex-col items-center">
                                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                                    <Package className="w-10 h-10 text-slate-300" />
                                </div>
                                <h3 className="text-xl font-bold text-slate-900 mb-2">No projects listed yet</h3>
                                <p className="text-slate-500 max-w-xs mx-auto mb-8">
                                    Start your selling journey by uploading your first high-quality project.
                                </p>
                                <Button asChild className="rounded-full px-8 h-12 shadow-xl shadow-primary/10">
                                    <Link href="/dashboard/seller/upload">Upload Now</Link>
                                </Button>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50/50 border-b">
                                        <tr>
                                            <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Project</th>
                                            <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Status</th>
                                            <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Pricing</th>
                                            <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Pending Payout</th>
                                            <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {projects.map((project) => (
                                            <tr key={project.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="px-8 py-6">
                                                    <div className="flex items-center space-x-4">
                                                        {project.thumbnailUrl ? (
                                                            <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200">
                                                                <Image
                                                                    src={project.thumbnailUrl}
                                                                    alt={project.title}
                                                                    width={56}
                                                                    height={56}
                                                                    className="object-cover w-full h-full"
                                                                />
                                                            </div>
                                                        ) : (
                                                            <div className={`w-14 h-14 ${project.status === 'rejected' ? 'bg-red-50 text-red-400 border-red-100' : 'bg-primary/5 text-primary border-primary/10'} rounded-2xl flex items-center justify-center border font-bold uppercase`}>
                                                                {project.category?.substring(0, 3) || 'PRJ'}
                                                            </div>
                                                        )}
                                                        <div>
                                                            <p className="font-bold text-slate-900 leading-tight">{project.title}</p>
                                                            <p className="text-xs text-slate-400 mt-1 uppercase tracking-wider font-medium">{project.category}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-6">
                                                    {getStatusBadge(project)}
                                                </td>
                                                <td className="px-6 py-6 font-mono font-bold text-slate-900 text-lg">
                                                    ₹{project.price?.toLocaleString()}
                                                </td>
                                                <td className="px-6 py-6">
                                                    <div className="flex flex-col">
                                                        <span className="text-lg font-black text-orange-600">₹{(project.pendingPayout || 0).toLocaleString()}</span>
                                                        <span className="text-[10px] text-slate-400 font-bold uppercase">Locked in Review</span>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-6">
                                                    <div className="flex items-center justify-end space-x-2">
                                                        <Button asChild variant="ghost" size="icon" className="h-10 w-10 border border-slate-100 rounded-xl hover:bg-slate-50">
                                                            <Link href={`/projects/${project.id}`}>
                                                                <ExternalLink className="w-4 h-4 text-slate-500" />
                                                            </Link>
                                                        </Button>
                                                        <Button asChild variant="ghost" size="icon" className="h-10 w-10 border border-slate-100 rounded-xl hover:bg-slate-50">
                                                            <Link href={`/dashboard/seller/edit/${project.id}`}>
                                                                <Edit3 className="w-4 h-4 text-slate-500" />
                                                            </Link>
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-10 w-10 border border-slate-100 rounded-xl hover:text-red-500 hover:bg-red-50"
                                                            disabled={deletingId === project.id}
                                                            onClick={() => handleDeleteProject(project.id, project.title)}
                                                        >
                                                            {deletingId === project.id ? (
                                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                            ) : (
                                                                <Trash2 className="w-4 h-4 text-slate-500" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </main>

            {/* Rejection Reason Modal */}
            <Dialog open={!!selectedRejection} onOpenChange={(open) => !open && setSelectedRejection(null)}>
                <DialogContent className="rounded-[2rem]">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black text-red-600">Rejection Feedback</DialogTitle>
                        <DialogDescription>Details on why your project "{selectedRejection?.title}" was not approved.</DialogDescription>
                    </DialogHeader>
                    <div className="py-6">
                        <div className="p-6 bg-red-50 rounded-2xl border border-red-100 text-red-700 space-y-4">
                            <div className="flex items-center space-x-2 font-bold">
                                <AlertCircle className="w-5 h-5" />
                                <span>Note from Administrator:</span>
                            </div>
                            <p className="text-sm leading-relaxed italic">
                                "{selectedRejection?.rejectionReason || 'No specific reason provided. Please ensure all links are valid and content is original.'}"
                            </p>
                        </div>
                        <div className="mt-6 p-4 bg-slate-50 rounded-xl">
                            <h4 className="text-xs font-black uppercase text-slate-400 mb-2">Recommended Actions:</h4>
                            <ul className="text-xs text-slate-500 space-y-1.5 list-disc pl-4">
                                <li>Verify Google Drive link permissions (Must be public)</li>
                                <li>Improve project description and setup guide</li>
                                <li>Ensure YouTube video clearly demonstrates all features</li>
                            </ul>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
