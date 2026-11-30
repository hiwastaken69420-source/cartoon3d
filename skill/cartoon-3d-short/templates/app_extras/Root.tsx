import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { TypoShort, TYPO_FRAMES } from "./videos/typo/Typo";

export const Root: React.FC = () => (
  <>
    <Composition id="TypoShort" component={TypoShort} durationInFrames={TYPO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
