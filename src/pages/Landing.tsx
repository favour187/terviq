import { Link } from "react-router-dom";
import { Badge, Button, Card } from "../components/ui";

const QUESTIONS = [
  "Where can I get the care I need?",
  "Can this facility actually support my needs?",
  "Can I communicate with the healthcare provider?",
  "Is the service affordable and accessible?",
  "What should I do before and after my visit?",
];

const FEATURES = [
  { t: "Say it your way", d: "A picture board, a body map, text-to-speech and speech-to-text, with a structured summary for the clinic." },
  { t: "Find by service", d: "Search by the care you need, not just a hospital name. Filter by wheelchair access, sign language and distance." },
  { t: "Transparent matching", d: "Every match shows a score and why. A missing essential requirement caps the score, so it can't be hidden." },
  { t: "Honest affordability", d: "Verified prices are labelled as verified. Unknown costs stay unknown until a facility confirms them." },
  { t: "You control your data", d: "Your passport and summaries are shared only with your consent. You can withdraw access or expire share links." },
  { t: "Care follow-through", d: "Referrals, appointments, reminders and feedback in one journey timeline, including for caregivers you approve." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-offwhite">
      <header className="gradient-hero text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 md:px-6">
          <span className="inline-flex items-center gap-2 text-xl font-bold">
            <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#2DD4BF" /><path d="M14 20h36v6H36v22h-8V26H14z" fill="#0B1F3A" /></svg>
            Terviq
          </span>
          <nav aria-label="Top" className="flex items-center gap-2">
            <Link to="/demo" className="rounded-xl px-4 py-2 text-sm font-semibold text-white/90 hover:bg-white/10">Guided demo</Link>
            <Link to="/login" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-teal-50">Sign in</Link>
          </nav>
        </div>
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-20 pt-12 md:grid-cols-2 md:px-6 md:pt-20">
          <div>
            <Badge tone="ai">✦ AI-assisted, never a diagnosis</Badge>
            <h1 className="mt-5 text-4xl font-bold leading-tight md:text-5xl">Healthcare access that works for everyone.</h1>
            <p className="mt-5 text-lg text-white/85">
              Terviq connects patients, caregivers and healthcare providers across language, disability, cost and navigation barriers. Starting in Abuja, Nigeria.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/demo"><Button className="bg-turq text-navy-800 hover:bg-teal-300">Start the 5-minute demo</Button></Link>
              <Link to="/login"><Button variant="outline" className="border-white text-white hover:bg-white/10 bg-transparent">Sign in</Button></Link>
            </div>
            <p className="mt-6 text-sm text-white/75">Demo people are synthetic. Facilities are real OpenStreetMap records. Prices appear only once confirmed.</p>
          </div>
          <Card className="self-start border-white/10 bg-white/95">
            <h2 className="text-lg font-semibold text-navy-800">The five questions Terviq answers</h2>
            <ol className="mt-4 space-y-3">
              {QUESTIONS.map((q, i) => (
                <li key={q} className="flex gap-3">
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-teal-600 font-bold text-white" aria-hidden="true">{i + 1}</span>
                  <span className="pt-1 text-navy-800">{q}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-3xl font-bold text-navy-800">Built around the barriers people actually face</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.t}>
              <h3 className="text-lg font-semibold text-navy-800">{f.t}</h3>
              <p className="mt-2 text-slate-700">{f.d}</p>
            </Card>
          ))}
        </div>
        <Card className="mt-12 bg-navy-800 text-white">
          <h2 className="text-2xl font-bold">For healthcare teams</h2>
          <p className="mt-2 max-w-3xl text-white/85">
            Providers receive a structured handover only while the patient's consent is active, can update appointments and referrals, and facilities keep their own accessibility and price information up to date. The equity dashboard shows service gaps and access barriers using clearly labelled demonstration data.
          </p>
        </Card>
      </main>
      <footer className="border-t border-navy-100 bg-white py-6 text-center text-sm text-slate-700">
        Terviq does not diagnose or prescribe. Facility data © OpenStreetMap contributors (ODbL). HackTheCure 2026.
      </footer>
    </div>
  );
}
