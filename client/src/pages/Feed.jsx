import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import PostCard from '../components/PostCard.jsx';
import { useLoad, UserRow } from '../components/ui.jsx';

export default function Feed() {
  const [posts, setPosts] = useState([]);
  const [state, setState] = useState({ hasMore: true, loading: false, error: '' });
  const [suggestions] = useLoad('/users/suggestions');
  const sentinel = useRef(null);
  const busy = useRef(false);
  const last = posts.at(-1)?.createdAt;

  const loadMore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await api(`/posts/feed${last ? `?before=${encodeURIComponent(last)}` : ''}`);
      setPosts((list) => [...list, ...data.posts.filter((p) => !list.some((x) => x._id === p._id))]);
      setState({ hasMore: data.hasMore, loading: false, error: '' });
    } catch (err) {
      setState({ hasMore: false, loading: false, error: err.message });
    }
    busy.current = false;
  }, [last]);

  // Infinite scroll: load the next page when the bottom marker comes into view
  useEffect(() => {
    if (!state.hasMore) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && loadMore(), { rootMargin: '400px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [loadMore, state.hasMore]);

  return (
    <div className="with-aside">
      <section className="column">
        <h1 className="sr-only">פיד</h1>
        {posts.map((post) => <PostCard key={post._id} post={post} onDelete={(id) => setPosts((l) => l.filter((p) => p._id !== id))} />)}
        {!state.hasMore && posts.length === 0 && !state.error && (
          <div className="card empty">
            <h2>הפיד עוד ריק</h2>
            <p>עקבו אחרי עמיתים והפוסטים שלהם יופיעו כאן.</p>
            <Link to="/search" className="btn">חיפוש עורכי דין</Link>
          </div>
        )}
        {state.error && <p className="empty error">{state.error}</p>}
        {state.loading && <p className="empty">טוען…</p>}
        <div ref={sentinel} />
      </section>
      <aside>
        <div className="card">
          <h2>אולי תכירו</h2>
          <ul className="list compact">{suggestions?.map((u) => <UserRow key={u._id} user={u} />)}</ul>
          {suggestions?.length === 0 && <p className="muted">אין כרגע הצעות.</p>}
        </div>
      </aside>
    </div>
  );
}
