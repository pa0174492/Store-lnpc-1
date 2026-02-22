"use client";

import { useState, useEffect, use, useRef } from 'react';
import Navbar from '@/components/layout/Navbar';
import { auth, db } from '@/lib/firebase/config';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Upload,
    X,
    FileText,
    Code,
    Zap,
    ArrowRight,
    Loader2,
    CheckCircle,
    AlertTriangle,
    ShieldCheck,
    Info,
    IndianRupee,
    Youtube,
    Link as LinkIcon,
    Settings,
    Phone,
    ArrowLeft,
    Save
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { aiProjectPlagiarismCheck, AIProjectPlagiarismCheckOutput } from '@/ai/flows/ai-project-plagiarism-check';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

export default function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
    const resolvedParams = use(params);
    const projectId = resolvedParams.id;
    const { toast } = useToast();
    const router = useRouter();

    const categories = ["Web Development", "Mobile Apps", "Data Science", "AI/ML", "Blockchain", "Cloud Computing"];
    const categoryMap: Record<string, string> = {
        web: "Web Development",
        mobile: "Mobile Apps",
        data: "Data Science",
        ml: "AI/ML",
    };
    const [step, setStep] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [fetchingData, setFetchingData] = useState(true);
    const [techStacks, setTechStacks] = useState<string[]>([]);
    const [currentTech, setCurrentTech] = useState('');
    const [isScanning, setIsScanning] = useState(false);
    const [scanResult, setScanResult] = useState<AIProjectPlagiarismCheckOutput | null>(null);
    const [termsAgreed, setTermsAgreed] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Form states
    const [formData, setFormData] = useState({
        title: '',
        category: '',
        price: '',
        description: '',
        youtubeUrl: '',
        driveLink: '',
        documentationLink: '',
        installGuide: '',
        supportPhone: '',
        thumbnailUrl: ''
    });
    const cloudinaryCloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const canUseCloudinary = !!cloudinaryCloudName;

    // Fetch initial project data
    useEffect(() => {
        async function fetchProject() {
            try {
                const docRef = doc(db, 'projects', projectId);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    // Security check: ensure current user owns this project
                    if (auth.currentUser && data.sellerId !== auth.currentUser.uid) {
                        toast({
                            variant: "destructive",
                            title: "Access Denied",
                            description: "You do not have permission to edit this project.",
                        });
                        router.push('/dashboard/seller/my-projects');
                        return;
                    }

                    const normalizedCategory = categoryMap[data.category] || data.category || '';
                    setFormData({
                        title: data.title || '',
                        category: normalizedCategory,
                        price: data.price?.toString() || '',
                        description: data.description || '',
                        youtubeUrl: data.youtubeUrl || '',
                        driveLink: data.driveLink || '',
                        documentationLink: data.documentationLink || '',
                        installGuide: data.installGuide || '',
                        supportPhone: data.supportPhone || '',
                        thumbnailUrl: data.thumbnailUrl || ''
                    });
                    setTechStacks(data.techStacks || []);
                    setTermsAgreed(true); // Assuming they agreed before
                } else {
                    toast({
                        variant: "destructive",
                        title: "Project Not Found",
                        description: "The project you are trying to edit does not exist.",
                    });
                    router.push('/dashboard/seller/my-projects');
                }
            } catch (error: any) {
                console.error("Error fetching project:", error);
                toast({
                    variant: "destructive",
                    title: "Error",
                    description: "Failed to load project data.",
                });
            } finally {
                setFetchingData(false);
            }
        }

        const unsubscribe = auth.onAuthStateChanged((user) => {
            if (user) {
                fetchProject();
            } else {
                router.push('/login');
            }
        });

        return () => unsubscribe();
    }, [projectId, router, toast]);

    const handleAddTech = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && currentTech.trim()) {
            e.preventDefault();
            if (!techStacks.includes(currentTech.trim())) {
                setTechStacks([...techStacks, currentTech.trim()]);
            }
            setCurrentTech('');
        }
    };

    const removeTech = (tech: string) => {
        setTechStacks(techStacks.filter(t => t !== tech));
    };

    const handleThumbnailFile = async (file?: File | null) => {
        if (!file) return;
        if (!cloudinaryCloudName) {
            toast({
                variant: "destructive",
                title: "Cloudinary Not Configured",
                description: "Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME to enable uploads.",
            });
            return;
        }

        setIsUploading(true);

        try {
            const signResponse = await fetch('/api/cloudinary/sign', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ folder: 'thumbnails' })
            });

            if (!signResponse.ok) {
                throw new Error('Unable to initialize upload.');
            }

            const signedPayload = await signResponse.json();
            const uploadData = new FormData();
            uploadData.append('file', file);
            uploadData.append('api_key', signedPayload.apiKey);
            uploadData.append('timestamp', String(signedPayload.timestamp));
            uploadData.append('signature', signedPayload.signature);
            uploadData.append('folder', 'thumbnails');

            const uploadResponse = await fetch(
                `https://api.cloudinary.com/v1_1/${signedPayload.cloudName}/image/upload`,
                {
                    method: 'POST',
                    body: uploadData
                }
            );

            const uploadResult = await uploadResponse.json();

            if (!uploadResponse.ok) {
                throw new Error(uploadResult?.error?.message || 'Upload failed.');
            }

            setFormData(prev => ({ ...prev, thumbnailUrl: uploadResult.secure_url }));
            toast({ title: "Upload Success", description: "Thumbnail uploaded to Cloudinary." });
        } catch (error: any) {
            toast({
                variant: "destructive",
                title: "Upload Failed",
                description: error.message || "Unable to upload the image.",
            });
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const handleUpdate = async () => {
        if (!formData.supportPhone) {
            toast({
                variant: "destructive",
                title: "Support Number Required",
                description: "Please provide a phone number for buyer support.",
            });
            return;
        }

        setIsLoading(true);

        try {
            const projectRef = doc(db, 'projects', projectId);

            await updateDoc(projectRef, {
                ...formData,
                price: Number(formData.price),
                techStacks,
                status: 'pending', // Re-verify on edit? Usually safer.
                updatedAt: serverTimestamp(),
            });

            toast({
                title: "Project Updated",
                description: "Your changes have been saved and sent for re-verification.",
            });

            router.push('/dashboard/seller/my-projects');
        } catch (error: any) {
            console.error("UPDATE ERROR:", error);
            toast({
                variant: "destructive",
                title: "Update Failed",
                description: error.message,
            });
        } finally {
            setIsLoading(false);
        }
    };

    if (fetchingData) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
                    <p className="text-slate-500 font-bold">Loading project details...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-slate-50 min-h-screen pb-20">
            <Navbar />

            <main className="container mx-auto px-4 pt-24 max-w-5xl flex flex-col lg:flex-row gap-8">
                <div className="flex-1">
                    <div className="mb-10 flex items-center justify-between">
                        <div>
                            <Button variant="ghost" asChild className="mb-4 -ml-4 rounded-full text-slate-500 hover:text-primary">
                                <Link href="/dashboard/seller/my-projects"><ArrowLeft className="w-4 h-4 mr-2" /> Back to Listings</Link>
                            </Button>
                            <h1 className="text-3xl font-headline font-bold text-slate-900">Edit Project</h1>
                            <p className="text-muted-foreground mt-2">Update your project details, links, or pricing.</p>
                        </div>
                        <div className="flex items-center space-x-2">
                            <Button variant="outline" onClick={() => step > 1 && setStep(step - 1)} disabled={step === 1} className="rounded-full">Back</Button>
                            <Button onClick={() => step < 2 ? setStep(step + 1) : handleUpdate()} disabled={isLoading} className="rounded-full shadow-lg shadow-primary/20">
                                {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : step === 2 ? <Save className="w-4 h-4 mr-2" /> : <ArrowRight className="w-4 h-4 mr-2" />}
                                {step === 2 ? 'Save Changes' : 'Next Step'}
                            </Button>
                        </div>
                    </div>

                    <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white">
                        <CardHeader className="p-8 border-b bg-slate-50/50">
                            <div className="flex items-center space-x-3 text-primary mb-2">
                                <Zap className="w-5 h-5" />
                                <span className="text-xs font-bold uppercase tracking-widest">
                                    {step === 1 ? 'Step 1: Project Details' : 'Step 2: Assets & Support'}
                                </span>
                            </div>
                            <CardTitle className="text-2xl">
                                {step === 1 ? 'Project Overview' : 'Project links and support'}
                            </CardTitle>
                        </CardHeader>

                        <CardContent className="p-8 space-y-8">
                            {step === 1 && (
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <Label htmlFor="title" className="text-sm font-bold">Project Title</Label>
                                        <Input
                                            id="title"
                                            placeholder="e.g. Enterprise CRM with Real-time Chat"
                                            className="h-12 rounded-xl"
                                            value={formData.title}
                                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <Label className="text-sm font-bold">Category</Label>
                                            <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                                                <SelectTrigger className="h-12 rounded-xl">
                                                    <SelectValue placeholder="Select Category" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {categories.map(category => (
                                                        <SelectItem key={category} value={category}>{category}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="price" className="text-sm font-bold">Custom Price (₹)</Label>
                                            <Input
                                                id="price"
                                                type="number"
                                                placeholder="e.g. 4999"
                                                className="h-12 rounded-xl"
                                                value={formData.price}
                                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="description" className="text-sm font-bold">Detailed Overview</Label>
                                        <Textarea
                                            id="description"
                                            placeholder="Explain features, logic, and use cases..."
                                            className="min-h-[120px] rounded-xl"
                                            value={formData.description}
                                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold">Tech Stack (Type and press Enter)</Label>
                                        <Input
                                            placeholder="React, Firebase, Tailwind..."
                                            className="h-12 rounded-xl"
                                            value={currentTech}
                                            onChange={(e) => setCurrentTech(e.target.value)}
                                            onKeyDown={handleAddTech}
                                        />
                                        <div className="flex flex-wrap gap-2 pt-2">
                                            {techStacks.map(tech => (
                                                <Badge key={tech} className="bg-slate-100 text-slate-700 border-none px-3 py-1.5 rounded-full flex items-center">
                                                    {tech} <X className="w-3 h-3 ml-2 cursor-pointer hover:text-red-500" onClick={() => removeTech(tech)} />
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="space-y-4 pt-4 border-t">
                                        <Label className="text-sm font-bold block">Project Thumbnail (Cloudinary)</Label>
                                        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
                                            <div className="w-full md:w-64 h-40 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl overflow-hidden flex items-center justify-center relative group">
                                                {formData.thumbnailUrl ? (
                                                    <div className="relative w-full h-full">
                                                        <Image
                                                            src={formData.thumbnailUrl}
                                                            alt="Thumbnail preview"
                                                            fill
                                                            className="object-cover"
                                                        />
                                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                                            <Button
                                                                variant="destructive"
                                                                size="sm"
                                                                className="rounded-full h-8 w-8 p-0"
                                                                type="button"
                                                                onClick={() => setFormData({ ...formData, thumbnailUrl: '' })}
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="text-center p-6">
                                                        <Upload className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                                                        <p className="text-[10px] text-slate-400 font-bold uppercase">No Image Uploaded</p>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="flex-1 space-y-4">
                                                <input
                                                    ref={fileInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={(event) => handleThumbnailFile(event.target.files?.[0])}
                                                />
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="rounded-xl h-12 px-6 border-primary text-primary hover:bg-primary/5"
                                                    onClick={() => {
                                                        if (!canUseCloudinary) {
                                                            toast({
                                                                variant: "destructive",
                                                                title: "Cloudinary Not Configured",
                                                                description: "Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME to enable uploads.",
                                                            });
                                                            return;
                                                        }
                                                        fileInputRef.current?.click();
                                                    }}
                                                    disabled={!canUseCloudinary || isUploading}
                                                >
                                                    {isUploading ? (
                                                        <>
                                                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                                            Uploading...
                                                        </>
                                                    ) : formData.thumbnailUrl ? 'Change Thumbnail' : 'Upload Thumbnail'}
                                                </Button>
                                                <p className="text-xs text-slate-500 leading-relaxed">
                                                    Visuals convert 3x better. Upload a high-quality screenshot or promotional graphic (16:9 recommended).
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {step === 2 && (
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold flex items-center">
                                            <Phone className="w-4 h-4 mr-2 text-green-600" /> Support Phone Number (Required)
                                        </Label>
                                        <Input
                                            placeholder="+91 XXXXX XXXXX"
                                            className="h-12 rounded-xl"
                                            value={formData.supportPhone}
                                            onChange={(e) => setFormData({ ...formData, supportPhone: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold flex items-center text-red-600">
                                            <Youtube className="w-4 h-4 mr-2" /> YouTube Explanation Video
                                        </Label>
                                        <Input
                                            placeholder="https://youtube.com/watch?v=..."
                                            className="h-12 rounded-xl"
                                            value={formData.youtubeUrl}
                                            onChange={(e) => setFormData({ ...formData, youtubeUrl: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold flex items-center text-blue-600">
                                            <LinkIcon className="w-4 h-4 mr-2" /> Codebase Drive Link
                                        </Label>
                                        <Input
                                            placeholder="https://drive.google.com/..."
                                            className="h-12 rounded-xl"
                                            value={formData.driveLink}
                                            onChange={(e) => setFormData({ ...formData, driveLink: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold flex items-center text-indigo-600">
                                            <FileText className="w-4 h-4 mr-2" /> Documentation Drive Link
                                        </Label>
                                        <Input
                                            placeholder="https://drive.google.com/..."
                                            className="h-12 rounded-xl"
                                            value={formData.documentationLink}
                                            onChange={(e) => setFormData({ ...formData, documentationLink: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-bold flex items-center text-slate-600">
                                            <Settings className="w-4 h-4 mr-2" /> Installation Guide
                                        </Label>
                                        <Textarea
                                            placeholder="Detailed steps to run the project on a local machine..."
                                            className="min-h-[150px] rounded-xl"
                                            value={formData.installGuide}
                                            onChange={(e) => setFormData({ ...formData, installGuide: e.target.value })}
                                        />
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Info Sidebar */}
                <aside className="w-full lg:w-80 space-y-6">
                    <Card className="rounded-3xl border-none shadow-sm bg-white overflow-hidden">
                        <CardHeader className="bg-primary p-6 text-white">
                            <div className="flex items-center space-x-2">
                                <Info className="w-5 h-5" />
                                <CardTitle className="text-lg">Edit Guidelines</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="p-6 space-y-6">
                            <div className="p-4 bg-orange-50 rounded-2xl border border-orange-100">
                                <h4 className="text-xs font-black uppercase tracking-widest text-orange-600 mb-2">Manual Review</h4>
                                <p className="text-xs text-orange-700 leading-relaxed">Updating critical project details will trigger a re-review by our admin team before the changes go live.</p>
                            </div>

                            <div className="space-y-4">
                                <h4 className="text-sm font-bold">Important Notes</h4>
                                <ul className="text-xs text-slate-500 space-y-3">
                                    <li className="flex items-start"><CheckCircle className="w-3 h-4 mr-2 text-accent shrink-0" /> Price changes take effect immediately after approval.</li>
                                    <li className="flex items-start"><CheckCircle className="w-3 h-4 mr-2 text-accent shrink-0" /> Ensure all links remain active and public.</li>
                                    <li className="flex items-start"><CheckCircle className="w-3 h-4 mr-2 text-accent shrink-0" /> Support number must be monitored.</li>
                                </ul>
                            </div>
                        </CardContent>
                    </Card>
                </aside>
            </main>
        </div>
    );
}
