import React from "react";
import { Composition } from "remotion";
import { SpoonShort, SPOON_FRAMES } from "./videos/spoon/Spoon";

export const Root: React.FC = () => (
  <Composition id="SpoonShort" component={SpoonShort} durationInFrames={SPOON_FRAMES} fps={30} width={1080} height={1920} />
);
