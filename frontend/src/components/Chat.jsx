import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../hooks/useSocketEvent';
import { getSocket } from '../lib/socket';

export default function Chat({ requestId, initial = [] }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState('');
  const boxRef = useRef(null);

  useEffect(() => { boxRef.current?.scrollTo(0, boxRef.current.scrollHeight); }, [messages]);
  useSocketEvent('chat:message', (m) => { if (String(m.requestId) === String(requestId)) setMessages((prev) => [...prev, m]); });

  const send = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    getSocket()?.emit('chat:send', { requestId, text: clean });
    setText('');
  };

  return (
    <div>
      <div className="chat" ref={boxRef}>
        {messages.length === 0 && <small className="muted">No messages yet.</small>}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${String(m.from) === String(user?._id) ? 'me' : ''}`}>
            {m.text}
          </div>
        ))}
      </div>
      <form className="row" onSubmit={send} style={{ flexWrap: 'nowrap' }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" maxLength={1000} />
        <button className="btn primary">Send</button>
      </form>
    </div>
  );
}
