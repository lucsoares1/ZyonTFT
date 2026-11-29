import { createSet19Service } from "../electron/set19-service.cjs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const folder = await fs.mkdtemp(path.join(os.tmpdir(),"zyon-set19-"));
try {
  const { snapshot, errors } = await createSet19Service(folder).refresh(true);
  console.log(JSON.stringify({errors, champions:snapshot?.data.champions.length, sources:Object.fromEntries(Object.entries(snapshot?.sources || {}).map(([name,s])=>[name,{comps:s.comps.length, positioned:s.comps.filter(c=>Object.keys(c.positions||{}).length).length, items:Object.keys(s.championStatistics).length}]))}));
  if (!snapshot || !snapshot.sources.Blitz || !snapshot.sources.MetaTFT) process.exitCode = 1;
  else await fs.writeFile("src/generated/set19.json", JSON.stringify(snapshot));
} finally {
  for (const name of await fs.readdir(folder)) await fs.unlink(path.join(folder,name));
  await fs.rmdir(folder);
}
