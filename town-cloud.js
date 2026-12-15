import {firebaseConfig} from './town-config.js?v=release10';

import {nativeCredential,nativeProviderReady} from './town-native-auth.js?v=ink15';
import {eraseLetters} from './town-journal.js?v=safe20';
import {eraseSocial} from './town-social-data.js?v=ink15';

const native=!!globalThis.__TAIL_TOWN_NATIVE__;
const local=typeof location!=='undefined'&&['127.0.0.1','localhost'].includes(location.hostname)
  &&new URLSearchParams(location.search).get('emulator')==='1';
export const cloudEnabled=!!firebaseConfig||local;
export const isSimulator=local;
// Enable Apple on the web only after the project's Services ID and signing key are set.
export const providerReady=id=>native?nativeProviderReady(id):id==='google'||(id==='apple'&&(local||firebaseConfig?.appleEnabled===true));
function provider(sdk,id){
  if(!providerReady(id))fail('auth/native-provider-unavailable');
  if(id==='google')return new sdk.GoogleAuthProvider();
  const p=new sdk.OAuthProvider('apple.com');p.addScope('email');p.setCustomParameters({locale:'zh_CN'});return p;
}

function fail(code){throw Object.assign(new Error(code),{code});}
export async function writeSnapshot(sdk,db,ref,revision,payload){
  try{
    return await sdk.runTransaction(db,async tx=>{
      const current=(await tx.get(ref)).data();
      if(current?.payload===payload)return current.revision;
      if((current?.revision??0)!==revision)fail('conflict');
      const history=current?[{payload:current.payload,at:current.at},...current.history.slice(0,4)]:[];
      tx.set(ref,{payload,history,at:sdk.serverTimestamp(),revision:revision+1});
      return revision+1;
    });
  }catch(err){
    // Rules can reject the stale revision before the transaction retries. Only
    // classify this as a collision after an authorized re-read proves it.
    if(['permission-denied','aborted','failed-precondition'].includes(err.code)){
      const newest=(await sdk.getDoc(ref)).data();
      if(newest?.payload===payload)return newest.revision;
      if((newest?.revision??0)!==revision)fail('conflict');
    }
    throw err;
  }
}
export async function connect(onUser){
  if(!cloudEnabled)fail('unconfigured');
  const sdk=await import('./vendor/town-firebase.js?v=ink15');
  const options=local?{projectId:'demo-tail-town',apiKey:'local-emulator',authDomain:'localhost'}:firebaseConfig;
  const app=sdk.initializeApp(options,'tail-town');
  const auth=native?sdk.initializeAuth(app,{persistence:[sdk.indexedDBLocalPersistence,sdk.browserLocalPersistence]}):sdk.getAuth(app);
  const db=sdk.getFirestore(app);
  auth.languageCode='zh-CN';
  if(local){
    sdk.connectAuthEmulator(auth,'http://127.0.0.1:19099',{disableWarnings:true});
    sdk.connectFirestoreEmulator(db,'127.0.0.1',18088);
  }
  function userRef(uid){
    if(!auth.currentUser?.emailVerified||auth.currentUser.uid!==uid)fail('sign-in');
    return sdk.doc(db,'players',uid);
  }
  const api={
    user:()=>auth.currentUser,
    signOut:()=>sdk.signOut(auth),
    async signUp(email,pass){
      const {user}=await sdk.createUserWithEmailAndPassword(auth,email,pass);
      await sdk.sendEmailVerification(user);
    },
    signIn:(email,pass)=>sdk.signInWithEmailAndPassword(auth,email,pass),
    async loginWith(id){
      if(native)return sdk.signInWithCredential(auth,await nativeCredential(id,sdk));
      return sdk.signInWithPopup(auth,provider(sdk,id));
    },
    session(uid){
      userRef(uid);return {uid,db,sdk};
    },
    async remove(uid,id,password,prepare){
      const user=auth.currentUser;
      const check=()=>{if(!user||auth.currentUser?.uid!==uid||user.uid!==uid)fail('sign-in');};
      check();
      if(id==='password')await sdk.reauthenticateWithCredential(user,sdk.EmailAuthProvider.credential(user.email,password));
      else if(native)await sdk.reauthenticateWithCredential(user,await nativeCredential(id,sdk));
      else await sdk.reauthenticateWithPopup(user,provider(sdk,id));
      check();await prepare();check();
      if(user.emailVerified){
        // Other devices can retain a valid token while this browser clears
        // subcollections. Seal writes before the first scan, including retries.
        await user.getIdToken(true);check();
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('tail-town-close-v1:'+uid));
        const digest=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
        check();await sdk.setDoc(sdk.doc(db,'closedAccounts',digest),{});check();
        const own={sdk,db,uid};
        await eraseSocial(own);check();
        await eraseLetters(own);check();
        await sdk.deleteDoc(userRef(uid));check();
      }
      await sdk.deleteUser(user);
    },
    reset:email=>sdk.sendPasswordResetEmail(auth,email),
    resend:()=>sdk.sendEmailVerification(auth.currentUser),
    async verify(){
      const user=auth.currentUser;
      await sdk.reload(user);await user.getIdToken(true);
      if(!user.emailVerified)fail('unverified');
    },
    async read(uid){
      const doc=await sdk.getDoc(userRef(uid));return doc.data()||null;
    },
    write:(uid,revision,payload)=>writeSnapshot(sdk,db,userRef(uid),revision,payload)
  };
  sdk.onAuthStateChanged(auth,u=>onUser(u,api));
  return api;
}
