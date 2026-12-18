import { useEffect, useState } from "react";
import SplitText from "@/components/SplitText";

export function RotatingPrompts({
  prompts,
  onSelect,
}: {
  prompts: string[];
  onSelect: (question: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const id = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIndex((i) => (i + 1) % prompts.length);
        setVisible(true);
      }, 350);
    }, 3000);
    return () => clearInterval(id);
  }, [prompts.length]);

  return (
    <button
      type="button"
      onClick={() => onSelect(prompts[index])}
      className={`block w-full px-4 font-sans text-center text-white transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}
    >
      <SplitText
        key={prompts[index]}
        text={prompts[index]}
        className="font-sans text-[clamp(2rem,3vw,3rem)] leading-[1.18] text-white"
        tag="span"
        onLetterAnimationComplete={undefined}
      />
    </button>
  );
}
