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

interface PersonaData {
  id: string;
  name: string;
  system_prompt: string | null;
}

export default function EmailDetail({ email, currentUserId }: Props) {
  const [threadEmails, setThreadEmails] = useState<Email[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [generatingResponse, setGeneratingResponse] = useState(false);
  const [userLevel, setUserLevel] = useState<number>(0);

  const canSend = replyBody.trim().length > 0;

  const fetchUserLevel = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("level")
      .eq("id", currentUserId)
      .single();

    if (!error && data) {
      setUserLevel(data.level || 0);
    }

    console.log("User level:", data?.level);
    
    const { data: starterEmail } = await supabase
      .from("default")
      .select("*")
      .eq("level", userLevel)
      .single();

    console.log("Starter email for level:", starterEmail);

    if (starterEmail) {
      await supabase.from("emails").insert({
        profile_id: currentUserId,
        subject: starterEmail.subject,
        body: starterEmail.body,
        sent_by: "persona",
        persona_id: starterEmail.personaId,
        thread_id: crypto.randomUUID(),
      });
    }
  };

  const fetchThread = async () => {
    if (!email?.thread_id) return;
    setLoadingThread(true);

    const { data, error } = await supabase
      .from("emails")
      .select("*, profile:profiles(full_name), persona:personas(name, system_prompt)")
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
  }, [email?.thread_id, currentUserId]);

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

  async function generatePersonaResponse(
    userEmailBody: string,
    persona: PersonaData
  ): Promise<string | null> {
    if (!persona.system_prompt) {
      console.warn("No system prompt for persona");
      return null;
    }

    try {
      const threadContext = threadEmails
        .slice(-5) // Last 5 emails for context
        .map(
          (te) =>
            `${te.sent_by === "profile" ? "User" : persona.name}: ${te.body}`
        )
        .join("\n\n");

      const response = await fetch("/api/generate-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemPrompt: persona.system_prompt,
          userEmail: userEmailBody,
          personaName: persona.name,
          conversationContext: threadContext,
        }),
      });

      console.log("API response:", response);

      if (!response.ok) {
        const error = await response.json();
        console.error("Gemini API error:", error);

        return null;
      }

      const data = await response.json();
      return data.emailBody || null;
    } catch (error) {
      console.error("Failed to generate persona response:", error);
      return null;
    }
  }

  async function handleSendReply() {
    if (!email || !canSend || sending) return;
    if (!personaId) {
      setSendError("Unable to send reply: persona recipient is missing.");
      return;
    }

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

    if (error) {
      setSending(false);
      setSendError("Failed to send. Please try again.");
      return;
    }

    // Generate persona response automatically
    setGeneratingResponse(true);
    const personaFromThread = threadEmails.find(
      (te) => te.persona_id === personaId
    )?.persona;

    if (personaFromThread) {
      const generatedResponse = await generatePersonaResponse(
        replyBody.trim(),
        {
          id: personaId,
          name: personaFromThread.name || "Unknown",
          system_prompt:
            (threadEmails.find((te) => te.persona_id === personaId)?.persona as any)
              ?.system_prompt || null,
        }
      );

      if (generatedResponse) {
        const { error } = await supabase.from("emails").insert({
          thread_id: email.thread_id,
          sent_by: "persona",
          profile_id: currentUserId,
          persona_id: personaId,
          subject: email.subject?.startsWith("Re: ")
            ? email.subject
            : `Re: ${email.subject}`,
          body: generatedResponse,
        });

        if (error) {
          console.error("Failed to insert persona response:", error);
        }
      }
    }

    setSending(false);
    setGeneratingResponse(false);
    setReplyBody("");
    setReplyOpen(false);
    await fetchThread(); // refresh thread after reply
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
                disabled={!canSend || sending || generatingResponse}
              >
                {sending ? "Sending…" : generatingResponse ? "AI Responding…" : "Send"}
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
