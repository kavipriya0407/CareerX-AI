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
import AiRobotIllustration from '../components/AiRobotIllustration';
import { useAuth } from '../context/AuthContext';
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
  const { user } = useAuth();
  const firstName = user?.full_name ? user.full_name.split(' ')[0] : 'there';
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
      {/* Purple AI Robot Hero Banner */}
      <div className="bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#7C3AED] rounded-2xl px-6 py-5 sm:px-8 sm:py-6 text-white shadow-xl shadow-violet-900/15 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-52 h-52 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row items-center justify-between gap-5 relative z-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0 animate-float-slow">
              <AiRobotIllustration className="w-24 h-24" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold text-violet-100 mb-2">
                <Sparkles className="w-3 h-3" /> Gemini Powered Mentor
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                Your AI Career Assistant
              </h2>
              <p className="text-xs sm:text-sm text-violet-100 mt-1 max-w-xl">
                Ask anything about careers, coding, SQL, Java, Python, resume tips, or campus placements!
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <Button
              variant="glass"
              size="sm"
              onClick={handleClear}
              icon={Trash2}
              className="shrink-0"
            >
              Clear Chat
            </Button>
          )}
        </div>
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] text-white border-violet-600 shadow-sm'
                  : 'bg-white text-slate-700 border-violet-100 hover:border-violet-300 hover:text-violet-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Main Chat Container */}
      <Card className="p-0 overflow-hidden border-violet-100 shadow-md flex flex-col min-h-[500px]">
        {/* Message Feed */}
        <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-5 max-h-[540px] bg-[#FAF9FF]">
          {messages.length === 0 ? (
            <div className="py-4 space-y-6">
              {/* Welcome Bubble */}
              <div className="flex items-start gap-3 max-w-xl">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="bg-white border border-violet-100 rounded-2xl rounded-tl-sm px-4 py-3.5 shadow-sm">
                  <p className="text-sm font-bold text-slate-900">
                    Hi {firstName}! 👋
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    I&apos;m your AI Career Assistant. Ask me anything about your career journey, coding concepts, SQL queries, or placement prep!
                  </p>
                </div>
              </div>

              {/* Suggested Question Chips */}
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Python basics', topic: 'python', prompt: 'Explain Python lists, tuples, and dictionaries with simple examples.' },
                  { label: 'Java concepts', topic: 'java', prompt: 'Explain OOP concepts in Java simply for beginners.' },
                  { label: 'SQL queries', topic: 'sql', prompt: 'Explain SQL INNER JOIN vs LEFT JOIN with a simple table example.' },
                  { label: 'Interview tips', topic: 'interview', prompt: 'Help me structure a strong "Tell me about yourself" answer as a fresher.' },
                  { label: 'Resume tips', topic: 'resume', prompt: 'How do I rewrite a college project into an ATS-friendly resume bullet?' },
                  { label: 'Placement preparation', topic: 'placement', prompt: 'Give me a beginner-friendly 30-day campus placement preparation plan.' },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => sendMessage(chip.prompt, chip.topic)}
                    className="px-3.5 py-1.5 rounded-full bg-white border border-violet-200 text-xs font-semibold text-violet-700 hover:bg-violet-600 hover:text-white hover:border-violet-600 transition-all shadow-xs"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp.title}
                    type="button"
                    onClick={() => sendMessage(sp.prompt, sp.topic)}
                    className="text-left p-4 rounded-2xl bg-white border border-violet-100 hover:border-violet-300 hover:bg-violet-50/50 transition-all group shadow-xs"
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
