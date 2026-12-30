import { Link } from "react-router-dom";
import { Button } from "../components/ui";

const STEPS = [
  { t: "Tell us what you need", d: "Pick a service, or say it with pictures, a body map or your own words." },
  { t: "See the places that fit", d: "Facilities are ranked by how well they meet your needs, with the reasons shown." },
  { t: "Arrive prepared", d: "Your summary, questions and checklist are ready before you walk in." },
];

const FEATURES = [
  { t: "Speak in your own way", d: "Picture board, body map, text-to-speech and speech-to-text. The clinic gets a clear summary." },
  { t: "Wheelchair, sign language, language", d: "Filter by what you need. Unknown is shown as unknown, never as no." },
  { t: "Prices you can trust", d: "Verified prices are marked. Anything unconfirmed stays marked as unconfirmed." },
  { t: "Your information, your say", d: "Nothing reaches a clinic without your yes. Withdraw it at any time." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-offwhite">
      <header className="gradient-hero text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 md:px-6">
          <span className="inline-flex items-center gap-2 text-xl font-bold">
            <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#2A9D8F" /><path d="M14 20h36v6H36v22h-8V26H14z" fill="#102A43" /></svg>
            Terviq
          </span>
          <nav aria-label="Top" className="flex items-center gap-2">
            <Link to="/demo" className="rounded-xl px-4 py-2 text-sm font-semibold text-white/90 hover:bg-white/10">Guided demo</Link>
            <Link to="/login" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-navy-800 hover:bg-teal-50">Sign in</Link>
          </nav>
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-10 md:grid-cols-2 md:px-6 md:pt-16">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-teal-300">Healthcare access, in any country</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight md:text-5xl">Find care that fits you.</h1>
            <p className="mt-5 text-lg text-white/85">
              Terviq helps you find a clinic that can meet your needs, tell your story in your own way, and get there ready.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup"><Button className="bg-turq text-navy-800 hover:bg-teal-300">Create a free account</Button></Link>
              <Link to="/login" className="inline-flex items-center rounded-xl border-2 border-white px-5 py-2.5 font-semibold text-white hover:bg-white/10">Sign in</Link>
            </div>
          </div>
          <img
            src="/img/hero-clinic.jpg"
            alt="A nurse in blue scrubs smiles as she talks with a woman in a wheelchair in a bright clinic waiting area."
            className="w-full rounded-3xl object-cover shadow-2xl ring-1 ring-white/10"
            width={1400}
            height={1400}
          />
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-16 md:px-6" aria-labelledby="steps-title">
          <h2 id="steps-title" className="text-3xl font-bold text-navy-800">How it works</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.t} className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-lg font-bold text-white" aria-hidden="true">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold text-navy-800">{s.t}</h3>
                <p className="mt-2 text-slate-700">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-white py-16" aria-labelledby="features-title">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 md:grid-cols-2 md:px-6">
            <img
              src="/img/picture-board.jpg"
              alt="Two hands point at a picture board with simple icons for feelings, symptoms and needs."
              className="w-full rounded-3xl object-cover"
              width={900}
              height={900}
              loading="lazy"
            />
            <div>
              <h2 id="features-title" className="text-3xl font-bold text-navy-800">Built around how people really communicate</h2>
              <ul className="mt-8 space-y-6">
                {FEATURES.map((f) => (
                  <li key={f.t} className="border-l-4 border-turq pl-5">
                    <h3 className="text-lg font-semibold text-navy-800">{f.t}</h3>
                    <p className="mt-1 text-slate-700">{f.d}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 md:px-6" aria-labelledby="where-title">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <h2 id="where-title" className="text-3xl font-bold text-navy-800">Search any place</h2>
              <p className="mt-4 text-slate-700">
                Type a town or landmark in any country, or use your location. Terviq searches free OpenStreetMap data around it. Where a country has a curated neighbourhood list, such as Abuja or Accra, you can choose from it too.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/signup"><Button>Create a free account</Button></Link>
                <Link to="/login" className="inline-flex min-h-[48px] items-center rounded-xl border-2 border-navy-800 px-5 font-semibold text-navy-800 hover:bg-navy-50">Sign in</Link>
              </div>
              <figure className="mt-8 overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-card">
                <img src="/img/hero-diverse-care.jpg" alt="In a community clinic, a Nigerian woman in a patterned headwrap reads a form with a nurse, while an older Kenyan man with a cane waits, and a South Asian mother holds her toddler." className="h-auto w-full object-cover" width={1568} height={1176} loading="lazy" />
              </figure>
            </div>
            <figure className="mb-5 overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-card">
              <img src="/img/countries-access.jpg" alt="A city street in daylight with people of different ages walking, and a wheelchair user crossing a ramp." className="h-52 w-full object-cover" width={1280} height={720} loading="lazy" />
            </figure>
            <p className="mb-3 text-sm font-semibold text-navy-800">Examples. Search works in any country.</p>
            <ul aria-label="Countries where you can search" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ["NG", "Nigeria", "Abuja, curated list"],
                ["GH", "Ghana", "Accra, curated list"],
                ["KE", "Kenya", "Live search"],
                ["ZA", "South Africa", "Live search"],
                ["IN", "India", "Live search"],
                ["GB", "United Kingdom", "Live search"],
              ].map(([code, name, note]) => (
                <li key={code} className="rounded-2xl border border-navy-100 bg-white p-4 shadow-card">
                  <span className="block text-xs font-bold tracking-wider text-teal-700">{code}</span>
                  <span className="mt-1 block font-semibold text-navy-800">{name}</span>
                  <span className="mt-1 block text-sm text-slate-700">{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-navy-100 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-sm text-slate-700 md:flex-row md:justify-between md:px-6">
          <p>Terviq does not diagnose or prescribe.</p>
          <p>Facility data © <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, ODbL.</p>
        </div>
      </footer>
    </div>
  );
}
