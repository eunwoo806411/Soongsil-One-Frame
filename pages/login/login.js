import {signIn} from './login-request.js';
import {mountLayout} from '../../shared/js/layout.js';
import {signOut} from '../../shared/js/service.js';
import {pageUrl} from '../../shared/js/routes.js';

await mountLayout('login');
document.querySelector('#site-header .nav')?.remove();

const loginForm = document.querySelector('#login-form');
const studentIdInput = document.querySelector('#student-id');
const rememberIdInput = document.querySelector('#remember-id');
const REMEMBERED_ID_KEY = 'soongsil-hanjang:remembered-id';
const passwordInput = document.querySelector('#password');
const loginStatus = document.querySelector('#login-status');
const browseButton = document.querySelector('#browse');
const loginButton = document.querySelector('#login-button');
const loginLabel = loginButton.querySelector('.btn-label');
const togglePasswordButton = document.querySelector('#toggle-password');
const LOGIN_LABEL = '숭실대 계정으로 로그인';
let busy = false;

try {
    const rememberedId = localStorage.getItem(REMEMBERED_ID_KEY);
    if (rememberedId) {
        studentIdInput.value = rememberedId;
        rememberIdInput.checked = true;
    }
} catch {
    // 브라우저에서 저장소를 차단해도 로그인할 수 있습니다.
}

function updateRememberedId(id) {
    try {
        if (id) localStorage.setItem(REMEMBERED_ID_KEY, id);
        else localStorage.removeItem(REMEMBERED_ID_KEY);
    } catch {
        // 아이디 저장에 실패해도 로그인은 계속 진행합니다.
    }
}

rememberIdInput.addEventListener('change', () => {
    if (!rememberIdInput.checked) updateRememberedId('');
});

// ?next=upload 처럼 돌아갈 페이지가 있으면 로그인 후 그 페이지로 이동합니다. (정해진 페이지만 허용)
const RETURN_PAGES = ['main', 'upload', 'mypage', 'explore'];
export function completeLogin() {
    const next = new URL(location.href).searchParams.get('next');
    location.href = pageUrl(RETURN_PAGES.includes(next) ? next : 'main');
}

// 로그인과 둘러보기가 동시에 실행되지 않도록 함께 잠급니다.
function setBusy(value, signingIn = false) {
    busy = value;
    loginButton.disabled = value;
    browseButton.disabled = value;
    studentIdInput.disabled = value;
    rememberIdInput.disabled = value;
    passwordInput.disabled = value;
    togglePasswordButton.disabled = value;
    loginButton.classList.toggle('is-loading', value && signingIn);
    loginButton.setAttribute('aria-busy', String(value && signingIn));
    browseButton.setAttribute('aria-busy', String(value && !signingIn));
    loginLabel.textContent = value && signingIn ? '학교 계정 확인 중…' : LOGIN_LABEL;
}

togglePasswordButton.addEventListener('click', () => {
    const show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    togglePasswordButton.textContent = show ? '숨기기' : '보기';
    togglePasswordButton.setAttribute('aria-pressed', String(show));
    passwordInput.focus();
});

[studentIdInput, passwordInput].forEach(input => {
    input.addEventListener('input', () => { loginStatus.textContent = ''; });
});

loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const studentId = studentIdInput.value.trim();
    const password = passwordInput.value;
    loginStatus.textContent = '';
    if (!studentId) {
        loginStatus.textContent = '직번/학번을 입력하세요';
        studentIdInput.focus();
        return;
    }
    if (!password) {
        loginStatus.textContent = '비밀번호를 입력해 주세요.';
        passwordInput.focus();
        return;
    }
    setBusy(true, true);
    let failed = false;
    try {
        await signIn(studentId, password);
        if (rememberIdInput.checked) updateRememberedId(studentId);
        passwordInput.value = '';
        completeLogin();
    } catch (error) {
        failed = true;
        loginStatus.textContent = error.message || '로그인 중 오류가 발생했습니다.';
    } finally {
        setBusy(false);
        if (failed) passwordInput.select();
    }
});

browseButton.addEventListener('click', async event => {
    event.preventDefault();
    if (busy) return;
    loginStatus.textContent = '';
    setBusy(true);
    try {
        // 한 번만 요청하며, 실패하면 이동하지 않습니다.
        await signOut();
        passwordInput.value = '';
        completeLogin();
    } catch (error) {
        loginStatus.textContent = error.message || '로그아웃하지 못해 이동하지 않았어요.';
    } finally {
        setBusy(false);
    }
});
