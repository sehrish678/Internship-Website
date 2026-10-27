import { useEffect } from "react";
import { FiX } from "react-icons/fi";

export default function Modal({ open, kicker, title, onClose, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="sd-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="sd-modal" role="dialog" aria-modal="true" aria-labelledby="sd-modal-title">
        <button className="sd-modal-close" aria-label="Close" onClick={onClose}><FiX /></button>
        {kicker && <span className="sd-kicker">{kicker}</span>}
        <h2 id="sd-modal-title">{title}</h2>
        {children}
      </section>
    </div>
  );
}