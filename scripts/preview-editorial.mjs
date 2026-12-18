import { build, preview } from "astro";

const port = Number(process.argv[2] ?? 4174);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid preview port");
process.env.PORTFOLIO_EDITORIAL = "1";
process.env.PORTFOLIO_FIXTURES = process.argv[3] === "--fixtures" ? "1" : "0";
const server = { host: "127.0.0.1", port };
await build({ logLevel: "error" });
await preview({ server });
