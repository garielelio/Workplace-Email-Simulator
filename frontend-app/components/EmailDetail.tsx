"use client";

import { Email } from "@/types/email";
import { useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Props {
  email: Email | null;
  currentUserId: string;
}

export default function EmailDetail({ email, currentUserId }: Props) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Disable send if blank or only whitespace
  const canSend = replyBody.trim().length > 0;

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

  const displaySender =
    email.sent_by === "profile"
      ? email.profile?.full_name || "Unknown User"
      : email.persona?.name || "Unknown Persona";

  const displayDate = new Date(email.created_at).toLocaleString([], {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const isBodyHtml = email.body.trim().startsWith("<");

  async function handleSendReply() {
    if (!email || !canSend || sending) return;
    setSending(true);
    setSendError(null);

    // The persona in this thread — if the original was sent BY a persona,
    // reply goes TO that persona. If sent by a profile, reply goes to their persona.
    const personaId = email.persona_id;

    const { error } = await supabase.from("emails").insert({
      thread_id: email.thread_id,       // same thread
      sent_by: "profile",               // user is replying
      profile_id: currentUserId,
      persona_id: personaId,            // keep the persona linked for context
      subject: email.subject.startsWith("Re: ")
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
    }
  }

  return (
    <div className="email-detail-panel">
      {/* Detail toolbar */}
      <div className="detail-toolbar">
        <div className="detail-actions-left">
          <button className="action-btn" onClick={() => setReplyOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M6 4L2 8l4 4M2 8h8a4 4 0 010 8H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Reply
          </button>
          <button className="action-btn" title="Forward">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 4l4 4-4 4M14 8H6a4 4 0 000 8h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Forward
          </button>
        </div>
        <div className="detail-actions-right">
          <button className="icon-btn" title="Star">⭐</button>
          <button className="icon-btn" title="Archive">📁</button>
          <button className="icon-btn danger" title="Delete">🗑️</button>
        </div>
      </div>

      {/* Email content */}
      <div className="detail-content">
        <div className="detail-subject">{email.subject}</div>

        <div className="detail-meta">
          <div className="detail-avatar">
            {displaySender.slice(0, 2).toUpperCase()}
          </div>
          <div className="detail-sender-info">
            <div className="detail-sender-name">{displaySender}</div>
            <div className="detail-sender-sub">
              <span>
                To:{" "}
                {email.sent_by === "profile"
                  ? email.persona?.name
                  : email.profile?.full_name}
              </span>
              <span className="meta-dot">·</span>
              <span>{displayDate}</span>
            </div>
          </div>
        </div>

        <div className="detail-divider" />

        {/* Email body */}
        <div className="detail-body">
          {isBodyHtml ? (
            <div className="body-html" dangerouslySetInnerHTML={{ __html: email.body }} />
          ) : (
            <div className="body-text">
              {email.body.split("\n").map((line, i) => (
                <p key={i}>{line || <br />}</p>
              ))}
            </div>
          )}
        </div>

        {/* Reply composer */}
        {replyOpen ? (
          <div className="reply-composer">
            <div className="composer-header">
              <span>Reply to {displaySender}</span>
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

            {sendError && (
              <div className="composer-error">{sendError}</div>
            )}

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
            Reply to {displaySender}…
          </button>
        )}
      </div>
    </div>
  );
}