// Usage: FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" npm run make-admin -- someone@example.com
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const email = process.argv[2];
if (!email || !process.env.FIREBASE_SERVICE_ACCOUNT) { console.error('Need an email argument and FIREBASE_SERVICE_ACCOUNT.'); process.exit(1); }
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const user = await getAuth().getUserByEmail(email);
await getFirestore().doc(`adminUsers/${user.uid}`).set({ role: 'owner', email, createdAt: Date.now() });
console.log(`${email} is now an owner.`);
