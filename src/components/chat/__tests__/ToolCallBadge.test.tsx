import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ToolCallBadge, getToolCallLabel } from "../ToolCallBadge";
import type { ToolInvocation } from "ai";

vi.mock("lucide-react", () => ({
  Loader2: ({ className }: { className?: string }) => (
    <div className={className} data-testid="loader-icon">Loader2</div>
  ),
}));

afterEach(() => {
  cleanup();
});

// ---------------------------------------------------------------------------
// getToolCallLabel — pure function
// ---------------------------------------------------------------------------

describe("getToolCallLabel", () => {
  describe("str_replace_editor", () => {
    it("returns 'Creating {path}' for create", () => {
      expect(getToolCallLabel("str_replace_editor", { command: "create", path: "/App.jsx" }))
        .toBe("Creating /App.jsx");
    });

    it("returns 'Editing {path}' for str_replace", () => {
      expect(getToolCallLabel("str_replace_editor", { command: "str_replace", path: "/components/Button.jsx" }))
        .toBe("Editing /components/Button.jsx");
    });

    it("returns 'Editing {path}' for insert", () => {
      expect(getToolCallLabel("str_replace_editor", { command: "insert", path: "/utils/helpers.ts" }))
        .toBe("Editing /utils/helpers.ts");
    });

    it("returns 'Viewing {path}' for view", () => {
      expect(getToolCallLabel("str_replace_editor", { command: "view", path: "/README.md" }))
        .toBe("Viewing /README.md");
    });

    it("returns 'Editing {path}' for undo_edit (fallback)", () => {
      expect(getToolCallLabel("str_replace_editor", { command: "undo_edit", path: "/App.jsx" }))
        .toBe("Editing /App.jsx");
    });

    it("returns 'Editing {path}' for unknown command (fallback)", () => {
      expect(getToolCallLabel("str_replace_editor", { command: "unknown", path: "/index.ts" }))
        .toBe("Editing /index.ts");
    });

    it("handles missing command with fallback", () => {
      expect(getToolCallLabel("str_replace_editor", { path: "/App.jsx" }))
        .toBe("Editing /App.jsx");
    });
  });

  describe("file_manager", () => {
    it("returns 'Renaming {path} → {new_path}' when new_path present", () => {
      expect(getToolCallLabel("file_manager", { command: "rename", path: "/old.jsx", new_path: "/new.tsx" }))
        .toBe("Renaming /old.jsx → /new.tsx");
    });

    it("returns 'Renaming {path}' when new_path absent", () => {
      expect(getToolCallLabel("file_manager", { command: "rename", path: "/Button.jsx" }))
        .toBe("Renaming /Button.jsx");
    });

    it("returns 'Deleting {path}' for delete", () => {
      expect(getToolCallLabel("file_manager", { command: "delete", path: "/temp.ts" }))
        .toBe("Deleting /temp.ts");
    });

    it("returns 'Managing {path}' for unknown command (fallback)", () => {
      expect(getToolCallLabel("file_manager", { command: "copy", path: "/src/index.ts" }))
        .toBe("Managing /src/index.ts");
    });

    it("returns 'Managing {path}' for missing command (fallback)", () => {
      expect(getToolCallLabel("file_manager", { path: "/src/index.ts" }))
        .toBe("Managing /src/index.ts");
    });
  });

  describe("unknown tool", () => {
    it("returns raw toolName for unrecognised tool", () => {
      expect(getToolCallLabel("some_other_tool", { command: "do_thing", path: "/foo.ts" }))
        .toBe("some_other_tool");
    });

    it("returns raw toolName when args are empty", () => {
      expect(getToolCallLabel("mystery_tool", {})).toBe("mystery_tool");
    });
  });

  describe("edge cases", () => {
    it("handles null args gracefully", () => {
      expect(getToolCallLabel("str_replace_editor", null as any))
        .toBe("Editing undefined");
    });

    it("handles deeply nested paths", () => {
      expect(getToolCallLabel("str_replace_editor", { command: "create", path: "/src/components/ui/deep/Button.tsx" }))
        .toBe("Creating /src/components/ui/deep/Button.tsx");
    });
  });
});

// ---------------------------------------------------------------------------
// ToolCallBadge — component rendering
// ---------------------------------------------------------------------------

function makeCall(toolName: string, args: Record<string, any>): ToolInvocation {
  return { state: "call", toolCallId: "test-call", toolName, args } as ToolInvocation;
}

function makeResult(toolName: string, args: Record<string, any>, result: any = "ok"): ToolInvocation {
  return { state: "result", toolCallId: "test-result", toolName, args, result } as ToolInvocation;
}

describe("ToolCallBadge", () => {
  describe("in-progress state", () => {
    it("renders spinner when state is 'call'", () => {
      render(<ToolCallBadge toolInvocation={makeCall("str_replace_editor", { command: "create", path: "/App.jsx" })} />);
      expect(screen.getByTestId("loader-icon")).toBeDefined();
    });

    it("renders human-readable label for create", () => {
      render(<ToolCallBadge toolInvocation={makeCall("str_replace_editor", { command: "create", path: "/App.jsx" })} />);
      expect(screen.getByText("Creating /App.jsx")).toBeDefined();
    });

    it("renders human-readable label for str_replace", () => {
      render(<ToolCallBadge toolInvocation={makeCall("str_replace_editor", { command: "str_replace", path: "/components/Button.jsx" })} />);
      expect(screen.getByText("Editing /components/Button.jsx")).toBeDefined();
    });

    it("renders human-readable label for file_manager rename", () => {
      render(<ToolCallBadge toolInvocation={makeCall("file_manager", { command: "rename", path: "/old.ts", new_path: "/new.ts" })} />);
      expect(screen.getByText("Renaming /old.ts → /new.ts")).toBeDefined();
    });

    it("applies animate-spin and text-blue-600 to spinner", () => {
      render(<ToolCallBadge toolInvocation={makeCall("str_replace_editor", { command: "view", path: "/readme.md" })} />);
      const icon = screen.getByTestId("loader-icon");
      expect(icon.className).toContain("animate-spin");
      expect(icon.className).toContain("text-blue-600");
    });

    it("does NOT render green dot when in-progress", () => {
      const { container } = render(<ToolCallBadge toolInvocation={makeCall("str_replace_editor", { command: "create", path: "/App.jsx" })} />);
      expect(container.querySelector(".bg-emerald-500")).toBeNull();
    });
  });

  describe("partial-call state", () => {
    it("renders spinner for partial-call state", () => {
      const invocation = { state: "partial-call", toolCallId: "partial", toolName: "str_replace_editor", args: { command: "create", path: "/App.jsx" } } as ToolInvocation;
      render(<ToolCallBadge toolInvocation={invocation} />);
      expect(screen.getByTestId("loader-icon")).toBeDefined();
    });
  });

  describe("completed state", () => {
    it("renders green dot instead of spinner when done", () => {
      const { container } = render(<ToolCallBadge toolInvocation={makeResult("str_replace_editor", { command: "create", path: "/App.jsx" })} />);
      expect(container.querySelector(".bg-emerald-500")).toBeDefined();
      expect(screen.queryByTestId("loader-icon")).toBeNull();
    });

    it("renders human-readable label when done", () => {
      render(<ToolCallBadge toolInvocation={makeResult("str_replace_editor", { command: "create", path: "/App.jsx" })} />);
      expect(screen.getByText("Creating /App.jsx")).toBeDefined();
    });

    it("green dot has correct shape classes", () => {
      const { container } = render(<ToolCallBadge toolInvocation={makeResult("file_manager", { command: "delete", path: "/old.ts" })} />);
      const dot = container.querySelector(".bg-emerald-500");
      expect(dot?.className).toContain("rounded-full");
      expect(dot?.className).toContain("w-2");
      expect(dot?.className).toContain("h-2");
    });
  });

  describe("container styling", () => {
    it("applies expected badge classes", () => {
      const { container } = render(<ToolCallBadge toolInvocation={makeCall("str_replace_editor", { command: "view", path: "/App.jsx" })} />);
      const badge = container.firstChild as HTMLElement;
      expect(badge.className).toContain("inline-flex");
      expect(badge.className).toContain("items-center");
      expect(badge.className).toContain("bg-neutral-50");
      expect(badge.className).toContain("rounded-lg");
      expect(badge.className).toContain("font-mono");
      expect(badge.className).toContain("border-neutral-200");
    });

    it("label span has text-neutral-700", () => {
      render(<ToolCallBadge toolInvocation={makeCall("str_replace_editor", { command: "create", path: "/App.jsx" })} />);
      expect(screen.getByText("Creating /App.jsx").className).toContain("text-neutral-700");
    });
  });

  describe("unknown tool graceful degradation", () => {
    it("renders raw toolName for unrecognised tool", () => {
      render(<ToolCallBadge toolInvocation={makeCall("mystery_tool", { command: "foo" })} />);
      expect(screen.getByText("mystery_tool")).toBeDefined();
    });
  });
});
