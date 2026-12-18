import { useState } from "react";
import { useHydrated } from "./useHydrated";
import type { replaySteps } from "../articles/replay";

export default function Replay({ steps }: { steps: ReturnType<typeof replaySteps> }) {
  const [stage, setActive] = useState(steps[0].id);
  const active = useHydrated() ? stage : null;
  return (
    <>
      {active && (
        <div className="segments">
          {steps.map((s) => (
            <button
              key={s.id}
              data-stage={s.id}
              aria-pressed={s.id === active}
              onClick={() => setActive(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite" aria-atomic="true">
        {steps
          .filter((s) => !active || active === s.id)
          .map((s) => (
            <section key={s.id} data-result={s.id}>
              {!active && <h3>{s.label}</h3>}
              <table aria-label={s.label}>
                <tbody>
                  {s.results.map((r) => (
                    <tr key={r.name}>
                      <th scope="row">{r.name}</th>
                      <td>
                        <code>{r.code}</code>
                      </td>
                      <td>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>{s.note}</p>
            </section>
          ))}
      </div>
    </>
  );
}
