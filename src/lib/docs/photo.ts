import sharp from "sharp";
import { ApiError } from "../api";
import { sniffImageType } from "../image";

export const MEMBER_PHOTO_EDGE = 320;

/**
 * A team photo as it is stored: type decided by content, orientation applied, cut to one square size and re-encoded as JPEG, which
 * drops all metadata (EXIF, GPS, camera). Returned as base64 for the database. Throws 422 for anything that is not a readable photo.
 */
export async function prepareMemberPhoto(input: Uint8Array): Promise<string> {
  if (!sniffImageType(input.subarray(0, 12))) throw new ApiError("validation_failed", "Only JPEG, PNG or WebP photos are accepted.", { file: "type" });
  try {
    const out = await sharp(input, { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate().resize({ width: MEMBER_PHOTO_EDGE, height: MEMBER_PHOTO_EDGE, fit: "cover", position: "attention" })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    return out.toString("base64");
  } catch {
    throw new ApiError("validation_failed", "The photo could not be read.", { file: "unreadable" });
  }
}
