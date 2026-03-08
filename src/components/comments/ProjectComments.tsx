'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { MessageCircle, ThumbsUp, Send, Clock, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { auth, db } from '@/lib/firebase/config';
import { collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, updateDoc, doc, increment, getDocs } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { createNotification } from '@/lib/notifications';

interface Comment {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  content: string;
  createdAt: any;
  likes: number;
  likedBy: string[];
  isQuestion: boolean;
  isAnswer: boolean;
  answerTo?: string;
}

interface ProjectCommentsProps {
  projectId: string;
  projectTitle: string;
  sellerId: string;
}

export function ProjectComments({ projectId, projectTitle, sellerId }: ProjectCommentsProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isQuestion, setIsQuestion] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // Use simpler query without orderBy to avoid composite index requirement
    const q = query(
      collection(db, 'comments'),
      where('projectId', '==', projectId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const commentsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Comment));
      // Sort by createdAt on the client side
      commentsData.sort((a, b) => {
        const dateA = a.createdAt?.seconds || 0;
        const dateB = b.createdAt?.seconds || 0;
        return dateB - dateA; // Most recent first
      });
      setComments(commentsData);
    });

    return () => unsubscribe();
  }, [projectId]);

  const handleSubmitComment = async () => {
    if (!newComment.trim()) {
      toast({
        variant: "destructive",
        title: "Empty Comment",
        description: "Please write something before submitting.",
      });
      return;
    }

    if (!currentUser) {
      toast({
        variant: "destructive",
        title: "Login Required",
        description: "Please login to post comments.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const commentData = {
        projectId,
        userId: currentUser.uid,
        userName: currentUser.displayName || 'Anonymous User',
        userEmail: currentUser.email,
        content: newComment.trim(),
        createdAt: serverTimestamp(),
        likes: 0,
        likedBy: [],
        isQuestion: isQuestion,
        isAnswer: false
      };

      await addDoc(collection(db, 'comments'), commentData);

      // Notify seller about new comment
      await createNotification({
        userId: sellerId,
        title: 'New Project Comment',
        message: `${currentUser.displayName || 'Someone'} commented on your project "${projectTitle}"`,
        type: 'project_comment',
        data: {
          projectId,
          projectTitle,
          commenterName: currentUser.displayName || 'Anonymous User',
          comment: newComment.trim().substring(0, 100),
          isQuestion
        }
      });

      // If it's a question, also notify admin
      if (isQuestion) {
        try {
          // Get admin users - simplified approach to avoid composite indexes
          const adminQuery = query(collection(db, 'users'), where('role', '==', 'admin'));
          const adminSnapshot = await getDocs(adminQuery);
          
          for (const adminDoc of adminSnapshot.docs) {
            await createNotification({
              userId: adminDoc.id,
              title: 'New Project Question',
              message: `${currentUser.displayName || 'Someone'} asked a question about "${projectTitle}"`,
              type: 'admin_review',
              data: {
                projectId,
                projectTitle,
                question: newComment.trim().substring(0, 100),
                userEmail: currentUser.email
              }
            });
          }
        } catch (adminError) {
          console.error('Error notifying admins about question:', adminError);
          // Continue even if admin notification fails
        }
      }

      toast({
        title: "Comment Posted",
        description: isQuestion ? "Your question has been posted and will be answered soon." : "Your comment has been posted successfully.",
      });

      setNewComment('');
      setIsQuestion(false);

    } catch (error) {
      console.error('Error posting comment:', error);
      toast({
        variant: "destructive",
        title: "Post Failed",
        description: "Failed to post your comment. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLike = async (commentId: string, likedBy: string[]) => {
    if (!currentUser) {
      toast({
        variant: "destructive",
        title: "Login Required",
        description: "Please login to like comments.",
      });
      return;
    }

    try {
      const commentRef = doc(db, 'comments', commentId);
      const userLiked = likedBy.includes(currentUser.uid);
      
      if (userLiked) {
        // Unlike
        await updateDoc(commentRef, {
          likes: increment(-1),
          likedBy: likedBy.filter(id => id !== currentUser.uid)
        });
      } else {
        // Like
        await updateDoc(commentRef, {
          likes: increment(1),
          likedBy: [...likedBy, currentUser.uid]
        });
      }
    } catch (error) {
      console.error('Error liking comment:', error);
    }
  };

  const formatTimeAgo = (timestamp: any) => {
    if (!timestamp) return 'Just now';
    
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      const now = new Date();
      const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
      
      if (diffInHours < 1) return 'Just now';
      if (diffInHours < 24) return `${diffInHours}h ago`;
      
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays}d ago`;
    } catch (error) {
      return 'Recently';
    }
  };

  return (
    <Card className="border-none shadow-sm rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center">
          <MessageCircle className="w-5 h-5 mr-2" />
          Questions & Discussions ({comments.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Comment Form */}
        <div className="space-y-4 p-4 bg-slate-50 rounded-xl">
          <div className="flex items-center space-x-2">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={isQuestion}
                onChange={(e) => setIsQuestion(e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm font-medium">Mark as question</span>
            </label>
            {isQuestion && (
              <Badge variant="outline" className="text-xs">
                <AlertCircle className="w-3 h-3 mr-1" />
                Question
              </Badge>
            )}
          </div>
          
          <Textarea
            placeholder={isQuestion ? "Ask your question about this project..." : "Share your thoughts about this project..."}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
            className="rounded-xl"
          />
          
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-500">
              {newComment.length}/500 characters
            </span>
            <Button
              onClick={handleSubmitComment}
              disabled={isSubmitting || !newComment.trim()}
              className="rounded-xl bg-blue-600 hover:bg-blue-700"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Posting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  {isQuestion ? 'Ask Question' : 'Post Comment'}
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Comments List */}
        <div className="space-y-4">
          {comments.length === 0 ? (
            <div className="text-center py-8">
              <MessageCircle className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">
                {isQuestion ? "No questions yet. Be the first to ask!" : "No comments yet. Start the discussion!"}
              </p>
            </div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="border rounded-xl p-4">
                <div className="flex items-start space-x-3">
                  <Avatar className="w-8 h-8">
                    <AvatarFallback className="text-xs">
                      {comment.userName?.charAt(0)?.toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-sm">
                          {comment.userName}
                        </span>
                        {comment.isQuestion && (
                          <Badge variant="outline" className="text-xs">
                            <AlertCircle className="w-3 h-3 mr-1" />
                            Question
                          </Badge>
                        )}
                        <span className="text-xs text-slate-500">
                          <Clock className="w-3 h-3 inline mr-1" />
                          {formatTimeAgo(comment.createdAt)}
                        </span>
                      </div>
                    </div>
                    
                    <p className="text-slate-700 mb-3">{comment.content}</p>
                    
                    <div className="flex items-center space-x-4">
                      <button
                        onClick={() => handleLike(comment.id, comment.likedBy || [])}
                        className={`flex items-center space-x-1 text-xs ${
                          currentUser && comment.likedBy?.includes(currentUser.uid)
                            ? 'text-blue-600'
                            : 'text-slate-500 hover:text-blue-600'
                        }`}
                      >
                        <ThumbsUp className="w-4 h-4" />
                        <span>{comment.likes || 0}</span>
                      </button>
                      
                      {comment.isQuestion && (
                        <Badge variant="secondary" className="text-xs">
                          Awaiting response
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}