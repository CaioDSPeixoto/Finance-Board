import { generateKeyPairSync, randomBytes } from "node:crypto";

if (!process.stdout.isTTY || process.env.CI) {
  throw new Error("Execute em um terminal privado e interativo.");
}
const {privateKey} = generateKeyPairSync("ec", {namedCurve:"prime256v1"});
console.log("PUSH_VAPID_JWK=" + JSON.stringify(privateKey.export({format:"jwk"})));
for (const nome of ["PUSH_SEGREDO","CRON_SECRET"]) {
  console.log(nome + "=" + randomBytes(32).toString("base64url"));
}
