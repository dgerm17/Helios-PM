import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/Sidebar";
import { StoreHydrator } from "@/components/StoreHydrator";
import { TaskDetailSheet } from "@/components/TaskDetailSheet";
import {
  CURRENT_USER_ID,
  PROJECT_ID,
  getAllProjectData,
  getBaselineOrg,
  getProjects,
} from "@/lib/data";
import "./globals.css";

export const metadata: Metadata = {
  title: "Helios PM",
  description: "Sun Devil Motorsports project management",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [projects, projectData] = await Promise.all([
    getProjects(),
    getAllProjectData(),
  ]);
  const baselineOrg = getBaselineOrg();

  return (
    <html lang="en">
      <body className="min-h-screen bg-helios-base text-helios-text">
        <StoreHydrator
          projects={projects}
          projectData={projectData}
          activeProjectId={PROJECT_ID}
          currentUserId={CURRENT_USER_ID}
          baselineOrg={baselineOrg}
        />
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex-1 overflow-hidden">{children}</div>
        </div>
        <TaskDetailSheet />
      </body>
    </html>
  );
}
