import { parseArgs } from "node:util";
import { reviewProject, GLOBAL_REVIEW_RECOMMENDATIONS } from "../core/global-review.mjs";

export function formatReviewText(review) {
  const lines = [
    `Project: ${review.project.name}`,
    `Git: ${review.git.branch ?? "detached"} @ ${review.git.head} (${review.git.dirty ? "dirty" : "clean"})`,
    `Global Review due: ${review.due ? "yes" : "no"}`,
    `Recommendation: ${review.recommendation}`,
    "Signals:",
    ...review.signals.map((item) => `  - ${item.code}: ${item.triggered ? "triggered" : "clear"} (${item.details})`),
  ];
  return lines.join("\n");
}

export async function runReviewCommand(args, { cwd = process.cwd(), io = console } = {}) {
  try {
    const { values } = parseArgs({ args, strict: true, allowPositionals: false, options: {
      json: { type: "boolean", default: false },
      "control-dir": { type: "string", default: ".agent-control" },
    } });
    const review = await reviewProject({ cwd, controlDir: values["control-dir"] });
    if (!GLOBAL_REVIEW_RECOMMENDATIONS.includes(review.recommendation)) throw new Error("Invalid Global Review recommendation");
    io.log(values.json ? JSON.stringify(review, null, 2) : formatReviewText(review));
    return 0;
  } catch (error) {
    io.error(`review failed: ${error.message}`);
    return 1;
  }
}

