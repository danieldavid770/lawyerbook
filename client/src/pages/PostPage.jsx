import { useNavigate, useParams } from 'react-router-dom';
import PostCard from '../components/PostCard.jsx';
import { Status, useLoad } from '../components/ui.jsx';

export default function PostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, , error] = useLoad(`/posts/${id}`);
  if (!post) return <Status error={error} />;
  return <div className="column narrow"><PostCard key={post._id} post={post} expanded onDelete={() => navigate(-1)} /></div>;
}
