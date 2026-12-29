import type { ReactNode } from "react";

function Drawing({ children }: { children: ReactNode }) {
  return (
    <svg
      className="drawing"
      viewBox="0 0 40 40"
      aria-hidden="true"
      fill="none"
      stroke="#533d31"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function Railcar() {
  return (
    <Drawing>
      <path d="M15 29 8 38m17-9 7 9M11 35h18" />
      <rect x="7" y="3" width="26" height="28" rx="6" fill="#42606b" />
      <rect x="10" y="9" width="20" height="11" rx="2" fill="#ffd496" />
      <path d="M20 10v9M16 6h8" />
      <circle cx="13" cy="25" r="2.6" fill="#fff3af" />
      <circle cx="27" cy="25" r="2.6" fill="#fff3af" />
    </Drawing>
  );
}
export function Koi() {
  return (
    <Drawing>
      <path d="M11 13Q18 1 24 11l-3 6m6 4q-1 14-9 10l-3-5" fill="#ffa25c" />
      <path d="M28 19q1-8 10-8l-3 8q5 6 3 8-8 1-10-8" fill="#ff9761" />
      <path d="M30 19C25 7 7 6 2 20c-3 11 18 15 28-1Z" fill="#fffdf1" />
      <path
        d="M6 14q4 4 8 2t2-6q-5 0-10 4M22 12q-5 3-2 7t-2 9q6-2 11-9Z"
        fill="#fc794b"
        stroke="none"
      />
      <path d="M14 22q4-2 6 1-3 4-6 2" fill="#ffc07b" strokeWidth="1.3" />
      <circle cx="9" cy="20" r="2" fill="#422920" stroke="none" />
      <ellipse cx="10" cy="24" rx="2.5" ry="1.3" fill="#ffab9c" stroke="none" />
      <path d="M2 23q2 1 3-1" />
    </Drawing>
  );
}

export function Lotus() {
  return (
    <Drawing>
      <ellipse cx="20" cy="29" rx="18" ry="6" fill="#92c37e" stroke="#42644a" />
      <path
        d="M16 26Q3 26 4 12q8 1 15 8m4 6q13 0 13-14-8 0-15 8"
        fill="#ffb2be"
        stroke="#944c55"
      />
      <path d="M20 27Q7 20 20 4q13 16 0 23Z" fill="#ffd2da" stroke="#944c55" />
      <path
        d="M20 28Q6 30 2 19q13-1 18 9 5-10 18-9-5 11-18 9Z"
        fill="#ff8ca3"
        stroke="#944c55"
      />
      <path d="M20 27v-8" stroke="#e67c93" />
    </Drawing>
  );
}

export function Feed() {
  return (
    <Drawing>
      <g fill="#e39649">
        <circle cx="9" cy="17" r="4.3" />
        <circle cx="17" cy="14" r="5" />
        <circle cx="25" cy="15" r="4" />
        <circle cx="31" cy="18" r="4" />
        <circle cx="21" cy="19" r="4" />
        <circle cx="30" cy="6" r="2.5" />
      </g>
      <path d="M4 20q2 15 16 15t16-15" fill="#ffad70" />
      <rect x="2" y="18" width="36" height="5" rx="2.5" fill="#ffe5ac" />
      <path
        d="M20 32c-10-6-2-9 0-5 3-4 10 0 0 5Z"
        fill="#fff6dc"
        stroke="none"
      />
    </Drawing>
  );
}

export function Rain() {
  return (
    <Drawing>
      <path
        d="M11 26C-1 26-1 11 10 11c4-12 20-9 21 2 10 1 9 13-1 13Z"
        fill="#c4e6fa"
        stroke="#3a5263"
      />
      <path d="M7 18q0-3 4-3m4-3q2-4 6-4" stroke="white" strokeWidth="3" />
      <path d="m11 30-2 4m12-4-3 6m13-6-2 4" stroke="#417da6" strokeWidth="3" />
      <path d="M15 18v1m10-1v1m-7 1q2 3 4 0" />
    </Drawing>
  );
}

export function Water() {
  return (
    <Drawing>
      <path
        d="M20 3Q10 15 10 20a10 10 0 0 0 20 0q0-5-10-17Z"
        fill="#79d6df"
        stroke="#375f69"
      />
      <path d="M15 20q0-2 2-5" stroke="#fff" strokeWidth="3.5" />
      <path
        d="M6 26q-9 4 3 8 11 3 22 0 12-4 3-8"
        stroke="#368a93"
        strokeWidth="2.4"
      />
    </Drawing>
  );
}

export function Cabin() {
  return (
    <Drawing>
      <path d="M6 19v16h28V19L20 7Z" fill="#ffcd8c" />
      <path d="M26 12V5h5v11M3 18 20 3l17 15-3 4L20 10 6 22Z" fill="#f18465" />
      <path d="M11 35V23h8v12" fill="#be7552" />
      <path d="M24 23h6v6h-6Z" fill="#fff1ae" />
    </Drawing>
  );
}

export function Lamp() {
  return (
    <Drawing>
      <path d="M20 18v14m-8 3q0-5 8-5t8 5Z" fill="#c9946e" />
      <circle cx="20" cy="19" r="6" fill="#ffdc70" />
      <path d="M6 20 12 5h16l6 15Z" fill="#ffaf7d" />
      <path d="m16 9-2 7" stroke="#ffedd0" strokeWidth="3" />
      <path d="M30 20v7" />
      <circle cx="30" cy="27" r="1.5" fill="#ffdc70" />
    </Drawing>
  );
}

export function RecordDisc() {
  return (
    <Drawing>
      <circle cx="20" cy="20" r="17" fill="#475264" />
      <circle cx="20" cy="20" r="8" fill="#ff9d88" />
      <circle cx="20" cy="20" r="2" stroke="none" fill="#fff6dc" />
      <path
        d="M8 17q1-5 7-8m17 14q-1 5-7 8"
        stroke="#c4d2e1"
        strokeWidth="2.5"
      />
    </Drawing>
  );
}

export function Lantern() {
  return (
    <Drawing>
      <path d="M20 2v7m0 21v8m-3-5v4m6-4v4" />
      <rect x="12" y="5" width="16" height="27" rx="2" fill="#c68d51" />
      <rect x="6" y="8" width="28" height="21" rx="9" fill="#ff9067" />
      <ellipse
        cx="20"
        cy="18.5"
        rx="7"
        ry="10.5"
        fill="#ffcf73"
        stroke="#be603c"
      />
    </Drawing>
  );
}

export function Rake() {
  return (
    <Drawing>
      <g transform="rotate(35 20 20)" fill="#eba966">
        <rect x="17.5" y="1" width="5" height="25" rx="2" />
        <path d="M6 24h28v10h-4v-6h-4v6h-4v-6h-4v6h-4v-6h-4v6H6Z" />
      </g>
    </Drawing>
  );
}

export function AddStone() {
  return (
    <Drawing>
      <path
        d="M3 27c0-8 8-17 16-16s14 10 14 16-7 8-15 8S3 33 3 27Z"
        fill="#91968b"
      />
      <path
        d="M4 26q10 6 19 1l8-5q6 13-13 12Q3 34 4 26Z"
        fill="#626b66"
        stroke="none"
      />
      <path d="M9 22q3-6 9-6" stroke="#e1dfc9" strokeWidth="3" />
      <circle cx="29" cy="12" r="9" fill="#c3e7c5" />
      <path d="M25 12h8m-4-4v8" strokeWidth="2.5" />
    </Drawing>
  );
}

export function Stylus() {
  return (
    <Drawing>
      <path d="m5 26 22-22q2-2 5 0l4 4q2 3 0 5L14 35 3 37Z" fill="#ffcf75" />
      <path d="m22 9 5-5q2-2 5 0l4 4q2 3 0 5l-5 5Z" fill="#ffa19a" />
      <path d="m5 26 9 9-11 2Z" fill="#fff2cf" />
      <path d="m5 32 3 3-5 2Z" fill="#533d31" />
    </Drawing>
  );
}

export function Smooth() {
  return (
    <Drawing>
      <path
        d="M10 35 3 28q-2-2 0-5L21 5q2-2 5 0l10 10q2 2 0 5L21 35Z"
        fill="#ffa29e"
      />
      <path d="M10 35 3 28q-2-2 0-5l6-6 15 15-3 3Z" fill="#a5d9d4" />
      <path d="M19 35h18" />
    </Drawing>
  );
}

export function Breeze() {
  return (
    <Drawing>
      <path
        d="M4 15h14a5 5 0 1 0-5-5M8 21h24a5 5 0 1 0-5-5M3 27h19a5 5 0 1 1-5 5"
        stroke="#487b86"
        strokeWidth="3.6"
      />
    </Drawing>
  );
}

export function River() {
  return (
    <Drawing>
      <path d="M2 23 15 5l7 11 6-8 10 15" fill="#8bbf8a" stroke="#42644a" />
      <path d="m10 12 5-7 4 7-4-2Z" fill="#fff" stroke="none" />
      <path
        d="M3 23h22q10 3-4 6-7 2 14 6H9q-8-4 6-8 7-2-12-4Z"
        stroke="#375f69"
        fill="#86d3e6"
      />
    </Drawing>
  );
}
