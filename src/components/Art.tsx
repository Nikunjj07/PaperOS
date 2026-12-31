const ink = "#41332b",
  red = "#c6523c",
  gold = "#edb853",
  blue = "#7d9fa7",
  cream = "#fff2d5",
  green = "#7f9982";
function Star({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      fill={gold}
      d="M0 -8Q1 -1 6 0Q1 1 0 8Q-1 1 -6 0Q-1 -1 0 -8Z"
    />
  );
}
function Heart() {
  return <path fill={red} d="M0 8C-22 -4 -6 -14 0 -6C7 -15 21 -4 0 8Z" />;
}
export function Art({ id }: { id: number }) {
  return (
    <svg
      aria-hidden
      className="art"
      viewBox="0 0 160 112"
      fill="none"
      stroke={ink}
      strokeWidth="1.9"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse
        cx="80"
        cy="99"
        rx="46"
        ry="4"
        stroke="none"
        fill="#753819"
        opacity=".12"
      />
      {id === 0 && (
        <>
          <g transform="rotate(-9 80 60)">
            <path fill="#d69b66" d="M33 42L75 9Q79 6 84 10L128 42V94H33Z" />
            <path fill={cream} d="M42 24L116 21L119 82H43Z" />
            <path
              d="M54 37l31 -1M54 45l49 -2M54 53l41 -1M55 61l32 -1"
              stroke="#845e43"
              strokeWidth="1.5"
            />
            <path fill="#efc088" d="M33 42l48 32 47-32v52H33Z" />
            <path fill="#f5cf99" d="M33 94l42-32q5-4 10 0l43 32Z" />
            <path
              d="M37 90l34-25m20 1l34 24M36 47v37"
              strokeWidth="1"
              stroke="#96623d"
            />
            <g transform="translate(81 69) scale(1.12)">
              <Heart />
            </g>
          </g>
          <Star x={24} y={30} />
          <Star x={130} y={19} s={0.72} />
          <path d="M135 35l7-4m-5 10h9M26 62l-8-4" />
        </>
      )}
      {id === 1 && (
        <>
          <g transform="rotate(7 80 58)">
            <rect x="27" y="31" width="106" height="60" rx="7" fill="#514c43" />
            <rect x="38" y="25" width="17" height="8" rx="2" fill={red} />
            <path
              fill="#e9d9b8"
              d="M27 50V37q0-6 6-6h26l6-12h30l7 12h24q7 0 7 7v12Z"
            />
            <path fill="#e9d9b8" d="M27 82h106v5q0 5-6 5H33q-6 0-6-6Z" />
            <rect x="107" y="36" width="17" height="9" rx="2" fill={blue} />
            <rect x="72" y="24" width="17" height="8" rx="2" fill="#46423d" />
            <path
              d="M34 55h12m-12 4h9m-9 4h8m-8 4h8m-8 4h8"
              stroke="#97866d"
              strokeWidth="1.3"
            />
            <circle cx="79" cy="60" r="30" fill={cream} />
            <circle cx="79" cy="60" r="25" fill="#544b41" />
            <circle cx="79" cy="60" r="19" fill={blue} />
            <circle cx="79" cy="60" r="13" fill="#304653" />
            <path d="M71 56q3-6 9-6m5 17l3-3" stroke="white" strokeWidth="3" />
            <circle cx="42" cy="41" r="4" fill={red} />
            <path d="M115 52v28m5-28v28m5-28v28" strokeWidth="5" stroke={red} />
            <path d="M120 52v28" strokeWidth="5" stroke={gold} />
            <path d="M125 52v28" strokeWidth="5" stroke={blue} />
          </g>
          <Star x={33} y={15} />
          <Star x={128} y={20} s={0.75} />
          <path d="M18 18l6 6m-11 4 8 3" />
        </>
      )}
      {id === 2 && (
        <>
          <path
            d="M18 70C29 31 66 67 35 79C15 87 27 48 56 58C80 66 85 100 113 87Q126 82 135 90"
            strokeWidth="2.4"
            strokeDasharray="3 4"
          />
          <path d="M61 85Q32 93 51 98T112 96" strokeWidth="2.2" />
          <g transform="rotate(39 88 54)">
            <path d="M78 15h20v76l-10 16-10-16Z" fill={gold} />
            <path d="M92 20h6v70l-6-2Z" fill="#d48838" stroke="none" />
            <path d="M78 91l6-4 4 4 5-4 5 4-10 16Z" fill={cream} />
            <path d="M84 101l4 6 4-6Z" fill={ink} />
            <path d="M84 28v58m9-58v58M81 35v32" strokeWidth="1.3" />
            <rect x="78" y="0" width="20" height="20" rx="5" fill="#db7964" />
            <path d="M77 14h22v12H77Zm0 4h22m-22 4h22" fill="#aac3bc" />
          </g>
          <path
            d="M48 21l4 9 11 1-8 7 2 10-10-6-9 5 3-11-7-7 10 1Z"
            fill={gold}
          />
          <g transform="translate(118 67) rotate(16) scale(.86)">
            <Heart />
          </g>
          <Star x={78} y={17} s={0.72} />
          <Star x={137} y={45} />
          <Star x={92} y={72} s={0.7} />
        </>
      )}
      {id === 3 && (
        <>
          <g transform="rotate(9 80 54)">
            <path fill="#edd8ae" d="M29 21h106v70H29Z" />
            <path d="M38 30h86m-86 7h67" />
          </g>
          <g transform="rotate(-8 80 58)">
            <path fill={cream} d="M24 25h108v70H24Z" />
            <path fill="#b3ccc5" d="M30 31h96v50H30Z" />
            <circle cx="91" cy="46" r="10" fill="#ec9b53" strokeWidth="1.2" />
            <path fill={green} d="M30 71l26-31 21 21 11-8 19 15 19-11v24H30Z" />
            <path fill={cream} d="M44 54l12-14 15 15-11-4-4 5-3-6Z" />
            <path fill="#63847a" d="M30 76l23-14 23 7 25-6 25 10v8H30Z" />
            <path d="M32 80l40-10 31 11" fill={blue} />
            <path
              d="M69 35q4-1 6 3 1-4 6-4m-44 7h7m-7 46h38"
              strokeWidth="1.4"
            />
            <path fill={red} d="M105 27h23v28h-23Z" />
            <path d="M109 31h15v20h-15Z" stroke={cream} strokeDasharray="2 3" />
            <path d="M113 44l4-8 4 8Z" fill={cream} stroke="none" />
          </g>
          <Star x={19} y={23} />
          <path d="M139 69l7-3m-6 10 9 2" />
        </>
      )}
      {id === 4 && (
        <>
          <g transform="rotate(-8 77 61)">
            <rect x="24" y="32" width="106" height="62" rx="6" fill="#47646a" />
            <rect x="24" y="29" width="106" height="62" rx="6" fill={blue} />
            <rect x="31" y="35" width="92" height="40" rx="4" fill={cream} />
            <path d="M33 58h88" stroke={red} strokeWidth="6" />
            <path d="M33 64h88" stroke={gold} strokeWidth="6" />
            <rect x="48" y="49" width="58" height="21" rx="10" fill="#453f38" />
            <rect x="69" y="56" width="16" height="7" fill="#c9b597" />
            {[59, 95].map((x) => (
              <g key={x}>
                <circle cx={x} cy="59.5" r="7" fill={cream} />
                <circle
                  cx={x}
                  cy="59.5"
                  r="4"
                  strokeDasharray="2 3"
                  strokeWidth="3"
                />
              </g>
            ))}
            <path d="M49 90l4-11h48l5 11Z" fill="#87a8ac" />
            <path d="M42 43h61m-40 42h2m24 0h2m-58-2h1m85 0h1" />
          </g>
          <path d="M39 25V12l15-4v13m66 0V7l7 4" strokeWidth="2.6" />
          <g fill={ink}>
            <ellipse cx="35" cy="25" rx="4" ry="3" />
            <ellipse cx="50" cy="21" rx="4" ry="3" />
            <ellipse cx="116" cy="21" rx="4" ry="3" />
          </g>
          <Star x={87} y={13} />
          <Star x={143} y={59} />
        </>
      )}
      {id === 5 && (
        <>
          <g transform="rotate(8 80 54)">
            <path
              d="M54 17C54 49 75 46 75 56S54 66 54 92H106C106 66 85 66 85 56S106 49 106 17Z"
              fill="#d6e3dc"
            />
            <path
              d="M80 54Q78 45 62 35Q69 32 80 35T98 35Q84 46 80 54ZM59 89Q66 82 80 78Q93 81 101 89Z"
              fill={gold}
              strokeWidth="1.4"
            />
            <path d="M80 54v23" strokeDasharray="1 4" />
            <path
              d="M61 24l2 6m6 36q-6 3-8 12"
              stroke="white"
              strokeWidth="3"
            />
            {[10, 91].map((y) => (
              <g key={y}>
                <rect
                  x="47"
                  y={y}
                  width="66"
                  height="9"
                  rx="3"
                  fill="#b36e48"
                />
                <path d={`M52 ${y + 4}h45`} stroke="#edbb7a" />
              </g>
            ))}
          </g>
          <Star x={41} y={35} />
          <Star x={112} y={69} />
          <Star x={128} y={41} s={0.65} />
          <path
            d="M34 68q-17-15 6-21m78 7q31 24-2 29M31 76l6-1"
            strokeDasharray="3 5"
          />
        </>
      )}
      {id === 6 && (
        <>
          <g transform="rotate(-7 80 60)">
            <path fill="#efc786" d="M42 44h77v52H42Z" />
            <path d="M43 51h75v6H43Z" fill="#cb9154" stroke="none" />
            <path d="M72 49h16v47H72Z" fill={red} />
            <path
              fill={red}
              d="M80 35Q43 35 53 15Q66 3 80 34Q92 1 106 16Q115 34 80 35Z"
            />
            <path d="M73 31Q47 24 64 21ZM87 31Q111 20 97 21Z" fill="#712f24" />
            <rect x="37" y="34" width="87" height="17" rx="2" fill="#f8d697" />
            <path d="M71 34h18v17H71Z" fill={red} />
            <path d="M76 55v37m-29-5v4h12m33-40h22" strokeWidth="1" />
            <path d="M55 61v8m-4-4h8m46 9v8m-4-4h8" stroke="#985832" />
          </g>
          <Star x={30} y={30} />
          <Star x={128} y={15} s={0.7} />
          <Star x={139} y={60} />
          <path d="M34 79l-8 1m6-7-6-4m108-28 7-6M42 15l-4-5" />
        </>
      )}
      {id === 7 && (
        <>
          <g transform="rotate(-7 80 60)">
            <path
              d="M26 30l36 9 36-10 36 10v58l-36-10-36 10-36-9Z"
              fill={cream}
            />
            <path d="M62 39l36-10v58L62 97Z" fill="#e7d4aa" stroke="none" />
            <path
              d="M27 34l28 7-5 13-23 4ZM100 63l33 8v24l-33-9Z"
              fill="#a5bc91"
              stroke="none"
            />
            <path
              d="M27 78Q53 57 67 69T103 55T133 50"
              stroke={blue}
              strokeWidth="7"
            />
            <path
              d="M62 39v58m36-68v58M34 43l17 42m65-47-9 46"
              strokeWidth="1.2"
            />
            <path
              d="M40 73Q25 56 60 60T85 76T110 55"
              strokeDasharray="3 5"
              strokeWidth="2.4"
            />
            <path d="M36 70l9 9m0-9-9 9" stroke={red} strokeWidth="3" />
          </g>
          <path
            d="M105 57Q86 36 86 26a19 19 0 1 1 38 0q0 10-19 31Z"
            fill={red}
          />
          <circle cx="105" cy="26" r="8" fill={cream} />
          <path d="M92 24q1-8 9-11" stroke={cream} />
          <Star x={46} y={21} />
          <Star x={141} y={21} s={0.7} />
        </>
      )}
      {id === 8 && (
        <>
          <g transform="rotate(-23 48 28)">
            <circle cx="48" cy="28" r="15" fill={gold} />
            <path d="M36 20q11 5 24 1m-23 16q12-3 22 0" stroke="#b9743b" />
            <path
              d="M34 23c-34 3-8 13 14 13s49-10 14-13l1 4q12 2-15 4-29-2-15-4Z"
              fill={cream}
            />
          </g>
          <path d="M79 52L49 98h7l24-35 23 35h7L83 52Z" fill="#ca915b" />
          <path d="M80 61v36m-16-17h32" strokeWidth="3" />
          <g transform="rotate(-27 80 48)">
            <path d="M23 44h44v10H23z" fill={gold} />
            <path d="M39 40h44v18H39Z" fill={blue} />
            <path d="M60 37l66-5v34l-66-5Z" fill="#516774" />
            <path
              d="M62 37h7v24h-7ZM114 33h9v32h-9ZM20 41h7v16h-7Z"
              fill={gold}
            />
            <ellipse cx="126" cy="49" rx="7" ry="17" fill="#abcfd0" />
            <path d="M124 41l2 8M76 41l29-2" stroke={cream} />
          </g>
          <circle cx="80" cy="58" r="7" fill={gold} />
          <circle cx="80" cy="58" r="2" fill={ink} />
          <Star x={87} y={16} />
          <Star x={132} y={65} />
          <Star x={26} y={51} s={0.65} />
        </>
      )}
      {id === 9 && (
        <>
          <g transform="rotate(-6 80 63)">
            <path
              d="M25 34q27-5 55 6 27-11 55-6v64q-27-6-55 2-26-8-55-2Z"
              fill={red}
            />
            <path
              d="M29 26q29-5 51 9 24-14 51-9v66q-25-5-51 6-25-11-51-6Z"
              fill={cream}
            />
            <path
              d="M80 35v63M35 33q22-2 39 6v20l-39-4ZM86 67l39-5v23l-39 5Z"
              fill={blue}
            />
            <path d="M35 60l39 4v25l-39-4Z" fill={gold} />
            <path d="M42 85l9-11 6 4 9-9 8 7v13Z" fill={green} />
            <path d="M87 41l37-6v21l-37 5Z" fill="#e19a78" />
            <path
              d="M39 40l12 7m-13 1 15 2m42 23 20 9m-12-12 18 6"
              strokeWidth="1.4"
            />
          </g>
          <path
            d="M65 32C42 11 79 2 100 9c27 9 14 30-10 30l-14 11 1-12q-7-1-12-6Z"
            fill="white"
          />
          {[76, 87, 98].map((x) => (
            <circle key={x} cx={x} cy="23" r="2" fill={ink} />
          ))}
          <g transform="translate(110 70) rotate(-8) scale(.85)">
            <Heart />
          </g>
          <Star x={21} y={22} />
          <Star x={140} y={49} />
        </>
      )}
    </svg>
  );
}
export function Postmarks() {
  return (
    <>
      <svg
        className="plane"
        viewBox="0 0 240 130"
        aria-hidden
        stroke="#605749"
        fill="none"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M-5 100Q58 135 99 97C139 57 83 58 86 85S149 114 174 65"
          strokeDasharray="5 6"
        />
        <g transform="rotate(-12 183 52)" stroke="#41483f" strokeWidth="2">
          <path d="M138 43L224 20 185 82 170 57Z" fill="#fbf3dd" />
          <path d="M170 57l54-37-46 44-9 10Z" fill="#9cb8b6" />
          <path d="M169 74l11-4-2-6Z" fill="#64858b" />
          <path d="M148 43l36-9" strokeWidth="1" />
        </g>
      </svg>
      <svg
        className="mark"
        aria-hidden
        viewBox="0 0 205 126"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      >
        <g transform="rotate(13 85 64)">
          <circle cx="70" cy="65" r="49" />
          <circle cx="70" cy="65" r="45" strokeWidth="1" />
          <circle cx="70" cy="65" r="30" />
          <path id="toparc" d="M33 66a37 37 0 1 1 74 0" stroke="none" />
          <path id="bottomarc" d="M29 65a41 41 0 0 0 82 0" stroke="none" />
          <g
            fontFamily="monospace"
            fontWeight="bold"
            fontSize="12"
            letterSpacing="2"
            fill="currentColor"
            stroke="none"
          >
            <text>
              <textPath href="#toparc" startOffset="50%" textAnchor="middle">
                PAPER OS
              </textPath>
            </text>
            <text>
              <textPath href="#bottomarc" startOffset="50%" textAnchor="middle">
                AIR MAIL
              </textPath>
            </text>
            <text x="27" y="70">
              ★
            </text>
            <text x="102" y="70">
              ★
            </text>
          </g>
          <circle cx="70" cy="65" r="21" />
          <ellipse cx="70" cy="65" rx="10" ry="21" />
          <path d="M49 65h42M70 44v42M52 54q18 8 36 0M52 76q18-8 36 0" />
          {[0, 8, 16, 24].map((n) => (
            <path
              key={n}
              transform={`translate(0 ${n})`}
              d="M105 40c32-25 54 14 88-14"
              strokeWidth="2.2"
            />
          ))}
        </g>
      </svg>
    </>
  );
}
