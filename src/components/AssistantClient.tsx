"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  MessageSquareText,
  Send,
  RotateCcw,
  Sparkles,
  AlertCircle,
  Copy,
  Check,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
}

interface AssistantClientProps {
  hasLatestRun: boolean;
  latestRunPeriod?: string | null;
  userFirm?: string | null;
}

const QUICK_PROMPTS = [
  "Summarize my latest reconciliation run",
  "Which suppliers have credit at risk?",
  "Draft a follow-up email for my mismatched invoice",
  "Why do CGST/SGST mismatches happen in GSTR-2B?",
];

/**
 * Formats basic markdown elements: bolding, code blocks, lists, and line breaks.
 */
function MarkdownRenderer({ content }: { content: string }) {
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedBlock(id);
    setTimeout(() => setCopiedBlock(null), 2000);
  };

  // Split on code blocks ```
  const codeBlockParts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5">
      {codeBlockParts.map((part, index) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const rawCode = part.slice(3, -3).replace(/^[a-z]+\n/i, "");
          const blockId = `block-${index}`;
          return (
            <div
              key={index}
              className="relative my-2 rounded-lg bg-slate-900 text-slate-100 p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto border border-slate-800"
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[10px] text-slate-400">
                <span>Template / Draft</span>
                <button
                  type="button"
                  onClick={() => handleCopy(rawCode, blockId)}
                  className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedBlock === blockId ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans">{rawCode}</pre>
            </div>
          );
        }

        // Standard text with bolding and bullet list handling
        const lines = part.split("\n");
        return (
          <div key={index} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) {
                return <div key={lineIdx} className="h-1" />;
              }

              // Bold header detection (### or ##)
              if (trimmed.startsWith("### ")) {
                return (
                  <h4
                    key={lineIdx}
                    className="font-bold text-slate-900 text-xs mt-2 pt-1 border-b border-slate-100 pb-0.5"
                  >
                    {renderInlineBold(trimmed.replace("### ", ""))}
                  </h4>
                );
              }
              if (trimmed.startsWith("## ")) {
                return (
                  <h3
                    key={lineIdx}
                    className="font-bold text-slate-900 text-sm mt-2.5 pt-1"
                  >
                    {renderInlineBold(trimmed.replace("## ", ""))}
                  </h3>
                );
              }

              // Bullet points
              if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-slate-400 text-xs mt-0.5 select-none">•</span>
                    <span className="flex-1 leading-relaxed">
                      {renderInlineBold(trimmed.slice(2))}
                    </span>
                  </div>
                );
              }

              // Numbered lists
              const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
              if (numberedMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="text-slate-500 font-medium text-[11px] tabular-nums mt-0.5 select-none">
                      {numberedMatch[1]}.
                    </span>
                    <span className="flex-1 leading-relaxed">
                      {renderInlineBold(numberedMatch[2])}
                    </span>
                  </div>
                );
              }

              return (
                <p key={lineIdx} className="leading-relaxed">
                  {renderInlineBold(trimmed)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Replaces **bold** patterns with <strong> tags
 */
function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export default function AssistantClient({
  hasLatestRun,
  latestRunPeriod,
}: AssistantClientProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const sendMessage = async (contentToSend: string) => {
    const text = contentToSend.trim();
    if (!text || isLoading) return;

    setApiError(null);

    const userMessage: Message = {
      id: "usr-" + Date.now(),
      role: "user",
      content: text,
      createdAt: new Date(),
    };

    const newHistory = [...messages, userMessage];
    setMessages(newHistory);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setApiError(
          data.error || "Failed to reach LedgerLens Assistant. Please check your setup."
        );
        return;
      }

      if (data.reply) {
        const assistantMessage: Message = {
          id: "ast-" + Date.now(),
          role: "assistant",
          content: data.reply,
          createdAt: new Date(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (err: any) {
      setApiError(err?.message || "Network error. Please try again.");
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    setApiError(null);
    setInput("");
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl w-full mx-auto flex flex-col h-[calc(100vh-2rem)] space-y-4">
      {/* Top Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
              GST Reconciliation Assistant
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-600 shadow-2xs">
              <Sparkles className="w-3 h-3 text-slate-700" />
              Gemini AI
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Ask questions about your reconciliation runs, mismatches, and GSTR-2B rules
          </p>
        </div>

        {/* Status Pill & Clear Chat */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hasLatestRun ? (
            <div className="border border-slate-200 bg-white text-slate-700 px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-2 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Context: Latest Run Loaded ({latestRunPeriod || "Active"})</span>
            </div>
          ) : (
            <div className="border border-slate-200 bg-white text-slate-500 px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-2 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
              <span>No reconciliation runs yet</span>
            </div>
          )}

          {messages.length > 0 && (
            <button
              onClick={handleClearChat}
              className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
              title="Clear Conversation"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Clear Chat</span>
            </button>
          )}
        </div>
      </header>

      {/* API Key or Error Banner */}
      {apiError && (
        <div className="bg-white border border-rose-200 rounded-xl p-3.5 flex items-start gap-3 shadow-2xs shrink-0">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-xs font-medium text-rose-800">{apiError}</p>
            {apiError.includes("GEMINI_API_KEY") && (
              <p className="text-[11px] text-slate-500 mt-1">
                Open <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-slate-800">.env.local</code> in your project, replace <code className="font-mono text-slate-800">PASTE_YOUR_GEMINI_API_KEY_HERE</code> with your valid key, and send your message again.
              </p>
            )}
          </div>
          <button
            onClick={() => setApiError(null)}
            className="text-slate-400 hover:text-slate-600 text-xs font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Chat Thread Container */}
      <div className="flex-1 bg-white border border-slate-200/90 rounded-xl p-4 md:p-6 shadow-2xs overflow-y-auto flex flex-col justify-between">
        {messages.length === 0 ? (
          /* Empty State */
          <div className="h-full flex flex-col items-center justify-center text-center my-auto px-4 py-8">
            <div className="w-12 h-12 rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 mb-4 shadow-2xs">
              <MessageSquareText className="w-5 h-5 stroke-[1.8]" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              How can I assist your GST reconciliation?
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed">
              I can analyze your live matched invoices, identify high-risk suppliers, draft follow-up notices, or answer statutory ITC questions under Indian GST laws.
            </p>

            {/* Quick-Prompt Chips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl w-full mt-6 text-left">
              {QUICK_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => sendMessage(prompt)}
                  className="bg-white border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/80 rounded-lg p-3 text-xs text-slate-700 font-medium transition-all shadow-2xs flex items-center justify-between group cursor-pointer"
                >
                  <span className="truncate pr-2">{prompt}</span>
                  <span className="text-slate-400 group-hover:text-slate-900 transition-colors text-sm">
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Message List */
          <div className="space-y-4 pb-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                    {msg.role === "user" ? "You" : "LedgerLens Assistant"}
                  </span>
                </div>

                {msg.role === "user" ? (
                  <div className="bg-slate-900 text-white rounded-2xl rounded-tr-xs px-4 py-3 text-xs leading-relaxed max-w-[85%] md:max-w-[75%] shadow-2xs">
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200/90 text-slate-800 rounded-2xl rounded-tl-xs px-4 py-3 text-xs leading-relaxed max-w-[85%] md:max-w-[75%] shadow-2xs">
                    <MarkdownRenderer content={msg.content} />
                  </div>
                )}
              </div>
            ))}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex flex-col items-start">
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                    LedgerLens Assistant
                  </span>
                </div>
                <div className="bg-white border border-slate-200/90 text-slate-600 rounded-2xl rounded-tl-xs px-4 py-3 text-xs shadow-2xs flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse"
                    style={{ animationDelay: "200ms" }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse"
                    style={{ animationDelay: "400ms" }}
                  />
                  <span className="text-[11px] text-slate-400 ml-1">
                    Analyzing reconciliation records...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Input Bar */}
      <form onSubmit={handleSubmit} className="shrink-0">
        <div className="bg-white border border-slate-200/90 rounded-xl p-1.5 flex items-center gap-2 shadow-2xs focus-within:border-slate-400 transition-colors">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder="Ask about your reconciliation runs, mismatches, or draft supplier follow-ups..."
            className="flex-1 bg-transparent px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-lg px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Send</span>
            <Send className="w-3 h-3 stroke-[2]" />
          </button>
        </div>
        <p className="text-[10px] text-slate-400 text-center mt-2">
          Domain-locked to Indian GST, GSTR-2B compliance, and your live LedgerLens reconciliation data.
        </p>
      </form>
    </div>
  );
}
