import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth, ROLE_HOME } from "./lib/auth";
import type { Role } from "./lib/types";
import Layout from "./components/Layout";
import { Spinner } from "./components/ui";
import Landing from "./pages/Landing";
import CareGuide from "./pages/CareGuide";
import BodyMapPage from "./pages/BodyMapPage";
import MaternalChild from "./pages/MaternalChild";
import Prevention from "./pages/Prevention";
import CarePlans from "./pages/CarePlans";
import Settings from "./pages/Settings";
import SignUp from "./pages/SignUp";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import VerifyEmail from "./pages/VerifyEmail";
import Legal from "./pages/Legal";
import Login from "./pages/Login";
import Demo from "./pages/Demo";
import SharedSummary from "./pages/SharedSummary";
import Home from "./pages/Home";
import Discover from "./pages/Discover";
import FacilityProfile from "./pages/FacilityProfile";
import Communicate from "./pages/Communicate";
import Passport from "./pages/Passport";
import Prepare from "./pages/Prepare";
import Journey from "./pages/Journey";
import Caregiver from "./pages/Caregiver";
import ProviderDashboard from "./pages/ProviderDashboard";
import FacilityAdmin from "./pages/FacilityAdmin";
import Equity from "./pages/Equity";
import AdminPage from "./pages/AdminPage";
import NotFound from "./pages/NotFound";

function Protected({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Spinner label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/privacy" element={<Legal kind="privacy" />} />
      <Route path="/terms" element={<Legal kind="terms" />} />
      <Route path="/demo" element={<Demo />} />
      <Route path="/share/:token" element={<SharedSummary />} />
      <Route element={<Layout />}>
        <Route path="/app" element={<Protected roles={["patient"]}><Home /></Protected>} />
        <Route path="/app/discover" element={<Protected roles={["patient", "caregiver"]}><Discover /></Protected>} />
        <Route path="/app/facilities/:id" element={<Protected><FacilityProfile /></Protected>} />
        <Route path="/app/communicate" element={<Protected roles={["patient", "caregiver"]}><Communicate /></Protected>} />
        <Route path="/app/passport" element={<Protected roles={["patient"]}><Passport /></Protected>} />
        <Route path="/app/guide" element={<Protected roles={["patient", "caregiver"]}><CareGuide /></Protected>} />
        <Route path="/app/body" element={<Protected roles={["patient", "caregiver"]}><BodyMapPage /></Protected>} />
        <Route path="/app/maternal" element={<Protected roles={["patient", "caregiver"]}><MaternalChild /></Protected>} />
        <Route path="/app/prevention" element={<Protected roles={["patient", "caregiver"]}><Prevention /></Protected>} />
        <Route path="/app/care-plans" element={<Protected roles={["patient", "caregiver"]}><CarePlans /></Protected>} />
        <Route path="/app/settings" element={<Protected roles={["patient", "caregiver"]}><Settings /></Protected>} />
        <Route path="/app/prepare" element={<Protected roles={["patient", "caregiver"]}><Prepare /></Protected>} />
        <Route path="/app/journey" element={<Protected roles={["patient", "caregiver"]}><Journey /></Protected>} />
        <Route path="/app/caregiver" element={<Protected roles={["caregiver", "patient"]}><Caregiver /></Protected>} />
        <Route path="/app/provider" element={<Protected roles={["provider", "facility_admin"]}><ProviderDashboard /></Protected>} />
        <Route path="/app/facility" element={<Protected roles={["facility_admin"]}><FacilityAdmin /></Protected>} />
        <Route path="/app/equity" element={<Protected roles={["platform_admin", "facility_admin", "provider"]}><Equity /></Protected>} />
        <Route path="/app/admin" element={<Protected roles={["platform_admin"]}><AdminPage /></Protected>} />
        <Route path="/app/*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
