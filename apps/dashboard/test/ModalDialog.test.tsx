import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ModalDialog } from "../src/components/ModalDialog";

describe("ModalDialog", () => {
  it("renders and closes via button", () => {
    const onClose = vi.fn();
    render(<ModalDialog open={true} title="Fixture Generated" message="Done" onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "Fixture Generated" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on escape", () => {
    const onClose = vi.fn();
    render(<ModalDialog open={true} title="Fixture Generation Failed" message="boom" onClose={onClose} />);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
