import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { MEMBER_PHOTO_EDGE, prepareMemberPhoto } from "@/lib/docs/photo";
import { saveMemberPhoto } from "@/lib/docs/service";
import { fakeCtx } from "./docs-fake";

const tagged = () => sharp({ create: { width: 900, height: 500, channels: 3, background: "#336699" } })
  .withExif({ IFD0: { Copyright: "secret owner", Make: "PhoneMaker" } }).jpeg().toBuffer();

describe("team photos", () => {
  test("one square size, with the camera data gone", async () => {
    const input = await tagged();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const out = Buffer.from(await prepareMemberPhoto(input), "base64");
    const meta = await sharp(out).metadata();
    expect(meta).toMatchObject({ format: "jpeg", width: MEMBER_PHOTO_EDGE, height: MEMBER_PHOTO_EDGE });
    expect(meta.exif).toBeUndefined();
    expect(out.includes("secret owner")).toBe(false);
  });
  test("anything that is not a photo is refused", async () => {
    await expect(prepareMemberPhoto(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>".padEnd(200)))).rejects.toMatchObject({ code: "validation_failed" });
    await expect(prepareMemberPhoto(Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("the upload stores the prepared photo, and only for an administrator", async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const form = new FormData();
    form.set("file", new File([new Uint8Array(await tagged())], "me.jpg", { type: "image/jpeg" }));
    const { c, calls } = fakeCtx({ role: "admin", params: { id }, form });
    await saveMemberPhoto(c);
    expect(calls[0][0]).toBe("docs_set_member_photo");
    expect(String(calls[0][1]!.p_photo)).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    await expect(saveMemberPhoto(fakeCtx({ role: "citizen", params: { id }, form }).c)).rejects.toMatchObject({ code: "forbidden" });
    await expect(saveMemberPhoto(fakeCtx({ role: "admin", params: { id } }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
});
