interface Props {
  paused: boolean;
  onToggle: () => void;
}

export default function StageLoopToggle({ paused, onToggle }: Props) {
  return (
    <button
      type="button"
      className="stage-loop-toggle"
      aria-pressed={paused}
      aria-label={paused ? 'Resume loop' : 'Pause loop'}
      title={paused ? 'Resume loop' : 'Pause loop'}
      onClick={onToggle}
    >
      <span className="stage-loop-toggle__dot" aria-hidden="true">
        <svg width="6" height="6" viewBox="0 0 6 6">
          <circle cx="3" cy="3" r="2.5" fill="currentColor" />
        </svg>
      </span>
      <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
        {paused ? (
          <polygon points="2,1 7,4 2,7" fill="currentColor" />
        ) : (
          <>
            <rect x="1.5" y="1.5" width="1.6" height="5" fill="currentColor" />
            <rect x="4.9" y="1.5" width="1.6" height="5" fill="currentColor" />
          </>
        )}
      </svg>
    </button>
  );
}
