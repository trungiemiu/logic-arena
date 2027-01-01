import { candidate, random, grades, fingerprint } from "@arena/engine";
import bounds from "../../../../packages/engine/src/cuts.json";
self.onmessage = ({ data: { size, difficulty, seed, used } }) => {
  const rng = random(seed),
    cuts = (bounds as Record<number, number[]>)[size];
  for (let i = 0; i < 500; i++) {
    const c = candidate(size, rng);
    if (
      c &&
      grades[cuts.filter((b) => b <= c.weight).length] === difficulty &&
      !used.includes(fingerprint(c.p))
    ) {
      self.postMessage({ ...c.p, id: "generated-" + seed, difficulty });
      return;
    }
  }
  self.postMessage(null);
};
