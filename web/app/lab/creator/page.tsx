"use client";

/**
 * /lab/creator: the reflection creator alone (lane creator-v2), without loading the island under it. Dev-only via the
 * lab layout. ?body=girl|boy wears her 2 m body (ModelBody's dev switch; ?body=old today's)
 * the direction, ?look=<JSON> the look to start from (parsed like a saved look), ?choices=<n> how many choices are made (how clear the world is; none: fully clear).
 */
import dynamic from "next/dynamic";
import { useState } from "react";
import { arrivalRun } from "@/lib/game/arrival/arrivalStore";
import { parseLook } from "@/lib/game/character/look";
import ReflectionCreator from "@/components/game/arrival/ReflectionCreator";

function CreatorLab() {
  useState(() => {
    const q = new URLSearchParams(location.search).get("choices");
    arrivalRun.current = q === null ? null : { phase: "creator", at: performance.now() - 10000, choices: Number(q) };
  });
  const [askName] = useState(() => ({ current: "" }));
  const [initial] = useState(() => { try { return parseLook(JSON.parse(new URLSearchParams(location.search).get("look") ?? "{}")); } catch { return parseLook({}); } });
  return <div className="gui" style={{ position: "fixed", inset: 0, zIndex: 50 }}>
    <ReflectionCreator phase="creator" initial={initial} askName={askName} onYes={() => {}} />
  </div>;
}
export default dynamic(() => Promise.resolve(CreatorLab), { ssr: false });
