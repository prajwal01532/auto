import { ArrowLeft, MessageCircle, Phone, Send, Store } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import { Empty, Spinner, Stars } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../hooks/useSocketEvent';
import api from '../lib/api';
import { timeAgo } from '../lib/format';

const base = (role) => (role === 'garage' ? '/garage/chats' : '/app/chats');
const clockOrDay = (d) => {
  const date = new Date(d);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/** Inbox of direct chats (traveler ↔ garage). */
export function ChatList() {
  const { user } = useAuth();
  const isGarage = user?.role === 'garage';
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api.get('/chats').then((r) => setRows(r.conversations)).catch((e) => toast.error(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useSocketEvent('dm:message', () => load());

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Chats</h1>
          <p>{isGarage ? 'Questions from travelers. Reply quickly to win more jobs.' : 'Talk to garages before you book: ask about parts, prices or timing.'}</p>
        </div>
        {!isGarage && <Link to="/app/garages" className="btn ghost sm"><Store size={15} />Find a garage</Link>}
      </div>
      {!rows ? <Spinner /> : rows.length === 0 ? (
        <Empty icon={MessageCircle} title="No chats yet">
          {isGarage ? 'When a traveler messages your garage it shows up here.' : <Link to="/app/garages">Open a garage profile and tap Chat now.</Link>}
        </Empty>
      ) : (
        <div className="card chat-list">
          {rows.map((c) => {
            const name = isGarage ? c.traveler?.name : c.garage?.name;
            return (
              <Link key={c._id} to={`${base(user.role)}/${c._id}`} className={`chat-row ${c.unread ? 'unread' : ''}`}>
                <div className="avatar">{(name || '?').charAt(0).toUpperCase()}{!isGarage && c.garage?.isOnline && <i className="online-dot" />}</div>
                <div className="chat-row-main">
                  <div className="row between nowrap"><b>{name}</b>{c.lastMessage && <small className="muted">{clockOrDay(c.lastMessage.at)}</small>}</div>
                  <div className="row between nowrap">
                    <span className="chat-preview">{c.lastMessage ? `${c.lastMessage.role === user.role ? 'You: ' : ''}${c.lastMessage.text}` : 'Say hello 👋'}</span>
                    {c.unread > 0 && <b className="nav-badge">{c.unread}</b>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

/** One conversation, live over Socket.IO. */
export function ChatThread() {
  const { id } = useParams();
  const { user } = useAuth();
  const [convo, setConvo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    api.get(`/chats/${id}`).then((r) => {
      setConvo(r.conversation);
      setMessages(r.conversation.messages || []);
      window.dispatchEvent(new Event('chats:read')); // refresh the unread badge now that this chat is read
    }).catch((e) => toast.error(e.message));
  }, [id]);
  useEffect(() => { boxRef.current?.scrollTo(0, boxRef.current.scrollHeight); }, [messages]);
  useSocketEvent('dm:message', (p) => {
    if (String(p.conversationId) !== id) return;
    setMessages((prev) => (prev.some((m) => m.at === p.message.at && m.text === p.message.text) ? prev : [...prev, p.message]));
    if (p.message.role !== user.role) api.post(`/chats/${id}/read`).catch(() => {});
  });

  const send = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setSending(true);
    try {
      const r = await api.post(`/chats/${id}/messages`, { text: clean });
      setMessages((prev) => (prev.some((m) => m.at === r.message.at && m.text === r.message.text) ? prev : [...prev, r.message]));
      setText('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  if (!convo) return <Spinner />;
  const isGarage = user.role === 'garage';
  const g = convo.garage;
  const title = isGarage ? convo.traveler?.name : g?.name;

  return (
    <div className="thread">
      <div className="thread-head card">
        <Link to={base(user.role)} className="icon-btn light" aria-label="Back to chats"><ArrowLeft size={18} /></Link>
        <div className="avatar">{(title || '?').charAt(0).toUpperCase()}{!isGarage && g?.isOnline && <i className="online-dot" />}</div>
        <div className="who" style={{ minWidth: 0, flex: 1 }}>
          <b style={{ display: 'block' }}>{title}</b>
          {isGarage ? <small className="muted">Traveler</small> : <small className="muted">{g?.isOnline ? 'Online now' : 'Offline · replies when back'} · <Stars value={g?.rating} count={g?.ratingCount} /></small>}
        </div>
        {!isGarage && (
          <>
            <Link to={`/app/garages/${g._id}`} className="btn ghost sm">Profile</Link>
            <a href={`tel:${g.phone}`} className="icon-btn light" aria-label="Call garage"><Phone size={16} /></a>
          </>
        )}
      </div>

      <div className="thread-body card" ref={boxRef}>
        {messages.length === 0 && <p className="muted" style={{ textAlign: 'center', margin: 'auto' }}>{isGarage ? 'No messages yet.' : `Ask ${g?.name} about parts, prices or when they can come.`}</p>}
        {messages.map((m, i) => {
          const mine = m.role === user.role;
          const newDay = i === 0 || new Date(m.at).toDateString() !== new Date(messages[i - 1].at).toDateString();
          return (
            <div key={`${m.at}-${i}`} className="msg-wrap">
              {newDay && <div className="day-sep">{new Date(m.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</div>}
              <div className={`bubble ${mine ? 'me' : ''}`}>
                {m.text}
                <small className="bubble-time" title={new Date(m.at).toLocaleString()}>{timeAgo(m.at) === '0s ago' ? 'now' : clockOrDay(m.at)}</small>
              </div>
            </div>
          );
        })}
      </div>

      <form className="thread-input" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" maxLength={1000} aria-label="Message" />
        <button className="btn primary" disabled={sending || !text.trim()} aria-label="Send"><Send size={18} /></button>
      </form>
    </div>
  );
}
