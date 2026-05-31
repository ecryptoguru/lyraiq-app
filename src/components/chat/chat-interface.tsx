"use client";

import { useAction } from "convex/react";
import { api } from "@/lib/api";
import { useState, useRef, useEffect, useCallback, useMemo, memo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SendHorizontal, Lightbulb } from "lucide-react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  pods?: string[];
}

function MarkdownContent({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeSanitize]}
      components={{
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline"
            onClick={(e) => {
              // Prevent click-jacking by requiring explicit user intent
              if (!href?.startsWith("http") && !href?.startsWith("https")) {
                e.preventDefault();
              }
            }}
          >
            {children}
          </a>
        ),
        code: ({ className, children, ...props }) => {
          const match = /language-(\w+)/.exec(className || "");
          const content = String(children).replace(/\n$/, "");
          const isInline = !match && !String(children).includes("\n");
          if (isInline) {
            return (
              <code className="rounded bg-muted px-1 py-0.5 text-xs font-mono" {...props}>
                {children}
              </code>
            );
          }
          return (
            <pre className="rounded-lg bg-muted p-3 my-2 overflow-x-auto text-xs font-mono block whitespace-pre-wrap">
              <code className={className} {...props}>
                {content}
              </code>
            </pre>
          );
        },
      }}
    >
      {text}
    </ReactMarkdown>
  );
}

function TypingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="bg-muted rounded-lg px-4 py-2.5 text-sm flex items-center gap-1">
        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
      </div>
    </div>
  );
}

const SUGGESTIONS = [
  "Create a brief",
  "Write LinkedIn posts",
  "Analyze our SEO",
  "Review compliance",
];

const MessageBubble = memo(function MessageBubble({
  msg,
  onRetry,
}: {
  msg: Message;
  onRetry?: () => void;
}) {
  const renderedContent = useMemo(() => {
    if (msg.role === "assistant") {
      return <div className="prose-sm prose-p:my-1"><MarkdownContent text={msg.content} /></div>;
    }
    return <p>{msg.content}</p>;
  }, [msg.content, msg.role]);

  return (
    <div
      className={cn(
        "flex animate-fade-in-up",
        msg.role === "user" ? "justify-end" : "justify-start"
      )}
    >
      <div
        className={cn(
          "max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed",
          msg.role === "user"
            ? "bg-primary text-primary-foreground rounded-br-sm"
            : msg.role === "system"
            ? "bg-destructive/10 text-destructive border border-destructive/20 rounded-bl-sm"
            : "bg-muted text-foreground rounded-bl-sm"
        )}
      >
        {renderedContent}

        {msg.role === "system" && onRetry && (
          <div className="mt-2">
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-md bg-destructive/10 hover:bg-destructive/20 px-2 py-1 text-xs font-medium text-destructive transition-colors"
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Retry
            </button>
          </div>
        )}

        {msg.pods && msg.pods.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {msg.pods.map((pod) => (
              <span
                key={pod}
                className="animate-scale-in inline-flex items-center rounded-full bg-primary/20 px-2.5 py-0.5 text-[11px] font-semibold"
              >
                {pod}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export function ChatInterface({ workspaceId }: { workspaceId: string | null }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const msgIdCounter = useRef(0);
  const sendMessage = useAction(api.chat.actions.chat);

  /** Generate a collision-safe message ID */
  const nextMsgId = useCallback(() => {
    msgIdCounter.current += 1;
    return `msg_${Date.now()}_${msgIdCounter.current}`;
  }, []);

  // Auto-scroll only if user is already near the bottom
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 150;

    if (isNearBottom) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      const scrollHeight = textareaRef.current.scrollHeight;
      const maxHeight = 6 * 24; // ~6 rows
      textareaRef.current.style.height = `${Math.min(scrollHeight, maxHeight)}px`;
    }
  }, [input]);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent, messageToSend?: string) => {
      e?.preventDefault();
      const text = (messageToSend ?? input).trim();
      if (!text || isLoading || !workspaceId) return;

      const userMessage: Message = {
        id: nextMsgId(),
        role: "user",
        content: text,
        timestamp: Date.now(),
      };

      setMessages((prev) => {
        const next = [...prev, userMessage];
        if (next.length > 100) next.shift();
        return next;
      });
      setRetryMessage(null);
      setIsLoading(true);

      try {
        const result = await sendMessage({
          message: text,
          workspaceId: workspaceId!,
        });

        // Only clear input on successful send
        if (!messageToSend) {
          setInput("");
        }

        const assistantMessage: Message = {
          id: nextMsgId(),
          role: "assistant",
          content: result.message || (
            result.matchedPods.length > 0
              ? `I'll route this to: **${result.matchedPods.join(", ")}**\n\n${result.matchedPods.map((p: string) => `• **${p}**: ${p} specialist`).join("\n")}`
              : "I'm not sure which specialist should handle this. Could you provide more detail about what you'd like to do?"
          ),
          timestamp: Date.now(),
          pods: result.matchedPods,
        };

        setMessages((prev) => {
          const next = [...prev, assistantMessage];
          if (next.length > 100) next.shift();
          return next;
        });
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        const isUserActionable =
          raw.toLowerCase().includes("rate limit") ||
          raw.toLowerCase().includes("budget") ||
          raw.toLowerCase().includes("authentication");

        const errorMessage: Message = {
          id: nextMsgId(),
          role: "system",
          content: isUserActionable
            ? raw
            : "Something went wrong. Please try again.",
          timestamp: Date.now(),
        };
        setMessages((prev) => {
          const next = [...prev, errorMessage];
          if (next.length > 100) next.shift();
          return next;
        });
        setRetryMessage(text);
      } finally {
        setIsLoading(false);
      }
    },
    [input, isLoading, sendMessage, workspaceId]
  );

  const handleRetry = useCallback(() => {
    if (retryMessage) {
      handleSubmit(undefined, retryMessage);
      setRetryMessage(null);
    }
  }, [retryMessage, handleSubmit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  return (
    <Card className="flex flex-col h-[calc(100vh-12rem)] card-lift">
      <CardHeader className="border-b shrink-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-primary" />
          Chat with CMO
        </CardTitle>
      </CardHeader>

      <CardContent ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground animate-fade-in-up">
            <p className="text-sm">Ask me anything about marketing strategy,</p>
            <p className="text-sm">content creation, or campaign optimization.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <Button
                  key={suggestion}
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setInput(suggestion);
                    textareaRef.current?.focus();
                  }}
                  className="rounded-full text-xs border-dashed hover:border-solid interactive"
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, index) => {
          const isLast = index === messages.length - 1;
          const showRetry = isLast && msg.role === "system" && !!retryMessage && !isLoading;
          return (
            <MessageBubble
              key={msg.id}
              msg={msg}
              onRetry={showRetry ? handleRetry : undefined}
            />
          );
        })}

        {isLoading && <TypingIndicator />}
        <div ref={chatEndRef} />
      </CardContent>

      <div className="border-t p-4 shrink-0">
        <form onSubmit={handleSubmit} className="flex gap-2 items-end">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask the CMO anything about marketing... (Cmd+Enter to send)"
            disabled={isLoading}
            rows={1}
            aria-label="Chat message input"
            className={cn(
              "flex-1 min-h-[40px] max-h-[144px] resize-none rounded-lg border border-input bg-background px-3 py-2.5 text-sm",
              "ring-offset-background placeholder:text-muted-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "transition-all duration-150"
            )}
          />
          <Button
            type="submit"
            disabled={isLoading || !input.trim()}
            size="icon"
            aria-label="Send message"
            className="shrink-0 h-10 w-10"
          >
            <SendHorizontal className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </Card>
  );
}
