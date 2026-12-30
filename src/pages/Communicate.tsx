import { useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { PICTURE_BOARD, SERVICES, BODY_REGIONS } from "../../shared/catalog";
import { PHRASES, LANG_OPTIONS, phraseFor } from "../../shared/phrasebank";
import type { CommunicationSummary, Facility } from "../lib/types";
import { Alert, AiLabel, Badge, Button, Check, Field, PageHeader, Select, Textarea, Card } from "../components/ui";
import BodyAreas, { type BodyArea } from "../components/BodyAreas";
import { canListen, canSpeak, listen, speak } from "../lib/speech";
import { usePatient } from "../components/PatientPicker";
import { SummaryView } from "./SharedSummary";
import { usePrefs } from "../lib/prefs";

type Tab = "board" | "body" | "words" | "summary";
const TABS: { id: Tab; label: string }[] = [
  { id: "board", label: "1. Picture board" },
  { id: "body", label: "2. Body map" },
  { id: "words", label: "3. Your words" },
  { id: "summary", label: "4. Summary & sharing" },
];

interface Saved { id: string; summary: CommunicationSummary & { aiNarrative?: string; aiLabel?: string; generatedBy: string }; }

export default function Communicate() {
  const { user } = useAuth();
  const { prefs } = usePrefs();
  const { patient, picker, patientId, ready } = usePatient("communication");
  const [tab, setTab] = useState<Tab>("board");
  const [board, setBoard] = useState<string[]>([]);
  const [body, setBody] = useState<BodyArea[]>([]);
  const [words, setWords] = useState("");
  const [reason, setReason] = useState("");
  const [serviceCode, setServiceCode] = useState("primary_care");
  const [lang, setLang] = useState<string>("en");
  const [listening, setListening] = useState(false);
  const [stop, setStop] = useState<(() => void) | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [facilityId, setFacilityId] = useState("");
  const [consent, setConsent] = useState(false);
  const [scope, setScope] = useState({ summary: true, communication: true, accessibility: true });
  const [handoverMsg, setHandoverMsg] = useState<string | null>(null);
  const [shareHours, setShareHours] = useState(24);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const canHandover = user?.role === "patient";

  useEffect(() => {
    api<{ results: { facility: Facility }[] }>(`/api/facilities?service=${serviceCode}`)
      .then((r) => { setFacilities(r.results.map((x) => x.facility)); setFacilityId((cur) => (r.results.some((x) => x.facility.id === cur) ? cur : r.results[0]?.facility.id ?? "")); })
      .catch(() => setFacilities([]));
  }, [serviceCode]);

  function toggleTile(id: string) {
    setBoard((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]));
  }
  const sentence = board.map((id) => phraseFor(id, PICTURE_BOARD.find((t) => t.id === id)?.phrase ?? "", lang)).join(" ");
  const speakAll = () => { if (!speak(sentence || "No picture selected yet.", prefs.speechRate)) setErr("Text to speech is not supported in this browser. Show the screen to staff instead."); };

  function dictate() {
    if (listening && stop) { stop(); setListening(false); return; }
    const s = listen((t) => setWords((w) => (w ? `${w} ${t}` : t)), () => setListening(false));
    if (!s) { setErr("Speech input is not supported in this browser. Type your words instead."); return; }
    setStop(() => s);
    setListening(true);
  }

  async function generate() {
    setErr(null);
    setBusy(true);
    try {
      const r = await api<{ id: string; summary: Saved["summary"] }>("/api/summaries", {
        body: { patientId: patientId ?? undefined, board, bodyAreas: body, freeText: words, reasonForVisit: reason, serviceCode },
      });
      setSaved({ id: r.id, summary: r.summary });
      setTab("summary");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Could not create the summary.");
    } finally {
      setBusy(false);
    }
  }

  async function sendHandover() {
    setHandoverMsg(null);
    if (!saved) return;
    if (!consent) return setHandoverMsg("Tick the consent box first. Nothing is shared without it.");
    if (!facilityId) return setHandoverMsg("Choose a facility that offers this service.");
    try {
      await api("/api/handover", {
        body: { summaryId: saved.id, facilityId, serviceCode, consentConfirmed: true, scope: Object.entries(scope).filter(([, v]) => v).map(([k]) => k) },
      });
      setHandoverMsg("Handover sent with your consent. The facility sees it while your consent is active. You can withdraw consent in Passport.");
    } catch (e) {
      setHandoverMsg(e instanceof ApiError ? e.message : "Could not send.");
    }
  }

  async function createShare() {
    if (!saved) return;
    if (!consent) return setHandoverMsg("Tick the consent box first.");
    try {
      const r = await api<{ token: string; expiresAt: string }>("/api/share", { body: { summaryId: saved.id, hours: shareHours, consentConfirmed: true } });
      setShareLink(`${window.location.origin}/share/${r.token}`);
    } catch (e) {
      setHandoverMsg(e instanceof ApiError ? e.message : "Could not create link.");
    }
  }

  return (
    <>
      <PageHeader icon={<MessageSquare size={24} aria-hidden="true" />} eyebrow="Smart communication" title="Tell us what's happening" subtitle="Use the picture board, body map and your own words. Terviq turns them into a clear summary for the clinic. It does not diagnose." />
      {picker && <div className="mb-4">{picker}</div>}
      {ready && (user?.role === "caregiver" && !patient) && <Alert tone="warn">You have no active patient links yet. Ask the patient to approve you.</Alert>}
      <div role="tablist" aria-label="Communication steps" className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} id={`tab-${t.id}`} onClick={() => setTab(t.id)}
            className={`min-h-[48px] whitespace-nowrap rounded-xl px-4 font-semibold ${tab === t.id ? "bg-navy-800 text-white" : "border-2 border-navy-100 bg-white text-navy-800 hover:border-teal-300"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {err && <div className="mb-4"><Alert tone="error">{err}</Alert></div>}

      {tab === "board" && (
        <section role="tabpanel" id="panel-board" aria-labelledby="tab-board" className="space-y-6">
          <Card title="Picture board">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <Field id="lang" label="Phrase language">
                <Select id="lang" value={lang} onChange={(e) => setLang(e.target.value)} className="min-w-[220px]">
                  {LANG_OPTIONS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
                </Select>
              </Field>
              <Button onClick={speakAll} variant="secondary" disabled={!canSpeak()}>Speak selected</Button>
              <Button variant="ghost" onClick={() => setBoard([])} disabled={!board.length}>Clear</Button>
            </div>
            {lang !== "en" && <p className="mb-4 text-sm text-amber-900">Draft translation. Native-speaker review is needed before real use.</p>}
            {(["feel", "need", "help"] as const).map((g) => (
              <div key={g} className="mb-5">
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-700">{g === "feel" ? "How I feel" : g === "need" ? "What I need" : "Help and answers"}</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {PICTURE_BOARD.filter((t) => t.group === g).map((t) => {
                    const on = board.includes(t.id);
                    return (
                      <button key={t.id} aria-pressed={on} onClick={() => toggleTile(t.id)}
                        className={`flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-xl2 border-2 p-3 text-center transition-all duration-200 ${on ? "border-teal-600 bg-teal-50 shadow-card" : "border-navy-100 bg-white hover:border-teal-300"}`}>
                        <span className="text-4xl" aria-hidden="true">{t.emoji}</span>
                        <span className="font-semibold text-navy-800">{t.label}</span>
                        {on && <span className="text-xs font-semibold text-teal-800">Selected</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="rounded-xl bg-navy-50 p-4" aria-live="polite">
              <p className="text-sm font-semibold text-navy-800">Your message</p>
              <p className="text-lg text-navy-800">{sentence || "Tap pictures to build a message."}</p>
              {board.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {board.map((id) => (
                    <li key={id}><button className="min-h-[40px] rounded-lg bg-white px-3 text-sm font-semibold text-navy-800 hover:bg-teal-50" onClick={() => speak(phraseFor(id, PHRASES.en[id] ?? "", lang) || id, prefs.speechRate)} aria-label={`Speak: ${PICTURE_BOARD.find((t) => t.id === id)?.label}`}>🔊 {PICTURE_BOARD.find((t) => t.id === id)?.label}</button></li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-5 flex justify-end"><Button onClick={() => setTab("body")}>Next: body map</Button></div>
          </Card>
        </section>
      )}

      {tab === "body" && (
        <section role="tabpanel" id="panel-body" aria-labelledby="tab-body">
          <Card title="Where do you feel it?">
            <BodyAreas value={body} onChange={setBody} />
            <div className="mt-5 flex justify-between gap-3"><Button variant="ghost" onClick={() => setTab("board")}>Back</Button><Button onClick={() => setTab("words")}>Next: your words</Button></div>
          </Card>
        </section>
      )}

      {tab === "words" && (
        <section role="tabpanel" id="panel-words" aria-labelledby="tab-words">
          <Card title="Your words">
            <div className="space-y-4">
              <Field id="words" label="Describe what is happening (optional)" hint="Type, or use your voice. Terviq keeps your words exactly as written.">
                <Textarea id="words" maxLength={1000} value={words} onChange={(e) => setWords(e.target.value)} className="min-h-[160px]" />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={dictate} disabled={!canListen()} aria-pressed={listening}>{listening ? "Stop listening" : "Speak to type"}</Button>
                <Button variant="outline" onClick={() => speak(words || "Nothing written yet.", prefs.speechRate)} disabled={!canSpeak()}>Read back</Button>
                <Button variant="ghost" onClick={() => setWords("")} disabled={!words}>Clear</Button>
              </div>
              {!canListen() && <p className="text-sm text-slate-700">Voice input is not available in this browser. Typing works everywhere.</p>}
              <Field id="reason" label="Reason for the visit (optional)" hint="In your own words. Up to 300 characters.">
                <Input2 id="reason" value={reason} onChange={setReason} />
              </Field>
              <Field id="service" label="What kind of care do you need?">
                <Select id="service" value={serviceCode} onChange={(e) => setServiceCode(e.target.value)}>
                  {SERVICES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                </Select>
              </Field>
            </div>
            <div className="mt-5 flex flex-wrap justify-between gap-3">
              <Button variant="ghost" onClick={() => setTab("body")}>Back</Button>
              <Button onClick={generate} disabled={busy}>{busy ? "Creating summary…" : "Create my summary"}</Button>
            </div>
          </Card>
        </section>
      )}

      {tab === "summary" && (
        <section role="tabpanel" id="panel-summary" aria-labelledby="tab-summary" className="space-y-6">
          {!saved ? (
            <Card title="No summary yet"><p>Complete the earlier steps, then create your summary.</p><Button className="mt-4" onClick={() => setTab("words")}>Go to your words</Button></Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone={saved.summary.generatedBy === "ai-assisted" ? "ai" : "neutral"}>{saved.summary.generatedBy === "ai-assisted" ? "AI-assisted rewording" : "Structured from selections (no AI)"}</Badge>
                <Button variant="secondary" onClick={() => speak(`${saved.summary.reasonForVisit}. ${saved.summary.concerns.join(". ")}`, prefs.speechRate)} disabled={!canSpeak()}>Read summary aloud</Button>
              </div>
              {saved.summary.generatedBy === "ai-assisted" && saved.summary.aiNarrative && (
                <Card title="Plain-language summary"><AiLabel>AI-assisted rewording of the facts below. Check it against the structured fields.</AiLabel><p className="mt-3 text-lg">{saved.summary.aiNarrative}</p></Card>
              )}
              <SummaryView s={saved.summary} />

              {canHandover && (
                <Card title="Send to a facility (you decide)">
                  <div className="space-y-4">
                    <Field id="fac" label="Facility offering this service">
                      <Select id="fac" value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
                        {facilities.length === 0 && <option value="">No facility listed for this service</option>}
                        {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </Select>
                    </Field>
                    <fieldset className="space-y-2">
                      <legend className="mb-2 font-semibold text-navy-800">What the facility may see</legend>
                      <Check id="sc-sum" label="Summary (required)" checked={scope.summary} onChange={() => setScope((s) => ({ ...s, summary: true }))} hint="Always included in a handover." />
                      <Check id="sc-com" label="Communication preferences" checked={scope.communication} onChange={(v) => setScope((s) => ({ ...s, communication: v }))} />
                      <Check id="sc-acc" label="Accessibility needs" checked={scope.accessibility} onChange={(v) => setScope((s) => ({ ...s, accessibility: v }))} />
                    </fieldset>
                    <Check id="consent" label="I agree to share this with the facility" hint="You can withdraw consent in Passport at any time. Emergency contacts are never included." checked={consent} onChange={setConsent} />
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={sendHandover} disabled={!facilityId}>Send handover</Button>
                      <Select aria-label="Share link lifetime" value={shareHours} onChange={(e) => setShareHours(Number(e.target.value))} className="w-auto min-h-[48px]">
                        <option value={1}>Link for 1 hour</option><option value={24}>Link for 24 hours</option><option value={168}>Link for 7 days</option>
                      </Select>
                      <Button variant="outline" onClick={createShare}>Create share link</Button>
                    </div>
                    {shareLink && (
                      <div className="rounded-xl bg-teal-50 p-4">
                        <p className="font-semibold text-navy-800">Share link (shown once):</p>
                        <p className="break-all font-mono text-sm">{shareLink}</p>
                        <Button variant="ghost" className="mt-2" onClick={() => navigator.clipboard?.writeText(shareLink)}>Copy link</Button>
                      </div>
                    )}
                    {handoverMsg && <Alert tone={handoverMsg.startsWith("Handover sent") ? "ok" : "warn"}>{handoverMsg}</Alert>}
                  </div>
                </Card>
              )}
              {!canHandover && <Alert tone="info">As a caregiver you can create summaries with the patient. The patient decides what is sent to a facility.</Alert>}
            </>
          )}
        </section>
      )}
    </>
  );
}

function Input2({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return <input id={id} value={value} maxLength={300} onChange={(e) => onChange(e.target.value)} className="min-h-[48px] w-full rounded-xl border-2 border-navy-100 bg-white px-4 py-2.5 text-base focus:border-teal-600 focus:outline-none" />;
}
