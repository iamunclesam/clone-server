"use client";

import React from "react";
import ReactMarkdown from "react-markdown";

interface FormattedTextProps {
  content?: string;
  text?: string;
  className?: string;
  isUser?: boolean;
}

/**
 * Rich Text / Markdown Renderer
 * Renders bold (**), italic (*), headers (#, ##, ###), lists (- / 1.), code (`), blockquotes (>), and links cleanly.
 */
export function FormattedText({ content, text, className = "", isUser = false }: FormattedTextProps) {
  const rawText = content || text || "";
  if (!rawText) return null;

  return (
    <div className={`formatted-text leading-relaxed break-words text-xs sm:text-[13px] ${isUser ? "text-white" : "text-slate-800"} ${className}`}>
      <ReactMarkdown
        components={{
          h1: ({ children }) => (
            <h1 className={`text-base sm:text-lg font-extrabold tracking-tight mt-3 mb-2 pb-1 border-b ${
              isUser ? "text-white border-white/20" : "text-slate-900 border-slate-200"
            }`}>
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className={`text-sm sm:text-base font-bold tracking-tight mt-2.5 mb-1.5 ${
              isUser ? "text-white" : "text-slate-900"
            }`}>
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className={`text-xs sm:text-[13px] font-bold uppercase tracking-wider mt-2.5 mb-1 flex items-center gap-1.5 ${
              isUser ? "text-blue-100" : "text-slate-900"
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isUser ? "bg-white" : "bg-blue-600"}`} />
              <span>{children}</span>
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className={`text-xs font-bold mt-2 mb-1 ${
              isUser ? "text-blue-100" : "text-slate-800"
            }`}>
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="my-1.5 leading-relaxed">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="my-2 pl-4 list-disc space-y-1">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 pl-4 list-decimal space-y-1">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed pl-0.5">
              {children}
            </li>
          ),
          strong: ({ children }) => (
            <strong className={`font-bold ${isUser ? "text-white font-extrabold" : "text-slate-950 font-bold"}`}>
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className={`italic ${isUser ? "text-blue-100" : "text-slate-700"}`}>
              {children}
            </em>
          ),
          blockquote: ({ children }) => (
            <blockquote className={`my-2 pl-3 py-1.5 border-l-2 rounded-r-lg italic text-xs ${
              isUser ? "border-white/50 bg-white/10 text-white" : "border-blue-500 bg-blue-50/60 text-slate-700"
            }`}>
              {children}
            </blockquote>
          ),
          hr: () => (
            <hr className={`my-3 border-t ${isUser ? "border-white/20" : "border-slate-200"}`} />
          ),
          pre: ({ children }) => (
            <pre className="my-2.5 p-3.5 bg-slate-950 text-slate-100 font-mono text-xs rounded-xl overflow-x-auto border border-slate-800 shadow-2xs">
              {children}
            </pre>
          ),
          code: ({ children, className, ...props }: any) => {
            const isBlock = Boolean(className) || (typeof children === "string" && children.includes("\n"));
            if (isBlock) {
              return (
                <code className={`font-mono text-xs text-slate-100 ${className || ""}`} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code
                className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold ${
                  isUser
                    ? "bg-white/20 text-white border border-white/20"
                    : "bg-slate-100 text-rose-600 border border-slate-200"
                }`}
                {...props}
              >
                {children}
              </code>
            );
          },
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-semibold underline underline-offset-2 transition-colors ${
                isUser ? "text-white hover:text-blue-200" : "text-blue-600 hover:text-blue-800"
              }`}
            >
              {children}
            </a>
          ),
        }}
      >
        {rawText}
      </ReactMarkdown>
    </div>
  );
}

export default FormattedText;
