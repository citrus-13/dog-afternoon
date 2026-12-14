import {firebaseConfig} from './town-config.js?v=mobile1';

const local=typeof location!=='undefined'&&['127.0.0.1','localhost'].includes(location.hostname)
  &&new URLSearchParams(location.search).get('emulator')==='1';
export const cloudEnabled=!!firebaseConfig||local;
export const isSimulator=local;

function fail(code){throw Object.assign(new Error(code),{code});}
export async function connect(onUser){
  if(!cloudEnabled)fail('unconfigured');
  const sdk=await import('./vendor/town-firebase.js');
  const options=local?{projectId:'demo-tail-town',apiKey:'local-emulator',authDomain:'localhost'}:firebaseConfig;
  const app=sdk.initializeApp(options,'tail-town');
  const auth=sdk.getAuth(app),db=sdk.getFirestore(app);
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
    google:()=>sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider()),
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
    async write(uid,revision,payload){
      const ref=userRef(uid);
      return sdk.runTransaction(db,async tx=>{
        const current=(await tx.get(ref)).data();
        if(current?.payload===payload)return current.revision;
        if((current?.revision??0)!==revision)fail('conflict');
        const history=current?[{payload:current.payload,at:current.at},...current.history.slice(0,4)]:[];
        tx.set(ref,{payload,history,at:sdk.serverTimestamp(),revision:revision+1});
        return revision+1;
      });
    }
  };
  sdk.onAuthStateChanged(auth,u=>onUser(u,api));
  return api;
}
