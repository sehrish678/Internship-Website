import { useEffect, useRef } from "react";
import { FiX } from "react-icons/fi";

export default function ConfirmModal({ open, kicker = "[ CONFIRM ]", title, body, confirmLabel, tone = "danger", onCancel, onConfirm }) {
  const ref = useRef(null);
  const cancelRef = useRef(onCancel);
  useEffect(() => { cancelRef.current = onCancel; });

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const node = ref.current;
    const items = () => [...node.querySelectorAll("button:not([disabled])")];
    items()[0]?.focus();

    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); cancelRef.current(); }
      if (e.key === "Tab") { // keep Tab inside the dialog
        const all = items();
        if (e.shiftKey && document.activeElement === all[0]) { e.preventDefault(); all.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === all.at(-1)) { e.preventDefault(); all[0].focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [open]);

  if (!open) return null;
  return (
    <div className="md-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <section ref={ref} className="md-modal" role="dialog" aria-modal="true" aria-labelledby="cm-title">
        <button className="md-close" aria-label="Close" onClick={onCancel}><FiX /></button>
        <span className="md-kicker">{kicker}</span>
        <h2 id="cm-title">{title}</h2>
        <p>{body}</p>
        <div className="md-modal-actions">
          <button className="md-secondary" onClick={onCancel}>Cancel</button>
          <button className={tone === "danger" ? "md-danger" : "md-primary"} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </section>
    </div>
  );
}
