import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ago } from '../api.js';
import { Avatar, Icon, useApp } from './ui.jsx';

export default function PostCard({ post: initial, onDelete, expanded = false }) {
  const { user, toast } = useApp();
  const [post, setPost] = useState(initial);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState('');
  const [showAll, setShowAll] = useState(expanded);
  const mine = post.author?._id === user._id;
  const comments = showAll ? post.comments : post.comments.slice(-2);

  async function run(name, fn) {
    setBusy(name);
    try { await fn(); } catch (err) { toast(err.message); }
    setBusy('');
  }

  const like = () => run('like', async () => {
    await api(`/posts/${post._id}/like`, { method: post.liked ? 'DELETE' : 'POST' });
    setPost((p) => ({ ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1) }));
  });

  const addComment = (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    run('comment', async () => {
      const created = await api(`/posts/${post._id}/comments`, { method: 'POST', body: { text: comment } });
      setPost((p) => ({ ...p, comments: [...p.comments, created] }));
      setComment('');
    });
  };

  const removeComment = (id) => run('comment', async () => {
    await api(`/posts/${post._id}/comments/${id}`, { method: 'DELETE' });
    setPost((p) => ({ ...p, comments: p.comments.filter((c) => c._id !== id) }));
  });

  const suggest = () => run('ai', async () => {
    const res = await api('/ai', { method: 'POST', body: { action: 'reply', text: post.text } });
    setComment(res.text.slice(0, 500));
  });

  const remove = () => confirm('למחוק את הפוסט?') && run('delete', async () => {
    await api(`/posts/${post._id}`, { method: 'DELETE' });
    onDelete?.(post._id);
  });

  return (
    <article className="card post">
      <header>
        <Link to={`/u/${post.author?._id}`}><Avatar user={post.author} size={44} /></Link>
        <div className="grow">
          <Link to={`/u/${post.author?._id}`}><strong>{post.author?.name}</strong></Link>
          <Link to={`/post/${post._id}`} className="meta">{ago(post.createdAt)}</Link>
        </div>
        {mine && (
          <>
            <Link className="link" to={`/post/${post._id}/edit`}>עריכה</Link>
            <button className="link danger" onClick={remove}>מחיקה</button>
          </>
        )}
      </header>

      <img className="post-image" src={post.image} alt={`תמונה לפוסט של ${post.author?.name}`} loading="lazy" />

      <div className="post-actions">
        <button className={post.liked ? 'stat liked' : 'stat'} onClick={like} disabled={busy === 'like'} aria-pressed={post.liked} aria-label="לייק">
          <Icon name="heart" /> {post.likeCount}
        </button>
        <button className="stat" onClick={() => setShowAll(!showAll)} aria-label="תגובות"><Icon name="comment" /> {post.comments.length}</button>
      </div>

      <p className="post-text" dir="auto">{post.text}</p>

      {!showAll && post.comments.length > 2 && (
        <button className="link muted" onClick={() => setShowAll(true)}>כל {post.comments.length} התגובות</button>
      )}
      <ul className="comments">
        {comments.map((c) => (
          <li key={c._id}>
            <Link to={`/u/${c.author?._id}`}><strong>{c.author?.name}</strong></Link> <span dir="auto">{c.text}</span>
            {c.author?._id === user._id && <button className="link danger" onClick={() => removeComment(c._id)}>מחיקה</button>}
          </li>
        ))}
      </ul>

      <form className="comment-form" onSubmit={addComment}>
        <input value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} placeholder="כתיבת תגובה…" aria-label="תגובה" />
        <button type="button" className="link gold" onClick={suggest} disabled={!!busy}>{busy === 'ai' ? 'חושב…' : '✨ הצעה'}</button>
        <button className="link" disabled={!!busy || !comment.trim()}>{busy === 'comment' ? 'בודק…' : 'פרסום'}</button>
      </form>
    </article>
  );
}
