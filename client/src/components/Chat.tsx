import { useEffect, useRef, useState } from 'react';
import type { AdminCommand, ShowState } from '../../../shared/types';

const QUICK: Record<'admin' | 'host', string[]> = {
  admin: ['Wrap up', 'Stretch 30 seconds', 'Slow down', 'Speed up', 'Go to next question', 'Announce the break', 'Check your mic', 'Lifeline coming'],
  host: ['OK 👍', 'Ready', 'Need 1 more minute', 'Repeat that?', 'Mic problem', 'Which question next?'],
};

/** Live two-way chat between the control room (admin) and the host tablet. */
export default function ChatBox({ s, run, me }: { s: ShowState; run: (c: AdminCommand) => Promise<unknown>; me: 'admin' | 'host' }) {
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const msgs = [...s.hostMessages].reverse(); // oldest first
  const unread = msgs.filter((m) => m.from !== me && !m.seen);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs.length]);

  const markRead = () => unread.forEach((m) => run({ type: 'hostSeen', id: m.id }));
  const send = async (t: string) => {
    if (!t.trim()) return;
    await run({ type: 'hostMessage', text: t });
    setText('');
  };

  return (
    <div className={`panel ${unread.length ? 'border-gold ring-1 ring-gold' : ''}`} onMouseEnter={markRead} onFocus={markRead} onTouchStart={markRead}>
      <div className="panel-title flex items-center justify-between">
        <span>{me === 'admin' ? 'Chat with host' : 'Chat with control room'}</span>
        {unread.length > 0 && <span className="animate-pulse rounded-full bg-gold px-2 text-[11px] font-bold text-ink-900">{unread.length} new</span>}
      </div>
      <div ref={listRef} className="mb-2 max-h-56 min-h-[5rem] space-y-1.5 overflow-auto pr-1">
        {msgs.map((m) => {
          const mine = m.from === me;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-sm ${mine ? 'rounded-br-sm bg-stage text-white' : `rounded-bl-sm bg-ink-600 text-slate-100 ${!m.seen ? 'ring-1 ring-gold' : ''}`}`}>
                <div>{m.text}</div>
                <div className={`text-right text-[10px] ${mine ? 'text-blue-100/70' : 'text-slate-400'}`}>
                  {new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {mine && (m.seen ? ' · ✓✓ seen' : ' · ✓ sent')}
                </div>
              </div>
            </div>
          );
        })}
        {!msgs.length && <div className="text-xs text-slate-500">No messages yet.</div>}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" />
        <button className="btn-gold">Send</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-1">
        {QUICK[me].map((m) => (
          <button key={m} type="button" className="rounded bg-ink-700 px-2 py-0.5 text-[11px] hover:bg-ink-600" onClick={() => send(m)}>
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
