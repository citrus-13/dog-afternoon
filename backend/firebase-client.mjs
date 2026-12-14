// Browser SDK entry. Only the public project identifiers are supplied at runtime.
export {initializeApp} from 'firebase/app';
export {getAuth,connectAuthEmulator,GoogleAuthProvider,createUserWithEmailAndPassword,
  signInWithEmailAndPassword,signInWithPopup,sendEmailVerification,sendPasswordResetEmail,
  reload,signOut,onAuthStateChanged} from 'firebase/auth';
export {getFirestore,connectFirestoreEmulator,doc,getDoc,runTransaction,serverTimestamp}
  from 'firebase/firestore/lite';
