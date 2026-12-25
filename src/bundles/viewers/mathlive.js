/* The equation box: what you type looks like maths straight away. The keyboard under it is our own (public/features/notes/editor/math.js). */
import { MathfieldElement } from "mathlive";
MathfieldElement.fontsDirectory = new URL("./katex/fonts", import.meta.url).href;
MathfieldElement.soundsDirectory = null;
export function create() {
  const f = new MathfieldElement();
  f.mathVirtualKeyboardPolicy = "manual";
  f.smartFence = true; f.smartSuperscript = true; f.smartMode = false;
  return f;
}
