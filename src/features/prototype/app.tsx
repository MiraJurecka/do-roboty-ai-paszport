import { useEffect } from "react";
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router";
import posthog from "posthog-js";
import { PrototypeProvider } from "./store";
import { Shell, NotFound } from "./shell";
import HomePage from "./home";
import MethodologyPage from "./methodology";
import { JobsPage, JobPage, CompanyPage } from "./marketplace";
import {
  PersonPicker,
  RequireRole,
  WorkspaceHome,
  ProfilePage,
  SavedPage,
  ApplyPage,
  ApplicationsPage,
  ApplicationDetail,
} from "./workspace";
import { EmployerJobs, EmployerJobEditor, CompanyEditor } from "./employer";
import { SettingsPage, PrivacyPage } from "./settings";
import { CasePage } from "./case";
import { CandidatePassport, RecruiterPassport, PassportAdmin } from "./passport";
import {
  AbExperimentSimulatorPage,
  ApplicationPassportPage,
  RoleCandidatesComparisonPage,
} from "./ab-simulation";
import { isPublicAnalyticsEnvironment } from "@/lib/analytics";
function AppRoutes() {
  const location = useLocation();

  useEffect(() => {
    const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
    if (!posthogToken || !isPublicAnalyticsEnvironment()) return;

    const screenCategories: Record<string, string> = {
      "/": "home",
      "/oferty": "jobs",
      "/metodologia": "methodology",
      "/polityka-prywatnosci": "privacy",
      "/auth": "person_picker",
      "/app": "workspace",
      "/app/profil": "candidate_profile",
      "/app/zapisane": "saved_jobs",
      "/app/aplikacje": "candidate_applications",
      "/app/oferty": "employer_jobs",
      "/app/organizacja": "employer_company",
      "/app/kandydaci": "employer_applications",
      "/app/case": "case",
      "/app/settings": "settings",
      "/app/paszport": "candidate_passport",
      "/app/porownanie": "recruiter_passport",
      "/app/wyniki-paszportu": "passport_results",
    };
    const firstPart = `/${location.pathname.split("/").filter(Boolean)[0] ?? ""}`;
    let category = screenCategories[location.pathname];
    if (!category && location.pathname.startsWith("/oferty/")) category = "job_detail";
    if (!category && location.pathname.startsWith("/firmy/")) category = "company_detail";
    if (!category && location.pathname.startsWith("/aplikuj/")) category = "application";
    if (!category && location.pathname.startsWith("/app/aplikacje/")) category = "application_detail";
    if (!category && location.pathname.startsWith("/app/oferty/")) category = "employer_job_editor";
    if (!category && location.pathname.startsWith("/app/kandydaci/")) category = "employer_application_detail";
    if (!category) category = screenCategories[firstPart] ?? "other";

    posthog.capture("screen_viewed", {
      screen_category: category,
      public_host: window.location.hostname,
      app_environment: "public",
    });
  }, [location.pathname]);

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<HomePage />} />
        <Route path="oferty" element={<JobsPage />} />
        <Route path="oferty/:slug" element={<JobPage />} />
        <Route path="firmy/:slug" element={<CompanyPage />} />
        <Route path="metodologia" element={<MethodologyPage />} />
        <Route path="polityka-prywatnosci" element={<PrivacyPage />} />
        <Route path="auth/:mode" element={<PersonPicker />} />
        <Route
          path="aplikuj/:slug"
          element={
            <RequireRole role="candidate">
              <ApplyPage />
            </RequireRole>
          }
        />
        <Route
          path="app"
          element={
            <RequireRole>
              <WorkspaceHome />
            </RequireRole>
          }
        />
        <Route path="app/onboarding" element={<Navigate to="/app/profil" replace />} />
        <Route
          path="app/profil"
          element={
            <RequireRole role="candidate">
              <ProfilePage />
            </RequireRole>
          }
        />
        <Route
          path="app/profil/podglad"
          element={
            <RequireRole role="candidate">
              <ProfilePage preview />
            </RequireRole>
          }
        />
        <Route
          path="app/zapisane"
          element={
            <RequireRole role="candidate">
              <SavedPage />
            </RequireRole>
          }
        />
        <Route
          path="app/aplikacje"
          element={
            <RequireRole role="candidate">
              <ApplicationsPage />
            </RequireRole>
          }
        />
        <Route
          path="app/aplikacje/:id"
          element={
            <RequireRole role="candidate">
              <ApplicationDetail />
            </RequireRole>
          }
        />
        <Route
          path="app/aplikacje/:id/wyslano"
          element={
            <RequireRole role="candidate">
              <ApplicationDetail />
            </RequireRole>
          }
        />
        <Route
          path="app/oferty"
          element={
            <RequireRole role="employer">
              <EmployerJobs />
            </RequireRole>
          }
        />
        <Route
          path="app/oferty/:id"
          element={
            <RequireRole role="employer">
              <EmployerJobEditor />
            </RequireRole>
          }
        />
        <Route
          path="app/organizacja"
          element={
            <RequireRole role="employer">
              <CompanyEditor />
            </RequireRole>
          }
        />
        <Route
          path="app/kandydaci"
          element={
            <RequireRole role="employer">
              <ApplicationsPage employer />
            </RequireRole>
          }
        />
        <Route
          path="app/kandydaci/:id"
          element={
            <RequireRole role="employer">
              <ApplicationDetail employer />
            </RequireRole>
          }
        />
        <Route
          path="app/aplikacje/:id/paszport"
          element={
            <RequireRole role="candidate">
              <ApplicationPassportPage />
            </RequireRole>
          }
        />
        <Route
          path="app/kandydaci/porownaj/:jobId"
          element={
            <RequireRole role="employer">
              <RoleCandidatesComparisonPage />
            </RequireRole>
          }
        />
        <Route
          path="app/eksperyment-ab"
          element={
            <RequireRole role="operator">
              <AbExperimentSimulatorPage />
            </RequireRole>
          }
        />
        <Route
          path="app/case"
          element={
            <RequireRole role="operator">
              <CasePage />
            </RequireRole>
          }
        />
        <Route path="app/settings" element={<SettingsPage />} />
        <Route
          path="app/paszport"
          element={
            <RequireRole role="candidate">
              <CandidatePassport />
            </RequireRole>
          }
        />
        <Route
          path="app/porownanie"
          element={
            <RequireRole role="employer">
              <RecruiterPassport />
            </RequireRole>
          }
        />
        <Route
          path="app/wyniki-paszportu"
          element={
            <RequireRole role="operator">
              <PassportAdmin />
            </RequireRole>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
export function App() {
  return (
    <PrototypeProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </PrototypeProvider>
  );
}
