"use client";
import { useEffect, useState, type FormEvent } from "react";
import { getProducts } from "@/lib/api";
import { money } from "@/lib/format";
import type { Product } from "@/lib/types";

type Message = { role: "assistant" | "user"; text: string };
const hasArabic = (text: string) => /[\u0600-\u06ff]/u.test(text);

function replyTo(message: string, products: Product[]): string {
  const arabic = hasArabic(message);
  const text = message.toLocaleLowerCase();
  const words: string[] = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const product = products
    .map((item) => {
      const matched =
        item.name
          .toLocaleLowerCase()
          .match(/[\p{L}\p{N}]+/gu)
          ?.filter((word) => word.length > 3 && words.includes(word)).length ??
        0;
      return { item, score: matched };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)[0]?.item;
  if (product) {
    return arabic
      ? `سعر ${product.name} هو ${money(product.price)}. يمكنك مشاهدة تفاصيله في صفحة المنتج.`
      : `${product.name} costs ${money(product.price)}. Open its product page to see the details.`;
  }
  if (/price|cost|how much|سعر|بكام|بكم/u.test(text)) {
    return arabic
      ? "اكتب اسم المنتج الذي تبحث عنه وسأساعدك في معرفة سعره. الأسعار بالجنيه المصري."
      : "Tell me the product name and I’ll help you find its price. Prices are shown in EGP.";
  }
  if (/deliver|delivery|shipping|توصيل|الشحن|شحن/u.test(text)) {
    return arabic
      ? "التوصيل مجاني للطلبات التي تتجاوز 500 جنيه مصري."
      : "Delivery is free on orders over 500 EGP.";
  }
  if (/return|refund|استرجاع|إرجاع|ترجيع/u.test(text)) {
    return arabic
      ? "لدينا عملية إرجاع سهلة. تواصل مع فريق الدعم لمساعدتك في الخطوات."
      : "Returns are straightforward. Contact our support team and they’ll help with the next steps.";
  }
  return arabic
    ? "يمكنني مساعدتك في الأسعار والتوصيل والإرجاع. اكتب اسم منتج أو اسألني مرة أخرى."
    : "I can help with prices, delivery, and returns. Ask about a product or try your question again.";
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Hi! Ask me about product prices, delivery, or returns.",
    },
  ]);

  useEffect(() => {
    let active = true;
    async function loadProducts() {
      try {
        const first = await getProducts({ limit: 100 });
        const pages = await Promise.all(
          Array.from(
            { length: Math.max(0, first.metadata.numberOfPages - 1) },
            (_, index) => getProducts({ page: index + 2, limit: 100 }),
          ),
        );
        if (active)
          setProducts([...first.items, ...pages.flatMap((page) => page.items)]);
      } catch (caught) {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load product information.",
          );
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProducts();
    return () => {
      active = false;
    };
  }, []);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = input.trim();
    if (!question) return;
    setMessages((history) => [
      ...history,
      { role: "user", text: question },
      { role: "assistant", text: replyTo(question, products) },
    ]);
    setInput("");
  }

  return (
    <div className="chat">
      <button className="chat-button" onClick={() => setOpen(!open)}>
        {open ? "×" : "✳  Need a hand?"}
      </button>
      {open && (
        <div className="chat-panel">
          <b>Electro Hub assistant</b>
          <div className="chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <p
                className={`chat-message ${message.role}`}
                key={`${index}-${message.role}`}
              >
                {message.text}
              </p>
            ))}
            {loading && <p role="status">Loading product information…</p>}
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <form className="chat-compose" onSubmit={sendMessage}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about a product…"
              aria-label="Ask a question"
            />
            <button type="submit" disabled={!input.trim()} aria-label="Send">
              ↑
            </button>
          </form>
          <small>Shopping help, whenever you need it.</small>
        </div>
      )}
    </div>
  );
}
