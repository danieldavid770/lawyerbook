import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ago, api } from '../api.js';
import { Avatar, Status, useApp, useLoad } from '../components/ui.jsx';

const TABS = { users: 'משתמשים', posts: 'פוסטים', blocked: 'תוכן שנחסם על ידי AI' };

export default function Admin() {
  const { toast } = useApp();
  const [tab, setTab] = useState('users');
  const [loaded, setLoaded, error] = useLoad(`/admin/${tab}`);

  async function block(u) {
    if (!confirm(u.blocked ? `לבטל את החסימה של ${u.name}?` : `לחסום את ${u.name}?`)) return;
    try {
      await api(`/admin/users/${u._id}`, { method: 'PATCH', body: { blocked: !u.blocked } });
      setLoaded((list) => list.map((x) => (x._id === u._id ? { ...x, blocked: !u.blocked } : x)));
    } catch (err) { toast(err.message); }
  }
  async function removePost(id) {
    if (!confirm('למחוק את הפוסט לצמיתות?')) return;
    try {
      await api(`/admin/posts/${id}`, { method: 'DELETE' });
      setLoaded((list) => list.filter((x) => x._id !== id));
    } catch (err) { toast(err.message); }
  }

  return (
    <section className="card stack admin">
      <h1>עמוד ניהול</h1>
      <div className="tabs" role="tablist">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {!loaded ? <Status error={error} /> : (
        <ul className="list">
          {tab === 'users' && loaded.map((u) => (
            <li key={u._id} className="user-row">
              <Avatar user={u} />
              <Link to={`/u/${u._id}`} className="grow"><strong>{u.name}</strong><small dir="ltr">{u.email}</small></Link>
              <span className="muted">{u.role === 'admin' ? 'מנהל' : u.blocked ? 'חסום' : 'משתמש'}</span>
              {u.role !== 'admin' && <button className={u.blocked ? 'btn ghost' : 'btn warn'} onClick={() => block(u)}>{u.blocked ? 'ביטול חסימה' : 'חסימה'}</button>}
            </li>
          ))}
          {tab === 'posts' && loaded.map((p) => (
            <li key={p._id} className="user-row">
              <img className="thumb" src={p.image} alt="" />
              <Link to={`/post/${p._id}`} className="grow"><strong>{p.author?.name}</strong><small>{p.text}</small></Link>
              <button className="btn warn" onClick={() => removePost(p._id)}>מחיקה</button>
            </li>
          ))}
          {tab === 'blocked' && loaded.map((b) => (
            <li key={b._id} className="user-row">
              <span className="grow"><strong>{b.user?.name} · {ago(b.createdAt)}</strong><small dir="auto">{b.text}</small><small className="error">{b.reason}</small></span>
            </li>
          ))}
        </ul>
      )}
      {loaded?.length === 0 && <p className="muted">אין מה להציג.</p>}
    </section>
  );
}
