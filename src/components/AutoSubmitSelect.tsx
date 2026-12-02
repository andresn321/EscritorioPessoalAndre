"use client";

export function AutoSubmitSelect({
  name,
  defaultValue,
  options,
  className,
  label,
}: {
  name: string;
  defaultValue: string;
  options: Record<string, string>;
  className?: string;
  label: string;
}) {
  return (
    <select
      key={defaultValue}
      name={name}
      aria-label={label}
      defaultValue={defaultValue}
      className={className}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    >
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
