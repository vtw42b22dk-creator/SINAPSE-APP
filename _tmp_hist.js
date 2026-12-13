const { execSync } = require("child_process");
const commits = ["83b3e9e", "f421688", "00521d6", "b26f48e", "9df494a", "6c538f7", "ea7da91", "98940be"];
for (const c of commits) {
  let out = "";
  try {
    out = execSync("git grep -n addBlock " + c + " -- src/pages/Journal.jsx", { encoding: "utf8" });
  } catch (e) {
    out = (e.stdout || "") + "\nERR";
  }
  console.log("\n==== " + c + " ====");
  console.log(out.trim() || "(none)");
}
