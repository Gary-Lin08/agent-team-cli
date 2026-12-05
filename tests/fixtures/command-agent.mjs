import { existsSync, writeFileSync } from "node:fs";

process.stdin.setEncoding("utf8");
let prompt = "";
for await (const chunk of process.stdin) prompt += chunk;

if (prompt.includes("最多拆成")) {
  console.log(JSON.stringify({
    streams: [
      { id: "left", role: "developer", prompt: "Write the isolation fixture left" },
      { id: "right", role: "developer", prompt: "Write the isolation fixture right" },
    ],
  }));
} else if (prompt.includes("Write the isolation fixture")) {
  const side = prompt.includes("fixture left") ? "left" : "right";
  writeFileSync("worker-edit.txt", side);
  console.log(`completed ${side}`);
} else if (prompt.includes("Produce the checkpoint fixture output")) {
  console.log("prior task output retained");
} else if (prompt.includes("Verify the checkpoint context")) {
  if (!existsSync("attempted.txt")) {
    writeFileSync("attempted.txt", "first attempt");
    console.error("deliberate first attempt failure");
    process.exitCode = 2;
  } else if (!prompt.includes("prior task output retained")) {
    console.error("checkpoint did not restore the predecessor output");
    process.exitCode = 3;
  } else {
    console.log("checkpoint predecessor verified");
  }
} else {
  console.log("fixture run summary");
}
