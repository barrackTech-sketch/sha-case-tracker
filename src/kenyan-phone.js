export function normalizeKenyanPhone(value) {
  let digits = String(value || '').replace(/\D/g,'');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = '254' + digits.slice(1);
  else if (digits.length === 9 && (digits.startsWith('7') || digits.startsWith('1'))) digits = '254' + digits;
  return /^254[17]\d{8}$/.test(digits) ? digits : '';
}
export function validKenyanPhone(value) { return !String(value || '').trim() || Boolean(normalizeKenyanPhone(value)); }
