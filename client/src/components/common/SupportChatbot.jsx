import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../../context/BookingContext";
import { getWhatsAppUrl } from "../../utils/whatsapp";
import "./SupportWidgets.css";

const QUICK_REPLIES = [
  "Rental Pricing",
  "Pickup Hubs",
  "KYC & Documents",
  "Track Booking",
  "Talk on WhatsApp",
];

function getNowTimestamp() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function buildBotReply(rawQuery, hubs = []) {
  const q = String(rawQuery || "").trim().toLowerCase();

  if (q.includes("price") || q.includes("pricing") || q.includes("rate") || q.includes("plan") || q.includes("cost")) {
    return {
      text:
        "MotoRide offers flexible plans:\n" +
        "• 3-Hour Quick Ride: from ₹149\n" +
        "• 8-Hour Day Pass: from ₹299\n" +
        "• Daily Plan: starting from ₹499/day (sports & touring up to ₹1,299/day)\n" +
        "• Standard limit: 150 km/day + 1 free helmet included.",
      links: [{ label: "View Pricing", to: "/pricing" }],
    };
  }

  if (q.includes("hub") || q.includes("pickup") || q.includes("location") || q.includes("where")) {
    const hubNames = (hubs || []).slice(0, 4).map((h) => `• ${h.name}`).join("\n");
    return {
      text:
        "You can pick up or drop off bikes at our active hubs:\n" +
        (hubNames || "• Sector 17 Plaza Hub\n• Elante Mall Mobility Hub\n• IT Park Express Stand\n• Railway Station Pickup Point"),
      links: [{ label: "Browse Bikes", to: "/vehicles" }],
    };
  }

  if (q.includes("kyc") || q.includes("document") || q.includes("license") || q.includes("licence") || q.includes("dl")) {
    return {
      text:
        "Upload a valid Driving Licence (front & back) and complete quick KYC verification before pickup. Once approved, you can book and start rides seamlessly.",
      links: [{ label: "Go to Account & KYC", to: "/account" }],
    };
  }

  if (q.includes("track") || q.includes("booking") || q.includes("ride") || q.includes("status") || q.includes("invoice")) {
    return {
      text:
        "You can view upcoming, active, or completed bookings, extend your ride, or download your GST invoice anytime from My Rides.",
      links: [{ label: "Open My Rides", to: "/my-rides" }],
    };
  }

  if (q.includes("whatsapp") || q.includes("talk") || q.includes("human") || q.includes("support") || q.includes("call")) {
    return {
      text:
        "Need live assistance from our team? Start a WhatsApp chat directly or reach out via the Contact page.",
      links: [{ label: "Contact Us", to: "/contact" }],
      whatsapp: true,
    };
  }

  if (q.includes("refund") || q.includes("deposit") || q.includes("cancel")) {
    return {
      text:
        "Security deposits are refunded after return inspection. Eligible bookings can be cancelled directly from My Rides.",
      links: [{ label: "Read FAQs", to: "/faqs" }],
    };
  }

  return {
    text:
      "I can help with Rental Pricing, Pickup Hubs, KYC & Documents, Tracking Bookings, or connecting you with our team on WhatsApp.",
    links: [
      { label: "View Pricing", to: "/pricing" },
      { label: "Browse Bikes", to: "/vehicles" },
      { label: "FAQs", to: "/faqs" },
    ],
    whatsapp: true,
  };
}

export default function SupportChatbot() {
  const { hubs } = useBooking();
  const [open, setOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(true);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(() => [
    {
      id: "welcome",
      sender: "bot",
      text: "Hi! Welcome to MotoRide Assistant. Pick a topic below or ask me anything about rides, hubs, or KYC.",
      timestamp: getNowTimestamp(),
      links: [],
      whatsapp: false,
    },
  ]);
  const bodyRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [open, messages]);

  const toggleDrawer = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) setHasUnread(false);
      return next;
    });
  };

  const sendMessage = (text) => {
    const trimmed = String(text || "").trim();
    if (!trimmed) return;
    const now = getNowTimestamp();
    const reply = buildBotReply(trimmed, hubs);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: trimmed, timestamp: now },
      {
        id: `b-${Date.now() + 1}`,
        sender: "bot",
        text: reply.text,
        timestamp: now,
        links: reply.links || [],
        whatsapp: Boolean(reply.whatsapp),
      },
    ]);
    setInput("");
  };

  return (
    <>
      {open && (
        <aside
          className="mr-chat-drawer"
          aria-label="MotoRide Assistant"
          role="dialog"
        >
          <div className="mr-chat-head">
            <div className="mr-chat-head-left">
              <div className="mr-chat-avatar" aria-hidden="true">
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 8V4H8" />
                  <rect width="16" height="12" x="4" y="8" rx="2" />
                  <path d="M2 14h2" />
                  <path d="M20 14h2" />
                  <path d="M15 13v2" />
                  <path d="M9 13v2" />
                </svg>
              </div>
              <div>
                <div className="mr-chat-head-title">MotoRide Assistant</div>
                <div className="mr-chat-head-status">
                  <span className="mr-chat-status-dot" aria-hidden="true" />
                  <span>Online • Replies instantly</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="mr-chat-close"
              onClick={() => setOpen(false)}
              aria-label="Minimize support chat"
            >
              ×
            </button>
          </div>

          <div className="mr-chat-body" ref={bodyRef}>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`mr-chat-msg-row ${msg.sender === "user" ? "is-user" : "is-bot"}`}
              >
                <div className={`mr-chat-msg ${msg.sender === "user" ? "is-user" : "is-bot"}`}>
                  <div>{msg.text}</div>
                  {msg.sender === "bot" && ((msg.links && msg.links.length > 0) || msg.whatsapp) && (
                    <div className="mr-chat-msg-actions">
                      {(msg.links || []).map((item) => (
                        <Link
                          key={item.to + item.label}
                          to={item.to}
                          className="mr-chat-inline-link"
                          onClick={() => setOpen(false)}
                        >
                          {item.label} →
                        </Link>
                      ))}
                      {msg.whatsapp && (
                        <a
                          href={getWhatsAppUrl("Hi MotoRide, I need help with a bike rental.")}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mr-chat-inline-link"
                        >
                          Talk on WhatsApp ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>
                {msg.timestamp && <span className="mr-chat-time">{msg.timestamp}</span>}
              </div>
            ))}
          </div>

          <div className="mr-chat-quick-replies" aria-label="Quick help topics">
            {QUICK_REPLIES.map((topic) => (
              <button
                key={topic}
                type="button"
                className="mr-chat-chip"
                onClick={() => sendMessage(topic)}
              >
                {topic}
              </button>
            ))}
          </div>

          <form
            className="mr-chat-form"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage(input);
            }}
          >
            <input
              type="text"
              className="mr-chat-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about pricing, hubs, KYC..."
              aria-label="Ask MotoRide Assistant"
            />
            <button type="submit" className="mr-chat-send">
              Send
            </button>
          </form>

          <div className="mr-chat-foot-links">
            <Link to="/faqs" onClick={() => setOpen(false)}>
              Browse FAQs
            </Link>
            <Link to="/contact" onClick={() => setOpen(false)}>
              Contact Support
            </Link>
          </div>
        </aside>
      )}

      <button
        type="button"
        className="mr-chat-toggle"
        onClick={toggleDrawer}
        aria-expanded={open}
        aria-label={open ? "Close MotoRide Assistant" : "Open MotoRide Assistant"}
        title={open ? "Close MotoRide Assistant" : "MotoRide Assistant"}
      >
        {hasUnread && !open && <span className="mr-chat-unread-dot" aria-hidden="true" />}
        {open ? (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <path d="M8 10h.01" />
            <path d="M12 10h.01" />
            <path d="M16 10h.01" />
          </svg>
        )}
      </button>
    </>
  );
}
