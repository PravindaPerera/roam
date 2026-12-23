import { defineConfig } from "vite";
import countries from "world-countries";

// Ship only the three codes and display name used by the atlas.
const regions = Object.fromEntries(
  countries.map(({ cca2, cca3, ccn3, name }) => [
    cca2,
    { id: ccn3, flag: cca3.toLowerCase(), name: name.common },
  ]),
);
export default defineConfig({
  base: "./",
  envPrefix: "ROAM_PUBLIC_",
  define: { __REGIONS__: JSON.stringify(regions) },
});
