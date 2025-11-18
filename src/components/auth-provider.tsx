'use client';

import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export interface AuthUser extends User {
  isAdmin?: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
});

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          let authUser: AuthUser;

          if (userDoc.exists()) {
            // User document exists, update last active and set user
            await updateDoc(userDocRef, { lastActive: serverTimestamp() });
            const userData = userDoc.data();
            authUser = { ...firebaseUser, isAdmin: userData.role === 'admin' };
          } else {
            // User document doesn't exist, create it.
            // This handles the case for the very first sign-in after sign-up.
            const newUser = {
              uid: firebaseUser.uid,
              name: firebaseUser.displayName,
              email: firebaseUser.email,
              role: 'user', // Default role
              createdAt: serverTimestamp(),
              lastActive: serverTimestamp()
            };
            await setDoc(userDocRef, newUser);
            authUser = { ...firebaseUser, isAdmin: false };
          }
          setUser(authUser);
        } catch (error) {
          console.error("Error fetching or creating user document:", error);
          setUser(firebaseUser); // Fallback to basic user object
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const value = { user, loading };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  return useContext(AuthContext);
};
