import { useRef, useState } from "react";

interface FileDropzoneProps {
  disabled?: boolean;
  selectedFileName?: string;
  error?: string;
  onFileSelected: (file: File) => void;
  onInvalidFile: (message: string) => void;
}

function isTxtFile(file: File) {
  return file.name.toLowerCase().endsWith(".txt");
}

export function FileDropzone({
  disabled = false,
  selectedFileName,
  error,
  onFileSelected,
  onInvalidFile,
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleCandidate = (candidate: File | null) => {
    if (!candidate) return;
    if (!isTxtFile(candidate)) {
      onInvalidFile("Only .txt files are supported.");
      return;
    }
    onFileSelected(candidate);
  };

  return (
    <div className="file-dropzone-wrap">
      <div
        className={`file-dropzone${isDragging ? " drag-active" : ""}${error ? " invalid" : ""}${disabled ? " disabled" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          if (disabled) return;
          const droppedFile = event.dataTransfer.files?.[0] || null;
          handleCandidate(droppedFile);
        }}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Upload fixture dropzone"
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <p className="file-dropzone-title">Drag and drop a .txt fixture file here</p>
        <p className="file-dropzone-subtitle">or</p>
        <button
          type="button"
          className="file-dropzone-browse"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          Browse Files
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".txt"
          className="file-dropzone-input"
          disabled={disabled}
          onChange={(event) => {
            handleCandidate(event.target.files?.[0] || null);
            event.currentTarget.value = "";
          }}
        />
      </div>

      {selectedFileName ? <p className="file-dropzone-selected">Selected: {selectedFileName}</p> : null}
      {error ? <p className="error file-dropzone-error">{error}</p> : null}
    </div>
  );
}
