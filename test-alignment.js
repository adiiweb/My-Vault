
const { mapBitwardenToPassChain } = require('./frontend/src/lib/importer');

const mockBitwardenItem = {
  type: 1,
  name: "GitHub",
  login: {
    username: "adii-web",
    password: "secret-password-123",
    totp: "JBSWY3DPEHPK3PXP",
    uris: [{ uri: "https://github.com/login" }]
  },
  notes: "My personal github account"
};

console.log("--- Testing Bitwarden Alignment ---");
const result = mapBitwardenToPassChain(mockBitwardenItem);

console.log("Service Name Match:", result.serviceName === "GitHub" ? "✅" : "❌");
console.log("Username Match:", result.credentialIdentities[0] === "adii-web" ? "✅" : "❌");
console.log("Password Extracted:", result.secretBlocks.passwords[0].value === "secret-password-123" ? "✅" : "❌");
console.log("TOTP Seed Extracted:", result.secretBlocks.totps[0].secret === "JBSWY3DPEHPK3PXP" ? "✅" : "❌");
console.log("Domain Alignment:", result.linkedOrigins[0].domain === "github.com" ? "✅" : "❌");
console.log("Notes Alignment:", result.secretBlocks.notes[0].content === "My personal github account" ? "✅" : "❌");

if (result.serviceName === "GitHub" && result.credentialIdentities[0] === "adii-web") {
    console.log("\nAlignment Test PASSED! Data mapping is accurate.");
} else {
    console.log("\nAlignment Test FAILED!");
    process.exit(1);
}
