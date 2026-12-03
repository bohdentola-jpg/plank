// Sign in / create account. One field at a time, Apple-ID style, with Dewey keeping an eye on you
// (and politely closing them while you type your password).
import { html, useState, useRef, useEffect } from '../../vendor/preact.js';
import { Btn, Field, toast } from '../ui.js';
import { Icon } from '../icons.js';
import { Dewey } from '../dewey.js';
import { AppIcon } from '../brand.js';
import { isEmail, accountExists, accountName, signIn, signUp, resetPassword, enterAccount } from '../store.js';
import { haptic, sound } from '../feedback.js';
import { cx } from '../util.js';

function strength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}
const STRENGTH = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'];
const STRENGTH_C = ['var(--bad)', 'var(--bad)', 'var(--warn)', 'var(--good)', 'var(--good)'];

export function AuthScreen() {
  const [step, setStep] = useState('email'); // email | signin | signup | reset
  const [dir, setDir] = useState(1);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [focus, setFocus] = useState('');

  const go = (s, d = 1) => { setErr(''); setDir(d); setStep(s); setShow(false); };
  const fail = (msg) => { setErr(msg); setShake((x) => x + 1); haptic('warning'); sound('error'); };

  const onEmail = () => {
    if (!isEmail(email)) return fail('Enter a valid email address.');
    haptic('light');
    setPw('');
    go(accountExists(email) ? 'signin' : 'signup');
  };
  const onSignIn = async () => {
    if (!pw) return fail('Enter your password.');
    setBusy(true);
    try {
      const [account] = await Promise.all([signIn({ email, password: pw }, { commit: false }), new Promise((r) => setTimeout(r, 450))]);
      setDone(true); setBusy(false);
      haptic('success'); sound('success');
      await new Promise((r) => setTimeout(r, 600));
      enterAccount(account);
    } catch (e) { setBusy(false); setDone(false); fail(e.message); }
  };
  const onSignUp = async () => {
    if (!name.trim()) return fail('What should Dewey call you?');
    if (pw.length < 8) return fail('Use at least 8 characters.');
    setBusy(true);
    try {
      const [account] = await Promise.all([signUp({ email, name, password: pw }, { commit: false }), new Promise((r) => setTimeout(r, 500))]);
      setDone(true); setBusy(false);
      haptic('success'); sound('success');
      await new Promise((r) => setTimeout(r, 600));
      enterAccount(account);
    } catch (e) { setBusy(false); setDone(false); fail(e.message); }
  };
  const onReset = async () => {
    if (pw.length < 8) return fail('Use at least 8 characters.');
    if (pw !== pw2) return fail('Those passwords don’t match.');
    setBusy(true);
    try {
      await resetPassword(email, pw);
      setBusy(false);
      toast('Password updated. Sign in with your new one.', { icon: 'check', tone: 'var(--good)' });
      setPw(''); setPw2('');
      go('signin', -1);
    } catch (e) { setBusy(false); fail(e.message); }
  };

  // Dewey watches the email as you type it, and covers his eyes for passwords.
  const look = focus === 'email' ? [Math.min(1, -0.8 + email.length / 18), 0.6] : focus === 'name' ? [Math.min(1, -0.8 + name.length / 12), 0.6] : [0, 0.15];
  const blind = focus === 'pw' && !show;
  const deweyMood = err ? 'worried' : done ? 'ecstatic' : 'happy';

  const eye = html`<button class="icon-btn plain" aria-label=${show ? 'Hide password' : 'Show password'} onPointerDown=${(e) => e.preventDefault()} onClick=${() => setShow(!show)}>
    <${Icon} name=${show ? 'eyeOff' : 'eye'} size=${20} /></button>`;

  const emailChip = html`<button class="auth-chip pressable" onClick=${() => go('email', -1)}>
    <${Icon} name="mail" size=${16} /> <span>${email.trim().toLowerCase()}</span> <span class="accent">Change</span></button>`;

  const s = strength(pw);

  return html`<div class="auth">
    <div class="auth-bg" aria-hidden="true">
      <div class="blob blob-1" /><div class="blob blob-2" /><div class="blob blob-3" />
      <svg class="auth-waves" viewBox="0 0 1440 320" preserveAspectRatio="none">
        <path class="w1" d="M0 160C180 120 360 120 540 160S900 200 1080 160 1440 120 1440 120V320H0Z" />
        <path class="w2" d="M0 200C200 170 380 230 600 200S960 150 1180 190 1440 210 1440 210V320H0Z" />
      </svg>
    </div>

    <div class="auth-wrap">
      <div class="auth-hero">
        <div class="auth-brand"><${AppIcon} size=${44} /><span class="display">Sip</span></div>
        <h1 class="t-hero auth-title">Hydration,<br /><span class="grad-text">with attitude.</span></h1>
        <p class="t-body auth-tag">The water tracker with a mascot who takes your hydration a little too personally.</p>
      </div>

      <div class="auth-card card glassy">
        <div class="auth-dewey"><${Dewey} mood=${deweyMood} size=${84} look=${look} blind=${blind} /></div>
        <div key=${step} class="auth-step" style=${`animation-name:${dir > 0 ? 'slideL' : 'slideR'}`}>
          ${step === 'email' && html`<div class="col gap-14">
            <div><h2 class="t-title">Welcome to Sip</h2><p class="t-sub mt-4">Sign in or create an account with your email.</p></div>
            <div onFocusIn=${() => setFocus('email')} onFocusOut=${() => setFocus('')}>
              <${Field} label="Email" type="email" name="email" autocomplete="email" inputmode="email" value=${email} onInput=${(v) => { setEmail(v); setErr(''); }} error=${err} shakeKey=${shake} autoFocus onEnter=${onEmail} />
            </div>
            <${Btn} block onClick=${onEmail}>Continue</${Btn}>
            <p class="auth-fine"><${Icon} name="lock" size=${13} /> Your account and data are stored privately on this device.</p>
          </div>`}

          ${step === 'signin' && html`<div class="col gap-14">
            <div><h2 class="t-title">Welcome back${accountName(email) ? `, ${accountName(email).split(' ')[0]}` : ''}</h2><p class="t-sub mt-4">Dewey missed you. Mostly.</p></div>
            ${emailChip}
            <div onFocusIn=${() => setFocus('pw')} onFocusOut=${() => setFocus('')}>
              <${Field} label="Password" type=${show ? 'text' : 'password'} name="password" autocomplete="current-password" value=${pw} onInput=${(v) => { setPw(v); setErr(''); }} error=${err} shakeKey=${shake} autoFocus onEnter=${onSignIn} aux=${eye} />
            </div>
            <${Btn} block busy=${busy} done=${done} onClick=${onSignIn}>Sign In</${Btn}>
            <button class="btn ghost sm" style="align-self:center" onClick=${() => { setPw(''); go('reset'); }}>Forgot password?</button>
          </div>`}

          ${step === 'signup' && html`<div class="col gap-14">
            <div><h2 class="t-title">Create your account</h2><p class="t-sub mt-4">Takes ten seconds. Dewey is already judging.</p></div>
            ${emailChip}
            <div onFocusIn=${() => setFocus('name')} onFocusOut=${() => setFocus('')}>
              <${Field} label="First name" name="name" autocomplete="given-name" value=${name} onInput=${(v) => { setName(v); setErr(''); }} autoFocus onEnter=${() => document.querySelector('.auth input[type=password], .auth input[name=password]')?.focus()} />
            </div>
            <div onFocusIn=${() => setFocus('pw')} onFocusOut=${() => setFocus('')}>
              <${Field} label="Create a password" type=${show ? 'text' : 'password'} name="password" autocomplete="new-password" value=${pw} onInput=${(v) => { setPw(v); setErr(''); }} error=${err} shakeKey=${shake} onEnter=${onSignUp} aux=${eye} />
              ${pw ? html`<div class="strength" aria-label=${'Password strength: ' + STRENGTH[s]}>${[0, 1, 2, 3].map((i) => html`<i style=${i < s ? `background:${STRENGTH_C[s]}` : ''} />`)}</div>
                <div class="t-sub" style=${`font-size:12.5px;margin:6px 4px 0;color:${STRENGTH_C[s]}`}>${STRENGTH[s]}</div>` : null}
            </div>
            <${Btn} block busy=${busy} done=${done} onClick=${onSignUp}>Create Account</${Btn}>
          </div>`}

          ${step === 'reset' && html`<div class="col gap-14">
            <div><h2 class="t-title">Reset password</h2><p class="t-sub mt-4">Sip accounts live on this device, so you can set a new password right here.</p></div>
            ${emailChip}
            <div onFocusIn=${() => setFocus('pw')} onFocusOut=${() => setFocus('')} class="col gap-14">
              <${Field} label="New password" type=${show ? 'text' : 'password'} autocomplete="new-password" value=${pw} onInput=${(v) => { setPw(v); setErr(''); }} autoFocus aux=${eye} />
              <${Field} label="Confirm new password" type=${show ? 'text' : 'password'} autocomplete="new-password" value=${pw2} onInput=${(v) => { setPw2(v); setErr(''); }} error=${err} shakeKey=${shake} onEnter=${onReset} />
            </div>
            <${Btn} block busy=${busy} onClick=${onReset}>Update Password</${Btn}>
            <button class="btn ghost sm" style="align-self:center" onClick=${() => go('signin', -1)}>Back to sign in</button>
          </div>`}
        </div>
      </div>
    </div>
  </div>`;
}
