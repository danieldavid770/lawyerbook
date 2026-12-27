import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ago, api, NOTIFICATION_TEXT } from '../api.js';
import { Avatar, Status, useApp, useLoad } from '../components/ui.jsx';

export default function Notifications() {
  const { socket, setUnread } = useApp();
  const [list, setList, error] = useLoad('/notifications');

  useEffect(() => {
    if (!list) return;
    setUnread(0);
    api('/notifications/read', { method: 'POST' }).catch(() => {});
  }, [list, setUnread]);

  useEffect(() => {
    if (!socket) return;
    const add = (n) => setList((l) => l && [n, ...l]);
    socket.on('notification', add);
    return () => socket.off('notification', add);
  }, [socket, setList]);

  if (!list) return <Status error={error} />;
  return (
    <section className="card narrow stack">
      <h1>התראות</h1>
      <ul className="list">
        {list.filter((n) => n.from).map((n) => (
          <li key={n._id} className={n.read ? '' : 'unread'}>
            <Link className="user-row" to={n.post ? `/post/${n.post}` : `/u/${n.from._id}`}>
              <Avatar user={n.from} />
              <span className="grow"><span><strong>{n.from.name}</strong> {NOTIFICATION_TEXT[n.type]}</span><small>{ago(n.createdAt)}</small></span>
            </Link>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="muted">אין התראות עדיין.</p>}
    </section>
  );
}
