// Browser SDK entry. Only the public project identifiers are supplied at runtime.
export {initializeApp} from 'firebase/app';
export {getAuth,initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,
  connectAuthEmulator,GoogleAuthProvider,OAuthProvider,EmailAuthProvider,
  createUserWithEmailAndPassword,signInWithEmailAndPassword,signInWithPopup,signInWithCredential,
  reauthenticateWithCredential,reauthenticateWithPopup,deleteUser,sendEmailVerification,
  sendPasswordResetEmail,reload,signOut,onAuthStateChanged} from 'firebase/auth';
export {getFirestore,connectFirestoreEmulator,doc,getDoc,runTransaction,serverTimestamp,
  collection,getDocs,query,where,orderBy,limit,startAfter,documentId,setDoc,deleteDoc,writeBatch}
  from 'firebase/firestore/lite';
