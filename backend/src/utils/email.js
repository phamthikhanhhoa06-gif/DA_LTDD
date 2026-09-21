function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizeDomain(domain) {
  return String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getEmailDomain(email) {
  return normalizeEmail(email).split('@').pop();
}

function matchesEduDomain(email, allowedDomain) {
  const emailDomain = getEmailDomain(email);
  const domain = normalizeDomain(allowedDomain);

  if (!emailDomain || !domain) return false;

  // Cho phép chính xác huit.edu.vn hoặc subdomain dạng sv.huit.edu.vn
  return emailDomain === domain || emailDomain.endsWith(`.${domain}`);
}

module.exports = {
  normalizeEmail,
  normalizeDomain,
  isValidEmail,
  matchesEduDomain
};