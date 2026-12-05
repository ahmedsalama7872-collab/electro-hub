"use client";
import { useState, type FormEvent } from "react";
import products from "@/data/products.json";
import { money } from "@/lib/format";

type Message = { role: "assistant" | "user"; text: string };

const hasArabic = (text: string) => /[\u0600-\u06ff]/u.test(text);

function replyTo(message: string): string {
  const arabic = hasArabic(message);
  const text = message.toLocaleLowerCase();
  const words: string[] = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  const product = products
    .map((item) => {
      const name = item.name.toLocaleLowerCase();
      const matched = name
        .match(/[\p{L}\p{N}]+/gu)
        ?.filter((word) => word.length > 3 && words.includes(word)).length;
      return { item, score: matched ?? 0 };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)[0]?.item;
  if (product) {
    return arabic
      ? `سعر ${product.name} هو ${money(product.price)}. يمكنك مشاهدة التفاصيل وإضافته إلى السلة من صفحة المنتج.`
      : `${product.name} is ${money(product.price)}. You can view its details and add it to your cart on the product page.`;
  }
  if (/price|cost|how much|سعر|بكام|بكم/u.test(text)) {
    return arabic
      ? "أرسل اسم المنتج الذي تبحث عنه وسأساعدك في معرفة سعره. الأسعار معروضة بالجنيه المصري."
      : "Tell me which product you have in mind and I’ll help with its price. Prices are shown in EGP.";
  }
  if (/deliver|delivery|shipping|توصيل|الشحن|شحن/u.test(text)) {
    return arabic
      ? "التوصيل مجاني للطلبات التي تتجاوز 500 جنيه مصري. تظهر أي رسوم توصيل أخرى في ملخص الطلب."
      : "Delivery is free on orders over 500 EGP. Any other delivery charge appears in your order summary.";
  }
  if (/return|refund|استرجاع|إرجاع|ترجيع/u.test(text)) {
    return arabic
      ? "نوفر عملية إرجاع سهلة وبسيطة. تواصل مع فريق الدعم لمساعدتك في الخطوات."
      : "We offer easy, straightforward returns. Contact our support team and they’ll help with the next steps.";
  }
  return arabic
    ? "يسعدني مساعدتك في الأسعار والتوصيل والإرجاع. اكتب اسم منتج أو أرسل سؤالك مرة أخرى."
    : "I can help with prices, delivery, and returns. Ask about a product or try your question again.";
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Hi! Ask me about product prices, delivery, or returns.",
    },
  ]);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = input.trim();
    if (!question) return;
    setMessages((history) => [
      ...history,
      { role: "user", text: question },
      { role: "assistant", text: replyTo(question) },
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
              <p className={`chat-message ${message.role}`} key={index}>
                {message.text}
              </p>
            ))}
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
