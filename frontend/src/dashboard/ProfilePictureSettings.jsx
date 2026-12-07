import { useRef, useState } from "react";
import { FiCamera } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import { Avatar } from "./shared/index";
import "./profile-picture-settings.css";

export default function ProfilePictureSettings() {
  const { user, updateUser } = useAuth();
  const inputRef = useRef(null);
  const [localSrc, setLocalSrc] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await db.uploadProfilePicture(user, file);
      setLocalSrc(result.avatarUrl || "");
      updateUser({ avatarUrl: result.avatarUrl || null });
      setMessage("Profile picture updated.");
    } catch (cause) {
      setError(cause.message || "Could not upload the profile picture.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };

  return <div className="pps-wrap">
    <Avatar name={user?.name || "Account"} src={localSrc || db.profilePictureUrl(user)} size="lg" />
    <div className="pps-copy"><b>Profile picture</b><small>JPG, PNG, or WebP · up to 2 MB. A default icon is shown until you upload one.</small>
      <button type="button" onClick={() => inputRef.current?.click()} disabled={busy}><FiCamera /> {busy ? "Uploading…" : "Upload picture"}</button>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} hidden />
      {message && <span className="pps-success" role="status">{message}</span>}{error && <span className="pps-error" role="alert">{error}</span>}
    </div>
  </div>;
}
