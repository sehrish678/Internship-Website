import { useEffect, useState } from "react";
import { FiUser } from "react-icons/fi";
import "./Avatar.css";

// Kept as a compatibility export for older views; profile pictures are user-uploaded now.
export const CURATED_AVATARS = [];
export const getAvatarFor = () => null;

export default function Avatar({ src, name = "User", size = "md", className = "" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
  const imgSrc = src?.startsWith("/api/") ? `${apiBase}${src.slice(4)}` : src || null;

  return (
    <div className={`vx-avatar vx-avatar-${size} ${className}`} role="img" aria-label={`${name} profile picture`}>
      {!failed && imgSrc ? (
        <img
          src={imgSrc}
          alt={name}
          className="vx-avatar-img"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="vx-avatar-fallback" aria-hidden="true"><FiUser /></span>
      )}
    </div>
  );
}
