"use client";
import { useState, useRef, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import { EmailFolder } from "@/types/email";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Props {
  selectedFolder: EmailFolder;
  onFolderChange: (folder: EmailFolder) => void;
  emailCounts: { inbox: number; sent: number };
  userName: string;
  userEmail: string;
}

const folders: { id: EmailFolder; label: string; icon: string }[] = [
  { id: "inbox", label: "Inbox", icon: "📥" },
  { id: "sent", label: "Sent", icon: "📤" },
  { id: "starred", label: "Starred", icon: "⭐" },
  { id: "drafts", label: "Drafts", icon: "📝" },
  { id: "trash", label: "Trash", icon: "🗑️" },
];

export default function EmailSidebar({ selectedFolder, onFolderChange, emailCounts, userName, userEmail }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const initials = userName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "U";

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="app-logo">
          <div className="logo-mark">M</div>
          <span className="logo-text">Workplace Email Simulator</span>
        </div>
      </div>

      <button className="compose-btn">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        New Message
      </button>

      <nav className="folder-nav">
        <span className="nav-section-label">Folders</span>
        {folders.map((folder) => {
          const count =
            folder.id === "inbox"
              ? emailCounts.inbox
              : folder.id === "sent"
              ? emailCounts.sent
              : null;
          return (
            <button
              key={folder.id}
              className={`folder-item ${selectedFolder === folder.id ? "active" : ""}`}
              onClick={() => onFolderChange(folder.id)}
            >
              <span className="folder-icon">{folder.icon}</span>
              <span className="folder-label">{folder.label}</span>
              {count !== null && count > 0 && (
                <span className="folder-badge">{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User section with popup menu */}
      <div className="sidebar-footer" ref={menuRef}>
        {menuOpen && (
          <div className="user-menu">
            <button className="user-menu-item logout" onClick={handleLogout}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M5 2H2a1 1 0 00-1 1v8a1 1 0 001 1h3M9 10l3-3-3-3M12 7H5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Sign out
            </button>
          </div>
        )}

        <button
          className={`avatar-row ${menuOpen ? "active" : ""}`}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <div className="user-avatar">{initials}</div>
          <div className="user-info">
            <span className="user-name">{userName}</span>
            <span className="user-email">{userEmail}</span>
          </div>
          <svg
            className={`chevron ${menuOpen ? "open" : ""}`}
            width="12" height="12" viewBox="0 0 12 12" fill="none"
          >
            <path d="M2 4.5l4-3 4 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </aside>
  );
}