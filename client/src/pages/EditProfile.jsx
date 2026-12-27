import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, form } from '../api.js';
import { Avatar, useApp } from '../components/ui.jsx';

export default function EditProfile() {
  const { user, setUser, toast } = useApp();
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [details, setDetails] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState('');
  const navigate = useNavigate();
  const preview = useMemo(() => file && URL.createObjectURL(file), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  async function save(e) {
    e.preventDefault();
    setBusy('save');
    try {
      setUser(await api('/users/me', { method: 'PATCH', body: form({ name, bio, avatar: file }) }));
      navigate(`/u/${user._id}`);
    } catch (err) { toast(err.message); setBusy(''); }
  }
  async function writeBio() {
    setBusy('ai');
    try {
      const res = await api('/ai', { method: 'POST', body: { action: 'bio', text: details } });
      setBio(res.text.slice(0, 200));
    } catch (err) { toast(err.message); }
    setBusy('');
  }

  return (
    <form className="card narrow stack" onSubmit={save}>
      <h1>עריכת פרופיל</h1>
      <label className="avatar-pick">
        <Avatar user={{ ...user, avatar: preview || user.avatar }} size={96} />
        <span className="link">החלפת תמונה</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => setFile(e.target.files[0])} />
      </label>
      <label>שם<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={40} required /></label>
      <label>תיאור קצר<textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} rows={3} /></label>
      <div className="row">
        <input className="grow" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={200} placeholder="תחום, ותק, עיר…" aria-label="פרטים לכתיבת תיאור" />
        <button type="button" className="btn ghost" onClick={writeBio} disabled={!details.trim() || !!busy}>{busy === 'ai' ? 'כותב…' : '✨ כתוב לי תיאור'}</button>
      </div>
      <button className="btn" disabled={!!busy}>{busy === 'save' ? 'שומר…' : 'שמירה'}</button>
    </form>
  );
}
