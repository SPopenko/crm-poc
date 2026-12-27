import { fetchWithTimeout } from "../../misc/fetchWithTimeout";
import type { Unit } from "../../types";
import { getUnitAvatar } from "./getUnitAvatar";

vi.mock("../../misc/fetchWithTimeout", () => ({
  fetchWithTimeout: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
});

it("should return the favicon.ico of the website domain if it can be fetched", async () => {
  vi.mocked(fetchWithTimeout).mockResolvedValue({ ok: true } as Response);
  const website = "https://example.com/about";
  const record: Partial<Unit> = { website };

  const avatarUrl = await getUnitAvatar(record);
  expect(avatarUrl).toStrictEqual({
    src: "https://example.com/favicon.ico",
    title: "Unit favicon",
  });
});

it("should fall back to favicon.show if the website has no favicon.ico", async () => {
  vi.mocked(fetchWithTimeout).mockResolvedValue({ ok: false } as Response);
  const website = "https://example.com";
  const record: Partial<Unit> = { website };

  const avatarUrl = await getUnitAvatar(record);
  expect(avatarUrl).toStrictEqual({
    src: "https://favicon.show/example.com",
    title: "Unit favicon",
  });
});

it("should fall back to favicon.show if the favicon.ico request fails", async () => {
  vi.mocked(fetchWithTimeout).mockRejectedValue(
    new TypeError("Failed to fetch"),
  );
  const website = "https://example.com";
  const record: Partial<Unit> = { website };

  const avatarUrl = await getUnitAvatar(record);
  expect(avatarUrl).toStrictEqual({
    src: "https://favicon.show/example.com",
    title: "Unit favicon",
  });
});

it("should return null if no website is provided", async () => {
  const record: Partial<Unit> = {};

  const avatarUrl = await getUnitAvatar(record);
  expect(avatarUrl).toBeNull();
});
