import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { Product } from '../types';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  products?: Product[];
  prompts?: string[];
}

interface AIChatDrawerProps {
  open: boolean;
  onClose: () => void;
  onSelectProduct: (productId: string) => void;
}

export const AIChatDrawer: React.FC<AIChatDrawerProps> = ({ open, onClose, onSelectProduct }) => {
  const { cart, addToCart } = useApp();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: "Hi! I'm **Nova**, your AI shopping concierge powered by Python FastAPI + TF-IDF intelligence. Ask me for product picks, budget comparisons, desk setup bundles, or promo codes!",
      prompts: [
        'Wireless headphones under ₹5,000',
        'Build a minimalist desk setup',
        'Check my cart & promo codes',
      ],
    },
  ]);

  if (!open) return null;

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{
        reply: string;
        recommendedProducts: Product[];
        suggestedPrompts: string[];
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          cartProductIds: cart?.items.map((i) => i.productId) || [],
        }),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          products: res.recommendedProducts,
          prompts: res.suggestedPrompts,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'I ran into a quick connection hiccup—please try asking again!' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-indigo-950/80 to-cyan-950/60 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Nova AI Concierge</h2>
              <p className="text-[11px] text-cyan-300">Real-time NLP & Catalog Advisor</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-800 bg-slate-950/80 text-slate-200'
                }`}
              >
                {m.text.split('**').map((part, i) =>
                  i % 2 === 1 ? (
                    <strong key={i} className="font-bold text-white">
                      {part}
                    </strong>
                  ) : (
                    <span key={i}>{part}</span>
                  )
                )}
              </div>

              {m.products && m.products.length > 0 && (
                <div className="mt-2.5 w-full space-y-2">
                  {m.products.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-950 p-2.5"
                    >
                      <button
                        onClick={() => {
                          onClose();
                          onSelectProduct(p.id);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <img src={p.imageUrl} alt={p.title} className="h-11 w-11 rounded-lg object-cover" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white hover:text-indigo-300">
                            {p.title}
                          </p>
                          <p className="text-[11px] font-semibold text-cyan-400">
                            ₹{p.price.toLocaleString()} • ★ {p.rating}
                          </p>
                        </div>
                      </button>
                      <button
                        onClick={() => addToCart(p.id, 1)}
                        className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {m.prompts && m.prompts.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.prompts.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className="flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-medium text-indigo-300 transition hover:bg-indigo-500/20"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs text-cyan-300">
              <Sparkles className="h-3.5 w-3.5 animate-spin" />
              Nova is searching catalog...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="border-t border-slate-800 p-4"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Nova anything..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs text-white outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex items-center justify-center rounded-xl bg-cyan-500 px-4 text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
