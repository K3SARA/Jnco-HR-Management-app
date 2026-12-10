import { useEffect, useRef, useState } from 'react';

/** How long Santa sits and talks before walking on again. */
const SIT_MS = 5000;

const RED = '#d42027';
const TROUSER = '#b3121b';
const TROUSER_BACK = '#8e0e16';
const BOOT = '#16181d';
const SKIN = '#f6cfb0';
const SACK = '#9a6a3a';
const SACK_DARK = '#7a4f27';

/** Gift sack with presents peeking out. Drawn facing right (sack on Santa's back). */
function Sack() {
  return (
    <g>
      <rect x="9" y="8" width="7" height="7" rx="1" fill="#e23b3b" />
      <path d="M12.5 8v7M9 11.5h7" stroke="#f5c542" strokeWidth="1.2" />
      <rect x="16" y="5.5" width="6" height="8" rx="1" fill="#2f9e5b" />
      <path d="M19 5.5v8M16 9.5h6" stroke="#f5c542" strokeWidth="1.2" />
      <path d="M4 34 Q2 18 13 15 Q25 14 25 31 Q24 46 13 46 Q5 45 4 34Z" fill={SACK} stroke={SACK_DARK} strokeWidth="1" />
      <path d="M8 22 Q13 19 19 21" stroke={SACK_DARK} strokeWidth="1" fill="none" opacity="0.6" />
    </g>
  );
}

function Head() {
  return (
    <g>
      <circle cx="38" cy="22" r="7.5" fill={SKIN} />
      <circle cx="41" cy="19.5" r="1" fill={BOOT} />
      <circle cx="42.3" cy="23" r="1.6" fill="#f2a0a0" opacity="0.7" />
      <circle cx="45" cy="21.8" r="1.7" fill="#eaa287" />
      {/* beard + moustache */}
      <path d="M31 22 Q30.5 35 38.5 35.5 Q46.5 35 45.5 23.5 Q41.5 27.5 38 26.5 Q34.5 27 31 22Z" fill="#fff" />
      <ellipse cx="42" cy="25.2" rx="3.4" ry="1.6" fill="#fff" />
      {/* hat */}
      <path d="M33 8 Q28 6 26 10" stroke={RED} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M31 15 Q31.5 5 39 5 Q44.5 6 45.5 15 Z" fill={RED} />
      <circle cx="25.8" cy="10.8" r="3" fill="#fff" />
      <rect x="29.5" y="13.5" width="17.5" height="4.5" rx="2.25" fill="#fff" />
    </g>
  );
}

function Coat() {
  return (
    <g>
      <rect x="23" y="29" width="23" height="25" rx="9" fill={RED} />
      <rect x="23" y="41" width="23" height="4" fill={BOOT} />
      <rect x="35.5" y="40.3" width="5.4" height="5.4" rx="0.8" fill="none" stroke="#f5c542" strokeWidth="1.4" />
      <rect x="23" y="49.5" width="23" height="4.5" rx="2.2" fill="#fff" />
      <path d="M41 30v11" stroke="#fff" strokeWidth="2.2" />
    </g>
  );
}

function Leg({ back }: { back?: boolean }) {
  return (
    <g className={`santa-leg ${back ? 'back' : ''}`}>
      <rect x="30" y="50" width="7" height="14" rx="2" fill={back ? TROUSER_BACK : TROUSER} />
      <rect x="29" y="62" width="11.5" height="6" rx="3" fill={BOOT} />
    </g>
  );
}

/** Walking Santa, facing right. Feet rest on y = 68. */
function WalkingSanta() {
  return (
    <svg className="santa-svg" viewBox="0 0 64 70" width="64" height="70" aria-hidden="true">
      <Leg back />
      <g className="santa-upper">
        <Sack />
        <Coat />
        {/* arm over the shoulder holding the sack */}
        <path d="M30 32 L20 19" stroke={RED} strokeWidth="6" strokeLinecap="round" />
        <circle cx="21.6" cy="21" r="2.8" fill="#fff" />
        <circle cx="19" cy="17.5" r="3.2" fill={BOOT} />
        <Head />
        {/* swinging front arm */}
        <g className="santa-arm">
          <path d="M38 33 L41.5 44" stroke={RED} strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="42" cy="46" r="2.8" fill={BOOT} />
        </g>
      </g>
      <Leg />
    </svg>
  );
}

/** Sitting Santa, facing right. The seat (ledge) is at y = 52; legs hang over the edge. */
function SittingSanta() {
  return (
    <svg className="santa-svg" viewBox="0 0 64 70" width="64" height="70" aria-hidden="true">
      <g transform="translate(-3 6)">
        <Sack />
      </g>
      {/* back leg */}
      <rect x="31" y="45" width="15" height="7" rx="3" fill={TROUSER_BACK} />
      <rect x="40" y="48" width="7" height="14" rx="2" fill={TROUSER_BACK} />
      <rect x="39" y="60" width="11.5" height="6" rx="3" fill={BOOT} />
      <Coat />
      {/* front leg */}
      <rect x="32" y="46" width="17" height="7" rx="3" fill={TROUSER} />
      <rect x="43" y="49" width="7" height="15" rx="2" fill={TROUSER} />
      <rect x="42" y="62" width="11.5" height="6" rx="3" fill={BOOT} />
      {/* hand resting on the sack */}
      <path d="M28 34 L19 40" stroke={RED} strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="18" cy="40.5" r="2.9" fill={BOOT} />
      <Head />
      {/* waving arm */}
      <g className="santa-wave">
        <path d="M40 33 L49 23" stroke={RED} strokeWidth="5.5" strokeLinecap="round" />
        <circle cx="47.5" cy="25" r="2.6" fill="#fff" />
        <circle cx="50.5" cy="21" r="3" fill={BOOT} />
      </g>
    </svg>
  );
}

/**
 * Santa walks back and forth along the top edge of the parent element
 * (which must be position: relative). Click him and he sits on the edge
 * and wishes everyone a merry Christmas.
 */
export function SantaWalker() {
  const [sitting, setSitting] = useState(false);
  const [bubbleSide, setBubbleSide] = useState<'left' | 'right'>('left');
  const trackRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleClick = () => {
    window.clearTimeout(timer.current);
    if (sitting) {
      setSitting(false);
      return;
    }
    // Keep the speech bubble inside the card: open it toward the roomier side.
    const track = trackRef.current;
    const parent = track?.parentElement;
    if (track && parent) {
      const t = track.getBoundingClientRect();
      const p = parent.getBoundingClientRect();
      setBubbleSide(t.left + t.width / 2 > p.left + p.width / 2 ? 'right' : 'left');
    }
    setSitting(true);
    timer.current = window.setTimeout(() => setSitting(false), SIT_MS);
  };

  return (
    <div ref={trackRef} className={`santa-track ${sitting ? 'sitting' : ''}`}>
      <div className="santa-facing">
        <button
          type="button"
          className="santa-btn"
          onClick={handleClick}
          aria-label={sitting ? 'Santa is sitting. Click to let him walk again' : 'Santa. Click to say hello'}
          title={sitting ? undefined : 'Click Santa!'}
        >
          {sitting ? <SittingSanta /> : <WalkingSanta />}
        </button>
      </div>
      {sitting && (
        <div className={`santa-bubble ${bubbleSide}`} role="status">
          Hoh hoh hooh Merry Christmas!
        </div>
      )}
    </div>
  );
}
