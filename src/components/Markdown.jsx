import ReactMarkdown from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import { cn } from '../lib.js'

const ALLOWED = ['p', 'strong', 'em', 'code', 'pre', 'span', 'ul', 'ol', 'li', 'br']

export const Markdown = ({ className, children }) => (
  <div className={cn('prose', className)}>
    <ReactMarkdown allowedElements={ALLOWED} unwrapDisallowed rehypePlugins={[rehypeHighlight]}>
      {children}
    </ReactMarkdown>
  </div>
)
