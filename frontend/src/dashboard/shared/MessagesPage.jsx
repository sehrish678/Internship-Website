import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiArrowLeft, FiMessageCircle, FiSearch, FiSend, FiZap } from "react-icons/fi";
import * as db from "../../data/db";
import Avatar, { getAvatarFor } from "./Avatar";
import "./MessagesPage.css";

const fmtTime = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const isThisYear = d.getFullYear() === now.getFullYear();
  if (isToday) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isThisYear) return d.toLocaleDateString([], { month: "short", day: "numeric" });
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
};
const dayLabel = (iso) => {
  const d = new Date(iso);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const isYesterday = new Date(now - 86400000).toDateString() === d.toDateString();
  if (isToday) return "Today";
  if (isYesterday) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
};

// Quick message templates for instructors
const QUICK_TEMPLATES = [
  "I noticed no update from you on {date}. Is everything okay? Please share a reason or request leave.",
  "You have a task deadline coming up. Please make sure to submit on time.",
  "Hi! Could you share a brief update on your current task progress?",
  "Please log your daily update before end of day.",
];

function fillTemplate(tpl) {
  const today = new Date().toISOString().slice(0, 10);
  return tpl.replace("{date}", today);
}

// ── Conversation list item ───────────────────────────────────────────────────
function ThreadItem({ thread, isActive, onClick }) {
  return (
    <button
      type="button"
      className={`chat-thread-item ${isActive ? "active" : ""}`}
      onClick={onClick}
      aria-pressed={isActive}
    >
      <span className="chat-thread-avatar" aria-hidden="true">
        <Avatar
          src={getAvatarFor(thread.otherId || thread.otherName)}
          name={thread.otherName}
          size="sm"
        />
        {thread.unreadCount > 0 && (
          <span className="chat-unread-dot">{thread.unreadCount > 9 ? "9+" : thread.unreadCount}</span>
        )}
      </span>
      <span className="chat-thread-info">
        <span className="chat-thread-name">{thread.otherName}</span>
        <span className="chat-thread-preview">
          {thread.lastMessage ? (
            (thread.lastMessage.fromSelf ? "You: " : "") + thread.lastMessage.text
          ) : "No messages yet"}
        </span>
      </span>
      <span className="chat-thread-time">{thread.lastMessage ? fmtTime(thread.lastMessage.timestamp) : ""}</span>
    </button>
  );
}

// ── Message bubble ───────────────────────────────────────────────────────────
function Bubble({ msg, isSelf, onLeaveAction }) {
  const timeStr = fmtTime(msg.timestamp);
  const isAbsence = msg.kind === "absence" && !isSelf;
  return (
    <div className={`chat-bubble-wrap ${isSelf ? "self" : "other"}`}>
      <div className="chat-bubble">{msg.text}</div>
      <span className="chat-bubble-time">
        {timeStr}
        {isSelf && msg.seenAt && <span className="chat-seen-mark"> · Seen</span>}
        {isSelf && !msg.seenAt && <span style={{ color: "#7a7484" }}> · Sent</span>}
      </span>
      {isAbsence && onLeaveAction && (
        <button className="chat-absence-action" onClick={onLeaveAction} type="button">
          📋 Submit a leave reason
        </button>
      )}
    </div>
  );
}

// ── Main MessagesPage ────────────────────────────────────────────────────────
export default function MessagesPage({ user, onOpenLeaveForm, preOpenUserId, preOpenUserName, contacts = [] }) {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null); // otherId
  const [messages, setMessages] = useState([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [showQuick, setShowQuick] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const messagesEndRef = useRef(null);
  const liveRef = useRef(null);
  const textareaRef = useRef(null);
  const prevCountRef = useRef(0);
  const conversationBusyRef = useRef(false);
  const refreshInFlightRef = useRef(false);
  const conversationRequestRef = useRef(0);

  // Announce new messages
  const announceRef = useRef(null);

  const loadThreads = useCallback(async () => {
    try {
      const list = await db.listThreads(user);
      setThreads(list);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadThreads(); }, [loadThreads]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (refreshInFlightRef.current || conversationBusyRef.current) return;
  refreshInFlightRef.current = true;
  const startedAt = conversationRequestRef.current;   // ← add
  try {
    await loadThreads();
    if (!active || !activeId) return;
    const { messages: latest } = await db.getMessages(user, activeId);
    if (startedAt !== conversationRequestRef.current) return;   // ← add
    if (active && latest) setMessages(latest);
  } catch (error) {
        if (active) setError(error.message || "Could not refresh this conversation.");
      } finally {
        refreshInFlightRef.current = false;
      }
    };
    const timer = window.setInterval(refresh, 2500);
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("storage", refresh);
    };
  }, [activeId, loadThreads, user]);

  const openThread = useCallback(async (otherId) => {
    setActiveId(otherId);
    setMessages([]);            // ← add: drop the previous chat immediately
  prevCountRef.current = 0;
    setMobileShowThread(true);
    setMsgLoading(true);
    setError("");
    const requestId = ++conversationRequestRef.current;
    conversationBusyRef.current = true;
    try {
      const { messages: msgs } = await db.getMessages(user, otherId);
      if (requestId !== conversationRequestRef.current) return;
      setMessages(msgs || []);
      prevCountRef.current = msgs?.length || 0;
      // Refresh threads to update unread
      await loadThreads();
    } catch (e) {
      setError(e.message);
    } finally {
      if (requestId === conversationRequestRef.current) {
        conversationBusyRef.current = false;
        setMsgLoading(false);
      }
    }
  }, [user, loadThreads]);

  // Pre-open a thread if instructed (e.g. from a profile or contact card).
  useEffect(() => {
    if (preOpenUserId && !loading && activeId !== preOpenUserId) {
      const found = threads.find((t) => t.otherId === preOpenUserId);
      openThread(found?.otherId || preOpenUserId);
    }
  }, [preOpenUserId, threads, loading, activeId, openThread]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    // Announce new incoming messages
    if (messages.length > prevCountRef.current) {
      const newest = messages[messages.length - 1];
      if (newest && newest.fromId !== user.id) {
        if (announceRef.current) announceRef.current.textContent = `New message: ${newest.text.slice(0, 80)}`;
      }
      prevCountRef.current = messages.length;
    }
  }, [messages, user.id]);

  const activeContact = contacts.find((contact) => contact.id === activeId);
  const activeThread = threads.find((thread) => thread.otherId === activeId) || (
    activeId
      ? {
          otherId: activeId,
          otherName: activeContact?.name || (preOpenUserId === activeId ? preOpenUserName : "Instructor"),
          otherRole: user.role === "instructor" ? "student" : "instructor",
          domain: activeContact?.domain,
          otherStatus: activeContact?.status || "active",
        }
      : null
  );

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending || !activeId) return;
    setSending(true);
    setError("");
    conversationBusyRef.current = true;
    try {
      await db.sendMessage(user, activeId, trimmed);
      const { messages: latest } = await db.getMessages(user, activeId);
      setMessages(latest || []);
      setText("");
      await loadThreads();
    } catch (e) {
      setError(e.message);
    } finally {
      conversationBusyRef.current = false;
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const applyTemplate = (tpl) => {
    setText(fillTemplate(tpl));
    setShowQuick(false);
    textareaRef.current?.focus();
  };

  const displayThreads = useMemo(() => {
    const byUser = new Map(threads.map((thread) => [thread.otherId, thread]));
    contacts.forEach((contact) => {
      if (!byUser.has(contact.id)) {
        byUser.set(contact.id, {
          threadId: `contact-${contact.id}`,
          otherId: contact.id,
          otherName: contact.name,
          otherRole: "instructor",
          domain: contact.domain,
          otherStatus: contact.status,
          lastMessage: null,
          unreadCount: 0,
        });
      }
    });
    return [...byUser.values()].filter((thread) =>
      thread.otherName.toLowerCase().includes(searchQ.toLowerCase())
    );
  }, [contacts, searchQ, threads]);

  // Group messages by day
  const grouped = [];
  let lastDay = null;
  for (const msg of messages) {
    const day = msg.timestamp?.slice(0, 10);
    if (day !== lastDay) {
      grouped.push({ type: "separator", day, label: dayLabel(msg.timestamp) });
      lastDay = day;
    }
    grouped.push({ type: "msg", msg });
  }

  const isAbsenceThread = messages.some((m) => m.kind === "absence" && m.fromId !== user.id);

  const riskFlags = activeThread?.riskFlags;

  return (
    <div className={`chat-layout ${mobileShowThread ? "thread-open" : ""}`}>
      {/* aria-live for screen readers */}
      <div ref={announceRef} aria-live="polite" aria-atomic="true" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }} />

      {/* ── LEFT: conversation list ────────────────────────────── */}
      <div className="chat-list-pane">
        <div className="chat-list-header">
          <h2>Messages</h2>
          <div className="chat-search">
            <FiSearch />
            <input
              type="search"
              placeholder="Search conversations"
              aria-label="Search conversations"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
            />
          </div>
        </div>
        <div className="chat-list-body" role="list" aria-label="Conversations">
          {loading && <div style={{ padding: 16 }}><div className="sh-skeleton sm" /><div className="sh-skeleton sm" style={{ marginTop: 8 }} /></div>}
          {!loading && displayThreads.length === 0 && (
            <div className="chat-list-empty">
              {searchQ ? "No conversations match your search." : "No conversations yet."}
            </div>
          )}
          {!loading && displayThreads.map((t) => (
            <ThreadItem
              key={t.threadId}
              thread={t}
              isActive={t.otherId === activeId}
              onClick={() => openThread(t.otherId)}
            />
          ))}
        </div>
      </div>

      {/* ── RIGHT: thread view ─────────────────────────────────── */}
      <div className="chat-thread-pane">
        {!activeId ? (
          <div className="chat-no-thread">
            <FiMessageCircle />
            <b>Select a conversation</b>
            <p>Choose a conversation from the list to start messaging.</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="chat-thread-header">
              <button
                className="chat-back-btn"
                onClick={() => { setMobileShowThread(false); setActiveId(null); }}
                aria-label="Back to conversations"
              >
                <FiArrowLeft /> Back
              </button>
              <div className="chat-thread-header-profile">
                <Avatar
                  src={getAvatarFor(activeThread?.otherId || activeThread?.otherName)}
                  name={activeThread?.otherName || "User"}
                  size="md"
                />
                <div className="chat-thread-header-info">
                  <div className="chat-thread-header-name">{activeThread?.otherName || "…"}</div>
                  <div className="chat-thread-header-sub">
                    <span style={{ textTransform: "capitalize" }}>{activeThread?.otherRole}</span>
                    {activeThread?.domain && <span>· {activeThread.domain}</span>}
                    {activeThread?.otherStatus && (
                      <span className={`sh-badge ${activeThread.otherStatus}`} style={{ fontSize: 10 }}>
                        {activeThread.otherStatus}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Instructor risk flags strip */}
            {user.role === "instructor" && riskFlags && (
              riskFlags.missedDeadlines > 0 || riskFlags.absentToday || riskFlags.lastDailyUpdate
            ) && (
              <div className="chat-risk-strip" role="note" aria-label="Student risk flags">
                {riskFlags.missedDeadlines > 0 && (
                  <span className="chat-risk-flag">⚠ {riskFlags.missedDeadlines} missed deadline{riskFlags.missedDeadlines > 1 ? "s" : ""}</span>
                )}
                {riskFlags.absentToday && (
                  <span className="chat-risk-flag">📅 No update today</span>
                )}
                {riskFlags.lastDailyUpdate && (
                  <span className="chat-risk-flag warn">🕐 Last update: {riskFlags.lastDailyUpdate}</span>
                )}
              </div>
            )}

            {/* Messages */}
            <div
              className="chat-messages"
              role="log"
              aria-label="Messages"
              aria-live="polite"
              ref={liveRef}
            >
              {msgLoading && <div className="sh-skeleton" style={{ height: 60 }} />}
              {!msgLoading && messages.length === 0 && (
                <div style={{ textAlign: "center", color: "#7a7484", fontSize: 12, paddingTop: 40 }}>
                  No messages yet — start the conversation below.
                </div>
              )}
{!msgLoading && grouped.map((item, i) =>
                item.type === "separator" ? (
                  <div key={`sep-${item.day}`} className="chat-day-separator">
                    <span>{item.label}</span>
                  </div>
                ) : (
                  <Bubble
                    key={item.msg.id}
                    msg={item.msg}
                    isSelf={item.msg.fromId === user.id}
                    onLeaveAction={
                      item.msg.kind === "absence" && item.msg.fromId !== user.id && user.role === "student"
                        ? onOpenLeaveForm
                        : null
                    }
                  />
                )
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Error message */}
            {error && (
              <div style={{ padding: "6px 16px", fontSize: 12, color: "#ff7188", background: "rgba(255,77,109,.08)", borderTop: "1px solid rgba(255,77,109,.2)" }}>
                {error}
              </div>
            )}

            {/* Composer */}
            <div className="chat-composer">
              <div className="chat-composer-row">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
                  aria-label="Message composer"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={handleKey}
                  disabled={sending}
                  maxLength={1050}
                />
                {user.role === "instructor" && (
                  <div className="chat-quick-wrap">
                    <button
                      type="button"
                      className="chat-quick-btn"
                      onClick={() => setShowQuick((v) => !v)}
                      aria-expanded={showQuick}
                      aria-label="Quick message templates"
                      title="Quick messages"
                    >
                      <FiZap />
                    </button>
                    {showQuick && (
                      <div className="chat-quick-menu" role="listbox" aria-label="Message templates">
                        {QUICK_TEMPLATES.map((tpl, i) => (
                          <button
                            key={i}
                            type="button"
                            className="chat-quick-item"
                            role="option"
                            onClick={() => applyTemplate(tpl)}
                          >
                            {fillTemplate(tpl).slice(0, 90)}…
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <button
                  className="chat-send-btn"
                  onClick={handleSend}
                  disabled={!text.trim() || sending}
                  aria-label="Send message"
                  title="Send (Enter)"
                >
                  <FiSend />
                </button>
              </div>
              <div className={`chat-char-count ${text.length > 1000 ? "over" : text.length > 850 ? "warn" : ""}`}>
                {text.length}/1000
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
