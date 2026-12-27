import { useRef, useState, useSyncExternalStore, useEffect } from "react";
import {
  Menu,
  X,
  Phone,
  Landmark,
  Laptop,
  ArrowUpRight,
  Orbit,
  Scan,
  CircleAlert,
  Pause,
  Play,
} from "lucide-react";

export const pages = {
  home: "Home",
  steps: "First steps",
  case: "Story",
  payment: "Payments",
  events: "Other events",
  mode: "Mode",
  evidence: "Screenshot",
  processing: "Review status",
  error: "Run issues",
  compare: "Compare",
  record: "Case record",
  timeline: "Timeline",
  plan: "Action plan",
  draft: "Complaint",
  activity: "Activity",
  journey: "How it works",
};
export type Page = keyof typeof pages;
const orbit: Page[] = [
  "home",
  "case",
  "evidence",
  "compare",
  "timeline",
  "draft",
];
export const portal = "https://cybercrime.gov.in/";
export function go(page: Page) {
  window.location.hash = page;
}
function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}
function current(): Page {
  const key = location.hash.slice(1);
  return Object.hasOwn(pages, key) ? (key as Page) : "home";
}
export function usePage() {
  const page = useSyncExternalStore(subscribe, current, () => "home" as Page);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("main")?.focus({ preventScroll: true });
  }, [page]);
  return page;
}

export function Scanner({
  example = false,
  image = "",
}: {
  example?: boolean;
  image?: string;
}) {
  const [paused, setPaused] = useState(false);
  return (
    <div className="scan">
      <div className="receipt">
        {image ? (
          <div
            className="preview"
            role="img"
            aria-label="Attached screenshot"
            style={{ backgroundImage: "url(" + image + ")" }}
          />
        ) : (
          <>
            <b>
              <i>UPI</i>　Example payment
            </b>
            <div className="amount">₹4,275</div>
            <b>UPI · 13:42</b>
            <small>Ref MOCK58274</small>
          </>
        )}
        <span className={"beam " + (paused ? "paused" : "")} />
      </div>
      {example && (
        <>
          <span className="tag">
            <Scan /> Amount detected
          </span>
          <span className="tag warning">
            <CircleAlert /> Review needed
          </span>
        </>
      )}
      <button
        className="pause"
        onClick={() => setPaused(!paused)}
        aria-label={paused ? "Resume scan animation" : "Pause scan animation"}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </div>
  );
}

export function Header({ page }: { page: Page }) {
  const wheel = useRef<HTMLDialogElement>(null),
    panel = useRef<HTMLDialogElement>(null);
  const show = () => {
    wheel.current?.close();
    panel.current?.showModal();
  };
  function link(p: Page) {
    return (
      <a
        key={p}
        href={"#" + p}
        aria-current={page === p ? "page" : undefined}
        onClick={() => {
          wheel.current?.close();
          panel.current?.close();
        }}
      >
        {pages[p]}
      </a>
    );
  }
  return (
    <header>
      <button onClick={show}>
        <Menu /> Pages
      </button>
      <button
        className="brand"
        aria-label="Cyber Sahara — open Orbit"
        onClick={() => wheel.current?.showModal()}
      >
        <svg viewBox="0 0 42 48" fill="none" aria-hidden="true">
          <path
            d="M21 3Q12 8 4 8v17Q5 35 21 45Q37 35 38 25V8Q30 8 21 3Z"
            stroke="currentColor"
            strokeWidth="3"
          />
          <text x="9" y="29" fill="currentColor" fontSize="25">
            C
          </text>
          <text x="17" y="33" fill="currentColor" fontSize="24">
            S
          </text>
        </svg>
        Cyber Sahara
      </button>
      <button onClick={() => wheel.current?.showModal()}>
        <Orbit /> Orbit
      </button>
      <dialog
        ref={panel}
        aria-label="All pages"
        className="panel"
        onClick={(e) => {
          if (
            e.target === panel.current &&
            e.clientX > e.currentTarget.offsetWidth
          )
            e.currentTarget.close();
        }}
      >
        <button onClick={() => panel.current?.close()}>
          <X /> Close
        </button>
        {(Object.keys(pages) as Page[]).map((p) => (
          <div key={p}>
            {p === "home" ? (
              <h3>Start here</h3>
            ) : p === "case" ? (
              <h3>Your case</h3>
            ) : p === "processing" ? (
              <h3>Run</h3>
            ) : p === "compare" ? (
              <h3>Check details</h3>
            ) : p === "plan" ? (
              <h3>Response</h3>
            ) : null}
            {link(p)}
          </div>
        ))}
      </dialog>
      <dialog
        ref={wheel}
        aria-label="Orbit"
        className="orbit"
        onClick={(e) => {
          if (e.target === wheel.current) e.currentTarget.close();
        }}
      >
        <button aria-label="Close Orbit" onClick={() => wheel.current?.close()}>
          <X />
        </button>
        <nav>
          {orbit.map(link)}
          <button onClick={show}>All pages</button>
        </nav>
      </dialog>
    </header>
  );
}
export function Urgent() {
  return (
    <nav className="urgent" aria-label="Immediate help">
      <a href="tel:1930">
        <Phone />
        Call 1930
      </a>
      <a href="#steps">
        <Landmark />
        Contact your bank
      </a>
      <a href={portal} target="_blank" rel="noreferrer">
        <Laptop />
        Report online <ArrowUpRight />
      </a>
    </nav>
  );
}
