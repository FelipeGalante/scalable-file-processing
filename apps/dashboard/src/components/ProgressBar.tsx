export function ProgressBar({ visible }: { visible: boolean }) {
  if (!visible) return null;
  
  return (
    <div className="progress-bar-container">
      <div className="progress-bar-fill" />
    </div>
  );
}
