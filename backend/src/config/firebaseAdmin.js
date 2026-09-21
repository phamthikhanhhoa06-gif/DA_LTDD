const path = require('path');
const fs = require('fs');

const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT || './serviceAccountKey.json';

const fullPath = path.resolve(process.cwd(), serviceAccountPath);

if (!fs.existsSync(fullPath)) {
  throw new Error(`Không tìm thấy service account: ${fullPath}`);
}

const serviceAccount = require(fullPath);

const firebaseApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: cert(serviceAccount),
    });

const firebaseAuth = getAuth(firebaseApp);

console.log(
  '[FIREBASE ADMIN] Initialized. project_id =',
  serviceAccount.project_id
);

module.exports = {
  app: firebaseApp,
  auth: firebaseAuth,
};