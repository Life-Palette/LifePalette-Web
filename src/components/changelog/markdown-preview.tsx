import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";
import "highlight.js/styles/github-dark.css";

interface MarkdownPreviewProps {
  className?: string;
  content: string;
}

// 生成标题 ID
function generateId(text: string): string {
  return text
    .replace(/[\u{1F600}-\u{1F64F}]/gu, "") // 移除 emoji
    .replace(/[^\w\u4e00-\u9fa5\s-]/gu, "") // 保留中文、字母、数字
    .trim()
    .replace(/\s+/gu, "-")
    .toLowerCase();
}

// 自定义渲染组件 - 黑白简约风格
const components: Components = {
  a: ({ children, href, ...props }) => (
    <a
      className="text-primary font-medium transition-colors hover:underline"
      href={href}
      rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
      target={href?.startsWith("http") ? "_blank" : undefined}
      {...props}
    >
      {children}
    </a>
  ),
  blockquote: ({ children, ...props }) => (
    <blockquote
      className="border-muted-foreground/40 bg-muted/30 text-muted-foreground my-6 rounded-r border-l-2 px-4 py-3 italic"
      {...props}
    >
      {children}
    </blockquote>
  ),
  h1: ({ children, ...props }) => {
    const text = typeof children === "string" ? children : String(children);
    const id = generateId(text);
    return (
      <h1
        className="text-foreground mt-6 mb-4 text-center text-2xl font-bold"
        id={id}
        {...props}
      >
        {children}
      </h1>
    );
  },
  h2: ({ children, ...props }) => {
    const text = typeof children === "string" ? children : String(children);
    const id = generateId(text);
    return (
      <h2
        className="border-border text-foreground mt-10 mb-5 scroll-mt-20 border-b pb-3 text-xl font-semibold"
        id={id}
        {...props}
      >
        {children}
      </h2>
    );
  },
  h3: ({ children, ...props }) => {
    const text = typeof children === "string" ? children : String(children);
    const id = generateId(text);
    return (
      <h3
        className="border-primary text-foreground mt-10 mb-4 scroll-mt-20 border-l-2 pl-3 text-lg font-semibold"
        id={id}
        {...props}
      >
        {children}
      </h3>
    );
  },
  h4: ({ children, ...props }) => {
    const text = typeof children === "string" ? children : String(children);
    const id = generateId(text);
    return (
      <h4
        className="text-foreground mt-6 mb-3 scroll-mt-20 text-base font-semibold"
        id={id}
        {...props}
      >
        {children}
      </h4>
    );
  },
  hr: ({ ...props }) => (
    <hr className="border-border/60 my-8 border-t" {...props} />
  ),
  li: ({ children, ...props }) => (
    <li
      className="text-muted-foreground flex items-start gap-3 leading-relaxed"
      {...props}
    >
      <span className="bg-foreground/40 mt-[0.45rem] inline-block h-2 w-2 shrink-0 rounded-full" />
      <span className="flex-1">{children}</span>
    </li>
  ),
  table: ({ children, ...props }) => (
    <div className="border-border my-6 overflow-x-auto rounded-lg border">
      <table className="w-full border-collapse text-sm" {...props}>
        {children}
      </table>
    </div>
  ),
  td: ({ children, ...props }) => (
    <td
      className="border-border/50 text-muted-foreground border-b px-4 py-3"
      {...props}
    >
      {children}
    </td>
  ),
  th: ({ children, ...props }) => (
    <th
      className="border-border text-foreground border-b px-4 py-3 text-left font-semibold"
      {...props}
    >
      {children}
    </th>
  ),
  thead: ({ children, ...props }) => (
    <thead className="bg-muted/50" {...props}>
      {children}
    </thead>
  ),
  tr: ({ children, ...props }) => (
    <tr className="hover:bg-muted/30 transition-colors" {...props}>
      {children}
    </tr>
  ),
  ul: ({ children, ...props }) => (
    <ul className="my-6 space-y-4 pl-2" {...props}>
      {children}
    </ul>
  ),
};

export default function MarkdownPreview({
  content,
  className,
}: MarkdownPreviewProps) {
  return (
    <div
      className={cn(
        "prose prose-sm dark:prose-invert max-w-none",
        // 标题样式
        "prose-headings:font-semibold prose-headings:text-foreground",
        "prose-h1:mt-6 prose-h1:mb-4 prose-h1:text-center prose-h1:text-2xl",
        // 段落样式
        "prose-p:mb-5 prose-p:text-muted-foreground prose-p:leading-relaxed",
        // 列表样式 - 由自定义组件处理
        "prose-ol:my-5 prose-ol:list-decimal prose-ol:space-y-2 prose-ol:pl-6",
        // 代码样式
        "prose-code:rounded prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-foreground prose-code:text-sm",
        "prose-pre:overflow-x-auto prose-pre:rounded-lg prose-pre:bg-muted prose-pre:p-4",
        // 链接样式
        "prose-a:text-primary prose-a:no-underline hover:prose-a:underline",
        // 强调样式
        "prose-strong:font-semibold prose-strong:text-foreground",
        // 分割线样式
        "prose-hr:my-8 prose-hr:border-border prose-hr:border-t",
        // 表格样式
        "prose-table:w-full prose-table:border-collapse",
        "prose-th:border-border prose-th:border-b prose-th:bg-muted/50 prose-th:p-2 prose-th:text-left prose-th:font-medium",
        "prose-td:border-border/50 prose-td:border-b prose-td:p-2",
        className
      )}
    >
      <ReactMarkdown
        components={components}
        rehypePlugins={[rehypeRaw, rehypeHighlight]}
        remarkPlugins={[remarkGfm]}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
