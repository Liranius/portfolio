import { z } from "zod";
import type { Locale } from "./catalog";

const text = z.string().trim().min(1);
const labels = z.tuple([text, text, text]);
const stage = <Id extends string>(id: Id) =>
  z.strictObject({ id: z.literal(id), zh: labels, en: labels });
const replaySchema = z.strictObject({
  record: z.strictObject({
    checks: z
      .array(z.tuple([text, text]))
      .min(1)
      .refine(
        (rows) => new Set(rows.map(([name]) => name)).size === rows.length,
        "Duplicate check name",
      ),
    stages: z.tuple([stage("before"), stage("after"), stage("reset")]),
  }),
});

export function replaySteps(props: unknown, lang: Locale) {
  const parsed = replaySchema.safeParse(props);
  if (!parsed.success) throw Error(`CheckReplay: ${z.prettifyError(parsed.error)}`);
  const { record } = parsed.data;
  return record.stages.map((item) => {
    const [label, status, note] = item[lang];
    return {
      id: item.id,
      label,
      note,
      results: record.checks.map(([name, reason]) => ({
        name,
        status,
        code: item.id === "after" ? reason : "exit 0",
      })),
    };
  });
}
