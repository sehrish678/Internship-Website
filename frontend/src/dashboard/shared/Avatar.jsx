import { useState } from "react";
import "./Avatar.css";

export const CURATED_AVATARS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80",
];

export function getAvatarFor(idOrName, index = 0) {
  if (!idOrName) return CURATED_AVATARS[index % CURATED_AVATARS.length];
  let hash = 0;
  const str = String(idOrName);
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % CURATED_AVATARS.length;
  return CURATED_AVATARS[idx];
}

export default function Avatar({ src, name = "User", size = "md", className = "" }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const imgSrc = src !== undefined ? src : getAvatarFor(name);

  return (
    <div className={`vx-avatar vx-avatar-${size} ${className}`} aria-label={name}>
      {!failed && imgSrc ? (
        <img
          src={imgSrc}
          alt={name}
          className="vx-avatar-img"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="vx-avatar-fallback">{initials || "U"}</span>
      )}
    </div>
  );
}