import { expect, it } from "vitest";
import sharp from "sharp";
import { normalize } from "../../src/lib/media";
const data = (buf: Buffer) => "data:image/png;base64," + buf.toString("base64");
it("strips metadata and rejects mislabeled, blank and oversized media", async () => {
  const image = sharp({
    create: { width: 384, height: 280, channels: 3, background: "white" },
  });
  const png = data(await image.png().withMetadata().toBuffer());
  const clean = await normalize(png, false);
  const meta = await sharp(clean).metadata();
  expect(meta.exif).toBeUndefined();
  expect(meta.width).toBe(384);
  await expect(normalize(png, true)).rejects.toThrow();
  await expect(
    normalize(data(Buffer.from("bad file")), false),
  ).rejects.toThrow();
  await expect(
    normalize(data(await image.resize(900).png().toBuffer()), false),
  ).rejects.toThrow();
  await expect(
    normalize(data(await image.jpeg().toBuffer()), false),
  ).rejects.toThrow();
});
