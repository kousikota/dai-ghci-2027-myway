import { useId, type InputHTMLAttributes } from "react";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  /** Help kept behind a small "i" beside the label: shown on hover, focus or a tap. */
  info?: string;
  error?: string;
}

/**
 * A labelled text input with an optional hint and an error announced to screen readers. Help
 * given as `info` is read out with the input just like a hint; it only looks different.
 */
export function Field({ label, hint, info, error, ...inputProps }: FieldProps) {
  const id = useId();
  const hintId = hint || info ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="field">
      {info ? (
        <div className="field-label-row">
          <label htmlFor={id}>{label}</label>
          <span className="info-tip">
            <button type="button" className="info-tip-button" aria-label={`About ${label}`}>
              i
            </button>
            <span id={hintId} role="tooltip" className="info-tip-text">
              {info}
            </span>
          </span>
        </div>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...inputProps} />
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
