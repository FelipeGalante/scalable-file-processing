import { useEffect } from "react";

interface ModalDialogProps {
  open: boolean;
  title: string;
  message: string;
  tone?: "success" | "error";
  closeLabel?: string;
  onClose: () => void;
}

export function ModalDialog({
  open,
  title,
  message,
  tone = "success",
  closeLabel = "OK",
  onClose,
}: ModalDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className={`custom-modal custom-modal-${tone}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <h3 className="custom-modal-title">{title}</h3>
        <p className="custom-modal-message">{message}</p>
        <div className="custom-modal-actions">
          <button type="button" className="primary" onClick={onClose}>
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
