import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyA7LhJiGM_ygVRN8N6_1Ewt2UfkqHam-i8',
  authDomain: 'kinevalis.firebaseapp.com',
  projectId: 'kinevalis',
  storageBucket: 'kinevalis.firebasestorage.app',
  messagingSenderId: '40012968100',
  appId: '1:40012968100:web:6fd2f34b4cf2d2e6713631',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
}

export const db: Firestore = createFirestoreInstance();
