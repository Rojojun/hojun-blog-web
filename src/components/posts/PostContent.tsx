import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { mediaUrl } from '../../api/client'

export function PostContent({ content }: { content: string }) {
  return <Markdown remarkPlugins={[remarkGfm]} skipHtml components={{
    img: ({ src, alt, title }) => <img src={src ? mediaUrl(src) : undefined} alt={alt ?? ''} title={title} loading="lazy" />,
  }}>{content}</Markdown>
}
