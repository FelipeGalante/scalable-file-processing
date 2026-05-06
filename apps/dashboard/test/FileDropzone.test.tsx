import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FileDropzone } from "../src/components/FileDropzone";

describe("FileDropzone", () => {
  it("accepts a .txt file via browse input", () => {
    const onFileSelected = vi.fn();
    const onInvalidFile = vi.fn();
    const { container } = render(
      <FileDropzone onFileSelected={onFileSelected} onInvalidFile={onInvalidFile} selectedFileName="" />
    );

    const input = container.querySelector(".file-dropzone-input") as HTMLInputElement;
    const file = new File(["1234\n5678\n"], "fixture.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [file] } });

    expect(onFileSelected).toHaveBeenCalledWith(file);
    expect(onInvalidFile).not.toHaveBeenCalled();
  });

  it("rejects non-.txt files on drop", () => {
    const onFileSelected = vi.fn();
    const onInvalidFile = vi.fn();
    render(<FileDropzone onFileSelected={onFileSelected} onInvalidFile={onInvalidFile} selectedFileName="" />);

    const zone = screen.getByRole("button", { name: "Upload fixture dropzone" });
    const file = new File(["x"], "fixture.csv", { type: "text/csv" });

    fireEvent.drop(zone, {
      dataTransfer: {
        files: [file],
      },
    });

    expect(onInvalidFile).toHaveBeenCalledWith("Only .txt files are supported.");
    expect(onFileSelected).not.toHaveBeenCalled();
  });
});
