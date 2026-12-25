import { readUser } from './account.js';
import { callApi } from './api.js';
import { mountDefs, place } from './dolls.js';

const byId = (id) => document.getElementById(id);
const forms = {
  'dang-ky': { path: '/api/account/register', title: 'Tạo tài khoản', submit: 'Đăng ký', autocomplete: 'new-password' },
  'dang-nhap': { path: '/api/account/login', title: 'Chào bạn trở lại', submit: 'Đăng nhập', autocomplete: 'current-password' },
};
const FORGOT = ' Nếu quên mật khẩu, bạn đăng ký tài khoản mới bằng email khác nhé.';
let doneMessage = '';
const current = () => (location.hash === '#dang-nhap' ? 'dang-nhap' : 'dang-ky');

function showForm() {
  const isRegister = current() === 'dang-ky';
  const { title, submit, autocomplete } = forms[current()];
  byId('gate-title').textContent = title;
  byId('submit').textContent = submit;
  for (const id of ['name-field', 'again-field']) {
    byId(id).hidden = !isRegister;
    byId(id).querySelector('input').disabled = !isRegister;
  }
  byId('password-note').hidden = !isRegister;
  byId('account-form').password.autocomplete = autocomplete;
  byId('account-form').passwordAgain.value = '';
  showMismatch(false);
  byId('account-error').textContent = '';
  byId('submit').disabled = false;
  byId('account-done').textContent = isRegister ? '' : doneMessage;
  byId('account-done').hidden = isRegister || !doneMessage;
  byId('tab-register').setAttribute('aria-selected', isRegister);
  byId('tab-login').setAttribute('aria-selected', !isRegister);
}

const isMismatched = ({ password, passwordAgain }) => !passwordAgain.disabled && password.value !== passwordAgain.value;

function showMismatch(isWrong) {
  byId('again-error').textContent = isWrong ? 'Mật khẩu nhập lại chưa khớp.' : '';
  byId('account-form').passwordAgain.setAttribute('aria-invalid', isWrong);
}

function drawFriends() {
  byId('friends').innerHTML = `<rect width="640" height="620" fill="url(#wallwarm)"/><circle cx="320" cy="60" r="260" fill="url(#lamplight)"/><rect y="372" width="640" height="130" fill="#c3d9ff"/><rect y="364" width="640" height="11" fill="#fff"/><rect y="500" width="640" height="120" fill="url(#floor)"/><rect y="496" width="640" height="7" fill="#fff" opacity=".8"/><g transform="translate(90 86)"><rect width="460" height="210" rx="30" fill="url(#frame)"/><rect x="14" y="14" width="432" height="182" rx="20" fill="url(#board)"/><text x="230" y="92" text-anchor="middle" fill="#f1fbf5" font-family="Playwrite VN" font-size="25">Chào mừng bạn đến lớp</text></g>`
    + place({ skin: '#f4c9a4', hair: '#5a3220', bun: true, lash: true, skirt: true, bottom: '#E0473C', pose: 'raise', mood: 'happy' }, 130, 578, 0.88, 'bob', 0)
    + place({ scarf: true, skin: '#e9b48a', hair: '#2a1b14', mood: 'laugh' }, 312, 582, 1.06, 'bob', -0.6)
    + place({ tie: true, skin: '#f0c098', hair: '#3d2418', long: true, lash: true, skirt: true, bottom: '#14315E', shoe: '#22355c', pose: 'raise', mood: 'happy' }, 500, 580, 1.2, 'bob', -1.1);
}

// Giữ lại email vừa đăng ký, chỉ để trống mật khẩu.
function askToLogIn({ password }) {
  doneMessage = 'Đăng ký thành công! Bạn đăng nhập để vào phòng luyện nhé.';
  password.value = '';
  location.hash = 'dang-nhap';
  password.focus();
}

mountDefs();
drawFriends();
showForm();
addEventListener('hashchange', showForm);
byId('tab-register').addEventListener('click', () => { location.hash = 'dang-ky'; });
byId('tab-login').addEventListener('click', () => { location.hash = 'dang-nhap'; });
byId('account-form').passwordAgain.addEventListener('change', () => showMismatch(isMismatched(byId('account-form'))));
byId('account-form').addEventListener('input', () => { if (!isMismatched(byId('account-form'))) showMismatch(false); });
byId('account-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (isMismatched(event.target)) {
    showMismatch(true);
    event.target.passwordAgain.focus();
    return;
  }
  byId('submit').disabled = true;
  byId('account-error').textContent = '';
  try {
    const { passwordAgain, ...account } = Object.fromEntries(new FormData(event.target));
    await callApi(forms[current()].path, account);
    if (current() === 'dang-nhap') location.href = 'phong.html';
    else askToLogIn(event.target);
  } catch (error) {
    byId('account-error').textContent = error.message + (error.message.includes('mật khẩu chưa đúng') ? FORGOT : '');
    byId('submit').disabled = false;
  }
});
if (await readUser()) location.replace('phong.html');
