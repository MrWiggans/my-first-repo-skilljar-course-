"use client";

import type { ToolInvocation } from "ai";
import { Loader2 } from "lucide-react";

export function getToolCallLabel(
  toolName: string,
  args: Record<string, any>
): string {
  const { command, path, new_path } = args ?? {};

  if (toolName === "str_replace_editor") {
    switch (command) {
      case "create":     return `Creating ${path}`;
      case "str_replace":
      case "insert":     return `Editing ${path}`;
      case "view":       return `Viewing ${path}`;
      default:           return `Editing ${path}`;
    }
  }

  if (toolName === "file_manager") {
    switch (command) {
      case "rename": return new_path ? `Renaming ${path} → ${new_path}` : `Renaming ${path}`;
      case "delete": return `Deleting ${path}`;
      default:       return `Managing ${path}`;
    }
  }

  return toolName;
}

interface ToolCallBadgeProps {
  toolInvocation: ToolInvocation;
}

export function ToolCallBadge({ toolInvocation }: ToolCallBadgeProps) {
  const { state, toolName, args } = toolInvocation;
  const label = getToolCallLabel(toolName, args as Record<string, any>);
  const isDone =
    state === "result" && "result" in toolInvocation && toolInvocation.result;

  return (
    <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs font-mono border border-neutral-200">
      {isDone ? (
        <>
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-neutral-700">{label}</span>
        </>
      ) : (
        <>
          <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
          <span className="text-neutral-700">{label}</span>
        </>
      )}
    </div>
  );
}
