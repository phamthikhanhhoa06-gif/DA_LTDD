require('dotenv').config();

const {
  auth: firebaseAuth,
} = require('./src/config/firebaseAdmin');

const email = process.argv[2];

if (!email) {
  console.log('Cách dùng: node checkUser.js hoa06@huit.edu.vn');
  process.exit(1);
}

firebaseAuth
  .getUserByEmail(email)
  .then((user) => {
    console.log('UID           :', user.uid);
    console.log('Email         :', user.email);
    console.log('Email verified:', user.emailVerified);
    console.log('Disabled      :', user.disabled);
    console.log(
      'Providers     :',
      user.providerData.map((p) => p.providerId).join(', ')
    );
  })
  .catch((err) => {
    console.error('Không tìm thấy user hoặc lỗi Firebase:');
    console.error(err.message);
  });