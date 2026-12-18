import { ImageResponse } from "next/og";

/**
 * iOS home-screen icon (`apple-touch-icon`), generated at build time.
 *
 * Safari does not use SVG (nor manifest icons) for the home screen: it
 * wants a PNG, ideally 180x180. Committing a binary PNG is avoided by
 * generating it here with `next/og` — the route is statically optimized,
 * so this costs nothing at runtime and the repo stays text-only.
 * The artwork mirrors `public/icons/icon.svg`, full-bleed because iOS
 * applies its own rounded-corner mask.
 */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#059669",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 96,
            height: 96,
            display: "flex",
            border: "11px solid #ffffff",
            borderRadius: "50%",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: -11,
              width: 11,
              height: 96,
              marginLeft: -5.5,
              background: "#ffffff",
              borderRadius: 6,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: -11,
              height: 11,
              width: 96,
              marginTop: -5.5,
              background: "#ffffff",
              borderRadius: 6,
            }}
          />
        </div>
      </div>
    ),
    { ...size },
  );
}
