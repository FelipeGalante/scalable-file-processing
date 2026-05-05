import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../src/App";

describe("dashboard web", () => {
  it("renders main title and tabs", () => {
    render(<App />);
    expect(screen.getByText("Monitoring Dashboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Monitoring" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Compare Projects" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Platform" })).toBeInTheDocument();
  });
});
