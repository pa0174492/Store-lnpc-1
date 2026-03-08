'use client';

import { useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Search, MessageCircle, Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { createNotification } from '@/lib/notifications';
import { db } from '@/lib/firebase/config';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot } from 'firebase/firestore';
import { useEffect } from 'react';

interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
  isOpen: boolean;
}

interface QuestionSubmission {
  name: string;
  email: string;
  question: string;
  projectId?: string;
}

export default function FAQPage() {
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [questionForm, setQuestionForm] = useState<QuestionSubmission>({
    name: '',
    email: '',
    question: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const categories = ['All', 'General', 'Projects', 'Payments', 'Technical', 'Account'];

  const defaultFAQs: FAQ[] = [
    {
      id: '1',
      question: 'How do I upload my academic project?',
      answer: 'Click on "Upload Project" in your dashboard, fill in all required fields including title, description, price, YouTube video link, and Google Drive link. Make sure to include a thumbnail image and your contact information.',
      category: 'Projects',
      isOpen: false
    },
    {
      id: '2',
      question: 'What are the requirements for project approval?',
      answer: 'Projects must be original academic work, include complete documentation, a YouTube explanation video, and working source code. Our team reviews each submission within 24-48 hours.',
      category: 'Projects',
      isOpen: false
    },
    {
      id: '3',
      question: 'How does the payment process work?',
      answer: 'We use Razorpay for secure payments. When a buyer purchases your project, the payment is processed immediately. After a 7-day review period, you can withdraw your earnings to your bank account.',
      category: 'Payments',
      isOpen: false
    },
    {
      id: '4',
      question: 'What percentage does LNPC take from sales?',
      answer: 'LNPC charges a 10% commission on each sale. This covers payment processing, platform maintenance, and support services. You receive 90% of the project price.',
      category: 'Payments',
      isOpen: false
    },
    {
      id: '5',
      question: 'Can I update my project after uploading?',
      answer: 'Yes, you can edit your project details anytime from your dashboard. However, major changes may require re-approval to ensure quality standards are maintained.',
      category: 'Projects',
      isOpen: false
    },
    {
      id: '6',
      question: 'How do I contact buyer support?',
      answer: 'Each project listing includes the seller\'s support phone number. Buyers can also use the comment section on project pages to ask questions before purchasing.',
      category: 'General',
      isOpen: false
    },
    {
      id: '7',
      question: 'What file formats are supported for uploads?',
      answer: 'We support common document formats (PDF, DOC, DOCX), image formats (JPG, PNG, GIF) for thumbnails, and code repositories via Google Drive links. All uploads are scanned for security.',
      category: 'Technical',
      isOpen: false
    },
    {
      id: '8',
      question: 'How long does it take to get paid?',
      answer: 'Payments are processed immediately upon sale. You can request withdrawal to your bank account after a 7-day review period. Withdrawals typically take 1-3 business days to process.',
      category: 'Payments',
      isOpen: false
    }
  ];

  useEffect(() => {
    // Load FAQs from Firestore or use defaults
    const q = query(collection(db, 'faqs'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const faqData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        isOpen: false
      } as FAQ));
      
      if (faqData.length === 0) {
        setFaqs(defaultFAQs);
      } else {
        setFaqs(faqData);
      }
    });

    return () => unsubscribe();
  }, []);

  const filteredFAQs = faqs.filter(faq => {
    const matchesSearch = faq.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         faq.answer.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const toggleFAQ = (id: string) => {
    setFaqs(faqs.map(faq => 
      faq.id === id ? { ...faq, isOpen: !faq.isOpen } : faq
    ));
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!questionForm.name || !questionForm.email || !questionForm.question) {
      toast({
        variant: "destructive",
        title: "Missing Information",
        description: "Please fill in all fields before submitting your question.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Submit question to Firestore
      await addDoc(collection(db, 'questions'), {
        ...questionForm,
        status: 'pending',
        createdAt: serverTimestamp(),
        answered: false
      });

      // Notify admin about new question
      await createNotification({
        userId: 'admin', // This should be replaced with actual admin user ID
        title: 'New Question Submitted',
        message: `${questionForm.name} has submitted a new question: ${questionForm.question.substring(0, 100)}...`,
        type: 'admin_review',
        data: {
          type: 'question',
          name: questionForm.name,
          email: questionForm.email,
          question: questionForm.question
        }
      });

      toast({
        title: "Question Submitted",
        description: "Your question has been submitted and will be answered within 24 hours.",
      });

      // Reset form
      setQuestionForm({ name: '', email: '', question: '' });
      setShowQuestionForm(false);

    } catch (error) {
      console.error('Error submitting question:', error);
      toast({
        variant: "destructive",
        title: "Submission Failed",
        description: "Failed to submit your question. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      
      <main className="container mx-auto px-4 pt-24 pb-16">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-black text-slate-900 mb-4">Frequently Asked Questions</h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            Find answers to common questions about LNPC marketplace, or ask your own question and get help from our team.
          </p>
        </div>

        {/* Search and Filter */}
        <div className="max-w-4xl mx-auto mb-8">
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <Input
                placeholder="Search FAQs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {categories.map(category => (
                <Button
                  key={category}
                  variant={selectedCategory === category ? 'default' : 'outline'}
                  onClick={() => setSelectedCategory(category)}
                  className="rounded-xl px-4"
                  size="sm"
                >
                  {category}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* FAQ List */}
        <div className="max-w-4xl mx-auto mb-12">
          <Card className="border-none shadow-sm rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center">
                <MessageCircle className="w-5 h-5 mr-2" />
                Questions & Answers ({filteredFAQs.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {filteredFAQs.map((faq) => (
                <div key={faq.id} className="border rounded-xl overflow-hidden">
                  <button
                    onClick={() => toggleFAQ(faq.id)}
                    className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start text-left flex-1">
                      <Badge variant="outline" className="mr-3 mt-0.5 text-xs">
                        {faq.category}
                      </Badge>
                      <span className="font-medium text-slate-900">{faq.question}</span>
                    </div>
                    {faq.isOpen ? (
                      <ChevronUp className="w-5 h-5 text-slate-400 ml-4" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400 ml-4" />
                    )}
                  </button>
                  {faq.isOpen && (
                    <div className="px-6 pb-4 pt-2 border-t bg-slate-50">
                      <p className="text-slate-700 leading-relaxed">{faq.answer}</p>
                    </div>
                  )}
                </div>
              ))}
              
              {filteredFAQs.length === 0 && (
                <div className="text-center py-8">
                  <MessageCircle className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500">No FAQs found matching your search.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Ask a Question */}
        <div className="max-w-4xl mx-auto">
          <Card className="border-none shadow-sm rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Plus className="w-5 h-5 mr-2" />
                Still Have Questions?
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!showQuestionForm ? (
                <div className="text-center py-8">
                  <p className="text-slate-600 mb-6">
                    Can't find what you're looking for? Ask your own question and our team will get back to you within 24 hours.
                  </p>
                  <Button 
                    onClick={() => setShowQuestionForm(true)}
                    className="rounded-xl bg-blue-600 hover:bg-blue-700"
                  >
                    Ask a Question
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleQuestionSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Your Name <span className="text-red-500">*</span>
                      </label>
                      <Input
                        placeholder="Enter your name"
                        value={questionForm.name}
                        onChange={(e) => setQuestionForm({...questionForm, name: e.target.value})}
                        required
                        className="rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="email"
                        placeholder="Enter your email"
                        value={questionForm.email}
                        onChange={(e) => setQuestionForm({...questionForm, email: e.target.value})}
                        required
                        className="rounded-xl"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Your Question <span className="text-red-500">*</span>
                    </label>
                    <Textarea
                      placeholder="Describe your question or issue in detail..."
                      value={questionForm.question}
                      onChange={(e) => setQuestionForm({...questionForm, question: e.target.value})}
                      required
                      rows={4}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="flex gap-3">
                    <Button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="rounded-xl bg-blue-600 hover:bg-blue-700"
                    >
                      {isSubmitting ? 'Submitting...' : 'Submit Question'}
                    </Button>
                    <Button 
                      type="button"
                      variant="outline"
                      onClick={() => setShowQuestionForm(false)}
                      className="rounded-xl"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}