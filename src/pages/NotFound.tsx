import { Link } from "react-router-dom";
import { Card } from "../components/ui";
export default function NotFound() {
  return (
    <Card title="Page not found" className="mx-auto max-w-lg text-center">
      <p className="text-slate-700">We could not find that page.</p>
      <Link to="/" className="mt-4 inline-block font-semibold text-teal-700 underline">Go to Terviq home</Link>
    </Card>
  );
}
