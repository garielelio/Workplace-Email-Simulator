"use client";

import { Email } from "@/types/email";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Props {
  email: Email | null;
  currentUserId: string;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateLong(dateStr: string) {
  return new Date(dateStr).toLocaleString([], {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface ThreadEmailProps {
  threadEmail: Email;
  isLast: boolean;
  currentUserId: string;
}

function ThreadEmailItem({ threadEmail, isLast, currentUserId }: ThreadEmailProps) {
  const [expanded, setExpanded] = useState(isLast);

  const senderName =
    threadEmail.sent_by === "profile"
      ? threadEmail.profile?.full_name || "You"
      : threadEmail.persona?.name || "Unknown";

  const recipientName =
    threadEmail.sent_by === "profile"
      ? threadEmail.persona?.name || "Unknown"
      : threadEmail.profile?.full_name || "You";

  const isByUser = threadEmail.sent_by === "profile";
  const isBodyHtml = threadEmail.body?.trim().startsWith("<");
  const preview = threadEmail.body?.replace(/<[^>]*>/g, "").slice(0, 80) + "…";

  return (
    <div className={`thread-item ${expanded ? "expanded" : "collapsed"} ${isByUser ? "by-user" : "by-persona"}`}>
      {/* Thread item header — always visible, click to expand/collapse */}
      <button className="thread-item-header" onClick={() => setExpanded((v) => !v)}>
        <div className={`thread-avatar ${isByUser ? "avatar-user" : "avatar-persona"}`}>
          {getInitials(senderName)}
        </div>
        <div className="thread-item-meta">
          <div className="thread-item-top">
            <span className="thread-sender">{isByUser ? "You" : senderName}</span>
            <span className="thread-date">{formatDate(threadEmail.created_at)}</span>
          </div>
          {!expanded && (
            <div className="thread-preview">{preview}</div>
          )}
          {expanded && (
            <div className="thread-recipient">To: {recipientName}</div>
          )}
        </div>
        <div className={`thread-chevron ${expanded ? "open" : ""}`}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2 4.5l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </button>

      {/* Expanded body */}
      {expanded && (
        <div className="thread-item-body">
          <div className="thread-date-full">{formatDateLong(threadEmail.created_at)}</div>
          <div className="thread-body-content">
            {isBodyHtml ? (
              <div className="body-html" dangerouslySetInnerHTML={{ __html: threadEmail.body }} />
            ) : (
              <div className="body-text">
                {threadEmail.body?.split("\n").map((line, i) => (
                  <p key={i}>{line || <br />}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function EmailDetail({ email, currentUserId }: Props) {
  const [threadEmails, setThreadEmails] = useState<Email[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const canSend = replyBody.trim().length > 0;

  const fetchThread = async () => {
    if (!email?.thread_id) return;
    setLoadingThread(true);

    const { data, error } = await supabase
      .from("emails")
      .select("*, profile:profiles(full_name), persona:personas(name)")
      .eq("thread_id", email.thread_id)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setThreadEmails(data as Email[]);
    } else {
      setThreadEmails([]);
    }
    setLoadingThread(false);
  };

  useEffect(() => {
    if (!email?.thread_id) return;
    fetchThread();
    setReplyOpen(false);
    setReplyBody("");
    setSendError(null);
  }, [email?.thread_id]);

  if (!email) {
    return (
      <div className="email-detail-panel empty">
        <div className="detail-empty-state">
          <div className="detail-empty-icon">✉️</div>
          <h3>Select a conversation</h3>
          <p>Choose an email from the list to read it here</p>
        </div>
      </div>
    );
  }

  const personaId = email.persona_id;

  async function handleSendReply() {
    if (!email || !canSend || sending) return;
    setSending(true);
    setSendError(null);

    const { error } = await supabase.from("emails").insert({
      thread_id: email.thread_id,
      sent_by: "profile",
      profile_id: currentUserId,
      persona_id: personaId,
      subject: email.subject?.startsWith("Re: ")
        ? email.subject
        : `Re: ${email.subject}`,
      body: replyBody.trim(),
    });

    setSending(false);

    if (error) {
      setSendError("Failed to send. Please try again.");
    } else {
      setReplyBody("");
      setReplyOpen(false);
      await fetchThread(); // refresh thread after reply
    }
  }

  const threadCount = threadEmails.length;

  return (
    <div className="email-detail-panel">
      {/* Toolbar */}
      <div className="detail-toolbar">
        <div className="detail-actions-left">
          <button className="action-btn" onClick={() => setReplyOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M6 4L2 8l4 4M2 8h8a4 4 0 010 8H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Reply
          </button>
        </div>
        <div className="detail-actions-right">
          <button className="icon-btn danger" title="Delete">🗑️</button>
        </div>
      </div>

      {/* Thread content */}
      <div className="detail-content">
        {/* Subject + message count */}
        <div className="thread-subject-row">
          <div className="detail-subject">{email.subject}</div>
          {threadCount > 1 && (
            <span className="thread-count-badge">{threadCount} messages</span>
          )}
        </div>

        {/* Thread emails */}
        <div className="thread-list">
          {loadingThread ? (
            <div className="thread-loading">
              {[...Array(2)].map((_, i) => (
                <div key={i} className="thread-skeleton">
                  <div className="skeleton-avatar" />
                  <div className="skeleton-content">
                    <div className="skeleton-line short" />
                    <div className="skeleton-line medium" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            threadEmails.map((te, i) => (
              <div key={te.id} className="thread-item-wrapper">
                <ThreadEmailItem
                  threadEmail={te}
                  isLast={i === threadEmails.length - 1}
                  currentUserId={currentUserId}
                />
                {/* Connector line between messages */}
                {i < threadEmails.length - 1 && (
                  <div className="thread-connector" />
                )}
              </div>
            ))
          )}
        </div>

        {/* Reply composer */}
        {replyOpen ? (
          <div className="reply-composer">
            <div className="composer-header">
              <span>Reply to {email.sent_by === "profile" ? email.persona?.name : email.profile?.full_name || "Unknown"}</span>
              <button
                className="icon-btn"
                onClick={() => { setReplyOpen(false); setReplyBody(""); setSendError(null); }}
              >
                ×
              </button>
            </div>
            <textarea
              className="composer-textarea"
              placeholder="Write your reply…"
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              rows={6}
              autoFocus
            />
            {sendError && <div className="composer-error">{sendError}</div>}
            <div className="composer-footer">
              <button
                className="send-btn"
                onClick={handleSendReply}
                disabled={!canSend || sending}
              >
                {sending ? "Sending…" : "Send"}
              </button>
              <button
                className="action-btn"
                onClick={() => { setReplyOpen(false); setReplyBody(""); setSendError(null); }}
              >
                Discard
              </button>
            </div>
          </div>
        ) : (
          <button className="reply-prompt" onClick={() => setReplyOpen(true)}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path d="M6 4L2 8l4 4M2 8h8a4 4 0 010 8H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Reply…
          </button>
        )}
      </div>
    </div>
  );
}
