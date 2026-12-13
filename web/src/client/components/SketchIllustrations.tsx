import React from "react";

/**
 * Renders the hidden SVG filter definition once at the root of the app.
 * Exposes both `#sk-wobble` and `#sketchy` so `.sk-wobble` and any inline filter URLs work seamlessly.
 */
export const SketchyFilterSvg: React.FC = () => (
  <svg
    width="0"
    height="0"
    style={{ position: "absolute", width: 0, height: 0, pointerEvents: "none" }}
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <filter id="sk-wobble" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.035"
          numOctaves={2}
          seed={7}
          result="noise"
        />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale={3} />
      </filter>
      <filter id="sketchy" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.035"
          numOctaves={2}
          seed={7}
          result="noise"
        />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale={3} />
      </filter>
    </defs>
  </svg>
);

export interface WavyRuleProps {
  className?: string;
}

/**
 * Hand-drawn wavy horizontal divider rendered in `var(--ink-soft)`.
 */
export const WavyRule: React.FC<WavyRuleProps> = ({ className }) => (
  <svg
    viewBox="0 0 360 12"
    fill="none"
    preserveAspectRatio="none"
    aria-hidden="true"
    className={className ? `sk-wavy-svg ${className}` : "sk-wavy-svg"}
    style={{
      display: "block",
      width: "100%",
      height: 10,
      overflow: "visible",
    }}
  >
    <path
      d="M2 6.5 Q 17 1.5, 32 6 T 62 6 T 92 6 T 122 6 T 152 6 T 182 6 T 212 6 T 242 6 T 272 6 T 302 6 T 332 6 Q 346 9.5, 358 5.5"
      stroke="var(--ink-soft)"
      strokeWidth="2"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

export type DoodleStickerKind = "star" | "arrow" | "plane" | "sparkles" | "tape";

export interface DoodleStickerProps {
  kind: DoodleStickerKind;
  size?: number;
  className?: string;
}

/**
 * Compact hand-drawn sketchbook sticker accents that adapt automatically to all 16 themes.
 */
export const DoodleSticker: React.FC<DoodleStickerProps> = ({
  kind,
  size = 28,
  className,
}) => {
  switch (kind) {
    case "star":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M20 4.5 L24.6 15.2 L36 15.8 L27.1 23.2 L30.3 34.8 L20 28.2 L9.7 34.8 L12.9 23.2 L4 15.8 L15.4 15.2 Z"
            fill="var(--mk-2)"
            stroke="var(--ink)"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="1.8" fill="var(--bg-surface)" opacity="0.6" />
        </svg>
      );

    case "arrow":
      return (
        <svg
          width={Math.round(size * 1.9)}
          height={size}
          viewBox="0 0 90 44"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M6 33 C 26 9, 56 7, 81 19"
            stroke="var(--ink)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M71 10 L82 19.5 L68.5 25.5"
            stroke="var(--ink)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11 36 C 28 15, 53 12, 74 20"
            stroke="var(--accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="3 5"
            opacity="0.7"
          />
        </svg>
      );

    case "plane":
      return (
        <svg
          width={Math.round(size * 1.35)}
          height={size}
          viewBox="0 0 56 42"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4 34 Q 12 36, 17 29"
            stroke="var(--ink-soft)"
            strokeWidth="2"
            strokeDasharray="3 4"
            strokeLinecap="round"
          />
          <path
            d="M13 21 L51 7 L38 35 L29 25.5 Z"
            fill="var(--mk-5)"
            stroke="var(--ink)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M29 25.5 L51 7"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M29 25.5 L27 34 L34.5 28.5"
            fill="var(--mk-2)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "sparkles":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M18 5 Q 19 16, 30 18 Q 19 20, 18 31 Q 17 20, 6 18 Q 17 16, 18 5 Z"
            fill="var(--mk-2)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M31 24 Q 31.6 28.5, 36 29.5 Q 31.6 30.5, 31 35 Q 30.4 30.5, 26 29.5 Q 30.4 28.5, 31 24 Z"
            fill="var(--mk-7)"
            stroke="var(--ink)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="9" r="2" fill="var(--accent)" />
        </svg>
      );

    case "tape":
      return (
        <svg
          width={Math.round(size * 2.1)}
          height={Math.round(size * 0.78)}
          viewBox="0 0 64 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <g transform="rotate(-5 32 12)">
            <rect
              x="4"
              y="4"
              width="56"
              height="16"
              rx="1.5"
              fill="var(--mk-6)"
              fillOpacity="0.48"
            />
            <path
              d="M4 4 v16 M60 4 v16"
              stroke="var(--ink)"
              strokeOpacity="0.35"
              strokeWidth="2"
              strokeDasharray="2 2.5"
            />
            <path
              d="M12 10 h14 M36 14 h14"
              stroke="var(--bg-surface)"
              strokeOpacity="0.45"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
        </svg>
      );
  }
};

export type EmptyIllustrationKind =
  | "schedule"
  | "changes"
  | "exams"
  | "tasks"
  | "events"
  | "search";

export interface EmptyIllustrationProps {
  kind: EmptyIllustrationKind;
  size?: number;
  className?: string;
}

/**
 * Rich, charming, animated hand-drawn sketchbook SVG illustrations for empty states.
 * Built solely with theme CSS custom properties so they look crisp in every light & dark theme.
 */
export const EmptyIllustration: React.FC<EmptyIllustrationProps> = ({
  kind,
  size = 152,
  className,
}) => {
  const height = Math.round(size * 0.78);

  switch (kind) {
    case "schedule":
      // Aviation paper plane gliding through hand-drawn clouds with dotted flight trail & stars
      return (
        <svg
          width={size}
          height={height}
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Soft marker sky wash */}
          <ellipse
            cx="92"
            cy="74"
            rx="66"
            ry="44"
            fill="var(--mk-5)"
            fillOpacity="0.14"
          />

          {/* Left cloud */}
          <g className="sk-anim-float">
            <path
              d="M22 98 H64 C70 98, 74 93.5, 73 88 C72 82.5, 66.5 80, 61.5 81 C59.5 73.5, 51 69, 43.5 72 C37.5 74.2, 34 79.5, 34 84 C27.5 83.5, 20.5 88, 22 98 Z"
              fill="var(--bg-surface)"
              stroke="var(--ink)"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>

          {/* Right cloud */}
          <g className="sk-anim-float" style={{ animationDelay: "1.3s" }}>
            <path
              d="M114 48 H152 C157.5 48, 161 44, 160 39.5 C159 35, 154 33, 150 34 C148 28, 140.5 24.5, 134 27.5 C129.5 29.5, 127 33.5, 127 37 C121 36.5, 113 40.5, 114 48 Z"
              fill="var(--bg-surface)"
              stroke="var(--ink)"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </g>

          {/* Dotted looping flight trail */}
          <path
            d="M24 116 C 48 118, 68 106, 63 92 C 58 78, 44 86, 54 96 C 65 107, 90 95, 106 76"
            stroke="var(--accent)"
            strokeWidth="2.3"
            strokeDasharray="5 6"
            strokeLinecap="round"
            className="sk-anim-dash"
          />

          {/* Gliding aviation paper plane */}
          <g className="sk-anim-plane">
            {/* Hard marker shadow */}
            <path
              d="M95 62 L152 38 L131 85 L117 70 Z"
              fill="var(--mk-5)"
              fillOpacity="0.45"
              transform="translate(4 5)"
            />
            <path
              d="M95 62 L152 38 L131 85 L117 70 Z"
              fill="var(--bg-surface)"
              stroke="var(--ink)"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M117 70 L152 38"
              stroke="var(--ink)"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M117 70 L114 84 L125 75"
              fill="var(--mk-2)"
              stroke="var(--ink)"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M107 62 L139 46"
              stroke="var(--mk-5)"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>

          {/* Twinkling doodle stars */}
          <g className="sk-anim-twinkle">
            <path
              d="M44 36 L47 43 L54.5 43.5 L48.8 48 L50.6 55 L44 51 L37.4 55 L39.2 48 L33.5 43.5 L41 43 Z"
              fill="var(--mk-2)"
              stroke="var(--ink)"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </g>
          <g className="sk-anim-twinkle-delay">
            <path
              d="M148 92 Q 149 98, 155 99 Q 149 100, 148 106 Q 147 100, 141 99 Q 147 98, 148 92 Z"
              fill="var(--mk-8)"
              stroke="var(--ink)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>
          <circle cx="88" cy="30" r="2.6" fill="var(--mk-3)" stroke="var(--ink)" strokeWidth="1.4" />
        </svg>
      );

    case "changes":
      // Sparkling checklist clipboard showing everything is calm and on track
      return (
        <svg
          width={size}
          height={height}
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <ellipse
            cx="90"
            cy="74"
            rx="62"
            ry="44"
            fill="var(--sem-sub)"
            fillOpacity="0.14"
          />

          {/* Offset marker shadow */}
          <rect
            x="55"
            y="24"
            width="76"
            height="94"
            rx="12"
            fill="var(--sem-sub)"
            fillOpacity="0.45"
            transform="rotate(-2 90 70)"
          />

          {/* Clipboard page */}
          <g transform="rotate(-2 90 70)">
            <rect
              x="51"
              y="20"
              width="76"
              height="94"
              rx="12"
              fill="var(--bg-surface)"
              stroke="var(--ink)"
              strokeWidth="2.5"
            />
            {/* Top clip */}
            <rect
              x="74"
              y="13"
              width="30"
              height="14"
              rx="5"
              fill="var(--mk-2)"
              stroke="var(--ink)"
              strokeWidth="2.2"
            />
            {/* Checkmark badge */}
            <circle
              cx="89"
              cy="52"
              r="15"
              fill="var(--sem-sub)"
              fillOpacity="0.25"
              stroke="var(--ink)"
              strokeWidth="2.2"
            />
            <path
              d="M81.5 52.5 L87 58 L98 46"
              stroke="var(--ink)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Hand-drawn clean lines */}
            <path
              d="M66 80 H112 M66 91 H102 M66 102 H92"
              stroke="var(--ink-soft)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>

          {/* Twinkling sparkles */}
          <g className="sk-anim-twinkle">
            <path
              d="M35 44 Q 36.2 51, 43 52 Q 36.2 53, 35 60 Q 33.8 53, 27 52 Q 33.8 51, 35 44 Z"
              fill="var(--mk-2)"
              stroke="var(--ink)"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>
          <g className="sk-anim-twinkle-delay">
            <path
              d="M148 36 L150.5 42 L157 42.5 L152 46.5 L153.5 52.5 L148 49 L142.5 52.5 L144 46.5 L139 42.5 L145.5 42 Z"
              fill="var(--mk-5)"
              stroke="var(--ink)"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>
          <g className="sk-anim-float">
            <circle cx="144" cy="96" r="5" fill="var(--mk-3)" stroke="var(--ink)" strokeWidth="1.9" />
            <circle cx="34" cy="94" r="3.5" fill="var(--mk-8)" stroke="var(--ink)" strokeWidth="1.6" />
          </g>
        </svg>
      );

    case "exams":
      // Open spiral sketchbook notebook + yellow highlighter + pencil
      return (
        <svg
          width={size}
          height={height}
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <ellipse
            cx="90"
            cy="75"
            rx="66"
            ry="44"
            fill="var(--sem-exam)"
            fillOpacity="0.14"
          />

          {/* Notebook shadow */}
          <rect
            x="44"
            y="30"
            width="96"
            height="82"
            rx="10"
            fill="var(--mk-2)"
            fillOpacity="0.55"
            transform="rotate(2 92 71)"
          />

          {/* Open notebook */}
          <g transform="rotate(1.5 90 70)">
            <rect
              x="40"
              y="26"
              width="96"
              height="82"
              rx="10"
              fill="var(--bg-surface)"
              stroke="var(--ink)"
              strokeWidth="2.5"
            />
            {/* Center fold */}
            <path d="M88 27 V107" stroke="var(--ink)" strokeWidth="2" />
            {/* Spiral rings */}
            <path
              d="M84 36 H92 M84 48 H92 M84 60 H92 M84 72 H92 M84 84 H92 M84 96 H92"
              stroke="var(--ink)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Highlighted text swipes */}
            <rect x="49" y="42" width="28" height="8" rx="3" fill="var(--mk-2)" fillOpacity="0.65" />
            <path d="M50 46 H75 M50 58 H74 M50 68 H68" stroke="var(--ink-soft)" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="98" y="54" width="28" height="8" rx="3" fill="var(--mk-5)" fillOpacity="0.5" />
            <path d="M99 44 H124 M99 58 H124 M99 70 H118" stroke="var(--ink-soft)" strokeWidth="2.2" strokeLinecap="round" />
            {/* Little A+ star doodle */}
            <path
              d="M62 84 L64.2 89 L69.5 89.4 L65.5 92.8 L66.8 98 L62 95.2 L57.2 98 L58.5 92.8 L54.5 89.4 L59.8 89 Z"
              fill="var(--mk-1)"
              stroke="var(--ink)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>

          {/* Floating hand-drawn pencil */}
          <g className="sk-anim-float" transform="translate(118 68) rotate(-32)">
            <rect
              x="0"
              y="0"
              width="42"
              height="12"
              rx="3"
              fill="var(--mk-1)"
              stroke="var(--ink)"
              strokeWidth="2.2"
            />
            <path
              d="M0 0 L-12 6 L0 12 Z"
              fill="var(--bg-canvas)"
              stroke="var(--ink)"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M-8 4 L-12 6 L-8 8 Z" fill="var(--ink)" />
            <rect
              x="36"
              y="0"
              width="8"
              height="12"
              rx="2"
              fill="var(--mk-8)"
              stroke="var(--ink)"
              strokeWidth="2.2"
            />
          </g>

          {/* Sparkles */}
          <g className="sk-anim-twinkle">
            <path
              d="M32 34 Q 33 40, 39 41 Q 33 42, 32 48 Q 31 42, 25 41 Q 31 40, 32 34 Z"
              fill="var(--mk-7)"
              stroke="var(--ink)"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      );

    case "tasks":
      // Sticky note checklist with washi tape, checkboxes & floating sparkles
      return (
        <svg
          width={size}
          height={height}
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <ellipse
            cx="90"
            cy="74"
            rx="62"
            ry="44"
            fill="var(--mk-3)"
            fillOpacity="0.14"
          />

          {/* Offset shadow */}
          <path
            d="M52 28 L134 25 L137 112 L55 115 Z"
            fill="var(--mk-3)"
            fillOpacity="0.48"
            transform="translate(4 5)"
          />

          {/* Sticky note body */}
          <path
            d="M50 26 L132 23 L135 110 L53 113 Z"
            fill="var(--bg-surface)"
            stroke="var(--ink)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Washi tape on top */}
          <g transform="rotate(-5 91 23)">
            <rect
              x="68"
              y="14"
              width="46"
              height="16"
              fill="var(--mk-6)"
              fillOpacity="0.6"
              stroke="var(--ink)"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          </g>

          {/* Checklist rows */}
          <rect x="64" y="42" width="13" height="13" rx="3" fill="var(--mk-3)" stroke="var(--ink)" strokeWidth="2" />
          <path d="M67 48.5 L70 51.5 L75 45" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M84 49 H120" stroke="var(--ink)" strokeWidth="2.3" strokeLinecap="round" />

          <rect x="64" y="64" width="13" height="13" rx="3" fill="var(--mk-2)" stroke="var(--ink)" strokeWidth="2" />
          <path d="M67 70.5 L70 73.5 L75 67" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M84 71 H116" stroke="var(--ink-soft)" strokeWidth="2.3" strokeLinecap="round" />

          <rect x="64" y="86" width="13" height="13" rx="3" fill="var(--bg-canvas)" stroke="var(--ink)" strokeWidth="2" strokeDasharray="3 2" />
          <path d="M84 93 H110" stroke="var(--ink-soft)" strokeWidth="2.3" strokeLinecap="round" strokeDasharray="4 4" />

          {/* Floating sparkles */}
          <g className="sk-anim-twinkle">
            <path
              d="M148 40 L150.8 46.5 L157.5 47 L152.3 51.5 L153.8 58 L148 54.5 L142.2 58 L143.7 51.5 L138.5 47 L145.2 46.5 Z"
              fill="var(--mk-2)"
              stroke="var(--ink)"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>
          <g className="sk-anim-twinkle-delay">
            <path
              d="M34 78 Q 35 84, 41 85 Q 35 86, 34 92 Q 33 86, 27 85 Q 33 84, 34 78 Z"
              fill="var(--mk-0)"
              stroke="var(--ink)"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      );

    case "events":
      // Hand-drawn calendar & aviation compass with festive pennant & stars
      return (
        <svg
          width={size}
          height={height}
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <ellipse
            cx="90"
            cy="74"
            rx="64"
            ry="44"
            fill="var(--sem-event)"
            fillOpacity="0.14"
          />

          {/* Calendar shadow */}
          <rect
            x="48"
            y="34"
            width="88"
            height="78"
            rx="14"
            fill="var(--mk-7)"
            fillOpacity="0.45"
            transform="rotate(-2 92 73)"
          />

          {/* Calendar body */}
          <g transform="rotate(-2 90 71)">
            <rect
              x="44"
              y="30"
              width="88"
              height="78"
              rx="14"
              fill="var(--bg-surface)"
              stroke="var(--ink)"
              strokeWidth="2.5"
            />
            {/* Colored header bar */}
            <path
              d="M45 47 H131 V42 C131 35, 126 31, 119 31 H57 C50 31, 45 35, 45 42 Z"
              fill="var(--mk-7)"
              fillOpacity="0.65"
              stroke="var(--ink)"
              strokeWidth="2.2"
            />
            {/* Binding rings */}
            <path d="M64 23 V36 M88 23 V36 M112 23 V36" stroke="var(--ink)" strokeWidth="3.2" strokeLinecap="round" />

            {/* Compass rose doodle in center of calendar */}
            <circle cx="88" cy="76" r="19" fill="var(--bg-canvas)" stroke="var(--ink)" strokeWidth="2.1" strokeDasharray="3 3" />
            <g className="sk-anim-float">
              <path
                d="M88 61 L93 74 L88 78 L83 74 Z"
                fill="var(--mk-0)"
                stroke="var(--ink)"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M88 91 L93 78 L88 74 L83 78 Z"
                fill="var(--mk-5)"
                stroke="var(--ink)"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <circle cx="88" cy="76" r="2.6" fill="var(--bg-surface)" stroke="var(--ink)" strokeWidth="1.6" />
            </g>
          </g>

          {/* Festive confetti & stars */}
          <g className="sk-anim-twinkle">
            <path
              d="M148 34 Q 149 41, 156 42 Q 149 43, 148 50 Q 147 43, 140 42 Q 147 41, 148 34 Z"
              fill="var(--mk-2)"
              stroke="var(--ink)"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </g>
          <g className="sk-anim-twinkle-delay">
            <path
              d="M32 54 L34.5 60 L41 60.5 L36 64.5 L37.5 70.5 L32 67 L26.5 70.5 L28 64.5 L23 60.5 L29.5 60 Z"
              fill="var(--mk-4)"
              stroke="var(--ink)"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </g>
          <path d="M144 96 q6 -5 12 0" stroke="var(--mk-1)" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case "search":
      // Hand-drawn magnifying glass inspecting floating notebook doodles
      return (
        <svg
          width={size}
          height={height}
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <ellipse
            cx="90"
            cy="74"
            rx="62"
            ry="44"
            fill="var(--accent)"
            fillOpacity="0.12"
          />

          {/* Floating mini page behind */}
          <g transform="rotate(-7 74 66)">
            <rect
              x="42"
              y="32"
              width="62"
              height="74"
              rx="10"
              fill="var(--bg-surface)"
              stroke="var(--ink)"
              strokeWidth="2.2"
              strokeDasharray="5 3"
            />
            <path
              d="M54 50 H92 M54 62 H86 M54 74 H78"
              stroke="var(--ink-soft)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>

          {/* Animated magnifying glass */}
          <g className="sk-anim-float">
            {/* Lens shadow */}
            <circle cx="101" cy="67" r="28" fill="var(--mk-5)" fillOpacity="0.35" />
            {/* Handle */}
            <path
              d="M119 85 L142 108"
              stroke="var(--ink)"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d="M119 85 L142 108"
              stroke="var(--mk-1)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Glass frame */}
            <circle
              cx="97"
              cy="63"
              r="28"
              fill="var(--bg-surface)"
              fillOpacity="0.88"
              stroke="var(--ink)"
              strokeWidth="2.8"
            />
            {/* Lens highlight arc */}
            <path
              d="M81 52 A 19 19 0 0 1 99 44"
              stroke="var(--mk-5)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Question/sparkle doodle inside lens */}
            <circle cx="97" cy="63" r="6" fill="var(--mk-2)" stroke="var(--ink)" strokeWidth="2" />
          </g>

          <g className="sk-anim-twinkle">
            <path
              d="M144 36 Q 145 42, 151 43 Q 145 44, 144 50 Q 143 44, 137 43 Q 143 42, 144 36 Z"
              fill="var(--mk-2)"
              stroke="var(--ink)"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      );
  }
};

export interface HeroBannerArtProps {
  className?: string;
}

/**
 * Playful animated aviation paper-plane trail, soft cloud & twinkling stars SVG accent
 * designed for the app header or LiveNowCard banner.
 */
export const HeroBannerArt: React.FC<HeroBannerArtProps> = ({ className }) => (
  <svg
    viewBox="0 0 260 68"
    fill="none"
    aria-hidden="true"
    className={className ? `sk-hero-art ${className}` : "sk-hero-art"}
    style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}
  >
    {/* Sweeping dotted aviation flight path */}
    <path
      d="M14 54 C 52 56, 78 24, 118 30 C 148 34, 140 52, 128 46 C 118 41, 130 22, 168 24 C 194 25, 208 22, 222 18"
      stroke="var(--accent)"
      strokeWidth="2.1"
      strokeDasharray="5 6"
      strokeLinecap="round"
      opacity="0.72"
      className="sk-anim-dash"
    />

    {/* Tiny hand-drawn cloud */}
    <g className="sk-anim-float">
      <path
        d="M28 32 H54 C58 32, 60.5 29, 59.5 26 C58.5 23, 55 21.5, 52 22.5 C50.5 18, 45.5 16, 41 18 C38 19.2, 36.5 22, 36.5 24 C32.5 23.8, 27.5 26.5, 28 32 Z"
        fill="var(--bg-surface)"
        stroke="var(--ink)"
        strokeWidth="1.8"
        strokeLinejoin="round"
        opacity="0.9"
      />
    </g>

    {/* Gliding paper plane */}
    <g className="sk-anim-plane">
      <path
        d="M214 21 L248 9 L236 36 L227 26.5 Z"
        fill="var(--mk-5)"
        stroke="var(--ink)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M227 26.5 L248 9"
        stroke="var(--ink)"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M227 26.5 L225 34 L232 29"
        fill="var(--mk-2)"
        stroke="var(--ink)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </g>

    {/* Twinkling stars along the sky */}
    <g className="sk-anim-twinkle">
      <path
        d="M94 12 L96 17 L101.5 17.5 L97.2 21 L98.5 26 L94 23 L89.5 26 L90.8 21 L86.5 17.5 L92 17 Z"
        fill="var(--mk-2)"
        stroke="var(--ink)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </g>
    <g className="sk-anim-twinkle-delay">
      <path
        d="M178 44 Q 178.8 49, 184 50 Q 178.8 51, 178 56 Q 177.2 51, 172 50 Q 177.2 49, 178 44 Z"
        fill="var(--mk-7)"
        stroke="var(--ink)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </g>
    <circle cx="152" cy="12" r="2.2" fill="var(--mk-0)" stroke="var(--ink)" strokeWidth="1.2" />
    <circle cx="66" cy="52" r="2" fill="var(--mk-3)" stroke="var(--ink)" strokeWidth="1.2" />
  </svg>
);
