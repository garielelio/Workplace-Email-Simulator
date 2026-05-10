"use client";

import { Email, EmailFolder } from "@/types/email";
import { formatDistanceToNow } from "date-fns";

interface Props {
  emails: Email[];
  threads: Record<string, Email[]>;
  selectedEmail: Email | null;
  onSelectEmail: (email: Email) => void;
  loading: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  folder: EmailFolder;
}

function getInitials(name?: string, fallback?: string): string {
  const source = name || fallback || "?";
  return source
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffHours = (now.getTime() - date.getTime()) / 1000 / 3600;

  if (diffHours < 24) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } else if (diffHours < 168) {
    return date.toLocaleDateString([], { weekday: "short" });
  } else {
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }
}

function truncate(str: string, maxLen: number): string {
  return str.length > maxLen ? str.slice(0, maxLen) + "…" : str;
}

export default function EmailList({
  emails,
  threads,
  selectedEmail,
  onSelectEmail,
  loading,
  searchQuery,
  onSearchChange,
  folder,
}: Props) {
  // Deduplicate: show only latest email per thread
  const seen = new Set<string>();
  const threadLeaders = emails.filter((email) => {
    if (seen.has(email.thread_id)) return false;
    seen.add(email.thread_id);
    return true;
  });

  return (
    <div className="email-list-panel">
      {/* Toolbar */}
      <div className="list-toolbar">
        <div className="search-bar">
          <svg className="search-icon" width="15" height="15" viewBox="0 0 15 15" fill="none">
            <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.5 10.5l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            placeholder="Search emails…"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="search-input"
          />
          {searchQuery && (
            <button className="search-clear" onClick={() => onSearchChange("")}>
              ×
            </button>
          )}
        </div>
        <div className="list-actions">
          <button className="icon-btn" title="Filter">
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <path d="M2 4h11M4 7.5h7M6 11h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="list-header">
        <h2 className="list-title">
          {folder.charAt(0).toUpperCase() + folder.slice(1)}
        </h2>
        <span className="list-count">{threadLeaders.length} conversations</span>
      </div>

      {/* Email items */}
      <div className="email-items">
        {loading ? (
          <div className="loading-state">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="skeleton-row">
                <div className="skeleton-avatar" />
                <div className="skeleton-content">
                  <div className="skeleton-line short" />
                  <div className="skeleton-line medium" />
                  <div className="skeleton-line long" />
                </div>
              </div>
            ))}
          </div>
        ) : threadLeaders.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <p>No emails found</p>
          </div>
        ) : (
          threadLeaders.map((email) => {
            const threadCount = threads[email.thread_id]?.length || 1;
            const isSelected = selectedEmail?.id === email.id;
            const displayName =
              email.sent_by === "profile"
                ? email.profile?.full_name || "Unknown User"
                : email.persona?.name || "Unknown Persona";

            return (
              <button
                key={email.id}
                className={`email-item ${isSelected ? "selected" : ""} ${!email.is_read ? "unread" : ""}`}
                onClick={() => onSelectEmail(email)}
              >
                <div className="email-item-avatar">
                  {getInitials(displayName)}
                </div>

                <div className="email-item-body">
                  <div className="email-item-top">
                    <span className="email-item-sender">{displayName}</span>
                    <span className="email-item-date">{formatDate(email.created_at)}</span>
                  </div>
                  <div className="email-item-subject">
                    {email.subject}
                    {threadCount > 1 && (
                      <span className="thread-count">{threadCount}</span>
                    )}
                  </div>
                  <div className="email-item-preview">
                    {truncate(email.body.replace(/<[^>]*>/g, ""), 80)}
                  </div>
                </div>

                {!email.is_read && <div className="unread-dot" />}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
