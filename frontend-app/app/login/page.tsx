"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import "./login.css";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Mode = "login" | "signup";
type Status = { type: "error" | "success"; message: string } | null;

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [status, setStatus] = useState<Status>(null);
  const [loading, setLoading] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Signup fields
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  function switchMode(next: Mode) {
    setMode(next);
    setStatus(null);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPassword,
    });

    if (error) {
      setStatus({ type: "error", message: error.message });
    } else {
      window.location.href = "/";
    }
    setLoading(false);
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    const { data: signupData,
    error: signupError, } = await supabase.auth.signUp({
      email: signupEmail,
      password: signupPassword,
      options: {
        data: {
          username,
          full_name: name,
        },
      },
    });

    if (signupError) {
      setStatus({ type: "error", message: signupError.message });
      setLoading(false);
      return;
    }

    // Email verification disabled — sign in immediately after signup
    const { data: loginData,
    error: loginError, } = await supabase.auth.signInWithPassword({
      email: signupEmail,
      password: signupPassword,
    });

    if (loginError) {
      setStatus({ type: "error", message: loginError.message });
    }

    const user = loginData.user;

    if (!user) {
      setStatus({
        type: "error",
        message: "User not found after signup",
      });

      setLoading(false);
      return;
    }

    const { data: defaultEmails, error: defaultEmailsError } =
      await supabase
        .from("default")
        .select("*");

    console.log("Fetched default emails:", defaultEmails, defaultEmailsError);

    if (defaultEmailsError) {
      console.error(
        "Failed to fetch default emails:",
        defaultEmailsError
      );
    }

  if (defaultEmails && defaultEmails.length > 0) {
    const emailsToInsert = defaultEmails.map((email) => ({
      profile_id: user.id,
      subject: email.subject,
      body: email.body,
      sent_by: email.name,
      persona_id: email.personaId || null,
      thread_id: crypto.randomUUID(),
    }));

    const { error: insertError } = await supabase
      .from("emails")
      .insert(emailsToInsert);

    if (insertError) {
      console.error(
        "Failed to create starter inbox:",
        insertError
      );
    }
  }

    window.location.href = "/";

    setLoading(false);
  }

  return (
    <div className="login-root">
      <div className="login-bg">
        <div className="bg-orb orb-1" />
        <div className="bg-orb orb-2" />
        <div className="bg-grid" />
      </div>

      <div className="login-card">
        {/* Logo */}
        <div className="login-logo">
          <div className="login-logo-mark">M</div>
          <span className="login-logo-text">Mail</span>
        </div>

        {/* Heading */}
        <div className="login-heading">
          <h1>{mode === "login" ? "Welcome back" : "Create account"}</h1>
          <p>
            {mode === "login"
              ? "Sign in to access your inbox"
              : "Fill in your details to get started"}
          </p>
        </div>

        {/* Status banner */}
        {status && (
          <div className={`status-banner ${status.type}`}>
            <span className="status-icon">{status.type === "error" ? "⚠" : "✓"}</span>
            {status.message}
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === "login" && (
          <form className="login-form" onSubmit={handleLogin}>
            <div className="field-group">
              <label className="field-label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="field-input"
                placeholder="you@example.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="field-input"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? <span className="spinner" /> : "Sign in"}
            </button>
          </form>
        )}

        {/* SIGNUP FORM */}
        {mode === "signup" && (
          <form className="login-form" onSubmit={handleSignup}>
            <div className="field-row">
              <div className="field-group">
                <label className="field-label" htmlFor="username">Username</label>
                <input
                  id="username"
                  type="text"
                  className="field-input"
                  placeholder="johndoe"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="name">Full name</label>
                <input
                  id="name"
                  type="text"
                  className="field-input"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="signup-email">Email</label>
              <input
                id="signup-email"
                type="email"
                className="field-input"
                placeholder="you@example.com"
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="signup-password">Password</label>
              <input
                id="signup-password"
                type="password"
                className="field-input"
                placeholder="Min. 8 characters"
                value={signupPassword}
                onChange={(e) => setSignupPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? <span className="spinner" /> : "Create account"}
            </button>
          </form>
        )}

        {/* Footer toggle */}
        <p className="login-footer">
          {mode === "login" ? "Don't have an account? " : "Already have an account? "}
          <button
            type="button"
            className="mode-switch-link"
            onClick={() => switchMode(mode === "login" ? "signup" : "login")}
          >
            {mode === "login" ? "Sign up" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}
