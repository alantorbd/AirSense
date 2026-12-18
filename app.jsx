import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
const sensors = {
  pm25: ["PM₂.₅", "µg/m³"],
  pm10: ["PM₁₀", "µg/m³"],
  co2: ["CO₂", "ppm"],
  co: ["Estimated CO", "ppm"],
  temperature: ["Temperature", "°C"],
  humidity: ["Humidity", "%"],
};
const profile = {
  age: "Age (years)",
  sex: "Sex",
  job: "Occupation",
  marital: "Marital status",
  cooking: "Cooking location",
  mould: "Visible mould",
  repellent: "Mosquito repellent use",
};
const symptoms = ["Cough", "Wheezing", "Shortness of breath", "Nasal symptoms"];
const example = {
  pm25: 40,
  pm10: 61,
  co2: 924,
  co: 56.16,
  temperature: 29.9,
  humidity: 52.6,
  age: 26,
  sex: "Female",
  job: "Employed",
  marital: "Single",
  cooking: "Outside the house",
  mould: "No",
  repellent: "No",
};
function App() {
  const [auto, setAuto] = useState(false);
  const [fields, setFields] = useState({});
  const [options, setOptions] = useState({});
  const [live, setLive] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/schema")
      .then((r) => r.json())
      .then(setOptions)
      .catch(() => setError("Restart the server and refresh."));
  }, []);
  useEffect(() => {
    if (!auto) return;
    let active = true,
      timer;
    async function poll() {
      let next = null;
      try {
        const response = await fetch("/api/sensor", {
          signal: AbortSignal.timeout(4000),
        });
        if (response.status === 200) next = await response.json();
      } catch {}
      if (active) {
        setLive(next);
        timer = setTimeout(poll, 3000);
      }
    }
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [auto]);
  function clear() {
    setResult(null);
    setError("");
  }
  function change(key, value) {
    clear();
    setFields({ ...fields, [key]: value });
  }
  function number(key) {
    return (
      <input
        required
        type="number"
        min={key === "temperature" ? undefined : 0}
        max={key === "humidity" ? 100 : undefined}
        step="any"
        placeholder="—"
        value={fields[key] ?? ""}
        onChange={(e) => change(key, e.target.value)}
      />
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (auto && !live) return;
    const data = { ...fields, ...(auto ? live.values : {}) };
    for (const key of [...Object.keys(sensors), "age"])
      data[key] = Number(data[key]);
    clear();
    setBusy(true);
    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const output = await response.json();
      if (!response.ok) throw Error(output.error);
      setResult({
        ...output,
        time: new Date(auto ? live.time : Date.now()).toLocaleTimeString(),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <div>
          <b>≋ AirSense</b>
          <span>DUET &nbsp; / &nbsp; CSE Research</span>
        </div>
      </header>
      <main>
        <h1>Respiratory symptom prediction</h1>
        <p>
          Combine indoor air readings with personal and household information.
        </p>
        <div className="layout">
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              <section>
                <div className="bar">
                  <h2>Air quality</h2>
                  <div className="tabs">
                    {["Manual", "Automatic"].map((name, i) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={auto === Boolean(i)}
                        onClick={() => {
                          if (auto !== Boolean(i)) {
                            clear();
                            setLive(null);
                            setAuto(Boolean(i));
                          }
                        }}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
                {auto ? (
                  <p>
                    {live
                      ? "● Connected · " +
                        new Date(live.time).toLocaleTimeString()
                      : "Waiting for a fresh sensor reading…"}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      clear();
                      setFields({ ...example });
                    }}
                  >
                    Fill all fields with example data
                  </button>
                )}
                <div className="grid">
                  {Object.entries(sensors).map(([key, [label, unit]]) => (
                    <label key={key}>
                      {label}
                      <div className="box">
                        {auto ? (
                          <strong>{live?.values[key] ?? "—"}</strong>
                        ) : (
                          number(key)
                        )}
                        <small>{unit}</small>
                      </div>
                    </label>
                  ))}
                </div>
              </section>
              <section>
                <h2>Personal & household details</h2>
                <div className="grid">
                  {Object.entries(profile).map(([key, label]) => (
                    <label key={key}>
                      {label}
                      {key === "age" ? (
                        <div className="box">{number(key)}</div>
                      ) : (
                        <select
                          required
                          value={fields[key] ?? ""}
                          onChange={(e) => change(key, e.target.value)}
                        >
                          <option value="">Select</option>
                          {options[key]?.map((v) => (
                            <option key={v} value={v}>
                              {v.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      )}
                    </label>
                  ))}
                </div>
                <p></p>
                <div className="bar">
                  <button className="primary" disabled={auto && !live}>
                    {busy ? "Checking…" : "Check inputs →"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clear();
                      setFields({});
                    }}
                  >
                    Reset form
                  </button>
                </div>
                {error && <p role="alert">{error}</p>}
              </section>
            </fieldset>
          </form>
          <aside aria-live="polite">
            <section>
              <small>HYBRID MODEL</small>
              <h2>Prediction results</h2>
              <p>
                {result
                  ? "Reading at " + result.time
                  : "Complete the form to see four model scores."}
              </p>
              {symptoms.map((name, i) => {
                const score = result?.scores[i];
                return (
                  <div
                    className={"metric " + (score > 0.5 ? "active" : "")}
                    key={name}
                  >
                    <div className="bar">
                      {name}
                      <b>{result ? (score > 0.5 ? "Yes" : "No") : "—"}</b>
                    </div>
                    <div className="track">
                      <div style={{ width: (score || 0) * 100 + "%" }} />
                    </div>
                    <small>
                      {result ? "Score " + score.toFixed(4) : "Awaiting input"}
                    </small>
                  </div>
                );
              })}
              {result && (
                <>
                  <h3>
                    {result.scores.some((s) => s > 0.5)
                      ? "Highlighted symptoms"
                      : "No Symptoms"}
                  </h3>
                  <p>
                    {symptoms
                      .filter((_, i) => result.scores[i] > 0.5)
                      .join(", ")}
                  </p>
                  {result.outside.length > 0 && (
                    <p role="alert">
                      Outside training range:{" "}
                      {result.outside
                        .map((k) => sensors[k]?.[0] || profile[k])
                        .join(", ")}
                    </p>
                  )}
                </>
              )}
              <p>
                Research prototype. Scores above 0.5 are flagged. Scores are not
                clinical probabilities or a diagnosis.
              </p>
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
