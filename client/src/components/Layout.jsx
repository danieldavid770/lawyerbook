import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Icon, useApp } from './ui.jsx';

export default function Layout({ children }) {
  const { user, unread, unreadChats, logout } = useApp();
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const inConversation = /^\/chat\/.+/.test(pathname);
  const writing = pathname === '/new' || pathname.endsWith('/edit');

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    setTheme(next);
  };
  const search = (e) => {
    e.preventDefault();
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };
  const item = (to, icon, label, badge) => (
    <NavLink to={to} end={to === '/'}>
      <Icon name={icon} /><span>{label}</span>
      {badge > 0 && <b className="badge">{badge}</b>}
    </NavLink>
  );

  return (
    <div className={`shell${inConversation ? ' in-conversation' : ''}${writing ? ' writing' : ''}`}>
      <header className="topbar">
        <Link to="/" className="brand"><img src="/mark.png" alt="" /><span>Lawyer<em>Book</em></span></Link>
        <form className="top-search" onSubmit={search} role="search">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש משתמשים" aria-label="חיפוש משתמשים" />
        </form>
        <button className="icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        {user.role === 'admin' && <Link className="icon-btn mobile-only" to="/admin" aria-label="ניהול"><Icon name="admin" /></Link>}
        <Link className="icon-btn" to="/notifications" aria-label={`התראות (${unread} חדשות)`}>
          <Icon name="bell" />{unread > 0 && <b className="badge">{unread}</b>}
        </Link>
        <Link to={`/u/${user._id}`} aria-label="הפרופיל שלי"><Avatar user={user} size={34} /></Link>
      </header>

      <nav className="side" aria-label="תפריט">
        {item('/', 'feed', 'פיד')}
        {item('/search', 'search', 'חיפוש')}
        {item('/chat', 'chat', 'צ\'אט', unreadChats)}
        {item('/notifications', 'bell', 'התראות', unread)}
        {item(`/u/${user._id}`, 'profile', 'פרופיל')}
        {user.role === 'admin' && item('/admin', 'admin', 'ניהול')}
        <Link to="/new" className="btn new-post"><Icon name="plus" /> פוסט חדש</Link>
        <button className="link muted" onClick={() => logout()}>התנתקות</button>
      </nav>

      <main>{children}</main>

      <nav className="bottom" aria-label="תפריט">
        {item('/', 'feed', 'פיד')}
        {item('/search', 'search', 'חיפוש')}
        {item('/new', 'plus', 'חדש')}
        {item('/chat', 'chat', 'צ\'אט', unreadChats)}
        {item(`/u/${user._id}`, 'profile', 'פרופיל')}
      </nav>
    </div>
  );
}
