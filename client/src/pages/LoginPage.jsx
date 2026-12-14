import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API } from "../config";
import "./LoginPage.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({ label, ...props }) {
  return (
    <label className="lg-field">
      <span>{label}</span>
      <input {...props} required />
    </label>
  );
}

// Moving waves that bend towards the mouse
function Waves() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: -999, y: -999 };
    let t = 0;
    let frame;

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      for (let n = 0; n * 36 < h + 36; n++) {
        let px = 0;
        let py = n * 36;
        for (let x = 0; x <= w + 20; x += 20) {
          const near = Math.max(0, 1 - Math.hypot(x - mouse.x, n * 36 - mouse.y) / 130);
          const y = n * 36 + Math.sin(x * 0.012 + t * 0.02 + n * 0.5) * 14 - near * 30;
          if (x) {
            ctx.strokeStyle = `rgba(139, 109, 255, ${0.18 + near * 0.6})`;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          px = x;
          py = y;
        }
      }
    };

    const loop = () => {
      if (!still) t++;
      draw();
      frame = requestAnimationFrame(loop);
    };
    const move = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };

    window.addEventListener("pointermove", move);
    loop();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return <canvas ref={ref} className="lg-bg" aria-hidden="true" />;
}

const TITLES = {
  login:    ["Welcome back", "Sign in to your chat"],
  register: ["Create Account", "Join the chat"],
  forgot:   ["Forgot Password", "We'll email you a 6-digit OTP"],
  reset:    ["Reset Password", "Enter the OTP and a new password"],
};

export default function LoginPage() {
  // mode: "login" | "register" | "forgot" | "reset"
  const [mode, setMode]               = useState("login");
  const [username, setUsername]       = useState("");
  const [email, setEmail]             = useState("");
  const [password, setPassword]       = useState("");
  const [otp, setOtp]                 = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError]             = useState("");
  const [info, setInfo]               = useState("");
  const [loading, setLoading]         = useState(false);
  const navigate = useNavigate();

  const switchMode = (m) => { setMode(m); setError(""); setInfo(""); };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    // ----- client side checks -----
    if (mode === "register") {
      if (!EMAIL_RE.test(email)) { setError("Enter a valid email address"); return; }
      if (password.length < 8)   { setError("Password must be at least 8 characters"); return; }
    }
    if (mode === "forgot" && !EMAIL_RE.test(email)) { setError("Enter a valid email address"); return; }
    if (mode === "reset" && newPassword.length < 8) { setError("Password must be at least 8 characters"); return; }

    setLoading(true);
    try {
      if (mode === "forgot") {
        await axios.post(`${API}/api/auth/forgot-password`, { email });
        setMode("reset");
        setInfo("If this email is registered, an OTP has been sent (valid 10 min).");
        return;
      }

      if (mode === "reset") {
        const { data } = await axios.post(`${API}/api/auth/reset-password`, { email, otp, newPassword });
        setMode("login");
        setPassword(""); setOtp(""); setNewPassword("");
        setInfo(data.message || "Password reset successful. Please login.");
        return;
      }

      const body = mode === "register" ? { username, email, password } : { username, password };
      const { data } = await axios.post(`${API}/api/auth/${mode}`, body);
      localStorage.setItem("token", data.token);
      localStorage.setItem("username", data.username);
      navigate("/chat");
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const [title, sub] = TITLES[mode];
  const btnText = { login: "Login", register: "Register", forgot: "Send OTP", reset: "Reset Password" }[mode];

  return (
    <div className="lg-page">
      <Waves />

      <div className="lg-wrap">
        <div className="lg-hero">
          <h1>Chat that feels instant.</h1>
          <p>Messages, images, voice notes and an AI assistant.</p>
        </div>

        <div className="lg-card">
          <h2>{title}</h2>
          <p className="lg-sub">{sub}</p>

          <form onSubmit={submit}>
            {(mode === "login" || mode === "register") && (
              <Field label="Username" placeholder="your username" autoComplete="username" value={username}
                onChange={e => setUsername(e.target.value)} />
            )}

            {(mode === "register" || mode === "forgot" || mode === "reset") && (
              <Field label="Email" type="email" placeholder="you@gmail.com" autoComplete="email" value={email}
                onChange={e => setEmail(e.target.value)} readOnly={mode === "reset"} />
            )}

            {(mode === "login" || mode === "register") && (
              <Field label="Password" type="password" placeholder="••••••••" value={password}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                onChange={e => setPassword(e.target.value)} />
            )}

            {mode === "reset" && (
              <>
                <Field label="OTP" inputMode="numeric" maxLength={6} placeholder="6-digit OTP" value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, ""))} />
                <Field label="New Password" type="password" placeholder="min 8 characters" value={newPassword}
                  autoComplete="new-password" onChange={e => setNewPassword(e.target.value)} />
              </>
            )}

            {error && <p className="lg-error" role="alert">{error}</p>}
            {info  && <p className="lg-info" role="status">{info}</p>}

            <button type="submit" className="lg-submit" disabled={loading}>
              {loading ? "Please wait…" : btnText}
            </button>
          </form>

          <div className="lg-links">
            {mode === "login" && (
              <button type="button" onClick={() => switchMode("forgot")}>Forgot password?</button>
            )}
            {(mode === "login" || mode === "register") ? (
              <button type="button" onClick={() => switchMode(mode === "login" ? "register" : "login")}>
                {mode === "register" ? "Already have an account? Login" : "Create account"}
              </button>
            ) : (
              <button type="button" onClick={() => switchMode("login")}>Back to login</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}