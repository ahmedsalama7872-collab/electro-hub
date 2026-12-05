"use client";
import { useState } from "react";
export function ChatWidget() { const [open, setOpen] = useState(false); return <div className="chat"><button className="chat-button" onClick={() => setOpen(!open)}>{open ? "×" : "✳  Need a hand?"}</button>{open && <div className="chat-panel"><b>Electro Hub assistant</b><p>Hi! I can help you find products and answer questions about delivery, returns, and shopping.</p><input placeholder="Ask about a product…" aria-label="Ask a question"/><small>Shopping help, whenever you need it.</small></div>}</div>; }
