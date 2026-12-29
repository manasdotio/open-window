// The loose objects keep their proportions when the compartment changes width.
export function Coffee() {
  return (
    <svg viewBox="0 0 210 148" aria-hidden="true">
      <defs>
        <linearGradient id="glaze">
          <stop stopColor="#bc8058" />
          <stop offset=".14" stopColor="#fff0bf" />
          <stop offset=".44" stopColor="#f6d7a0" />
          <stop offset=".73" stopColor="#c49b7b" />
          <stop offset="1" stopColor="#815f5a" />
        </linearGradient>
      </defs>
      <ellipse cx="111" cy="118" rx="95" ry="24" fill="#41212b" opacity=".58" />
      <ellipse cx="99" cy="114" rx="94" ry="25" fill="#754937" />
      <ellipse
        cx="98"
        cy="110"
        rx="94"
        ry="25"
        fill="url(#glaze)"
        stroke="#ffdd9c"
        strokeWidth="3"
      />
      <ellipse
        cx="98"
        cy="112"
        rx="78"
        ry="17"
        fill="#865746"
        stroke="#734738"
        strokeWidth="2"
      />
      <ellipse cx="90" cy="109" rx="73" ry="16" fill="#e9b77b" />
      <path
        d="M132 40C209 6 187 96 138 89"
        fill="none"
        stroke="#875c4c"
        strokeWidth="18"
      />
      <path
        d="M140 38C207 12 175 87 140 85"
        fill="none"
        stroke="url(#glaze)"
        strokeWidth="12"
      />
      <path
        d="M148 34Q170 25 175 37"
        fill="none"
        stroke="#fff5ca"
        strokeWidth="3"
      />
      <path
        d="M38 26Q39 104 60 112Q94 125 128 112Q148 100 149 26"
        fill="url(#glaze)"
      />
      <path
        d="M41 70L49 75L62 60L75 86L97 56L108 73L112 69L125 86L144 68Q138 108 128 112Q94 125 60 112Q44 106 41 70"
        fill="#316162"
      />
      <path
        d="M46 89L56 78L74 99L89 86L98 92L123 70L132 83L146 64Q140 107 128 112Q94 125 60 112Q50 105 46 89"
        fill="#1d4247"
      />
      <circle cx="79" cy="60" r="7" fill="#d9794c" />
      <path
        d="M43 38Q48 90 57 101"
        fill="none"
        stroke="#fffcd9"
        opacity=".45"
        strokeWidth="5"
      />
      <ellipse
        cx="93.5"
        cy="26"
        rx="56"
        ry="15"
        fill="#876055"
        stroke="#ffeaba"
        strokeWidth="4"
      />
      <ellipse cx="94" cy="29" rx="52" ry="10" fill="#351b1a" />
      <path
        d="M48 29Q56 22 95 23M116 35l13-2"
        fill="none"
        stroke="#c48655"
        strokeWidth="2"
      />
    </svg>
  );
}

export function Notebook() {
  return (
    <svg viewBox="0 0 460 175" aria-hidden="true">
      <defs>
        <linearGradient id="stationery">
          <stop stopColor="#fddda9" />
          <stop offset=".37" stopColor="#ffedc4" />
          <stop offset=".5" stopColor="#c49573" />
          <stop offset=".55" stopColor="#f0c69b" />
          <stop offset=".86" stopColor="#efccad" />
          <stop offset="1" stopColor="#bd947a" />
        </linearGradient>
      </defs>
      <g transform="rotate(-3 230 88)" strokeLinejoin="round">
        <path
          d="M12 144L57 30 393 24 455 145Q450 166 423 163L233 167 20 161Z"
          fill="#3c2424"
          opacity=".6"
        />
        <path
          d="M7 137L55 19H396L450 142Q456 151 445 151L230 155 9 147Z"
          stroke="#193339"
          strokeWidth="7"
          fill="#376067"
        />
        <path
          d="M17 125L55 28H391L441 132V145Q320 132 230 154Q126 132 17 141Z"
          fill="#b38159"
          stroke="#5d3733"
          strokeWidth="2"
        />
        <path
          d="M18 136Q159 126 229 149Q323 127 439 140M19 131Q159 121 229 144Q323 122 439 135"
          fill="none"
          stroke="#eec292"
          strokeWidth="2"
        />
        <path
          d="M17 127L60 15Q166 1 228 24Q309 6 389 17L441 133Q347 116 229 140Q151 112 17 127"
          fill="url(#stationery)"
          stroke="#d7ab78"
        />
        <path d="M228 24L229 140" stroke="#775047" opacity=".6" />
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            transform={`translate(0 ${i * 9})`}
            d={`M${74 - i * 3} 24 Q151 13 215 34 M242 34Q320 17 ${377 + i * 4} 27`}
            fill="none"
            stroke="#865444"
            opacity=".32"
          />
        ))}
        <g fill="none" stroke="#654b41" strokeWidth="1.6" opacity=".78">
          <path d="M75 24l6-5-1 4 5-2 1 2 4-3 4 1 6-4 2 3 8-1m6 0q7-8 5 0l12-2 4 3 4-2 2 1 7-3 5 4 13-2" />
          <path d="M70 33l7-4-1 3 6-1 5-4-2 4 8-2 3-2 2 2 6-3 5 2 6-1m6 0l5-3 1 3 5-1 2 2 7-1 4-4-1 5 9-3 3 3 7-1m6 1 6 2 6-3 2 4 9-2" />
          <path d="M69 42l10-2 6-3-1 4 12-5 2 2 4-1 6 2 7-5 2 2 5-2 1 3 7-2 6 1" />
          <path d="M236 64q40-24 85-17l-17-7 12 7-11 2" strokeDasharray="4 3" />
        </g>
        <g
          transform="translate(154 80) rotate(12) scale(1 .72)"
          stroke="#b95f47"
          strokeWidth="2"
          opacity=".78"
          fill="none"
        >
          <circle r="31" />
          <circle r="27" />
          <path d="M-25 8L-9 -7 -5 -3 3 -15 25 8ZM-16 14H16M-10 19H10" />
          <circle cx="-11" cy="-14" r="4" />
        </g>
        <path d="M228 136L239 174L244 166L253 169L235 135Z" fill="#af432a" />
        <g transform="translate(267 98) rotate(-16)">
          <rect
            width="145"
            height="12"
            y="4"
            rx="6"
            fill="#543632"
            opacity=".45"
          />
          <rect width="144" height="12" rx="6" fill="#213139" />
          <path d="M3 3H137" stroke="#697976" strokeWidth="2" />
          <path
            d="M48 0V12M53 0V12M7 0V12M9 7H38"
            stroke="#dca464"
            strokeWidth="3"
          />
        </g>
        <path d="M361 19L373 9 381 16 390 9 418 84 398 86Z" fill="#c86749" />
        <path d="M362 20L386 16 418 86 391 80Z" fill="#79422e" opacity=".32" />
      </g>
    </svg>
  );
}

export function Guidebooks() {
  return (
    <svg viewBox="0 0 260 150" aria-hidden="true">
      <path
        d="M14 117L95 79 259 108 231 146 54 137Z"
        fill="#412229"
        opacity=".6"
      />
      <g transform="rotate(4 120 90)">
        <path
          d="M16 80L65 34 241 47 245 94 209 134 19 130Q6 112 16 80"
          fill="#162d36"
        />
        <path d="M20 85L63 36 243 50 206 89" fill="#698485" />
        <path d="M210 94L241 56 242 91 210 128" fill="#c29b7d" />
        <path d="M18 85L203 89 206 131 20 127Q7 115 18 85" fill="#35565c" />
        <path
          d="M33 85V127M42 85V127M177 88V131M186 88V131M80 107H146"
          fill="none"
          stroke="#d1a265"
          strokeWidth="3"
        />
      </g>
      <path
        d="M27 65L67 13 226 10 242 80 51 89Z"
        fill="#412223"
        opacity=".55"
      />
      <path
        d="M22 48L59 6 223 13 234 48 202 80 27 83Q14 70 22 48"
        fill="#6e3430"
      />
      <path d="M22 47L59 5 223 13 196 46" fill="#d48b55" />
      <path d="M198 49L221 17 230 47 202 74" fill="#edc88d" />
      <path d="M23 47L196 46 201 79 27 81Q16 64 23 47" fill="#a64c36" />
      <path d="M34 52H188M36 76L191 74" stroke="#e59e5d" strokeWidth="2" />
      <path
        d="M46 47V80M50 47V80M172 47V80M176 47V80"
        stroke="#ecab61"
        strokeWidth="2"
      />
      <g transform="translate(64 25) rotate(-6) skewX(-26)">
        <rect width="132" height="40" rx="2" fill="#66362e" opacity=".37" />
        <rect width="129" height="36" rx="2" fill="#fae2ad" />
        <path d="M0 4H129V10H0" fill="#33716e" />
        <path d="M98 0V36" strokeDasharray="3 2" stroke="#764932" />
        <path d="M9 17H69M9 23H45M9 28H73" stroke="#85614a" strokeWidth="2" />
        <circle
          cx="87"
          cy="19"
          r="11"
          stroke="#bb5c46"
          strokeWidth="2"
          fill="none"
        />
      </g>
    </svg>
  );
}
