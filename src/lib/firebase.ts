import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

export const ADMIN_EMAIL = 'omartowfique24@gmail.com';

export function formatAuthErrorBn(err: unknown): {
  code: string;
  message: string;
  ignore?: boolean;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/cancelled-popup-request':
      return { code, message: '', ignore: true };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message:
          'লগ ইন পপআপ বন্ধ হয়ে গেছে। আবার চেষ্টা করে অন্য Google অ্যাকাউন্টটি বেছে নিন।',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'ব্রাউজার লগ ইন পপআপ ব্লক করেছে। অ্যাড্রেস বার থেকে Pop-ups Allow করে আবার চেষ্টা করুন।',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `এই ডোমেইনটি (${host || 'বর্তমান ডোমেইন'}) Firebase Authorized Domains-এ যুক্ত নেই। Firebase Console → Authentication → Settings → Authorized domains-এ গিয়ে ডোমেইনটি যোগ করুন।`,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Firebase Console-এ এই লগ ইন পদ্ধতিটি চালু নেই। Authentication → Sign-in method থেকে Google, Apple এবং Email/Password চালু করুন।',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message:
          'এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে "লগ ইন" ট্যাব থেকে প্রবেশ করুন।',
      };
    case 'auth/invalid-email':
      return {
        code,
        message: 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@gmail.com)।',
      };
    case 'auth/weak-password':
      return {
        code,
        message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
      };
    case 'auth/missing-password':
      return {
        code,
        message: 'অনুগ্রহ করে পাসওয়ার্ড লিখুন।',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। নতুন হলে "নতুন অ্যাকাউন্ট" থেকে সাইন আপ করুন।',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message:
          'এই ইমেইলটি আগে অন্য একটি পদ্ধতিতে যুক্ত ছিল। আগের পদ্ধতি দিয়ে লগ ইন করুন।',
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'এই অ্যাকাউন্টটি সাময়িকভাবে বন্ধ রাখা হয়েছে।',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'ইন্টারনেট সংযোগে সমস্যা হচ্ছে। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।',
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        message:
          'এই ব্রাউজারে cookies/storage বন্ধ আছে। সাধারণ Chrome বা Safari ব্রাউজারে খুলে লগ ইন করুন।',
      };
    case 'auth/internal-error':
      return {
        code,
        message:
          'Google লগ ইন সম্পন্ন হয়নি (auth/internal-error)। অন্য Google অ্যাকাউন্টটি blocked হলে Google Cloud → OAuth consent screen থেকে অ্যাপটি "In production" করুন এবং আবার চেষ্টা করুন।',
      };
    default: {
      const detail = code ? ` (${code})` : '';
      return {
        code: code || 'unknown',
        message: `সাইন ইন অসফল হয়েছে${detail}। পপআপ অনুমতি ও ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।`,
      };
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', errInfo.operationType, errInfo.path, errInfo.error);
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testConnection();
