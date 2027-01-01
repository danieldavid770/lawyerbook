import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

const PATHS = {
  feed: 'M4 5h16M4 10h16M4 15h10M4 20h10',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12 5 5',
  chat: 'M4 5h16v11H9l-5 4z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zm4 5h4',
  profile: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 4-6 8-6s8 2 8 6',
  admin: 'M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z',
  plus: 'M12 5v14M5 12h14',
  heart: 'M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20z',
  comment: 'M20 12a8 8 0 0 1-12 7l-4 1 1-4a8 8 0 1 1 15-4z',
  back: 'M5 12h14m-6-6 6 6-6 6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
};
export const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

export function Avatar({ user, size = 40 }) {
  const style = { width: size, height: size, fontSize: size * 0.45 };
  return user?.avatar
    ? <img className="avatar" style={style} src={user.avatar} alt="" referrerPolicy="no-referrer" />
    : <span className="avatar" style={style} aria-hidden="true">{user?.name?.[0] || '?'}</span>;
}

export function FollowButton({ user, onChange }) {
  const [following, setFollowing] = useState(user.isFollowing);
  const [busy, setBusy] = useState(false);
  const { toast } = useApp();
  useEffect(() => setFollowing(user.isFollowing), [user._id, user.isFollowing]);

  async function toggle() {
    setBusy(true);
    try {
      await api(`/users/${user._id}/follow`, { method: following ? 'DELETE' : 'POST' });
      setFollowing(!following);
      onChange?.(!following);
    } catch (err) { toast(err.message); }
    setBusy(false);
  }
  return (
    <button className={following ? 'btn ghost' : 'btn'} onClick={toggle} disabled={busy}>
      {following ? 'הפסקת מעקב' : 'עקוב'}
    </button>
  );
}

export const UserRow = ({ user }) => (
  <li className="user-row">
    <Link to={`/u/${user._id}`}><Avatar user={user} /></Link>
    <Link to={`/u/${user._id}`} className="grow">
      <strong>{user.name}</strong>
      {user.bio && <small>{user.bio}</small>}
    </Link>
    <FollowButton user={user} />
  </li>
);

// Loads data for a page; returns [data, setData, error]
export function useLoad(path) {
  const [state, setState] = useState({});
  useEffect(() => {
    let alive = true;
    setState({});
    if (path) {
      api(path).then((data) => alive && setState({ data })).catch((err) => alive && setState({ error: err.message }));
    }
    return () => { alive = false; };
  }, [path]);
  const setData = useCallback((fn) => setState((s) => ({ data: typeof fn === 'function' ? fn(s.data) : fn })), []);
  return [state.data, setData, state.error];
}

export const Status = ({ error }) =>
  error ? <p className="empty error" role="alert">{error}</p> : <p className="empty">טוען…</p>;
