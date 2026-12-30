import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { PageHeader } from "../components/ui";

// Plain-language draft. It must be reviewed by a qualified privacy and health-law adviser before public launch.
export default function Legal({ kind }: { kind: "privacy" | "terms" }) {
  const isPrivacy = kind === "privacy";
  return (
    <div className="min-h-screen bg-offwhite">
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 md:px-6">
        <Link to="/" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-teal-700 underline-offset-2 hover:underline">← Back to Terviq</Link>
        <PageHeader icon={<FileText size={24} aria-hidden="true" />} eyebrow="Draft for review" title={isPrivacy ? "Privacy notice" : "Terms of use"} subtitle="This draft is written in plain language. It has not yet been reviewed by a qualified adviser and must be before public launch." />
        {isPrivacy ? (
          <div className="space-y-5 text-navy-800">
            <section><h2 className="text-xl font-semibold">What we collect</h2><p className="mt-2">Your name, email and a password (stored only as a salted hash). Any health details, body map entries, care plan dates, appointments and reminders that you choose to add. Your location only when you press a location button, used to measure distance. Search choices such as the service you pick.</p></section>
            <section><h2 className="text-xl font-semibold">Why we use it</h2><p className="mt-2">To run your account, show care that fits your needs, prepare you for visits and send reminders you set. We do not use health details for advertising.</p></section>
            <section><h2 className="text-xl font-semibold">Sharing</h2><p className="mt-2">Health information leaves your control only when you approve a share or a referral, and you can revoke it. When you search nearby places, the search point is sent to the map data service you choose: OpenStreetMap by default, or Google Places if that option is turned on for this site.</p></section>
            <section><h2 className="text-xl font-semibold">Keeping and deleting</h2><p className="mt-2">You can delete your account in Settings. That removes your profile, care plan and records linked to it. Security logs record account events using account IDs, not your name, email or health details. Data export is not available yet.</p></section>
            <section><h2 className="text-xl font-semibold">Contact</h2><p className="mt-2">Privacy questions: [contact address to be added before launch].</p></section>
          </div>
        ) : (
          <div className="space-y-5 text-navy-800">
            <section><h2 className="text-xl font-semibold">Not medical advice</h2><p className="mt-2">Terviq helps you find, prepare for and follow care. It does not diagnose, treat or replace a clinician. Care guidance and schedules must be confirmed by a clinician or your local health authority.</p></section>
            <section><h2 className="text-xl font-semibold">Emergencies</h2><p className="mt-2">If someone is in danger, call your local emergency number first. Emergency numbers in the app must be confirmed locally before you rely on them.</p></section>
            <section><h2 className="text-xl font-semibold">Accuracy of places</h2><p className="mt-2">Facility, pharmacy and hospital details come from public map data and facility records. They can be wrong or out of date. Confirm opening hours, services and prices by phone.</p></section>
            <section><h2 className="text-xl font-semibold">Your account</h2><p className="mt-2">Keep your password private. You are responsible for activity on your account. You can delete your account at any time in Settings.</p></section>
            <section><h2 className="text-xl font-semibold">Changes</h2><p className="mt-2">We may update these terms. Material changes will be shown in the app before they apply.</p></section>
          </div>
        )}
      </div>
    </div>
  );
}
