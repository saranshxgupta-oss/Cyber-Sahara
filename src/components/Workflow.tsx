"use client";
import { Header, Scanner, Urgent, go, portal, usePage, pages } from "./Shell";
import {
  Laptop,
  Sparkles,
  Cpu,
  PenTool,
  Lightbulb,
  ArrowRight,
  ShieldCheck,
  Phone,
  Landmark,
  Globe,
  Clock,
  ArrowLeftRight,
  CheckCircle,
  CircleAlert,
  FileText,
  ImageIcon,
  Leaf,
  Pencil,
} from "lucide-react";
import { useState, useRef } from "react";
import {
  emptyCase,
  type Incident,
  type CaseData,
} from "@/lib/incidents/workflow";
type Result = {
  mode: string;
  provider?: string;
  caseRecord: Incident;
  missing: string[];
  conflicts: string[];
  timeline: { when: string; event: string }[];
  plan: string[];
  complaint: string;
  sources: { title: string; url: string; detail: string }[];
  summary?: string;
  activity: { name: string; outcome: string }[];
};
const inputs: [keyof CaseData, string, string][] = [
  ["description", "What happened?", "textarea"],
  ["amount", "Transaction amount (₹)", "text"],
  ["date", "Transaction date", "date"],
  ["time", "Transaction time", "time"],
  ["bank", "Bank or payment provider", "text"],
  ["method", "Payment method", "text"],
  ["reference", "Transaction reference", "text"],
  ["recipient", "Recipient details", "text"],
  ["additional", "Additional information or corrections", "textarea"],
];
export default function Workflow() {
  const [data, setData] = useState<Incident>({ ...emptyCase });
  const [result, setResult] = useState<Result | null>(null);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState("synthetic");
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const payments = [data, ...(data.transactions ?? [])];
  const events = data.events ?? [];
  const [reading, setReading] = useState(false);
  const [filename, setFilename] = useState("");
  function edit(patch: Partial<Incident>) {
    setData({ ...data, ...patch });
    setDirty(true);
    setError("");
  }
  function change(i: number, key: keyof CaseData, value: string) {
    if (!i) edit({ [key]: value });
    else
      edit({
        transactions: payments
          .slice(1)
          .map((p, j) => (j === i - 1 ? { ...p, [key]: value } : p)),
      });
  }
  const hasDetails=(payment:CaseData)=>inputs.some(([key])=>payment[key].trim());
  const empty=!payments.some(hasDetails)&&!events.length&&!image;
  const [example,setExample]=useState(false);
  function loadExample(){
    if(!empty||locked||result)return;
    setExample(true);
    edit({...emptyCase,description:"I noticed a UPI payment I did not recognise after a suspicious call.",amount:"4275",method:"UPI",time:"13:42",date:"2026-12-10",reference:"MOCK58274",events:[{event:"Suspicious call",date:"2026-12-10",time:"13:30"},{event:"Contacted bank",date:"2026-12-10",time:"14:10"}]});
  }
  async function run() {
    if(empty){go("case");return}
    if(events.some(e=>!e.event.trim())){go("events");return}
    if(payments.slice(1).some(p=>!hasDetails(p))){setError("Complete or remove the empty additional payment.");go("payment");return}

    if (busy || reading) return;
    if (!image && /\.(png|jpg|jpeg|webp)$/i.test(data.description.trim())) {
      setError(
        "Describe the incident in Story. To attach a screenshot, choose a live mode and open Screenshot.",
      );
      go("error");
      return;
    }
    go("processing");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/workflow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseData: data,
          mode: mode === "synthetic" ? "synthetic" : "live",
          provider: mode === "gemini" ? "gemini" : "openai",
          image: mode !== "synthetic" ? image : undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Request failed");
      setResult(json);
      setData(json.caseRecord);
      setDraft(json.complaint);setLinked("");
      setDirty(false);
      if (location.hash === "#processing")
        go(json.conflicts.length ? "compare" : "record");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
      if (location.hash === "#processing") go("error");
    } finally {
      setBusy(false);
    }
  }
  function upload(file?: File) {
    setImage("");
    setFilename("");
    setDirty(true);
    setError("");
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 3_000_000
    ) {
      setError("Choose a PNG, JPEG or WebP smaller than 3 MB.");
      return;
    }
    setError("");
    const reader = new FileReader();
    setReading(true);
    reader.onload = () => {
      setImage(String(reader.result));
      setFilename(file.name);
    };
    reader.onerror = () =>
      setError("Could not read screenshot. Choose another file.");
    reader.onloadend = () => setReading(false);
    reader.readAsDataURL(file);
  }

  const page = usePage();
  const draftField = useRef<HTMLTextAreaElement>(null);
  const [linked, setLinked] = useState(""); const fullDraft=useRef<HTMLDialogElement>(null);
  const provider = mode === "gemini" ? "Gemini" : "OpenAI";
  const locked = busy || reading;
  const records = result
    ? [result.caseRecord, ...(result.caseRecord.transactions ?? [])]
    : [];
  const modeOptions = [
    ["synthetic", "Synthetic demo", "No AI calls. Uses local rules.", Laptop],
    [
      "gemini",
      "Live Gemini",
      "Can read a screenshot. Free tier if eligible.",
      Sparkles,
    ],
    ["openai", "OpenAI", "May incur charges.", Cpu],
  ] as const;
  function select(value: string) {
    if (mode === value) return;
    setDirty(true);
    setMode(value);
    setImage("");
    setFilename("");
    setError("");
  }
  function jump(label: string, target: keyof typeof pages) {
    return (
      <a href={"#" + target} className="primary">
        {label}
        <ArrowRight />
      </a>
    );
  }
  const runButton = empty ? <div className="emptyCase"><p>Add your story, a payment or an event first.</p>{jump("Add details","case")}{mode==="synthetic"&&!result&&<button onClick={loadExample}>Load fictional example</button>}</div> : (
    <>
      <button className="primary" disabled={locked} onClick={run}>
        {busy
          ? "Preparing…"
          : result
            ? "Run again"
            : mode === "synthetic"
              ? "Prepare demo case"
              : "Prepare my case"}{" "}
        <ArrowRight />
      </button>
      {result && <small>Running again replaces draft edits.</small>}
    </>
  );
  const privacy = (
    <p>
      Live mode sends your notes and any attached image to {provider}.{" "}
      {mode === "gemini"
        ? "Google may use free-tier content to improve products. Free only if eligible and within quota."
        : "OpenAI may charge."}{" "}
      Remove private details first.
    </p>
  );
  function money(v: string) {
    return /^\d+(\.\d+)?$/.test(v) && v.length < 13
      ? "₹" + Number(v).toLocaleString("en-IN", { maximumFractionDigits: 6 })
      : v;
  }
  function comparison(text: string) {
    const match = text.match(
      /^(?:Payment (\d+) — )?(?:Check (\w+) — (.*)|Conflict in (\w+): existing value retained; proposed value: ([\s\S]*))$/,
    );
    if (!match) return null;
    const i = Number(match[1] || 1) - 1;
    const key = inputs.find(([k]) => k === (match[2] || match[4]))?.[0];
    if (
      !key ||
      !records[i] ||
      !payments[i] ||
      records.length !== payments.length
    )
      return null;
    const options = match[3]
      ? match[3].split(" vs ")
      : [records[i][key], match[5]];
    return (
      <fieldset disabled={locked}>
        <legend>
          Payment {i + 1} · {key}
        </legend>
        <div className="choices">
          {options.map((v, j) => (
            <label key={j}>
              <input
                type="radio"
                name={text}
                checked={dirty && payments[i][key] === v}
                onChange={() => change(i, key, v)}
              />
              {match[4] && j
                ? (result?.provider === "gemini" ? "Gemini" : "AI") + " reading"
                : j
                  ? "From notes"
                  : "Case details"}
              <strong>{key === "amount" ? money(v) : v}</strong>
              <small>Unverified</small>
            </label>
          ))}
        </div>
        <button onClick={() => go("payment")}>Edit payment</button>
        <button onClick={() => change(i, key, "")}>Keep unknown</button>
      </fieldset>
    );
  }
  function highlight(i: number, key: keyof CaseData) {
    setLinked(i + "-" + key);
    const field = draftField.current;
    if (!field) return;
    const row = records[i];
    const label = [
      "What happened",
      "Amount (INR)",
      "Date",
      "Time",
      "Bank / provider",
      "Payment method",
      "Transaction reference",
      "Recipient",
      "Additional information",
    ][inputs.findIndex(([k]) => k === key)];
    const prefix = label + ": ";
    const offset = draft.indexOf("Payment " + (i + 1) + "\n");
    const start = draft.indexOf(prefix + row[key], offset);
    const end = draft.indexOf("\nPayment "+(i+2)+"\n", offset);
    field.focus();
    if (offset < 0 || start < 0 || (end >= 0 && start > end)) {
      setLinked("");field.setSelectionRange(0, 0);
      return;
    }
    field.setSelectionRange(
      start + prefix.length,
      start + prefix.length + row[key].length,
    );
    const line = draft.slice(0, start).split("\n").length;
    field.scrollTop = Math.max(
      0,
      (line - 3) * parseFloat(getComputedStyle(field).lineHeight),
    );
  }
  const output = [
    "compare",
    "record",
    "timeline",
    "plan",
    "draft",
    "activity",
  ].includes(page);
  return (
    <div className={"app " + page}>
      <Header page={page} />
      <main key={page} tabIndex={-1}>{example&&<div className="banner">Fictional example · Do not submit. <button onClick={()=>{if(window.confirm("Clear the example and all edits?")){location.hash="home";location.reload()}}}>Clear example</button></div>}
        {[
          "payment",
          "evidence",
          "processing",
          "error",
          "record",
          "plan",
        ].includes(page) && (
          <div className="eyebrow">Financial fraud support · India</div>
        )}
        {page !== "home" && page !== "processing" && busy && (
          <a className="banner" href="#processing" role="status">
            Preparing your case… View progress →
          </a>
        )}
        {!busy &&
          error &&
          page !== "home" &&
          page !== "error" &&
          page !== "evidence" && (
            <a className="banner" href="#error">
              {error} View details →
            </a>
          )}
        {page === "home" && (
          <>
            <Urgent />
            <div className="split hero">
              <div>
                <div className="eyebrow">Financial fraud support · India</div>
                <h1>
                  Something went wrong.<em>You’re not alone.</em>
                </h1>
                <p>Turn your payment details into a complaint draft.</p>
                {jump("Prepare my case", "case")}{" "}
                <a className="more" href="#journey">
                  How it works
                </a>
              </div>
              <Scanner example />
            </div>
          </>
        )}
        {page === "steps" && (
          <>
            <h1>
              First things first.<em>Three immediate actions.</em>
            </h1>
            <div className="stack">
              <a className="card row" href="tel:1930">
                <Phone />
                <div>
                  <h2>Call 1930</h2>Cybercrime helpline.
                </div>
              </a>
              <div className="card row">
                <Landmark />
                <div>
                  <h2>Contact your bank</h2>Use the number on your card or your
                  bank’s official app. Ask them to secure the account and record
                  your report.
                </div>
              </div>
              <a
                className="card row"
                href={portal}
                target="_blank"
                rel="noreferrer"
              >
                <Globe />
                <div>
                  <h2>Report online ↗</h2>cybercrime.gov.in
                </div>
              </a>
            </div>
            <p>
              <ShieldCheck /> Never share passwords, PINs, OTPs or CVVs.{" "}
              <span>Independent project · Not a government service.</span>
            </p>
            {jump("Prepare my case", "case")}
          </>
        )}
        {page === "journey" && (
          <>
            <h1>
              A clearer path, <em>together.</em>
            </h1>
            <p>
              Describe the incident, check your payment details and edit your
              complaint before reporting it yourself.
            </p>
            <div className="card">
              <h2>A fictional example</h2>
              <ol>
                <li>Someone notices an unfamiliar ₹2,500 UPI payment.</li>
                <li>They contact their bank and call 1930.</li>
                <li>
                  They collect the transaction reference and prepare a draft for
                  the official portal.
                </li>
              </ol>
            </div>
            <p>Cyber Sahara does not contact your bank or file a complaint.</p>
            {jump("First steps", "steps")}
          </>
        )}
        {page === "case" && (
          <div className="split story">
            <div>
              <div className="eyebrow">Financial fraud support · India</div>
              <h1>
                Tell us <em>your story.</em>
              </h1>
              <p>Start with what you remember.</p>
              <details open>
                <summary>
                  <Lightbulb /> Writing prompts
                </summary>
                What did you notice?
                <br />
                When did it happen?
                <br />
                Was money involved?
              </details>
            </div>
            <div>
              <label className="card">
                <PenTool /> In your own words
                <textarea
                  disabled={locked}
                  maxLength={5000}
                  rows={8}
                  placeholder="Describe what happened…"
                  value={data.description}
                  onChange={(e) => change(0, "description", e.target.value)}
                />
              </label>
              <small>
                <ShieldCheck /> Leave out passwords, OTPs, PINs and CVVs.
                Refreshing clears your work.
              </small>
              {jump("Add payment details", "payment")}
            </div>
          </div>
        )}
        {page === "payment" && (
          <fieldset disabled={locked}>
            <h1>
              Your payment <em>details.</em>
            </h1>

            <div className="formbox">
              {payments.map((payment, i) => (
                <fieldset key={i} className="payment">
                  <legend>Payment {i + 1}</legend>
                  <div className="fields">
                    {inputs
                      .filter(([k]) => i > 0 || k !== "description")
                      .map(([key, label, type]) => (
                        <label key={key}>
                          {label}
                          {type === "textarea" ? (
                            <textarea
                              rows={1}
                              maxLength={5000}
                              value={payment[key]}
                              onChange={(e) => change(i, key, e.target.value)}
                            />
                          ) : (
                            <input
                              type={type}
                              maxLength={5000}
                              value={payment[key]}
                              onChange={(e) => change(i, key, e.target.value)}
                            />
                          )}
                        </label>
                      ))}
                  </div>
                  {i > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        edit({
                          transactions: payments
                            .slice(1)
                            .filter((_, j) => j !== i - 1),
                        })
                      }
                    >
                      Remove payment {i + 1}
                    </button>
                  )}
                </fieldset>
              ))}
              <div className="actions">
                <small title="Use separate entries and label details such as Recipient or UTR.">
                  Leave unknown details blank.
                </small>
                {payments.length < 10 && (
                  <button
                    type="button"
                    onClick={() =>
                      edit({
                        transactions: [...payments.slice(1), { ...emptyCase }],
                      })
                    }
                  >
                    + Add payment
                  </button>
                )}

                {jump("Continue", "events")}
              </div>
            </div>
          </fieldset>
        )}
        {page === "events" && (
          <fieldset disabled={locked}>
            <h1>
              Other <em>events.</em>
            </h1>
            <div className="card payments">
              {payments.map((p, i) => (
                <a key={i} href="#payment">
                  <Laptop /> Payment {i + 1} ·{" "}
                  {p.amount ? money(p.amount) : "Amount unknown"} <Pencil />
                </a>
              ))}
            </div>
            <small>
              Include calls or bank reports if relevant. Up to 20 events.
            </small>
            {events.map((item, i) => (
              <fieldset className="payment" key={i}>
                <legend>Event {i + 1}</legend>
                {(["event", "date", "time"] as const).map((k) => (
                  <label key={k}>
                    {k === "event"
                      ? "What happened (e.g. contacted bank)"
                      : k === "date"
                        ? "Event date"
                        : "Event time"}
                    <input
                      type={k === "event" ? "text" : k}
                      maxLength={500}
                      value={item[k]}
                      onChange={(e) =>
                        edit({
                          events: events.map((v, j) =>
                            i === j ? { ...v, [k]: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
                <button
                  onClick={() =>
                    edit({ events: events.filter((_, j) => i !== j) })
                  }
                >
                  Remove event
                </button>
              </fieldset>
            ))}
            {events.length < 20 && (
              <button
                onClick={() =>
                  edit({
                    events: [...events, { date: "", time: "", event: "" }],
                  })
                }
              >
                + Add event
              </button>
            )}

            {events.some((item) => !item.event.trim()) ? (
              <p role="status">
                Describe each event or remove the empty entry to continue.
              </p>
            ) : (
              jump("Continue", "mode")
            )}
          </fieldset>
        )}
        {page === "mode" && (
          <fieldset disabled={locked}>
            <h1>
              Choose how to <em>prepare your case.</em>
            </h1>
            <div className="modes">
              {modeOptions.map(([id, title, body, Icon]) => (
                <label className="card" key={id}>
                  <input
                    type="radio"
                    name="mode"
                    disabled={example&&id!=="synthetic"} checked={mode === id}
                    onChange={() => select(id)}
                  />
                  <Icon />
                  <strong>{title}</strong>
                  {body}
                </label>
              ))}
            </div>
            <p>No report is filed. Screenshots require a live mode.</p>
            {mode === "synthetic" ? (
              runButton
            ) : (
              <>
                {privacy}
                {jump("Continue", "evidence")}
              </>
            )}
          </fieldset>
        )}
        {page === "evidence" && (
          <>
            <h1>
              Add a <em>screenshot.</em>
            </h1>
            {mode === "synthetic" ? (
              <>
                <p>
                  Screenshots are available in live modes only. Synthetic demo
                  uses local rules.
                </p>
                {jump("Choose mode", "mode")} {runButton}
              </>
            ) : (
              <div className="split">
                <fieldset className="card" disabled={locked}>
                  <legend>{provider} · Payment 1 only</legend>
                  {image && (
                    <div
                      role="img"
                      aria-label="Screenshot preview"
                      className="preview"
                      style={{ backgroundImage: "url(" + image + ")" }}
                    />
                  )}
                  <label>
                    {filename
                      ? filename + " · Replace"
                      : "Optional redacted screenshot"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        upload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {image && (
                    <button onClick={() => upload()}>Remove screenshot</button>
                  )}
                  <small>Check all AI readings.</small>
                  {reading && <p role="status">Reading screenshot…</p>}
                  {error && <p role="alert">{error}</p>}
                </fieldset>
                <div>
                  {privacy}
                  <p>
                    <ShieldCheck /> Redact passwords, PINs, OTPs and CVVs before
                    uploading.
                  </p>
                  <p>
                    <ImageIcon /> One PNG, JPEG or WebP up to 3 MB.
                  </p>
                  {mode === "gemini" && (
                    <p>
                      <Leaf /> Free tier if eligible.
                    </p>
                  )}
                  {runButton}
                </div>
              </div>
            )}
          </>
        )}
        {page === "processing" && (
          <div className="split">
            <div>
              <h1>
                Reviewing <em>your case.</em>
              </h1>
              {busy ? (
                <div role="status">
                  <p>
                    {mode === "synthetic"
                      ? "Preparing your demo case…"
                      : "Waiting for " +
                        provider +
                        " to review your notes" +
                        (image ? " and screenshot" : "") +
                        "…"}
                  </p>
                  <div className="progress" />
                  <p>Keep this page open.</p>
                  <button disabled className="primary">
                    Preparing…
                  </button>
                </div>
              ) : (
                <>
                  <p>No review in progress.</p>
                  {error
                    ? jump("See issue", "error")
                    : result
                      ? jump("See results", "record")
                      : jump("Choose mode", "mode")}
                </>
              )}
            </div>
            {busy &&
              (image ? (
                <Scanner image={image} />
              ) : (
                <div className="scan">
                  <Sparkles className="issueClock" />
                </div>
              ))}
          </div>
        )}
        {page === "error" && (
          <div className="split">
            <div>
              <h1>
                {error && /429|quota/i.test(error) ? (
                  <>
                    {provider} is unavailable.<em>Try again later.</em>
                  </>
                ) : (
                  <>{error ? "Check your case." : "No current issues."}</>
                )}
              </h1>
              <p role="alert">{error}</p>
              {error && (
                <>
                  {mode !== "synthetic" && privacy}
                  <button className="primary" disabled={locked} onClick={run}>
                    Try again
                  </button>
                  <button
                    disabled={locked}
                    onClick={() => {
                      select("synthetic");
                      go("mode");
                    }}
                  >
                    Choose synthetic demo
                  </button>
                  <p>
                    Demo mode won’t analyse a screenshot. Switching clears the
                    attachment.
                  </p>
                </>
              )}
              {jump("Edit details", "payment")} {jump("Change mode", "mode")}
            </div>
            <div className="scan">
              <Clock className="issueClock" />
            </div>
          </div>
        )}

        {output &&
          (!result ? (
            <>
              <h1>{pages[page]}</h1>
              <p>
                Prepare your case to see these details. Missing information can
                stay unknown.
              </p>
              {jump("Prepare my case", "case")} {jump("Choose mode", "mode")}
            </>
          ) : (
            <>
              <div className="banner">
                {result.mode === "synthetic"
                  ? "Synthetic demo · No AI calls"
                  : result.provider === "gemini"
                    ? "Live Gemini"
                    : "Live OpenAI"}{" "}
                · Review before reporting.
                {dirty && (
                  <p>
                    Details changed. Results show the previous run.{" "}
                    <a href="#mode">Run again</a> to update them. This replaces
                    draft edits.
                  </p>
                )}
              </div>
              {page === "compare" && (
                <>
                  <h1>
                    Check the <em>details.</em>
                  </h1>
                  {result.conflicts.length ? (
                    result.conflicts.map((text, i) => (
                      <div className="difference" key={i}>
                        {comparison(text) ?? <p>{text}</p>}
                      </div>
                    ))
                  ) : (
                    <p>
                      No automatic conflict detected. Other conflicts may exist.
                    </p>
                  )}
                  <p>
                    Check your bank record. Review your notes before running
                    again.
                  </p>
                  {jump("Edit payments", "payment")}{" "}
                  {dirty
                    ? jump("Review mode and run again", "mode")
                    : jump("Case record", "record")}
                </>
              )}
              {page === "record" && (
                <>
                  <h1>
                    Your <em>case record.</em>
                  </h1>
                  <div className="split">
                    <div>
                      <div className="result-box">
                        {[
                          result.caseRecord,
                          ...(result.caseRecord.transactions ?? []),
                        ].map((payment, i) => (
                          <div key={i}>
                            <h3>
                              Payment {i + 1}{" "}
                              <a href="#payment">
                                <Pencil /> Edit
                              </a>
                            </h3>
                            <dl>
                              {inputs.map(([key, label]) => (
                                <div key={key}>
                                  <dt>{label}</dt>
                                  <dd>
                                    {payment[key]
                                      ? key === "amount"
                                        ? money(payment[key])
                                        : payment[key]
                                      : "Unknown"}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="result-box missing">
                        <h3>
                          <CircleAlert /> Missing information
                        </h3>
                        {result.missing.length ? (
                          <ul>
                            {result.missing.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        ) : (
                          <p>No listed fields are blank; verify accuracy.</p>
                        )}
                        <h3>Possible conflicts</h3>
                        {result.conflicts.length ? (
                          <ul>
                            {result.conflicts.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        ) : (
                          <p>
                            No automatic conflict detected. Other conflicts may
                            exist.
                          </p>
                        )}
                      </div>
                      {result.summary && (
                        <div className="result-box observations">
                          <h3>
                            <Sparkles /> AI observations (unverified)
                          </h3>
                          {result.summary
                            .split("\n")
                            .filter(Boolean)
                            .map((line, i) => {
                              const clean = line
                                .replace(/^#+\s*/, "")
                                .replace(/\*\*|__/g, "")
                                .replace(/^[-*] /, "• ")
                                .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
                              return /^#|^\*\*[^*]+\*\*$/.test(line) ? (
                                <h4 key={i}>{clean}</h4>
                              ) : (
                                <p key={i}>{clean}</p>
                              );
                            })}
                        </div>
                      )}
                      <a href="#compare">Compare details</a> ·{" "}
                      <a href="#activity">View activity</a>
                      <br />
                      {jump("Review timeline", "timeline")}
                    </div>
                  </div>
                </>
              )}
              {page === "timeline" && (
                <div className="split">
                  <div>
                    <h1>
                      Your story,<em>in order.</em>
                    </h1>
                    <p>Review your timeline before drafting a complaint.</p>
                    {jump("Review draft", "draft")}{" "}
                    <a href="#plan">Next steps</a>
                  </div>
                  <div className="trail">
                    {result.timeline.map((item, i) => (
                      <a
                        key={i}
                        className={
                          /^Payment \d+ — /.test(item.event)
                            ? "card row transfer"
                            : "card row"
                        }
                        href={
                          /^Payment \d+ — /.test(item.event)
                            ? "#payment"
                            : "#events"
                        }
                      >
                        {/^Payment \d+ — /.test(item.event) ? (
                          <ArrowLeftRight />
                        ) : /bank/i.test(item.event) ? (
                          <Landmark />
                        ) : (
                          <Phone />
                        )}
                        <div>
                          <b>{item.when}</b>
                          <br />
                          {item.event}
                        </div>
                        <Pencil />
                      </a>
                    ))}
                    <a href="#events">+ Add event</a>
                  </div>
                </div>
              )}
              {page === "plan" && (
                <>
                  <h1>
                    Your next <em>steps.</em>
                  </h1>
                  <div className="split">
                    <div className="planlinks">
                      {[Phone, Landmark, FileText].map((Icon, i) => (
                        <a
                          key={i}
                          className="card row"
                          href={["tel:1930", "#steps", "#draft"][i]}
                        >
                          <Icon />
                          {
                            [
                              "Call 1930",
                              "Contact your bank",
                              "Prepare your complaint",
                            ][i]
                          }
                          <ArrowRight />
                        </a>
                      ))}
                      <details>
                        <summary>Full response plan</summary>
                        <ol>
                          {result.plan.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ol>
                      </details>
                    </div>
                    <div className="result-box">
                      <h3>Official sources</h3>
                      <ul>
                        {result.sources.map((x) => (
                          <li key={x.url}>
                            <a target="_blank" rel="noreferrer" href={x.url}>
                              {x.title} ↗
                            </a>{" "}
                            <small>{x.detail}</small>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {jump("Review draft", "draft")}
                </>
              )}
              {page === "draft" && (
                <>
                  <h1>
                    Your complaint, <em>in your words.</em>
                  </h1>
                  <dialog className="fullDraft" ref={fullDraft} aria-label="Full complaint"><button onClick={()=>fullDraft.current?.close()}>Close ×</button><textarea aria-label="Full complaint draft" disabled={busy} value={draft} onChange={e=>{setLinked("");setDraft(e.target.value)}}/></dialog><div className="split editor">
                    <div>
                      {records.map((r, i) => (
                        <div className="card" key={i}>
                          <h3>Payment {i + 1}</h3>{!hasDetails(r)&&<p>No payment details yet. <a href="#payment">Add details →</a></p>}
                          {inputs.map(
                            ([key, label]) =>
                              r[key] && (
                                <button
                                  className="detail"
                                  aria-pressed={linked === i + "-" + key}
                                  key={key}
                                  onClick={() => highlight(i, key)}
                                >
                                  {key === "amount"
                                    ? money(r[key])
                                    : label + " · " + r[key]}{" "}
                                  <Pencil />
                                </button>
                              ),
                          )}
                        </div>
                      ))}
                      <a href="#payment">Edit payments</a>
                    </div>
                    <div className="card">
                      <label>
                        <FileText /> Draft · Not submitted{" "}
                        <span className="editHint">
                          <Pencil /> Edit
                        </span>
                        <textarea
                          ref={draftField}
                          rows={8}
                          disabled={busy}
                          value={draft}
                          onChange={(e) => {setLinked("");setDraft(e.target.value)}}
                        />
                      </label>
                      <small>
                        <button onClick={()=>fullDraft.current?.showModal()}>Expand draft ↗</button> Copy before leaving. Running again
                        replaces edits.
                      </small>
                      <a
                        className="primary"
                        target="_blank"
                        rel="noreferrer"
                        href={portal}
                      >
                        Open official portal ↗
                      </a>
                    </div>
                  </div>
                </>
              )}
              {page === "activity" && (
                <>
                  <h1>
                    How your case was <em>prepared.</em>
                  </h1>
                  <div className="result-box">
                    <h3>Activity log</h3>
                    {result.mode === "synthetic" ? (
                      <p>
                        No tools were called. This demo uses local deterministic
                        rules.
                      </p>
                    ) : result.activity.length ? (
                      <ul>
                        {result.activity.map((x, i) => (
                          <li key={i}>
                            <details>
                              <summary>
                                {x.outcome.startsWith('{"error"') ? (
                                  <CircleAlert />
                                ) : (
                                  <CheckCircle />
                                )}{" "}
                                {x.name.replaceAll("_", " ")}{" "}
                                <span>
                                  {x.outcome.startsWith('{"error"')
                                    ? "Failed"
                                    : "Completed"}
                                </span>
                              </summary>
                              <pre>{x.outcome}</pre>
                            </details>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>The model did not call any tools.</p>
                    )}
                  </div>

                  {jump("Case record", "record")}
                </>
              )}
            </>
          ))}
      </main>
      {page !== "home" && <Urgent />}
      <footer>Independent project · Not a government service</footer>
    </div>
  );
}
