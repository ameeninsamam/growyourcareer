import type { Metadata } from "next";
import { AssistantChat } from "@/components/assistant/chat";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Career Assistant — Grow Your Career" };

export default function AssistantPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Career Assistant"
        description="Ask questions about your job search. This first version follows clear rules and only uses your own data. Fuller AI answers, mock interviews and voice practice come when the Claude API is connected."
      />
      <AssistantChat />
    </div>
  );
}
