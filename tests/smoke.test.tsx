import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Button, ButtonLink, buttonClasses } from "@/components/ui/Button";
import { HeroVisual } from "@/components/landing/HeroVisual";
import {
  ArchitectureShowcase,
  PipelineShowcase,
  ProblemShowcase,
} from "@/components/landing/LandingShowcases";

afterEach(() => {
  cleanup();
});

describe("ModelMint Day 1 foundation smoke tests", () => {
  it("renders Button variants and respects disabled state", () => {
    render(
      <div>
        <Button variant="primary">Primary Action</Button>
        <Button variant="secondary" disabled>
          Disabled Action
        </Button>
      </div>
    );

    const primary = screen.getByRole("button", { name: "Primary Action" });
    const disabled = screen.getByRole("button", { name: "Disabled Action" });

    expect(primary).toBeTruthy();
    expect(primary.className).toContain("bg-[var(--accent-cherry)]");
    expect((disabled as HTMLButtonElement).disabled).toBe(true);
    expect(buttonClasses({ variant: "ghost" })).toContain("bg-transparent");
  });

  it("renders ButtonLink with expected navigation target", () => {
    render(
      <ButtonLink href="/analyze" variant="primary">
        Analyze Your Costs
      </ButtonLink>
    );

    const link = screen.getByRole("link", { name: "Analyze Your Costs" });
    expect(link.getAttribute("href")).toBe("/analyze");
  });

  it("renders HeroVisual clearly labeled as an illustrative demo preview", () => {
    render(<HeroVisual />);

    expect(screen.getByText("Cost Analysis Preview")).toBeTruthy();
    expect(screen.getByText("Illustrative Demo")).toBeTruthy();
    expect(screen.getByText(/Verified pricing engine/)).toBeTruthy();
  });

  it("renders all three architectural landing sections with expected headings", () => {
    const { container } = render(
      <div>
        <ProblemShowcase />
        <PipelineShowcase />
        <ArchitectureShowcase />
      </div>
    );

    expect(container.querySelector("#problem")).toBeTruthy();
    expect(container.querySelector("#how-it-works")).toBeTruthy();
    expect(container.querySelector("#features")).toBeTruthy();
    expect(
      screen.getByText(/More AI usage shouldn't mean uncontrolled API spending/i)
    ).toBeTruthy();
    expect(screen.getByText("Quality-Gated Deterministic Engine")).toBeTruthy();
  });
});
