import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { api, API, NOTIFICATION_TEXT } from './api.js';
import { AppContext } from './components/ui.jsx';
import Layout from './components/Layout.jsx';
import Auth from './pages/Auth.jsx';
import Feed from './pages/Feed.jsx';
import Profile from './pages/Profile.jsx';
import EditProfile from './pages/EditProfile.jsx';
import Search from './pages/Search.jsx';
import Chat from './pages/Chat.jsx';
import Notifications from './pages/Notifications.jsx';
import Admin from './pages/Admin.jsx';
import Editor from './pages/Editor.jsx';
import PostPage from './pages/PostPage.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.token);
  const [socket, setSocket] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [unread, setUnread] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const navigate = useNavigate();
  const path = useRef('');
  path.current = useLocation().pathname;

  const toast = useCallback((text, to) => {
    const id = crypto.randomUUID();
    setToasts((list) => [...list.slice(-2), { id, text, to }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 5000);
  }, []);

  // Unread messages for the menu badge; the conversation on screen counts as read
  const countUnreadChats = useCallback((rows) => {
    const open = path.current.match(/^\/chat\/(.+)/)?.[1];
    setUnreadChats(rows.reduce((sum, c) => sum + (c.user._id === open ? 0 : c.unread), 0));
  }, []);

  const login = ({ token, user }) => {
    localStorage.token = token;
    setUser(user);
    navigate('/');
  };
  const logout = useCallback((message) => {
    localStorage.removeItem('token');
    setUser(null);
    setUnread(0);
    setUnreadChats(0);
    navigate('/login');
    if (message) toast(message);
  }, [navigate, toast]);

  useEffect(() => {
    const onLogout = (e) => logout(e.detail);
    window.addEventListener('logout', onLogout);
    if (localStorage.token) api('/auth/me').then(setUser).catch((err) => toast(err.message)).finally(() => setLoading(false));
    return () => window.removeEventListener('logout', onLogout);
  }, [logout, toast]);

  useEffect(() => {
    if (!user?._id) return;
    const s = io(API, { auth: (cb) => cb({ token: localStorage.token }) });
    s.on('notification', (n) => {
      setUnread((count) => count + 1);
      toast(`${n.from.name} ${NOTIFICATION_TEXT[n.type]}`, n.post ? `/post/${n.post}` : `/u/${n.from._id}`);
    });
    s.on('message', (m) => {
      // on the chat page, Chat.jsx shows the message and updates the count itself
      if (m.from !== user._id && !path.current.startsWith('/chat')) {
        toast(`הודעה חדשה מ${m.sender.name}`, `/chat/${m.from}`);
        api('/chat').then(countUnreadChats).catch(() => {});
      }
    });
    // the server disconnects blocked users; /me then reports why
    s.on('disconnect', (reason) => reason === 'io server disconnect' && api('/auth/me').catch(() => {}));
    setSocket(s);
    api('/notifications').then((list) => setUnread(list.filter((n) => !n.read).length)).catch(() => {});
    api('/chat').then(countUnreadChats).catch(() => {});
    return () => { s.disconnect(); setSocket(null); };
  }, [user?._id, toast, countUnreadChats]);

  if (loading) return <p className="empty">טוען…</p>;

  return (
    <AppContext.Provider value={{ user, setUser, login, logout, socket, toast, unread, setUnread, unreadChats, countUnreadChats }}>
      {user ? (
        <Layout>
          <Routes>
            <Route path="/" element={<Feed />} />
            <Route path="/u/:id" element={<Profile />} />
            <Route path="/settings" element={<EditProfile />} />
            <Route path="/search" element={<Search />} />
            <Route path="/chat/:id?" element={<Chat />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/new" element={<Editor key="new" />} />
            <Route path="/post/:id" element={<PostPage />} />
            <Route path="/post/:id/edit" element={<Editor key="edit" />} />
            <Route path="/admin" element={user.role === 'admin' ? <Admin /> : <Navigate to="/" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </Layout>
      ) : (
        <Routes>
          <Route path="/login" element={<Auth key="login" />} />
          <Route path="/register" element={<Auth key="register" register />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => t.to
          ? <Link key={t.id} to={t.to} className="toast">{t.text}</Link>
          : <div key={t.id} className="toast">{t.text}</div>)}
      </div>
    </AppContext.Provider>
  );
}
