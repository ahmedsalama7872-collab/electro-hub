"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { money } from "@/lib/format";
import { sendChatMessage } from "@/lib/api";
import { SparkIcon } from "@/components/icons";
import type { ChatMessage, ChatProduct } from "@/lib/types";

type Message = {
  role: "assistant" | "user";
  text: string;
  products?: ChatProduct[];
  quickReplies?: string[];
};

/** The product whose page the visitor is on, so the bot can answer about it by name. */
function productIdFromPath(pathname: string | null): string | null {
  const match = pathname?.match(/^\/products\/([^/?#]+)/u);
  const raw = match?.[1];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function ChatWidget() {
  const pathname = usePathname();
  const pageProductId = productIdFromPath(pathname);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Welcome to Electro Hub! I can help you find products, compare prices, or check an order.",
      quickReplies: ["Find a product", "Under 3000", "Where is my order"],
    },
  ]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending, open]);

  async function sendQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || sending) return;
    const history: ChatMessage[] = messages.map((message) => ({
      role: message.role,
      content: message.text,
    }));
    setMessages((current) => [...current, { role: "user", text: trimmed }]);
    setInput("");
    setSending(true);
    try {
      const response = await sendChatMessage(trimmed, history, pageProductId);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: response.reply,
          products: response.products,
          quickReplies: response.quickReplies,
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: "Sorry, something went wrong. Try sending that again.",
          quickReplies: ["Find a product", "Ask about prices"],
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div className="chat">
      <button
        className={`chat-button${open ? " is-open" : ""}`}
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close the assistant" : "Open the Electro Hub assistant"}
        aria-expanded={open}
      >
        <span className="chat-button-icon" aria-hidden="true">
          {open ? "×" : <SparkIcon />}
        </span>
        <span className="chat-button-label">
          {open ? "Close" : "Need a hand?"}
        </span>
      </button>
      {open && (
        <div className="chat-panel" role="dialog" aria-label="Electro Hub assistant">
          <div className="chat-panel-header">
            <b>Electro Hub assistant</b>
            <button type="button" className="chat-panel-close" onClick={() => setOpen(false)} aria-label="Close chat">×</button>
          </div>
          <div className="chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div
                className={`chat-entry ${message.role}`}
                key={`${index}-${message.role}`}
              >
                <p className={`chat-message ${message.role}`}>{message.text}</p>
                {message.products && message.products.length > 0 && (
                  <div className="chat-products">
                    {message.products.map((product) => (
                      <Link
                        className="chat-product"
                        href={`/products/${encodeURIComponent(product.productId)}`}
                        key={product.productId}
                      >
                        <img src={product.image} alt="" />
                        <span>
                          <b>{product.name}</b>
                          <small>{money(product.price)}</small>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                {message.quickReplies && message.quickReplies.length > 0 && (
                  <div className="chat-quick-replies">
                    {message.quickReplies.map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        disabled={sending}
                        onClick={() => void sendQuestion(reply)}
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <p className="chat-message" role="status">
                Typing a reply…
              </p>
            )}
            <div ref={bottomRef} />
          </div>
          <form className="chat-compose" onSubmit={submitMessage}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about a product…"
              aria-label="Type your question"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send"
            >
              ↑
            </button>
          </form>
          <small>Shopping help, whenever you need it.</small>
        </div>
      )}
    </div>
  );
}
