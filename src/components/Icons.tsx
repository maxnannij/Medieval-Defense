import type { TowerType } from '../game/types';

export function TitleCrestSvg() {
  return (
    <svg
      viewBox="0 0 420 112"
      className="w-full max-w-[300px] sm:max-w-[320px] h-auto"
      role="img"
      aria-label="Bastión de Hierro"
    >
      <defs>
        <linearGradient id="ironPlate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d8e0ec" />
          <stop offset="55%" stopColor="#9aa7bd" />
          <stop offset="100%" stopColor="#6c788e" />
        </linearGradient>
        <linearGradient id="torchGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd77a" />
          <stop offset="100%" stopColor="#d98718" />
        </linearGradient>
      </defs>

      {/* Medieval iron shield & portcullis crest emblem on left */}
      <g transform="translate(8, 12)">
        <path
          d="M36 4 L66 14 L63 52 C61 68 49 80 36 88 C23 80 11 68 9 52 L6 14 Z"
          fill="#222936"
          stroke="#090c10"
          strokeWidth="4"
        />
        <path
          d="M36 10 L60 18 L57 50 C55 63 46 73 36 80 C26 73 17 63 15 50 L12 18 Z"
          fill="#2f3747"
          stroke="url(#torchGold)"
          strokeWidth="2"
        />
        {/* Battlement crown & portcullis bars */}
        <path
          d="M22 28 H50 M22 28 V58 M31 28 V62 M41 28 V62 M50 28 V58 M22 40 H50 M22 52 H50"
          stroke="#d8e0ec"
          strokeWidth="2.6"
          strokeLinecap="square"
        />
        <circle cx="36" cy="20" r="3.5" fill="#f5a623" />
      </g>

      {/* Carved stone-serif lockup */}
      <g transform="translate(88, 16)">
        <text
          x="0"
          y="40"
          fill="url(#ironPlate)"
          stroke="#080b0f"
          strokeWidth="5"
          paintOrder="stroke fill"
          style={{
            fontFamily: 'Cinzel, Georgia, serif',
            fontWeight: 800,
            fontSize: '37px',
            letterSpacing: '0.06em',
          }}
        >
          BASTIÓN
        </text>
        <line x1="2" y1="53" x2="292" y2="53" stroke="url(#torchGold)" strokeWidth="2.2" />
        <text
          x="2"
          y="78"
          fill="url(#torchGold)"
          stroke="#080b0f"
          strokeWidth="4"
          paintOrder="stroke fill"
          style={{
            fontFamily: 'Cinzel, Georgia, serif',
            fontWeight: 700,
            fontSize: '21px',
            letterSpacing: '0.24em',
          }}
        >
          DE HIERRO
        </text>
      </g>
    </svg>
  );
}

export function GateShieldIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5 L20 5.5 V12.5 C20 17 16.5 20.3 12 22 C7.5 20.3 4 17 4 12.5 V5.5 Z"
        fill="#d94848"
        stroke="#0a0d12"
        strokeWidth="2"
      />
      <path
        d="M12 5.2 L17.5 7.2 V12.2 C17.5 15.5 15 18 12 19.3"
        fill="none"
        stroke="#ff9b9b"
        strokeWidth="1.5"
        opacity="0.7"
      />
      <path d="M9 11 H15 M12 8 V15" stroke="#fff4f4" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function GoldCoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#f5a623" stroke="#0a0d12" strokeWidth="2" />
      <circle cx="12" cy="12" r="6.3" fill="#d98718" stroke="#ffe194" strokeWidth="1.2" />
      <path d="M12 8.2 V15.8 M9.5 12 H14.5" stroke="#fff3cf" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function OrcSkullIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <ellipse cx="12" cy="12" rx="8.5" ry="7.5" fill="#6f8272" stroke="#0a0d12" strokeWidth="2" />
      <circle cx="9.2" cy="11" r="1.7" fill="#0d1116" />
      <circle cx="14.8" cy="11" r="1.7" fill="#0d1116" />
      <path d="M8.5 16 L10 13.5 L11.5 16 M12.5 16 L14 13.5 L15.5 16" stroke="#e4e8dc" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

export function VolleyIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M5 19 L14 10 M10 19 L19 10 M5 14 L14 5"
        stroke="#f5a623"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M14 10 L11 10.5 M14 10 L13.5 13 M19 10 L16 10.5 M19 10 L18.5 13 M14 5 L11 5.5 M14 5 L13.5 8"
        stroke="#ffe09e"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TowerIconSvg({ type, className = 'w-7 h-7' }: { type: TowerType; className?: string }) {
  if (type === 'ballista') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="5" fill="#333b4a" stroke="#0a0d12" strokeWidth="2.2" />
        <path d="M18 7 Q26 16 18 25" fill="none" stroke="#c79557" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M18 8 L9 16 L18 24" fill="none" stroke="#dce3ee" strokeWidth="1.3" />
        <rect x="8" y="14" width="16" height="4" rx="1.2" fill="#7c5b3b" stroke="#0a0d12" strokeWidth="1.4" />
        <polygon points="27,16 21,12.5 21,19.5" fill="#f5c451" stroke="#0a0d12" strokeWidth="1.2" />
      </svg>
    );
  }
  if (type === 'catapult') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="5" fill="#333b4a" stroke="#0a0d12" strokeWidth="2.2" />
        <rect x="7" y="9" width="16" height="14" rx="2" fill="#6b4b30" stroke="#0a0d12" strokeWidth="1.8" />
        <rect x="7" y="13.5" width="17" height="5" fill="#9a6e47" stroke="#0a0d12" strokeWidth="1.4" />
        <circle cx="21" cy="16" r="4.8" fill="#e07a3d" stroke="#0a0d12" strokeWidth="1.8" />
      </svg>
    );
  }
  if (type === 'tar') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="5" fill="#333b4a" stroke="#0a0d12" strokeWidth="2.2" />
        <circle cx="15" cy="16" r="8.5" fill="#232934" stroke="#0a0d12" strokeWidth="2" />
        <circle cx="15" cy="16" r="5.6" fill="#101318" />
        <rect x="18" y="13.5" width="8" height="5" rx="1.5" fill="#8f9cb2" stroke="#0a0d12" strokeWidth="1.5" />
        <circle cx="13.5" cy="14.5" r="2" fill="#f5a623" />
      </svg>
    );
  }
  if (type === 'cannon') {
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="5" fill="#333b4a" stroke="#0a0d12" strokeWidth="2.2" />
        <rect x="7" y="10" width="12" height="12" rx="2" fill="#594331" stroke="#0a0d12" strokeWidth="1.6" />
        <rect x="8" y="12" width="19" height="8" rx="2.5" fill="#202630" stroke="#0a0d12" strokeWidth="1.8" />
        <rect x="19" y="12.5" width="3.5" height="7" fill="#c95d4c" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="4" y="4" width="24" height="24" rx="5" fill="#333b4a" stroke="#0a0d12" strokeWidth="2.2" />
      <circle cx="16" cy="16" r="9" fill="#262d38" stroke="#0a0d12" strokeWidth="2" />
      <circle cx="16" cy="16" r="6.5" fill="#f5a623" />
      <circle cx="16" cy="16" r="3" fill="#fff3cf" />
    </svg>
  );
}
