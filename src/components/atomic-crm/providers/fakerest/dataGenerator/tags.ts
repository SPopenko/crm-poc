import type { Db } from "./types";

const tags = [
  { id: 0, name: "hot-candidate", color: "#fde2e4" },
  { id: 1, name: "open-to-relocation", color: "#fff1e6" },
  { id: 2, name: "senior", color: "#eddcd2" },
  { id: 3, name: "contractor", color: "#c5dedd" },
  { id: 4, name: "referral", color: "#dbe7e4" },
  { id: 5, name: "silver-medalist", color: "#fad2e1" },
];

export const generateTags = (_: Db) => {
  return [...tags];
};
