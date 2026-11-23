'use client'

import { useEffect, useRef, useState } from 'react'
import { MessageCircle, X, Send, Bot } from 'lucide-react'
import type { Locale } from './landing-data'

type ChatMessage = {
  id: string
  role: 'user' | 'agent'
  text: string
  time: number
}

const STORAGE_KEY = 'landing-chat-messages'

const content = {
  ar: {
    title: 'الدعم المباشر',
    status: 'متصل الآن',
    subtitle: 'فريقنا جاهز للرد على استفساراتك',
    placeholder: 'اكتب رسالتك...',
    send: 'إرسال',
    greeting:
      'أهلاً بك في Rootline CRM 👋 أنا مساعدك الذكي. كيف يمكنني مساعدتك اليوم؟',
    quickReplies: ['ما هي الأسعار؟', 'أريد عرضاً تجريبياً', 'كيف أستورد بياناتي؟'],
    typing: 'يكتب...',
    botLabel: 'الدعم',
    noReply: 'شكراً لتواصلك! سيتواصل معك فريقنا في أقرب وقت.',
    open: 'محادثة مباشرة',
  },
  en: {
    title: 'Live Support',
    status: 'Online now',
    subtitle: 'Our team is ready to answer your questions',
    placeholder: 'Type your message...',
    send: 'Send',
    greeting:
      'Welcome to Rootline CRM 👋 I’m your assistant. How can I help you today?',
    quickReplies: ['What are the pricing?', 'I want a demo', 'How do I import my data?'],
    typing: 'typing...',
    botLabel: 'Support',
    noReply: 'Thanks for reaching out! Our team will get back to you shortly.',
    open: 'Live chat',
  },
} as const

function getReply(userText: string, locale: Locale): string {
  const t = userText.toLowerCase()
  const ar = locale === 'ar'

  if (ar) {
    if (/سعر|اسعار|أسعار|تكلفة|خطة|باقة/.test(t))
      return 'تبدأ الباقات من 19$ شهرياً للمستخدم الواحد، وتشمل كل المميزات الأساسية. هل تريد تفاصيل الباقات المتقدمة؟'
    if (/تجريب|ديمو|demo|ทดลอง|اختبار/.test(t))
      return 'بالتأكيد! نوفر عرضاً تجريبياً مجانياً لمدة 14 يوم بدون بطاقة ائتمانية. اضغط على "ابدأ الآن" في أعلى الصفحة.'
    if (/استيراد|نقل بيانات|بيانات|.import/.test(t))
      return 'ندعم استيراد البيانات من Excel وCSV وSalesforce وغيرها. العملية تأخذ دقائق وسنساعدك خطوة بخطوة.'
    if (/تواصل|هاتف|اتصال|عنوان|support|support@/.test(t))
      return 'يمكنك التواصل معنا على support@rootline.crm أو من خلال صفحة "تواصل معنا".'
    if (/مرحبا|السلام|أهلا|اهلا|هلا|hi|hello/.test(t))
      return 'أهلاً وسهلاً! أخبرني بما تحتاج وسأساعدك فوراً.'
    return content.ar.noReply
  }

  if (/pric|price|cost|plan|subscription/.test(t))
    return 'Plans start at $19/user/month and include all core features. Want details on the advanced tiers?'
  if (/demo|trial|try|free/.test(t))
    return 'Sure! We offer a free 14-day trial with no credit card required. Click “Get Started” at the top of the page.'
  if (/import|migrat|data|csv|excel/.test(t))
    return 'We support importing from Excel, CSV, Salesforce and more. It only takes a few minutes and we’ll guide you step by step.'
  if (/contact|phone|email|support|address/.test(t))
    return 'You can reach us at support@rootline.crm or through the “Contact Us” page.'
  if (/hi|hello|hey|مرحبا/.test(t))
    return 'Hi there! Tell me what you need and I’ll help right away.'
  return content.en.noReply
}

export function ChatWidget({ locale }: { locale: Locale }) {
  const c = content[locale]
  const dir = locale === 'ar' ? 'rtl' : 'ltr'

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [unread, setUnread] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  const openRef = useRef(false)
  const hydratedRef = useRef(false)

  useEffect(() => {
    if (!hydratedRef.current) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
    } catch {}
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, typing])

  useEffect(() => () => timers.current.forEach((id) => clearTimeout(id)), [])

  const pushMessage = (role: ChatMessage['role'], text: string) => {
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text, time: Date.now() },
    ])
  }

  const handleSend = (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text) return
    pushMessage('user', text)
    setInput('')
    setTyping(true)
    const id = window.setTimeout(() => {
      setTyping(false)
      pushMessage('agent', getReply(text, locale))
      if (!openRef.current) setUnread((n) => n + 1)
    }, 1200)
    timers.current.push(id)
  }

  const toggleOpen = () => {
    const next = !open
    if (next && !hydratedRef.current) {
      hydratedRef.current = true
      try {
        const saved = localStorage.getItem(STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed)) setMessages(parsed)
        }
      } catch {}
    }
    setOpen(next)
    openRef.current = next
    if (next) setUnread(0)
  }

  return (
    <>
      {open && (
        <div
          dir={dir}
          className="fixed bottom-24 z-[210] end-4 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#f5a623]/30 bg-[#0d0d24] shadow-2xl shadow-black/50 animate-in fade-in slide-in-from-bottom-2 duration-200"
          role="dialog"
          aria-label={c.title}
        >
          <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#191970] to-[#0d0d3f] px-4 py-3 border-b border-[#f5a623]/25">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0 h-9 w-9 rounded-full bg-[#f5a623]/15 border border-[#f5a623]/40 flex items-center justify-center">
                <Bot className="h-4.5 w-4.5 text-[#f5a623]" />
                <span className="absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full bg-[#22c55e] ring-2 ring-[#191970]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{c.title}</p>
                <p className="text-[11px] text-[#22c55e] truncate">{c.status}</p>
              </div>
            </div>
            <button
              onClick={toggleOpen}
              aria-label="Close chat"
              className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} className="h-72 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && (
              <div className="rounded-xl bg-[#191970]/60 border border-white/5 px-3.5 py-3 text-sm leading-relaxed text-white/85">
                {c.greeting}
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words ${
                    m.role === 'user'
                      ? 'bg-[#f5a623] text-black rounded-ee-sm'
                      : 'bg-[#191970]/70 border border-white/5 text-white/90 rounded-es-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-es-sm bg-[#191970]/70 border border-white/5 px-3.5 py-2.5">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-white/50 animate-bounce [animation-delay:0ms]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white/50 animate-bounce [animation-delay:150ms]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-white/50 animate-bounce [animation-delay:300ms]" />
                  </span>
                </div>
              </div>
            )}
          </div>

          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2 px-4 pb-3">
              {c.quickReplies.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  className="rounded-full border border-[#f5a623]/40 bg-[#f5a623]/10 px-3 py-1.5 text-xs text-[#f5a623] hover:bg-[#f5a623]/20 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSend()
            }}
            className="flex items-center gap-2 border-t border-white/10 bg-[#0a0a1f] px-3 py-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={c.placeholder}
              aria-label={c.placeholder}
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label={c.send}
              className="shrink-0 rounded-lg bg-[#f5a623] p-2 text-black transition-all hover:bg-[#e0931a] disabled:opacity-40 disabled:hover:bg-[#f5a623]"
            >
              <Send className="h-4 w-4 rtl:-scale-x-100" />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={toggleOpen}
        aria-label={c.open}
        className="group fixed bottom-6 end-4 z-[210] flex items-center gap-2 rounded-full bg-[#f5a623] px-4 py-3.5 font-semibold text-black shadow-[0_0_30px_rgba(245,166,35,0.35)] transition-all hover:bg-[#e0931a] hover:shadow-[0_0_45px_rgba(245,166,35,0.5)]"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        <span className="hidden text-sm sm:inline">{c.open}</span>
        {!open && unread > 0 && (
          <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#191970] px-1 text-[10px] font-bold text-white ring-2 ring-[#0a0a0f]">
            {unread}
          </span>
        )}
      </button>
    </>
  )
}
