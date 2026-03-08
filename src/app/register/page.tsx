"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { signInWithRedirect, signInWithPopup, getRedirectResult, onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase/config';
import { sendWelcomeEmail } from '@/lib/email/service';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ArrowLeft, Chrome, ShieldCheck } from 'lucide-react';

export default function RegisterPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const router = useRouter();
  const { toast } = useToast();

  const createUserProfile = useCallback(async (user: User) => {
    try {
      console.log("SYNC: Checking/Creating profile for", user.uid);
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      const profileData = {
        fullName: user.displayName || 'New Member',
        email: user.email,
        role: 'user',
        avatar: user.photoURL,
        lastLogin: serverTimestamp(),
      };

      if (!userDoc.exists()) {
        console.log("SYNC: Creating new user document...");
        await setDoc(userDocRef, {
          ...profileData,
          createdAt: serverTimestamp(),
        });
        console.log("SYNC: Created.");
        
        // Send welcome email to new user
        try {
          await sendWelcomeEmail(user.email!, {
            userName: user.displayName || 'New User',
            marketplaceUrl: `${window.location.origin}/marketplace`
          });
          console.log('✅ Welcome email sent to new user');
        } catch (emailError) {
          console.error('❌ Failed to send welcome email:', emailError);
        }
      } else {
        console.log("SYNC: Existing user detected.");
        await setDoc(userDocRef, { lastLogin: serverTimestamp() }, { merge: true });
      }
      return true;
    } catch (err: any) {
      console.error("SYNC ERROR:", err);
      const errorMsg = err.code ? `[${err.code}] ${err.message}` : err.message;
      setErrorStatus(`Database Sync Failed: ${errorMsg}. Ensure Firestore is enabled in Firebase Console.`);
      toast({
        variant: "destructive",
        title: "Database Sync Error",
        description: errorMsg,
      });
      return false;
    }
  }, [toast]);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        console.log("AUTH: Initializing...");

        // 1. Check for redirect result from Google
        const result = await getRedirectResult(auth);
        if (result && isMounted) {
          console.log("AUTH: Found redirect result for", result.user.email);
          setIsLoading(true);
          const success = await createUserProfile(result.user);

          if (success) {
            console.log("AUTH: Success! Redirecting via window.location...");
            window.location.href = '/dashboard';
          } else {
            console.error("AUTH: Firestore sync failed. Stopping redirect.");
            setIsLoading(false);
          }
          return;
        }

        // 2. Observer for existing sessions
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
          if (!isMounted) return;

          if (user) {
            console.log("AUTH: Already logged in as", user.email);
            setIsLoading(true);
            const success = await createUserProfile(user);

            if (success) {
              window.location.href = '/dashboard';
            } else {
              console.error("AUTH: Profile creation failed for active session.");
              setIsLoading(false);
            }
          } else {
            console.log("AUTH: No session.");
            setIsLoading(false);
          }
        });

        return unsubscribe;
      } catch (error: any) {
        console.error("AUTH ERROR:", error);
        if (isMounted) {
          setIsLoading(false);
          setErrorStatus(error.message);
          toast({
            variant: "destructive",
            title: "Registration Step Failed",
            description: error.message,
          });
        }
      }
    };

    const unsubPromise = initAuth();
    return () => {
      isMounted = false;
      unsubPromise.then(unsub => unsub && (unsub as any)());
    };
  }, [toast, createUserProfile]);

  const handleGoogleSignUp = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setErrorStatus(null);

    try {
      if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
        throw new Error("Firebase configuration is missing in .env file.");
      }

      console.log("AUTH: Trying Pop-up Sign-up...");
      try {
        const result = await signInWithPopup(auth, googleProvider);
        console.log("AUTH: Pop-up success for", result.user.email);
        const success = await createUserProfile(result.user);
        if (success) {
          window.location.href = '/dashboard';
        } else {
          setIsLoading(false);
        }
      } catch (popupError: any) {
        if (popupError.code === 'auth/popup-blocked') {
          console.log("AUTH: Pop-up blocked. Falling back to Redirect...");
          await signInWithRedirect(auth, googleProvider);
        } else {
          throw popupError;
        }
      }
    } catch (error: any) {
      console.error("AUTH ERROR:", error);
      toast({
        variant: "destructive",
        title: "Registration Error",
        description: error.message,
      });
      setIsLoading(false);
      setErrorStatus(error.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <Link href="/" className="mb-8 flex items-center text-slate-500 hover:text-primary transition-colors group">
        <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
        Back to Home
      </Link>

      <Card className="w-full max-w-md border-none shadow-2xl rounded-3xl overflow-hidden bg-white">
        <CardHeader className="space-y-1 text-center p-8 bg-slate-50/50 border-b">
          <CardTitle className="text-3xl font-black text-slate-900">Get Started</CardTitle>
          <CardDescription>Join the #1 Academic Project Hub</CardDescription>
        </CardHeader>
        <CardContent className="p-10 space-y-8 text-center">
          <div className="flex flex-col items-center space-y-6">
            {errorStatus && (
              <div className="bg-red-50 p-4 rounded-xl text-red-600 text-sm font-medium border border-red-100 w-full">
                {errorStatus}
              </div>
            )}

            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center text-primary">
              <ShieldCheck className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-lg">Instant Profile Setup</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Connect your Google account to instantly start buying and selling verified projects.
              </p>
            </div>

            <Button
              className="w-full h-14 rounded-full font-bold text-lg shadow-xl shadow-primary/25 flex items-center justify-center gap-3 active:scale-95 transition-transform"
              onClick={handleGoogleSignUp}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Chrome className="w-6 h-6" />
                  Sign up with Google
                </>
              )}
            </Button>

            {isLoading && (
              <p className="text-[10px] text-slate-400 animate-pulse">
                Preparing your academic hub...
              </p>
            )}

            {/* Debug diagnostic panel */}
            <div className="mt-8 pt-6 border-t border-slate-100 text-left w-full">
              <details className="cursor-pointer group">
                <summary className="text-[10px] text-slate-400 font-bold uppercase tracking-widest hover:text-slate-600 transition-colors">
                  Technical Diagnostics
                </summary>
                <div className="mt-4 p-4 bg-slate-900 rounded-2xl font-mono text-[10px] text-slate-300 space-y-2 overflow-x-auto shadow-inner">
                  <p><span className="text-blue-400">Project:</span> {process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'MISSING'}</p>
                  <p><span className="text-blue-400">Auth Domain:</span> {process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'MISSING'}</p>
                  <p><span className="text-blue-400">Status:</span> {isLoading ? 'LOADING' : 'IDLE'}</p>
                  <p><span className="text-blue-400">User:</span> {auth.currentUser ? auth.currentUser.email : 'NONE'}</p>
                  {errorStatus && <p className="text-red-400 font-bold">Error: {errorStatus}</p>}
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => window.location.reload()}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-sky-400"
                    >
                      Hard Refresh
                    </button>
                    <button
                      onClick={async () => {
                        await auth.signOut();
                        localStorage.clear();
                        window.location.reload();
                      }}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-orange-400"
                    >
                      Reset Auth Cache
                    </button>
                  </div>
                </div>
              </details>
            </div>
          </div>
        </CardContent>
        <CardFooter className="p-8 pt-0 flex flex-col space-y-6 text-center">
          <p className="text-xs text-slate-400 px-6 leading-relaxed">
            By creating an account, you agree to our <Link href="#" className="text-primary font-bold hover:underline">Terms of Service</Link> and <Link href="#" className="text-primary font-bold hover:underline">Privacy Policy</Link>.
          </p>
          <p className="text-sm text-muted-foreground border-t pt-6 w-full">
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-bold hover:underline">Sign In</Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}