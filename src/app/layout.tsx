import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import { THEME_SCRIPT } from "@/components/shell/theme-toggle";
import { ShellSkeleton, WorkspaceRoot } from "@/components/shell/workspace-root";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Grow Your Career — your AI job-hunting command centre",
  description: "Upload your CV once. We find, rank and explain the jobs that fit you, and help you apply.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full bg-canvas text-slate-900">
        <Suspense fallback={<ShellSkeleton />}>
          <WorkspaceRoot>{children}</WorkspaceRoot>
        </Suspense>
      </body>
    </html>
  );
}
