import { NextResponse } from "next/server";
import { profile } from "../../../components/data";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";

  if (!name || !email || !message) {
    return NextResponse.json(
      { error: "Please fill in your name, email, and message." },
      { status: 400 }
    );
  }

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (message.length > 5000) {
    return NextResponse.json(
      { error: "Message is too long (max 5000 characters)." },
      { status: 400 }
    );
  }

  // Option 1: Resend (free tier: 3,000 emails/month)
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || "Portfolio Contact <onboarding@resend.dev>",
          to: [profile.email],
          reply_to: email,
          subject: `Portfolio Inquiry from ${name}`,
          text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
        }),
      });

      if (res.ok) {
        return NextResponse.json({ ok: true, provider: "resend" });
      }
      const errData = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: errData?.message || "Failed to send email via Resend." },
        { status: 502 }
      );
    } catch {
      return NextResponse.json(
        { error: "Network error while sending email." },
        { status: 502 }
      );
    }
  }

  // Option 2: Web3Forms (100% free, unlimited)
  const web3FormsKey = process.env.WEB3FORMS_ACCESS_KEY;
  if (web3FormsKey) {
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Origin: "https://tejasjsolanki.vercel.app",
        },
        body: JSON.stringify({
          access_key: web3FormsKey,
          name,
          email,
          message,
          subject: `Portfolio Inquiry from ${name}`,
          from_name: "Tejas Solanki Portfolio",
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        return NextResponse.json({ ok: true, provider: "web3forms" });
      }
      // Web3Forms often blocks server-side fetch via Cloudflare; let the browser submit directly
      return NextResponse.json({
        useClient: true,
        accessKey: web3FormsKey,
      });
    } catch {
      return NextResponse.json(
        { error: "Network error while sending message." },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    {
      error:
        "Email service is not configured yet. Add RESEND_API_KEY or WEB3FORMS_ACCESS_KEY to your environment variables.",
    },
    { status: 503 }
  );
}
