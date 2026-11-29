import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createCatalogService } from "../electron/catalog-service.cjs";

const folder = await fs.mkdtemp(path.join(os.tmpdir(), "zyon-catalog-sync-"));
try {
  const status = await createCatalogService(folder).refresh(true);
  const bundle = {};
  for (const provider of status.providers.filter(provider => provider.name !== "PivotTFT")) {
    if (provider.error) throw Error(`${provider.name}: ${provider.error}`);
    bundle[provider.name] = JSON.parse(await fs.readFile(path.join(folder, `catalog-${provider.name.toLowerCase()}-v1.json`), "utf8"));
    console.log(`${provider.name}: ${provider.count} comps`);
  }
  await fs.writeFile(new URL("../src/generated/partner-catalog.json", import.meta.url), JSON.stringify(bundle));
} finally {
  // Delete only the files created in this invocation's temporary directory.
  for (const name of await fs.readdir(folder)) await fs.unlink(path.join(folder, name));
  await fs.rmdir(folder);
}
