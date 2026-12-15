// The small subset Claude is told to use: fenced code, `code` and **bold**.
const inline = (text) =>
  text.split(/(`[^`]+`|\*\*.+?\*\*)/g).map((part, i) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>
    return part
  })

export default function Markdown({ children }) {
  return (children ?? '').split(/```[\w+-]*\n?/).map((part, i) =>
    i % 2 ? (
      <pre key={i}>{part.trimEnd()}</pre>
    ) : (
      part.trim() && (
        <span key={i} className="text">
          {inline(part.trim())}
        </span>
      )
    ),
  )
}
