import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, form } from '../api.js';
import { Status, useApp, useLoad } from '../components/ui.jsx';

const ACTIONS = [
  ['caption', 'א', 'טקסט מתוך התמונה'],
  ['idea', 'ב', 'פוסט מרעיון'],
  ['improve', 'ג', 'שיפור הטקסט שלי'],
  ['hashtags', 'ד', 'הוספת האשטגים'],
  ['image', 'ה', 'יצירת תמונה מטקסט'],
];
const NEEDS_TOPIC = { idea: 'על מה הפוסט?', image: 'תארו את התמונה (עדיף באנגלית)' };

export default function Editor() {
  const { id } = useParams();
  const { user, toast } = useApp();
  const navigate = useNavigate();
  const [existing, , error] = useLoad(id ? `/posts/${id}` : null);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [style, setStyle] = useState('professional');
  const [menu, setMenu] = useState(false);
  const [asking, setAsking] = useState('');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState('');
  const preview = useMemo(() => file && URL.createObjectURL(file), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => { if (existing) setText(existing.text); }, [existing]);

  if (id && !existing) return <Status error={error} />;
  if (existing && existing.author?._id !== user._id) return <Status error="אפשר לערוך רק פוסט שלך" />;
  const shown = preview || existing?.image;

  function pickFile(picked) {
    if (picked && picked.size > 5 * 1024 * 1024) return toast('התמונה גדולה מדי (עד 5MB)');
    if (picked) setFile(picked);
  }

  async function runAi(action) {
    if (NEEDS_TOPIC[action] && asking !== action) { setAsking(action); setTopic(''); return; }
    if ((action === 'improve' || action === 'hashtags') && !text.trim()) return toast('כתבו קודם טקסט');
    if (action === 'caption' && !file) return toast('העלו קודם תמונה');
    setBusy(action);
    try {
      const res = await api('/ai', {
        method: 'POST',
        body: form({ action, style, text: NEEDS_TOPIC[action] ? topic : text, image: action === 'caption' ? file : null }),
      });
      if (action === 'image') {
        const blob = await (await fetch(res.image)).blob();
        setFile(new File([blob], 'ai.jpg', { type: blob.type }));
      } else {
        setText((current) => (action === 'hashtags' ? `${current.trim()}\n\n${res.text}` : res.text).slice(0, 2000));
      }
      setMenu(false);
      setAsking('');
    } catch (err) { toast(err.message); }
    setBusy('');
  }

  async function publish(e) {
    e.preventDefault();
    if (!shown) return toast('הוסיפו תמונה לפוסט');
    setBusy('publish');
    try {
      await api(id ? `/posts/${id}` : '/posts', { method: id ? 'PATCH' : 'POST', body: form({ text, image: file }) });
      navigate(id ? `/post/${id}` : `/u/${user._id}`);
    } catch (err) { toast(err.message); setBusy(''); }
  }

  return (
    <form className="card editor" onSubmit={publish}>
      <h1>{id ? 'עריכת פוסט' : 'פוסט חדש'}</h1>
      <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files[0]); }}>
        {shown ? <img src={shown} alt="התמונה שנבחרה" /> : <span>העלאת תמונה<small>לחיצה או גרירה, עד 5MB</small></span>}
        <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pickFile(e.target.files[0])} />
      </label>
      <div className="stack">
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={8} required dir="auto" placeholder="הטקסט של הפוסט… (אפשר לערוך)" aria-label="טקסט הפוסט" />
        <div className="row">
          <button type="button" className="btn ai" onClick={() => setMenu(!menu)} aria-expanded={menu}>✨ AI</button>
          <select className="grow" value={style} onChange={(e) => setStyle(e.target.value)} aria-label="סגנון לשיפור טקסט">
            <option value="professional">סגנון: מקצועי</option>
            <option value="serious">סגנון: רציני</option>
            <option value="funny">סגנון: מצחיק</option>
          </select>
        </div>
        {menu && (
          <ul className="ai-menu">
            {ACTIONS.map(([action, letter, label]) => (
              <li key={action}>
                <button type="button" onClick={() => runAi(action)} disabled={!!busy}>
                  <b>{letter}</b>{label}{busy === action && <small>עובד…</small>}
                </button>
                {asking === action && (
                  <div className="row">
                    <input autoFocus className="grow" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200} placeholder={NEEDS_TOPIC[action]}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (topic.trim() && !busy) runAi(action); } }} />
                    <button type="button" className="btn" disabled={!topic.trim() || !!busy} onClick={() => runAi(action)}>צור</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="row end">
          <button type="button" className="btn ghost" onClick={() => navigate(-1)}>ביטול</button>
          <button className="btn" disabled={!!busy || !text.trim()}>{busy === 'publish' ? 'בודק ומפרסם…' : id ? 'שמירה' : 'פרסום'}</button>
        </div>
      </div>
    </form>
  );
}
