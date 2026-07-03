"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Terminal, ArrowRight } from 'lucide-react';
import { AIQueryResponse } from '../types';

interface Message {
  sender: 'user' | 'ai';
  text: string;
  toolCalls?: AIQueryResponse['tool_calls'];
}

interface ChatInterfaceProps {
  onSendMessage: (message: string) => Promise<AIQueryResponse>;
}

const QUICK_PROMPTS = [
  "Show highest payment categories",
  "AWS spend last quarter",
  "Generate a PDF report for this month",
  "What is our total spending?"
];

export default function ChatInterface({ onSendMessage }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'ai',
      text: "Hello! I am your AI financial assistant. Ask me questions like:\n* *'What is our total AWS spend?'*\n* *'Show top categories'* \n* *'Generate a PDF report for this month'*\n\nI can query database records and run tools automatically!"
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSubmit = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    // Append user message
    setMessages(prev => [...prev, { sender: 'user', text: textToSend }]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await onSendMessage(textToSend);
      // Append AI response
      setMessages(prev => [
        ...prev,
        {
          sender: 'ai',
          text: response.response,
          toolCalls: response.tool_calls
        }
      ]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          sender: 'ai',
          text: "I encountered an error trying to process your request. Check that your backend and Claude keys are configured."
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSuggestClick = (prompt: string) => {
    handleSubmit(prompt);
  };

  // Convert raw message text with simple markdown formatting (*bold* or *list*) to HTML-ish paragraphs
  const formatMessageText = (text: string) => {
    return text.split('\n').map((line, idx) => {
      // Bold matches
      let formattedLine = line;
      
      // Match markdown links e.g. [text](url)
      const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
      
      // Match bold *text* or **text**
      formattedLine = formattedLine
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<strong>$1</strong>');

      if (line.trim().startsWith('*') || line.trim().startsWith('-')) {
        const cleanContent = line.replace(/^[\*\-\s]+/, '');
        return (
          <li key={idx} className="ml-4 list-disc text-slate-300" dangerouslySetInnerHTML={{ __html: cleanContent }} />
        );
      }
      
      // If it contains a link
      if (linkRegex.test(formattedLine)) {
        return (
          <p 
            key={idx} 
            className="mb-2 text-slate-300"
            dangerouslySetInnerHTML={{ 
              __html: formattedLine.replace(linkRegex, '<a href="$2" target="_blank" class="text-violet-400 font-bold hover:underline">$1</a>')
            }} 
          />
        );
      }

      return (
        <p key={idx} className="mb-2 text-slate-300 min-h-[1.2em]" dangerouslySetInnerHTML={{ __html: formattedLine }} />
      );
    });
  };

  return (
    <div className="glass-card rounded-2xl border border-white/5 h-[620px] flex flex-col overflow-hidden">
      {/* Card Header */}
      <div className="p-4 border-b border-white/5 bg-gradient-to-r from-violet-900/40 via-indigo-950/20 to-black/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
            <Sparkles size={16} />
          </div>
          <div>
            <h3 className="font-bold text-sm tracking-tight text-slate-100">AI Financial Copilot</h3>
            <p className="text-[10px] text-slate-400">Powered by Claude 3.5 Sonnet</p>
          </div>
        </div>
      </div>

      {/* Message history */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            {/* Avatar for AI */}
            {msg.sender === 'ai' && (
              <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/20 flex items-center justify-center text-violet-400 shrink-0">
                <Bot size={16} />
              </div>
            )}

            <div className="max-w-[85%] space-y-2">
              {/* Message bubble */}
              <div
                className={`p-4 rounded-2xl text-xs leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white rounded-tr-none'
                    : 'bg-white/5 text-slate-300 rounded-tl-none border border-white/5'
                }`}
              >
                {msg.sender === 'user' ? (
                  <p>{msg.text}</p>
                ) : (
                  <div>{formatMessageText(msg.text)}</div>
                )}
              </div>

              {/* Tool Execution Logger UI */}
              {msg.sender === 'ai' && msg.toolCalls && msg.toolCalls.length > 0 && (
                <div className="p-3 bg-black/40 rounded-xl border border-white/5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                    <Terminal size={10} className="text-emerald-400" />
                    MCP Tools Triggered ({msg.toolCalls.length})
                  </div>
                  {msg.toolCalls.map((tc, idx) => (
                    <div key={idx} className="text-[10px] font-mono text-emerald-300 bg-emerald-500/5 px-2 py-1 rounded border border-emerald-500/10">
                      <span className="font-semibold text-emerald-400">{tc.name}</span>
                      <span className="text-slate-500">({JSON.stringify(tc.arguments)})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Avatar for User */}
            {msg.sender === 'user' && (
              <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                <User size={16} />
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/20 flex items-center justify-center text-violet-400 shrink-0 animate-pulse">
              <Bot size={16} />
            </div>
            <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none border border-white/5 flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce" />
              <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Chips */}
      {messages.length === 1 && (
        <div className="px-4 py-2 border-t border-white/5 bg-black/10">
          <p className="text-[10px] text-slate-500 mb-1.5 font-bold uppercase tracking-wider">Suggested Queries</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((prompt, i) => (
              <button
                key={i}
                onClick={() => handleSuggestClick(prompt)}
                className="text-[10px] px-2.5 py-1 rounded-lg border border-white/10 hover:border-violet-500/30 hover:bg-violet-500/5 text-slate-300 transition-all flex items-center gap-1 group"
              >
                {prompt}
                <ArrowRight size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit(input);
        }}
        className="p-4 border-t border-white/5 bg-black/20 flex gap-2"
      >
        <input
          type="text"
          placeholder="Ask AI Copilot about expenses..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="glass-input flex-1 px-4 py-2.5 rounded-xl text-xs"
          disabled={isLoading}
        />
        <button
          type="submit"
          className="p-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 active:scale-95 transition-all text-white shrink-0 disabled:opacity-50"
          disabled={isLoading || !input.trim()}
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
}
