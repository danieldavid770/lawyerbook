import { Link, useParams } from 'react-router-dom';
import { Avatar, FollowButton, Status, useApp, useLoad } from '../components/ui.jsx';

export default function Profile() {
  const { id } = useParams();
  const { user: me, logout } = useApp();
  const [profile, setProfile, error] = useLoad(`/users/${id}`);
  if (!profile) return <Status error={error} />;
  const mine = id === me._id;

  return (
    <section className="profile">
      <header>
        <Avatar user={profile} size={128} />
        <div>
          <h1>{profile.name}</h1>
          <dl>
            <div><dt>פוסטים</dt><dd>{profile.posts.length}</dd></div>
            <div><dt>עוקבים</dt><dd>{profile.followers}</dd></div>
            <div><dt>נעקבים</dt><dd>{profile.followingCount}</dd></div>
          </dl>
          {profile.bio && <p dir="auto">{profile.bio}</p>}
          <div className="row">
            {mine ? (
              <>
                <Link className="btn" to="/settings">עריכת פרופיל</Link>
                <button className="btn ghost mobile-only" onClick={() => logout()}>התנתקות</button>
              </>
            ) : (
              <>
                <FollowButton user={profile} onChange={(on) => setProfile((p) => ({ ...p, isFollowing: on, followers: p.followers + (on ? 1 : -1) }))} />
                <Link className="btn ghost" to={`/chat/${profile._id}`}>הודעה</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <div className="grid">
        {profile.posts.map((p) => (
          <Link key={p._id} to={`/post/${p._id}`}><img src={p.image} alt={p.text.slice(0, 80)} loading="lazy" /></Link>
        ))}
      </div>
      {profile.posts.length === 0 && <p className="empty">עדיין אין פוסטים.</p>}
    </section>
  );
}
