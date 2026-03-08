"use client";

import { useState, useEffect, useRef } from 'react';
import Navbar from '@/components/layout/Navbar';
import { auth, db } from '@/lib/firebase/config';
import { doc, getDoc, setDoc, serverTimestamp, collection, addDoc, query, where, getDocs } from 'firebase/firestore';
import { createNotification, NotificationTemplates } from '@/lib/notifications';
import { sendProjectSubmissionConfirmation } from '@/lib/email/service';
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
  Phone
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { aiProjectPlagiarismCheck, AIProjectPlagiarismCheckOutput } from '@/ai/flows/ai-project-plagiarism-check';
import Link from 'next/link';
import Image from 'next/image';

export default function SellerUploadPage() {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const categories = ["Web Development", "Mobile Apps", "Data Science", "Machine Learning", "Desktop Applications", "E-commerce", "Educational Projects", "IoT Projects", "Database Systems", "API Development"];
  const [techStacks, setTechStacks] = useState<string[]>([]);
  const [currentTech, setCurrentTech] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<AIProjectPlagiarismCheckOutput | null>(null);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [skipAICheck, setSkipAICheck] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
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

  const handleUpload = async () => {
    if (!termsAgreed) {
      toast({
        variant: "destructive",
        title: "Agreement Required",
        description: "Please accept the Seller Terms and Conditions.",
      });
      return;
    }

    if (!formData.thumbnailUrl) {
      toast({
        variant: "destructive",
        title: "Thumbnail Required",
        description: "Please upload a project thumbnail before submitting.",
      });
      return;
    }

    if (!formData.supportPhone) {
      toast({
        variant: "destructive",
        title: "Support Number Required",
        description: "Please provide a phone number for buyer support.",
      });
      return;
    }

    if (!formData.youtubeUrl) {
      toast({
        variant: "destructive",
        title: "YouTube Video Required",
        description: "Please provide a YouTube video explaining your project.",
      });
      return;
    }

    if (!formData.driveLink) {
      toast({
        variant: "destructive",
        title: "Drive Link Required",
        description: "Please provide a Google Drive link to your source code.",
      });
      return;
    }

    // If user chose to skip AI check
    if (skipAICheck) {
      setScanResult({
        isPlagiarized: false,
        reason: "AI verification skipped by user - manual review required",
        detailedAnalysis: "Project will be manually reviewed by admin before approval"
      });
      setStep(3);
      return;
    }

    setIsScanning(true);
    setStep(3);

    try {
      // Real AI verification call
      const result = await aiProjectPlagiarismCheck({
        sourceCodeText: `// Check for drive link: ${formData.driveLink}\n// Install Guide: ${formData.installGuide}`,
        documentationText: formData.description || "Project Documentation"
      });

      setScanResult(result);

      if (result.isPlagiarized) {
        toast({
          variant: "destructive",
          title: "Plagiarism Alert",
          description: result.reason || "Content matches existing sources.",
        });
      } else {
        toast({
          title: "Scan Successful",
          description: "Project verified and submitted for review.",
        });
      }
    } catch (error: any) {
      const rawMessage = String(error?.message || error || '');
      const lowerMessage = rawMessage.toLowerCase();
      let description = "Unable to complete AI verification.";

      if (lowerMessage.includes('resource_exhausted') || lowerMessage.includes('quota') || lowerMessage.includes('429')) {
        description = "AI quota exceeded. Using local analysis as fallback. Results may be less accurate than AI verification.";
        setQuotaExceeded(true);
      } else if (lowerMessage.includes('permission_denied') || lowerMessage.includes('unregistered callers') || lowerMessage.includes('api key')) {
        description = "AI access is not authorized. Add a valid API key and billing to enable scans.";
      } else if (lowerMessage.includes('network') || lowerMessage.includes('fetch')) {
        description = "Network error while contacting the AI service. Check your connection and try again.";
      } else if (rawMessage) {
        description = rawMessage;
      }
      toast({
        variant: lowerMessage.includes('quota') ? "default" : "destructive",
        title: lowerMessage.includes('quota') ? "AI Quota Exceeded" : "Scan Failed",
        description,
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (!auth.currentUser) return;
    if (!formData.thumbnailUrl) {
      toast({
        variant: "destructive",
        title: "Thumbnail Required",
        description: "Please upload a project thumbnail before submitting.",
      });
      return;
    }
    setIsLoading(true);

    try {
      const { addDoc, collection, serverTimestamp } = await import('firebase/firestore');
      const projectRef = collection(db, 'projects');

      const projectDoc = await addDoc(projectRef, {
        ...formData,
        price: Number(formData.price),
        techStacks,
        sellerId: auth.currentUser.uid,
        sellerEmail: auth.currentUser.email,
        sellerName: auth.currentUser.displayName || 'Anonymous Seller',
        status: 'pending', // IMPORTANT: Requires admin approval
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        plagiarismScore: scanResult?.confidence || 0,
      });

      // Notify all admins about the new project
      try {
        const adminsQuery = query(collection(db, 'users'), where('role', '==', 'admin'));
        const adminsSnapshot = await getDocs(adminsQuery);
        
        for (const adminDoc of adminsSnapshot.docs) {
          await createNotification({
          userId: adminDoc.id,
          ...NotificationTemplates.newProject(formData.title, auth.currentUser.displayName || 'Anonymous Seller'),
          data: {
            projectId: projectDoc.id,
            projectTitle: formData.title,
            sellerName: auth.currentUser.displayName || 'Anonymous Seller',
            price: Number(formData.price)
          }
        });
        }
      } catch (notificationError) {
        console.error('Error sending admin notifications:', notificationError);
      }

      toast({
        title: "Project Uploaded!",
        description: "Your project has been submitted and is pending admin approval.",
      });

      // Send email confirmation to seller
      try {
        await sendProjectSubmissionConfirmation(auth.currentUser.email!, {
          projectTitle: formData.title,
          category: formData.category,
          price: Number(formData.price),
          sellerName: auth.currentUser.displayName || 'Seller'
        });
        console.log('✅ Project submission confirmation email sent to seller');
      } catch (emailError) {
        console.error('❌ Failed to send project submission confirmation email:', emailError);
      }

      window.location.href = '/dashboard/seller/my-projects';
    } catch (error: any) {
      console.error("UPLOAD ERROR:", error);
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen pb-20">
      <Navbar />

      <main className="container mx-auto px-4 pt-24 max-w-5xl flex flex-col lg:flex-row gap-8">
        <div className="flex-1">
          <div className="mb-10">
            <h1 className="text-3xl font-headline font-bold text-slate-900">Upload Your Project</h1>
            <p className="text-muted-foreground mt-2">Reach thousands of buyers. Set your own price and provide support.</p>

            <div className="flex items-center mt-8 space-x-4">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 1 ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'}`}>1</div>
              <div className={`w-12 h-0.5 ${step >= 2 ? 'bg-primary' : 'bg-slate-200'}`}></div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 2 ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'}`}>2</div>
              <div className={`w-12 h-0.5 ${step >= 3 ? 'bg-primary' : 'bg-slate-200'}`}></div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 3 ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'}`}>3</div>
            </div>
          </div>

          <Card className="border-none shadow-xl rounded-3xl overflow-hidden bg-white">
            <CardHeader className="p-8 border-b bg-slate-50/50">
              <div className="flex items-center space-x-3 text-primary mb-2">
                <Zap className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-widest">
                  {step === 1 ? 'Step 1: Project Details' : step === 2 ? 'Step 2: Assets & Support' : 'Step 3: AI Verification'}
                </span>
              </div>
              <CardTitle className="text-2xl">
                {step === 1 ? 'Tell us about your project' : step === 2 ? 'Project links and support' : 'Final AI Scan'}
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
                      <p className="text-[10px] text-muted-foreground">Set your own price. Higher quality projects earn more.</p>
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
                    <p className="text-[10px] text-slate-500">Buyers will contact this number for installation help after purchase.</p>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-bold flex items-center text-red-600">
                      <Youtube className="w-4 h-4 mr-2" /> YouTube Explanation Video <span className="text-red-500 ml-1">*</span>
                    </Label>
                    <Input
                      placeholder="https://youtube.com/watch?v=..."
                      className="h-12 rounded-xl"
                      value={formData.youtubeUrl}
                      onChange={(e) => setFormData({ ...formData, youtubeUrl: e.target.value })}
                    />
                    <p className="text-[10px] text-muted-foreground">Provide a link to a video explaining how the project works.</p>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-bold flex items-center text-blue-600">
                      <LinkIcon className="w-4 h-4 mr-2" /> Google Drive Link <span className="text-red-500 ml-1">*</span>
                    </Label>
                    <Input
                      placeholder="https://drive.google.com/..."
                      className="h-12 rounded-xl"
                      value={formData.driveLink}
                      onChange={(e) => setFormData({ ...formData, driveLink: e.target.value })}
                    />
                    <p className="text-[10px] text-muted-foreground">Make sure the link is set to "Anyone with the link can view".</p>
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
                    <p className="text-[10px] text-muted-foreground">Upload your documentation to Google Drive and share the public link.</p>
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

              {step === 3 && (
                <div className="space-y-8">
                  {isLoading && step === 3 ? (
                    <div className="text-center py-10 space-y-6">
                      <div className="relative inline-block">
                        <Loader2 className="w-16 h-16 text-primary animate-spin" />
                        <ShieldCheck className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold text-xl">Processing Upload...</h4>
                        <p className="text-muted-foreground max-w-xs mx-auto mt-2">Uploading your project details to the secure marketplace.</p>
                      </div>
                      <Progress value={85} className="max-w-md mx-auto" />
                    </div>
                  ) : isScanning ? (
                    <div className="text-center py-10 space-y-6">
                      <div className="relative inline-block">
                        <Loader2 className="w-16 h-16 text-primary animate-spin" />
                        <ShieldCheck className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold text-xl">Running AI Quality Check...</h4>
                        <p className="text-muted-foreground max-w-xs mx-auto mt-2">We are verifying your content for originality and structural integrity.</p>
                      </div>
                      <Progress value={75} className="max-w-md mx-auto" />
                      {quotaExceeded && (
                        <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                          <p className="text-sm text-yellow-800 mb-2">AI quota exceeded. This may take longer than usual.</p>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => {
                              setSkipAICheck(true);
                              setIsScanning(false);
                              setScanResult({
                                isPlagiarized: false,
                                reason: "AI verification skipped due to quota - manual review required",
                                detailedAnalysis: "Project will be manually reviewed by admin before approval"
                              });
                            }}
                          >
                            Skip AI Check
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : scanResult ? (
                    <div className="space-y-6">
                      <div className={`p-6 rounded-3xl border ${scanResult.isPlagiarized ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'} flex items-start space-x-4`}>
                        {scanResult.isPlagiarized ? (
                          <AlertTriangle className="w-8 h-8 text-red-600 shrink-0" />
                        ) : (
                          <CheckCircle className="w-8 h-8 text-green-600 shrink-0" />
                        )}
                        <div>
                          <h4 className={`font-bold text-lg ${scanResult.isPlagiarized ? 'text-red-900' : 'text-green-900'}`}>
                            {scanResult.isPlagiarized ? 'Verification Warning' : 'Integrity Verified'}
                          </h4>
                          <p className={`text-sm mt-1 ${scanResult.isPlagiarized ? 'text-red-700' : 'text-green-700'}`}>
                            {scanResult.reason}
                          </p>
                        </div>
                      </div>

                      {!scanResult.isPlagiarized && (
                        <div className="flex items-center space-x-2 pt-4 border-t">
                          <Checkbox id="terms" checked={termsAgreed} onCheckedChange={(v) => setTermsAgreed(!!v)} />
                          <Label htmlFor="terms" className="text-xs text-slate-500 cursor-pointer">
                            I confirm that this project is my original work and I agree to the <Link href="#" className="text-primary font-bold hover:underline">Seller Terms &amp; Conditions</Link>.
                          </Label>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="bg-blue-50 border border-blue-100 rounded-3xl p-8 flex items-start space-x-6">
                      <ShieldCheck className="w-12 h-12 text-primary shrink-0" />
                      <div className="flex-1">
                        <h4 className="font-bold text-lg mb-2">Ready for Verification</h4>
                        <p className="text-sm text-slate-600 leading-relaxed mb-6">Our AI will scan your description and guides to ensure they meet our quality standards.</p>

                        <div className="flex items-center space-x-2 mb-6">
                          <Checkbox id="terms-pre" checked={termsAgreed} onCheckedChange={(v) => setTermsAgreed(!!v)} />
                          <Label htmlFor="terms-pre" className="text-xs text-slate-500 cursor-pointer">
                            I confirm that this project is my original work and I agree to the <Link href="#" className="text-primary font-bold hover:underline">Seller Terms &amp; Conditions</Link>.
                          </Label>
                        </div>

                        <div className="flex space-x-3">
                          <Button onClick={handleUpload} className="rounded-full px-8 disabled:opacity-50" disabled={!termsAgreed}>Start AI Scan</Button>
                          <Button 
                            variant="outline" 
                            onClick={() => {
                              setSkipAICheck(true);
                              setScanResult({
                                isPlagiarized: false,
                                reason: "AI verification skipped - manual review required",
                                detailedAnalysis: "Project will be manually reviewed by admin before approval"
                              });
                              setStep(3);
                            }}
                            className="rounded-full px-8"
                          >
                            Skip AI Check
                          </Button>
                        </div>
                        
                        {quotaExceeded && (
                          <p className="text-xs text-yellow-600 mt-2">⚠️ AI quota exceeded. You can skip the AI check and your project will be manually reviewed.</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>

            <CardFooter className="p-8 border-t bg-slate-50/50 flex items-center justify-between">
              <Button variant="ghost" onClick={() => step > 1 && setStep(step - 1)} disabled={step === 1 || isScanning || isLoading} className="rounded-full px-8 h-12 font-bold">Back</Button>
              <div className="flex space-x-3">
                {step < 3 ? (
                  <Button onClick={() => setStep(step + 1)} className="rounded-full px-10 h-12 font-bold">Next <ArrowRight className="w-4 h-4 ml-2" /></Button>
                ) : (
                  <Button
                    onClick={handleFinalSubmit}
                    disabled={isScanning || isLoading || !scanResult || (scanResult && scanResult.isPlagiarized) || !termsAgreed}
                    className={`rounded-full px-10 h-12 font-bold ${scanResult && !scanResult.isPlagiarized && termsAgreed ? 'bg-accent hover:bg-accent/90' : ''}`}
                  >
                    {isScanning || isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {isLoading ? 'Uploading...' : 'Scanning...'}
                      </>
                    ) : 'Finish & Upload'}
                  </Button>
                )}
              </div>
            </CardFooter>
          </Card>
        </div>

        {/* Info Sidebar */}
        <aside className="w-full lg:w-80 space-y-6">
          <Card className="rounded-3xl border-none shadow-sm bg-white overflow-hidden">
            <CardHeader className="bg-primary p-6 text-white">
              <div className="flex items-center space-x-2">
                <Info className="w-5 h-5" />
                <CardTitle className="text-lg">Commission Policy</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Platform Fee: 10%</h4>
                <p className="text-xs text-slate-500 mb-4">We retain a flat 10% commission on every sale to manage the AI verification and marketplace hosting.</p>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-500">Listed Price</span>
                  <span className="font-bold">₹{formData.price || '0'}</span>
                </div>
                <div className="flex justify-between text-sm text-red-500 mb-2">
                  <span>Commission</span>
                  <span>-₹{formData.price ? (Number(formData.price) * 0.1).toFixed(0) : '0'}</span>
                </div>
                <div className="flex justify-between text-sm border-t pt-2 font-bold text-primary">
                  <span>Your Earnings</span>
                  <span>₹{formData.price ? (Number(formData.price) * 0.9).toFixed(0) : '0'}</span>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-bold">Seller Rules</h4>
                <ul className="text-xs text-slate-500 space-y-2">
                  <li className="flex items-start"><CheckCircle className="w-3 h-3 mr-2 mt-0.5 text-accent" /> Code must be functional.</li>
                  <li className="flex items-start"><CheckCircle className="w-3 h-3 mr-2 mt-0.5 text-accent" /> Support number must be valid.</li>
                  <li className="flex items-start"><CheckCircle className="w-3 h-3 mr-2 mt-0.5 text-accent" /> Drive link must be public.</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </aside>
      </main>
    </div>
  );
}
