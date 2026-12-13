import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';

export const firebaseConfig = {
  apiKey: 'AIzaSyAN8z7sLDEGmaXkVWu9VJM-OH6bcNALkAA',
  authDomain: 'womart-b44ed.firebaseapp.com',
  projectId: 'womart-b44ed',
  storageBucket: 'womart-b44ed.firebasestorage.app',
  messagingSenderId: '825211323039',
  appId: '1:825211323039:web:b0e840fe1c8e1e1c89d8aa',
  measurementId: 'G-BN5FXE04XD',
};

export const firebaseApp: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth: Auth = getAuth(firebaseApp);
