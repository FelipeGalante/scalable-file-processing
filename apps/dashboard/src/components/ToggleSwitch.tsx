interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  className?: string;
}

export function ToggleSwitch({ checked, onChange, label, className }: ToggleSwitchProps) {
  return (
    <label className={`toggle-switch ${className || ""}`}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`toggle-switch-control${checked ? " on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-switch-knob" />
      </button>
    </label>
  );
}
