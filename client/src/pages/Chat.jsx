import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ago, api } from '../api.js';
import { Avatar, Icon, useApp } from '../components/ui.jsx';

export default function Chat() {
  const { id } = useParams();
  const { user, socket, toast, countUnreadChats } = useApp();
  const [chats, setChats] = useState([]);
  const [filter, setFilter] = useState('');
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const end = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  const loadChats = useCallback(() => api('/chat')
    .then((rows) => { setChats(rows); countUnreadChats(rows); })
    .catch((e) => toast(e.message)), [toast, countUnreadChats]);
  useEffect(() => { loadChats(); }, [loadChats, id]);

  useEffect(() => {
    setThread(null);
    setTyping(false);
    setText('');
    if (!id) return;
    let alive = true;
    api(`/chat/${id}`).then((t) => { if (alive) { setThread(t); loadChats(); } }).catch((e) => toast(e.message));
    return () => { alive = false; };
  }, [id, toast, loadChats]);

  useEffect(() => {
    if (!socket) return;
    const onMessage = (m) => {
      const partner = m.from === user._id ? m.to : m.from;
      if (partner === id) {
        setThread((t) => t && (t.messages.some((x) => x._id === m._id) ? t : { ...t, messages: [...t.messages, m] }));
        setTyping(false);
        if (m.from === id) api(`/chat/${id}`).then(loadChats).catch(() => {}); // marks as read
        else loadChats();
      } else loadChats();
    };
    const onTyping = (from) => {
      if (from !== id) return;
      setTyping(true);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 2500);
    };
    const onPresence = ({ userId, online }) => {
      if (userId === id) setThread((t) => t && { ...t, online });
      setChats((list) => list.map((c) => (c.user._id === userId ? { ...c, online } : c)));
    };
    socket.on('message', onMessage);
    socket.on('typing', onTyping);
    socket.on('presence', onPresence);
    return () => { socket.off('message', onMessage); socket.off('typing', onTyping); socket.off('presence', onPresence); };
  }, [socket, id, user._id, loadChats]);

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [thread?.messages.length, typing]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const m = await api(`/chat/${id}`, { method: 'POST', body: { text } });
      setThread((t) => (t.messages.some((x) => x._id === m._id) ? t : { ...t, messages: [...t.messages, m] }));
      setText('');
      loadChats();
    } catch (err) { toast(err.message); }
    setSending(false);
  }
  function type(value) {
    setText(value);
    if (Date.now() - lastTypingSent.current > 1500) {
      socket?.emit('typing', id);
      lastTypingSent.current = Date.now();
    }
  }

  return (
    <div className={`card chat ${id ? 'open' : ''}`}>
      <div className="chat-list">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="חיפוש שיחה" aria-label="חיפוש שיחה" />
        <ul className="list">
          {chats.filter((c) => c.user.name.includes(filter)).map((c) => (
            <li key={c.user._id}>
              <Link to={`/chat/${c.user._id}`} className={`user-row${c.user._id === id ? ' active' : ''}`}>
                <span className={c.online ? 'presence on' : 'presence'}><Avatar user={c.user} /></span>
                <span className="grow"><strong>{c.user.name}</strong><small>{c.last}</small></span>
                {c.unread > 0 && c.user._id !== id && <b className="badge">{c.unread}</b>}
              </Link>
            </li>
          ))}
        </ul>
        {chats.length === 0 && <p className="muted">אין שיחות עדיין. אפשר להתחיל מתוך פרופיל של משתמש.</p>}
      </div>

      <div className="thread">
        {!id && <p className="empty">בחרו שיחה מהרשימה</p>}
        {id && !thread && <p className="empty">טוען…</p>}
        {thread && (
          <>
            <header>
              <Link to="/chat" className="icon-btn mobile-only" aria-label="חזרה לרשימה"><Icon name="back" /></Link>
              <Link to={`/u/${thread.user._id}`}><Avatar user={thread.user} /></Link>
              <strong>{thread.user.name}</strong>
              <small className={thread.online ? 'online' : 'muted'}>{thread.online ? 'מחובר/ת' : 'לא מחובר/ת'}</small>
            </header>
            <ol className="messages" aria-live="polite">
              {thread.messages.map((m) => (
                <li key={m._id} className={m.from === user._id ? 'sent' : 'received'}>
                  <span dir="auto">{m.text}</span><small>{ago(m.createdAt)}</small>
                </li>
              ))}
              {typing && <li className="received typing">מקליד/ה…</li>}
              <li ref={end} />
            </ol>
            <form onSubmit={send}>
              <input value={text} onChange={(e) => type(e.target.value)} maxLength={1000} placeholder="כתיבת הודעה…" aria-label="הודעה" />
              <button className="btn" disabled={!text.trim() || sending}>שליחה</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
