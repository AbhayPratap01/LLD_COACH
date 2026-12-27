import { useId } from "react";

type Props = {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  readOnly: boolean;
  rows?: number;
};

export function DesignField(props: Props) {
  const { label, hint, value, onChange, placeholder, readOnly, rows = 5 } = props;
  const id = useId();

  return (
    <div className="rounded-2xl border border-white/10 bg-white/4 p-5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <p id={`${id}-hint`} className="mb-3 mt-1 text-xs text-slate-400">
        {hint}
      </p>
      <textarea
        id={id}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        maxLength={8000}
        readOnly={readOnly}
        placeholder={placeholder}
        className="w-full resize-y rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm leading-6 text-slate-200 outline-none transition placeholder:text-slate-500 focus:border-indigo-400/50 focus:ring-1 focus:ring-indigo-400/30 read-only:text-slate-400"
      />
    </div>
  );
}
