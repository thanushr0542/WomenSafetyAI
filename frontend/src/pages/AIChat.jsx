import React, { useEffect, useState, useRef } from 'react';
import { Send, Sparkles, MessageSquare, AlertCircle, Bot, User } from 'lucide-react';
import supabase from '../supabaseClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function AIChat() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hello! I am your AI Safety Assistant. I can help guide you on personal safety tips, travel recommendations, or details on how to configure your safety profile. If you are in immediate threat, please tap the SOS button immediately."
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState(null);
  
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const initChat = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUserId(session.user.id);
        
        // Fetch existing session messages from database
        const { data: chatData } = await supabase
          .from('chat_sessions')
          .select('messages')
          .eq('user_id', session.user.id)
          .single();
        
        if (chatData && chatData.messages && chatData.messages.length > 0) {
          setMessages(chatData.messages);
        }
      }
    };
    initChat();
  }, []);

  useEffect(() => {
    // Scroll to bottom on message updates
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend) => {
    const promptText = textToSend || inputValue;
    if (!promptText.trim()) return;

    if (!textToSend) setInputValue('');

    const newUserMessage = { role: 'user', content: promptText };
    const updatedMessages = [...messages, newUserMessage];
    setMessages(updatedMessages);
    setLoading(true);

    try {
      // Send to Express Backend API
      const response = await fetch(`${API_BASE_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages,
          user_id: userId
        })
      });

      const resData = await response.json();
      
      if (resData.reply) {
        setMessages([...updatedMessages, { role: 'assistant', content: resData.reply }]);
        
        // Also update local mock client storage if we need to sync local client DB
        await supabase
          .from('chat_sessions')
          .update({ messages: [...updatedMessages, { role: 'assistant', content: resData.reply }] })
          .eq('user_id', userId);
      } else {
        throw new Error(resData.error || 'Server empty response');
      }
    } catch (err) {
      console.error('Chat API error, falling back to client-side rule check:', err);
      // Client-side emergency simulation fallback
      let mockReply = '';
      const containsEmergency = /danger|help|attack|stalk|follow|threat|police|hurt|stuck/i.test(promptText);

      if (containsEmergency) {
        mockReply = `🚨 **WARNING: YOU MIGHT BE IN DANGER.** Please remain calm but act quickly. If you are in immediate threat, press the red **SOS Button** on your screen right away. It will alert your trusted contacts with your GPS coordinates and notify safety responders. If you can, call local emergency services (100 / 112) or move to a crowded, well-lit public area.`;
      } else {
        const query = promptText.toLowerCase();
        if (query.includes('travel') || query.includes('walk') || query.includes('route')) {
          mockReply = `When traveling alone, try to stick to well-lit main streets. Use our Safety Map to look up active incident heatmaps and auto-plan routes that avoid flagged unsafe zones. Always share your live trip tracker link with a friend before leaving.`;
        } else if (query.includes('contact') || query.includes('sms')) {
          mockReply = `To add trusted contacts, head over to the "My Contacts" page. Enter their name, phone number, and email. Ensure "Notify via SMS" is checked so they receive instant GPS alerts whenever you activate the SOS panic button.`;
        } else {
          mockReply = `I am currently running in safety helper mode. I can assist you with general precautions, route advice, or configuring contact alerts. Let me know how I can assist!`;
        }
      }

      const finalMessages = [...updatedMessages, { role: 'assistant', content: mockReply }];
      setMessages(finalMessages);

      // Direct write to mock DB via Supabase client
      const { data: existingSession } = await supabase
        .from('chat_sessions')
        .select('id')
        .eq('user_id', userId);

      if (existingSession && existingSession.length > 0) {
        await supabase.from('chat_sessions').update({ messages: finalMessages }).eq('user_id', userId);
      } else {
        await supabase.from('chat_sessions').insert({ user_id: userId, messages: finalMessages });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  return (
    <div className="h-[calc(100vh-100px)] flex flex-col gap-4 relative max-w-3xl mx-auto">
      
      {/* Header Banner */}
      <div className="bg-bg-card border border-border-purple rounded-xl px-5 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-accent-primary/10 flex items-center justify-center border border-accent-primary/20">
            <Sparkles className="w-5 h-5 text-accent-bright" />
          </div>
          <div>
            <h2 className="font-bold text-text-primary text-sm tracking-wide">AI Safety Copilot</h2>
            <p className="text-[10px] text-text-secondary mt-0.5">Safety advice & guidance standing by</p>
          </div>
        </div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-safe flex items-center gap-1.5 bg-safe/10 border border-safe/25 px-2.5 py-1 rounded-md">
          <span className="w-2 h-2 rounded-full bg-safe animate-ping" /> Online
        </div>
      </div>

      {/* Messages Canvas */}
      <div className="flex-1 bg-bg-card border border-border-purple rounded-2xl p-4 overflow-y-auto flex flex-col gap-4">
        {messages.map((msg, idx) => {
          const isBot = msg.role === 'assistant';
          const isEmergency = msg.content.includes('🚨');
          return (
            <div 
              key={idx}
              className={`flex items-start gap-3 max-w-[85%] ${isBot ? 'self-start' : 'self-end flex-row-reverse'}`}
            >
              {/* Avatar */}
              <div className={`w-8.5 h-8.5 rounded-lg border flex items-center justify-center shrink-0 ${
                isBot 
                  ? 'bg-bg-secondary border-border-purple text-accent-bright' 
                  : 'bg-accent-primary border-accent-bright text-text-primary'
              }`}>
                {isBot ? <Bot className="w-4.5 h-4.5" /> : <User className="w-4.5 h-4.5" />}
              </div>

              {/* Speech bubble */}
              <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
                isBot 
                  ? isEmergency 
                    ? 'bg-sos/10 border border-sos/30 text-text-primary' 
                    : 'bg-bg-secondary border border-border-purple text-text-primary'
                  : 'bg-accent-primary text-text-primary'
              }`}>
                {msg.content}
              </div>
            </div>
          );
        })}

        {/* Loading/Typing indicator */}
        {loading && (
          <div className="flex items-start gap-3 self-start">
            <div className="w-8.5 h-8.5 rounded-lg border bg-bg-secondary border-border-purple text-accent-bright flex items-center justify-center shrink-0">
              <Bot className="w-4.5 h-4.5" />
            </div>
            <div className="bg-bg-secondary border border-border-purple px-5 py-3.5 rounded-2xl flex items-center gap-1">
              <span className="typing-dot" />
              <span className="typing-dot" style={{ animationDelay: '-0.16s' }} />
              <span className="typing-dot" style={{ animationDelay: '-0.32s' }} />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Helper */}
      {messages.length === 1 && !loading && (
        <div className="flex flex-wrap gap-2 justify-center py-1">
          <button 
            onClick={() => handleSendMessage("Give me some travel safety tips")}
            className="px-3.5 py-1.5 bg-bg-secondary hover:bg-accent-primary/15 border border-border-purple rounded-xl text-xs font-medium text-text-secondary hover:text-text-primary transition-all"
          >
            ✈️ Travel Safety Tips
          </button>
          <button 
            onClick={() => handleSendMessage("How do I add trusted contacts?")}
            className="px-3.5 py-1.5 bg-bg-secondary hover:bg-accent-primary/15 border border-border-purple rounded-xl text-xs font-medium text-text-secondary hover:text-text-primary transition-all"
          >
            👥 Setup Trusted Contacts
          </button>
          <button 
            onClick={() => handleSendMessage("What should I do in an emergency?")}
            className="px-3.5 py-1.5 bg-bg-secondary hover:bg-accent-primary/15 border border-border-purple rounded-xl text-xs font-medium text-text-secondary hover:text-text-primary transition-all"
          >
            🚨 Emergency Protocol
          </button>
        </div>
      )}

      {/* Input panel */}
      <div className="bg-bg-card border border-border-purple rounded-xl p-3 flex items-center gap-3 shrink-0">
        <input
          type="text"
          placeholder="Ask AI safety copilot..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyPress}
          disabled={loading}
          className="safety-input flex-1 py-2.5 text-sm bg-bg-secondary border-none focus:ring-0"
        />
        <button
          onClick={() => handleSendMessage()}
          disabled={loading || !inputValue.trim()}
          className="w-10 h-10 bg-accent-primary hover:bg-opacity-95 disabled:opacity-40 rounded-lg flex items-center justify-center text-text-primary transition-all shrink-0"
        >
          <Send className="w-4.5 h-4.5" />
        </button>
      </div>

    </div>
  );
}
