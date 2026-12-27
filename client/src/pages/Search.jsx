import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLoad, UserRow } from '../components/ui.jsx';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [term, setTerm] = useState(q);
  const [results, , error] = useLoad(q.trim() ? `/users?q=${encodeURIComponent(q.trim())}` : null);

  useEffect(() => setTerm(q), [q]);
  useEffect(() => {
    const timer = setTimeout(() => term !== q && setParams(term ? { q: term } : {}, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [term, q, setParams]);

  return (
    <section className="card narrow stack">
      <h1>חיפוש משתמשים</h1>
      <input autoFocus value={term} onChange={(e) => setTerm(e.target.value)} placeholder="שם של עורך/ת דין" aria-label="חיפוש לפי שם" maxLength={40} />
      <ul className="list">{results?.map((u) => <UserRow key={u._id} user={u} />)}</ul>
      {results?.length === 0 && <p className="muted">לא נמצאו משתמשים בשם “{q}”.</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
