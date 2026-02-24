// Simple test to verify admin role checking works correctly
// This can be used to test the admin functionality

import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export async function testAdminAccess(userId: string) {
  try {
    console.log('Testing admin access for user:', userId);
    
    const userDocRef = doc(db, 'users', userId);
    const userDoc = await getDoc(userDocRef);
    
    if (!userDoc.exists()) {
      console.log('User document does not exist');
      return { isAdmin: false, error: 'User not found' };
    }
    
    const userData = userDoc.data();
    console.log('User data:', userData);
    console.log('User role:', userData?.role);
    
    const isAdmin = userData?.role === 'admin';
    console.log('Is admin:', isAdmin);
    
    return { isAdmin, userData, error: null };
  } catch (error) {
    console.error('Error testing admin access:', error);
    return { isAdmin: false, error: error.message };
  }
}

// Usage example:
// testAdminAccess('some-user-id').then(result => console.log(result));