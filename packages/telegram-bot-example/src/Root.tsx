import React from "react";
import { Composition } from "remotion";
import { TelegramVideo, VideoProps } from "./Composition";

export const Root: React.FC = () => {
  return (
    <Composition<VideoProps>
      id="TelegramVideo"
      component={TelegramVideo}
      durationInFrames={90}
      fps={30}
      width={1080}
      height={1080}
      defaultProps={{
        title: "Hello from Telegram!",
        subtitle: "Made with Remotion",
        backgroundColor: "#0f0f0f",
        textColor: "#ffffff",
      }}
    />
  );
};
