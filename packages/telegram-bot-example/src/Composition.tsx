import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type VideoProps = {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  backgroundColor?: string;
  textColor?: string;
};

export const TelegramVideo: React.FC<VideoProps> = ({
  title,
  subtitle,
  imageUrl,
  backgroundColor = "#0f0f0f",
  textColor = "#ffffff",
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const titleIn = spring({ frame, fps, config: { damping: 15 } });
  const subtitleIn = spring({
    frame: frame - 10,
    fps,
    config: { damping: 15 },
  });
  const imageIn = spring({ frame: frame - 5, fps, config: { damping: 12 } });

  const titleY = interpolate(titleIn, [0, 1], [50, 0]);
  const subtitleY = interpolate(subtitleIn, [0, 1], [30, 0]);
  const imageScale = interpolate(imageIn, [0, 1], [0.8, 1]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor,
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      {imageUrl ? (
        <Img
          src={imageUrl}
          style={{
            maxWidth: width * 0.8,
            maxHeight: height * 0.5,
            objectFit: "contain",
            transform: `scale(${imageScale})`,
            opacity: imageIn,
            borderRadius: 16,
          }}
        />
      ) : null}

      <div
        style={{
          transform: `translateY(${titleY}px)`,
          opacity: titleIn,
          color: textColor,
          fontSize: 72,
          fontWeight: "bold",
          textAlign: "center",
          padding: "0 40px",
          marginTop: imageUrl ? 40 : 0,
          lineHeight: 1.2,
        }}
      >
        {title}
      </div>

      {subtitle ? (
        <div
          style={{
            transform: `translateY(${subtitleY}px)`,
            opacity: subtitleIn,
            color: textColor,
            fontSize: 36,
            textAlign: "center",
            padding: "0 60px",
            marginTop: 20,
            opacity: 0.7,
          }}
        >
          {subtitle}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
