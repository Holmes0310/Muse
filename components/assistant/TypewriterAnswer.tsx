import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function TypewriterAnswer({ text }: { text: string }) {
  if (!text) return null;

  return (
    <div
      className="prose prose-invert prose-sm sm:prose-base mx-auto min-h-16 max-w-xl text-left
        [&>*:last-child]:after:ml-0.5 [&>*:last-child]:after:animate-pulse [&>*:last-child]:after:content-['|']"
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}
