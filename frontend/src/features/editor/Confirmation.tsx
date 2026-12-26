import { useTranslation } from "react-i18next";
import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  title: string;
  children: ReactNode;
  actionLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Inline confirmation: focus starts on the safer action, before any mutation. */
export function Confirmation({
  title,
  children,
  actionLabel,
  onCancel,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancel.current?.focus();
  }, []);
  return (
    <section className="editor-box notice" aria-labelledby="confirm-title">
      <h3 id="confirm-title">{title}</h3>
      <p>{children}</p>
      <div className="actions">
        <button ref={cancel} type="button" onClick={onCancel}>
          {t("cancel")}
        </button>
        <button type="button" className="primary" onClick={onConfirm}>
          {actionLabel}
        </button>
      </div>
    </section>
  );
}
