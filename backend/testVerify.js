require('dotenv').config();

const {
  auth: firebaseAuth,
} = require('./src/config/firebaseAdmin');

console.log(
  'typeof firebaseAuth.verifyIdToken =',
  typeof firebaseAuth.verifyIdToken
);

const token = process.argv[2];

if (!token || token.split('.').length !== 3) {
  console.log('Cách dùng:');
  console.log('node testVerify.js "<ID_TOKEN_THẬT>"');
  console.log('');
  console.log('Token phải là token thật, thường bắt đầu bằng eyJ...');
  process.exit(1);
}

firebaseAuth
  .verifyIdToken(token)
  .then((decoded) => {
    console.log('✅ TOKEN HỢP LỆ');
    console.log('uid  :', decoded.uid);
    console.log('email:', decoded.email);
    console.log('aud  :', decoded.aud);
  })
  .catch((err) => {
    console.log('❌ TOKEN KHÔNG HỢP LỆ');
    console.log('code   :', err.code);
    console.log('message:', err.message);
  });