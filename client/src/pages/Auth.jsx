import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../components/ui.jsx';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
};

export default function Auth({ register = false }) {
  const { login } = useApp();
  const [fields, setFields] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function attempt(fn) {
    setBusy(true);
    setError('');
    try { login(await fn()); } catch (err) { setError(err.message); setBusy(false); }
  }
  const submit = (e) => {
    e.preventDefault();
    attempt(() => api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: fields }));
  };
  const google = () => attempt(async () => {
    const [{ initializeApp, getApps }, { getAuth, GoogleAuthProvider, signInWithPopup }] =
      await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const app = getApps()[0] || initializeApp(firebaseConfig);
    const result = await signInWithPopup(getAuth(app), new GoogleAuthProvider());
    return api('/auth/google', { method: 'POST', body: { idToken: await result.user.getIdToken() } });
  });
  const field = (name, label, props) => (
    <label>
      {label}
      <input required value={fields[name]} onChange={(e) => setFields({ ...fields, [name]: e.target.value })} {...props} />
    </label>
  );

  return (
    <div className="auth">
      <section className="auth-brand">
        <img src="/logo.png" alt="LawyerBook" />
        <p>הרשת החברתית של עורכי הדין בישראל</p>
      </section>
      <form className="auth-form" onSubmit={submit}>
        <h1>{register ? 'פתיחת תיק חדש' : 'ברוכים השבים'}</h1>
        {register && field('name', 'שם מלא', { minLength: 2, maxLength: 40, autoComplete: 'name' })}
        {field('email', 'אימייל', { type: 'email', dir: 'ltr', autoComplete: 'email' })}
        {field('password', 'סיסמה', { type: 'password', dir: 'ltr', minLength: register ? 8 : undefined, autoComplete: register ? 'new-password' : 'current-password' })}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{register ? 'הרשמה' : 'התחברות'}</button>
        {firebaseConfig.apiKey && <button type="button" className="btn ghost" onClick={google} disabled={busy}>התחברות עם Google</button>}
        <p className="switch">
          {register ? <>כבר יש לך חשבון? <Link to="/login">התחברות</Link></> : <>אין לך חשבון? <Link to="/register">הרשמה</Link></>}
        </p>
      </form>
    </div>
  );
}
