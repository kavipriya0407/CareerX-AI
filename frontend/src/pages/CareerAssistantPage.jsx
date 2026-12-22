import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Trash2,
  Code2,
  Database,
  FileText,
  Briefcase,
  MessageSquareText,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  Bot,
  User,
  GraduationCap,
} from 'lucide-react';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import api from '../services/api';

const TOPICS = [
  { id: 'general', label: 'All Topics', icon: Sparkles },
  { id: 'python', label: 'Python', icon: Code2 },
  { id: 'java', label: 'Java', icon: Code2 },
  { id: 'sql', label: 'SQL', icon: Database },
  { id: 'coding', label: 'Coding Doubts', icon: MessageSquareText },
  { id: 'placement', label: 'Placement Prep', icon: GraduationCap },
  { id: 'resume', label: 'Resume Guidance', icon: FileText },
  { id: 'interview', label: 'Interview Practice', icon: Briefcase },
];

const STARTER_PROMPTS = [
  {
    topic: 'python',
    title: 'Python Lists vs Tuples',
    prompt: 'Explain the difference between a list and a tuple in Python with a simple example.',
  },
  {
    topic: 'java',
    title: 'Java OOP Basics',
    prompt: 'Explain encapsulation, inheritance, and polymorphism in Java simply for beginners.',
  },
  {
    topic: 'sql',
    title: 'SQL INNER vs LEFT JOIN',
    prompt: 'Explain INNER JOIN vs LEFT JOIN in SQL with an easy table example.',
  },
  {
    topic: 'placement',
    title: '30-Day Placement Plan',
    prompt: 'Give me a beginner-friendly 30-day campus placement preparation plan.',
  },
  {
    topic: 'resume',
    title: 'Strengthen Project Bullets',
    prompt: 'How do I rewrite a basic college project description into an ATS-friendly resume bullet?',
  },
  {
    topic: 'interview',
    title: 'Tell Me About Yourself',
    prompt: 'Help me structure a strong "Tell me about yourself" answer as a fresher.',
  },
];

const CareerAssistantPage = () => {
  const [topic, setTopic] = useState('general');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastFailedQuery, setLastFailedQuery] = useState(null);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleCopyCode = (code, idx) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1800);
  };

  const sendMessage = async (textOverride, topicOverride) => {
    const query = (textOverride ?? input).trim();
    const activeTopic = topicOverride ?? topic;
    if (!query || loading) return;

    if (topicOverride) {
      setTopic(topicOverride);
    }

    setError('');
    setLastFailedQuery(null);
    const userMessage = { role: 'user', content: query, topic: activeTopic };
    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.post(
        '/assistant/chat',
        {
          message: query,
          topic: activeTopic,
          history: historyPayload,
        },
        { timeout: 60000 }
      );

      const data = res.data || {};
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply || '',
          topic: data.topic || activeTopic,
          key_points: data.key_points || [],
          code_example: data.code_example || null,
          follow_up_prompts: data.follow_up_prompts || [],
          model_provider: data.model_provider || 'gemini',
        },
      ]);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      let msg = 'Unable to reach Gemini AI Career Assistant. Please check backend AI_API_KEY configuration.';
      if (typeof detail === 'string' && detail.trim()) {
        msg = detail;
      } else if (err?.code === 'ECONNABORTED') {
        msg = 'Request timed out while waiting for Gemini. Please try again.';
      }
      setLastFailedQuery({ query, topic: activeTopic });
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const handleClear = () => {
    setMessages([]);
    setError('');
    setInput('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              AI Career Assistant
            </h2>
            <Badge variant="violet" size="sm">Gemini Powered</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Beginner-friendly help for Python, Java, SQL, coding doubts, placement preparation, resume guidance, and interview practice.
          </p>
        </div>

        {messages.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClear}
            icon={Trash2}
          >
            Clear Chat
          </Button>
        )}
      </div>

      {/* Topic Selector */}
      <div className="flex flex-wrap gap-2">
        {TOPICS.map((t) => {
          const Icon = t.icon;
          const active = topic === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTopic(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                active
                  ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300 hover:text-violet-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Main Chat Container */}
      <Card className="p-0 overflow-hidden border-slate-200 shadow-sm flex flex-col min-h-[540px]">
        {/* Message Feed */}
        <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-5 max-h-[560px] bg-slate-50/50">
          {messages.length === 0 ? (
            <div className="py-6 space-y-6">
              <div className="text-center max-w-lg mx-auto">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-violet-200 mb-3">
                  <Bot className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Ask me anything about coding or your career!
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Choose a topic above or click a starter question below for a simple, step-by-step explanation tailored to your profile.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp.title}
                    type="button"
                    onClick={() => sendMessage(sp.prompt, sp.topic)}
                    className="text-left p-4 rounded-xl bg-white border border-slate-200 hover:border-violet-300 hover:bg-violet-50/40 transition-all group"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                      {sp.topic}
                    </span>
                    <p className="text-xs font-bold text-slate-900 mt-1 group-hover:text-violet-700">
                      {sp.title}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                      {sp.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-3xl rounded-2xl p-4 text-sm ${
                    msg.role === 'user'
                      ? 'bg-violet-600 text-white rounded-tr-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm shadow-sm space-y-3'
                  }`}
                >
                  <p className="whitespace-pre-line leading-relaxed text-[13px]">
                    {msg.content}
                  </p>

                  {msg.role === 'assistant' && msg.key_points && msg.key_points.length > 0 && (
                    <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-100">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-violet-800 mb-1.5">
                        Key Takeaways
                      </p>
                      <ul className="space-y-1 text-xs text-slate-700">
                        {msg.key_points.map((pt, pi) => (
                          <li key={pi} className="flex items-start gap-1.5">
                            <span className="text-violet-600 font-bold">•</span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {msg.role === 'assistant' && msg.code_example && (
                    <div className="rounded-xl bg-slate-950 text-slate-100 overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Example Code
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(msg.code_example, idx)}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-300 hover:text-white"
                        >
                          {copiedIndex === idx ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 text-xs overflow-x-auto leading-relaxed font-mono">
                        <code>{msg.code_example}</code>
                      </pre>
                    </div>
                  )}

                  {msg.role === 'assistant' &&
                    msg.follow_up_prompts &&
                    msg.follow_up_prompts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.follow_up_prompts.map((fp, fi) => (
                          <button
                            key={fi}
                            type="button"
                            disabled={loading}
                            onClick={() => sendMessage(fp, msg.topic)}
                            className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-violet-100 text-slate-700 hover:text-violet-800 border border-slate-200 transition-colors"
                          >
                            {fp}
                          </button>
                        ))}
                      </div>
                    )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 text-xs text-slate-500 flex items-center gap-2 shadow-sm">
                <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
                <span>Thinking with Gemini...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Error Notice */}
        {error && (
          <div className="mx-5 mb-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {lastFailedQuery && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => sendMessage(lastFailedQuery.query, lastFailedQuery.topic)}
              >
                Retry
              </Button>
            )}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-4 bg-white border-t border-slate-200 flex items-end gap-3"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={`Ask a beginner-friendly question about ${
              TOPICS.find((t) => t.id === topic)?.label || 'coding or careers'
            }... (Enter to send, Shift+Enter for new line)`}
            className="flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
          />
          <Button
            type="submit"
            variant="primary"
            loading={loading}
            disabled={!input.trim()}
            icon={Send}
            className="shrink-0"
          >
            Ask AI
          </Button>
        </form>
      </Card>
    </div>
  );
};

export default CareerAssistantPage;
