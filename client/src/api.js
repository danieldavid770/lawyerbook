export const API = import.meta.env.VITE_API_URL || 'http://localhost:5050';

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (localStorage.token) headers.Authorization = `Bearer ${localStorage.token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await fetch(`${API}/api${path}`, { method, headers, body }).catch(() => {
    throw new Error('אין חיבור לשרת');
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    // token expired or account blocked
    if (localStorage.token && (res.status === 401 || data?.message?.includes('נחסם על ידי'))) {
      window.dispatchEvent(new CustomEvent('logout', { detail: data?.message }));
    }
    throw new Error(data?.message || 'משהו השתבש');
  }
  return data;
}

export function form(fields) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined && value !== null) fd.append(key, value);
  return fd;
}

const rtf = new Intl.RelativeTimeFormat('he', { numeric: 'auto' });
export function ago(date) {
  const seconds = (new Date(date) - Date.now()) / 1000;
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (Math.abs(seconds) >= size) {
      if (unit === 'day' && Math.abs(seconds) > 7 * 86400) return new Date(date).toLocaleDateString('he-IL');
      return rtf.format(Math.round(seconds / size), unit).replace(' (1)', '');
    }
  }
  return 'עכשיו';
}

export const NOTIFICATION_TEXT = { like: 'סימנ/ה לייק לפוסט שלך', comment: 'הגיב/ה על הפוסט שלך', follow: 'התחיל/ה לעקוב אחריך' };
