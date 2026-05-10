"use client";
import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import EmailSidebar from "@/components/EmailSidebar";
import EmailList from "@/components/EmailList";
import EmailDetail from "@/components/EmailDetail";
import { Email, EmailFolder } from "@/types/email";
import "./email.css";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function EmailPage() {
  const [emails, setEmails] = useState<Email[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<EmailFolder>("inbox");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");

  // 1. Get the current user on mount
  useEffect(() => {
    async function getUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
        setUserName(user.user_metadata?.full_name || user.email || "");
        setUserEmail(user.email || "");
      } else {
        window.location.href = "/login";
      }
    }
    getUser();
  }, []);

  // 2. Fetch emails only once we have a user
  useEffect(() => {
    if (currentUserId) {
      fetchEmails();
    }
  }, [selectedFolder, currentUserId]);

  async function fetchEmails() {
    if (!currentUserId) return;
    setLoading(true);
    setSelectedEmail(null);

    let query = supabase
      .from("emails")
      .select(`
        *,
        profile:profiles!emails_profile_id_fkey (
          id,
          full_name
        ),
        persona:personas!emails_persona_id_fkey (
          id,
          name
        )
      `)
      .order("created_at", { ascending: false });

    if (selectedFolder === "inbox") {
      // query = query.or(`recipient.eq.${currentUserId},recipient.is.null`);
      query = query.eq("profile_id", currentUserId);

    } else if (selectedFolder === "sent") {
      query = query
        .eq("sent_by", "profile")
        .eq("profile_id", currentUserId);
    }

    const { data, error } = await query;

    console.log(data)
    if (!error && data) {
      setEmails(data as Email[]);
    }
    setLoading(false);
  }

  // 3. Show a loading state while we wait for auth
  if (!currentUserId) {
    return (
      <div className="auth-loading">
        <p>Loading…</p>
      </div>
    );
  }

  const filteredEmails = emails.filter(
    (email) =>
      email.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.body.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const threads = filteredEmails.reduce((acc, email) => {
    if (!acc[email.thread_id]) acc[email.thread_id] = [];
    acc[email.thread_id].push(email);
    return acc;
  }, {} as Record<string, Email[]>);

  return (
    <div className="email-app">
      <EmailSidebar
        selectedFolder={selectedFolder}
        onFolderChange={setSelectedFolder}
        emailCounts={{
          inbox: emails.filter(
            (e) =>
              e.sent_by === "persona" &&
              e.profile_id === currentUserId
          ).length,

          sent: emails.filter(
            (e) =>
              e.sent_by === "profile" &&
              e.profile_id === currentUserId
          ).length,
        }}
        userName={userName}
        userEmail={userEmail}
      />
      <EmailList
        emails={filteredEmails}
        threads={threads}
        selectedEmail={selectedEmail}
        onSelectEmail={setSelectedEmail}
        loading={loading}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        folder={selectedFolder}
      />
      <EmailDetail email={selectedEmail} currentUserId={currentUserId} />
    </div>
  );
}