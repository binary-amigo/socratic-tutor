import { ToggleGroup } from 'radix-ui'

export const Segmented = ({ label, value, onChange, options }) => (
  <ToggleGroup.Root type="single" aria-label={label} value={value} onValueChange={(v) => v && onChange(v)} className="inline-flex rounded-full bg-raised p-1">
    {options.map(([key, text]) => (
      <ToggleGroup.Item
        key={key}
        value={key}
        className="h-8 rounded-full px-3 text-sm font-medium text-muted transition-colors data-[state=on]:bg-card data-[state=on]:text-ink data-[state=on]:shadow-sm pointer-coarse:h-10"
      >
        {text}
      </ToggleGroup.Item>
    ))}
  </ToggleGroup.Root>
)
