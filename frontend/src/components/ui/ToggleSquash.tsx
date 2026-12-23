import { useId } from 'react';

export interface ToggleSquashProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

/**
 * Reusable squash-and-stretch switch for settings and notification pages.
 */
export function ToggleSquash({
  checked,
  onChange,
  label,
  disabled = false,
}: ToggleSquashProps) {
  const id = useId();

  return (
    <label className="cp-toggle" htmlFor={id}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className="cp-toggle__track"
        onClick={() => onChange(!checked)}
      >
        <span className="cp-toggle__thumb" aria-hidden="true" />
      </button>
      <span>{label}</span>
    </label>
  );
}
